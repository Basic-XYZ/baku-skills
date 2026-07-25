"use strict";

const crypto = require("crypto");
const fs = require("fs");
const fsp = require("fs/promises");
const http = require("http");
const readline = require("readline");
const path = require("path");
const { URL } = require("url");

const { renderDashboard } = require("./skill-manager-ui");

const GROUP_KEYWORDS = [
  ["工程", /coding|debug|diagnos|review|refactor|architecture|test|git|security|typescript|mysql|sql|migrate/i],
  ["设计", /design|illustration|image|visual|frontend|figma|theme|brand|draw|card/i],
  ["工作流", /workflow|cleaner|history|handoff|triage|plan|chronicle|manager|organize/i],
  ["内容与文档", /document|docx|pdf|ppt|presentation|article|writing|obsidian|notion/i],
  ["媒体", /video|youtube|douyin|audio|image|banana/i],
  ["运维与数据", /aws|azure|storage|database|db|ops|oss|deploy/i]
];

async function syncCodexUsage(context, options = {}) {
  const codexRoot = options.codexRoot || context.codexRoot || path.join(context.home, ".codex");
  const roots = (options.roots || ["sessions", "archived_sessions"])
    .map((root) => path.isAbsolute(root) ? root : path.join(codexRoot, root));
  const files = [];
  for (const root of roots) {
    await collectJsonlFiles(root, files);
  }

  const existing = await readUsage(context);
  const knownIds = new Set(existing.map((event) => event.id).filter(Boolean));
  const imported = [];
  let candidateEvents = 0;
  for (const file of files.sort()) {
    const stream = fs.createReadStream(file, { encoding: "utf8" });
    const lines = readline.createInterface({ input: stream, crlfDelay: Infinity });
    let lineNumber = 0;
    try {
      for await (const line of lines) {
        lineNumber += 1;
        if (!line.includes("<skill>")) continue;
        let item;
        try {
          item = JSON.parse(line);
        } catch {
          continue;
        }
        const payload = item.payload || {};
        if (payload.type !== "message" || payload.role !== "user" || !Array.isArray(payload.content)) {
          continue;
        }
        const text = payload.content
          .filter((content) => content.type === "input_text" && typeof content.text === "string")
          .map((content) => content.text)
          .join("\n");
        if (!text) continue;
        const sessionId = extractSessionId(file);
        const matchPattern = /<skill>\s*<name>([^<]+)<\/name>\s*<path>([^<]+)<\/path>[\s\S]*?<\/skill>/gi;
        let match;
        let matchIndex = 0;
        while ((match = matchPattern.exec(text))) {
          candidateEvents += 1;
          const id = `codex:${crypto.createHash("sha1")
            .update(`${file}\n${lineNumber}\n${matchIndex}\n${match[0]}`)
            .digest("hex")}`;
          matchIndex += 1;
          if (knownIds.has(id)) continue;
          const at = validTimestamp(item.timestamp) ? item.timestamp : new Date().toISOString();
          imported.push({
            id,
            skill: match[1].trim(),
            at,
            source: "codex",
            sessionId,
            codexPath: file,
            skillPath: match[2].trim()
          });
          knownIds.add(id);
        }
      }
    } finally {
      lines.close();
      stream.destroy();
    }
  }

  if (imported.length > 0) {
    await fsp.appendFile(context.usagePath, `${imported.map((event) => JSON.stringify(event)).join("\n")}\n`, "utf8");
  }
  return {
    source: "codex",
    codexRoot,
    files: files.length,
    candidateEvents,
    imported: imported.length,
    alreadyImported: candidateEvents - imported.length
  };
}

async function collectJsonlFiles(root, output) {
  let entries;
  try {
    entries = await fsp.readdir(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  for (const entry of entries) {
    const entryPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      await collectJsonlFiles(entryPath, output);
    } else if (entry.isFile() && entry.name.endsWith(".jsonl")) {
      output.push(entryPath);
    }
  }
}

function extractSessionId(file) {
  const match = path.basename(file).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return match ? match[0] : null;
}

function validTimestamp(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

async function readUsage(context) {
  let text = "";
  try {
    text = await fsp.readFile(context.usagePath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const events = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const item = JSON.parse(line);
      if (item.skill && item.at) events.push(item);
    } catch {
      // Ignore one malformed event so the dashboard remains readable.
    }
  }
  return events;
}

async function buildDashboardData(context) {
  // Historical manual/dashboard events remain on disk for auditability, but
  // usage counts now come exclusively from structured Codex session events.
  const events = (await readUsage(context)).filter((event) => event.source === "codex");
  const cutoff = Date.now() - 60 * 24 * 60 * 60 * 1000;
  const usageBySkill = new Map();
  for (const event of events) {
    const usage = usageBySkill.get(event.skill) || { total: 0, recent60: 0, sources: new Set() };
    usage.total += 1;
    if (Date.parse(event.at) >= cutoff) usage.recent60 += 1;
    usage.sources.add(event.source || "unknown");
    usageBySkill.set(event.skill, usage);
  }

  const skills = [];
  for (const [name, record] of Object.entries(context.registry.skills)) {
    const metadata = await readSkillMetadata(record.canonicalPath);
    const usage = usageBySkill.get(name) || { total: 0, recent60: 0, sources: new Set() };
    const group = record.group || metadata.group || metadata.category || inferGroup(name, metadata.description);
    skills.push({
      name,
      description: metadata.description || "没有 description",
      group,
      status: record.status || "unmanaged",
      source: repositoryLabel(record.source),
      sourceUrl: isRepository(record.source) ? repositoryUrl(record.source) : null,
      totalUses: usage.total,
      recent60: usage.recent60,
      usageSources: [...usage.sources].map(usageSourceLabel),
      linkedAgents: record.linkedAgents || [],
      resolvedCommit: record.resolvedCommit || null,
      localChanges: Boolean(record.lastLocalPatch || record.status === "local-only"),
      path: record.canonicalPath,
      updatedAt: record.updatedAt || record.installedAt || null
    });
  }

  skills.sort((left, right) => right.totalUses - left.totalUses || right.recent60 - left.recent60 || left.name.localeCompare(right.name));
  const groups = new Map();
  for (const skill of skills) {
    const group = groups.get(skill.group) || { name: skill.group, totalUses: 0, recent60: 0, skills: [] };
    group.totalUses += skill.totalUses;
    group.recent60 += skill.recent60;
    group.skills.push(skill);
    groups.set(skill.group, group);
  }
  for (const group of groups.values()) {
    group.skills.sort((left, right) => right.totalUses - left.totalUses || left.name.localeCompare(right.name));
  }

  const pendingSessions = Object.keys(context.registry.sessions || {});
  return {
    generatedAt: new Date().toISOString(),
    usageSource: "Codex 本地会话结构化事件",
    usagePath: context.usagePath,
    stats: {
      totalSkills: skills.length,
      totalUses: skills.reduce((sum, skill) => sum + skill.totalUses, 0),
      recent60: skills.reduce((sum, skill) => sum + skill.recent60, 0),
      codexUses: events.length,
      pendingSessions: pendingSessions.length
    },
    skills,
    groups: [...groups.values()].sort((left, right) =>
      right.recent60 - left.recent60 ||
      right.totalUses - left.totalUses ||
      left.name.localeCompare(right.name)
    ),
    pendingSessions
  };
}

function usageSourceLabel(source) {
  return source === "codex" ? "Codex 本地会话" : "未知";
}

async function readSkillMetadata(skillPath) {
  try {
    const text = await fsp.readFile(path.join(skillPath, "SKILL.md"), "utf8");
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) return {};
    const fields = {};
    const lines = match[1].split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const field = line.match(/^(name|description|category|group):\s*(.*)$/);
      if (!field) continue;
      let value = field[2].trim();
      if (/^[>|][+-]?$/.test(value)) {
        const continuation = [];
        while (index + 1 < lines.length && /^\s+/.test(lines[index + 1])) {
          index += 1;
          continuation.push(lines[index].trim());
        }
        value = continuation.join(" ");
      }
      fields[field[1]] = value.replace(/^["']|["']$/g, "");
    }
    return fields;
  } catch {
    return {};
  }
}

function inferGroup(name, description = "") {
  const normalizedName = name.toLowerCase();
  if (normalizedName.startsWith("vox") || normalizedName.startsWith("vos")) {
    return "五彩石 / Cohear";
  }
  if (normalizedName.startsWith("baku-")) {
    return "baku-skills";
  }
  const haystack = `${name} ${description}`;
  return GROUP_KEYWORDS.find(([, pattern]) => pattern.test(haystack))?.[0] || "其他";
}

function isRepository(source) {
  return Boolean(source && /^(https?:\/\/|git@|ssh:\/\/)/.test(source));
}

function repositoryLabel(source) {
  if (!isRepository(source)) return "local";
  return repositoryUrl(source).replace(/^https?:\/\/github\.com\//, "");
}

function repositoryUrl(source) {
  if (/^git@github\.com:/.test(source)) {
    return `https://github.com/${source.replace(/^git@github\.com:/, "").replace(/\.git$/, "")}`;
  }
  if (/^ssh:\/\/git@github\.com\//.test(source)) {
    return `https://github.com/${source.replace(/^ssh:\/\/git@github\.com\//, "").replace(/\.git$/, "")}`;
  }
  return source.replace(/\.git$/, "");
}

function startManagerServer({ getContext, onAction, open = true, port = 43127 }) {
  const jobs = new Map();
  const server = http.createServer(async (request, response) => {
    try {
      await handleRequest(request, response, { getContext, onAction, jobs });
    } catch (error) {
      sendJson(response, { ok: false, error: error.message }, error.statusCode || 500);
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(port), "127.0.0.1", () => {
      server.removeListener("error", reject);
      const address = server.address();
      const url = `http://127.0.0.1:${address.port}/`;
      if (open) {
        tryOpen(url);
      }
      resolve({ server, url });
    });
  });
}

async function handleRequest(request, response, options) {
  const url = new URL(request.url, "http://127.0.0.1");
  if (!isLocalHost(request.headers.host)) {
    sendJson(response, { ok: false, error: "host 不被允许" }, 403);
    return;
  }

  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    sendHtml(response, renderDashboard());
    return;
  }
  if (request.method === "GET" && url.pathname === "/api/overview") {
    const context = await options.getContext();
    sendJson(response, await buildDashboardData(context));
    return;
  }
  if (request.method === "GET" && url.pathname === "/api/jobs") {
    pruneJobs(options.jobs);
    const requestedId = url.searchParams.get("id");
    const jobs = requestedId
      ? [options.jobs.get(requestedId)].filter(Boolean)
      : [...options.jobs.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    sendJson(response, { ok: true, jobs: jobs.map(serializeJob) });
    return;
  }
  if (request.method === "GET" && url.pathname === "/favicon.ico") {
    response.writeHead(204);
    response.end();
    return;
  }
  if (request.method === "POST" && url.pathname === "/api/action") {
    const body = await readJson(request);
    if (!["update", "remove", "sync", "sync-cloud", "initialize-cloud", "rename-group"].includes(body.action)) {
      sendJson(response, { ok: false, error: "未知操作" }, 400);
      return;
    }
    if (body.action === "rename-group" && (
      typeof body.group !== "string" ||
      typeof body.newGroup !== "string" ||
      !body.group.trim() ||
      !body.newGroup.trim() ||
      body.newGroup.trim().length > 80 ||
      /[\r\n]/.test(body.newGroup)
    )) {
      sendJson(response, { ok: false, error: "分组名称不合法" }, 400);
      return;
    }
    if (!["sync", "sync-cloud", "initialize-cloud", "rename-group"].includes(body.action) && (!body.name || !/^[a-zA-Z0-9._-]+$/.test(body.name))) {
      sendJson(response, { ok: false, error: "Skill 名称不合法" }, 400);
      return;
    }
    if (["sync", "sync-cloud", "initialize-cloud"].includes(body.action)) {
      const job = startBackgroundJob(options, body.action, body.name);
      sendJson(response, { ok: true, job: serializeJob(job) }, 202);
      return;
    }
    const result = await options.onAction(body.action, body.name, body);
    const overview = result?.overview || await buildDashboardData(await options.getContext());
    sendJson(response, { ok: true, ...result, overview });
    return;
  }
  sendJson(response, { ok: false, error: "not found" }, 404);
}

function startBackgroundJob(options, action, name) {
  pruneJobs(options.jobs);
  const existing = [...options.jobs.values()].find((job) => job.action === action && job.status === "running");
  if (existing) return existing;

  const job = {
    id: `${action}-${Date.now()}-${crypto.randomBytes(5).toString("hex")}`,
    action,
    status: "running",
    createdAt: new Date().toISOString()
  };
  options.jobs.set(job.id, job);
  Promise.resolve()
    .then(() => options.onAction(action, name))
    .then((result) => {
      job.status = "completed";
      job.finishedAt = new Date().toISOString();
      job.result = result || {};
    })
    .catch((error) => {
      job.status = "failed";
      job.finishedAt = new Date().toISOString();
      job.error = error.message;
    });
  return job;
}

function serializeJob(job) {
  const result = job.result || {};
  const { overview, ...summary } = result;
  return {
    id: job.id,
    action: job.action,
    status: job.status,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt || null,
    error: job.error || null,
    ...summary
  };
}

function pruneJobs(jobs) {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const [id, job] of jobs) {
    if (job.status !== "running" && Date.parse(job.finishedAt || job.createdAt) < cutoff) {
      jobs.delete(id);
    }
  }
}

function isLocalHost(hostHeader) {
  const host = (hostHeader || "").split(":")[0];
  return host === "127.0.0.1" || host === "localhost";
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 64 * 1024) {
        reject(new Error("请求体过大"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("请求格式错误"));
      }
    });
    request.on("error", reject);
  });
}

function sendJson(response, body, status = 200) {
  const payload = JSON.stringify(body);
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(payload) });
  response.end(payload);
}

function sendHtml(response, html) {
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": Buffer.byteLength(html) });
  response.end(html);
}

function tryOpen(url) {
  const command = process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
  require("child_process").spawn(command, [url], { detached: true, stdio: "ignore" }).unref();
}

module.exports = {
  buildDashboardData,
  startManagerServer,
  syncCodexUsage
};
