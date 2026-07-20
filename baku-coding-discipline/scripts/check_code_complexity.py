#!/usr/bin/env python3
"""Check objective complexity signals for business source files.

This is a guardrail, not an architecture judge. It intentionally reports
possible violations so a reviewer can inspect responsibilities and boundaries.
Python symbols use the AST; other supported languages use conservative
brace-based heuristics.
"""

from __future__ import annotations

import argparse
import ast
import fnmatch
import re
import sys
from dataclasses import dataclass
from pathlib import Path


DEFAULT_EXTENSIONS = {
    ".c",
    ".cc",
    ".cpp",
    ".cs",
    ".go",
    ".java",
    ".js",
    ".jsx",
    ".kt",
    ".php",
    ".py",
    ".rb",
    ".rs",
    ".swift",
    ".ts",
    ".tsx",
}
DEFAULT_EXCLUDED_PARTS = {
    ".git",
    ".next",
    ".venv",
    "__pycache__",
    "build",
    "coverage",
    "dist",
    "gen",
    "generated",
    "node_modules",
    "target",
    "templates",
    "vendor",
    "venv",
}
GENERATED_MARKERS = ("@generated", "code generated", "do not edit")
CLASS_PATTERN = re.compile(r"\b(class|interface|struct|enum)\s+[A-Za-z_$][\w$]*")
FUNCTION_PATTERN = re.compile(
    r"\b(?:async\s+)?(?:function\s+[A-Za-z_$][\w$]*|[A-Za-z_$][\w$]*\s*\([^;{}]*\)\s*\{)"
)
CONTROL_PATTERN = re.compile(r"\b(if|for|while|catch|case)\b|&&|\|\||\?(?!=)")


@dataclass(frozen=True)
class Finding:
    severity: str
    path: Path
    line: int
    message: str


def parse_extensions(value: str) -> set[str]:
    extensions = set()
    for item in value.split(","):
        item = item.strip().lower()
        if not item:
            continue
        extensions.add(item if item.startswith(".") else f".{item}")
    return extensions


def is_excluded(path: Path, root: Path, patterns: list[str]) -> bool:
    relative = path.relative_to(root).as_posix()
    if any(part in DEFAULT_EXCLUDED_PARTS for part in path.parts):
        return True
    return any(
        pattern in path.parts
        or fnmatch.fnmatch(relative, pattern)
        or fnmatch.fnmatch(path.name, pattern)
        for pattern in patterns
    )


def is_generated(path: Path, text: str) -> bool:
    if any(part.lower() in {"generated", "gen"} for part in path.parts):
        return True
    header = "\n".join(text.splitlines()[:40]).lower()
    return any(marker in header for marker in GENERATED_MARKERS)


def python_complexity_increment(node: ast.AST, match_type: type[ast.AST] | None) -> int:
    if isinstance(node, (ast.If, ast.For, ast.AsyncFor, ast.While, ast.ExceptHandler, ast.IfExp)):
        return 1
    if isinstance(node, ast.BoolOp):
        return max(0, len(node.values) - 1)
    if match_type is not None and isinstance(node, match_type):
        return len(node.cases)
    return 0


def python_complexity(node: ast.AST) -> int:
    complexity = 1
    match_type = getattr(ast, "Match", None)
    for child in ast.walk(node):
        if child is node:
            continue
        complexity += python_complexity_increment(child, match_type)
    return complexity


def python_nesting(node: ast.AST) -> int:
    control_types = (ast.If, ast.For, ast.AsyncFor, ast.While, ast.Try, ast.With, ast.AsyncWith)

    def walk(current: ast.AST, depth: int) -> int:
        next_depth = depth + 1 if isinstance(current, control_types) else depth
        maximum = next_depth
        for child in ast.iter_child_nodes(current):
            maximum = max(maximum, walk(child, next_depth))
        return maximum

    return max(0, walk(node, 0))


def python_symbol_findings(
    path: Path,
    node: ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef,
    class_limit: int,
    function_limit: int,
    complexity_limit: int,
    nesting_limit: int,
) -> list[Finding]:
    findings: list[Finding] = []
    end = getattr(node, "end_lineno", node.lineno)
    length = end - node.lineno + 1
    is_class = isinstance(node, ast.ClassDef)
    kind = "类" if is_class else "方法"
    limit = class_limit if is_class else function_limit

    if length > limit:
        findings.append(Finding("WARN", path, node.lineno, f"{kind} {node.name} {length} 行，超过 {limit} 行"))
    if is_class:
        return findings

    complexity = python_complexity(node)
    if complexity > complexity_limit:
        findings.append(Finding("WARN", path, node.lineno, f"方法 {node.name} 圈复杂度约 {complexity}，超过 {complexity_limit}"))
    nesting = python_nesting(node)
    if nesting > nesting_limit:
        findings.append(Finding("WARN", path, node.lineno, f"方法 {node.name} 控制嵌套约 {nesting} 层，超过 {nesting_limit} 层"))
    return findings


def python_findings(
    path: Path,
    text: str,
    class_limit: int,
    function_limit: int,
    complexity_limit: int,
    nesting_limit: int,
) -> list[Finding]:
    try:
        tree = ast.parse(text, filename=str(path))
    except SyntaxError as error:
        return [Finding("WARN", path, error.lineno or 1, f"无法解析 Python，跳过 AST 复杂度检查: {error.msg}")]

    findings: list[Finding] = []
    for node in ast.walk(tree):
        if not isinstance(node, (ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        findings.extend(python_symbol_findings(path, node, class_limit, function_limit, complexity_limit, nesting_limit))
    return findings


def brace_symbol_start(line: str, depth: int, class_limit: int, function_limit: int) -> tuple[str, int, int] | None:
    if CLASS_PATTERN.search(line):
        return ("类", depth, class_limit)
    is_function = FUNCTION_PATTERN.search(line) and not re.search(r"\b(if|for|while|switch|catch)\s*\(", line)
    if is_function:
        return ("方法", depth, function_limit)
    return None


def brace_closed_findings(
    path: Path,
    active: list[tuple[str, int, int, int]],
    index: int,
    depth: int,
) -> list[Finding]:
    findings: list[Finding] = []
    for kind, start, base_depth, limit in list(active):
        if depth > base_depth or index <= start:
            continue
        length = index - start + 1
        if length > limit:
            findings.append(Finding("WARN", path, start, f"{kind}约 {length} 行，超过 {limit} 行（非 Python 为启发式估算）"))
        active.remove((kind, start, base_depth, limit))
    return findings


def brace_unclosed_findings(
    path: Path,
    active: list[tuple[str, int, int, int]],
    total_lines: int,
) -> list[Finding]:
    findings: list[Finding] = []
    for kind, start, _base_depth, limit in active:
        length = total_lines - start + 1
        if length > limit:
            findings.append(Finding("WARN", path, start, f"{kind}约 {length} 行，超过 {limit} 行（非 Python 为启发式估算）"))
    return findings


def brace_findings(path: Path, lines: list[str], class_limit: int, function_limit: int) -> list[Finding]:
    """Return conservative size warnings for non-Python files."""
    findings: list[Finding] = []
    active: list[tuple[str, int, int, int]] = []
    depth = 0
    for index, line in enumerate(lines, start=1):
        symbol = brace_symbol_start(line, depth, class_limit, function_limit)
        if symbol:
            active.append((symbol[0], index, symbol[1], symbol[2]))
        depth += line.count("{") - line.count("}")
        findings.extend(brace_closed_findings(path, active, index, depth))
    findings.extend(brace_unclosed_findings(path, active, len(lines)))
    return findings


def collect_files(root: Path, extensions: set[str], patterns: list[str]) -> list[Path]:
    return sorted(
        path
        for path in root.rglob("*")
        if path.is_file()
        and path.suffix.lower() in extensions
        and not is_excluded(path, root, patterns)
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="检查业务源码的文件、类、方法和复杂度信号")
    parser.add_argument("root", nargs="?", default=".", help="待检查的代码根目录，默认当前目录")
    parser.add_argument("--extensions", default=','.join(sorted(DEFAULT_EXTENSIONS)), help="逗号分隔的扩展名")
    parser.add_argument("--exclude", action="append", default=[], help="额外排除的相对路径或 glob，可重复传入")
    parser.add_argument("--file-warning", type=int, default=800)
    parser.add_argument("--file-block", type=int, default=1200)
    parser.add_argument("--class-limit", type=int, default=500)
    parser.add_argument("--function-limit", type=int, default=60)
    parser.add_argument("--complexity-limit", type=int, default=10)
    parser.add_argument("--nesting-limit", type=int, default=3)
    parser.add_argument("--strict", action="store_true", help="将所有 WARN 也作为失败退出")
    return parser


def main() -> int:
    args = build_parser().parse_args()
    root = Path(args.root).resolve()
    if not root.is_dir():
        print(f"FAIL: 根目录不存在或不是目录: {root}", file=sys.stderr)
        return 2

    findings: list[Finding] = []
    scanned = 0
    skipped_generated = 0
    for path in collect_files(root, parse_extensions(args.extensions), args.exclude):
        text = path.read_text(encoding="utf-8", errors="replace")
        if is_generated(path, text):
            skipped_generated += 1
            continue
        scanned += 1
        line_count = len(text.splitlines())
        relative = path.relative_to(root)
        if line_count > args.file_block:
            findings.append(Finding("FAIL", relative, 1, f"文件 {line_count} 行，超过阻断阈值 {args.file_block}，必须拆分或记录受审查的例外"))
        elif line_count > args.file_warning:
            findings.append(Finding("WARN", relative, 1, f"文件 {line_count} 行，超过预警阈值 {args.file_warning}，暂停追加并检查模块边界"))

        if path.suffix.lower() == ".py":
            findings.extend(python_findings(relative, text, args.class_limit, args.function_limit, args.complexity_limit, args.nesting_limit))
        else:
            findings.extend(brace_findings(relative, text.splitlines(), args.class_limit, args.function_limit))

    for finding in findings:
        print(f"{finding.severity}: {finding.path}:{finding.line}: {finding.message}")
    fail_count = sum(finding.severity == "FAIL" or args.strict for finding in findings)
    print(f"扫描 {scanned} 个业务源码文件，跳过 {skipped_generated} 个生成/模板文件，发现 {len(findings)} 个问题")
    return 1 if fail_count else 0


if __name__ == "__main__":
    raise SystemExit(main())
