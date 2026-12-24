#!/usr/bin/env python3
"""Agent-agnostic learning state store for baku-cognitive-expander.

Design guarantees:
- Strict read/write separation: read commands never create directories, locks, or files.
- Atomic writes under file lock for cross-agent concurrency safety.
- Lesson & rubric freezing by lesson_id so answers submitted in a different agent never collide.
- Idempotent grading via submission_key (re-submitting never double-counts).
- Concept-level ZPD stage machine: immediate 3/3 advances to awaiting_transfer,
  only delayed unprompted transfer marks mastered.
"""

from __future__ import annotations

import argparse
import contextlib
import datetime as dt
import fcntl
import hashlib
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from typing import Any, Iterator

DEFAULT_HOME_NAME = ".baku-cognitive-expander"
VALID_DIFFICULTIES = {"bridge", "standard", "advanced"}
VALID_EXPLORATION_TYPES = {"adjacent", "distant"}
VALID_QUESTION_KINDS = {"Q1": "discrimination", "Q2": "transfer", "Q3": "boundary_flip"}
VALID_VERDICTS = {"correct", "partial", "wrong"}
VALID_GRADE_MODES = {"immediate", "delayed_transfer"}


def now_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def today_iso(now: dt.datetime | None = None) -> str:
    return (now or now_utc()).date().isoformat()


def resolve_config_home(home_override: str | None) -> Path:
    if home_override:
        return Path(home_override).expanduser()
    env_home = os.environ.get("BAKU_COGNITIVE_HOME")
    if env_home:
        return Path(env_home).expanduser()
    return Path.home() / DEFAULT_HOME_NAME


def resolve_data_dir(home_override: str | None, data_dir_override: str | None) -> Path:
    if data_dir_override:
        return Path(data_dir_override).expanduser()
    config_home = resolve_config_home(home_override)
    cfg_path = config_home / "config.json"
    if cfg_path.is_file():
        try:
            cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
            if isinstance(cfg, dict) and isinstance(cfg.get("data_dir"), str) and cfg["data_dir"].strip():
                return Path(cfg["data_dir"]).expanduser()
        except (OSError, json.JSONDecodeError):
            pass
    return config_home


@contextlib.contextmanager
def file_lock(data_dir: Path) -> Iterator[None]:
    data_dir.mkdir(parents=True, exist_ok=True)
    lock_path = data_dir / ".lock"
    with lock_path.open("a+", encoding="utf-8") as lock_file:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)


def atomic_write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(content)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_name, path)
    except Exception:
        with contextlib.suppress(OSError):
            os.unlink(tmp_name)
        raise


def atomic_write_json(path: Path, data: Any) -> None:
    atomic_write_text(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def read_json_if_exists(path: Path, default: Any) -> Any:
    if not path.is_file():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def read_events(data_dir: Path) -> list[dict[str, Any]]:
    ev_path = data_dir / "events.jsonl"
    if not ev_path.is_file():
        return []
    events: list[dict[str, Any]] = []
    for line in ev_path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        try:
            rec = json.loads(line)
            if isinstance(rec, dict):
                events.append(rec)
        except json.JSONDecodeError:
            continue
    return events


def read_lessons(data_dir: Path) -> dict[str, dict[str, Any]]:
    lessons_dir = data_dir / "lessons"
    if not lessons_dir.is_dir():
        return {}
    out: dict[str, dict[str, Any]] = {}
    for p in sorted(lessons_dir.glob("*.json")):
        rec = read_json_if_exists(p, None)
        if isinstance(rec, dict) and isinstance(rec.get("lesson_id"), str):
            out[rec["lesson_id"]] = rec
    return out


def default_profile() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "goals": [],
        "mastered_domains": [],
        "excluded_topics": [],
        "topic_preference": {"adjacent_ratio": 0.8, "distant_ratio": 0.2},
        "updated_at": None,
    }


def make_dedup_key(concept_id: str, learning_objective: str, difficulty: str) -> str:
    norm_obj = re.sub(r"\s+", " ", learning_objective.strip().lower())
    return f"{concept_id.strip().lower()}::{norm_obj}::{difficulty.strip().lower()}"


def compute_state(data_dir: Path, as_of: str | None = None) -> dict[str, Any]:
    """Pure in-memory derivation of state from lessons/ and events.jsonl (zero disk writes)."""
    ref_date = as_of or today_iso()
    lessons = read_lessons(data_dir)
    events = read_events(data_dir)

    concepts: dict[str, dict[str, Any]] = {}
    graded_lessons: set[str] = set()
    submission_keys: set[str] = set()
    dedup_keys: set[str] = set()

    for lesson_id, lesson in sorted(lessons.items()):
        cid = lesson["concept_id"]
        dkey = make_dedup_key(cid, lesson["learning_objective"], lesson["difficulty"])
        dedup_keys.add(dkey)
        if cid not in concepts:
            concepts[cid] = {
                "concept_id": cid,
                "aliases": list(lesson.get("aliases") or []),
                "prerequisites": list(lesson.get("prerequisites") or []),
                "stage": "exposed",
                "difficulty": lesson["difficulty"],
                "evidence": {
                    "immediate_correct": 0,
                    "immediate_attempts": 0,
                    "delayed_transfer_passes": 0,
                    "delayed_transfer_attempts": 0,
                    "misconceptions": [],
                },
                "next_review_at": None,
                "last_lesson_id": lesson_id,
            }
        else:
            c = concepts[cid]
            for a in lesson.get("aliases") or []:
                if a not in c["aliases"]:
                    c["aliases"].append(a)
            for p in lesson.get("prerequisites") or []:
                if p not in c["prerequisites"]:
                    c["prerequisites"].append(p)
            c["last_lesson_id"] = lesson_id

    for ev in events:
        if ev.get("type") != "assessment_graded":
            continue
        skey = ev.get("submission_key")
        if isinstance(skey, str):
            if skey in submission_keys:
                continue
            submission_keys.add(skey)

        lesson_id = ev.get("lesson_id")
        if not isinstance(lesson_id, str) or lesson_id not in lessons:
            continue
        lesson = lessons[lesson_id]
        cid = lesson["concept_id"]
        c = concepts[cid]
        mode = ev.get("mode", "immediate")
        results = ev.get("results") or []
        correct_count = sum(1 for r in results if isinstance(r, dict) and r.get("verdict") == "correct")
        partial_count = sum(1 for r in results if isinstance(r, dict) and r.get("verdict") == "partial")
        total_count = len(results)
        graded_date = str(ev.get("graded_at") or ref_date)[:10]
        base_day = dt.date.fromisoformat(graded_date)

        for r in results:
            if isinstance(r, dict) and r.get("misconception"):
                m = str(r["misconception"]).strip()
                if m and m not in c["evidence"]["misconceptions"]:
                    c["evidence"]["misconceptions"].append(m)

        if mode == "immediate":
            graded_lessons.add(lesson_id)
            c["evidence"]["immediate_attempts"] += 1
            c["evidence"]["immediate_correct"] = max(c["evidence"]["immediate_correct"], correct_count)
            if total_count >= 3 and correct_count == total_count:
                # Immediate 3/3 proves short-term understanding, NOT durable mastery.
                if c["stage"] != "mastered":
                    c["stage"] = "awaiting_transfer"
                c["next_review_at"] = (base_day + dt.timedelta(days=7)).isoformat()
            elif correct_count >= 2 or (correct_count == 1 and partial_count >= 1):
                if c["stage"] != "mastered":
                    c["stage"] = "immediate_understood"
                c["next_review_at"] = (base_day + dt.timedelta(days=4)).isoformat()
            else:
                if c["stage"] != "mastered":
                    c["stage"] = "needs_prerequisite"
                c["difficulty"] = "bridge"
                c["next_review_at"] = (base_day + dt.timedelta(days=2)).isoformat()
        elif mode == "delayed_transfer":
            c["evidence"]["delayed_transfer_attempts"] += 1
            passed = bool(ev.get("transfer_passed")) if "transfer_passed" in ev else (total_count > 0 and correct_count == total_count)
            if passed:
                c["evidence"]["delayed_transfer_passes"] += 1
                c["stage"] = "mastered"
                c["next_review_at"] = (base_day + dt.timedelta(days=30)).isoformat()
                if c["difficulty"] == "bridge":
                    c["difficulty"] = "standard"
                elif c["difficulty"] == "standard":
                    c["difficulty"] = "advanced"
            else:
                c["stage"] = "needs_prerequisite" if correct_count == 0 else "awaiting_transfer"
                c["next_review_at"] = (base_day + dt.timedelta(days=3)).isoformat()

    pending_lessons = [
        {
            "lesson_id": lid,
            "concept_id": l["concept_id"],
            "title": l.get("title", lid),
            "created_at": l.get("created_at"),
            "difficulty": l.get("difficulty"),
        }
        for lid, l in sorted(lessons.items())
        if lid not in graded_lessons
    ]

    due_reviews = [
        {
            "concept_id": c["concept_id"],
            "stage": c["stage"],
            "difficulty": c["difficulty"],
            "next_review_at": c["next_review_at"],
            "last_lesson_id": c["last_lesson_id"],
        }
        for c in sorted(concepts.values(), key=lambda x: x["next_review_at"] or "9999-99-99")
        if c["next_review_at"] and c["next_review_at"] <= ref_date and c["stage"] != "mastered"
    ]

    return {
        "schema_version": 1,
        "as_of": ref_date,
        "concepts": concepts,
        "pending_lessons": pending_lessons,
        "due_reviews": due_reviews,
        "dedup_keys": sorted(dedup_keys),
        "total_lessons": len(lessons),
        "total_events": len(events),
    }


def render_overview_markdown(profile: dict[str, Any], state: dict[str, Any]) -> str:
    lines = [
        "# 个人认知拓展总览（自动派生，请勿手工改写状态）",
        "",
        f"- 更新日期：{state['as_of']}",
        f"- 累计课程：{state['total_lessons']}｜待作答：{len(state['pending_lessons'])}｜到期迁移复习：{len(state['due_reviews'])}",
        "",
        "## 当前偏好",
        f"- 长期目标：{', '.join(profile.get('goals') or []) or '（未设置）'}",
        f"- 已掌握领域：{', '.join(profile.get('mastered_domains') or []) or '（未设置）'}",
        f"- 排除方向：{', '.join(profile.get('excluded_topics') or []) or '（无）'}",
        f"- 文章选题软偏好：邻近 {int(profile.get('topic_preference', {}).get('adjacent_ratio', 0.8) * 100)}% / 远距 {int(profile.get('topic_preference', {}).get('distant_ratio', 0.2) * 100)}%",
        "",
        "## 待作答课程",
    ]
    if state["pending_lessons"]:
        for p in state["pending_lessons"]:
            lines.append(f"- `{p['lesson_id']}` · **{p['title']}** (`{p['concept_id']}`, {p['difficulty']})")
    else:
        lines.append("- （无）")

    lines.append("")
    lines.append("## 到期延迟迁移复习")
    if state["due_reviews"]:
        for r in state["due_reviews"]:
            lines.append(f"- `{r['concept_id']}` · 阶段 `{r['stage']}` · 应复测日期 {r['next_review_at']}")
    else:
        lines.append("- （无）")

    lines.append("")
    lines.append("## 概念状态表")
    lines.append("| concept_id | 阶段 | 难度游标 | 即时最高 | 延迟迁移通过 | 下次复习 |")
    lines.append("|---|---|---|---:|---:|---|")
    if state["concepts"]:
        for c in state["concepts"].values():
            ev = c["evidence"]
            lines.append(
                f"| `{c['concept_id']}` | `{c['stage']}` | `{c['difficulty']}` | {ev['immediate_correct']}/3 | {ev['delayed_transfer_passes']} | {c['next_review_at'] or '-'} |"
            )
    else:
        lines.append("| - | - | - | - | - | - |")
    return "\n".join(lines) + "\n"


def persist_derived_views(data_dir: Path, profile: dict[str, Any], as_of: str | None = None) -> dict[str, Any]:
    state = compute_state(data_dir, as_of=as_of)
    atomic_write_json(data_dir / "state.json", state)
    atomic_write_text(data_dir / "OVERVIEW.md", render_overview_markdown(profile, state))
    return state


def append_event(data_dir: Path, event: dict[str, Any]) -> None:
    ev_path = data_dir / "events.jsonl"
    existing = ev_path.read_text(encoding="utf-8") if ev_path.is_file() else ""
    line = json.dumps(event, ensure_ascii=False, separators=(",", ":")) + "\n"
    atomic_write_text(ev_path, existing + line)


def validate_lesson_payload(raw: dict[str, Any]) -> dict[str, Any]:
    required_str = ("concept_id", "title", "learning_objective", "anchor", "decision_before", "decision_after", "falsification_criteria")
    for field in required_str:
        val = raw.get(field)
        if not isinstance(val, str) or not val.strip():
            raise ValueError(f"missing or empty required field: {field}")

    difficulty = str(raw.get("difficulty") or "standard").strip().lower()
    if difficulty not in VALID_DIFFICULTIES:
        raise ValueError(f"invalid difficulty: {difficulty}")

    exp_type = str(raw.get("exploration_type") or "adjacent").strip().lower()
    if exp_type not in VALID_EXPLORATION_TYPES:
        raise ValueError(f"invalid exploration_type: {exp_type}")

    questions = raw.get("questions")
    if not isinstance(questions, list) or len(questions) != 3:
        raise ValueError("questions must be a list of exactly 3 items (Q1, Q2, Q3)")

    seen_ids: set[str] = set()
    validated_qs: list[dict[str, Any]] = []
    for q in questions:
        if not isinstance(q, dict):
            raise ValueError("each question must be an object")
        qid = str(q.get("id") or "").strip().upper()
        if qid not in VALID_QUESTION_KINDS or qid in seen_ids:
            raise ValueError(f"question id must be unique and one of Q1/Q2/Q3, got: {qid}")
        seen_ids.add(qid)
        for qf in ("stem", "answer_key", "required_condition", "partial_credit_rule"):
            if not isinstance(q.get(qf), str) or not q[qf].strip():
                raise ValueError(f"{qid} missing required field: {qf}")
        distractors = q.get("distractor_misconceptions")
        if not isinstance(distractors, dict) or not distractors:
            raise ValueError(f"{qid} must freeze distractor_misconceptions (non-empty object)")
        validated_qs.append(
            {
                "id": qid,
                "kind": str(q.get("kind") or VALID_QUESTION_KINDS[qid]),
                "stem": q["stem"].strip(),
                "options": q.get("options") if isinstance(q.get("options"), dict) else {},
                "answer_key": q["answer_key"].strip(),
                "required_condition": q["required_condition"].strip(),
                "distractor_misconceptions": distractors,
                "partial_credit_rule": q["partial_credit_rule"].strip(),
            }
        )

    created_at = str(raw.get("created_at") or now_utc().isoformat())
    slug = re.sub(r"[^a-z0-9]+", "-", raw["concept_id"].lower()).strip("-")[:32] or "lesson"
    digest = hashlib.sha256(f"{raw['concept_id']}|{raw['title']}|{created_at}".encode("utf-8")).hexdigest()[:6]
    lesson_id = str(raw.get("lesson_id") or f"{created_at[:10].replace('-', '')}-{slug}-{digest}")

    return {
        "schema_version": 1,
        "lesson_id": lesson_id,
        "created_at": created_at,
        "host_agent": str(raw.get("host_agent") or "unknown"),
        "concept_id": raw["concept_id"].strip(),
        "aliases": [str(a).strip() for a in (raw.get("aliases") or []) if str(a).strip()],
        "prerequisites": [str(p).strip() for p in (raw.get("prerequisites") or []) if str(p).strip()],
        "title": raw["title"].strip(),
        "learning_objective": raw["learning_objective"].strip(),
        "difficulty": difficulty,
        "exploration_type": exp_type,
        "anchor": raw["anchor"].strip(),
        "decision_before": raw["decision_before"].strip(),
        "decision_after": raw["decision_after"].strip(),
        "falsification_criteria": raw["falsification_criteria"].strip(),
        "evidence_ids": [str(e).strip() for e in (raw.get("evidence_ids") or []) if str(e).strip()],
        "questions": sorted(validated_qs, key=lambda x: x["id"]),
    }


def cmd_status(data_dir: Path, as_of: str | None) -> dict[str, Any]:
    initialized = data_dir.is_dir() and ((data_dir / "profile.json").is_file() or (data_dir / "lessons").is_dir())
    profile = read_json_if_exists(data_dir / "profile.json", default_profile())
    state = compute_state(data_dir, as_of=as_of)
    return {"initialized": initialized, "profile": profile, "state": state}


def cmd_match_lesson(data_dir: Path, lesson_id: str | None, as_of: str | None) -> dict[str, Any]:
    lessons = read_lessons(data_dir)
    if lesson_id:
        if lesson_id in lessons:
            return {"status": "matched", "lesson": lessons[lesson_id]}
        return {"status": "not_found", "lesson_id": lesson_id}

    state = compute_state(data_dir, as_of=as_of)
    pending = state["pending_lessons"]
    if len(pending) == 1:
        lid = pending[0]["lesson_id"]
        return {"status": "matched", "lesson": lessons[lid]}
    if len(pending) == 0:
        return {"status": "none_pending", "pending_lessons": []}
    return {
        "status": "ambiguous",
        "message": "Multiple pending lessons exist; ask user once which lesson_id their answers refer to.",
        "pending_lessons": pending,
    }


def cmd_check_dedup(data_dir: Path, concept_id: str, objective: str, difficulty: str, as_of: str | None) -> dict[str, Any]:
    state = compute_state(data_dir, as_of=as_of)
    key = make_dedup_key(concept_id, objective, difficulty)
    return {
        "dedup_key": key,
        "is_duplicate": key in state["dedup_keys"],
        "concept_state": state["concepts"].get(concept_id),
    }


def cmd_init(data_dir: Path, as_of: str | None) -> dict[str, Any]:
    with file_lock(data_dir):
        (data_dir / "lessons").mkdir(parents=True, exist_ok=True)
        profile_path = data_dir / "profile.json"
        if not profile_path.is_file():
            profile = default_profile()
            profile["updated_at"] = now_utc().isoformat()
            atomic_write_json(profile_path, profile)
        else:
            profile = read_json_if_exists(profile_path, default_profile())
        state = persist_derived_views(data_dir, profile, as_of=as_of)
    return {"ok": True, "profile": profile, "state": state}


def cmd_set_profile(data_dir: Path, payload: dict[str, Any], as_of: str | None) -> dict[str, Any]:
    with file_lock(data_dir):
        profile = read_json_if_exists(data_dir / "profile.json", default_profile())
        for list_field in ("goals", "mastered_domains", "excluded_topics"):
            if isinstance(payload.get(list_field), list):
                profile[list_field] = [str(x).strip() for x in payload[list_field] if str(x).strip()]
        if isinstance(payload.get("topic_preference"), dict):
            adj = float(payload["topic_preference"].get("adjacent_ratio", 0.8))
            adj = min(1.0, max(0.0, adj))
            profile["topic_preference"] = {"adjacent_ratio": round(adj, 2), "distant_ratio": round(1.0 - adj, 2)}
        profile["updated_at"] = now_utc().isoformat()
        atomic_write_json(data_dir / "profile.json", profile)
        append_event(
            data_dir,
            {
                "type": "profile_updated",
                "event_id": hashlib.sha256(json.dumps(profile, sort_keys=True).encode("utf-8")).hexdigest()[:12],
                "timestamp": profile["updated_at"],
            },
        )
        state = persist_derived_views(data_dir, profile, as_of=as_of)
    return {"ok": True, "profile": profile, "state": state}


def cmd_publish_lesson(data_dir: Path, raw: dict[str, Any], as_of: str | None) -> dict[str, Any]:
    lesson = validate_lesson_payload(raw)
    with file_lock(data_dir):
        profile = read_json_if_exists(data_dir / "profile.json", default_profile())
        if not (data_dir / "profile.json").is_file():
            atomic_write_json(data_dir / "profile.json", profile)
        lesson_path = data_dir / "lessons" / f"{lesson['lesson_id']}.json"
        if lesson_path.is_file():
            existing = read_json_if_exists(lesson_path, {})
            return {"ok": True, "duplicate": True, "lesson_id": lesson["lesson_id"], "lesson": existing}
        atomic_write_json(lesson_path, lesson)
        append_event(
            data_dir,
            {
                "type": "lesson_published",
                "event_id": f"pub-{lesson['lesson_id']}",
                "lesson_id": lesson["lesson_id"],
                "concept_id": lesson["concept_id"],
                "difficulty": lesson["difficulty"],
                "timestamp": lesson["created_at"],
            },
        )
        state = persist_derived_views(data_dir, profile, as_of=as_of)
    return {"ok": True, "duplicate": False, "lesson_id": lesson["lesson_id"], "state_summary": {"pending_lessons": len(state["pending_lessons"])}}


def cmd_record_grade(data_dir: Path, raw: dict[str, Any], as_of: str | None) -> dict[str, Any]:
    lesson_id = str(raw.get("lesson_id") or "").strip()
    if not lesson_id:
        raise ValueError("lesson_id is required")
    mode = str(raw.get("mode") or "immediate").strip().lower()
    if mode not in VALID_GRADE_MODES:
        raise ValueError(f"invalid mode: {mode}")
    results = raw.get("results")
    if not isinstance(results, list) or not results:
        raise ValueError("results must be a non-empty list")
    cleaned_results: list[dict[str, Any]] = []
    for r in results:
        if not isinstance(r, dict):
            raise ValueError("each result must be an object")
        qid = str(r.get("id") or "").strip().upper()
        verdict = str(r.get("verdict") or "").strip().lower()
        if verdict not in VALID_VERDICTS:
            raise ValueError(f"invalid verdict for {qid}: {verdict}")
        entry: dict[str, Any] = {"id": qid, "verdict": verdict}
        if r.get("misconception"):
            entry["misconception"] = str(r["misconception"]).strip()
        cleaned_results.append(entry)

    graded_at = str(raw.get("graded_at") or now_utc().isoformat())
    submission_key = str(raw.get("submission_key") or "").strip()
    if not submission_key:
        canon = json.dumps({"lesson_id": lesson_id, "mode": mode, "results": cleaned_results}, sort_keys=True)
        submission_key = hashlib.sha256(canon.encode("utf-8")).hexdigest()[:16]

    with file_lock(data_dir):
        lesson_path = data_dir / "lessons" / f"{lesson_id}.json"
        if not lesson_path.is_file():
            raise ValueError(f"lesson not found: {lesson_id}")

        existing_events = read_events(data_dir)
        for ev in existing_events:
            if ev.get("type") == "assessment_graded" and ev.get("submission_key") == submission_key:
                state = compute_state(data_dir, as_of=as_of)
                return {"ok": True, "duplicate": True, "submission_key": submission_key, "state": state}

        event: dict[str, Any] = {
            "type": "assessment_graded",
            "event_id": f"grd-{submission_key}",
            "submission_key": submission_key,
            "lesson_id": lesson_id,
            "mode": mode,
            "grader_agent": str(raw.get("grader_agent") or "unknown"),
            "graded_at": graded_at,
            "results": cleaned_results,
        }
        if "transfer_passed" in raw:
            event["transfer_passed"] = bool(raw["transfer_passed"])

        append_event(data_dir, event)
        profile = read_json_if_exists(data_dir / "profile.json", default_profile())
        state = persist_derived_views(data_dir, profile, as_of=as_of)
        lesson = read_json_if_exists(lesson_path, {})
        cid = lesson.get("concept_id")
        return {
            "ok": True,
            "duplicate": False,
            "submission_key": submission_key,
            "concept_state": state["concepts"].get(cid),
        }


def load_json_input(file_arg: str | None) -> dict[str, Any]:
    if file_arg and file_arg != "-":
        raw = Path(file_arg).read_text(encoding="utf-8")
    else:
        raw = sys.stdin.read()
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("input JSON must be an object")
    return data


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Agent-agnostic learning state store.")
    parser.add_argument("--home", help="Config home directory (default: ~/.baku-cognitive-expander or $BAKU_COGNITIVE_HOME)")
    parser.add_argument("--data-dir", help="Explicit override for learning archive directory")
    parser.add_argument("--as-of", help="Reference date YYYY-MM-DD for due review calculation")

    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status", help="Read-only status, pending lessons, and due reviews")
    p_match = sub.add_parser("match-lesson", help="Read-only match of a pending lesson and frozen rubric")
    p_match.add_argument("--lesson-id", help="Explicit lesson_id to load")
    p_dedup = sub.add_parser("check-dedup", help="Read-only dedup check by concept_id + objective + difficulty")
    p_dedup.add_argument("--concept-id", required=True)
    p_dedup.add_argument("--objective", required=True)
    p_dedup.add_argument("--difficulty", required=True)

    sub.add_parser("init", help="Initialize learning archive directory")
    p_prof = sub.add_parser("set-profile", help="Update user profile JSON from --file or stdin")
    p_prof.add_argument("--file", default="-")
    p_pub = sub.add_parser("publish-lesson", help="Freeze lesson + 3-question rubric from --file or stdin")
    p_pub.add_argument("--file", default="-")
    p_grd = sub.add_parser("record-grade", help="Record idempotent grading event from --file or stdin")
    p_grd.add_argument("--file", default="-")
    sub.add_parser("rebuild", help="Rebuild state.json and OVERVIEW.md from lessons/ and events.jsonl")

    args = parser.parse_args(argv)
    data_dir = resolve_data_dir(args.home, args.data_dir)

    try:
        if args.cmd == "status":
            out = cmd_status(data_dir, args.as_of)
        elif args.cmd == "match-lesson":
            out = cmd_match_lesson(data_dir, args.lesson_id, args.as_of)
        elif args.cmd == "check-dedup":
            out = cmd_check_dedup(data_dir, args.concept_id, args.objective, args.difficulty, args.as_of)
        elif args.cmd == "init":
            out = cmd_init(data_dir, args.as_of)
        elif args.cmd == "set-profile":
            out = cmd_set_profile(data_dir, load_json_input(args.file), args.as_of)
        elif args.cmd == "publish-lesson":
            out = cmd_publish_lesson(data_dir, load_json_input(args.file), args.as_of)
        elif args.cmd == "record-grade":
            out = cmd_record_grade(data_dir, load_json_input(args.file), args.as_of)
        elif args.cmd == "rebuild":
            with file_lock(data_dir):
                profile = read_json_if_exists(data_dir / "profile.json", default_profile())
                state = persist_derived_views(data_dir, profile, as_of=args.as_of)
            out = {"ok": True, "state": state}
        else:
            raise ValueError(f"unknown command: {args.cmd}")
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False), file=sys.stderr)
        return 1

    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
