// ================= 配置 =================
const DEFAULT_WATCHLIST = ['600519', '000001', '300750', '601318', '002594'];

let chart, volumeChart, kdjChart;
let candleSeries, ma5Series, ma10Series, ma20Series;
let bollMid, bollUp, bollLow;
let volumeSeries;
let kSeries, dSeries, jSeries;

let currentCode = '600519';
let watchlist = [];

// ================= 初始化 =================
window.onload = () => {
  loadWatchlist();
  initCharts();
  renderWatchlist();
  loadData(currentCode);
};

// ================= 自选股相关 =================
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
  
  // 简单处理，补全6位
  if (/^\d{1,6}$/.test(code)) {
    code = code.padStart(6, '0');
  }
  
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
  
  if (currentCode === code && watchlist.length > 0) {
    switchStock(watchlist[0]);
  }
}

function switchStock(code) {
  currentCode = code;
  renderWatchlist();
  loadData(code);
}

// ================= 图表初始化 =================
function initCharts() {
  // 主图（K线 + 均线 + BOLL）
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

  ma5Series  = chart.addLineSeries({ color: '#f5c542', lineWidth: 1, title: 'MA5' });
  ma10Series = chart.addLineSeries({ color: '#2196f3', lineWidth: 1, title: 'MA10' });
  ma20Series = chart.addLineSeries({ color: '#ab47bc', lineWidth: 1, title: 'MA20' });

  bollMid = chart.addLineSeries({ color: '#f5c542', lineWidth: 2, title: 'BOLL中轨' });
  bollUp  = chart.addLineSeries({ color: '#ef5350', lineWidth: 1, lineStyle: 2, title: 'BOLL上轨' });
  bollLow = chart.addLineSeries({ color: '#26a69a', lineWidth: 1, lineStyle: 2, title: 'BOLL下轨' });

  // 成交量图
  volumeChart = LightweightCharts.createChart(document.getElementById('volume-chart'), {
    layout: { background: { color: '#0f0f0f' }, textColor: '#d1d4dc' },
    grid: { vertLines: { color: '#1e1e1e' }, horzLines: { color: '#1e1e1e' } },
    rightPriceScale: { borderColor: '#333' },
    timeScale: { borderColor: '#333', visible: false },
  });
  volumeSeries = volumeChart.addHistogramSeries({
    color: '#26a69a',
    priceFormat: { type: 'volume' },
  });

  // KDJ图
  kdjChart = LightweightCharts.createChart(document.getElementById('kdj-chart'), {
    layout: { background: { color: '#0f0f0f' }, textColor: '#d1d4dc' },
    grid: { vertLines: { color: '#1e1e1e' }, horzLines: { color: '#1e1e1e' } },
    rightPriceScale: { borderColor: '#333' },
    timeScale: { borderColor: '#333', visible: false },
  });
  kSeries = kdjChart.addLineSeries({ color: '#f5c542', lineWidth: 1, title: 'K' });
  dSeries = kdjChart.addLineSeries({ color: '#2196f3', lineWidth: 1, title: 'D' });
  jSeries = kdjChart.addLineSeries({ color: '#ef5350', lineWidth: 1, title: 'J' });

  // 同步时间轴
  chart.timeScale().subscribeVisibleLogicalRangeChange(range => {
    volumeChart.timeScale().setVisibleLogicalRange(range);
    kdjChart.timeScale().setVisibleLogicalRange(range);
  });
}

// ================= 加载数据（目前用模拟数据） =================
async function loadData(code) {
  const status = document.getElementById('status');
  const signalsDiv = document.getElementById('signals');
  
  status.textContent = `正在加载 ${code}...`;
  signalsDiv.textContent = '';

  // ===== 这里先用模拟数据，后面再换成真实接口 =====
  const klines = generateMockKlines();
  const indicators = calculateIndicators(klines);

  try {
    // K线
    candleSeries.setData(klines.map(k => ({
      time: k.time, open: k.open, high: k.high, low: k.low, close: k.close
    })));

    // 均线
    ma5Series.setData(indicators.ma5);
    ma10Series.setData(indicators.ma10);
    ma20Series.setData(indicators.ma20);

    // 布林带
    bollMid.setData(indicators.boll.mid);
    bollUp.setData(indicators.boll.up);
    bollLow.setData(indicators.boll.low);

    // 成交量
    volumeSeries.setData(klines.map(k => ({
      time: k.time,
      value: k.volume,
      color: k.close >= k.open ? 'rgba(239, 83, 80, 0.5)' : 'rgba(38, 166, 154, 0.5)'
    })));

    // KDJ
    kSeries.setData(indicators.kdj.k);
    dSeries.setData(indicators.kdj.d);
    jSeries.setData(indicators.kdj.j);

    // 信号（示例）
    const last = klines[klines.length - 1];
    let signals = [];
    if (last.close > indicators.boll.mid[indicators.boll.mid.length-1]?.value) {
      signals.push('站上BOLL中轨');
    }
    signalsDiv.textContent = signals.length ? `【信号】${signals.join(' | ')}` : '暂无明显信号';

    status.textContent = `${code}  模拟数据  ${new Date().toLocaleString()}`;
    chart.timeScale().fitContent();

  } catch (err) {
    status.textContent = '加载失败：' + err.message;
    console.error(err);
  }
}

// ================= 技术指标计算 =================
function calculateIndicators(klines) {
  const closes = klines.map(k => k.close);
  const highs  = klines.map(k => k.high);
  const lows   = klines.map(k => k.low);

  // 均线
  const ma5  = calcMA(klines, 5);
  const ma10 = calcMA(klines, 10);
  const ma20 = calcMA(klines, 20);

  // 布林带
  const boll = calcBOLL(klines, 20, 2);

  // KDJ
  const kdj = calcKDJ(klines, 9, 3, 3);

  return { ma5, ma10, ma20, boll, kdj };
}

function calcMA(klines, period) {
  const result = [];
  for (let i = 0; i < klines.length; i++) {
    if (i < period - 1) {
      result.push({ time: klines[i].time, value: null });
      continue;
    }
    let sum = 0;
    for (let j = 0; j < period; j++) sum += klines[i - j].close;
    result.push({ time: klines[i].time, value: +(sum / period).toFixed(2) });
  }
  return result.filter(d => d.value !== null);
}

function calcBOLL(klines, period = 20, stdDev = 2) {
  const mid = [], up = [], low = [];
  for (let i = 0; i < klines.length; i++) {
    if (i < period - 1) {
      mid.push({ time: klines[i].time, value: null });
      up.push({ time: klines[i].time, value: null });
      low.push({ time: klines[i].time, value: null });
      continue;
    }
    const slice = klines.slice(i - period + 1, i + 1).map(k => k.close);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
    const std = Math.sqrt(variance);
    mid.push({ time: klines[i].time, value: +mean.toFixed(2) });
    up.push({ time: klines[i].time, value: +(mean + stdDev * std).toFixed(2) });
    low.push({ time: klines[i].time, value: +(mean - stdDev * std).toFixed(2) });
  }
  return {
    mid: mid.filter(d => d.value !== null),
    up: up.filter(d => d.value !== null),
    low: low.filter(d => d.value !== null)
  };
}

function calcKDJ(klines, n = 9, m1 = 3, m2 = 3) {
  const kArr = [], dArr = [], jArr = [];
  let k = 50, d = 50;

  for (let i = 0; i < klines.length; i++) {
    if (i < n - 1) {
      kArr.push({ time: klines[i].time, value: null });
      dArr.push({ time: klines[i].time, value: null });
      jArr.push({ time: klines[i].time, value: null });
      continue;
    }
    const slice = klines.slice(i - n + 1, i + 1);
    const high = Math.max(...slice.map(k => k.high));
    const low  = Math.min(...slice.map(k => k.low));
    const close = klines[i].close;
    const rsv = high === low ? 50 : ((close - low) / (high - low)) * 100;
    
    k = (2/3) * k + (1/3) * rsv;   // 简化版平滑
    d = (2/3) * d + (1/3) * k;
    const j = 3 * k - 2 * d;

    kArr.push({ time: klines[i].time, value: +k.toFixed(2) });
    dArr.push({ time: klines[i].time, value: +d.toFixed(2) });
    jArr.push({ time: klines[i].time, value: +j.toFixed(2) });
  }
  return {
    k: kArr.filter(d => d.value !== null),
    d: dArr.filter(d => d.value !== null),
    j: jArr.filter(d => d.value !== null)
  };
}


// ================= 模拟数据生成 =================
function generateMockKlines() {
  const klines = [];
  let price = 1500 + Math.random() * 100;
  const today = new Date();
  
  for (let i = 80; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    const open = price;
    const change = (Math.random() - 0.48) * 35;
    const close = Math.max(10, open + change);
    const high = Math.max(open, close) + Math.random() * 12;
    const low  = Math.min(open, close) - Math.random() * 12;
    const volume = Math.floor(Math.random() * 50000 + 10000);

    klines.push({
      time: date.toISOString().slice(0, 10),
      open: +open.toFixed(2),
      high: +high.toFixed(2),
      low: +low.toFixed(2),
      close: +close.toFixed(2),
      volume
    });
    price = close;
  }
  return klines;
}
