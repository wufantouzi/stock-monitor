// ================= 配置 =================
// K线与估值均经服务端；K线约定后端使用 AKShare，前端不直连东方财富
const API_BASE = "https://vango-member-hhjebqnncv.cn-hangzhou.fcapp.run";
const DEFAULT_WATCHLIST = ["600519", "000001", "300750", "601318", "AAPL"];
const SESSION_KEY = "vango-session";

const PARAMS = {
  ma: [6, 12, 24],
  bollPeriod: 72,
  bollStd: 2,
  kdjN: 50,
};

let chart, volumeChart, kdjChart;
let candleSeries, maSeries = {};
let bollMid, bollUp, bollLow;
let volumeSeries;
let kSeries, dSeries, jSeries;

let currentCode = "600519";
let watchlist = [];

let valMarket = "cn";
let valUser = null;

// ================= 初始化 =================
window.onload = () => {
  loadWatchlist();
  initCharts();
  renderWatchlist();
  loadData(currentCode);
  restoreValSession();
  renderValAccount();
  // 左侧估值输入同步当前代码
  const vq = document.getElementById("val-query");
  if (vq) vq.value = currentCode;
};

function detectMarket(code) {
  const c = String(code).trim().toUpperCase();
  if (/^\d{6}$/.test(c)) return "cn";
  return "us";
}

function normalizeCode(raw) {
  let code = String(raw || "").trim().toUpperCase();
  if (/^\d{1,6}$/.test(code)) code = code.padStart(6, "0");
  return code;
}

// ================= 自选股 =================
function loadWatchlist() {
  const saved = localStorage.getItem("stock_watchlist");
  watchlist = saved ? JSON.parse(saved) : [...DEFAULT_WATCHLIST];
}
function saveWatchlist() {
  localStorage.setItem("stock_watchlist", JSON.stringify(watchlist));
}
function renderWatchlist() {
  const container = document.getElementById("watchlist");
  container.innerHTML = "";
  watchlist.forEach((code) => {
    const div = document.createElement("div");
    div.className = "watch-item" + (code === currentCode ? " active" : "");
    div.innerHTML = `
      <span onclick="switchStock('${code}')">${code}</span>
      <span class="remove" onclick="removeStock('${code}', event)">✕</span>
    `;
    container.appendChild(div);
  });
}
function addStock() {
  const input = document.getElementById("codeInput");
  const code = normalizeCode(input.value);
  if (!code) return;
  if (!watchlist.includes(code)) {
    watchlist.unshift(code);
    saveWatchlist();
    renderWatchlist();
  }
  input.value = "";
  switchStock(code);
}
function removeStock(code, e) {
  e.stopPropagation();
  watchlist = watchlist.filter((c) => c !== code);
  saveWatchlist();
  renderWatchlist();
  if (currentCode === code && watchlist.length) switchStock(watchlist[0]);
}
function switchStock(code) {
  currentCode = code;
  renderWatchlist();
  const market = detectMarket(code);
  switchValMarket(market, false);
  const vq = document.getElementById("val-query");
  if (vq) vq.value = code;
  loadData(code);
  doValLookup();
}

// 顶栏「查询」：同步估值 + K线
function onQueryClick() {
  const code = normalizeCode(document.getElementById("codeInput").value || document.getElementById("val-query").value);
  if (!code) {
    document.getElementById("status").textContent = "请输入股票代码";
    return;
  }
  if (!watchlist.includes(code)) {
    watchlist.unshift(code);
    saveWatchlist();
  }
  switchStock(code);
  document.getElementById("codeInput").value = code;
}

// ================= 图表 =================
function initCharts() {
  chart = LightweightCharts.createChart(document.getElementById("main-chart"), {
    layout: { background: { color: "#0f0f0f" }, textColor: "#d1d4dc" },
    grid: { vertLines: { color: "#1e1e1e" }, horzLines: { color: "#1e1e1e" } },
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
    rightPriceScale: { borderColor: "#333" },
    timeScale: { borderColor: "#333", timeVisible: true },
  });

  candleSeries = chart.addCandlestickSeries({
    upColor: "#ef5350",
    downColor: "#26a69a",
    borderUpColor: "#ef5350",
    borderDownColor: "#26a69a",
    wickUpColor: "#ef5350",
    wickDownColor: "#26a69a",
  });

  const maColors = ["#f5c542", "#2196f3", "#ab47bc", "#26a69a", "#ff9800"];
  PARAMS.ma.forEach((p, i) => {
    maSeries[p] = chart.addLineSeries({
      color: maColors[i % maColors.length],
      lineWidth: 1,
      title: `MA${p}`,
    });
  });

  bollMid = chart.addLineSeries({ color: "#f5c542", lineWidth: 2, title: "BOLL中轨" });
  bollUp = chart.addLineSeries({ color: "#9e9e9e", lineWidth: 1, lineStyle: 2, title: "BOLL上轨" });
  bollLow = chart.addLineSeries({ color: "#9e9e9e", lineWidth: 1, lineStyle: 2, title: "BOLL下轨" });

  volumeChart = LightweightCharts.createChart(document.getElementById("volume-chart"), {
    layout: { background: { color: "#0f0f0f" }, textColor: "#d1d4dc" },
    grid: { vertLines: { color: "#1e1e1e" }, horzLines: { color: "#1e1e1e" } },
    rightPriceScale: { borderColor: "#333" },
    timeScale: { visible: false },
  });
  volumeSeries = volumeChart.addHistogramSeries({ priceFormat: { type: "volume" } });

  kdjChart = LightweightCharts.createChart(document.getElementById("kdj-chart"), {
    layout: { background: { color: "#0f0f0f" }, textColor: "#d1d4dc" },
    grid: { vertLines: { color: "#1e1e1e" }, horzLines: { color: "#1e1e1e" } },
    rightPriceScale: { borderColor: "#333" },
    timeScale: { visible: false },
  });
  kSeries = kdjChart.addLineSeries({ color: "#f5c542", lineWidth: 1, title: "K" });
  dSeries = kdjChart.addLineSeries({ color: "#2196f3", lineWidth: 1, title: "D" });
  jSeries = kdjChart.addLineSeries({ color: "#ef5350", lineWidth: 1, title: "J" });

  chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
    if (range) {
      volumeChart.timeScale().setVisibleLogicalRange(range);
      kdjChart.timeScale().setVisibleLogicalRange(range);
    }
  });

  window.addEventListener("resize", () => {
    // Lightweight Charts 会随容器变化，触发一次 fit 更稳
    try {
      chart.timeScale().fitContent();
    } catch (e) {}
  });
}

// ================= K线：仅经服务端（后端用 AKShare） =================
async function loadData(code) {
  code = normalizeCode(code || currentCode);
  currentCode = code;
  const market = detectMarket(code);
  const status = document.getElementById("status");
  const signalsDiv = document.getElementById("signals");
  status.textContent = `正在加载 ${code}（AKShare 服务端）...`;
  signalsDiv.textContent = "加载中...";

  try {
    const url =
      `${API_BASE}/kline?code=${encodeURIComponent(code)}` +
      `&market=${market}&period=day&limit=180&t=${Date.now()}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`请求失败 ${res.status}`);
    const data = await res.json();

    if (!data.ok || !data.klines || data.klines.length < 30) {
      throw new Error(data.message || "K线数据不足，请确认服务端已用 AKShare 提供 /kline");
    }

    const klines = data.klines.map((k) => ({
      time: k.date || k.time,
      open: +k.open,
      high: +k.high,
      low: +k.low,
      close: +k.close,
      volume: +k.volume || 0,
      amplitude: k.amplitude || "",
      changePercent: k.changePercent || "",
      turnover: k.turnover || "",
    }));

    const indicators = calculateIndicators(klines);
    const last = klines[klines.length - 1];
    const prev = klines[klines.length - 2];

    candleSeries.setData(
      klines.map((k) => ({
        time: k.time,
        open: k.open,
        high: k.high,
        low: k.low,
        close: k.close,
      }))
    );

    PARAMS.ma.forEach((p) => {
      if (maSeries[p]) maSeries[p].setData(indicators.ma[p]);
    });
    bollMid.setData(indicators.boll.mid);
    bollUp.setData(indicators.boll.up);
    bollLow.setData(indicators.boll.low);

    volumeSeries.setData(
      klines.map((k) => ({
        time: k.time,
        value: k.volume,
        color: k.close >= k.open ? "rgba(239, 83, 80, 0.6)" : "rgba(38, 166, 154, 0.6)",
      }))
    );

    kSeries.setData(indicators.kdj.k);
    dSeries.setData(indicators.kdj.d);
    jSeries.setData(indicators.kdj.j);

    const changePct =
      last.changePercent ||
      (((last.close - prev.close) / prev.close) * 100).toFixed(2);
    const amp =
      last.amplitude ||
      ((((last.high - last.low) / prev.close) * 100).toFixed(2) + "%");
    const turnover = last.turnover || "--";

    status.textContent = `${data.name || code}  现价:${last.close}  涨跌:${changePct}%  振幅:${amp}  换手:${turnover}  · AKShare`;

    const signals = generateSignals(klines, indicators);
    signalsDiv.textContent = signals.length
      ? `【信号】${signals.join("  |  ")}`
      : "暂无明显信号";

    chart.timeScale().fitContent();
  } catch (err) {
    console.error(err);
    status.textContent = `加载失败：${err.message}`;
    signalsDiv.textContent = "请确认服务端 /kline 已接入 AKShare，且允许跨域";
  }
}

// ================= 信号 / 指标 =================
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

  if (last.close >= lastUp) signals.push("触及/突破BOLL上轨");
  if (last.close <= lastLow) signals.push("触及/跌破BOLL下轨");
  if (prev.close < lastMid && last.close > lastMid) signals.push("突破BOLL中轨");
  if (prev.close > lastMid && last.close < lastMid) signals.push("跌破BOLL中轨");

  if (prevK < prevD && lastK > lastD) signals.push("KDJ金叉");
  if (prevK > prevD && lastK < lastD) signals.push("KDJ死叉");
  if (lastJ > 100) signals.push("KDJ超买(J>100)");
  if (lastJ < 0) signals.push("KDJ超卖(J<0)");

  const ma5 = ind.ma[6]?.[ind.ma[6].length - 1]?.value;
  const ma10 = ind.ma[12]?.[ind.ma[12].length - 1]?.value;
  const ma20 = ind.ma[24]?.[ind.ma[24].length - 1]?.value;
  const prevMa5 = ind.ma[6]?.[ind.ma[6].length - 2]?.value;
  const prevMa10 = ind.ma[12]?.[ind.ma[12].length - 2]?.value;

  if (ma5 && ma10 && ma20) {
    if (ma5 > ma10 && ma10 > ma20) signals.push("均线多头排列");
    if (ma5 < ma10 && ma10 < ma20) signals.push("均线空头排列");
  }
  if (prevMa5 < prevMa10 && ma5 > ma10) signals.push("MA6上穿MA12");
  if (prevMa5 > prevMa10 && ma5 < ma10) signals.push("MA6下穿MA12");

  return signals;
}

function calculateIndicators(klines) {
  const ma = {};
  PARAMS.ma.forEach((p) => (ma[p] = calcMA(klines, p)));
  return {
    ma,
    boll: calcBOLL(klines, PARAMS.bollPeriod, PARAMS.bollStd),
    kdj: calcKDJ(klines, PARAMS.kdjN),
  };
}

function calcMA(klines, period) {
  const result = [];
  for (let i = 0; i < klines.length; i++) {
    if (i < period - 1) continue;
    let sum = 0;
    for (let j = 0; j < period; j++) sum += klines[i - j].close;
    result.push({ time: klines[i].time, value: +(sum / period).toFixed(2) });
  }
  return result;
}

function calcBOLL(klines, period = 20, stdDev = 2) {
  const mid = [],
    up = [],
    low = [];
  for (let i = 0; i < klines.length; i++) {
    if (i < period - 1) continue;
    const slice = klines.slice(i - period + 1, i + 1).map((k) => k.close);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    mid.push({ time: klines[i].time, value: +mean.toFixed(2) });
    up.push({ time: klines[i].time, value: +(mean + stdDev * std).toFixed(2) });
    low.push({ time: klines[i].time, value: +(mean - stdDev * std).toFixed(2) });
  }
  return { mid, up, low };
}

function calcKDJ(klines, n = 9) {
  const kArr = [],
    dArr = [],
    jArr = [];
  let k = 50,
    d = 50;
  for (let
数据源： K线可以不走云函数（可以直接用 AKShare），
