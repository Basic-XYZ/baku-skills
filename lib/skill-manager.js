"use strict";

const childProcess = require("child_process");
const fs = require("fs");
const fsp = require("fs/promises");
const os = require("os");
const path = require("path");
const readline = require("readline");
const {
  backupPath,
  defaultBranch,
  ensureSourceRepo,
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
} = require("./skill-manager-support");
const {
  buildDashboardData,
  startManagerServer,
  syncCodexUsage
} = require("./skill-manager-service");

const HELP = `
用法:
  skills add <source> --skill <name> [--ref <ref>] [--agent codex|claude|all]
  skills adopt [--skill <name>] [--source <owner/repo>] [--agent codex|claude|all] [--prefer agents|codex|claude]
  skills link <name> --agent <codex|claude|all> [--replace]
  skills unlink <name> --agent <codex|claude|all>
  skills status [<name>]
  skills check [<name>]
  skills diff <name>
  skills update <name> [--yes]
  skills update --all [--yes]
  skills resolve <session-id>
  skills remove <name> [--agent <codex|claude|all>] [--yes]
  skills backups list
  skills serve [--port <port>] [--no-open]
  skills usage sync

默认行为:
  全局真实目录: ~/.agents/skills
  默认链接: ~/.codex/skills
  manager 状态: ~/.agents/.manager
  通过 SKILLS_HOME 可为测试或隔离环境替换 home 目录。
  管理页面默认端口: 43127，可通过 skills serve --port <port> 覆盖。
`;

const DEFAULT_MANAGER_PORT = 43127;
const SKILLS_SEARCH_API = "https://skills.sh/api/search";
const AGENTS = {
  codex: ".codex/skills",
  claude: ".claude/skills"
};
const EXCLUDED_SKILL_ENTRIES = new Set([
  ".DS_Store",
  ".agents",
  ".claude",
  ".packages",
  ".playwright",
  ".system"
]);

function isRemoteSource(source) {
  return Boolean(source && /^(https?:\/\/|git@|ssh:\/\/)/.test(source));
}

async function main(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    console.log(HELP.trim());
    return;
  }

  const command = argv.shift();
  const args = parseArgs(argv);
  const context = await createContext();

  switch (command) {
    case "add":
      return addSkill(context, args.positionals[0], args.options);
    case "adopt":
    case "import":
      return adoptSkills(context, args.options);
    case "link":
      return linkSkill(context, requireOption(args.options, "skill", args.positionals[0]), args.options);
    case "unlink":
      return unlinkSkill(context, requireOption(args.options, "skill", args.positionals[0]), args.options);
    case "status":
      return status(context, args.positionals[0] || args.options.skill);
    case "check":
      return check(context, args.positionals[0] || args.options.skill);
    case "diff":
      return diffSkill(context, requireOption(args.options, "skill", args.positionals[0]));
    case "update":
      return updateSkills(context, args.positionals[0], args.options);
    case "resolve":
      return resolveSession(context, args.positionals[0], args.options);
    case "remove":
    case "uninstall":
      return removeSkill(context, requireOption(args.options, "skill", args.positionals[0]), args.options);
    case "backups":
      return listBackups(context);
    case "serve":
      return serveManager(context, args.options);
    case "usage":
      if (args.positionals[0] !== "sync") {
        throw new Error('usage 目前只支持 "skills usage sync".');
      }
      return syncUsage(context);
    default:
      throw new Error(`unknown command "${command}". Run "skills --help".`);
  }
}

function parseArgs(args) {
  const options = {};
  const positionals = [];
  const booleanOptions = new Set([
    "all",
    "yes",
    "replace",
    "ours",
    "theirs",
    "dry-run",
    "force",
    "global",
    "project",
    "copy",
    "symlink",
    "no-open"
  ]);

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }

    const key = arg.slice(2);
    if (booleanOptions.has(key)) {
      options[key] = true;
      continue;
    }

    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`missing value for ${arg}.`);
    }
    options[key] = value;
    index += 1;
  }

  return { options, positionals };
}

function requireOption(options, key, positionalValue) {
  const value = options[key] || positionalValue;
  if (!value) {
    throw new Error(`missing --${key} or positional value.`);
  }
  return value;
}

async function createContext() {
  const home = process.env.SKILLS_HOME || os.homedir();
  const agentsRoot = path.join(home, ".agents");
  const context = {
    home,
    canonicalRoot: path.join(agentsRoot, "skills"),
    managerRoot: path.join(agentsRoot, ".manager"),
    sourceRoot: path.join(agentsRoot, ".manager", "sources"),
    sessionRoot: path.join(agentsRoot, ".manager", "sessions"),
    backupRoot: path.join(agentsRoot, ".manager", "backups"),
    usagePath: path.join(agentsRoot, ".manager", "usage.jsonl"),
    registryPath: path.join(agentsRoot, ".manager", "registry.json"),
    codexRoot: process.env.CODEX_HOME || path.join(home, ".codex"),
    agentRoots: Object.fromEntries(
      Object.entries(AGENTS).map(([agent, relativePath]) => [agent, path.join(home, relativePath)])
    )
  };
  await fsp.mkdir(context.canonicalRoot, { recursive: true });
  await fsp.mkdir(context.managerRoot, { recursive: true });
  await fsp.mkdir(context.sourceRoot, { recursive: true });
  await fsp.mkdir(context.sessionRoot, { recursive: true });
  await fsp.mkdir(context.backupRoot, { recursive: true });
  context.registry = await readRegistry(context.registryPath);
  return context;
}

async function readRegistry(registryPath) {
  try {
    return JSON.parse(await fsp.readFile(registryPath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw new Error(`cannot read registry: ${error.message}`);
    }
    return { version: 1, skills: {}, sources: {}, sessions: {} };
  }
}

async function saveRegistry(context) {
  const tempPath = `${context.registryPath}.tmp-${process.pid}`;
  await fsp.writeFile(tempPath, `${JSON.stringify(context.registry, null, 2)}\n`, "utf8");
  await fsp.rename(tempPath, context.registryPath);
}

async function addSkill(context, rawSource, options) {
  if (!rawSource) {
    throw new Error("missing <source> for add.");
  }
  if (options.project) {
    throw new Error("project scope is intentionally unsupported; manager only handles global roots.");
  }

  const source = normalizeSource(rawSource);
  const name = requireOption(options, "skill");
  const ref = options.ref || null;
  const sourceInfo = await ensureSourceRepo(context, source);
  const resolvedRef = ref || await defaultBranch(sourceInfo.repoDir);
  const resolvedCommit = resolveCommit(sourceInfo.repoDir, resolvedRef);
  const skillPath = await findSkillPathAtCommit(sourceInfo.repoDir, resolvedCommit, name);
  const tempRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "skills-materialize-"));
  const materialized = path.join(tempRoot, name);

  try {
    await materializeSkill(sourceInfo.repoDir, resolvedCommit, skillPath, materialized);
    await validateSkill(materialized, name);
    const canonicalPath = path.join(context.canonicalRoot, name);
    if (fs.existsSync(canonicalPath)) {
      throw new Error(`skill already exists at ${canonicalPath}; use adopt or update instead.`);
    }
    await fsp.cp(materialized, canonicalPath, { recursive: true });
    const record = buildManagedRecord({
      name,
      source,
      sourceKey: sourceInfo.key,
      skillPath,
      ref: resolvedRef,
      resolvedCommit,
      canonicalPath,
      contentHash: await hashDirectory(canonicalPath)
    });
    context.registry.skills[name] = record;
    context.registry.sources[sourceInfo.key] = {
      source,
      repoDir: sourceInfo.repoDir,
      ref: resolvedRef,
      lastFetchedAt: new Date().toISOString()
    };
    await linkForAgents(context, name, options.agent || "codex", false);
    await saveRegistry(context);
    console.log(`已安装并登记 ${name}`);
    console.log(`真实目录: ${canonicalPath}`);
    console.log(`来源: ${source} @ ${resolvedCommit}`);
  } finally {
    await fsp.rm(tempRoot, { recursive: true, force: true });
  }
}

function buildManagedRecord({ name, source, sourceKey, skillPath, ref, resolvedCommit, canonicalPath, contentHash }) {
  return {
    name,
    status: "managed",
    source,
    sourceKey,
    skillPath,
    ref,
    resolvedCommit,
    canonicalPath,
    contentHash,
    linkedAgents: [],
    installedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    localCommits: []
  };
}

async function adoptSkills(context, options) {
  const names = options.skill ? [options.skill] : await discoverSkillNames(context);
  if (names.length === 0) {
    console.log("没有发现可认领的 Skill。");
    return;
  }
  if (!options.yes && !await confirm(`认领 ${names.join(", ")}，并整理为 .agents canonical 目录？`)) {
    console.log("已取消认领。");
    return;
  }

  for (const name of names) {
    await adoptOne(context, name, options);
  }
  await saveRegistry(context);
}

async function adoptOne(context, name, options) {
  if (EXCLUDED_SKILL_ENTRIES.has(name)) {
    console.log(`${name}: 位于 manager 排除名单，跳过认领。`);
    return;
  }
  const candidates = await findCandidates(context, name);
  const canonicalPath = path.join(context.canonicalRoot, name);
  const existing = context.registry.skills[name];
  if (existing) {
    const requestedSource = options.source ? normalizeSource(options.source) : null;
    if (requestedSource && (existing.status === "local-only" || existing.source !== requestedSource)) {
      await attachSource(context, existing, options);
      console.log(
        existing.status === "local-only"
          ? `${name}: 已补充上游来源并转为 managed`
          : `${name}: 已更新云端来源`
      );
    } else {
      console.log(`${name}: 已登记为 ${existing.status}`);
    }
    return;
  }
  if (candidates.length === 0) {
    throw new Error(`找不到 ${name} 的现有安装。`);
  }

  const sourceCandidate = await selectAdoptionCandidate(candidates, canonicalPath, options);
  await canonicalizeCandidates(context, name, canonicalPath, sourceCandidate, candidates);
  const source = options.source ? normalizeSource(options.source) : null;
  const record = await buildAdoptRecord(context, name, canonicalPath, source, options);
  context.registry.skills[name] = record;
  await linkForAgents(context, name, options.agent || "codex", false);
  console.log(`${name}: 已认领为 ${record.status}`);
}

async function attachSource(context, record, options) {
  const source = normalizeSource(options.source);
  const sourceInfo = await ensureSourceRepo(context, source);
  const ref = options.ref || await defaultBranch(sourceInfo.repoDir);
  const resolvedCommit = resolveCommit(sourceInfo.repoDir, ref);
  const skillPath = await findSkillPathAtCommit(sourceInfo.repoDir, resolvedCommit, record.name);
  record.status = "managed";
  record.source = source;
  record.sourceKey = sourceInfo.key;
  record.skillPath = skillPath;
  record.ref = ref;
  record.resolvedCommit = resolvedCommit;
  record.contentHash = await hashDirectory(record.canonicalPath);
  record.updatedAt = new Date().toISOString();
  context.registry.sources[sourceInfo.key] = {
    source,
    repoDir: sourceInfo.repoDir,
    ref,
    lastFetchedAt: new Date().toISOString()
  };
}

async function selectAdoptionCandidate(candidates, canonicalPath, options) {
  const preferredAgent = options.prefer === "agents" ? "agents" : options.prefer;
  const sameContent = await allCandidatesMatch(candidates);
  if (!sameContent && candidates.length > 1 && !options.prefer) {
    throw new Error("多个安装内容不同，请使用 --prefer agents|codex|claude 选择 canonical 版本。");
  }
  return candidates.find((candidate) => candidate.agent === preferredAgent)
    || candidates.find((candidate) => candidate.path === canonicalPath)
    || candidates[0];
}

async function canonicalizeCandidates(context, name, canonicalPath, sourceCandidate, candidates) {
  if (sourceCandidate.path !== canonicalPath) {
    await backupPath(context, sourceCandidate.path, name, "adopt-source");
    await fsp.mkdir(path.dirname(canonicalPath), { recursive: true });
    await fsp.cp(sourceCandidate.path, canonicalPath, { recursive: true });
  }
  for (const candidate of candidates) {
    if (candidate.path !== canonicalPath && fs.existsSync(candidate.path)) {
      await backupPath(context, candidate.path, name, "adopt-link");
      await fsp.rm(candidate.path, { recursive: true, force: true });
    }
  }
}

async function buildAdoptRecord(context, name, canonicalPath, source, options) {
  const record = {
    name,
    status: source ? "managed" : "local-only",
    source,
    sourceKey: null,
    skillPath: null,
    ref: null,
    resolvedCommit: null,
    canonicalPath,
    contentHash: await hashDirectory(canonicalPath),
    linkedAgents: [],
    installedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    localCommits: []
  };
  if (!source) return record;
  const sourceInfo = await ensureSourceRepo(context, source);
  record.sourceKey = sourceInfo.key;
  record.ref = options.ref || await defaultBranch(sourceInfo.repoDir);
  record.resolvedCommit = resolveCommit(sourceInfo.repoDir, record.ref);
  record.skillPath = await findSkillPathAtCommit(sourceInfo.repoDir, record.resolvedCommit, name);
  context.registry.sources[sourceInfo.key] = {
    source,
    repoDir: sourceInfo.repoDir,
    ref: record.ref,
    lastFetchedAt: new Date().toISOString()
  };
  return record;
}

async function discoverSkillNames(context) {
  const names = new Set(Object.keys(context.registry.skills));
  for (const root of [context.canonicalRoot, ...Object.values(context.agentRoots)]) {
    if (!fs.existsSync(root)) {
      continue;
    }
    for (const entry of await fsp.readdir(root, { withFileTypes: true })) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const candidatePath = path.join(root, entry.name);
      if (entry.isSymbolicLink() && !fs.existsSync(candidatePath)) continue;
      names.add(entry.name);
    }
  }
  return [...names].filter((name) => !EXCLUDED_SKILL_ENTRIES.has(name) && name !== ".git").sort();
}

async function findCandidates(context, name) {
  const candidates = [];
  for (const [agent, root] of [["agents", context.canonicalRoot], ...Object.entries(context.agentRoots)]) {
    const candidatePath = path.join(root, name);
    if (fs.existsSync(candidatePath) || fs.lstatSync(root, { throwIfNoEntry: false })) {
      if (fs.existsSync(candidatePath)) {
        candidates.push({ agent, path: candidatePath, isSymlink: (await fsp.lstat(candidatePath)).isSymbolicLink() });
      }
    }
  }
  return candidates;
}

async function allCandidatesMatch(candidates) {
  if (candidates.length < 2) {
    return true;
  }
  const first = await hashDirectory(candidates[0].path);
  for (const candidate of candidates.slice(1)) {
    if (await hashDirectory(candidate.path) !== first) {
      return false;
    }
  }
  return true;
}

async function linkSkill(context, name, options) {
  await linkForAgents(context, name, options.agent || "codex", Boolean(options.replace));
  await saveRegistry(context);
}

async function linkForAgents(context, name, agentOption, replace) {
  const record = context.registry.skills[name];
  const agents = resolveAgents(agentOption, AGENTS);
  if (!record) {
    throw new Error(`${name} 尚未登记，请先执行 adopt 或 add。`);
  }
  if (!fs.existsSync(record.canonicalPath)) {
    throw new Error(`${name} 的真实目录不存在: ${record.canonicalPath}`);
  }

  for (const agent of agents) {
    const target = path.join(context.agentRoots[agent], name);
    await fsp.mkdir(path.dirname(target), { recursive: true });
    if (fs.existsSync(target) || fs.lstatSync(target, { throwIfNoEntry: false })) {
      if (await isCorrectLink(target, record.canonicalPath)) {
        record.linkedAgents = [...new Set([...(record.linkedAgents || []), agent])];
        continue;
      }
      if (!replace) {
        throw new Error(`${target} 已存在且不是 manager 链接；使用 --replace 前请先确认并备份。`);
      }
      await backupPath(context, target, name, `replace-${agent}`);
      await fsp.rm(target, { recursive: true, force: true });
    }
    await fsp.symlink(record.canonicalPath, target, "dir");
    record.linkedAgents = [...new Set([...(record.linkedAgents || []), agent])];
    console.log(`已链接 ${name} -> ${agent}`);
  }
}

async function unlinkSkill(context, name, options) {
  const record = context.registry.skills[name];
  if (!record) {
    throw new Error(`${name} 尚未登记。`);
  }
  for (const agent of resolveAgents(options.agent || "codex", AGENTS)) {
    const target = path.join(context.agentRoots[agent], name);
    if (!fs.existsSync(target) && !fs.lstatSync(target, { throwIfNoEntry: false })) {
      continue;
    }
    if (!(await isCorrectLink(target, record.canonicalPath))) {
      throw new Error(`${target} 不是指向 canonical 目录的 manager 链接，拒绝删除。`);
    }
    await fsp.unlink(target);
    record.linkedAgents = (record.linkedAgents || []).filter((item) => item !== agent);
    console.log(`已解除 ${name} -> ${agent}`);
  }
  await saveRegistry(context);
}

async function status(context, name) {
  const records = name ? [[name, context.registry.skills[name]]] : Object.entries(context.registry.skills);
  if (records.length === 0) {
    console.log("没有已登记的 Skill。");
    return;
  }
  for (const [skillName, record] of records) {
    if (!record) {
      console.log(`${skillName}: 未登记`);
      continue;
    }
    const currentHash = fs.existsSync(record.canonicalPath) ? await hashDirectory(record.canonicalPath) : null;
    const localChanged = Boolean(currentHash && record.contentHash && currentHash !== record.contentHash);
    console.log(`${skillName}: ${record.status}`);
    console.log(`  path: ${record.canonicalPath}`);
    console.log(`  source: ${record.source || "(local-only)"}`);
    console.log(`  commit: ${record.resolvedCommit || "(unknown)"}`);
    console.log(`  links: ${(record.linkedAgents || []).join(", ") || "(none)"}`);
    console.log(`  local changes: ${localChanged ? "yes" : "no"}`);
  }
  if (Object.keys(context.registry.sessions).length > 0) {
    console.log(`pending sessions: ${Object.keys(context.registry.sessions).join(", ")}`);
  }
}

async function check(context, name) {
  const records = name ? [[name, context.registry.skills[name]]] : Object.entries(context.registry.skills);
  for (const [skillName, record] of records) {
    if (!record) {
      throw new Error(`${skillName} 尚未登记。`);
    }
    if (record.status !== "managed") {
      console.log(`${skillName}: ${record.status}, 跳过上游检查`);
      continue;
    }
    const sourceInfo = await ensureSourceRepo(context, record.source);
    const ref = record.ref || await defaultBranch(sourceInfo.repoDir);
    const remoteCommit = resolveCommit(sourceInfo.repoDir, ref);
    try {
      await findSkillPathAtCommit(sourceInfo.repoDir, remoteCommit, skillName);
    } catch {
      record.status = "orphaned";
      console.log(`${skillName}: orphaned, 上游已找不到对应 Skill`);
      continue;
    }
    const currentHash = await hashDirectory(record.canonicalPath);
    const localChanged = record.contentHash !== currentHash;
    const statusText = remoteCommit === record.resolvedCommit ? "up-to-date" : `update available (${remoteCommit})`;
    console.log(`${skillName}: ${statusText}; local changes: ${localChanged ? "yes" : "no"}`);
  }
  await saveRegistry(context);
}

async function diffSkill(context, name) {
  const record = context.registry.skills[name];
  if (!record || record.status !== "managed") {
    throw new Error(`${name} 没有可比较的 managed source。`);
  }
  const sourceInfo = await ensureSourceRepo(context, record.source);
  const ref = record.ref || await defaultBranch(sourceInfo.repoDir);
  const remoteCommit = resolveCommit(sourceInfo.repoDir, ref);
  const skillPath = await findSkillPathAtCommit(sourceInfo.repoDir, remoteCommit, name);
  const tempRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "skills-diff-"));
  const remotePath = path.join(tempRoot, name);
  try {
    await materializeSkill(sourceInfo.repoDir, remoteCommit, skillPath, remotePath);
    const result = childProcess.spawnSync("diff", ["-ruN", record.canonicalPath, remotePath], {
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024
    });
    if (result.status === 0) {
      console.log(`${name}: no differences`);
    } else {
      process.stdout.write(result.stdout || result.stderr);
    }
  } finally {
    await fsp.rm(tempRoot, { recursive: true, force: true });
  }
}

async function updateSkills(context, name, options) {
  if (!name && !options.all) {
    throw new Error("请指定 Skill，或使用 --all 批量更新。");
  }
  const names = options.all ? Object.keys(context.registry.skills) : [name];
  for (const skillName of names) {
    try {
      await updateOne(context, skillName, options);
    } catch (error) {
      if (!options.all) {
        throw error;
      }
      console.error(`${skillName}: ${error.message}`);
    }
  }
}

async function updateOne(context, name, options) {
  const record = context.registry.skills[name];
  if (!record || record.status !== "managed") {
    throw new Error(`${name} 不是 managed Skill，不能更新。`);
  }
  const sourceInfo = await ensureSourceRepo(context, record.source);
  const ref = record.ref || await defaultBranch(sourceInfo.repoDir);
  const remoteCommit = resolveCommit(sourceInfo.repoDir, ref);
  try {
    await findSkillPathAtCommit(sourceInfo.repoDir, remoteCommit, name);
  } catch {
    record.status = "orphaned";
    await saveRegistry(context);
    console.log(`${name}: 上游已找不到对应 Skill，标记为 orphaned，保留本地版本。`);
    return "orphaned";
  }
  const localHash = await hashDirectory(record.canonicalPath);
  const localChanged = localHash !== record.contentHash;
  console.log(`${name}: ${record.resolvedCommit} -> ${remoteCommit}; local changes: ${localChanged ? "yes" : "no"}`);
  if (remoteCommit === record.resolvedCommit && !localChanged) {
    console.log(`${name}: 已是最新。`);
    return "up-to-date";
  }
  if (!options.yes && !await confirm(`继续更新 ${name}？`)) {
    console.log(`${name}: 已取消。`);
    return;
  }
  const backup = await backupPath(context, record.canonicalPath, name, "before-update");
  const session = await createMergeSession(context, record, remoteCommit);
  const mergeResult = await mergeSession(session, record, {
    interactive: options.interactive ?? (process.stdin.isTTY && process.stdout.isTTY)
  });
  if (mergeResult.conflicted) {
    await saveRegistry(context);
    console.log(`${name}: 存在冲突，session=${session.id}`);
    console.log(`继续处理: skills resolve ${session.id}`);
    return "conflicted";
  }
  await installMergedSkill(context, record, session.repoDir, session.skillPath);
  record.resolvedCommit = remoteCommit;
  record.contentHash = await hashDirectory(record.canonicalPath);
  record.updatedAt = new Date().toISOString();
  record.lastBackup = backup;
  record.lastLocalPatch = await persistLocalPatch(context, session, name);
  record.localCommits = [...(record.localCommits || []), session.localCommit].slice(-20);
  delete context.registry.sessions[session.id];
  await saveRegistry(context);
  await fsp.rm(session.root, { recursive: true, force: true });
  console.log(`${name}: 更新完成`);
  return "updated";
}

async function syncCloudSkills(context) {
  const names = Object.entries(context.registry.skills)
    .filter(([, record]) => record.status === "managed" && isRemoteSource(record.source))
    .map(([name]) => name)
    .sort();
  const summary = {
    action: "sync-cloud",
    total: names.length,
    updated: 0,
    upToDate: 0,
    conflicted: 0,
    orphaned: 0,
    failed: []
  };

  for (const name of names) {
    try {
      const result = await updateOne(context, name, { yes: true, interactive: false });
      if (result === "updated") summary.updated += 1;
      else if (result === "conflicted") summary.conflicted += 1;
      else if (result === "orphaned") summary.orphaned += 1;
      else summary.upToDate += 1;
    } catch (error) {
      summary.failed.push({ name, error: error.message });
    }
  }
  return summary;
}

function skillSlug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function searchCloudSkills(name, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== "function") {
    throw new Error("当前 Node.js 不支持网络搜索。");
  }
  const url = `${SKILLS_SEARCH_API}?q=${encodeURIComponent(name)}&limit=10`;
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) {
    throw new Error(`skills.sh 搜索失败: HTTP ${response.status}`);
  }
  const payload = await response.json();
  return Array.isArray(payload.skills) ? payload.skills : [];
}

function exactCloudMatches(name, results) {
  const target = skillSlug(name);
  return results
    .filter((item) => {
      const candidates = [
        item.name,
        item.skillId,
        String(item.id || "").split("/").pop()
      ];
      return candidates.some((candidate) => skillSlug(candidate) === target);
    })
    .filter((item) => /^[\w.-]+\/[\w.-]+$/.test(item.source || ""))
    .sort((left, right) => (right.installs || 0) - (left.installs || 0));
}

async function initializeCloudSkills(context) {
  const names = Object.entries(context.registry.skills)
    .filter(([, record]) => !isRemoteSource(record.source))
    .map(([name]) => name)
    .sort();
  const summary = {
    action: "initialize-cloud",
    searched: names.length,
    bound: 0,
    unmatched: [],
    failed: [],
    bindings: []
  };
  const sourceCache = new Map();

  for (const name of names) {
    const record = context.registry.skills[name];
    try {
      const results = await searchCloudSkills(name);
      const matches = exactCloudMatches(name, results);
      let bound = false;
      for (const match of matches) {
        const source = normalizeSource(match.source);
        try {
          let sourceInfoPromise = sourceCache.get(source);
          if (!sourceInfoPromise) {
            sourceInfoPromise = (async () => {
              const sourceInfo = await ensureSourceRepo(context, source);
              const ref = await defaultBranch(sourceInfo.repoDir);
              const resolvedCommit = resolveCommit(sourceInfo.repoDir, ref);
              return { sourceInfo, ref, resolvedCommit };
            })();
            sourceCache.set(source, sourceInfoPromise);
          }
          const { sourceInfo, ref, resolvedCommit } = await sourceInfoPromise;
          const skillPath = await findSkillPathAtCommit(sourceInfo.repoDir, resolvedCommit, name);
          record.status = "managed";
          record.source = source;
          record.sourceKey = sourceInfo.key;
          record.skillPath = skillPath;
          record.ref = ref;
          record.resolvedCommit = resolvedCommit;
          record.contentHash = await hashDirectory(record.canonicalPath);
          record.updatedAt = new Date().toISOString();
          context.registry.sources[sourceInfo.key] = {
            source,
            repoDir: sourceInfo.repoDir,
            ref,
            lastFetchedAt: new Date().toISOString()
          };
          summary.bound += 1;
          summary.bindings.push({ name, source: match.source, installs: match.installs || 0 });
          bound = true;
          break;
        } catch {
          // A search hit is only accepted after the repository proves it contains this Skill.
        }
      }
      if (!bound) summary.unmatched.push(name);
    } catch (error) {
      summary.failed.push({ name, error: error.message });
    }
  }

  await saveRegistry(context);
  return summary;
}

async function renameGroup(context, oldGroup, newGroup) {
  const from = String(oldGroup || "").trim();
  const to = String(newGroup || "").trim();
  if (!from || !to || to.length > 80 || /[\r\n]/.test(to)) {
    throw new Error("分组名称不合法。");
  }
  const overview = await buildDashboardData(context);
  const group = overview.groups.find((item) => item.name === from);
  if (!group) {
    throw new Error(`找不到分组: ${from}`);
  }
  for (const skill of group.skills) {
    if (context.registry.skills[skill.name]) {
      context.registry.skills[skill.name].group = to;
    }
  }
  await saveRegistry(context);
  return {
    action: "rename-group",
    oldGroup: from,
    newGroup: to,
    renamed: group.skills.length
  };
}

async function createMergeSession(context, record, remoteCommit) {
  if (!record.resolvedCommit) {
    throw new Error(`${record.name} 缺少基线 commit，无法安全三方合并。`);
  }
  const id = `${record.name}-${Date.now()}`;
  const root = path.join(context.sessionRoot, id);
  const repoDir = path.join(root, "repo");
  await fsp.mkdir(root, { recursive: true });
  runGit(["clone", "--no-hardlinks", context.registry.sources[record.sourceKey].repoDir, repoDir], context.home);
  runGit(["checkout", "-b", `manager/${id}`, record.resolvedCommit], repoDir);
  const skillPath = record.skillPath;
  const target = path.join(repoDir, skillPath);
  await fsp.rm(target, { recursive: true, force: true });
  await fsp.cp(record.canonicalPath, target, { recursive: true });
  runGit(["add", "--", skillPath], repoDir);
  const localCommit = runGit(["commit", "--allow-empty", "-m", `local: snapshot before update ${new Date().toISOString()}`], repoDir);
  const session = {
    id,
    name: record.name,
    root,
    repoDir,
    skillPath,
    remoteCommit,
    localCommit: runGit(["rev-parse", "HEAD"], repoDir),
    baseCommit: record.resolvedCommit
  };
  await fsp.writeFile(path.join(root, "session.json"), `${JSON.stringify(session, null, 2)}\n`, "utf8");
  context.registry.sessions[id] = session;
  return session;
}

async function mergeSession(session, record, options = {}) {
  const result = childProcess.spawnSync("git", ["merge", "--no-edit", session.remoteCommit], {
    cwd: session.repoDir,
    encoding: "utf8"
  });
  if (result.status === 0) {
    session.mergeCommit = runGit(["rev-parse", "HEAD"], session.repoDir);
    return { conflicted: false };
  }
  const conflicts = runGit(["diff", "--name-only", "--diff-filter=U"], session.repoDir)
    .split(/\r?\n/)
    .filter(Boolean);
  if (options.interactive) {
    await resolveConflictFiles(session, conflicts);
    if (conflicts.every((file) => !fs.existsSync(path.join(session.repoDir, file)) || !isUnmerged(session.repoDir, file))) {
      runGit(["commit", "-m", `merge: upstream ${session.remoteCommit}`], session.repoDir);
      session.mergeCommit = runGit(["rev-parse", "HEAD"], session.repoDir);
      return { conflicted: false };
    }
  }
  await fsp.writeFile(path.join(session.root, "conflicts.json"), `${JSON.stringify(conflicts, null, 2)}\n`, "utf8");
  return { conflicted: true };
}

async function resolveSession(context, id, options) {
  const session = context.registry.sessions[id];
  if (!session) {
    throw new Error(`找不到 pending session: ${id}`);
  }
  const conflicts = runGit(["diff", "--name-only", "--diff-filter=U"], session.repoDir)
    .split(/\r?\n/)
    .filter(Boolean);
  await resolveConflictFiles(session, conflicts, options);
  runGit(["commit", "-m", `merge: upstream ${session.remoteCommit}`], session.repoDir);
  const name = session.name || path.basename(session.skillPath);
  const record = context.registry.skills[name];
  if (!record) {
    throw new Error(`session ${id} 对应的 Skill 已不在 registry 中。`);
  }
  await installMergedSkill(context, record, session.repoDir, session.skillPath);
  record.resolvedCommit = session.remoteCommit;
  record.contentHash = await hashDirectory(record.canonicalPath);
  record.updatedAt = new Date().toISOString();
  record.lastLocalPatch = await persistLocalPatch(context, session, name);
  record.localCommits = [...(record.localCommits || []), session.localCommit].slice(-20);
  delete context.registry.sessions[id];
  await saveRegistry(context);
  await fsp.rm(session.root, { recursive: true, force: true });
  console.log(`${name}: 冲突已解决并完成更新`);
}

async function resolveConflictFiles(session, conflicts, options = {}) {
  for (const file of conflicts) {
    const choice = options.ours ? "ours" : options.theirs ? "theirs" : await promptChoice(file);
    if (choice === "abort") {
      throw new Error(`已保留 pending session: ${session.id}`);
    }
    if (choice === "ours") {
      runGit(["checkout", "--ours", "--", file], session.repoDir);
    } else if (choice === "theirs") {
      runGit(["checkout", "--theirs", "--", file], session.repoDir);
    } else if (choice === "edit") {
      const editor = process.env.EDITOR || "vi";
      const result = childProcess.spawnSync(editor, [path.join(session.repoDir, file)], {
        stdio: "inherit"
      });
      if (result.status !== 0) {
        throw new Error(`编辑器退出失败: ${editor}`);
      }
    } else {
      throw new Error(`未知冲突选择: ${choice}`);
    }
    runGit(["add", "--", file], session.repoDir);
  }
}

async function promptChoice(file) {
  const answer = await ask(`冲突 ${file}: [l]保留本地 [r]采用上游 [e]编辑 [a]中止 `);
  if (answer === "l") return "ours";
  if (answer === "r") return "theirs";
  if (answer === "e") return "edit";
  return "abort";
}

async function removeSkill(context, name, options) {
  const record = context.registry.skills[name];
  if (!record) {
    throw new Error(`${name} 尚未登记。`);
  }
  const agents = options.agent ? resolveAgents(options.agent, AGENTS) : Object.keys(context.agentRoots);
  const currentHash = fs.existsSync(record.canonicalPath) ? await hashDirectory(record.canonicalPath) : null;
  if (currentHash && record.contentHash && currentHash !== record.contentHash) {
    const backup = await backupPath(context, record.canonicalPath, name, "before-remove");
    console.log(`${name}: 检测到本地改动，已备份到 ${backup}`);
  }
  if (!options.yes && !await confirm(`删除 ${name} 的 ${options.agent ? agents.join(", ") : "所有 Agent 链接"}及 canonical 目录？`)) {
    console.log(`${name}: 已取消。`);
    return;
  }
  for (const agent of agents) {
    const target = path.join(context.agentRoots[agent], name);
    if (await isCorrectLink(target, record.canonicalPath)) {
      await fsp.unlink(target);
    }
    record.linkedAgents = (record.linkedAgents || []).filter((item) => item !== agent);
  }
  if (!options.agent) {
    await fsp.rm(record.canonicalPath, { recursive: true, force: true });
    delete context.registry.skills[name];
    if (record.sourceKey) {
      const stillUsed = Object.values(context.registry.skills).some((item) => item.sourceKey === record.sourceKey);
      if (!stillUsed) {
        const source = context.registry.sources[record.sourceKey];
        if (source?.repoDir) {
          await fsp.rm(source.repoDir, { recursive: true, force: true });
        }
        delete context.registry.sources[record.sourceKey];
      }
    }
  }
  await saveRegistry(context);
  console.log(`${name}: 已卸载`);
}

async function listBackups(context) {
  const entries = await fsp.readdir(context.backupRoot, { withFileTypes: true });
  if (entries.length === 0) {
    console.log("没有备份。");
    return;
  }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    console.log(path.join(context.backupRoot, entry.name));
  }
}

async function syncUsage(context) {
  const result = await syncCodexUsage(context);
  console.log(
    `Codex 使用记录扫描完成: ${result.files} 个文件，发现 ${result.candidateEvents} 次结构化触发，` +
    `新增 ${result.imported} 次，已存在 ${result.alreadyImported} 次。`
  );
  return result;
}

async function serveManager(context, options = {}) {
  const syncResult = await syncCodexUsage(context);
  if (syncResult.imported > 0) {
    console.log(`已导入 ${syncResult.imported} 条 Codex 本地会话使用记录。`);
  }
  const { server, url } = await startManagerServer({
    getContext: createContext,
    port: options.port || DEFAULT_MANAGER_PORT,
    open: !options["no-open"],
    onAction: async (action, name, payload) => {
      const actionContext = await createContext();
      if (action === "sync") {
        const syncResult = await syncCodexUsage(actionContext);
        return {
          action,
          imported: syncResult.imported,
          overview: await buildDashboardData(actionContext)
        };
      } else if (action === "sync-cloud") {
        const result = await syncCloudSkills(actionContext);
        return {
          ...result,
          overview: await buildDashboardData(actionContext)
        };
      } else if (action === "initialize-cloud") {
        const result = await initializeCloudSkills(actionContext);
        return {
          ...result,
          overview: await buildDashboardData(actionContext)
        };
      } else if (action === "update") {
        await updateSkills(actionContext, name, { yes: true, interactive: false });
      } else if (action === "remove") {
        await removeSkill(actionContext, name, { yes: true });
      } else if (action === "rename-group") {
        return {
          ...(await renameGroup(actionContext, payload.group, payload.newGroup)),
          overview: await buildDashboardData(actionContext)
        };
      }
      return {
        action,
        name,
        overview: await buildDashboardData(actionContext)
      };
    }
  });
  console.log(`Skill manager 服务已启动: ${url}`);
  return { server, url };
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(`${question}\n> `, (answer) => {
    rl.close();
    resolve(answer.trim().toLowerCase());
  }));
}

async function confirm(question) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error(`${question} 非交互环境必须显式传入 --yes。`);
  }
  const answer = await ask(`${question} [y/N]`);
  return answer === "y" || answer === "yes";
}

module.exports = {
  createContext,
  initializeCloudSkills,
  main,
  parseArgs,
  renameGroup,
  searchCloudSkills,
  syncCloudSkills
};
