#!/usr/bin/env python3
"""Validate structural integrity, link symmetry, and secret hygiene of baku-coding-discipline."""

from __future__ import annotations

import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = [
    "SKILL.md",
    "README.md",
    "LICENSE",
    "CHANGELOG.md",
    "CONTRIBUTING.md",
    "references/design-and-boundaries.md",
    "references/verification-and-review.md",
    "references/git-hygiene.md",
    "scripts/check_code_complexity.py",
    "scripts/validate.py",
]
SECRET_PATTERNS = [
    re.compile(r"gh[oprsu]_[A-Za-z0-9_]{20,}"),
    re.compile(r"sk-[A-Za-z0-9_-]{20,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"(?i)(api[_-]?key|secret|token)\s*[:=]\s*['\"][^'\"]{12,}['\"]"),
]
LOCAL_LINK = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
REFERENCE_LINK = re.compile(r"\[[^\]]+\]\(references/([^)#]+)(?:#[^)]+)?\)")


def fail(message: str) -> None:
    print(f"FAIL: {message}", file=sys.stderr)
    raise SystemExit(1)


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def check_required_files() -> None:
    missing = [name for name in REQUIRED_FILES if not (ROOT / name).is_file()]
    if missing:
        fail(f"缺少必需文件: {', '.join(missing)}")


def check_skill_frontmatter() -> None:
    text = read(ROOT / "SKILL.md")
    if not text.startswith("---\n"):
        fail("SKILL.md 必须以 YAML frontmatter 开头")

    end = text.find("\n---\n", 4)
    if end == -1:
        fail("SKILL.md frontmatter 没有闭合")

    frontmatter = text[4:end]
    for field in ("name:", "description:"):
        if field not in frontmatter:
            fail(f"SKILL.md frontmatter 缺少 {field}")

    frontmatter_lines = {line.strip() for line in frontmatter.splitlines()}
    expected_name = ROOT.name
    if f"name: {expected_name}" not in frontmatter_lines:
        fail(f"SKILL.md frontmatter name 必须等于目录名: {expected_name}")


def should_skip_link(target: str) -> bool:
    return (
        target.startswith("http://")
        or target.startswith("https://")
        or target.startswith("mailto:")
        or target.startswith("#")
    )


def strip_fenced_code(text: str) -> str:
    return re.sub(r"```[\s\S]*?```", "", text)


def check_markdown_links() -> None:
    for path in ROOT.rglob("*.md"):
        text = strip_fenced_code(read(path))
        for match in LOCAL_LINK.finditer(text):
            target = match.group(1).strip()
            if should_skip_link(target):
                continue
            local_path = (path.parent / target.split("#", 1)[0]).resolve()
            try:
                local_path.relative_to(ROOT)
            except ValueError:
                fail(f"{path.relative_to(ROOT)} 链接到仓库外部: {target}")
            if not local_path.exists():
                fail(f"{path.relative_to(ROOT)} 存在失效链接: {target}")


def check_reference_symmetry() -> None:
    skill_text = strip_fenced_code(read(ROOT / "SKILL.md"))
    referenced = {match.group(1) for match in REFERENCE_LINK.finditer(skill_text)}
    actual = {path.name for path in (ROOT / "references").glob("*.md")}

    unlinked = sorted(actual - referenced)
    if unlinked:
        fail(f"references/ 存在未被 SKILL.md 引用的孤立文件: {', '.join(unlinked)}")

    missing = sorted(referenced - actual)
    if missing:
        fail(f"SKILL.md 引用了不存在的 reference: {', '.join(missing)}")


def check_long_references_have_toc() -> None:
    for path in (ROOT / "references").glob("*.md"):
        text = read(path)
        if len(text.splitlines()) > 100 and "## 目录" not in text:
            fail(f"{path.relative_to(ROOT)} 超过 100 行但缺少目录")


def check_for_obvious_secrets() -> None:
    for path in ROOT.rglob("*"):
        if not path.is_file() or ".git" in path.parts or path.name == ".DS_Store":
            continue
        try:
            text = read(path)
        except UnicodeDecodeError:
            continue
        for pattern in SECRET_PATTERNS:
            if pattern.search(text):
                fail(f"{path.relative_to(ROOT)} 可能包含密钥")


def main() -> None:
    check_required_files()
    check_skill_frontmatter()
    check_reference_symmetry()
    check_long_references_have_toc()
    check_markdown_links()
    check_for_obvious_secrets()
    print("OK: baku-coding-discipline skill 包校验通过")


if __name__ == "__main__":
    main()
