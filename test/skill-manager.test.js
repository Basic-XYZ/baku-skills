"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { createContext, main, renameGroup } = require("../lib/skill-manager");
const {
  buildDashboardData,
  startManagerServer,
  syncCodexUsage
} = require("../lib/skill-manager-service");

const repoRoot = path.resolve(__dirname, "..");

test("adopts an existing global install and links Codex", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-test-"));
  process.env.SKILLS_HOME = home;
  const source = path.join(home, ".codex", "skills", "fixture-skill");
  await fsp.mkdir(source, { recursive: true });
  await fsp.writeFile(
    path.join(source, "SKILL.md"),
    "---\nname: fixture-skill\ndescription: test\n---\n\n# Fixture\n",
    "utf8"
  );

  await main(["adopt", "--skill", "fixture-skill", "--yes"]);

  const canonical = path.join(home, ".agents", "skills", "fixture-skill");
  const codexLink = path.join(home, ".codex", "skills", "fixture-skill");
  assert.equal(fs.existsSync(path.join(canonical, "SKILL.md")), true);
  assert.equal((await fsp.lstat(codexLink)).isSymbolicLink(), true);
  assert.equal(await fsp.readlink(codexLink), canonical);

  const registry = JSON.parse(await fsp.readFile(path.join(home, ".agents", ".manager", "registry.json"), "utf8"));
  assert.equal(registry.skills["fixture-skill"].status, "local-only");
  assert.deepEqual(registry.skills["fixture-skill"].linkedAgents, ["codex"]);
});

test("adds from a local Git source and preserves local changes on update", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-test-"));
  process.env.SKILLS_HOME = home;

  await main(["add", repoRoot, "--skill", "baku-mind-cleaner"]);
  const canonical = path.join(home, ".agents", "skills", "baku-mind-cleaner");
  const skillFile = path.join(canonical, "SKILL.md");
  await fsp.appendFile(skillFile, "\nlocal test change\n", "utf8");

  await main(["update", "baku-mind-cleaner", "--yes"]);

  assert.match(await fsp.readFile(skillFile, "utf8"), /local test change/);
  const registry = JSON.parse(await fsp.readFile(path.join(home, ".agents", ".manager", "registry.json"), "utf8"));
  assert.equal(registry.skills["baku-mind-cleaner"].localCommits.length, 1);
  assert.equal(fs.existsSync(registry.skills["baku-mind-cleaner"].lastLocalPatch), true);
  assert.deepEqual(registry.skills["baku-mind-cleaner"].linkedAgents, ["codex"]);
  assert.deepEqual(Object.keys(registry.sessions), []);
});

test("adopts an official-style Codex install as a managed Skill when source is supplied", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-test-"));
  process.env.SKILLS_HOME = home;
  const source = path.join(home, ".codex", "skills", "baku-mind-cleaner");
  await fsp.cp(path.join(repoRoot, "baku-mind-cleaner"), source, { recursive: true });

  await main([
    "adopt",
    "--skill",
    "baku-mind-cleaner",
    "--source",
    repoRoot,
    "--yes"
  ]);

  const registry = JSON.parse(await fsp.readFile(path.join(home, ".agents", ".manager", "registry.json"), "utf8"));
  assert.equal(registry.skills["baku-mind-cleaner"].status, "managed");
  assert.equal(registry.skills["baku-mind-cleaner"].source, repoRoot);
  assert.equal(typeof registry.sources[registry.skills["baku-mind-cleaner"].sourceKey].repoDir, "string");
  assert.equal((await fsp.lstat(path.join(home, ".codex", "skills", "baku-mind-cleaner"))).isSymbolicLink(), true);
  await main(["check", "baku-mind-cleaner"]);
});

test("attaches an upstream source to an already adopted local Skill", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-source-test-"));
  process.env.SKILLS_HOME = home;
  const source = path.join(home, ".codex", "skills", "baku-mind-cleaner");
  await fsp.cp(path.join(repoRoot, "baku-mind-cleaner"), source, { recursive: true });

  await main(["adopt", "--skill", "baku-mind-cleaner", "--yes"]);
  await main(["adopt", "--skill", "baku-mind-cleaner", "--source", repoRoot, "--yes"]);

  const registry = JSON.parse(await fsp.readFile(path.join(home, ".agents", ".manager", "registry.json"), "utf8"));
  assert.equal(registry.skills["baku-mind-cleaner"].status, "managed");
  assert.equal(registry.skills["baku-mind-cleaner"].source, repoRoot);
  assert.equal(typeof registry.skills["baku-mind-cleaner"].resolvedCommit, "string");
});

test("rebinds an already managed Skill when an explicit source changes", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-rebind-test-"));
  process.env.SKILLS_HOME = home;
  const source = path.join(home, ".codex", "skills", "baku-mind-cleaner");
  await fsp.cp(path.join(repoRoot, "baku-mind-cleaner"), source, { recursive: true });

  await main(["adopt", "--skill", "baku-mind-cleaner", "--source", repoRoot, "--yes"]);
  const canonical = path.join(home, ".agents", "skills", "baku-mind-cleaner");
  const skillFile = path.join(canonical, "SKILL.md");
  await fsp.appendFile(skillFile, "\nlocal rebind change\n", "utf8");

  const sourceAlias = path.join(home, "source-alias");
  await fsp.symlink(repoRoot, sourceAlias, "dir");
  await main(["adopt", "--skill", "baku-mind-cleaner", "--source", sourceAlias, "--yes"]);

  const registry = JSON.parse(await fsp.readFile(path.join(home, ".agents", ".manager", "registry.json"), "utf8"));
  assert.equal(registry.skills["baku-mind-cleaner"].source, sourceAlias);
  assert.match(await fsp.readFile(skillFile, "utf8"), /local rebind change/);
});

test("removes all global links and keeps a backup for local changes", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-test-"));
  process.env.SKILLS_HOME = home;

  await main(["add", repoRoot, "--skill", "baku-mind-cleaner", "--agent", "all"]);
  const canonical = path.join(home, ".agents", "skills", "baku-mind-cleaner");
  await fsp.appendFile(path.join(canonical, "SKILL.md"), "\nuninstall backup test\n", "utf8");

  await main(["remove", "baku-mind-cleaner", "--yes"]);

  assert.equal(fs.existsSync(canonical), false);
  assert.equal(fs.existsSync(path.join(home, ".codex", "skills", "baku-mind-cleaner")), false);
  assert.equal(fs.existsSync(path.join(home, ".claude", "skills", "baku-mind-cleaner")), false);
  const backups = await fsp.readdir(path.join(home, ".agents", ".manager", "backups"));
  assert.equal(backups.length > 0, true);
});

test("serves a local dashboard and executes manager actions", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-service-test-"));
  process.env.SKILLS_HOME = home;

  await main(["add", repoRoot, "--skill", "baku-mind-cleaner"]);
  const usagePath = path.join(home, ".agents", ".manager", "usage.jsonl");
  await fsp.writeFile(usagePath, [
    JSON.stringify({ skill: "baku-mind-cleaner", at: "2026-07-25T08:00:00.000Z", source: "codex" }),
    JSON.stringify({ skill: "baku-mind-cleaner", at: "2026-07-25T08:01:00.000Z", source: "codex" }),
    JSON.stringify({ skill: "baku-mind-cleaner", at: "2026-07-25T08:02:00.000Z", source: "manual" })
  ].join("\n") + "\n", "utf8");

  const instance = await startManagerServer({
    getContext: createContext,
    open: false,
    port: 0,
    onAction: async (action, name) => ({ action, name })
  });

  try {
    const page = await request(instance.url);
    assert.equal(page.statusCode, 200);
    assert.match(page.body, /Skill Manager/);
    assert.match(page.body, /搜索 Skill 名称/);
    assert.match(page.body, /全部分组/);
    assert.match(page.body, /按来源筛选/);
    assert.match(page.body, /data-rename-group/);
    assert.match(page.body, /data-toggle-group/);
    assert.match(page.body, /同步 Codex 技能使用记录/);
    assert.match(page.body, /同步云端 Skill/);
    assert.match(page.body, /初始化云端 Skill/);
    assert.match(page.body, /同步 Codex 技能使用记录任务正在后台处理/);
    assert.match(page.body, /同步云端 Skill 任务正在后台处理/);
    assert.match(page.body, /初始化云端 Skill 任务正在后台处理/);
    assert.match(page.body, /刷新页面不会中断/);
    assert.doesNotMatch(page.body, /待处理合并/);
    assert.doesNotMatch(page.body, /再次确认移除/);
    assert.doesNotMatch(page.body, /data-refresh/);
    assert.doesNotMatch(page.body, /记录使用/);

    const overview = await request(`${instance.url}api/overview`);
    assert.equal(overview.statusCode, 200);
    assert.equal(overview.json.stats.totalUses, 2);
    assert.equal(overview.json.groups[0].skills[0].source, "local");

    const action = await request(`${instance.url}api/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sync" })
    });
    assert.equal(action.statusCode, 202);
    assert.equal(action.json.ok, true);
    assert.equal(action.json.job.status, "running");
    const syncJob = await waitForJob(instance, action.json.job.id);
    assert.equal(syncJob.status, "completed");

    for (const globalAction of ["sync-cloud", "initialize-cloud"]) {
      const globalResult = await request(`${instance.url}api/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: globalAction })
      });
      assert.equal(globalResult.statusCode, 202);
      assert.equal(globalResult.json.ok, true);
      assert.equal(globalResult.json.job.status, "running");
      const completedJob = await waitForJob(instance, globalResult.json.job.id);
      assert.equal(completedJob.status, "completed");
    }

    const renameAction = await request(`${instance.url}api/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rename-group", group: "baku-skills", newGroup: "自定义分组" })
    });
    assert.equal(renameAction.statusCode, 200);
    assert.equal(renameAction.json.ok, true);

    const manualAction = await request(`${instance.url}api/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "use", name: "baku-mind-cleaner" })
    });
    assert.equal(manualAction.statusCode, 400);
  } finally {
    await new Promise((resolve) => instance.server.close(resolve));
  }
});

test("imports structured Codex session skill events idempotently", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-codex-usage-test-"));
  process.env.SKILLS_HOME = home;
  process.env.CODEX_HOME = path.join(home, ".codex");
  const source = path.join(home, ".codex", "skills", "fixture-skill");
  await fsp.mkdir(source, { recursive: true });
  await fsp.writeFile(
    path.join(source, "SKILL.md"),
    "---\nname: fixture-skill\ndescription: test\n---\n",
    "utf8"
  );
  await main(["adopt", "--skill", "fixture-skill", "--yes"]);

  const sessionRoot = path.join(process.env.CODEX_HOME, "sessions");
  await fsp.mkdir(sessionRoot, { recursive: true });
  const skillText = "<skill>\n<name>fixture-skill</name>\n<path>/tmp/fixture-skill/SKILL.md</path>\n</skill>";
  const lines = [1, 2].map((index) => JSON.stringify({
    timestamp: `2026-07-25T08:0${index}:00.000Z`,
    type: "response_item",
    payload: {
      type: "message",
      role: "user",
      content: [{ type: "input_text", text: `request ${index}\n${skillText}` }]
    }
  }));
  await fsp.writeFile(
    path.join(sessionRoot, "rollout-2026-07-25T08-00-00-019f0000-0000-7000-8000-000000000001.jsonl"),
    `${lines.join("\n")}\n`,
    "utf8"
  );

  const context = await createContext();
  const first = await syncCodexUsage(context);
  assert.equal(first.imported, 2);
  const overview = await buildDashboardData(context);
  assert.equal(overview.stats.totalUses, 2);
  assert.deepEqual(overview.skills[0].usageSources, ["Codex 本地会话"]);

  const second = await syncCodexUsage(await createContext());
  assert.equal(second.imported, 0);
  assert.equal((await buildDashboardData(await createContext())).stats.totalUses, 2);
});

test("excludes installer and runtime directories from batch adoption", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-exclude-test-"));
  process.env.SKILLS_HOME = home;
  const canonicalRoot = path.join(home, ".agents", "skills");
  await fsp.mkdir(canonicalRoot, { recursive: true });
  for (const name of [".DS_Store", ".agents", ".claude", ".packages", ".playwright", ".system"]) {
    await fsp.mkdir(path.join(canonicalRoot, name), { recursive: true });
  }
  await fsp.mkdir(path.join(canonicalRoot, "fixture-skill"), { recursive: true });
  await fsp.writeFile(
    path.join(canonicalRoot, "fixture-skill", "SKILL.md"),
    "---\nname: fixture-skill\ndescription: test\n---\n",
    "utf8"
  );

  await main(["adopt", "--yes"]);

  const registry = JSON.parse(await fsp.readFile(path.join(home, ".agents", ".manager", "registry.json"), "utf8"));
  assert.deepEqual(Object.keys(registry.skills), ["fixture-skill"]);
});

test("groups project prefixes and parses folded Skill descriptions", async () => {
  const home = await fsp.mkdtemp(path.join(os.tmpdir(), "skill-manager-metadata-test-"));
  process.env.SKILLS_HOME = home;
  const context = await createContext();
  const names = {
    "baku-example": "Baku skill",
    "voxbean-example": "Vox skill",
    "neat-freak": ">\n  第一行描述\n  第二行描述"
  };
  context.registry.skills = {};
  for (const [name, description] of Object.entries(names)) {
    const skillPath = path.join(home, ".agents", "skills", name);
    await fsp.mkdir(skillPath, { recursive: true });
    await fsp.writeFile(
      path.join(skillPath, "SKILL.md"),
      `---\nname: ${name}\ndescription: ${description}\n---\n`,
      "utf8"
    );
    context.registry.skills[name] = {
      name,
      status: "local-only",
      canonicalPath: skillPath,
      linkedAgents: []
    };
  }
  const now = new Date().toISOString();
  await fsp.writeFile(context.usagePath, [
    ...Array.from({ length: 3 }, () => JSON.stringify({ skill: "voxbean-example", at: now, source: "codex" })),
    JSON.stringify({ skill: "baku-example", at: now, source: "codex" })
  ].join("\n") + "\n", "utf8");

  const overview = await buildDashboardData(context);
  const skills = Object.fromEntries(overview.skills.map((skill) => [skill.name, skill]));
  assert.equal(skills["baku-example"].group, "baku-skills");
  assert.equal(skills["voxbean-example"].group, "五彩石 / Cohear");
  assert.equal(skills["neat-freak"].description, "第一行描述 第二行描述");
  assert.equal(overview.groups[0].name, "五彩石 / Cohear");
  assert.equal(overview.groups[0].recent60, 3);
  await renameGroup(context, "baku-skills", "Baku 自定义");
  const renamedOverview = await buildDashboardData(context);
  assert.equal(renamedOverview.skills.find((skill) => skill.name === "baku-example").group, "Baku 自定义");
});

function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const requestOptions = new URL(url);
    requestOptions.method = options.method || "GET";
    requestOptions.headers = options.headers || {};
    const request = http.request(requestOptions, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => {
        let json = null;
        try { json = JSON.parse(body); } catch {}
        resolve({ statusCode: response.statusCode, body, json });
      });
    });
    request.on("error", reject);
    if (options.body) request.write(options.body);
    request.end();
  });
}

async function waitForJob(instance, jobId) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const result = await request(`${instance.url}api/jobs?id=${encodeURIComponent(jobId)}`);
    if (result.json?.jobs?.[0]?.status !== "running") {
      return result.json.jobs[0];
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`job ${jobId} did not finish`);
}
