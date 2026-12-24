#!/usr/bin/env python3
"""Synthetic unit tests for harvest_context.py."""

from __future__ import annotations

import datetime as dt
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "harvest_context.py"


def run_harvest(*args: str, env: dict[str, str] | None = None) -> dict:
    merged_env = os.environ.copy()
    if env:
        merged_env.update(env)
    proc = subprocess.run(
        [sys.executable, "-B", str(SCRIPT), *args],
        capture_output=True,
        text=True,
        env=merged_env,
        check=True,
    )
    return json.loads(proc.stdout)


class TestHarvestContext(unittest.TestCase):
    def test_unconfigured_sources_degrades_gracefully_without_scanning_home(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            res = run_harvest("--home", tmp)
            self.assertEqual(res["events"], [])
            self.assertEqual(res["coverage"][0]["status"], "unconfigured")
            self.assertTrue(res["untrusted_local_evidence"])

    def test_cross_agent_dedup_counts_same_task_once(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            today = dt.datetime.now(dt.timezone.utc).date().isoformat()
            for agent in ("agent_a", "agent_b", "agent_c"):
                p = root / agent / "events.jsonl"
                p.parent.mkdir(parents=True)
                rec = {
                    "date": today,
                    "actor": "user",
                    "kind": "decision",
                    "topic": "实验评估",
                    "summary": "对比渠道转化率时发现样本筛选偏差",
                    "task_key": "channel-conversion-eval",
                }
                p.write_text(json.dumps(rec, ensure_ascii=False) + "\n", encoding="utf-8")

            sources = {
                "version": 1,
                "sources": [
                    {"id": "codex_mock", "adapter": "sanitized_jsonl", "root": str(root / "agent_a")},
                    {"id": "claude_mock", "adapter": "sanitized_jsonl", "root": str(root / "agent_b")},
                    {"id": "mira_mock", "adapter": "sanitized_jsonl", "root": str(root / "agent_c")},
                ],
            }
            src_file = root / "sources.json"
            src_file.write_text(json.dumps(sources), encoding="utf-8")

            res = run_harvest("--home", tmp, "--sources-file", str(src_file))
            self.assertEqual(len(res["events"]), 1)
            self.assertEqual(sorted(res["events"][0]["sources"]), ["claude_mock", "codex_mock", "mira_mock"])

    def test_blocks_symlinks_sensitive_files_and_redacts_secrets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            notes = root / "notes"
            notes.mkdir()
            outside = root / "outside_secret.md"
            outside.write_text("# Outside\nTOP SECRET OUTSIDE DATA\n", encoding="utf-8")

            # 1. Symlink escape
            (notes / "escape.md").symlink_to(outside)
            # 2. Sensitive filename & folder
            (notes / ".env.md").write_text("# Env\nAPI_KEY=sk-1234567890abcdef123456\n", encoding="utf-8")
            acc_dir = notes / "账号"
            acc_dir.mkdir()
            (acc_dir / "bank.md").write_text("# Bank\npassword=supersecret\n", encoding="utf-8")
            # 3. Normal note containing an accidentally pasted secret
            (notes / "normal.md").write_text(
                "# 设计因果推断实验\n排查转化率波动时误贴了 token sk-abcdef1234567890abcdef12 和 Bearer eyJhbGciOiJIUzI1NiJ9.eyJhIjoxfQ.abcdef1234567890\n",
                encoding="utf-8",
            )

            sources = {
                "version": 1,
                "sources": [
                    {"id": "notes", "adapter": "markdown_dir", "root": str(notes)},
                    {"id": "bad_adapter", "adapter": "shell_exec", "root": str(notes)},
                    {"id": "sensitive_root", "adapter": "markdown_dir", "root": str(acc_dir)},
                ],
            }
            src_file = root / "sources.json"
            src_file.write_text(json.dumps(sources), encoding="utf-8")

            res = run_harvest("--home", tmp, "--sources-file", str(src_file))
            serialized = json.dumps(res, ensure_ascii=False)
            self.assertNotIn("TOP SECRET OUTSIDE DATA", serialized)
            self.assertNotIn("supersecret", serialized)
            self.assertNotIn("sk-abcdef1234567890abcdef12", serialized)
            self.assertNotIn("eyJhbGciOiJIUzI1NiJ9", serialized)
            self.assertIn("[REDACTED]", serialized)
            self.assertEqual(len(res["events"]), 1)

            cov_map = {c["source"]: c["status"] for c in res["coverage"]}
            self.assertEqual(cov_map["bad_adapter"], "blocked")
            self.assertEqual(cov_map["sensitive_root"], "blocked")

    def test_window_fallback_7_to_30_days_and_byte_budget(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_dir = root / "jsonl"
            data_dir.mkdir()
            old_day = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=15)).date().isoformat()
            lines = []
            for i in range(10):
                lines.append(
                    json.dumps(
                        {
                            "date": old_day,
                            "actor": "user",
                            "kind": "decision",
                            "topic": f"架构决策议题-{i}",
                            "summary": f"第 {i} 个独立的跨模块边界设计与失败语义权衡讨论" + ("背景详情" * 8),
                            "task_key": f"unique-decision-{i}",
                        },
                        ensure_ascii=False,
                    )
                )
            (data_dir / "items.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")

            src_file = root / "sources.json"
            src_file.write_text(
                json.dumps({"version": 1, "sources": [{"id": "s1", "adapter": "sanitized_jsonl", "root": str(data_dir)}]}),
                encoding="utf-8",
            )

            res = run_harvest("--home", tmp, "--sources-file", str(src_file), "--days", "7", "--fallback-days", "30", "--max-output-bytes", "900")
            self.assertEqual(res["window_days_used"], 30)
            self.assertTrue(res["truncated"])
            self.assertLessEqual(len(json.dumps(res, ensure_ascii=False, indent=2).encode("utf-8")), 900)

    def test_round_robin_prevents_single_noisy_source_monopoly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            today = dt.datetime.now(dt.timezone.utc).date().isoformat()
            noisy_dir = root / "noisy"
            quiet_dir = root / "quiet"
            noisy_dir.mkdir()
            quiet_dir.mkdir()
            noisy_lines = [
                json.dumps(
                    {
                        "date": today,
                        "actor": "user",
                        "kind": "decision",
                        "topic": f"高噪声源议题-{i}",
                        "summary": f"来自单源的第 {i} 条不同工作记录详情",
                        "task_key": f"noisy-{i}",
                    },
                    ensure_ascii=False,
                )
                for i in range(10)
            ]
            (noisy_dir / "a.jsonl").write_text("\n".join(noisy_lines) + "\n", encoding="utf-8")
            (quiet_dir / "b.jsonl").write_text(
                json.dumps(
                    {
                        "date": (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)).date().isoformat(),
                        "actor": "user",
                        "kind": "note",
                        "topic": "低频笔记源洞察",
                        "summary": "来自知识库的因果推断思考记录",
                        "task_key": "quiet-1",
                    },
                    ensure_ascii=False,
                )
                + "\n",
                encoding="utf-8",
            )
            src_file = root / "sources.json"
            src_file.write_text(
                json.dumps(
                    {
                        "version": 1,
                        "sources": [
                            {"id": "noisy_agent", "adapter": "sanitized_jsonl", "root": str(noisy_dir)},
                            {"id": "quiet_notes", "adapter": "sanitized_jsonl", "root": str(quiet_dir)},
                        ],
                    }
                ),
                encoding="utf-8",
            )
            res = run_harvest("--home", tmp, "--sources-file", str(src_file), "--max-events", "4", "--max-output-bytes", "4096")
            all_sources = {s for ev in res["events"] for s in ev["sources"]}
            self.assertIn("quiet_notes", all_sources)
            self.assertIn("noisy_agent", all_sources)


if __name__ == "__main__":
    unittest.main()
