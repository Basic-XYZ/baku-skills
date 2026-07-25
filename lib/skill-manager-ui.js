"use strict";

function renderDashboard() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Baku Skill Manager</title>
  <style>
    :root {
      --paper: #f7f4ea;
      --paper-strong: #fffdf6;
      --ink: #161a22;
      --muted: #6c7078;
      --line: #d9d4c7;
      --yellow: #f6d21f;
      --blue: #2563eb;
      --green: #18a058;
      --red: #c63e3e;
      --shadow: 0 12px 28px rgba(22, 26, 34, .08);
      font-family: Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--ink);
      background: var(--paper);
    }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; background: var(--paper); }
    button, input { font: inherit; }
    button { cursor: pointer; }
    .shell { max-width: 1440px; margin: 0 auto; padding: 28px 32px 64px; }
    .topbar { display: flex; justify-content: space-between; gap: 24px; align-items: flex-start; border-bottom: 2px solid var(--ink); padding-bottom: 24px; }
    .eyebrow { margin: 0 0 8px; color: var(--blue); font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
    h1, h2, h3, p { margin-top: 0; }
    h1 { margin-bottom: 10px; font-size: clamp(30px, 4vw, 54px); line-height: .98; letter-spacing: 0; }
    .lede { max-width: 680px; margin-bottom: 0; color: var(--muted); font-size: 15px; line-height: 1.6; }
    .brand-mark { display: inline-flex; align-items: center; gap: 9px; color: var(--ink); font-size: 13px; font-weight: 800; }
    .brand-mark::before { content: ""; display: inline-block; width: 18px; height: 18px; background: var(--yellow); border: 2px solid var(--ink); }
    .top-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
    .status-dot { display: inline-flex; align-items: center; gap: 7px; color: var(--green); font-size: 12px; font-weight: 800; }
    .status-dot::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--green); }
    .command-strip { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 0 28px; }
    .command-copy { margin: 0; color: var(--muted); font-size: 13px; }
    .command-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; justify-content: flex-end; }
    .job-status { margin: -12px 0 18px; padding: 10px 13px; border-left: 4px solid var(--blue); background: #eaf0ff; color: var(--ink); font-size: 12px; }
    .job-status.failed { border-left-color: var(--red); background: #fff0f0; color: var(--red); }
    .job-status.completed { border-left-color: var(--green); background: #edf9f1; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; }
    .filter-input, .filter-select { min-height: 38px; border: 1px solid var(--line); border-radius: 4px; padding: 8px 11px; background: var(--paper-strong); color: var(--ink); font-size: 13px; }
    .filter-input { width: min(250px, 60vw); }
    .filter-select { min-width: 170px; }
    .button { min-height: 38px; border: 1px solid var(--ink); border-radius: 4px; padding: 8px 13px; background: var(--paper-strong); color: var(--ink); font-size: 13px; font-weight: 750; transition: transform .15s ease, box-shadow .15s ease, background .15s ease; }
    .button:hover { transform: translateY(-1px); box-shadow: 3px 3px 0 var(--ink); }
    .button.primary { background: var(--yellow); }
    .button.danger { border-color: var(--red); color: var(--red); }
    .button.small { min-height: 32px; padding: 6px 10px; font-size: 12px; }
    .button:disabled { cursor: not-allowed; opacity: .42; transform: none; box-shadow: none; }
    .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 30px; }
    .stat { min-height: 126px; padding: 18px; border: 1px solid var(--line); border-top: 4px solid var(--ink); background: var(--paper-strong); box-shadow: var(--shadow); }
    .stat:nth-child(2) { border-top-color: var(--yellow); }
    .stat:nth-child(3) { border-top-color: var(--green); }
    .stat-label { color: var(--muted); font-size: 12px; font-weight: 750; }
    .stat-value { display: block; margin-top: 14px; font-size: 38px; line-height: 1; font-weight: 850; }
    .section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
    .section-heading h2 { margin-bottom: 0; font-size: 22px; }
    .section-heading p { margin-bottom: 0; color: var(--muted); font-size: 12px; }
    .groups { display: block; }
    .group { overflow: hidden; border: 1px solid var(--line); background: var(--paper-strong); }
    .group-head { display: flex; justify-content: space-between; gap: 18px; padding: 18px 20px 15px; border-bottom: 1px solid var(--line); background: #f0ead9; }
    .group-title { margin-bottom: 4px; font-size: 17px; font-weight: 850; }
    .group-meta { color: var(--muted); font-size: 12px; line-height: 1.45; }
    .group-count { text-align: right; white-space: nowrap; }
    .group-count strong { display: block; font-size: 25px; line-height: 1; }
    .group-count span { color: var(--muted); font-size: 11px; }
    .group-count .group-toggle { display: block; margin: 10px 0 0 auto; }
    .group-rename { margin-left: 8px; border: 0; background: transparent; color: var(--blue); font-size: 11px; font-weight: 800; text-decoration: underline; }
    .group + .group { margin-top: 18px; }
    .group-toggle { min-height: 30px; border: 1px solid var(--ink); border-radius: 4px; padding: 5px 9px; background: var(--paper-strong); color: var(--ink); font-size: 11px; font-weight: 800; }
    .group-toggle:hover { background: var(--yellow); }
    .skill-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; }
    .skill-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 18px; padding: 17px 20px; border-bottom: 1px solid var(--line); }
    .skill-row:nth-child(odd) { border-right: 1px solid var(--line); }
    .skill-row:nth-last-child(-n + 2) { border-bottom: 0; }
    .skill-name { margin-bottom: 5px; font-size: 15px; font-weight: 850; overflow-wrap: anywhere; }
    .skill-description { margin-bottom: 8px; color: var(--muted); font-size: 12px; line-height: 1.45; }
    .skill-meta { display: flex; gap: 7px 10px; align-items: center; flex-wrap: wrap; color: var(--muted); font-size: 11px; }
    .skill-meta a { color: var(--blue); text-decoration: none; overflow-wrap: anywhere; }
    .skill-meta a:hover { text-decoration: underline; }
    .badge { display: inline-flex; align-items: center; min-height: 21px; padding: 2px 7px; border: 1px solid var(--line); border-radius: 999px; background: var(--paper); color: var(--muted); font-size: 10px; font-weight: 800; }
    .badge.managed { border-color: #9dd9bb; color: var(--green); }
    .badge.local-only, .badge.unmanaged { border-color: #e2c979; color: #806500; }
    .badge.orphaned { border-color: #e8aaaa; color: var(--red); }
    .skill-usage { min-width: 76px; padding-top: 2px; text-align: right; }
    .skill-usage strong { display: block; font-size: 26px; line-height: 1; }
    .skill-usage span { color: var(--muted); font-size: 10px; }
    .skill-actions { display: flex; gap: 6px; margin-top: 13px; justify-content: flex-end; }
    .empty, .error { padding: 32px 20px; border: 1px dashed var(--line); color: var(--muted); background: var(--paper-strong); }
    .error { border-color: #e8aaaa; color: var(--red); }
    .footer-note { margin-top: 22px; color: var(--muted); font-size: 11px; }
    .modal-backdrop { position: fixed; inset: 0; display: grid; place-items: center; padding: 20px; background: rgba(22, 26, 34, .38); }
    .modal { width: min(430px, 100%); padding: 24px; border: 2px solid var(--ink); background: var(--paper-strong); box-shadow: 8px 8px 0 var(--ink); }
    .modal h2 { margin-bottom: 10px; font-size: 20px; }
    .modal p { color: var(--muted); font-size: 13px; line-height: 1.55; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
    @media (max-width: 900px) {
      .shell { padding: 22px 18px 48px; }
      .topbar { flex-direction: column; }
      .top-actions { justify-content: flex-start; }
      .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .skill-list { grid-template-columns: 1fr; }
      .skill-row:nth-child(odd) { border-right: 0; }
      .skill-row:nth-last-child(-n + 2) { border-bottom: 1px solid var(--line); }
      .skill-row:last-child { border-bottom: 0; }
    }
    @media (max-width: 560px) {
      .command-strip, .section-heading { align-items: flex-start; flex-direction: column; }
      .stats { gap: 8px; }
      .stat { min-height: 108px; padding: 14px; }
      .stat-value { margin-top: 10px; font-size: 30px; }
      .skill-row { grid-template-columns: 1fr; gap: 8px; padding: 15px; }
      .skill-usage { display: flex; align-items: baseline; gap: 7px; text-align: left; }
      .skill-actions { justify-content: flex-start; margin-top: 8px; }
      .group-head { padding: 15px; }
    }
  </style>
</head>
<body>
  <main class="shell">
    <header class="topbar">
      <div>
        <div class="brand-mark">BAKU / LOCAL WORKBENCH</div>
        <p class="eyebrow">Skill operations</p>
        <h1>Skill Manager</h1>
        <p class="lede">一份真实目录，多种 Agent 入口。查看使用轨迹、上游来源和本地改动，在同一个工作台里完成更新或移除。</p>
      </div>
      <div class="top-actions">
        <span class="status-dot">本机服务已连接</span>
      </div>
    </header>
    <section class="command-strip" aria-label="操作栏">
      <p class="command-copy">本地数据 · <span id="generated-at">正在读取…</span></p>
      <div class="command-actions">
        <div class="filters" aria-label="筛选">
          <input class="filter-input" id="skill-search" type="search" placeholder="搜索 Skill 名称" aria-label="搜索 Skill 名称">
          <select class="filter-select" id="group-filter" aria-label="按分组筛选">
            <option value="all">全部分组</option>
          </select>
          <select class="filter-select" id="source-filter" aria-label="按来源筛选">
            <option value="all">全部来源</option>
            <option value="local">local</option>
            <option value="remote">remote</option>
          </select>
        </div>
        <button class="button" type="button" data-action="sync">⇩ 同步 Codex 技能使用记录</button>
        <button class="button" type="button" data-action="sync-cloud">↻ 同步云端 Skill</button>
        <button class="button primary" type="button" data-action="initialize-cloud">⌕ 初始化云端 Skill</button>
      </div>
    </section>
    <div class="job-status" id="job-status" hidden></div>
    <section class="stats" id="stats" aria-label="总览"></section>
    <section>
      <div class="section-heading">
        <h2>按能力分组</h2>
        <p>分组按最近 60 天使用次数降序 · 组内按累计使用次数降序</p>
      </div>
      <div class="groups" id="groups"><div class="empty">正在读取 Skill…</div></div>
    </section>
    <p class="footer-note">数据来源：<span id="usage-source">正在读取…</span> · 只统计结构化事件，不使用文件访问时间推断。</p>
  </main>
  <div id="modal-root"></div>
  <script>
    (() => {
      const state = { overview: null, query: "", group: "all", source: "all", collapsedGroups: {}, job: null, jobTimer: null };
      const $ = (selector) => document.querySelector(selector);
      const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      }[char]));
      const statusLabel = (status) => ({
        managed: "已纳管", "local-only": "本地", orphaned: "上游已失联", unmanaged: "待确认"
      }[status] || status);
      const formatDate = (value) => value ? new Date(value).toLocaleString("zh-CN", { dateStyle: "short", timeStyle: "short" }) : "—";
      const renderStats = (stats) => {
        $("#stats").innerHTML = [
          ["Skill 总数", stats.totalSkills],
          ["累计使用", stats.totalUses],
          ["最近 60 天", stats.recent60]
        ].map(([label, value]) => '<div class="stat"><span class="stat-label">' + escapeHtml(label) + '</span><strong class="stat-value">' + escapeHtml(value) + '</strong></div>').join("");
      };
      const sourceMarkup = (skill) => skill.sourceUrl
        ? '<a href="' + escapeHtml(skill.sourceUrl) + '" target="_blank" rel="noreferrer">' + escapeHtml(skill.source) + ' ↗</a>'
        : '<span>local</span>';
      const renderSkill = (skill) => {
        const updateDisabled = skill.status !== "managed";
        const localBadge = skill.localChanges ? '<span class="badge local-only">有本地改动</span>' : "";
        return '<li class="skill-row">' +
          '<div><div class="skill-name">' + escapeHtml(skill.name) + '</div>' +
          '<p class="skill-description">' + escapeHtml(skill.description) + '</p>' +
          '<div class="skill-meta"><span class="badge ' + escapeHtml(skill.status) + '">' + escapeHtml(statusLabel(skill.status)) + '</span>' +
          localBadge + '<span>来源</span>' + sourceMarkup(skill) +
          '<span>统计</span><span>' + escapeHtml((skill.usageSources || []).join(" / ") || "暂无记录") + '</span></div>' +
          '<div class="skill-actions">' +
          '<button class="button small" type="button" data-action="update" data-name="' + escapeHtml(skill.name) + '"' + (updateDisabled ? " disabled" : "") + '>↻ 更新</button>' +
          '<button class="button small danger" type="button" data-action="remove" data-name="' + escapeHtml(skill.name) + '">× 移除</button>' +
          '</div></div>' +
          '<div class="skill-usage"><strong>' + escapeHtml(skill.totalUses) + '</strong><span>累计使用</span><span>近 60 天 ' + escapeHtml(skill.recent60) + '</span></div>' +
          '</li>';
      };
      const renderGroups = (groups) => {
        if (!groups.length) {
          $("#groups").innerHTML = '<div class="empty">' + (state.query || state.group !== "all" ? "没有匹配的 Skill。" : "还没有已登记的 Skill。先执行 <code>skills adopt</code> 或 <code>skills add</code>。") + '</div>';
          return;
        }
        $("#groups").innerHTML = groups.map((group) =>
          '<article class="group"><div class="group-head"><div><div class="group-title">' + escapeHtml(group.name) +
          '</div><div class="group-meta">' + escapeHtml(group.skills.length) + ' 个 Skill · 最近 60 天使用次数<button class="group-rename" type="button" data-rename-group="' + escapeHtml(group.name) + '">改名</button></div></div>' +
          '<div class="group-count"><strong>' + escapeHtml(group.recent60) + '</strong><span>近 60 天</span><button class="group-toggle" type="button" data-toggle-group="' + escapeHtml(group.name) + '" aria-expanded="' + (!state.collapsedGroups[group.name]) + '">' + (state.collapsedGroups[group.name] ? "展开" : "收起") + '</button></div></div>' +
          (state.collapsedGroups[group.name] ? "" : '<ul class="skill-list">' + group.skills.map(renderSkill).join("") + '</ul>') + '</article>'
        ).join("");
      };
      const renderFilters = (overview) => {
        const select = $("#group-filter");
        const current = state.group;
        select.innerHTML = '<option value="all">全部分组</option>' + overview.groups.map((group) =>
          '<option value="' + escapeHtml(group.name) + '">' + escapeHtml(group.name) + '</option>'
        ).join("");
        select.value = overview.groups.some((group) => group.name === current) ? current : "all";
        state.group = select.value;
        const sourceSelect = $("#source-filter");
        sourceSelect.value = state.source;
      };
      const visibleGroups = () => {
        const query = state.query.trim().toLocaleLowerCase();
        return (state.overview?.groups || []).map((group) => ({
          ...group,
          skills: group.skills.filter((skill) =>
            (state.group === "all" || group.name === state.group) &&
            (!query || skill.name.toLocaleLowerCase().includes(query)) &&
            (state.source === "all" || (state.source === "remote" ? Boolean(skill.sourceUrl) : !skill.sourceUrl))
          )
        })).filter((group) => group.skills.length > 0);
      };
      const render = (overview) => {
        state.overview = overview;
        renderStats(overview.stats);
        renderFilters(overview);
        renderGroups(visibleGroups());
        $("#generated-at").textContent = "更新于 " + formatDate(overview.generatedAt);
        $("#usage-source").textContent = overview.usageSource || "Codex 本地会话结构化事件";
      };
      const load = async () => {
        $("#generated-at").textContent = "正在读取…";
        try {
          const response = await fetch("/api/overview");
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "读取失败");
          render(payload);
        } catch (error) {
          $("#groups").innerHTML = '<div class="error">' + escapeHtml(error.message) + '</div>';
          $("#generated-at").textContent = "读取失败";
        }
      };
      const jobLabel = (action) => ({
        sync: "同步 Codex 技能使用记录",
        "sync-cloud": "同步云端 Skill",
        "initialize-cloud": "初始化云端 Skill"
      }[action] || action);
      const backgroundNotice = (action) => ({
        sync: "同步 Codex 技能使用记录任务正在后台处理，页面刷新不会中断。",
        "sync-cloud": "同步云端 Skill 任务正在后台处理，页面刷新不会中断。",
        "initialize-cloud": "初始化云端 Skill 任务正在后台处理，页面刷新不会中断。"
      }[action] || "任务正在后台处理，页面刷新不会中断。");
      const setJobStatus = (job) => {
        state.job = job;
        const element = $("#job-status");
        const running = job?.status === "running";
        document.querySelectorAll("[data-action='sync'], [data-action='sync-cloud'], [data-action='initialize-cloud']").forEach((button) => {
          button.disabled = running;
        });
        if (!job) {
          element.hidden = true;
          element.textContent = "";
          return;
        }
        element.hidden = false;
        element.className = "job-status " + (job.status === "failed" ? "failed" : job.status === "completed" ? "completed" : "");
        element.textContent = job.status === "running"
          ? jobLabel(job.action) + "正在后台执行，刷新页面不会中断。"
          : job.status === "completed"
            ? jobLabel(job.action) + "已完成。"
            : jobLabel(job.action) + "失败：" + (job.error || "未知错误");
      };
      const announceJob = (job) => {
        if (job.status === "completed" && job.action === "sync") {
          window.alert("Codex 技能使用记录同步完成：新增 " + (job.imported || 0) + " 条。");
        } else if (job.status === "completed" && job.action === "sync-cloud") {
          window.alert("云端同步完成：更新 " + (job.updated || 0) + " 个，已是最新 " + (job.upToDate || 0) + " 个，冲突 " + (job.conflicted || 0) + " 个，上游失联 " + (job.orphaned || 0) + " 个，失败 " + ((job.failed || []).length) + " 个。");
        } else if (job.status === "completed" && job.action === "initialize-cloud") {
          window.alert("云端初始化完成：搜索 " + (job.searched || 0) + " 个，绑定 " + (job.bound || 0) + " 个，未找到 " + ((job.unmatched || []).length) + " 个，失败 " + ((job.failed || []).length) + " 个。");
        } else if (job.status === "failed") {
          window.alert(jobLabel(job.action) + "失败：" + (job.error || "未知错误"));
        }
      };
      const watchJob = async (jobId) => {
        try {
          const response = await fetch("/api/jobs?id=" + encodeURIComponent(jobId));
          const payload = await response.json();
          if (!response.ok || !payload.ok || !payload.jobs.length) throw new Error("任务不存在或已过期");
          const job = payload.jobs[0];
          setJobStatus(job);
          if (job.status === "running") {
            state.jobTimer = window.setTimeout(() => watchJob(jobId), 1500);
            return;
          }
          await load();
          announceJob(job);
        } catch (error) {
          setJobStatus({ action: state.job?.action || "后台任务", status: "failed", error: error.message });
        }
      };
      const startJob = (job) => {
        if (state.jobTimer) window.clearTimeout(state.jobTimer);
        setJobStatus(job);
        watchJob(job.id);
      };
      const resumeJob = async () => {
        try {
          const response = await fetch("/api/jobs");
          const payload = await response.json();
          const running = (payload.jobs || []).find((job) => job.status === "running");
          if (running) startJob(running);
        } catch {
          // The overview remains usable when the optional job status check fails.
        }
      };
      const confirmAction = (action, name) => new Promise((resolve) => {
        const destructive = action === "remove";
        const cloudSync = action === "sync-cloud";
        const cloudInitialize = action === "initialize-cloud";
        const copy = cloudSync
          ? "会逐个检查所有已绑定云端来源的 Skill，并尝试合并上游最新版本；本地改动不会被静默覆盖，冲突会保留待处理 session。"
          : cloudInitialize
            ? "会为没有云端来源的 Skill 搜索 skills.sh，只有名称精确匹配且仓库实际包含该 Skill 时才绑定来源，不会覆盖本地文件。"
            : destructive
          ? "移除会删除 canonical 目录、Agent 链接和已登记来源缓存。操作不可撤销（本地改动会先备份）。请确认你要继续。"
          : "更新会尝试三方合并；冲突时保留 pending session，不会静默覆盖本地改动。";
        const title = cloudSync ? "确认同步云端 Skill" : cloudInitialize ? "确认初始化云端 Skill" : destructive ? "确认移除 " : "确认更新 ";
        $("#modal-root").innerHTML = '<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">' +
          title + escapeHtml(name || "") + '</h2><p>' + copy + '</p><div class="modal-actions"><button class="button" data-cancel>取消</button><button class="button ' +
          (destructive ? "danger" : "primary") + '" data-confirm>继续</button></div></section></div>';
        const close = (value) => { $("#modal-root").innerHTML = ""; resolve(value); };
        $("#modal-root").querySelector("[data-cancel]").onclick = () => close(false);
        $("#modal-root").querySelector("[data-confirm]").onclick = () => close(true);
        $("#modal-root").querySelector(".modal-backdrop").onclick = (event) => { if (event.target === event.currentTarget) close(false); };
      });
      const renameGroupPrompt = (name) => new Promise((resolve) => {
        $("#modal-root").innerHTML = '<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">修改分组名称</h2><p>当前分组：' + escapeHtml(name) + '</p><input class="filter-input" id="rename-group-input" value="' + escapeHtml(name) + '" maxlength="80" aria-label="新的分组名称"><div class="modal-actions"><button class="button" data-cancel>取消</button><button class="button primary" data-submit>保存</button></div></section></div>';
        const close = (value) => { $("#modal-root").innerHTML = ""; resolve(value); };
        const input = $("#rename-group-input");
        $("#modal-root").querySelector("[data-cancel]").onclick = () => close(null);
        $("#modal-root").querySelector("[data-submit]").onclick = () => close(input.value.trim() || null);
        $("#modal-root").querySelector(".modal-backdrop").onclick = (event) => { if (event.target === event.currentTarget) close(null); };
        input.focus();
        input.select();
      });
      const runRenameGroup = async (name) => {
        const newGroup = await renameGroupPrompt(name);
        if (!newGroup || newGroup === name) return;
        try {
          const response = await fetch("/api/action", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "rename-group", group: name, newGroup })
          });
          const payload = await response.json();
          if (!response.ok || !payload.ok) throw new Error(payload.error || "分组修改失败");
          render(payload.overview);
        } catch (error) {
          window.alert(error.message);
        }
      };
      const runAction = async (action, name) => {
        if (["update", "remove", "sync-cloud", "initialize-cloud"].includes(action) && !await confirmAction(action, name)) return;
        try {
          const response = await fetch("/api/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, name }) });
          const payload = await response.json();
          if (!response.ok || !payload.ok) throw new Error(payload.error || "操作失败");
          if (payload.job) {
            window.alert(backgroundNotice(action));
            startJob(payload.job);
            return;
          }
          if (payload.overview) render(payload.overview); else await load();
          if (action === "sync" && payload.imported) {
            window.alert("已同步 " + payload.imported + " 条 Codex 本地会话记录。");
          } else if (action === "sync-cloud") {
            window.alert("云端同步完成：更新 " + payload.updated + " 个，已是最新 " + payload.upToDate + " 个，冲突 " + payload.conflicted + " 个，上游失联 " + payload.orphaned + " 个，失败 " + ((payload.failed || []).length) + " 个。");
          } else if (action === "initialize-cloud") {
            window.alert("云端初始化完成：搜索 " + payload.searched + " 个，绑定 " + payload.bound + " 个，未找到 " + ((payload.unmatched || []).length) + " 个，失败 " + ((payload.failed || []).length) + " 个。");
          }
        } catch (error) {
          window.alert(error.message);
        }
      };
      document.addEventListener("click", (event) => {
        const renameButton = event.target.closest("[data-rename-group]");
        if (renameButton) {
          runRenameGroup(renameButton.dataset.renameGroup);
          return;
        }
        const button = event.target.closest("[data-action]");
        if (button) runAction(button.dataset.action, button.dataset.name);
        const toggle = event.target.closest("[data-toggle-group]");
        if (toggle) {
          const name = toggle.dataset.toggleGroup;
          state.collapsedGroups[name] = !state.collapsedGroups[name];
          renderGroups(visibleGroups());
        }
      });
      $("#skill-search").addEventListener("input", (event) => {
        state.query = event.target.value;
        renderGroups(visibleGroups());
      });
      $("#group-filter").addEventListener("change", (event) => {
        state.group = event.target.value;
        renderGroups(visibleGroups());
      });
      $("#source-filter").addEventListener("change", (event) => {
        state.source = event.target.value;
        renderGroups(visibleGroups());
      });
      load();
      resumeJob();
    })();
  </script>
</body>
</html>`;
}

module.exports = { renderDashboard };
