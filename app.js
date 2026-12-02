const API_BASE = "https://vango-member-hhjebqnncv.cn-hangzhou.fcapp.run";
/** 未登录/非会员仅此 1 只 */
const DEFAULT_CODE = "600600";
const DEFAULT_WATCHLIST = [DEFAULT_CODE];
const MAX_WATCH = 5;
const SESSION_KEY = "vango-session";
const PARAMS = { ma: [5, 10, 15], bollMid: 72, bollVar: 72, bollMult: 2, kdjN: 50 };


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

  if (window.matchMedia("(max-width: 960px)").matches) {
    switchMobileTab("chart");
  }
};

function isLoggedIn() {
  return !!(valUser && (valUser.token || valUser.phone));
}
function isMember() {
  if (!isLoggedIn()) return false;
  const level = String(valUser.level || "none").toLowerCase();
  if (!level || level === "none" || level === "guest" || level === "free") return false;
  return true;
}
function canAddWatch() {
  if (!isLoggedIn()) return { ok: false, msg: "请先登录后再添加自选" };
  if (!isMember()) return { ok: false, msg: "仅会员可添加自选（非会员仅可看默认 1 只）" };
  if (watchlist.length >= MAX_WATCH)
    return { ok: false, msg: "自选最多 " + MAX_WATCH + " 只，请先删除" };
  return { ok: true };
}

function switchMobileTab(tab) {
  const val = document.getElementById("panelVal");
  const ch = document.getElementById("panelChart");
  const w = document.getElementById("panelWatch");
  val.classList.remove("m-show");
  ch.classList.remove("m-show");
  w.classList.remove("m-show");
  if (tab === "val") val.classList.add("m-show");
  else if (tab === "watch") w.classList.add("m-show");
  else ch.classList.add("m-show");
  document.querySelectorAll("#mobileTabs button").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  if (tab === "chart") {
    setTimeout(() => {
      const m = document.getElementById("main-chart");
      const v = document.getElementById("volume-chart");
      const k = document.getElementById("kdj-chart");
      if (m && chart) chart.applyOptions({ width: m.clientWidth, height: m.clientHeight });
      if (v && volumeChart)
        volumeChart.applyOptions({ width: v.clientWidth, height: v.clientHeight });
      if (k && kdjChart)
        kdjChart.applyOptions({ width: k.clientWidth, height: k.clientHeight });
      try {
        alignAllTimeScales();
      } catch (e) {}
    }, 50);
  }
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
  // 未登录/非会员：强制只有默认 1 只，省云函数费用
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
    let chgText = "--";
    let chgClass = "flat";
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
    nEl.title = name;
    const pEl = document.createElement("span");
    pEl.className = "chg " + chgClass;
    pEl.textContent = chgText;
    const rm = document.createElement("span");
    rm.className = "remove";
    rm.textContent = "×";
    // 非会员不允许删到 0；会员可删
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
      if (chg == null && prev) {
        chg = (((+last.close - +prev.close) / +prev.close) * 100).toFixed(2);
      }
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
    document.getElementById("status").textContent = "至少保留 1 只自选";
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
    // 临时看图，不写入自选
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

function initCharts() {
  const gridOff = { vertLines: { visible: false }, horzLines: { visible: false } };
  const layout = { background: { color: "#0f0f0f" }, textColor: "#d1d4dc" };
  const interaction = {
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
  const timeScaleCommon = {
    borderColor: "#333",
    rightOffset: 12,
    barSpacing: 6,
    minBarSpacing: 2,
    fixLeftEdge: false,
    fixRightEdge: false,
  };

  chart = LightweightCharts.createChart(document.getElementById("main-chart"), {
    layout,
    grid: gridOff,
    ...interaction,
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
    rightPriceScale: { borderColor: "#333", visible: true },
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
    lastValueVisible: false,
    priceLineVisible: false,
  });
  bollLow = chart.addLineSeries({
    color: "#9e9e9e",
    lineWidth: 1,
    lineStyle: 2,
    lastValueVisible: false,
    priceLineVisible: false,
  });

  volumeChart = LightweightCharts.createChart(document.getElementById("volume-chart"), {
    layout,
    grid: gridOff,
    ...interaction,
    rightPriceScale: { borderColor: "#333", visible: true },
    timeScale: { ...timeScaleCommon, visible: false },
  });
  volumeSeries = volumeChart.addHistogramSeries({
    priceFormat: { type: "volume" },
    priceLineVisible: false,
  });

  kdjChart = LightweightCharts.createChart(document.getElementById("kdj-chart"), {
    layout,
    grid: gridOff,
    ...interaction,
    rightPriceScale: { borderColor: "#333", visible: true },
    timeScale: { ...timeScaleCommon, visible: false },
  });
  kSeries = kdjChart.addLineSeries({ color: "#f5c542", lineWidth: 1, priceLineVisible: false });
  dSeries = kdjChart.addLineSeries({ color: "#2196f3", lineWidth: 1, priceLineVisible: false });
  jSeries = kdjChart.addLineSeries({ color: "#ef5350", lineWidth: 1, priceLineVisible: false });

  function syncFrom(source) {
    if (syncing) return;
    const range = source.timeScale().getVisibleRange();
    if (!range || range.from == null || range.to == null) return;
    syncing = true;
    try {
      if (source !== chart) chart.timeScale().setVisibleRange(range);
      if (source !== volumeChart) volumeChart.timeScale().setVisibleRange(range);
      if (source !== kdjChart) kdjChart.timeScale().setVisibleRange(range);
    } catch (e) {
    } finally {
      requestAnimationFrame(() => {
        syncing = false;
      });
    }
  }
  chart.timeScale().subscribeVisibleTimeRangeChange(() => syncFrom(chart));
  volumeChart.timeScale().subscribeVisibleTimeRangeChange(() => syncFrom(volumeChart));
  kdjChart.timeScale().subscribeVisibleTimeRangeChange(() => syncFrom(kdjChart));

  const resize = () => {
    const m = document.getElementById("main-chart");
    const v = document.getElementById("volume-chart");
    const k = document.getElementById("kdj-chart");
    if (m && chart) chart.applyOptions({ width: m.clientWidth, height: m.clientHeight });
    if (v && volumeChart)
      volumeChart.applyOptions({ width: v.clientWidth, height: v.clientHeight });
    if (k && kdjChart)
      kdjChart.applyOptions({ width: k.clientWidth, height: k.clientHeight });
  };
  window.addEventListener("resize", resize);
  setTimeout(resize, 50);
  setTimeout(resize, 300);
}

function alignAllTimeScales() {
  try {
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
    if (!data.ok || !data.klines || data.klines.length < 30) {
      throw new Error(data.message || "K线不足");
    }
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

    const changePct =
      chg || (((last.close - prev.close) / prev.close) * 100).toFixed(2);
    status.textContent =
      (data.name || code) + "  现价:" + last.close + "  涨跌:" + changePct + "%";
    const signals = generateSignals(klines, ind);
    signalsDiv.textContent = signals.length
      ? "【信号】" + signals.join(" | ")
      : "暂无明显信号";
    requestAnimationFrame(() => {
      alignAllTimeScales();
      requestAnimationFrame(alignAllTimeScales);
    });
    const m = document.getElementById("main-chart");
    if (m && chart) chart.applyOptions({ width: m.clientWidth, height: m.clientHeight });
  } catch (err) {
    console.error(err);
    status.textContent = "加载失败：" + err.message;
    signalsDiv.textContent = "请检查网络或云函数";
  }
}

function generateSignals(klines, ind) {
  const signals = [];
  const len = klines.length;
  if (len < 30) return signals;
  const last = klines[len - 1];
  const prev = klines[len - 2];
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
    let ok = true;
    let sumV = 0;
    for (let j = 0; j < varPeriod; j++) {
      const v = var1Arr[i - j];
      if (v == null) {
        ok = false;
        break;
      }
      sumV += v;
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
  if (!valUser) {
    if (el) el.textContent = "未登录（仅可看默认 1 只）";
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
    el.textContent =
      "已登录 " + phone + " | " + level + "(" + mem + ") | 剩余:" + left;
  if (st) st.textContent = mem + ":" + level;
  if (btnOut) btnOut.style.display = "";
  if (btnOutVal) btnOutVal.style.display = "";
}

function logout() {
  valUser = null;
  localStorage.removeItem(SESSION_KEY);
  // 退出后强制回到默认 1 只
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
