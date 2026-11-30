// ================= 配置 =================
const API_BASE = "https://vango-member-hhjebqnncv.cn-hangzhou.fcapp.run";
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

  kdjChart = LightweightCharts.createChart(document.getElementById('kdj-chart'), {
    layout: { background: { color: '#0f0f0f' }, textColor: '#d1d4dc' },
    grid: { vertLines: { color: '#1e1e1e' }, horzLines: { color: '#1e1e1e' } },
    rightPriceScale: { borderColor: '#333' },
    timeScale: { borderColor: '#333', visible: false },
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

// ================= 加载真实数据 =================
async function loadData(code) {
  const status = document.getElementById('status');
  const signalsDiv = document.getElementById('signals');
  
  status.textContent = `正在加载 ${code}...`;
  signalsDiv.textContent = '加载中...';

  try {
    // 调用你的云函数 /kline 接口
    const url = `${API_BASE}/kline?code=${code}&market=cn&period=day&limit=150&t=${Date.now()}`;
    const res = await fetch(url);
    
    if (!res.ok) throw new Error(`请求失败 ${res.status}`);
    
    const data = await res.json();

    if (!data.ok || !data.klines || data.klines.length < 30) {
      throw new Error(data.message || 'K线数据不足');
    }

    // 把返回的 date 字段转成 time（前端统一用 time）
    const klines = data.klines.map(k => ({
      time: k.date,          // 关键！这里做了转换
      open: k.open,
      high: k.high,
      low: k.low,
      close: k.close,
      volume: k.volume || 0
    }));

    const indicators = calculateIndicators(klines);

    // 更新图表
    candleSeries.setData(klines.map(k => ({
      time: k.time,
      open: k.open,
      high: k.high,
      low: k.low,
      close: k.close
    })));

    ma5Series.setData(indicators.ma5);
    ma10Series.setData(indicators.ma10);
    ma20Series.setData(indicators.ma20);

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

    // 信号（暂时简单判断）
    const lastClose = klines[klines.length - 1].close;
    const lastMid = indicators.boll.mid[indicators.boll.mid.length - 1]?.value;
    let signals = [];
    if (lastMid && lastClose > lastMid) signals.push('站上BOLL中轨');
    
    signalsDiv.textContent = signals.length ? `【信号】${signals.join(' | ')}` : '暂无明显信号';
    status.textContent = `${data.name || code}  更新于 ${new Date().toLocaleString()}`;
    
    chart.timeScale().fitContent();

  } catch (err) {
    console.error(err);
    status.textContent = `加载失败：${err.message}`;
    signalsDiv.textContent = '请检查网络或云函数';
  }
}

// ================= 技术指标计算 =================
function calculateIndicators(klines) {
  return {
    ma5: calcMA(klines, 5),
    ma10: calcMA(klines, 10),
    ma20: calcMA(klines, 20),
    boll: calcBOLL(klines, 20, 2),
    kdj: calcKDJ(klines)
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
    
    k = (2/3) * k + (1/3) * rsv;
    d = (2/3) * d + (1/3) * k;
    const j = 3 * k - 2 * d;

    kArr.push({ time: klines[i].time, value: +k.toFixed(2) });
    dArr.push({ time: klines[i].time, value: +d.toFixed(2) });
    jArr.push({ time: klines[i].time, value: +j.toFixed(2) });
  }
  return { k: kArr, d: dArr, j: jArr };
}
