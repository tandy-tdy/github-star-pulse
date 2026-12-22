(function () {
  const CATS = {
    ai:       { label: "AI / Agent / Skills", short: "AI",   color: "#e11d48", bg: "rgba(225,29,72,0.16)" },
    learning: { label: "教程 / 面试 / 路线",   short: "教程", color: "#d97706", bg: "rgba(217,119,6,0.16)" },
    awesome:  { label: "资源清单 / 导航",      short: "清单", color: "#0891b2", bg: "rgba(8,145,178,0.16)" },
    frontend: { label: "前端 / UI / 客户端",   short: "前端", color: "#2563eb", bg: "rgba(37,99,235,0.16)" },
    devinfra: { label: "系统 / 语言 / 工具",   short: "工具", color: "#059669", bg: "rgba(5,150,105,0.16)" },
    other:    { label: "社区事件 / 其他",      short: "其他", color: "#7c3aed", bg: "rgba(124,58,237,0.16)" }
  };

  const BOARD_META = [
    { key: "all",        label: "🌐 全站 Top 100", short: "全站 Top 100", maxRows: 100 },
    { key: "Python",     label: "Python",         short: "Python Top 50", maxRows: 50 },
    { key: "JavaScript", label: "JavaScript",     short: "JavaScript Top 50", maxRows: 50 },
    { key: "TypeScript", label: "TypeScript",     short: "TypeScript Top 50", maxRows: 50 },
    { key: "Go",         label: "Go",             short: "Go Top 50", maxRows: 50 },
    { key: "Rust",       label: "Rust",           short: "Rust Top 50", maxRows: 50 },
    { key: "Java",       label: "Java",           short: "Java Top 50", maxRows: 50 },
    { key: "C++",        label: "C++",            short: "C++ Top 50", maxRows: 50 },
    { key: "C",          label: "C",              short: "C Top 50", maxRows: 50 }
  ];

  const RADAR_WIN_META = {
    d7:  { label: "近 7 天新星",  short: "7 天新星" },
    d30: { label: "近 30 天黑马", short: "30 天黑马" },
    d90: { label: "近 90 天潜力", short: "90 天潜力" }
  };

  const MILESTONES = [
    { ym: "2019-05", label: "996.ICU 冲第2", note: "2019-04~05：996.ICU 现象级爆发" },
    { ym: "2023-05", label: "AutoGPT / SD", note: "2023-05：生成式 AI 爆发，AutoGPT 与 SD WebUI 空降" },
    { ym: "2025-02", label: "DeepSeek 爆发", note: "2025-02：DeepSeek-R1 / V3 引发开源大模型狂潮" },
    { ym: "2025-11", label: "榜首易主!", note: "2025-11：build-your-own-x 终结 freeCodeCamp 7 年统治" },
    { ym: "2026-04", label: "Agent & Skills", note: "2026 春：openclaw、opencode、superpowers、ECC 井喷" },
    { ym: "9999-99", label: "最新一期", note: "跳转到最新一期快照" }
  ];

  const ERA_NOTES = [
    { from: "2018-12", text: "2018–2019：前端框架黄金时代，Top 100 中近三分之一是前端与 UI 项目，freeCodeCamp 领跑" },
    { from: "2019-04", text: "2019-04~05：996.ICU 现象级爆发，单月飙升超 20 万 Star，直冲全站第 2" },
    { from: "2019-09", text: "2019–2021：学习资料与 Awesome 清单稳步爬升；Go / Rust 生态基础设施加速崛起" },
    { from: "2022-01", text: "2022 年：教程与清单占总榜近四成；TypeScript 与 Rust 工具链高速增长" },
    { from: "2023-05", text: "2023-05：生成式 AI 破圈！AutoGPT、Stable Diffusion WebUI、LangChain 强势冲榜" },
    { from: "2024-06", text: "2024 年：Ollama、yt-dlp、RustDesk、shadcn/ui 与 Python / Rust AI 工具持续爆发" },
    { from: "2025-02", text: "2025 年：DeepSeek-R1 / V3、Dify、n8n、Open-WebUI 掀起开源大模型与工作流热潮" },
    { from: "2025-11", text: "2025-11：历史性时刻！build-your-own-x 正式反超 freeCodeCamp 登顶 GitHub 总榜第 1" },
    { from: "2026-02", text: "2026 上半年：openclaw、opencode、superpowers、ECC 等 AI Agent & Skills 爆发式冲榜" },
    { from: "2026-09", text: "2026 下半年：AI / Agent / Skills 已占据全站 Top 100 接近半壁江山" }
  ];

  let months = [];
  let repos = [];
  let radarData = null;
  const boardCache = new Map();

  const state = {
    activeTab: "history", // "history" | "radar"
    // History tab state
    boardKey: "all",
    mode: "total",
    pos: 0,
    playing: true,
    speed: 1,
    topN: 15,
    codeOnly: false,
    activeCat: null,
    search: "",
    pinnedId: null,
    inspChartMode: "total",
    resumeAfterModal: false,
    resumeAfterTabSwitch: false,
    needsSettle: false,
    smoothMax: 320000,
    lastTs: 0,
    ready: false,
    // Radar tab state
    radarWin: "d7",
    radarSort: "stars",
    radarLang: "ALL",
    radarCat: null,
    radarCodeOnly: false,
    radarSearch: "",
    radarLoaded: false
  };

  const smoothY = new Map();
  const rowNodes = new Map();

  const els = {
    rangeBadge: document.getElementById("rangeBadge"),
    pageSubtitle: document.getElementById("pageSubtitle"),
    btnTheme: document.getElementById("btnTheme"),
    kpi1Label: document.getElementById("kpi1Label"),
    kpi1Val: document.getElementById("kpi1Val"),
    kpi2Label: document.getElementById("kpi2Label"),
    kpi2Val: document.getElementById("kpi2Val"),
    kpi3Label: document.getElementById("kpi3Label"),
    kpi3Val: document.getElementById("kpi3Val"),
    viewHistory: document.getElementById("viewHistory"),
    viewRadar: document.getElementById("viewRadar"),
    // History elements
    boardTabs: document.getElementById("boardTabs"),
    btnPlay: document.getElementById("btnPlay"),
    playIcon: document.getElementById("playIcon"),
    playLabel: document.getElementById("playLabel"),
    btnPrev: document.getElementById("btnPrev"),
    btnNext: document.getElementById("btnNext"),
    btnReset: document.getElementById("btnReset"),
    scrubber: document.getElementById("scrubber"),
    scrubStart: document.getElementById("scrubStart"),
    scrubEnd: document.getElementById("scrubEnd"),
    btnTop100: document.getElementById("btnTop100"),
    btnCodeOnly: document.getElementById("btnCodeOnly"),
    searchInput: document.getElementById("searchInput"),
    btnClearSearch: document.getElementById("btnClearSearch"),
    milestonesBar: document.getElementById("milestonesBar"),
    legendBar: document.getElementById("legendBar"),
    shareStrip: document.getElementById("shareStrip"),
    catShareHint: document.getElementById("catShareHint"),
    eventText: document.getElementById("eventText"),
    snapshotDate: document.getElementById("snapshotDate"),
    labelColHeader: document.getElementById("labelColHeader"),
    axisTicks: document.getElementById("axisTicks"),
    gridOverlay: document.getElementById("gridOverlay"),
    barsContainer: document.getElementById("barsContainer"),
    watermark: document.getElementById("watermark"),
    wmTag: document.getElementById("wmTag"),
    wmDate: document.getElementById("wmDate"),
    wmSub: document.getElementById("wmSub"),
    hoverTip: document.getElementById("hoverTip"),
    tipTitle: document.getElementById("tipTitle"),
    tipLang: document.getElementById("tipLang"),
    tipDesc: document.getElementById("tipDesc"),
    inspectorBackdrop: document.getElementById("inspectorBackdrop"),
    inspLink: document.getElementById("inspLink"),
    inspOpenBtn: document.getElementById("inspOpenBtn"),
    inspDeepWikiBtn: document.getElementById("inspDeepWikiBtn"),
    inspZreadBtn: document.getElementById("inspZreadBtn"),
    inspCopyBtn: document.getElementById("inspCopyBtn"),
    inspCopyLabel: document.getElementById("inspCopyLabel"),
    inspCat: document.getElementById("inspCat"),
    inspLang: document.getElementById("inspLang"),
    inspDesc: document.getElementById("inspDesc"),
    inspCurRank: document.getElementById("inspCurRank"),
    inspCurStars: document.getElementById("inspCurStars"),
    inspPeakRank: document.getElementById("inspPeakRank"),
    inspMonths: document.getElementById("inspMonths"),
    btnChartTotal: document.getElementById("btnChartTotal"),
    btnChartGain: document.getElementById("btnChartGain"),
    inspChart: document.getElementById("inspChart"),
    inspHoverVal: document.getElementById("inspHoverVal"),
    btnCloseInsp: document.getElementById("btnCloseInsp"),
    // Radar elements
    radarLangTabs: document.getElementById("radarLangTabs"),
    btnRadarCodeOnly: document.getElementById("btnRadarCodeOnly"),
    radarSearchInput: document.getElementById("radarSearchInput"),
    btnRadarClearSearch: document.getElementById("btnRadarClearSearch"),
    btnRadarResetFilters: document.getElementById("btnRadarResetFilters"),
    radarCountHint: document.getElementById("radarCountHint"),
    radarLegendBar: document.getElementById("radarLegendBar"),
    radarCatShareHint: document.getElementById("radarCatShareHint"),
    radarShareStrip: document.getElementById("radarShareStrip"),
    radarBannerText: document.getElementById("radarBannerText"),
    radarUpdatedText: document.getElementById("radarUpdatedText"),
    radarGrid: document.getElementById("radarGrid"),
    radarEmpty: document.getElementById("radarEmpty"),
    btnRadarEmptyReset: document.getElementById("btnRadarEmptyReset")
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getBoardMeta(key) {
    return BOARD_META.find(b => b.key === key) || BOARD_META[0];
  }

  function getBoard() {
    return boardCache.get(state.boardKey);
  }

  function getMinPos() {
    return state.mode === "gain" ? 1 : 0;
  }

  function fmtNum(n) {
    return Math.round(n).toLocaleString("en-US");
  }

  function fmtShort(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 100000 ? 0 : 1) + "k";
    return String(Math.round(n));
  }

  function getLabelWidth() {
    const w = window.innerWidth;
    if (w < 480) return 132;
    if (w < 680) return 175;
    if (w < 960) return 225;
    return 268;
  }

  function getRowMetrics() {
    if (state.topN <= 15) return { rowH: 34, barH: 25 };
    if (state.topN <= 25) return { rowH: 30, barH: 22 };
    return { rowH: 27, barH: 19 };
  }

  function boardFileName(key) {
    return key === "C++" ? "cpp.json" : `${key}.json`;
  }

  async function loadBoard(key) {
    if (boardCache.has(key)) return boardCache.get(key);
    const resp = await fetch(`./data/${boardFileName(key)}`);
    if (!resp.ok) throw new Error(`Failed to load board ${key}`);
    const rawFrames = await resp.json();
    const meta = getBoardMeta(key);

    const frames = rawFrames.map(([mi, rows], idx) => {
      const mo = months[mi];
      const map = new Map();
      const gainMap = new Map();
      const gainList = [];
      let total = 0;

      for (let i = 0; i < rows.length; i++) {
        const [rid, stars, gain, surge] = rows[i];
        map.set(rid, { stars, rank: i + 1 });
        total += stars;
        if (gain > 0) {
          gainList.push({ rid, gain, stars, isSurge: surge === 1 });
        }
      }
      gainList.sort((a, b) => b.gain - a.gain);
      gainList.forEach((g, rIdx) => {
        gainMap.set(g.rid, { gain: g.gain, rank: rIdx + 1, isSurge: g.isSurge });
      });

      return {
        idx,
        mi,
        ym: mo.ym,
        dt: mo.dt,
        monthNum: mo.monthNum,
        top: rows,
        map,
        total,
        cutoff: rows.length ? rows[rows.length - 1][1] : 0,
        gainTop: gainList,
        gainMap
      };
    });

    const built = { meta, frames, maxRows: meta.maxRows };
    boardCache.set(key, built);
    return built;
  }

  async function loadRadar() {
    if (radarData) return radarData;
    const resp = await fetch("./data/radar.json");
    if (!resp.ok) throw new Error("无法加载 data/radar.json");
    radarData = await resp.json();
    state.radarLoaded = true;
    return radarData;
  }

  function parseHash() {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return {};
    const out = {};
    hash.split("&").forEach(pair => {
      const [k, v] = pair.split("=");
      if (k && v) out[decodeURIComponent(k)] = decodeURIComponent(v);
    });
    return out;
  }

  let lastHash = "";
  function syncHash(ym) {
    let next = "";
    if (state.activeTab === "radar") {
      next = `#tab=radar&win=${state.radarWin}&sort=${state.radarSort}`;
    } else {
      if (state.playing) return;
      next = `#tab=history&board=${encodeURIComponent(state.boardKey)}&mode=${state.mode}&ym=${ym}`;
    }
    if (next && next !== lastHash) {
      lastHash = next;
      try {
        history.replaceState(null, "", next);
      } catch (_) {}
    }
  }

  function initTheme() {
    const saved = localStorage.getItem("gsp-theme") || localStorage.getItem("gsr-theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.dataset.theme = saved;
    }
    els.btnTheme.addEventListener("click", () => {
      const root = document.documentElement;
      const isDark = root.dataset.theme === "dark" || (!root.dataset.theme && window.matchMedia("(prefers-color-scheme: dark)").matches);
      const next = isDark ? "light" : "dark";
      root.dataset.theme = next;
      localStorage.setItem("gsp-theme", next);
    });
  }

  /* ==================== PRIMARY TAB SWITCHING ==================== */

  async function switchPrimaryTab(tab) {
    if (tab !== "history" && tab !== "radar") return;
    state.activeTab = tab;

    document.querySelectorAll(".primary-tab").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.tab === tab);
    });

    els.viewHistory.classList.toggle("hidden", tab !== "history");
    els.viewRadar.classList.toggle("hidden", tab !== "radar");

    if (tab === "radar") {
      hideHoverTip();
      if (state.playing) {
        state.resumeAfterTabSwitch = true;
        state.playing = false;
        syncPlayBtn();
      }
      els.pageSubtitle.textContent = "捕捉近 7 / 30 / 90 天新建的高增速开源黑马 · 点仓库名进 GitHub · 点 DeepWiki / Zread 一键看 AI 架构解读与提问";
      if (!radarData) {
        els.radarBannerText.textContent = "正在加载近期黑马雷达数据…";
        try {
          await loadRadar();
        } catch (err) {
          els.radarBannerText.textContent = "加载雷达数据失败：" + err.message;
          return;
        }
      }
      renderRadar();
      syncHash();
    } else {
      els.pageSubtitle.textContent = "点击左侧仓库名 / ↗ 直达 GitHub · 点击彩色柱状条弹出项目速览与 8 年轨迹 · 空格播放/暂停 · ←/→ 逐月步进";
      if (state.ready) {
        syncBoardChrome();
        renderFrame(true);
        if (state.resumeAfterTabSwitch) {
          const b = getBoard();
          if (b && state.pos < b.frames.length - 1) {
            state.playing = true;
            state.lastTs = 0;
            syncPlayBtn();
          }
          state.resumeAfterTabSwitch = false;
        }
      }
    }
  }

  /* ==================== HISTORY TAB ==================== */

  function buildBoardTabs() {
    els.boardTabs.innerHTML = "";
    BOARD_META.forEach(m => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.board = m.key;
      btn.className = "board-tab";
      btn.textContent = m.label;
      btn.addEventListener("click", () => switchBoard(m.key));
      els.boardTabs.appendChild(btn);
    });
  }

  async function switchBoard(newKey) {
    if (newKey === state.boardKey && boardCache.has(newKey)) return;
    const oldBoard = getBoard();
    const curYm = oldBoard ? oldBoard.frames[Math.min(oldBoard.frames.length - 1, Math.round(state.pos))].ym : null;

    els.eventText.textContent = `正在加载 ${getBoardMeta(newKey).short} 历史数据…`;
    await loadBoard(newKey);
    state.boardKey = newKey;
    const b = getBoard();
    const minP = getMinPos();

    if (curYm) {
      let targetIdx = b.frames.findIndex(f => f.ym >= curYm);
      if (targetIdx < 0) targetIdx = b.frames.length - 1;
      state.pos = Math.max(minP, targetIdx);
    } else {
      state.pos = minP;
    }
    if (state.topN > b.maxRows) state.topN = b.maxRows;
    smoothY.clear();
    syncBoardChrome();
    syncOptionButtons();
    renderFrame(true);
  }

  function switchMode(newMode) {
    if (newMode === state.mode) return;
    state.mode = newMode;
    const minP = getMinPos();
    if (state.pos < minP) state.pos = minP;
    smoothY.clear();
    syncBoardChrome();
    syncOptionButtons();
    renderFrame(true);
  }

  function syncBoardChrome() {
    const b = getBoard();
    if (!b) return;
    const frames = b.frames;
    const minP = getMinPos();
    const maxP = frames.length - 1;
    els.scrubber.min = String(minP);
    els.scrubber.max = String(maxP);
    els.scrubStart.textContent = frames[minP].ym.replace("-", ".");
    els.scrubEnd.textContent = frames[maxP].ym.replace("-", ".");
    els.btnTop100.style.display = b.maxRows >= 100 ? "" : "none";

    els.boardTabs.querySelectorAll(".board-tab").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.board === state.boardKey);
    });

    document.querySelectorAll(".mode-btn").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.mode === state.mode);
    });

    if (state.activeTab === "history") {
      els.rangeBadge.textContent = `${b.meta.short} · ${frames[minP].ym} → ${frames[maxP].ym} (${frames.length - minP} 期)`;
      els.kpi1Label.textContent = "当前月份";
      if (state.mode === "gain") {
        els.kpi2Label.textContent = "当月增速榜首";
        els.kpi3Label.textContent = "前 15 合计月增";
      } else {
        els.kpi2Label.textContent = "当前榜总 Star";
        els.kpi3Label.textContent = `第 ${b.maxRows} 名门槛`;
      }
    }

    els.wmTag.textContent = state.mode === "gain"
      ? `${b.meta.short} · 月新增 Star 竞速`
      : `${b.meta.short} · 累计总 Star`;
  }

  function buildMilestones() {
    MILESTONES.forEach(ms => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ms-btn";
      btn.textContent = ms.label;
      btn.title = ms.note;
      btn.addEventListener("click", () => {
        const b = getBoard();
        if (!b) return;
        let idx = ms.ym === "9999-99" ? b.frames.length - 1 : b.frames.findIndex(f => f.ym >= ms.ym);
        if (idx < 0) idx = b.frames.length - 1;
        state.pos = Math.max(getMinPos(), idx);
        state.playing = false;
        syncPlayBtn();
        renderFrame(true);
      });
      els.milestonesBar.appendChild(btn);
    });
  }

  function buildLegend(container, onSelect) {
    container.innerHTML = "";
    Object.entries(CATS).forEach(([key, cfg]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.cat = key;
      btn.className = "cat-pill";
      btn.innerHTML = `<span class="cat-dot" style="background:${cfg.color}"></span><span>${cfg.label}</span><span class="cat-cnt"></span>`;
      btn.addEventListener("click", () => onSelect(key));
      container.appendChild(btn);
    });
  }

  function syncLegendStyles(container, activeCat) {
    container.querySelectorAll(".cat-pill").forEach(btn => {
      const key = btn.dataset.cat;
      const isSel = activeCat === key;
      const isDim = activeCat && !isSel;
      btn.style.borderColor = isSel ? CATS[key].color : "var(--border)";
      btn.style.background = isSel ? CATS[key].bg : "transparent";
      btn.style.opacity = isDim ? "0.45" : "1";
    });
  }

  function renderCategoryShareInto(counts, total, legendEl, stripEl, hintEl) {
    const denom = total || 1;
    legendEl.querySelectorAll(".cat-pill").forEach(btn => {
      const k = btn.dataset.cat;
      btn.querySelector(".cat-cnt").textContent = counts[k] || 0;
    });
    let stripHtml = "";
    Object.entries(CATS).forEach(([k, cfg]) => {
      const pct = ((counts[k] || 0) / denom) * 100;
      if (pct <= 0) return;
      stripHtml += `<div style="width:${pct.toFixed(2)}%;background:${cfg.color}" title="${cfg.label}: ${counts[k]} 个 (${pct.toFixed(0)}%)"></div>`;
    });
    stripEl.innerHTML = stripHtml;
    const pAI = Math.round(((counts.ai || 0) / denom) * 100);
    const pLearn = Math.round((((counts.learning || 0) + (counts.awesome || 0)) / denom) * 100);
    const pFE = Math.round(((counts.frontend || 0) / denom) * 100);
    const pTool = Math.round(((counts.devinfra || 0) / denom) * 100);
    hintEl.textContent = `AI ${pAI}% · 教程+清单 ${pLearn}% · 前端 ${pFE}% · 工具 ${pTool}%`;
  }

  function syncPlayBtn() {
    const b = getBoard();
    const maxP = b ? b.frames.length - 1 : 0;
    els.playIcon.textContent = state.playing ? "❚❚" : "▶";
    els.playLabel.textContent = state.playing ? "暂停" : (state.pos >= maxP ? "重播" : "播放");
  }

  function syncOptionButtons() {
    document.querySelectorAll(".speed-btn").forEach(b => {
      b.classList.toggle("is-active", Number(b.dataset.speed) === state.speed);
    });
    document.querySelectorAll(".topn-btn").forEach(b => {
      b.classList.toggle("is-active", Number(b.dataset.topn) === state.topN);
    });
    els.btnCodeOnly.classList.toggle("is-active", state.codeOnly);
  }

  function computeSnapshot(pos) {
    const frames = getBoard().frames;
    const minP = getMinPos();
    const clamped = Math.max(minP, Math.min(frames.length - 1, pos));
    const i0 = Math.floor(clamped);
    const i1 = Math.min(frames.length - 1, i0 + 1);
    const frac = i0 === i1 ? 0 : (clamped - i0);
    const f0 = frames[i0];
    const f1 = frames[i1];
    const prevFrame = frames[Math.max(0, i0 - 1)];

    const seen = new Set();
    const items = [];

    if (state.mode === "total") {
      for (let k = 0; k < f0.top.length; k++) seen.add(f0.top[k][0]);
      for (let k = 0; k < f1.top.length; k++) seen.add(f1.top[k][0]);

      seen.forEach(rid => {
        const r = repos[rid];
        if (state.codeOnly && !r.isCode) return;
        if (state.activeCat && r.cat !== state.activeCat) return;

        const e0 = f0.map.get(rid);
        const e1 = f1.map.get(rid);
        const s0 = e0 ? e0.stars : Math.max(0, f0.cutoff * 0.88);
        const s1 = e1 ? e1.stars : Math.max(0, f1.cutoff * 0.88);
        const val = s0 + (s1 - s0) * frac;

        const curRef = frac >= 0.5 ? f1 : f0;
        const prevRef = frac >= 0.5 ? f0 : prevFrame;
        const curEntry = curRef.map.get(rid);
        const prevEntry = prevRef.map.get(rid);
        const gainEntry = curRef.gainMap.get(rid);
        const rankDelta = (curEntry && prevEntry) ? (prevEntry.rank - curEntry.rank) : null;
        const isNew = Boolean(curEntry && !prevEntry && curRef.idx > 0);

        items.push({
          rid, r, val,
          stars: val,
          momDelta: gainEntry ? gainEntry.gain : null,
          rankDelta,
          isNew,
          isSurge: false
        });
      });
    } else {
      for (let k = 0; k < f0.gainTop.length; k++) seen.add(f0.gainTop[k].rid);
      for (let k = 0; k < f1.gainTop.length; k++) seen.add(f1.gainTop[k].rid);

      seen.forEach(rid => {
        const r = repos[rid];
        if (state.codeOnly && !r.isCode) return;
        if (state.activeCat && r.cat !== state.activeCat) return;

        const g0 = f0.gainMap.get(rid);
        const g1 = f1.gainMap.get(rid);
        const v0 = g0 ? g0.gain : 0;
        const v1 = g1 ? g1.gain : 0;
        const val = v0 + (v1 - v0) * frac;
        if (val < 100) return;

        const curRef = frac >= 0.5 ? f1 : f0;
        const curG = curRef.gainMap.get(rid);
        const curS = curRef.map.get(rid);

        items.push({
          rid, r, val,
          stars: curS ? curS.stars : 0,
          momDelta: val,
          rankDelta: null,
          isNew: false,
          isSurge: Boolean(curG && curG.isSurge)
        });
      });
    }

    items.sort((a, b) => b.val - a.val);
    return { f0, f1, frac, items };
  }

  function computeNiceTicks(maxVal) {
    const rawStep = maxVal / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, rawStep))));
    const norm = rawStep / mag;
    let step;
    if (norm <= 1.2) step = 1 * mag;
    else if (norm <= 2.5) step = 2 * mag;
    else if (norm <= 5.5) step = 5 * mag;
    else step = 10 * mag;
    const ticks = [];
    for (let v = 0; v <= maxVal * 0.99; v += step) ticks.push(v);
    return ticks;
  }

  function getEraNote(ym) {
    if (state.boardKey !== "all") {
      const b = getBoard();
      return state.mode === "gain"
        ? `${b.meta.short} · 月新增 Star 竞速：实时捕捉 ${b.meta.label} 生态每月蹿升最快的开源黑马`
        : `${b.meta.short} · 累计总榜：追踪 ${b.meta.label} 生态头部项目的长期兴衰`;
    }
    let note = ERA_NOTES[0].text;
    for (let i = 0; i < ERA_NOTES.length; i++) {
      if (ym >= ERA_NOTES[i].from) note = ERA_NOTES[i].text;
    }
    return note;
  }

  function showHoverTip(r, ev) {
    els.tipTitle.textContent = r.fn;
    els.tipLang.textContent = r.lang || "文档/综合";
    els.tipDesc.textContent = r.desc || "暂无项目简介";
    els.hoverTip.classList.remove("hidden");
    positionHoverTip(ev);
  }

  function positionHoverTip(ev) {
    const tip = els.hoverTip;
    if (tip.classList.contains("hidden")) return;
    const pad = 14;
    const w = tip.offsetWidth || 280;
    const h = tip.offsetHeight || 96;
    let x = ev.clientX + pad;
    let y = ev.clientY + pad;
    if (x + w > window.innerWidth - 10) x = Math.max(10, ev.clientX - w - pad);
    if (y + h > window.innerHeight - 10) y = Math.max(10, ev.clientY - h - pad);
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }

  function hideHoverTip() {
    els.hoverTip.classList.add("hidden");
  }

  function openInspectorModal(rid) {
    hideHoverTip();
    if (state.playing) {
      state.resumeAfterModal = true;
      state.playing = false;
      syncPlayBtn();
    }
    state.pinnedId = rid;
    state.inspChartMode = state.mode;
    renderInspector();
    renderFrame(false);
  }

  function closeInspectorModal() {
    const b = getBoard();
    const maxP = b ? b.frames.length - 1 : 0;
    state.pinnedId = null;
    renderInspector();
    if (state.resumeAfterModal && state.pos < maxP && state.activeTab === "history") {
      state.playing = true;
      state.lastTs = 0;
      syncPlayBtn();
    }
    state.resumeAfterModal = false;
    renderFrame(false);
  }

  function createBarRow(rid) {
    const r = repos[rid];
    const cfg = CATS[r.cat] || CATS.other;
    const row = document.createElement("div");
    row.className = "bar-row";
    row.dataset.rid = String(rid);
    row.innerHTML = `
      <div class="bar-label">
        <span class="bar-rank"></span>
        <a class="bar-link" target="_blank" rel="noopener noreferrer">
          <span class="bar-owner"></span>
          <span class="bar-name"></span>
          <span class="bar-ext" aria-hidden="true">↗</span>
        </a>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="background:${cfg.color}">
          <span class="bar-badge">${cfg.short}</span>
        </div>
        <div class="bar-nums">
          <span class="bar-val tabular-nums"></span>
          <span class="bar-delta tabular-nums"></span>
        </div>
      </div>
    `;
    const link = row.querySelector(".bar-link");
    link.href = r.url;
    link.title = `在 GitHub 打开 ${r.fn}`;
    link.addEventListener("click", ev => ev.stopPropagation());
    row.querySelector(".bar-name").textContent = r.name;
    row.querySelector(".bar-owner").textContent = r.owner + "/";
    row.addEventListener("mouseenter", ev => showHoverTip(r, ev));
    row.addEventListener("mousemove", ev => positionHoverTip(ev));
    row.addEventListener("mouseleave", hideHoverTip);
    row.addEventListener("click", () => openInspectorModal(rid));
    els.barsContainer.appendChild(row);
    rowNodes.set(rid, row);
    return row;
  }

  let lastAxisKey = "";
  function updateAxis(maxVal, labelW) {
    els.labelColHeader.style.width = labelW + "px";
    els.gridOverlay.style.left = labelW + "px";
    const ticks = computeNiceTicks(maxVal);
    const prefix = state.mode === "gain" ? "+" : "";
    const key = prefix + ticks.join(",") + "|" + Math.round(maxVal / 300) + "|" + labelW;
    if (key === lastAxisKey) return;
    lastAxisKey = key;

    const valPadPct = window.innerWidth < 520 ? 24 : 18;
    const plotPct = 100 - valPadPct;

    let tickHtml = "";
    let gridHtml = "";
    ticks.forEach(v => {
      const pct = (v / maxVal) * plotPct;
      if (pct > 96) return;
      tickHtml += `<span class="axis-tick tabular-nums" style="left:${pct.toFixed(2)}%">${v === 0 ? "0" : prefix + fmtShort(v)}</span>`;
      gridHtml += `<div class="grid-line" style="left:${pct.toFixed(2)}%"></div>`;
    });
    els.axisTicks.innerHTML = tickHtml;
    els.gridOverlay.innerHTML = gridHtml;
  }

  function updateHistoryCategoryShare(frame) {
    const counts = { ai: 0, learning: 0, awesome: 0, frontend: 0, devinfra: 0, other: 0 };
    frame.top.forEach(([rid]) => {
      const c = repos[rid].cat;
      counts[c] = (counts[c] || 0) + 1;
    });
    renderCategoryShareInto(counts, frame.top.length, els.legendBar, els.shareStrip, els.catShareHint);
  }

  function renderFrame(snapImmediate) {
    if (!state.ready || !getBoard()) return;
    const { f0, f1, frac, items } = computeSnapshot(state.pos);
    const dispFrame = frac >= 0.5 ? f1 : f0;
    const labelW = getLabelWidth();
    const { rowH, barH } = getRowMetrics();

    els.wmDate.textContent = dispFrame.ym;
    els.eventText.textContent = getEraNote(dispFrame.ym);
    els.snapshotDate.textContent = "快照日 " + dispFrame.dt;
    els.scrubber.value = String(state.pos);
    els.watermark.style.display = state.topN <= 25 ? "block" : "none";

    if (state.activeTab === "history") {
      els.kpi1Val.textContent = dispFrame.ym;
      syncHash(dispFrame.ym);
      if (state.mode === "gain") {
        const top1Gain = items.length ? items[0].val : 0;
        const top15Sum = items.slice(0, 15).reduce((acc, it) => acc + it.val, 0);
        els.kpi2Val.textContent = top1Gain > 0 ? `+${fmtShort(top1Gain)}/月` : "-";
        els.kpi3Val.textContent = top15Sum > 0 ? `+${fmtShort(top15Sum)}/月` : "-";
        els.wmSub.textContent = top1Gain > 0 ? `当月榜首 +${fmtShort(top1Gain)} ★/月` : "暂无增量";
      } else {
        const tot = f0.total + (f1.total - f0.total) * frac;
        const cut = f0.cutoff + (f1.cutoff - f0.cutoff) * frac;
        els.kpi2Val.textContent = fmtShort(tot);
        els.kpi3Val.textContent = fmtNum(cut);
        els.wmSub.textContent = `${getBoard().meta.short} 合计 ${fmtShort(tot)} ★`;
      }
    }

    updateHistoryCategoryShare(dispFrame);

    const visible = items.slice(0, state.topN);
    const query = state.search.trim().toLowerCase();

    let extraPinned = null;
    if (state.pinnedId !== null && !visible.some(x => x.rid === state.pinnedId)) {
      const found = items.find(x => x.rid === state.pinnedId);
      if (found) extraPinned = { ...found, actualRank: items.indexOf(found) + 1 };
    }

    const totalRows = visible.length + (extraPinned ? 1 : 0);
    const stageH = Math.max(260, totalRows * rowH + 12);
    els.barsContainer.style.height = stageH + "px";

    const minFloor = state.mode === "gain" ? 3000 : 15000;
    const targetMax = visible.length ? Math.max(visible[0].val * 1.06, minFloor) : minFloor;
    let stillMoving = false;
    if (snapImmediate) {
      state.smoothMax = targetMax;
    } else {
      state.smoothMax += (targetMax - state.smoothMax) * 0.14;
      if (Math.abs(targetMax - state.smoothMax) > Math.max(50, targetMax * 0.002)) stillMoving = true;
      else state.smoothMax = targetMax;
    }
    updateAxis(state.smoothMax, labelW);

    const valPadPct = window.innerWidth < 520 ? 24 : 18;
    const plotPct = 100 - valPadPct;
    const activeIds = new Set();

    const drawList = visible.map((it, idx) => ({ ...it, displayIdx: idx, displayRank: idx + 1 }));
    if (extraPinned) {
      drawList.push({ ...extraPinned, displayIdx: visible.length, displayRank: extraPinned.actualRank });
    }

    const alphaY = snapImmediate ? 1 : 0.22;

    drawList.forEach(item => {
      const { rid, r, val, stars, momDelta, rankDelta, isNew, isSurge, displayIdx, displayRank } = item;
      activeIds.add(rid);
      const row = rowNodes.get(rid) || createBarRow(rid);

      const targetY = displayIdx * rowH;
      const prevY = smoothY.has(rid) ? smoothY.get(rid) : (snapImmediate ? targetY : stageH);
      let curY = prevY + (targetY - prevY) * alphaY;
      if (Math.abs(targetY - curY) > 0.4) {
        stillMoving = true;
      } else {
        curY = targetY;
      }
      smoothY.set(rid, curY);

      row.style.height = rowH + "px";
      row.style.transform = `translate3d(0, ${curY.toFixed(1)}px, 0)`;
      row.style.opacity = "1";
      row.style.pointerEvents = "auto";

      row.querySelector(".bar-label").style.width = labelW + "px";
      row.querySelector(".bar-rank").textContent = "#" + displayRank;

      const fill = row.querySelector(".bar-fill");
      const widthPct = Math.max(1.5, Math.min(plotPct, (val / state.smoothMax) * plotPct));
      fill.style.width = widthPct.toFixed(2) + "%";
      fill.style.height = barH + "px";
      row.querySelector(".bar-badge").style.display = widthPct > 7 ? "inline" : "none";

      const valEl = row.querySelector(".bar-val");
      const deltaEl = row.querySelector(".bar-delta");

      if (state.mode === "gain") {
        valEl.textContent = (isSurge ? "≥+" : "+") + fmtNum(val) + "/月";
        if (isSurge) {
          deltaEl.textContent = "空降";
          deltaEl.style.color = "var(--error)";
        } else if (stars > 0) {
          deltaEl.textContent = `总 ${fmtShort(stars)}`;
          deltaEl.style.color = "var(--muted)";
        } else {
          deltaEl.textContent = "";
        }
      } else {
        valEl.textContent = fmtNum(val);
        if (isNew) {
          deltaEl.textContent = "NEW";
          deltaEl.style.color = "var(--success)";
        } else if (rankDelta && Math.abs(rankDelta) >= 1) {
          deltaEl.textContent = rankDelta > 0 ? `▲${rankDelta}` : `▼${Math.abs(rankDelta)}`;
          deltaEl.style.color = rankDelta > 0 ? "var(--success)" : "var(--error)";
        } else if (momDelta && momDelta >= 3000) {
          deltaEl.textContent = `+${fmtShort(momDelta)}`;
          deltaEl.style.color = "var(--muted)";
        } else {
          deltaEl.textContent = "";
        }
      }

      const matchesQuery = !query || r.fn.toLowerCase().includes(query) || r.lang.toLowerCase().includes(query);
      const isPinned = state.pinnedId === rid;
      row.classList.toggle("is-dimmed", Boolean(query && !matchesQuery && !isPinned));
      row.classList.toggle("is-pinned", isPinned);
    });

    rowNodes.forEach((row, rid) => {
      if (!activeIds.has(rid)) {
        row.style.opacity = "0";
        row.style.pointerEvents = "none";
        const exitY = stageH + rowH;
        smoothY.set(rid, exitY);
        row.style.transform = `translate3d(0, ${exitY}px, 0)`;
      }
    });

    state.needsSettle = stillMoving;

    if (state.pinnedId !== null) {
      updateInspectorReadout(dispFrame);
    }
  }

  function updateInspectorReadout(frame) {
    const rid = state.pinnedId;
    if (rid === null) return;
    const cur = frame.map.get(rid);
    const g = frame.gainMap.get(rid);
    if (cur) {
      const gRankStr = (state.mode === "gain" && g) ? ` · 增速 #${g.rank}` : "";
      els.inspCurRank.textContent = `#${cur.rank}（${frame.ym}${gRankStr}）`;
      const gainStr = g ? ` (${g.isSurge ? "≥+" : "+"}${fmtShort(g.gain)}/月)` : "";
      els.inspCurStars.textContent = fmtNum(cur.stars) + gainStr;
    } else {
      els.inspCurRank.textContent = `未在当前榜（${frame.ym}）`;
      els.inspCurStars.textContent = "-";
    }
  }

  function renderInspector() {
    const rid = state.pinnedId;
    if (rid === null) {
      els.inspectorBackdrop.classList.add("hidden");
      return;
    }
    const b = getBoard();
    const frames = b.frames;
    const r = repos[rid];
    const cfg = CATS[r.cat] || CATS.other;

    const hist = [];
    frames.forEach((f, fi) => {
      const rec = f.map.get(rid);
      if (rec) {
        const g = f.gainMap.get(rid);
        hist.push({ fi, ym: f.ym, stars: rec.stars, rank: rec.rank, gain: g ? g.gain : 0, isSurge: Boolean(g && g.isSurge) });
      }
    });

    els.inspectorBackdrop.classList.remove("hidden");
    els.inspLink.textContent = r.fn;
    els.inspLink.href = r.url;
    els.inspOpenBtn.href = r.url;
    els.inspDeepWikiBtn.href = "https://deepwiki.com/" + r.fn;
    els.inspZreadBtn.href = "https://zread.ai/" + r.fn;
    els.inspCopyLabel.textContent = "复制链接";
    els.inspCat.textContent = cfg.label;
    els.inspCat.style.background = cfg.bg;
    els.inspCat.style.color = cfg.color;
    els.inspLang.textContent = r.lang || "无主语言";
    els.inspDesc.textContent = r.desc || "暂无描述";

    const peakRank = hist.reduce((m, h) => Math.min(m, h.rank), 999);
    const peakStars = hist.reduce((m, h) => Math.max(m, h.stars), 0);
    const peakGain = hist.reduce((m, h) => Math.max(m, h.gain), 0);
    const peakItem = hist.find(h => h.rank === peakRank);
    els.inspPeakRank.textContent = peakItem ? `#${peakRank}（${peakItem.ym}）` : "-";
    els.inspMonths.textContent = `${hist.length} / ${frames.length} 期（峰值 ${fmtShort(peakStars)}★）`;

    const isGainChart = state.inspChartMode === "gain";
    els.btnChartTotal.classList.toggle("is-active", !isGainChart);
    els.btnChartGain.classList.toggle("is-active", isGainChart);

    const curIdx = Math.max(0, Math.min(frames.length - 1, Math.round(state.pos)));
    updateInspectorReadout(frames[curIdx]);

    const W = 680, H = 118, padL = 48, padR = 12, padT = 10, padB = 22;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const curX = padL + (curIdx / Math.max(1, frames.length - 1)) * innerW;

    let yearLabels = "";
    const minYr = Number(frames[0].ym.slice(0, 4));
    const maxYr = Number(frames[frames.length - 1].ym.slice(0, 4));
    for (let yr = minYr; yr <= maxYr; yr++) {
      const fi = frames.findIndex(f => f.ym.startsWith(String(yr)));
      if (fi >= 0) {
        const x = padL + (fi / Math.max(1, frames.length - 1)) * innerW;
        yearLabels += `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + innerH}" stroke="var(--border)" stroke-dasharray="2,2" />`;
        yearLabels += `<text x="${x.toFixed(1)}" y="${H - 4}" text-anchor="middle" fill="var(--muted)" font-size="12">${yr}</text>`;
      }
    }

    let plotHtml = "";
    let maxLabel = "0";
    if (!isGainChart) {
      const maxS = Math.max(peakStars * 1.08, 10000);
      maxLabel = fmtShort(maxS);
      const pts = hist.map(h => ({
        x: padL + (h.fi / Math.max(1, frames.length - 1)) * innerW,
        y: padT + innerH - (h.stars / maxS) * innerH
      }));
      if (pts.length) {
        const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        const areaD = `${pathD} L${pts[pts.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${pts[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`;
        plotHtml = `<path d="${areaD}" fill="${cfg.color}" fill-opacity="0.16" /><path d="${pathD}" fill="none" stroke="${cfg.color}" stroke-width="2.2" />`;
      }
    } else {
      const maxG = Math.max(peakGain * 1.12, 2000);
      maxLabel = "+" + fmtShort(maxG);
      const barW = Math.max(2.5, (innerW / Math.max(1, frames.length)) * 0.72);
      plotHtml = hist.filter(h => h.gain > 0).map(h => {
        const x = padL + (h.fi / Math.max(1, frames.length - 1)) * innerW - barW / 2;
        const bh = Math.max(2, (h.gain / maxG) * innerH);
        const y = padT + innerH - bh;
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="1" fill="${cfg.color}" fill-opacity="0.82" />`;
      }).join("");
    }

    els.inspChart.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="insp-svg" id="inspSvg">
        ${yearLabels}
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${padT + innerH}" stroke="var(--primary)" stroke-width="1.5" stroke-dasharray="3,2" />
        <text x="${padL - 6}" y="${padT + 10}" text-anchor="end" fill="var(--muted)" font-size="12">${maxLabel}</text>
        <text x="${padL - 6}" y="${padT + innerH}" text-anchor="end" fill="var(--muted)" font-size="12">0</text>
        ${plotHtml}
      </svg>
    `;
    const svgEl = document.getElementById("inspSvg");
    if (svgEl) {
      svgEl.addEventListener("mousemove", ev => {
        const rect = svgEl.getBoundingClientRect();
        const relX = ((ev.clientX - rect.left) / rect.width) * W;
        const fi = Math.max(0, Math.min(frames.length - 1, Math.round(((relX - padL) / innerW) * (frames.length - 1))));
        const rec = frames[fi].map.get(rid);
        const g = frames[fi].gainMap.get(rid);
        if (!rec) {
          els.inspHoverVal.textContent = `${frames[fi].ym}: 未在当前榜`;
        } else {
          const gStr = g ? ` · ${g.isSurge ? "≥+" : "+"}${fmtNum(g.gain)}/月` : "";
          els.inspHoverVal.textContent = `${frames[fi].ym}: #${rec.rank} · ${fmtNum(rec.stars)} ★${gStr}`;
        }
      });
      svgEl.addEventListener("click", ev => {
        const rect = svgEl.getBoundingClientRect();
        const relX = ((ev.clientX - rect.left) / rect.width) * W;
        const fi = Math.max(getMinPos(), Math.min(frames.length - 1, Math.round(((relX - padL) / innerW) * (frames.length - 1))));
        state.pos = fi;
        state.playing = false;
        state.resumeAfterModal = false;
        syncPlayBtn();
        renderFrame(true);
        renderInspector();
      });
    }
  }

  /* ==================== RADAR TAB ==================== */

  function buildRadarLangTabs(items) {
    const langCounts = new Map();
    items.forEach(it => {
      const l = it.lang || "无主语言";
      langCounts.set(l, (langCounts.get(l) || 0) + 1);
    });
    const sortedLangs = Array.from(langCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    if (state.radarLang !== "ALL" && !langCounts.has(state.radarLang)) {
      state.radarLang = "ALL";
    }

    els.radarLangTabs.innerHTML = "";
    const addTab = (key, label) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "board-tab" + (state.radarLang === key ? " is-active" : "");
      btn.textContent = label;
      btn.addEventListener("click", () => {
        state.radarLang = key;
        renderRadar();
      });
      els.radarLangTabs.appendChild(btn);
    };

    addTab("ALL", `🌐 全部语言 (${items.length})`);
    sortedLangs.forEach(([lang, cnt]) => addTab(lang, `${lang} (${cnt})`));
  }

  function resetRadarFilters() {
    state.radarLang = "ALL";
    state.radarCat = null;
    state.radarCodeOnly = false;
    state.radarSearch = "";
    els.radarSearchInput.value = "";
    els.btnRadarClearSearch.classList.add("hidden");
    renderRadar();
  }

  function renderRadar() {
    if (!radarData) return;
    const win = radarData.windows && radarData.windows[state.radarWin];
    if (!win) return;

    const winMeta = RADAR_WIN_META[state.radarWin] || RADAR_WIN_META.d7;
    const allItems = win.items || [];

    // Sync control button states
    document.querySelectorAll(".win-btn").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.win === state.radarWin);
    });
    document.querySelectorAll(".sort-btn").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.sort === state.radarSort);
    });
    els.btnRadarCodeOnly.classList.toggle("is-active", state.radarCodeOnly);
    syncLegendStyles(els.radarLegendBar, state.radarCat);
    buildRadarLangTabs(allItems);

    // Category distribution across the full window cohort
    const counts = { ai: 0, learning: 0, awesome: 0, frontend: 0, devinfra: 0, other: 0 };
    allItems.forEach(it => {
      const c = it.cat || "other";
      counts[c] = (counts[c] || 0) + 1;
    });
    renderCategoryShareInto(counts, allItems.length, els.radarLegendBar, els.radarShareStrip, els.radarCatShareHint);

    // Filter items
    const q = state.radarSearch.trim().toLowerCase();
    const filtered = allItems.filter(it => {
      if (state.radarCodeOnly && it.isCode !== 1) return false;
      if (state.radarCat && it.cat !== state.radarCat) return false;
      if (state.radarLang !== "ALL") {
        const itemLang = it.lang || "无主语言";
        if (itemLang !== state.radarLang) return false;
      }
      if (q) {
        const hay = `${it.fn} ${it.lang || ""} ${it.desc || ""} ${(it.topics || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Sort
    const sorted = filtered.slice().sort((a, b) => {
      if (state.radarSort === "velocity") {
        return (b.starsPerDay - a.starsPerDay) || (b.stars - a.stars);
      }
      return (b.stars - a.stars) || (b.starsPerDay - a.starsPerDay);
    });

    const hasFilters = Boolean(state.radarCodeOnly || state.radarCat || state.radarLang !== "ALL" || q);
    els.btnRadarResetFilters.classList.toggle("hidden", !hasFilters);
    els.radarCountHint.textContent = `显示 ${sorted.length} / ${allItems.length} 个黑马项目`;

    // Update Header KPIs & Banner when Radar tab is active
    const updatedDisplay = (radarData.updatedAt || radarData.snapshotDate || "").replace("T", " ").replace("Z", " UTC");
    if (state.activeTab === "radar") {
      els.rangeBadge.textContent = `黑马雷达 · ${winMeta.short} · 更新于 ${radarData.snapshotDate || "-"}`;
      els.kpi1Label.textContent = "扫描窗口";
      els.kpi1Val.textContent = winMeta.label;
      const maxStars = sorted.length ? Math.max(...sorted.map(x => x.stars)) : 0;
      const maxVel = sorted.length ? Math.max(...sorted.map(x => x.starsPerDay)) : 0;
      els.kpi2Label.textContent = "窗口最高 Star";
      els.kpi2Val.textContent = maxStars > 0 ? `${fmtShort(maxStars)} ★` : "-";
      els.kpi3Label.textContent = "最高日均增速";
      els.kpi3Val.textContent = maxVel > 0 ? `+${fmtShort(maxVel)}/天` : "-";
    }

    const sortDesc = state.radarSort === "velocity" ? "按日均增速（★/天）排序" : "按总 Star 数排序";
    els.radarBannerText.textContent = `${winMeta.label}：筛选 ${win.since} 之后新建、Star ≥ ${win.minStars} 的活跃开源仓库 · ${sortDesc}`;
    els.radarUpdatedText.textContent = updatedDisplay ? `刷新于 ${updatedDisplay}` : "";

    if (!sorted.length) {
      els.radarGrid.innerHTML = "";
      els.radarEmpty.classList.remove("hidden");
      return;
    }
    els.radarEmpty.classList.add("hidden");

    const metricMax = state.radarSort === "velocity"
      ? Math.max(1, sorted[0].starsPerDay)
      : Math.max(1, sorted[0].stars);

    const html = sorted.map((it, idx) => {
      const rank = idx + 1;
      const rankCls = rank <= 3 ? ` top-${rank}` : "";
      const parts = it.fn.split("/");
      const owner = parts[0] || "";
      const name = parts.slice(1).join("/") || it.fn;
      const url = `https://github.com/${it.fn}`;
      const cfg = CATS[it.cat] || CATS.other;

      let changeBadge = "";
      if (it.isNew) {
        changeBadge = `<span class="radar-pill radar-pill-new">NEW</span>`;
      } else if (typeof it.rankDelta === "number" && it.rankDelta !== 0) {
        changeBadge = it.rankDelta > 0
          ? `<span class="radar-pill radar-pill-up tabular-nums">▲${it.rankDelta}</span>`
          : `<span class="radar-pill radar-pill-down tabular-nums">▼${Math.abs(it.rankDelta)}</span>`;
      }

      const langBadge = it.lang ? `<span class="radar-pill radar-pill-lang">${esc(it.lang)}</span>` : "";
      const catBadge = `<span class="radar-pill" style="background:${cfg.bg};color:${cfg.color}">${cfg.short}</span>`;

      const topicsHtml = (it.topics && it.topics.length)
        ? `<div class="radar-topics">${it.topics.map(t => `<button type="button" class="radar-topic" data-topic="${esc(t)}">#${esc(t)}</button>`).join("")}</div>`
        : "";

      const delta1dHtml = (typeof it.delta1d === "number" && it.delta1d > 0)
        ? `<span class="radar-delta1d tabular-nums" title="较前一日快照净增">24h +${fmtNum(it.delta1d)}</span>`
        : "";

      const ageText = it.ageDays <= 1 ? "新建于 1 天内" : `建于 ${it.ageDays} 天前`;
      const createdShort = it.createdAt ? it.createdAt.slice(5) : "";
      const licHtml = it.license ? ` · ${esc(it.license)}` : "";

      const barMetric = state.radarSort === "velocity" ? it.starsPerDay : it.stars;
      const barPct = Math.max(3, Math.min(100, (barMetric / metricMax) * 100));

      return `
        <article class="radar-card">
          <div class="radar-card-head">
            <div class="radar-card-title">
              <span class="radar-rank${rankCls}">#${rank}</span>
              <a class="radar-repo-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="在 GitHub 打开 ${esc(it.fn)}">
                <span class="radar-owner">${esc(owner)}/</span><span>${esc(name)}</span><span class="bar-ext" aria-hidden="true">↗</span>
              </a>
            </div>
            <div class="radar-card-badges">
              ${changeBadge}
              ${catBadge}
              ${langBadge}
            </div>
          </div>
          <p class="radar-desc" title="${esc(it.desc || "暂无项目简介")}">${esc(it.desc || "暂无项目简介")}</p>
          ${topicsHtml}
          <div class="radar-metrics">
            <div class="radar-metrics-left">
              <span class="radar-star-val tabular-nums">★ ${fmtNum(it.stars)}</span>
              <span class="radar-vel tabular-nums" title="总 Star ÷ 建库天数">⚡ +${fmtNum(it.starsPerDay)}/天</span>
              ${delta1dHtml}
            </div>
            <div class="radar-metrics-right">
              <span class="radar-meta-muted tabular-nums">⑂ ${fmtShort(it.forks)}</span>
              <span class="radar-meta-muted tabular-nums" title="创建日期 ${esc(it.createdAt || "")}">${ageText} (${esc(createdShort)})${licHtml}</span>
            </div>
          </div>
          <div class="radar-ai-bar">
            <span class="radar-ai-label">🤖 AI 快速读懂项目</span>
            <div class="radar-ai-links">
              <a class="radar-ai-link" href="${esc("https://deepwiki.com/" + it.fn)}" target="_blank" rel="noopener noreferrer" title="在 DeepWiki 查看 AI 生成的架构图、文档与源码问答">📖 DeepWiki ↗</a>
              <a class="radar-ai-link" href="${esc("https://zread.ai/" + it.fn)}" target="_blank" rel="noopener noreferrer" title="在 Zread 查看中文深度导读与社区总结">✨ Zread 中文 ↗</a>
            </div>
          </div>
          <div class="radar-bar-track"><div class="radar-bar-fill" style="width:${barPct.toFixed(1)}%;background:${cfg.color}"></div></div>
        </article>
      `;
    }).join("");

    els.radarGrid.innerHTML = html;
  }

  /* ==================== ANIMATION LOOP ==================== */

  function tick(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.1, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    if (state.activeTab === "history") {
      const b = getBoard();
      if (state.ready && b) {
        const frames = b.frames;
        const maxP = frames.length - 1;
        if (state.playing) {
          const i0 = Math.max(getMinPos(), Math.min(maxP - 1, Math.floor(state.pos)));
          const monthSpan = Math.max(1, frames[i0 + 1].monthNum - frames[i0].monthNum);
          const basePace = state.mode === "gain" ? 1.55 : 2.0;
          state.pos += (basePace * state.speed * dt) / monthSpan;
          if (state.pos >= maxP) {
            state.pos = maxP;
            state.playing = false;
            syncPlayBtn();
          }
          renderFrame(false);
        } else if (state.needsSettle) {
          renderFrame(false);
        }
      }
    }
    requestAnimationFrame(tick);
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    document.body.removeChild(ta);
    els.inspCopyLabel.textContent = "已复制 ✓";
    setTimeout(() => { els.inspCopyLabel.textContent = "复制链接"; }, 1600);
  }

  /* ==================== EVENTS ==================== */

  function bindEvents() {
    // Primary Tabs
    document.querySelectorAll(".primary-tab").forEach(btn => {
      btn.addEventListener("click", () => switchPrimaryTab(btn.dataset.tab));
    });

    // History Controls
    document.querySelectorAll(".mode-btn").forEach(btn => {
      btn.addEventListener("click", () => switchMode(btn.dataset.mode));
    });

    els.btnPlay.addEventListener("click", () => {
      const b = getBoard();
      if (!b) return;
      const maxP = b.frames.length - 1;
      if (!state.playing && state.pos >= maxP) {
        state.pos = getMinPos();
      }
      state.playing = !state.playing;
      state.lastTs = 0;
      syncPlayBtn();
    });

    els.btnReset.addEventListener("click", () => {
      state.pos = getMinPos();
      state.playing = true;
      state.lastTs = 0;
      syncPlayBtn();
      renderFrame(true);
    });

    els.btnPrev.addEventListener("click", () => {
      state.playing = false;
      state.pos = Math.max(getMinPos(), Math.floor(state.pos - 0.01));
      syncPlayBtn();
      renderFrame(true);
    });

    els.btnNext.addEventListener("click", () => {
      const b = getBoard();
      if (!b) return;
      state.playing = false;
      state.pos = Math.min(b.frames.length - 1, Math.floor(state.pos) + 1);
      syncPlayBtn();
      renderFrame(true);
    });

    els.scrubber.addEventListener("input", () => {
      state.playing = false;
      state.pos = Number(els.scrubber.value);
      syncPlayBtn();
      renderFrame(true);
    });

    document.querySelectorAll(".speed-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.speed = Number(btn.dataset.speed);
        syncOptionButtons();
      });
    });

    document.querySelectorAll(".topn-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.topN = Number(btn.dataset.topn);
        syncOptionButtons();
        renderFrame(true);
      });
    });

    els.btnCodeOnly.addEventListener("click", () => {
      state.codeOnly = !state.codeOnly;
      syncOptionButtons();
      renderFrame(true);
    });

    els.searchInput.addEventListener("input", () => {
      state.search = els.searchInput.value;
      els.btnClearSearch.classList.toggle("hidden", !state.search);
      renderFrame(false);
    });

    els.btnClearSearch.addEventListener("click", () => {
      state.search = "";
      els.searchInput.value = "";
      els.btnClearSearch.classList.add("hidden");
      renderFrame(false);
    });

    els.btnChartTotal.addEventListener("click", () => {
      state.inspChartMode = "total";
      renderInspector();
    });

    els.btnChartGain.addEventListener("click", () => {
      state.inspChartMode = "gain";
      renderInspector();
    });

    els.btnCloseInsp.addEventListener("click", closeInspectorModal);
    els.inspectorBackdrop.addEventListener("click", ev => {
      if (ev.target === els.inspectorBackdrop) closeInspectorModal();
    });

    els.inspCopyBtn.addEventListener("click", () => {
      const rid = state.pinnedId;
      if (rid === null) return;
      const url = repos[rid].url;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          els.inspCopyLabel.textContent = "已复制 ✓";
          setTimeout(() => { els.inspCopyLabel.textContent = "复制链接"; }, 1600);
        }).catch(() => fallbackCopy(url));
      } else {
        fallbackCopy(url);
      }
    });

    // Radar Controls
    document.querySelectorAll(".win-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (btn.dataset.win === state.radarWin) return;
        state.radarWin = btn.dataset.win;
        renderRadar();
        syncHash();
      });
    });

    document.querySelectorAll(".sort-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (btn.dataset.sort === state.radarSort) return;
        state.radarSort = btn.dataset.sort;
        renderRadar();
        syncHash();
      });
    });

    els.btnRadarCodeOnly.addEventListener("click", () => {
      state.radarCodeOnly = !state.radarCodeOnly;
      renderRadar();
    });

    els.radarSearchInput.addEventListener("input", () => {
      state.radarSearch = els.radarSearchInput.value;
      els.btnRadarClearSearch.classList.toggle("hidden", !state.radarSearch);
      renderRadar();
    });

    els.btnRadarClearSearch.addEventListener("click", () => {
      state.radarSearch = "";
      els.radarSearchInput.value = "";
      els.btnRadarClearSearch.classList.add("hidden");
      renderRadar();
    });

    els.btnRadarResetFilters.addEventListener("click", resetRadarFilters);
    els.btnRadarEmptyReset.addEventListener("click", resetRadarFilters);

    // Click any topic chip to filter Radar by that topic
    els.radarGrid.addEventListener("click", ev => {
      const btn = ev.target.closest(".radar-topic");
      if (!btn) return;
      const topic = btn.dataset.topic || "";
      state.radarSearch = topic;
      els.radarSearchInput.value = topic;
      els.btnRadarClearSearch.classList.toggle("hidden", !topic);
      renderRadar();
    });

    window.addEventListener("keydown", e => {
      if (e.code === "Escape" && state.pinnedId !== null) {
        e.preventDefault();
        closeInspectorModal();
        return;
      }
      if (state.activeTab !== "history") return;
      if (document.activeElement === els.searchInput || document.activeElement === els.radarSearchInput) return;
      if (e.code === "Space") {
        e.preventDefault();
        els.btnPlay.click();
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        els.btnPrev.click();
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        els.btnNext.click();
      }
    });

    window.addEventListener("resize", () => {
      if (state.activeTab === "history") renderFrame(true);
    });
  }

  /* ==================== BOOTSTRAP ==================== */

  async function bootstrap() {
    initTheme();
    buildBoardTabs();
    buildMilestones();
    buildLegend(els.legendBar, key => {
      state.activeCat = state.activeCat === key ? null : key;
      syncLegendStyles(els.legendBar, state.activeCat);
      renderFrame(true);
    });
    syncLegendStyles(els.legendBar, state.activeCat);

    buildLegend(els.radarLegendBar, key => {
      state.radarCat = state.radarCat === key ? null : key;
      renderRadar();
    });
    syncLegendStyles(els.radarLegendBar, state.radarCat);

    bindEvents();

    const params = parseHash();
    if (params.win && RADAR_WIN_META[params.win]) state.radarWin = params.win;
    if (params.sort === "velocity" || params.sort === "stars") state.radarSort = params.sort;

    try {
      const metaResp = await fetch("./data/meta.json");
      if (!metaResp.ok) throw new Error("无法加载 data/meta.json");
      const meta = await metaResp.json();

      months = meta.months.map(([ym, dt], mi) => {
        const [y, m] = ym.split("-").map(Number);
        return { mi, ym, dt, monthNum: y * 12 + (m - 1) };
      });
      repos = meta.repos.map((r, id) => ({
        id,
        fn: r[0],
        owner: r[0].split("/")[0],
        name: r[0].split("/")[1],
        lang: r[1] || "",
        cat: r[2],
        isCode: r[3] === 1,
        desc: r[4] || "",
        url: "https://github.com/" + r[0]
      }));

      const initBoard = (params.board && BOARD_META.some(b => b.key === params.board)) ? params.board : "all";
      if (params.mode === "gain" || params.mode === "total") state.mode = params.mode;

      await loadBoard(initBoard);
      state.boardKey = initBoard;
      const b = getBoard();
      if (params.ym) {
        const idx = b.frames.findIndex(f => f.ym >= params.ym);
        if (idx >= 0) {
          state.pos = Math.max(getMinPos(), idx);
          state.playing = false;
        }
      } else {
        state.pos = getMinPos();
      }

      state.ready = true;
      syncBoardChrome();
      syncOptionButtons();
      syncPlayBtn();
      renderFrame(true);
      requestAnimationFrame(tick);

      if (params.tab === "radar") {
        await switchPrimaryTab("radar");
      }
    } catch (err) {
      els.eventText.textContent = "加载数据失败（若在本地预览，请通过本地 HTTP 服务打开，如 python3 -m http.server）：" + err.message;
    }
  }

  bootstrap();
})();
