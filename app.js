// ================= 配置区 =================
// 暂时先用测试数据，后面再改成你的云函数地址
const API_URL = "";   // 先留空，用本地测试数据

let chart, candleSeries, bollMid, bollUp, bollLow;

// 初始化图表
function initChart() {
  const container = document.getElementById('chart');
  chart = LightweightCharts.createChart(container, {
    layout: {
      background: { color: '#0f0f0f' },
      textColor: '#d1d4dc',
    },
    grid: {
      vertLines: { color: '#1e1e1e' },
      horzLines: { color: '#1e1e1e' },
    },
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
    rightPriceScale: { borderColor: '#333' },
    timeScale: { borderColor: '#333', timeVisible: true },
  });

  // K线
  candleSeries = chart.addCandlestickSeries({
    upColor: '#ef5350',
    downColor: '#26a69a',
    borderUpColor: '#ef5350',
    borderDownColor: '#26a69a',
    wickUpColor: '#ef5350',
    wickDownColor: '#26a69a',
  });

  // 布林带 - 中轨（黄色）
  bollMid = chart.addLineSeries({
    color: '#f5c542',
    lineWidth: 2,
    title: 'BOLL中轨',
  });

  // 上轨
  bollUp = chart.addLineSeries({
    color: '#ef5350',
    lineWidth: 1,
    lineStyle: LightweightCharts.LineStyle.Dashed,
    title: 'BOLL上轨',
  });

  // 下轨
  bollLow = chart.addLineSeries({
    color: '#26a69a',
    lineWidth: 1,
    lineStyle: LightweightCharts.LineStyle.Dashed,
    title: 'BOLL下轨',
  });

  window.addEventListener('resize', () => {
    chart.applyOptions({ width: container.clientWidth, height: container.clientHeight });
  });
}

// 加载数据（目前先用模拟数据测试）
async function loadData() {
  const code = document.getElementById('code').value.trim() || '600519';
  const status = document.getElementById('status');
  const signalsDiv = document.getElementById('signals');
  
  status.textContent = '正在加载...';
  signalsDiv.textContent = '';

  // 模拟数据（后面替换成真实接口）
  const mockData = {
    code: code,
    name: code === '600519' ? '贵州茅台' : '测试股票',
    update_time: new Date().toLocaleString(),
    signals: ['这是测试信号', '布林带中轨向上'],
    klines: generateMockKlines(),
    boll: null
  };

  // 生成布林带数据
  mockData.boll = calculateBoll(mockData.klines);

  try {
    // 更新K线
    const candles = mockData.klines.map(k => ({
      time: k.time,
      open: k.open,
      high: k.high,
      low: k.low,
      close: k.close,
    }));
    candleSeries.setData(candles);

    // 更新布林带
    const midData = mockData.klines.map((k, i) => ({
      time: k.time,
      value: mockData.boll.mid[i],
    })).filter(d => d.value !== null);

    const upData = mockData.klines.map((k, i) => ({
      time: k.time,
      value: mockData.boll.up[i],
    })).filter(d => d.value !== null);

    const lowData = mockData.klines.map((k, i) => ({
      time: k.time,
      value: mockData.boll.low[i],
    })).filter(d => d.value !== null);

    bollMid.setData(midData);
    bollUp.setData(upData);
    bollLow.setData(lowData);

    // 显示信号
    if (mockData.signals && mockData.signals.length) {
      signalsDiv.textContent = `【信号】${mockData.signals.join('  |  ')}`;
    } else {
      signalsDiv.textContent = '暂无信号';
    }

    status.textContent = `${mockData.name}  更新于 ${mockData.update_time}`;
    chart.timeScale().fitContent();

  } catch (err) {
    status.textContent = '加载失败：' + err.message;
    console.error(err);
  }
}

// 生成模拟K线数据
function generateMockKlines() {
  const klines = [];
  let price = 1500;
  const today = new Date();
  
  for (let i = 60; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    // 跳过周末
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    const open = price;
    const change = (Math.random() - 0.5) * 40;
    const close = open + change;
    const high = Math.max(open, close) + Math.random() * 15;
    const low = Math.min(open, close) - Math.random() * 15;

    klines.push({
      time: date.toISOString().slice(0, 10),
      open: +open.toFixed(2),
      high: +high.toFixed(2),
      low: +low.toFixed(2),
      close: +close.toFixed(2),
    });
    price = close;
  }
  return klines;
}

// 简单计算布林带
function calculateBoll(klines, period = 20, stdDev = 2) {
  const closes = klines.map(k => k.close);
  const mid = [];
  const up = [];
  const low = [];

  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      mid.push(null);
      up.push(null);
      low.push(null);
      continue;
    }
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
    const std = Math.sqrt(variance);

    mid.push(+mean.toFixed(2));
    up.push(+(mean + stdDev * std).toFixed(2));
    low.push(+(mean - stdDev * std).toFixed(2));
  }
  return { mid, up, low };
}

// 页面加载后初始化
window.onload = () => {
  initChart();
  loadData();   // 自动加载一次
};
