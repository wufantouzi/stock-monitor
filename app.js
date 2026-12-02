<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>WuFan 估价数值查询</title>
  <script src="https://unpkg.com/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
      background: #0f0f0f; color: #e0e0e0;
      height: 100vh; height: 100dvh;
      display: flex; flex-direction: column; overflow: hidden;
      -webkit-tap-highlight-color: transparent;
    }
    .header {
      background: #1a1a1a;
      border-bottom: 1px solid #333;
      flex-shrink: 0;
      padding: 10px 14px;
      padding-top: max(10px, env(safe-area-inset-top));
    }
    /* 标题单独一行 */
    .header-title {
      width: 100%;
      font-size: 22px;
      font-weight: 800;
      color: #f0d48a;
      letter-spacing: 0.5px;
      margin-bottom: 10px;
      line-height: 1.3;
    }
    .header-bar {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    input, button {
      padding: 8px 12px; border-radius: 6px; border: 1px solid #444;
      background: #222; color: #fff; font-size: 14px; min-height: 36px;
    }
    button { cursor: pointer; background: #2962ff; border: none; white-space: nowrap; }
    button:hover { background: #1e4bd8; }
    button.gold {
      background: linear-gradient(180deg, #f0d48a, #c9a14a);
      color: #1a1406; font-weight: 600;
    }
    button.ghost { background: #444; color: #eee; }
    #btnLogout, #btnLogoutVal { display: none; }
    #status { font-size: 12px; color: #aaa; flex: 1; min-width: 100px; line-height: 1.3; }
    #member-status { font-size: 12px; color: #aaa; white-space: nowrap; }
    #signals {
      padding: 6px 12px; color: #ff9800; font-size: 12px; background: #1a1a1a;
      border-bottom: 1px solid #333; min-height: 28px; flex-shrink: 0;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .main { display: flex; flex: 1; min-height: 0; overflow: hidden; }
    .panel-val, .panel-watch {
      width: 320px; min-width: 260px; background: #161616;
      display: flex; flex-direction: column; overflow: hidden;
    }
    .panel-val { border-right: 1px solid #333; }
    .panel-watch { border-left: 1px solid #333; }
    .panel-title {
      padding: 10px 12px; font-size: 14px; font-weight: 700;
      color: #f0d48a; border-bottom: 1px solid #333; flex-shrink: 0;
    }
    .panel-val-body { flex: 1; overflow-y: auto; padding: 12px; -webkit-overflow-scrolling: touch; }
    .market-switch { display: flex; gap: 8px; margin-bottom: 12px; }
    .market-btn {
      flex: 1; padding: 8px 10px; border-radius: 20px; border: 1px solid #444;
      background: #222; color: #ccc; font-size: 13px; cursor: pointer; text-align: center;
    }
    .market-btn.active {
      background: linear-gradient(180deg, #f0d48a, #c9a14a);
      color: #1a1406; border-color: transparent; font-weight: 600;
    }
    .search-row { display: flex; gap: 8px; margin-bottom: 8px; }
    .search-row input { flex: 1; min-width: 0; }
    #val-status { font-size: 12px; color: #aaa; min-height: 18px; margin-bottom: 8px; }
    #val-result, #val-paywall {
      display: none; background: #222; border-radius: 10px; padding: 12px; margin-top: 8px;
    }
    .val-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
    .val-cell { background: #2a2a2a; padding: 8px 10px; border-radius: 8px; }
    .val-cell .k { font-size: 11px; color: #888; }
    .val-cell .v { font-size: 14px; font-weight: 600; margin-top: 2px; word-break: break-all; }
    .account-bar {
      margin-top: 14px; padding-top: 12px; border-top: 1px solid #333;
      display: flex; flex-direction: column; gap: 8px;
    }
    #val-account, .val-tip { font-size: 12px; color: #888; line-height: 1.4; }
    .panel-chart {
      flex: 1; min-width: 0; min-height: 0;
      display: flex; flex-direction: column; background: #0f0f0f;
    }
    #main-chart { flex: 3 1 0; min-height: 160px; width: 100%; }
    #volume-chart { flex: 1 1 0; min-height: 70px; width: 100%; border-top: 1px solid #333; }
    #kdj-chart { flex: 1 1 0; min-height: 70px; width: 100%; border-top: 1px solid #333; }
    .watch-head {
      display: grid; grid-template-columns: 72px 1fr 64px 28px; gap: 4px;
      padding: 8px 10px; font-size: 12px; color: #888;
      border-bottom: 1px solid #333; flex-shrink: 0;
    }
    .watchlist { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; }
    .watch-item {
      display: grid; grid-template-columns: 72px 1fr 64px 28px; gap: 4px;
      align-items: center; padding: 12px 10px; cursor: pointer;
      border-bottom: 1px solid #222; font-size: 13px; min-height: 44px;
    }
    .watch-item:hover { background: #252525; }
    .watch-item.active { background: #1e3a5f; }
    .watch-item .code { color: #e0e0e0; }
    .watch-item .name { color: #aaa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .watch-item .chg { text-align: right; font-size: 12px; }
    .watch-item .chg.up { color: #ef5350; }
    .watch-item .chg.down { color: #26a69a; }
    .watch-item .chg.flat { color: #888; }
    .watch-item .remove { color: #f44336; opacity: 0.55; text-align: center; font-size: 16px; }
    .mobile-tabs {
      display: none; flex-shrink: 0; border-top: 1px solid #333;
      background: #1a1a1a; padding-bottom: env(safe-area-inset-bottom);
    }
    .mobile-tabs button {
      flex: 1; border-radius: 0; background: transparent; color: #888;
      padding: 12px 8px; font-size: 13px; min-height: 48px;
    }
    .mobile-tabs button.active { color: #f0d48a; background: #222; }
    #login-modal {
      display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.75);
      z-index: 200; place-items: center; padding: 16px;
    }
    .login-card {
      background: #1a1a1a; padding: 24px; border-radius: 14px;
      width: min(380px, 100%); border: 1px solid #333;
    }
    .login-card h3 { margin-bottom: 12px; }
    .login-card input { width: 100%; margin: 8px 0; font-size: 16px; }
    .login-row { display: flex; gap: 8px; }
    .login-row input { flex: 1; }
    #login-msg { font-size: 12px; color: #aaa; min-height: 18px; }
    @media (max-width: 960px) {
      .header-title { font-size: 18px; }
      .main { flex-direction: column; }
      .panel-val, .panel-watch, .panel-chart {
        width: 100%; min-width: 0; border: none; display: none; flex: 1; min-height: 0;
      }
      .panel-chart.m-show, .panel-val.m-show, .panel-watch.m-show { display: flex; }
      .mobile-tabs { display: flex; }
    }
  </style>
    
</head>
<body>
  <div class="header">
    <div class="header-title">WuFan 估价数值查询</div>
    <div class="header-bar">
      <input id="codeInput" placeholder="A股6位/美股代码" style="width:120px;" />
      <button type="button" id="btnAdd">添加</button>
      <button type="button" id="btnQuery">查询</button>
      <button type="button" id="btnRefresh">刷新</button>
      <button type="button" id="btnLoginTop">登录</button>
      <button type="button" class="ghost" id="btnLogout">退出登录</button>
      <span id="member-status">未登录</span>
      <span id="status">准备就绪</span>
    </div>
  </div>
  <div id="signals">暂无信号</div>
  <div class="main">
    <div class="panel-val" id="panelVal">
      <div class="panel-title">估价数值查询</div>
      <div class="panel-val-body">
        <div class="market-switch">
          <button type="button" class="market-btn active" data-market="cn" id="btnMktCn">A股</button>
          <button type="button" class="market-btn" data-market="us" id="btnMktUs">美股</button>
        </div>
        <div class="search-row">
          <input id="val-query" type="text" placeholder="代码或名称" />
          <button type="button" class="gold" id="btnValLookup">查询估值</button>
        </div>
        <p id="val-status"></p>
        <div id="val-result"></div>
        <div id="val-paywall"></div>
        <div class="account-bar">
          <button type="button" id="btnLoginVal">登录 / 查看会员</button>
          <button type="button" class="ghost" id="btnLogoutVal">退出登录</button>
          <span id="val-account">未登录</span>
          <p class="val-tip">非会员仅默认1只；会员最多5只自选。微信 TrustFan2</p>
        </div>
      </div>
    </div>
    <div class="panel-chart m-show" id="panelChart">
      <div id="main-chart"></div>
      <div id="volume-chart"></div>
      <div id="kdj-chart"></div>
    </div>
    <div class="panel-watch" id="panelWatch">
      <div class="panel-title">自选股</div>
      <div class="watch-head">
        <span>代码</span><span>名称</span>
        <span style="text-align:right;">涨幅</span><span></span>
      </div>
      <div class="watchlist" id="watchlist"></div>
    </div>
  </div>
  <div class="mobile-tabs" id="mobileTabs">
    <button type="button" data-tab="val">估值</button>
    <button type="button" class="active" data-tab="chart">行情</button>
    <button type="button" data-tab="watch">自选</button>
  </div>
  <div id="login-modal">
    <div class="login-card">
      <h3>手机号登录</h3>
      <input id="login-phone" type="tel" maxlength="11" placeholder="11位手机号" />
      <div class="login-row">
        <input id="login-code" type="text" maxlength="6" placeholder="验证码" />
        <button type="button" id="btnSms">发送</button>
      </div>
      <p id="login-msg"></p>
      <button type="button" class="gold" style="width:100%;margin-top:8px;" id="btnDoLogin">登录</button>
      <button type="button" class="ghost" style="width:100%;margin-top:8px;" id="btnHideLogin">取消</button>
    </div>
  </div>
  <script src="app.js"></script>
</body>
</html>
app.js
javascript
const API_BASE = "https://vango-member-hhjebqnncv.cn-hangzhou.fcapp.run";
const DEFAULT_CODE = "600600";
const DEFAULT_WATCHLIST = [DEFAULT_CODE];
const MAX_WATCH = 5;
const SESSION_KEY = "vango-session";
const PARAMS = { ma: [5, 10, 30], bollMid: 72, bollVar: 73, bollMult: 2, kdjN: 50 };
/** 三图统一右侧留白（柱数），避免标签压线且上下对齐 */
const RIGHT_OFFSET = 30;

let chart, volumeChart, kdjChart;
let candleSeries, maSeries = {};
let bollMid, bollUp, bollLow, volumeSeries, kSeries, dSeries, jSeries;
let currentCode = DEFAULT_CODE;
let watchlist = [];
let watchMeta = {};
let valMarket = "cn";
let valUser = null;
let syncing = false;

window.onload = () => {
  document.getElementById("btnAdd").onclick = addStock;
  document.getElementById("btnQuery").onclick = onQueryClick;
  document.getElementById("btnRefresh").onclick = () => loadData(currentCode);
  document.getElementById("btnLoginTop").onclick = showLogin;
  document.getElementById("btnLoginVal").onclick = showLogin;
  document.getElementById("btnLogout").onclick = logout;
  document.getElementById("btnLogoutVal").onclick = logout;
  document.getElementById("btnValLookup").onclick = doValLookup;
  document.getElementById("btnMktCn").onclick = () => switchValMarket("cn");
  document.getElementById("btnMktUs").onclick = () => switchValMarket("us");
  document.getElementById("btnSms").onclick = sendValSms;
  document.getElementById("btnDoLogin").onclick = doValLogin;
  document.getElementById("btnHideLogin").onclick = hideLogin;

  document.getElementById("codeInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") onQueryClick();
  });
  document.getElementById("val-query").addEventListener("keydown", (e) => {
    if (e.key === "Enter") doValLookup();
  });
  document.querySelectorAll("#mobileTabs button").forEach((btn) => {
    btn.onclick = () => switchMobileTab(btn.dataset.tab);
  });

  restoreValSession();
  loadWatchlist();
  initCharts();
  renderWatchlist();
  renderValAccount();
  document.getElementById("val-query").value = currentCode;
  loadData(currentCode);
  refreshWatchMeta();
  if (window.matchMedia("(max-width: 960px)").matches) switchMobileTab("chart");
};

function isLoggedIn() {
  return !!(valUser && (valUser.token || valUser.phone));
}
function isMember() {
  if (!isLoggedIn()) return false;
  const level = String(valUser.level || "none").toLowerCase();
  return !!(level && level !== "none" && level !== "guest" && level !== "free");
}
function canAddWatch() {
  if (!isLoggedIn()) return { ok: false, msg: "请先登录后再添加自选" };
  if (!isMember()) return { ok: false, msg: "仅会员可添加自选（非会员仅默认1只）" };
  if (watchlist.length >= MAX_WATCH)
    return { ok: false, msg: "自选最多" + MAX_WATCH + "只，请先删除" };
  return { ok: true };
}

function switchMobileTab(tab) {
  ["panelVal", "panelChart", "panelWatch"].forEach((id) => {
    document.getElementById(id).classList.remove("m-show");
  });
  if (tab === "val") document.getElementById("panelVal").classList.add("m-show");
  else if (tab === "watch") document.getElementById("panelWatch").classList.add("m-show");
  else document.getElementById("panelChart").classList.add("m-show");
  document.querySelectorAll("#mobileTabs button").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  if (tab === "chart") setTimeout(resizeCharts, 50);
}

function detectMarket(code) {
  return /^\d{6}$/.test(String(code).trim()) ? "cn" : "us";
}
function normalizeCode(raw) {
  let code = String(raw || "").trim().toUpperCase();
  if (/^\d{1,6}$/.test(code)) code = code.padStart(6, "0");
  return code;
}

function loadWatchlist() {
  try {
    const saved = localStorage.getItem("stock_watchlist");
    watchlist = saved ? JSON.parse(saved) : [...DEFAULT_WATCHLIST];
  } catch (e) {
    watchlist = [...DEFAULT_WATCHLIST];
  }
  if (!isMember()) {
    watchlist = [DEFAULT_CODE];
    currentCode = DEFAULT_CODE;
    saveWatchlist();
    return;
  }
  if (watchlist.length > MAX_WATCH) {
    watchlist = watchlist.slice(0, MAX_WATCH);
    saveWatchlist();
  }
  if (!watchlist.length) {
    watchlist = [DEFAULT_CODE];
    saveWatchlist();
  }
  if (!watchlist.includes(currentCode)) currentCode = watchlist[0];
}
function saveWatchlist() {
  localStorage.setItem("stock_watchlist", JSON.stringify(watchlist));
}

function renderWatchlist() {
  const container = document.getElementById("watchlist");
  if (!container) return;
  container.innerHTML = "";
  watchlist.forEach((code) => {
    const meta = watchMeta[code] || {};
    const name = meta.name || "--";
    let chgText = "--",
      chgClass = "flat";
    if (meta.changePercent != null && meta.changePercent !== "") {
      const n = parseFloat(meta.changePercent);
      if (!isNaN(n)) {
        chgText = (n > 0 ? "+" : "") + n.toFixed(2) + "%";
        chgClass = n > 0 ? "up" : n < 0 ? "down" : "flat";
      } else chgText = String(meta.changePercent);
    }
    const div = document.createElement("div");
    div.className = "watch-item" + (code === currentCode ? " active" : "");
    const cEl = document.createElement("span");
    cEl.className = "code";
    cEl.textContent = code;
    const nEl = document.createElement("span");
    nEl.className = "name";
    nEl.textContent = name;
    const pEl = document.createElement("span");
    pEl.className = "chg " + chgClass;
    pEl.textContent = chgText;
    const rm = document.createElement("span");
    rm.className = "remove";
    rm.textContent = "×";
    rm.style.visibility = isMember() ? "visible" : "hidden";
    rm.onclick = (e) => {
      e.stopPropagation();
      removeStock(code);
    };
    div.appendChild(cEl);
    div.appendChild(nEl);
    div.appendChild(pEl);
    div.appendChild(rm);
    div.onclick = (e) => {
      if (e.target === rm) return;
      switchStock(code);
      if (window.matchMedia("(max-width: 960px)").matches) switchMobileTab("chart");
    };
    container.appendChild(div);
  });
}

async function refreshWatchMeta() {
  const tasks = watchlist.map(async (code) => {
    try {
      const market = detectMarket(code);
      const url =
        API_BASE +
        "/kline?code=" +
        encodeURIComponent(code) +
        "&market=" +
        market +
        "&period=day&limit=5&t=" +
        Date.now();
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok || !data.klines || !data.klines.length) return;
      const last = data.klines[data.klines.length - 1];
      const prev = data.klines[data.klines.length - 2];
      let chg = last.changePercent;
      if (chg == null && prev)
        chg = (((+last.close - +prev.close) / +prev.close) * 100).toFixed(2);
      watchMeta[code] = {
        name: data.name || code,
        changePercent: chg != null ? String(chg) : "",
      };
    } catch (e) {}
  });
  await Promise.all(tasks);
  renderWatchlist();
}

function addStock() {
  const gate = canAddWatch();
  if (!gate.ok) {
    document.getElementById("status").textContent = gate.msg;
    if (!isLoggedIn()) showLogin();
    return;
  }
  const code = normalizeCode(document.getElementById("codeInput").value);
  if (!code) {
    document.getElementById("status").textContent = "请输入代码";
    return;
  }
  if (watchlist.includes(code)) {
    document.getElementById("codeInput").value = "";
    switchStock(code);
    return;
  }
  watchlist.unshift(code);
  saveWatchlist();
  document.getElementById("codeInput").value = "";
  switchStock(code);
  refreshWatchMeta();
}

function removeStock(code) {
  if (!isMember()) {
    document.getElementById("status").textContent = "非会员不可修改自选";
    return;
  }
  if (watchlist.length <= 1) {
    document.getElementById("status").textContent = "至少保留1只";
    return;
  }
  watchlist = watchlist.filter((c) => c !== code);
  saveWatchlist();
  renderWatchlist();
  if (currentCode === code && watchlist.length) switchStock(watchlist[0]);
}

function switchStock(code) {
  currentCode = code;
  renderWatchlist();
  switchValMarket(detectMarket(code), false);
  const vq = document.getElementById("val-query");
  if (vq) vq.value = code;
  loadData(code);
  doValLookup();
}

function onQueryClick() {
  const code = normalizeCode(
    document.getElementById("codeInput").value ||
      document.getElementById("val-query").value ||
      currentCode
  );
  if (!code) {
    document.getElementById("status").textContent = "请输入股票代码";
    return;
  }
  if (watchlist.includes(code)) {
    document.getElementById("codeInput").value = code;
    switchStock(code);
    if (window.matchMedia("(max-width: 960px)").matches) switchMobileTab("chart");
    return;
  }
  const gate = canAddWatch();
  if (!gate.ok) {
    document.getElementById("status").textContent = gate.msg;
    document.getElementById("codeInput").value = code;
    currentCode = code;
    loadData(code);
    doValLookup();
    if (!isLoggedIn()) showLogin();
    if (window.matchMedia("(max-width: 960px)").matches) switchMobileTab("chart");
    return;
  }
  watchlist.unshift(code);
  saveWatchlist();
  document.getElementById("codeInput").value = code;
  switchStock(code);
  refreshWatchMeta();
  if (window.matchMedia("(max-width: 960px)").matches) switchMobileTab("chart");
}

function resizeCharts() {
  const m = document.getElementById("main-chart");
  const v = document.getElementById("volume-chart");
  const k = document.getElementById("kdj-chart");
  if (m && chart) chart.applyOptions({ width: m.clientWidth, height: m.clientHeight });
  if (v && volumeChart)
    volumeChart.applyOptions({ width: v.clientWidth, height: v.clientHeight });
  if (k && kdjChart)
    kdjChart.applyOptions({ width: k.clientWidth, height: k.clientHeight });
}

function initCharts() {
  const gridOff = { vertLines: { visible: false }, horzLines: { visible: false } };
  const layout = { background: { color: "#0f0f0f" }, textColor: "#d1d4dc" };

  // 主图可拖可缩放
  const mainInteraction = {
    handleScroll: {
      mouseWheel: true,
      pressedMouseMove: true,
      horzTouchDrag: true,
      vertTouchDrag: false,
    },
    handleScale: {
      axisPressedMouseMove: { time: true, price: true },
      mouseWheel: true,
      pinch: true,
    },
  };
  // 量能/KDJ：禁止单独拖动，只跟随主图（保证对齐）
  const followOnly = {
    handleScroll: false,
    handleScale: false,
  };

  const timeScaleCommon = {
    borderColor: "#333",
    rightOffset: RIGHT_OFFSET,
    barSpacing: 7,
    minBarSpacing: 2,
    fixLeftEdge: false,
    fixRightEdge: false,
  };
  const priceScaleCommon = {
    borderColor: "#333",
    visible: true,
    scaleMargins: { top: 0.08, bottom: 0.08 },
  };

  chart = LightweightCharts.createChart(document.getElementById("main-chart"), {
    layout,
    grid: gridOff,
    ...mainInteraction,
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
    rightPriceScale: priceScaleCommon,
    timeScale: { ...timeScaleCommon, timeVisible: true },
  });

  candleSeries = chart.addCandlestickSeries({
    upColor: "#ef5350",
    downColor: "#26a69a",
    borderUpColor: "#ef5350",
    borderDownColor: "#26a69a",
    wickUpColor: "#ef5350",
    wickDownColor: "#26a69a",
    priceLineVisible: false,
    lastValueVisible: true,
  });

  const maColors = ["#f5c542", "#2196f3", "#ab47bc"];
  PARAMS.ma.forEach((p, i) => {
    maSeries[p] = chart.addLineSeries({
      color: maColors[i % 3],
      lineWidth: 1,
      title: "MA" + p,
      lastValueVisible: true,
      priceLineVisible: false,
    });
  });

  bollMid = chart.addLineSeries({
    color: "#f5c542",
    lineWidth: 2,
    title: "BOLL中",
    lastValueVisible: true,
    priceLineVisible: false,
  });
  bollUp = chart.addLineSeries({
    color: "#9e9e9e",
    lineWidth: 1,
    lineStyle: 2,
    title: "BOLL上",
    lastValueVisible: true,
    priceLineVisible: false,
  });
  bollLow = chart.addLineSeries({
    color: "#9e9e9e",
    lineWidth: 1,
    lineStyle: 2,
    title: "BOLL下",
    lastValueVisible: true,
    priceLineVisible: false,
  });

  volumeChart = LightweightCharts.createChart(document.getElementById("volume-chart"), {
    layout,
    grid: gridOff,
    ...followOnly,
    rightPriceScale: { ...priceScaleCommon, scaleMargins: { top: 0.1, bottom: 0 } },
    timeScale: { ...timeScaleCommon, visible: false },
  });
  volumeSeries = volumeChart.addHistogramSeries({
    priceFormat: { type: "volume" },
    priceLineVisible: false,
    lastValueVisible: true,
  });

  kdjChart = LightweightCharts.createChart(document.getElementById("kdj-chart"), {
    layout,
    grid: gridOff,
    ...followOnly,
    rightPriceScale: priceScaleCommon,
    timeScale: { ...timeScaleCommon, visible: false },
  });
  kSeries = kdjChart.addLineSeries({
    color: "#f5c542",
    lineWidth: 1,
    title: "K",
    priceLineVisible: false,
    lastValueVisible: true,
  });
  dSeries = kdjChart.addLineSeries({
    color: "#2196f3",
    lineWidth: 1,
    title: "D",
    priceLineVisible: false,
    lastValueVisible: true,
  });
  jSeries = kdjChart.addLineSeries({
    color: "#ef5350",
    lineWidth: 1,
    title: "J",
    priceLineVisible: false,
    lastValueVisible: true,
  });

  // 主图时间变化 → 量/KDJ 立刻对齐到同一窗口
  function followMain() {
    if (syncing) return;
    const range = chart.timeScale().getVisibleRange();
    if (!range || range.from == null || range.to == null) return;
    syncing = true;
    try {
      volumeChart.timeScale().applyOptions({ rightOffset: RIGHT_OFFSET });
      kdjChart.timeScale().applyOptions({ rightOffset: RIGHT_OFFSET });
      volumeChart.timeScale().setVisibleRange(range);
      kdjChart.timeScale().setVisibleRange(range);
    } catch (e) {
    } finally {
      requestAnimationFrame(() => {
        syncing = false;
      });
    }
  }

  chart.timeScale().subscribeVisibleTimeRangeChange(followMain);
  // 逻辑范围变化时也跟一次（拖动过程更跟手）
  chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
    followMain();
  });

  window.addEventListener("resize", resizeCharts);
  setTimeout(resizeCharts, 50);
  setTimeout(resizeCharts, 300);
}

function alignAllTimeScales() {
  try {
    chart.timeScale().applyOptions({ rightOffset: RIGHT_OFFSET });
    volumeChart.timeScale().applyOptions({ rightOffset: RIGHT_OFFSET });
    kdjChart.timeScale().applyOptions({ rightOffset: RIGHT_OFFSET });
    chart.timeScale().fitContent();
    const tr = chart.timeScale().getVisibleRange();
    if (!tr) return;
    syncing = true;
    volumeChart.timeScale().setVisibleRange(tr);
    kdjChart.timeScale().setVisibleRange(tr);
    requestAnimationFrame(() => {
      syncing = false;
    });
  } catch (e) {
    syncing = false;
  }
}

async function loadData(code) {
  code = normalizeCode(code || currentCode);
  if (!code) {
    document.getElementById("status").textContent = "无代码可加载";
    return;
  }
  currentCode = code;
  const market = detectMarket(code);
  const status = document.getElementById("status");
  const signalsDiv = document.getElementById("signals");
  status.textContent = "正在加载 " + code + " ...";
  signalsDiv.textContent = "加载中...";
  try {
    const url =
      API_BASE +
      "/kline?code=" +
      encodeURIComponent(code) +
      "&market=" +
      market +
      "&period=day&limit=180&t=" +
      Date.now();
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!data.ok || !data.klines || data.klines.length < 30)
      throw new Error(data.message || "K线不足");

    const klines = data.klines.map((k) => ({
      time: k.date || k.time,
      open: +k.open,
      high: +k.high,
      low: +k.low,
      close: +k.close,
      volume: +k.volume || 0,
      changePercent: k.changePercent != null ? String(k.changePercent) : "",
    }));
    const ind = calculateIndicators(klines);
    const last = klines[klines.length - 1];
    const prev = klines[klines.length - 2];
    let chg = last.changePercent;
    if (!chg && prev) chg = (((last.close - prev.close) / prev.close) * 100).toFixed(2);
    watchMeta[code] = { name: data.name || code, changePercent: chg };
    renderWatchlist();

    candleSeries.setData(
      klines.map((k) => ({
        time: k.time,
        open: k.open,
        high: k.high,
        low: k.low,
        close: k.close,
      }))
    );
    PARAMS.ma.forEach((p) => maSeries[p] && maSeries[p].setData(ind.ma[p]));
    bollMid.setData(ind.boll.mid);
    bollUp.setData(ind.boll.up);
    bollLow.setData(ind.boll.low);
    volumeSeries.setData(
      klines.map((k) => ({
        time: k.time,
        value: k.volume,
        color: k.close >= k.open ? "rgba(239,83,80,0.6)" : "rgba(38,166,154,0.6)",
      }))
    );
    kSeries.setData(ind.kdj.k);
    dSeries.setData(ind.kdj.d);
    jSeries.setData(ind.kdj.j);

    status.textContent =
      (data.name || code) +
      "  现价:" +
      last.close +
      "  涨跌:" +
      (chg || (((last.close - prev.close) / prev.close) * 100).toFixed(2)) +
      "%";
    const signals = generateSignals(klines, ind);
    signalsDiv.textContent = signals.length
      ? "【信号】" + signals.join(" | ")
      : "暂无明显信号";

    requestAnimationFrame(() => {
      alignAllTimeScales();
      requestAnimationFrame(alignAllTimeScales);
    });
    resizeCharts();
  } catch (err) {
    console.error(err);
    status.textContent = "加载失败：" + err.message;
    signalsDiv.textContent = "请检查网络或云函数";
  }
}

function generateSignals(klines, ind) {
  const signals = [];
  if (klines.length < 30) return signals;
  const last = klines[klines.length - 1];
  const prev = klines[klines.length - 2];
  const lastK = ind.kdj.k[ind.kdj.k.length - 1]?.value;
  const prevK = ind.kdj.k[ind.kdj.k.length - 2]?.value;
  const lastD = ind.kdj.d[ind.kdj.d.length - 1]?.value;
  const prevD = ind.kdj.d[ind.kdj.d.length - 2]?.value;
  const lastJ = ind.kdj.j[ind.kdj.j.length - 1]?.value;
  const lastMid = ind.boll.mid[ind.boll.mid.length - 1]?.value;
  const lastUp = ind.boll.up[ind.boll.up.length - 1]?.value;
  const lastLow = ind.boll.low[ind.boll.low.length - 1]?.value;
  if (last.close >= lastUp) signals.push("触及BOLL上轨");
  if (last.close <= lastLow) signals.push("触及BOLL下轨");
  if (prev.close < lastMid && last.close > lastMid) signals.push("突破BOLL中轨");
  if (prevK < prevD && lastK > lastD) signals.push("KDJ金叉");
  if (prevK > prevD && lastK < lastD) signals.push("KDJ死叉");
  if (lastJ > 100) signals.push("KDJ超买");
  if (lastJ < 0) signals.push("KDJ超卖");
  return signals;
}

function calculateIndicators(klines) {
  const ma = {};
  PARAMS.ma.forEach((p) => (ma[p] = calcMA(klines, p)));
  return {
    ma,
    boll: calcBOLLTongDaXin(klines, PARAMS.bollMid, PARAMS.bollVar, PARAMS.bollMult),
    kdj: calcKDJ(klines, PARAMS.kdjN),
  };
}

function calcMA(klines, period) {
  const result = [];
  for (let i = period - 1; i < klines.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) sum += klines[i - j].close;
    result.push({ time: klines[i].time, value: +(sum / period).toFixed(2) });
  }
  return result;
}

function calcBOLLTongDaXin(klines, midPeriod = 72, varPeriod = 73, mult = 2) {
  const n = klines.length;
  const closes = klines.map((k) => k.close);
  const midArr = new Array(n).fill(null);
  const var1Arr = new Array(n).fill(null);
  const mid = [],
    up = [],
    low = [];
  for (let i = 0; i < n; i++) {
    if (i >= midPeriod - 1) {
      let sum = 0;
      for (let j = 0; j < midPeriod; j++) sum += closes[i - j];
      midArr[i] = sum / midPeriod;
      var1Arr[i] = Math.pow(closes[i] - midArr[i], 2);
    }
  }
  for (let i = 0; i < n; i++) {
    if (i < midPeriod - 1 + varPeriod - 1) continue;
    let ok = true,
      sumV = 0;
    for (let j = 0; j < varPeriod; j++) {
      if (var1Arr[i - j] == null) {
        ok = false;
        break;
      }
      sumV += var1Arr[i - j];
    }
    if (!ok || midArr[i] == null) continue;
    const var3 = Math.sqrt(sumV / varPeriod);
    const m = midArr[i];
    mid.push({ time: klines[i].time, value: +m.toFixed(2) });
    up.push({ time: klines[i].time, value: +(m + mult * var3).toFixed(2) });
    low.push({ time: klines[i].time, value: +(m - mult * var3).toFixed(2) });
  }
  return { mid, up, low };
}

function calcKDJ(klines, n) {
  const kArr = [],
    dArr = [],
    jArr = [];
  let k = 50,
    d = 50;
  for (let i = 0; i < klines.length; i++) {
    if (i < n - 1) continue;
    const slice = klines.slice(i - n + 1, i + 1);
    const high = Math.max(...slice.map((x) => x.high));
    const low = Math.min(...slice.map((x) => x.low));
    const rsv = high === low ? 50 : ((klines[i].close - low) / (high - low)) * 100;
    k = (2 / 3) * k + (1 / 3) * rsv;
    d = (2 / 3) * d + (1 / 3) * k;
    const j = 3 * k - 2 * d;
    kArr.push({ time: klines[i].time, value: +k.toFixed(2) });
    dArr.push({ time: klines[i].time, value: +d.toFixed(2) });
    jArr.push({ time: klines[i].time, value: +j.toFixed(2) });
  }
  return { k: kArr, d: dArr, j: jArr };
}

function switchValMarket(m, clear = true) {
  valMarket = m;
  document.querySelectorAll(".market-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.market === m);
  });
  const input = document.getElementById("val-query");
  if (!input) return;
  input.placeholder = m === "us" ? "美股如 AAPL" : "A股如 600600";
  if (clear) {
    input.value = "";
    document.getElementById("val-result").style.display = "none";
    document.getElementById("val-paywall").style.display = "none";
    document.getElementById("val-status").textContent = "";
  }
}

function restoreValSession() {
  try {
    valUser = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch (e) {
    valUser = null;
  }
}

function renderValAccount() {
  const el = document.getElementById("val-account");
  const st = document.getElementById("member-status");
  const btnOut = document.getElementById("btnLogout");
  const btnOutVal = document.getElementById("btnLogoutVal");
  if (!isLoggedIn()) {
    if (el) el.textContent = "未登录（仅默认1只）";
    if (st) st.textContent = "未登录";
    if (btnOut) btnOut.style.display = "none";
    if (btnOutVal) btnOutVal.style.display = "none";
    return;
  }
  const level = valUser.level || "none";
  const left = valUser.freeQueriesLeft ?? valUser.trialQueriesLeft ?? "-";
  const phone = valUser.phone
    ? valUser.phone.slice(0, 3) + "****" + valUser.phone.slice(7)
    : "";
  const mem = isMember() ? "会员" : "非会员";
  if (el)
    el.textContent = "已登录 " + phone + " | " + level + "(" + mem + ") | 剩余:" + left;
  if (st) st.textContent = mem + ":" + level;
  if (btnOut) btnOut.style.display = "inline-block";
  if (btnOutVal) btnOutVal.style.display = "inline-block";
}

function logout() {
  valUser = null;
  localStorage.removeItem(SESSION_KEY);
  watchlist = [DEFAULT_CODE];
  currentCode = DEFAULT_CODE;
  saveWatchlist();
  renderValAccount();
  renderWatchlist();
  document.getElementById("val-result").style.display = "none";
  document.getElementById("val-paywall").style.display = "none";
  document.getElementById("val-status").textContent = "已退出登录";
  hideLogin();
  loadData(DEFAULT_CODE);
  refreshWatchMeta();
}

function showLogin() {
  document.getElementById("login-modal").style.display = "grid";
}
function hideLogin() {
  document.getElementById("login-modal").style.display = "none";
}

async function sendValSms() {
  const phone = document.getElementById("login-phone").value.trim();
  const msg = document.getElementById("login-msg");
  if (!/^1\d{10}$/.test(phone)) {
    msg.textContent = "手机号不正确";
    return;
  }
  msg.textContent = "发送中…";
  try {
    const res = await fetch(API_BASE + "/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    const data = await res.json();
    msg.textContent = data.message || (data.ok ? "已发送" : "失败");
  } catch (e) {
    msg.textContent = "网络错误";
  }
}

async function doValLogin() {
  const phone = document.getElementById("login-phone").value.trim();
  const code = document.getElementById("login-code").value.trim();
  const msg = document.getElementById("login-msg");
  if (!phone || !code) {
    msg.textContent = "请填手机号和验证码";
    return;
  }
  msg.textContent = "登录中…";
  try {
    const res = await fetch(API_BASE + "/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, code }),
    });
    const data = await res.json();
    if (data.ok && data.user) {
      valUser = data.user;
      localStorage.setItem(SESSION_KEY, JSON.stringify(valUser));
      renderValAccount();
      loadWatchlist();
      renderWatchlist();
      hideLogin();
      msg.textContent = "";
      refreshWatchMeta();
    } else msg.textContent = data.message || "登录失败";
  } catch (e) {
    msg.textContent = "网络错误";
  }
}

async function doValLookup() {
  const q = document.getElementById("val-query").value.trim();
  const status = document.getElementById("val-status");
  const resultBox = document.getElementById("val-result");
  const paywall = document.getElementById("val-paywall");
  resultBox.style.display = "none";
  paywall.style.display = "none";
  if (!q) {
    status.textContent = "请输入代码或名称";
    return;
  }
  status.textContent = "正在查询…";
  const headers = {};
  if (valUser && valUser.token) headers.Authorization = "Bearer " + valUser.token;
  try {
    const res = await fetch(
      API_BASE +
        "/lookup?code=" +
        encodeURIComponent(q) +
        "&market=" +
        valMarket +
        "&t=" +
        Date.now(),
      { headers, cache: "no-store" }
    );
    const data = await res.json();
    if (!data.found) {
      status.textContent = data.message || "未找到";
      return;
    }
    const item = data.item;
    const code = item["代码"] || item.code || q;
    if (data.trialQueriesLeft != null && valUser) {
      valUser.trialQueriesLeft = data.trialQueriesLeft;
      localStorage.setItem(SESSION_KEY, JSON.stringify(valUser));
      renderValAccount();
    }
    const rRes = await fetch(
      API_BASE +
        "/reveal?code=" +
        encodeURIComponent(code) +
        "&market=" +
        valMarket +
        "&order=MEMBER&phone=" +
        (valUser ? valUser.phone : "") +
        "&token=" +
        (valUser ? valUser.token : "") +
        "&t=" +
        Date.now(),
      { headers, cache: "no-store" }
    );
    const rData = await rRes.json();
    if (rData.ok && rData.item) {
      status.textContent = "";
      renderValResult(rData.item);
      return;
    }
    status.textContent = "";
    paywall.style.display = "block";
    paywall.innerHTML =
      "<div style='text-align:center'><p>" +
      (item["名称"] || item.name || "") +
      " (" +
      code +
      ")</p><p style='color:#ff9800'>需会员或次数已用完</p>" +
      "<button type='button' class='gold' onclick=\"window.open('https://fandy6158.github.io/stock-web-vango/','_blank')\">去开通</button></div>";
  } catch (err) {
    status.textContent = "查询失败：" + err.message;
  }
}

function renderValResult(row) {
  const box = document.getElementById("val-result");
  box.style.display = "block";
  const skip = { 代码: 1, 名称: 1, 行业: 1, code: 1, name: 1, industry: 1 };
  let html =
    "<div><span style='color:#f5c542'>" +
    (row["代码"] || row.code || "") +
    "</span><h3 style='margin:4px 0'>" +
    (row["名称"] || row.name || "") +
    "</h3><div style='color:#888;font-size:12px'>" +
    (row["行业"] || row.industry || "") +
    "</div></div><div class='val-grid'>";
  Object.keys(row).forEach((key) => {
    if (skip[key]) return;
    const val = String(row[key] == null ? "" : row[key]).trim();
    if (!val) return;
    html +=
      "<div class='val-cell'><div class='k'>" +
      key +
      "</div><div class='v'>" +
      val +
      "</div></div>";
  });
  html += "</div>";
  box.innerHTML = html;
}
