#!/usr/bin/env python3
"""Synthetic unit tests for learning_state.py."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "learning_state.py"


def run_state(*args: str, stdin_obj: dict | None = None, expect_ok: bool = True) -> tuple[int, dict]:
    proc = subprocess.run(
        [sys.executable, "-B", str(SCRIPT), *args],
        input=(json.dumps(stdin_obj, ensure_ascii=False) if stdin_obj is not None else None),
        capture_output=True,
        text=True,
        check=False,
    )
    if expect_ok:
        assert proc.returncode == 0, f"cmd failed: {proc.stderr}"
    raw = proc.stdout.strip() or proc.stderr.strip()
    return proc.returncode, json.loads(raw)


def sample_lesson(concept_id: str, lesson_id: str, title: str, difficulty: str = "standard") -> dict:
    return {
        "lesson_id": lesson_id,
        "created_at": "2026-12-20T10:00:00+00:00",
        "host_agent": "codex",
        "concept_id": concept_id,
        "aliases": ["选择偏差"],
        "prerequisites": ["stats.conditional_probability"],
        "title": title,
        "learning_objective": "区分渠道转化率差异与人群筛选偏差",
        "difficulty": difficulty,
        "exploration_type": "adjacent",
        "anchor": "已能比较不同渠道的整体转化率",
        "decision_before": "按整体转化率直接追加预算",
        "decision_after": "先校验人群构成与进入机制再分配预算",
        "falsification_criteria": "若用户近期评估已主动按进入条件分层对照，则撤销此盲区",
        "evidence_ids": ["e01", "e02"],
        "questions": [
            {
                "id": "Q1",
                "kind": "discrimination",
                "stem": "判断下列哪种现象属于选择偏差而非随机波动",
                "options": {"A": "仅统计主动反馈者", "B": "样本量略小"},
                "answer_key": "A",
                "required_condition": "样本进入观测集合的概率与结果相关",
                "distractor_misconceptions": {"B": "混淆样本方差与系统性筛选"},
                "partial_credit_rule": "指出非随机进入但未说明与结果相关性",
            },
            {
                "id": "Q2",
                "kind": "transfer",
                "stem": "健身房续费调研只访谈高频到店会员，结论偏高的核心原因是什么",
                "answer_key": "高频到店群体本身留存意愿更高，导致样本选择偏差",
                "required_condition": "把到店频率与续费意愿的相关筛选迁移到新领域",
                "distractor_misconceptions": {"survey_length": "归因于问卷太长而非抽样机制"},
                "partial_credit_rule": "识别出样本不具代表性但未说明方向性高估",
            },
            {
                "id": "Q3",
                "kind": "boundary_flip",
                "stem": "若改为按入会时间完全随机抽取 500 名会员强制回访，原结论是否仍因选择偏差失效",
                "answer_key": "不再因抽样选择偏差失效（除非出现显著非随机拒答）",
                "required_condition": "识别随机抽样消除进入机制偏差，并注意无应答边界",
                "distractor_misconceptions": {"always_biased": "认为只要抽样就一定有选择偏差"},
                "partial_credit_rule": "判断翻转正确但未提及无应答前提",
            },
        ],
    }


class TestLearningState(unittest.TestCase):
    def test_readonly_status_creates_no_files_or_dirs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "uninitialized_dir"
            _, res = run_state("--data-dir", str(target), "status")
            self.assertFalse(res["initialized"])
            self.assertFalse(target.exists())

    def test_config_json_redirects_data_dir_seamlessly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp) / "dot_home"
            custom = Path(tmp) / "my_vault" / "cognitive"
            home.mkdir()
            (home / "config.json").write_text(json.dumps({"data_dir": str(custom)}), encoding="utf-8")

            run_state("--home", str(home), "init")
            self.assertTrue((custom / "profile.json").is_file())
            self.assertTrue((custom / "OVERVIEW.md").is_file())
            self.assertFalse((home / "profile.json").exists())

    def test_cross_agent_no_collision_idempotent_grading_and_delayed_mastery(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            d = str(Path(tmp) / "archive")
            run_state("--data-dir", d, "--as-of", "2026-12-20", "init")

            # Publish 2 pending lessons
            l1 = sample_lesson("causal.selection_bias", "lesson_001", "先看两群人为什么在这里")
            l2 = sample_lesson("incentive.goodhart", "lesson_002", "指标变成目标的那一刻")
            run_state("--data-dir", d, "--as-of", "2026-12-20", "publish-lesson", stdin_obj=l1)
            run_state("--data-dir", d, "--as-of", "2026-12-20", "publish-lesson", stdin_obj=l2)

            # Ambiguous match when 2 lessons are pending
            _, match_res = run_state("--data-dir", d, "match-lesson")
            self.assertEqual(match_res["status"], "ambiguous")
            self.assertEqual(len(match_res["pending_lessons"]), 2)

            # Explicit match returns frozen rubric
            _, matched = run_state("--data-dir", d, "match-lesson", "--lesson-id", "lesson_001")
            self.assertEqual(matched["status"], "matched")
            self.assertEqual(len(matched["lesson"]["questions"]), 3)

            # Immediate 3/3 in Claude Code -> awaiting_transfer (NOT mastered!)
            grade_payload = {
                "lesson_id": "lesson_001",
                "mode": "immediate",
                "grader_agent": "claude",
                "graded_at": "2026-12-20T12:00:00+00:00",
                "submission_key": "sub-001",
                "results": [
                    {"id": "Q1", "verdict": "correct"},
                    {"id": "Q2", "verdict": "correct"},
                    {"id": "Q3", "verdict": "correct"},
                ],
            }
            _, g1 = run_state("--data-dir", d, "--as-of", "2026-12-20", "record-grade", stdin_obj=grade_payload)
            self.assertFalse(g1["duplicate"])
            self.assertEqual(g1["concept_state"]["stage"], "awaiting_transfer")
            self.assertEqual(g1["concept_state"]["evidence"]["immediate_attempts"], 1)

            # Duplicate submission is idempotent (no double-counting)
            _, g_dup = run_state("--data-dir", d, "--as-of", "2026-12-20", "record-grade", stdin_obj=grade_payload)
            self.assertTrue(g_dup["duplicate"])
            _, st_after_dup = run_state("--data-dir", d, "--as-of", "2026-12-20", "status")
            self.assertEqual(
                st_after_dup["state"]["concepts"]["causal.selection_bias"]["evidence"]["immediate_attempts"],
                1,
            )

            # Now only lesson_002 is pending -> auto-matches cleanly
            _, single_match = run_state("--data-dir", d, "match-lesson")
            self.assertEqual(single_match["status"], "matched")
            self.assertEqual(single_match["lesson"]["lesson_id"], "lesson_002")

            # After 7 days, causal.selection_bias appears in due_reviews
            _, st_due = run_state("--data-dir", d, "--as-of", "2026-12-28", "status")
            due_ids = [r["concept_id"] for r in st_due["state"]["due_reviews"]]
            self.assertIn("causal.selection_bias", due_ids)

            # Delayed unprompted transfer pass -> finally mastered & difficulty advances
            delayed_payload = {
                "lesson_id": "lesson_001",
                "mode": "delayed_transfer",
                "grader_agent": "antigravity",
                "graded_at": "2026-12-28T09:00:00+00:00",
                "transfer_passed": True,
                "results": [{"id": "Q2", "verdict": "correct"}],
            }
            _, g_delayed = run_state("--data-dir", d, "--as-of", "2026-12-28", "record-grade", stdin_obj=delayed_payload)
            self.assertEqual(g_delayed["concept_state"]["stage"], "mastered")
            self.assertEqual(g_delayed["concept_state"]["difficulty"], "advanced")

            # Dedup key distinguishes objective & difficulty
            _, d_same = run_state(
                "--data-dir", d, "check-dedup",
                "--concept-id", "causal.selection_bias",
                "--objective", "区分渠道转化率差异与人群筛选偏差",
                "--difficulty", "standard",
            )
            self.assertTrue(d_same["is_duplicate"])
            _, d_deeper = run_state(
                "--data-dir", d, "check-dedup",
                "--concept-id", "causal.selection_bias",
                "--objective", "区分渠道转化率差异与人群筛选偏差",
                "--difficulty", "advanced",
            )
            self.assertFalse(d_deeper["is_duplicate"])


if __name__ == "__main__":
    unittest.main()
