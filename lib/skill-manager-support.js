"use strict";

const childProcess = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const fsp = require("fs/promises");
const os = require("os");
const path = require("path");

async function ensureSourceRepo(context, source) {
  const key = sourceKey(source);
  const repoDir = path.join(context.sourceRoot, key);
  if (!fs.existsSync(repoDir)) {
    await fsp.mkdir(path.dirname(repoDir), { recursive: true });
    runGit(["clone", source, repoDir], context.home);
  } else {
    runGit(["fetch", "--all", "--tags", "--prune"], repoDir);
  }
  return { key, source, repoDir };
}

function normalizeSource(source) {
  const localPath = path.resolve(source);
  if (fs.existsSync(localPath)) {
    return localPath;
  }
  if (/^[\w.-]+\/[\w.-]+$/.test(source)) {
    return `https://github.com/${source}.git`;
  }
  if (/^(https?:\/\/|git@|ssh:\/\/)/.test(source) || source.endsWith(".git")) {
    return source;
  }
  throw new Error(`source 不是 owner/repo 或 Git URL: ${source}`);
}

function sourceKey(source) {
  return `${source.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-|-$/g, "")}-${crypto
    .createHash("sha1")
    .update(source)
    .digest("hex")
    .slice(0, 10)}`;
}

function defaultBranch(repoDir) {
  try {
    return runGit(["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], repoDir).replace(/^origin\//, "");
  } catch {
    return "main";
  }
}

function resolveCommit(repoDir, ref) {
  return runGit(["rev-parse", ref.startsWith("origin/") ? ref : `origin/${ref}`], repoDir, true)
    || runGit(["rev-parse", ref], repoDir);
}

async function findSkillPathAtCommit(repoDir, commit, skillName) {
  const tempRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "skills-tree-"));
  try {
    await exportRepo(repoDir, commit, tempRoot);
    const skillDir = await findSkillDir(tempRoot, skillName);
    return path.relative(tempRoot, skillDir);
  } finally {
    await fsp.rm(tempRoot, { recursive: true, force: true });
  }
}

async function materializeSkill(repoDir, commit, skillPath, target) {
  const tempRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "skills-export-"));
  try {
    await exportRepo(repoDir, commit, tempRoot, skillPath);
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.cp(path.join(tempRoot, skillPath), target, { recursive: true });
  } finally {
    await fsp.rm(tempRoot, { recursive: true, force: true });
  }
}

async function exportRepo(repoDir, commit, target, subpath) {
  const archive = childProcess.spawnSync("git", ["archive", commit, ...(subpath ? ["--", subpath] : [])], {
    cwd: repoDir,
    maxBuffer: 64 * 1024 * 1024
  });
  if (archive.status !== 0) {
    throw new Error(archive.stderr.toString() || `git archive failed for ${commit}`);
  }
  const result = childProcess.spawnSync("tar", ["-xf", "-", "-C", target], { input: archive.stdout });
  if (result.status !== 0) {
    throw new Error(result.stderr.toString() || "tar extraction failed");
  }
}

async function findSkillDir(root, skillName) {
  const files = await findSkillFiles(root, 4);
  const matches = [];
  for (const file of files) {
    const dir = path.dirname(file);
    if (path.basename(dir) === skillName || await readSkillName(file) === skillName) {
      matches.push(dir);
    }
  }
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) throw new Error(`found multiple skills named "${skillName}": ${matches.join(", ")}`);
  throw new Error(`could not find skill "${skillName}". Available: ${files.map((file) => path.dirname(path.relative(root, file))).join(", ") || "(none)"}`);
}

async function findSkillFiles(root, maxDepth) {
  const results = [];
  async function walk(dir, depth) {
    if (depth > maxDepth) return;
    for (const entry of await fsp.readdir(dir, { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const entryPath = path.join(dir, entry.name);
      if (entry.isFile() && entry.name === "SKILL.md") results.push(entryPath);
      else if (entry.isDirectory()) await walk(entryPath, depth + 1);
    }
  }
  await walk(root, 0);
  return results;
}

async function readSkillName(file) {
  const text = await fsp.readFile(file, "utf8");
  const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const line = frontmatter?.[1].split(/\r?\n/).find((item) => /^name:\s*/.test(item));
  return line ? line.replace(/^name:\s*/, "").trim().replace(/^["']|["']$/g, "") : null;
}

async function validateSkill(skillDir, expectedName) {
  const skillFile = path.join(skillDir, "SKILL.md");
  if (!fs.existsSync(skillFile)) throw new Error(`missing SKILL.md in ${skillDir}`);
  const name = await readSkillName(skillFile);
  if (name && name !== expectedName) {
    throw new Error(`SKILL.md name "${name}" does not match "${expectedName}"`);
  }
}

async function installMergedSkill(context, record, repoDir, skillPath) {
  const tempRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "skills-merged-"));
  const merged = path.join(tempRoot, record.name);
  try {
    await fsp.cp(path.join(repoDir, skillPath), merged, { recursive: true });
    await validateSkill(merged, record.name);
    await fsp.rm(record.canonicalPath, { recursive: true, force: true });
    await fsp.cp(merged, record.canonicalPath, { recursive: true });
  } finally {
    await fsp.rm(tempRoot, { recursive: true, force: true });
  }
}

async function persistLocalPatch(context, session, name) {
  const patch = runGit(["format-patch", "-1", session.localCommit, "--stdout"], session.repoDir);
  const target = path.join(context.backupRoot, `${name}-${Date.now()}-local.patch`);
  await fsp.writeFile(target, patch, "utf8");
  return target;
}

async function backupPath(context, sourcePath, name, reason) {
  if (!fs.existsSync(sourcePath) && !fs.lstatSync(sourcePath, { throwIfNoEntry: false })) {
    return null;
  }
  const id = `${name}-${Date.now()}-${reason}`;
  const target = path.join(context.backupRoot, id);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  await fsp.cp(sourcePath, target, { recursive: true, dereference: false });
  return target;
}

async function isCorrectLink(target, expected) {
  try {
    const stats = await fsp.lstat(target);
    if (!stats.isSymbolicLink()) return false;
    return path.resolve(path.dirname(target), await fsp.readlink(target)) === path.resolve(expected);
  } catch {
    return false;
  }
}

function resolveAgents(value, agentMap) {
  if (value === "all") return Object.keys(agentMap);
  const aliases = { "claude-code": "claude" };
  const agents = String(value)
    .split(",")
    .map((item) => aliases[item.trim()] || item.trim())
    .filter(Boolean);
  for (const agent of agents) {
    if (!agentMap[agent]) throw new Error(`unsupported agent "${agent}"; supported: codex, claude, all`);
  }
  return agents;
}

async function hashDirectory(root) {
  const hash = crypto.createHash("sha256");
  async function walk(dir, relativeRoot) {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const full = path.join(dir, entry.name);
      const relative = path.join(relativeRoot, entry.name);
      if (entry.isDirectory()) {
        hash.update(`dir:${relative}\n`);
        await walk(full, relative);
      } else if (entry.isFile()) {
        hash.update(`file:${relative}\n`);
        hash.update(await fsp.readFile(full));
      } else if (entry.isSymbolicLink()) {
        hash.update(`link:${relative}:${await fsp.readlink(full)}\n`);
      }
    }
  }
  await walk(root, "");
  return hash.digest("hex");
}

function runGit(args, cwd, allowFailure = false) {
  const result = childProcess.spawnSync("git", args, { cwd, encoding: "utf8" });
  if (result.status !== 0 && !allowFailure) {
    throw new Error(result.stderr.trim() || result.stdout.trim() || `git ${args.join(" ")} failed`);
  }
  return result.status === 0 ? result.stdout.trim() : "";
}

function isUnmerged(repoDir, file) {
  return childProcess.spawnSync("git", ["ls-files", "-u", "--", file], {
    cwd: repoDir,
    encoding: "utf8"
  }).stdout.trim().length > 0;
}

module.exports = {
  backupPath,
  defaultBranch,
  ensureSourceRepo,
  findSkillDir,
  findSkillPathAtCommit,
  hashDirectory,
  installMergedSkill,
  isCorrectLink,
  isUnmerged,
  materializeSkill,
  normalizeSource,
  persistLocalPatch,
  resolveAgents,
  resolveCommit,
  runGit,
  validateSkill
};
