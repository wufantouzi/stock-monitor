// ================= 配置 =================
const API_BASE = "https://vango-member-hhjebqnncv.cn-hangzhou.fcapp.run"; // 估值/会员仍用原接口
const DEFAULT_WATCHLIST = ['600519', '000001', '300750', '601318', 'AAPL'];
const SESSION_KEY = "vango-session";

// 指标参数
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

let currentCode = '600519';
let watchlist = [];

// 估值相关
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
};

// ================= 工具：判断市场 =================
function detectMarket(code) {
  const c = String(code).trim().toUpperCase();
  if (/^\d{6}$/.test(c)) return "cn";
  return "us";
}

// A股 secid（东方财富，与 AKShare 常用源一致）
function toEastMoneySecid(code) {
  const c = String(code).padStart(6, "0");
  if (c.startsWith("6") || c.startsWith("9")) return "1." + c; // 沪市
  return "0." + c; // 深市 / 创业板 / 北交所等
}

// ================= 自选股 =================
function loadWatchlist() {
  const saved = localStorage.getItem('stock_watchlist');
  watchlist = saved ? JSON.parse(saved) : [...DEFAULT_WATCHLIST];
}
function saveWatchlist() {
  localStorage.setItem('stock_watchlist', JSON.stringify(watchlist));
}
function renderWatchlist() {
  const container = document.getElementById('watchlist');
  container.innerHTML = '';
  watchlist.forEach(code => {
    const div = document.createElement('div');
    div.className = 'watch-item' + (code === currentCode ? ' active' : '');
    div.innerHTML = `
      <span onclick="switchStock('${code}')">${code}</span>
      <span class="remove" onclick="removeStock('${code}', event)">✕</span>
    `;
    container.appendChild(div);
  });
}
function addStock() {
  const input = document.getElementById('codeInput');
  let code = input.value.trim().toUpperCase();
  if (!code) return;
  if (/^\d{1,6}$/.test(code)) code = code.padStart(6, '0');
  if (!watchlist.includes(code)) {
    watchlist.unshift(code);
    saveWatchlist();
    renderWatchlist();
  }
  input.value = '';
  switchStock(code);
}
function removeStock(code, e) {
  e.stopPropagation();
  watchlist = watchlist.filter(c => c !== code);
  saveWatchlist();
  renderWatchlist();
  if (currentCode === code && watchlist.length) switchStock(watchlist[0]);
}
function switchStock(code) {
  currentCode = code;
  renderWatchlist();
  loadData(code);
}

// ================= 图表初始化 =================
function initCharts() {
  chart = LightweightCharts.createChart(document.getElementById('main-chart'), {
    layout: { background: { color: '#0f0f0f' }, textColor: '#d1d4dc' },
    grid: { vertLines: { color: '#1e1e1e' }, horzLines: { color: '#1e1e1e' } },
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
    rightPriceScale: { borderColor: '#333' },
    timeScale: { borderColor: '#333', timeVisible: true },
  });

  candleSeries = chart.addCandlestickSeries({
    upColor: '#ef5350', downColor: '#26a69a',
    borderUpColor: '#ef5350', borderDownColor: '#26a69a',
    wickUpColor: '#ef5350', wickDownColor: '#26a69a',
  });

  const maColors = ['#f5c542', '#2196f3', '#ab47bc', '#26a69a', '#ff9800'];
  PARAMS.ma.forEach((p, i) => {
    maSeries[p] = chart.addLineSeries({
      color: maColors[i % maColors.length],
      lineWidth: 1,
      title: `MA${p}`
    });
  });

  bollMid = chart.addLineSeries({ color: '#f5c542', lineWidth: 2, title: 'BOLL中轨' });
  bollUp  = chart.addLineSeries({ color: '#9e9e9e', lineWidth: 1, lineStyle: 2, title: 'BOLL上轨' });
  bollLow = chart.addLineSeries({ color: '#9e9e9e', lineWidth: 1, lineStyle: 2, title: 'BOLL下轨' });

  volumeChart = LightweightCharts.createChart(document.getElementById('volume-chart'), {
    layout: { background: { color: '#0f0f0f' }, textColor: '#d1d4dc' },
    grid: { vertLines: { color: '#1e1e1e' }, horzLines: { color: '#1e1e1e' } },
    rightPriceScale: { borderColor: '#333' },
    timeScale: { visible: false },
  });
  volumeSeries = volumeChart.addHistogramSeries({ priceFormat: { type: 'volume' } });

  kdjChart = LightweightCharts.createChart(document.getElementById('kdj-chart'), {
    layout: { background: { color: '#0f0f0f' }, textColor: '#d1d4dc' },
    grid: { vertLines: { color: '#1e1e1e' }, horzLines: { color: '#1e1e1e' } },
    rightPriceScale: { borderColor: '#333' },
    timeScale: { visible: false },
  });
  kSeries = kdjChart.addLineSeries({ color: '#f5c542', lineWidth: 1, title: 'K' });
  dSeries = kdjChart.addLineSeries({ color: '#2196f3', lineWidth: 1, title: 'D' });
  jSeries = kdjChart.addLineSeries({ color: '#ef5350', lineWidth: 1, title: 'J' });

  chart.timeScale().subscribeVisibleLogicalRangeChange(range => {
    if (range) {
      volumeChart.timeScale().setVisibleLogicalRange(range);
      kdjChart.timeScale().setVisibleLogicalRange(range);
    }
  });
}

// ================= K线数据：东方财富（AKShare 常用源） =================
async function fetchKlineFromEastMoney(code) {
  const market = detectMarket(code);
  let url, name = code;

  if (market === "cn") {
    const secid = toEastMoneySecid(code);
    // 日K、前复权、最近约180根，字段与 AKShare stock_zh_a_hist 同源
    url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secid}` +
          `&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61` +
          `&klt=101&fqt=1&end=20500101&lmt=180&_=${Date.now()}`;
  } else {
    // 美股：东财美股日K（与 AKShare 部分美股接口同源思路）
    // 先查 secid
    const searchUrl = `https://searchapi.eastmoney.com/api/suggest/get?input=${encodeURIComponent(code)}&type=14&token=D43BF458C3D2546EA1B991173DA13823&count=5`;
    const sRes = await fetch(searchUrl);
    const sData = await sRes.json();
    const list = sData?.QuotationCodeTable?.Data || [];
    const hit = list.find(x => (x.Code || "").toUpperCase() === code.toUpperCase()) || list[0];
    if (!hit) throw new Error("未找到该美股代码");
    const secid = hit.QuoteID || hit.Code;
    name = hit.Name || code;
    url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secid}` +
          `&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61` +
          `&klt=101&fqt=1&end=20500101&lmt=180&_=${Date.now()}`;
  }

  const res = await fetch(url);
  if (!res.ok) throw new Error(`行情请求失败 ${res.status}`);
  const data = await res.json();

  if (!data?.data?.klines || data.data.klines.length < 30) {
    throw new Error(data?.message || "K线数据不足（可能代码错误或接口限流）");
  }

  // 东财返回: "日期,开,收,高,低,成交量,成交额,振幅,涨跌幅,涨跌额,换手率"
  const klines = data.data.klines.map(line => {
    const p = line.split(",");
    return {
      time: p[0],
      open: +p[1],
      close: +p[2],
      high: +p[3],
      low: +p[4],
      volume: +p[5] || 0,
      amplitude: p[7] ? p[7] + "%" : "",
      changePercent: p[8] || "",
      turnover: p[10] ? p[10] + "%" : ""
    };
  });

  return {
    name: data.data.name || name,
    code: data.data.code || code,
    klines
  };
}

// ================= 加载K线数据 =================
async function loadData(code) {
  code = code || currentCode;
  currentCode = code;
  const status = document.getElementById('status');
  const signalsDiv = document.getElementById('signals');
  status.textContent = `正在加载 ${code}（东财/AKShare源）...`;
  signalsDiv.textContent = '加载中...';

  try {
    const data = await fetchKlineFromEastMoney(code);
    const klines = data.klines;

    if (klines.length < 30) throw new Error("K线数据不足");

    const indicators = calculateIndicators(klines);
    const last = klines[klines.length - 1];
    const prev = klines[klines.length - 2];

    candleSeries.setData(klines.map(k => ({
      time: k.time, open: k.open, high: k.high, low: k.low, close: k.close
    })));

    PARAMS.ma.forEach(p => {
      if (maSeries[p]) maSeries[p].setData(indicators.ma[p]);
    });

    bollMid.setData(indicators.boll.mid);
    bollUp.setData(indicators.boll.up);
    bollLow.setData(indicators.boll.low);

    volumeSeries.setData(klines.map(k => ({
      time: k.time,
      value: k.volume,
      color: k.close >= k.open ? 'rgba(239, 83, 80, 0.6)' : 'rgba(38, 166, 154, 0.6)'
    })));

    kSeries.setData(indicators.kdj.k);
    dSeries.setData(indicators.kdj.d);
    jSeries.setData(indicators.kdj.j);

    const changePct = last.changePercent || ((last.close - prev.close) / prev.close * 100).toFixed(2);
    const amp = last.amplitude || (((last.high - last.low) / prev.close * 100).toFixed(2) + '%');
    const turnover = last.turnover || '--';

    status.textContent = `${data.name || code}  现价:${last.close}  涨跌:${changePct}%  振幅:${amp}  换手:${turnover}`;

    const signals = generateSignals(klines, indicators);
    signalsDiv.textContent = signals.length ? `【信号】${signals.join('  |  ')}` : '暂无明显信号';

    chart.timeScale().fitContent();

  } catch (err) {
    console.error(err);
    status.textContent = `加载失败：${err.message}`;
    signalsDiv.textContent = '请检查代码或网络（东财接口可能跨域/限流）';
  }
}

// ================= 信号生成 =================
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
  const lastUp  = ind.boll.up[ind.boll.up.length - 1]?.value;
  const lastLow = ind.boll.low[ind.boll.low.length - 1]?.value;

  if (last.close >= lastUp) signals.push('触及/突破BOLL上轨');
  if (last.close <= lastLow) signals.push('触及/跌破BOLL下轨');
  if (prev.close < lastMid && last.close > lastMid) signals.push('突破BOLL中轨');
  if (prev.close > lastMid && last.close < lastMid) signals.push('跌破BOLL中轨');

  if (prevK < prevD && lastK > lastD) signals.push('KDJ金叉');
  if (prevK > prevD && lastK < lastD) signals.push('KDJ死叉');
  if (lastJ > 100) signals.push('KDJ超买(J>100)');
  if (lastJ < 0) signals.push('KDJ超卖(J<0)');

  const ma5 = ind.ma[6]?.[ind.ma[6].length - 1]?.value;
  const ma10 = ind.ma[12]?.[ind.ma[12].length - 1]?.value;
  const ma20 = ind.ma[24]?.[ind.ma[24].length - 1]?.value;
  const prevMa5 = ind.ma[6]?.[ind.ma[6].length - 2]?.value;
  const prevMa10 = ind.ma[12]?.[ind.ma[12].length - 2]?.value;

  if (ma5 && ma10 && ma20) {
    if (ma5 > ma10 && ma10 > ma20) signals.push('均线多头排列');
    if (ma5 < ma10 && ma10 < ma20) signals.push('均线空头排列');
  }
  if (prevMa5 < prevMa10 && ma5 > ma10) signals.push('MA6上穿MA12');
  if (prevMa5 > prevMa10 && ma5 < ma10) signals.push('MA6下穿MA12');

  return signals;
}

// ================= 指标计算 =================
function calculateIndicators(klines) {
  const ma = {};
  PARAMS.ma.forEach(p => ma[p] = calcMA(klines, p));
  return {
    ma,
    boll: calcBOLL(klines, PARAMS.bollPeriod, PARAMS.bollStd),
    kdj: calcKDJ(klines, PARAMS.kdjN)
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
  const mid = [], up = [], low = [];
  for (let i = 0; i < klines.length; i++) {
    if (i < period - 1) continue;
    const slice = klines.slice(i - period + 1, i + 1).map(k => k.close);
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
  const kArr = [], dArr = [], jArr = [];
  let k = 50, d = 50;
  for (let i = 0; i < klines.length; i++) {
    if (i < n - 1) continue;
    const slice = klines.slice(i - n + 1, i + 1);
    const high = Math.max(...slice.map(k => k.high));
    const low = Math.min(...slice.map(k => k.low));
    const rsv = high === low ? 50 : ((klines[i].close - low) / (high - low)) * 100;
    k = (2/3)*k + (1/3)*rsv;
    d = (2/3)*d + (1/3)*k;
    const j = 3*k - 2*d;
    kArr.push({ time: klines[i].time, value: +k.toFixed(2) });
    dArr.push({ time: klines[i].time, value: +d.toFixed(2) });
    jArr.push({ time: klines[i].time, value: +j.toFixed(2) });
  }
  return { k: kArr, d: dArr, j: jArr };
}

// ================= 估值 + 会员功能（WuFan估价数据查询） =================
function toggleValuation() {
  const p = document.getElementById("valuation-panel");
  p.style.display = p.style.display === "none" || !p.style.display ? "block" : "none";
  if (p.style.display === "block") {
    restoreValSession();
    renderValAccount();
  }
}

function switchValMarket(m) {
  valMarket = m;
  document.querySelectorAll(".market-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.market === m);
  });
  const input = document.getElementById("val-query");
  if (input) {
    input.placeholder = m === "us"
      ? "输入美股代码或名称，如 AAPL / TSLA"
      : "输入A股股票代码或名称，如 600519";
    input.value = "";
  }
  document.getElementById("val-result").style.display = "none";
  document.getElementById("val-paywall").style.display = "none";
  document.getElementById("val-status").textContent = "";
}

function restoreValSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    valUser = raw ? JSON.parse(raw) : null;
  } catch (e) {
    valUser = null;
  }
}

function renderValAccount() {
  const el = document.getElementById("val-account");
  const status = document.getElementById("member-status");
  if (!valUser) {
    if (el) el.textContent = "未登录";
    if (status) status.textContent = "未登录";
    return;
  }
  const level = valUser.level || "none";
  const left = valUser.freeQueriesLeft ?? valUser.trialQueriesLeft ?? "-";
  const phone = valUser.phone ? valUser.phone.slice(0,3) + "****" + valUser.phone.slice(7) : "";
  if (el) el.textContent = `已登录 ${phone}  |  等级: ${level}  |  剩余次数: ${left}`;
  if (status) status.textContent = `会员: ${level}`;
}

function showLogin() {
  const m = document.getElementById("login-modal");
  m.style.display = "grid";
}
function hideLogin() {
  document.getElementById("login-modal").style.display = "none";
}

async function sendValSms() {
  const phone = document.getElementById("login-phone").value.trim();
  const msg = document.getElementById("login-msg");
  if (!/^1\d{10}$/.test(phone)) {
    msg.textContent = "请输入正确的11位手机号";
    return;
  }
  msg.textContent = "发送中…";
  try {
    const res = await fetch(API_BASE + "/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone })
    });
    const data = await res.json();
    msg.textContent = data.message || (data.ok ? "验证码已发送" : "发送失败");
  } catch (e) {
    msg.textContent = "网络错误，请重试";
  }
}

async function doValLogin() {
  const phone = document.getElementById("login-phone").value.trim();
  const code = document.getElementById("login-code").value.trim();
  const msg = document.getElementById("login-msg");
  if (!phone || !code) {
    msg.textContent = "请填写手机号和验证码";
    return;
  }
  msg.textContent = "登录中…";
  try {
    const res = await fetch(API_BASE + "/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, code })
    });
    const data = await res.json();
    if (data.ok && data.user) {
      valUser = data.user;
      localStorage.setItem(SESSION_KEY, JSON.stringify(valUser));
      renderValAccount();
      hideLogin();
      msg.textContent = "";
    } else {
      msg.textContent = data.message || "登录失败，请检查验证码";
    }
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
  status.textContent = "正在查询…";

  if (!q) {
    status.textContent = "请输入股票代码或名称";
    return;
  }

  const headers = {};
  if (valUser && valUser.token) {
    headers["Authorization"] = "Bearer " + valUser.token;
  }

  try {
    const lookupUrl = `${API_BASE}/lookup?code=${encodeURIComponent(q)}&market=${valMarket}&t=${Date.now()}`;
    const res = await fetch(lookupUrl, { headers, cache: "no-store" });
    const data = await res.json();

    if (!data.found) {
      status.textContent = data.message || `没有找到「${q}」`;
      return;
    }

    const item = data.item;
    const code = item["代码"] || item.code || q;

    if (data.trialQueriesLeft != null && valUser) {
      valUser.trialQueriesLeft = data.trialQueriesLeft;
      localStorage.setItem(SESSION_KEY, JSON.stringify(valUser));
      renderValAccount();
    }

    const revealUrl = `${API_BASE}/reveal?code=${encodeURIComponent(code)}&market=${valMarket}&order=MEMBER&phone=${valUser ? valUser.phone : ""}&token=${valUser ? valUser.token : ""}&t=${Date.now()}`;
    const rRes = await fetch(revealUrl, { headers, cache: "no-store" });
    const rData = await rRes.json();

    if (rData.ok && rData.item) {
      status.textContent = "";
      renderValResult(rData.item);
      return;
    }

    status.textContent = "";
    paywall.style.display = "block";
    paywall.innerHTML = `
      <div style="text-align:center;">
        <p style="font-size:16px;margin-bottom:8px;">${item["名称"] || item.name || ""} <span style="color:#aaa">(${code})</span></p>
        <p style="color:#ff9800;margin-bottom:12px;">当前无会员权限或免费次数已用完</p>
        <p style="font-size:13px;color:#aaa;line-height:1.6;">
          开通会员后可无限次查询完整估值。<br>
          请到原估值站开通，或添加微信：<b>TrustFan2</b><br>
          推特：@ai18431588
        </p>
        <button class="gold" style="margin-top:16px;" onclick="window.open('https://fandy6158.github.io/stock-web-vango/','_blank')">
          去开通会员
        </button>
      </div>
    `;
  } catch (err) {
    console.error(err);
    status.textContent = "查询失败：" + err.message;
  }
}

function renderValResult(row) {
  const box = document.getElementById("val-result");
  box.style.display = "block";

  const skip = { "代码": 1, "名称": 1, "行业": 1, code: 1, name: 1, industry: 1 };
  let html = `
    <div style="margin-bottom:8px;">
      <span style="color:#f5c542;font-size:13px;">${row["代码"] || row.code || ""}</span>
      <h3 style="margin:4px 0;font-size:20px;">${row["名称"] || row.name || "未知"}</h3>
      <div style="font-size:13px;color:#888;">${row["行业"] || row.industry || ""}</div>
    </div>
    <div class="val-grid">
  `;

  Object.keys(row).forEach(key => {
    if (skip[key]) return;
    const val = String(row[key] == null ? "" : row[key]).trim();
    if (!val) return;
    html += `
      <div class="val-cell">
        <div class="k">${key}</div>
        <div class="v">${val}</div>
      </div>
    `;
  });

  html += `</div>
    <p style="margin-top:14px;font-size:12px;color:#888;line-height:1.6;">
      说明：以上为作者维护的量化估值结果，仅供投资参考，不保证绝对收益。<br>
      一般情况下，收盘价低于参考估价越多，安全性相对越高。
    </p>
  `;
  box.innerHTML = html;
}
