/**
 * Gaokao Atlas - 中国新高考时空可视化
 * 3D map3D（含台湾）+ 2D 自动降级 + 多视图联动
 */

const METRIC_LABELS = {
  examCount: '高考报名人数(万)',
  agePopulation: '同年龄段人口(万)',
  universityAdmitted: '大学录取人数(万)',
  undergraduateAdmitted: '本科录取人数(万)',
  participationRate: '高考参与率',
  totalAdmissionRate: '总录取率',
  undergraduateRate: '本科录取率',
  ageUniversityRate: '适龄人口大学升学率',
  ageUndergraduateRate: '适龄人口本科升学率',
  difficultyIndex: '综合难度指数',
};

const HEIGHT_COLOR_SCALES = [
  '#FFF4CC', '#FFE699', '#FFD966', '#FFBF40', '#FFA726', '#FB8C00', '#EF6C00', '#D84315',
];

const SERIES_COLORS = [
  '#FFA726', '#66BB6A', '#EF5350', '#AB47BC', '#42A5F5',
  '#FF7043', '#8D6E63', '#26A69A', '#5C6BC0', '#D4E157',
  '#EC407A', '#7E57C2', '#29B6F6', '#FFCA28', '#9CCC65',
];

const RATE_METRICS = {
  undergraduateRate: '本科录取率',
  totalAdmissionRate: '总录取率',
  participationRate: '高考参与率',
  ageUndergraduateRate: '适龄本科升学率',
  difficultyIndex: '综合难度指数',
};
const CHART_AXIS = { color: '#93938F', fontSize: 10 };
const CHART_TITLE = { color: '#5A5A58' };
const CHART_SPLIT = { lineStyle: { color: 'rgba(74, 59, 42, 0.08)' } };
const CHART_AXIS_LINE = { lineStyle: { color: 'rgba(122, 106, 88, 0.22)' } };
const MAP_EMPHASIS = {
  label: { show: true, color: '#5A5A58', fontSize: 11 },
  itemStyle: {
    color: '#FFD49C',
    borderColor: '#E8C090',
    borderWidth: 1.2,
    shadowColor: 'rgba(255, 212, 156, 0.5)',
    shadowBlur: 16,
  },
};

const MAP3D_OPTS = {
  regionHeight: 0.3,
  bevelSize: 0.65,
  bevelSmoothness: 8,
  shading: 'color',
  itemStyle: { borderWidth: 0.15, borderColor: 'rgba(180, 130, 80, 0.2)' },
  viewControl: {
    distance: 92, alpha: 48, beta: -4,
    minDistance: 45, maxDistance: 170,
    animation: true, animationDurationUpdate: 700,
    rotateSensitivity: 0.8, zoomSensitivity: 0.8,
  },
};

const PROVINCE_GEO_NAMES = {
  北京: '北京市', 天津: '天津市', 河北: '河北省', 山西: '山西省',
  内蒙古: '内蒙古自治区', 辽宁: '辽宁省', 吉林: '吉林省', 黑龙江: '黑龙江省',
  上海: '上海市', 江苏: '江苏省', 浙江: '浙江省', 安徽: '安徽省',
  福建: '福建省', 江西: '江西省', 山东: '山东省', 河南: '河南省',
  湖北: '湖北省', 湖南: '湖南省', 广东: '广东省', 广西: '广西壮族自治区',
  海南: '海南省', 重庆: '重庆市', 四川: '四川省', 贵州: '贵州省',
  云南: '云南省', 西藏: '西藏自治区', 陕西: '陕西省', 甘肃: '甘肃省',
  青海: '青海省', 宁夏: '宁夏回族自治区', 新疆: '新疆维吾尔自治区',
  台湾: '台湾省', 香港: '香港特别行政区', 澳门: '澳门特别行政区',
};

const GEO_TO_PROVINCE = Object.fromEntries(
  Object.entries(PROVINCE_GEO_NAMES).map(([k, v]) => [v, k])
);

const TIP = {
  backgroundColor: 'rgba(255, 253, 245, 0.96)',
  borderColor: 'rgba(255, 184, 108, 0.35)',
  textStyle: { color: '#4A3B2A', fontSize: 12 },
};

let DATA = null;
let mapChart = null;
let trendChart, rankChart, histChart, boxChart, radarChart;
let compareChart, yoyChart, chainChart;

let currentYear = 2014;
let selectedProvince = null;
let compareProvinces = [];
let compareMode = false;
let rankMode = false;
let tierMode = false;
let playing = false;
let playTimer = null;
let mapMode = '3d';
let pageView = 'map';
let mapResizeObserver = null;
let showPredictions = true;

/** 各子页面专属能力划分 */
const PAGE_CONFIG = {
  map: {
    yearMax: 2025,
    defaultTab: 'detail',
    tabs: ['detail', 'rank', 'radar'],
    legendHint: '颜色与 3D 高度均绑定「高度指标」· 仅历史实际数据',
  },
  trends: {
    yearMax: 2030,
    defaultTab: 'trend',
    tabs: ['trend', 'rank', 'radar'],
    legendHint: '颜色随高度指标变化 · 「含 AI 预测」可查看 2026–2030',
  },
  policy: {
    yearMax: 2025,
    defaultTab: 'chain',
    tabs: ['chain', 'detail', 'rank'],
    legendHint: '颜色随高度指标变化 · 点击底部政策节点跳转年份',
  },
};

const TAB_PAGES = {
  detail: ['map', 'policy'],
  trend: ['trends'],
  rank: ['map', 'trends', 'policy'],
  radar: ['map', 'trends'],
  chain: ['policy'],
};

const provinceMap = new Map();

function getYearMax() {
  if (pageView === 'trends' && showPredictions) return 2030;
  return PAGE_CONFIG[pageView]?.yearMax ?? 2025;
}

function clampYear(year) {
  return Math.min(getYearMax(), Math.max(2014, year));
}

function scheduleMapResize() {
  if (!mapChart) return;
  mapChart.resize();
  requestAnimationFrame(() => mapChart?.resize());
}

function waitFrames(n = 2) {
  return new Promise(resolve => {
    let i = 0;
    const tick = () => (++i >= n ? resolve() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  });
}

function geoToProvince(name) {
  return GEO_TO_PROVINCE[name] || name;
}

function canWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

async function loadGeoJson() {
  const res = await fetch('./data/china-geo.json');
  if (!res.ok) throw new Error('地图数据加载失败');
  const data = await res.json();
  data.features = data.features.filter(f => f.properties?.name);
  return data;
}

async function init() {
  const loading = document.getElementById('loading');
  const app = document.getElementById('app');
  pageView = document.body.dataset.view || 'map';
  try {
    if (typeof echarts === 'undefined') throw new Error('ECharts 未加载');
    const dataRes = await fetch('./data/gaokao-data.json');
    if (!dataRes.ok) throw new Error('请通过本地服务器访问：python -m http.server 8080');
    DATA = await dataRes.json();
    const geoJson = await loadGeoJson();
    DATA.provinces.forEach(p => provinceMap.set(p.name, p));
    echarts.registerMap('china', geoJson);

    initCharts();
    initEvents();
    initPolicyMarkers();
    applyPageDefaults();

    loading.classList.add('hidden');
    app.classList.remove('hidden');
    app.classList.add('app-ready');
    await waitFrames(2);

    if (!canWebGL()) mapMode = '2d';
    updateModeBadge();
    refreshAll();
    scheduleMapResize();
    applyPageView();
    setTimeout(scheduleMapResize, 120);
  } catch (e) {
    loading.innerHTML = `<div style="color:#C4A878;text-align:center;padding:24px">加载失败: ${e.message}<br><br>请运行 start.bat 后访问 http://localhost:8080</div>`;
    console.error(e);
  }
}

function initCharts() {
  const opt = { renderer: 'canvas' };
  const mapEl = document.getElementById('mainMap');
  mapChart = echarts.init(mapEl, null, opt);
  trendChart = echarts.init(document.getElementById('trendChart'), null, opt);
  rankChart = echarts.init(document.getElementById('rankChart'), null, opt);
  histChart = echarts.init(document.getElementById('histChart'), null, opt);
  boxChart = echarts.init(document.getElementById('boxChart'), null, opt);
  radarChart = echarts.init(document.getElementById('radarChart'), null, opt);
  compareChart = echarts.init(document.getElementById('compareChart'), null, opt);
  yoyChart = echarts.init(document.getElementById('yoyChart'), null, opt);
  chainChart = echarts.init(document.getElementById('chainChart'), null, opt);

  if (mapEl) {
    mapResizeObserver = new ResizeObserver(() => scheduleMapResize());
    mapResizeObserver.observe(mapEl);
  }

  window.addEventListener('resize', () => {
    [mapChart, trendChart, rankChart, histChart, boxChart, radarChart, compareChart, yoyChart, chainChart]
      .forEach(c => c?.resize());
  });
}

function applyPageDefaults() {
  document.getElementById('heightMetric').value = 'examCount';
  updateLegendLabel();
}

function getHeightMetric() {
  return document.getElementById('heightMetric').value;
}

function heightMetricLabel() {
  return METRIC_LABELS[getHeightMetric()].replace(/\(.*\)/, '');
}

function updateLegendLabel() {
  const el = document.getElementById('colorMetricLabel');
  if (el) el.textContent = heightMetricLabel();
}

function heightToColor(ratio) {
  const ci = Math.min(HEIGHT_COLOR_SCALES.length - 1, Math.floor(ratio * (HEIGHT_COLOR_SCALES.length - 1)));
  return HEIGHT_COLOR_SCALES[ci];
}

function hexToRgba(hex, alpha) {
  const h = (hex || '#E8EEEC').replace('#', '');
  if (h.length < 6) return `rgba(232, 238, 236, ${alpha})`;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function toMap2DStyle(style) {
  const op = Math.max(0.88, style?.opacity ?? 0.96);
  const fill = hexToRgba(style?.color, op);
  return {
    color: fill,
    areaColor: fill,
    borderColor: style?.borderColor || 'rgba(160, 100, 50, 0.3)',
    borderWidth: style?.borderWidth ?? 0.5,
  };
}

function getRateMetric() {
  return document.getElementById('rateMetric')?.value || 'undergraduateRate';
}

function metricToPercent(metric, value) {
  if (value == null) return null;
  if (metric.includes('Rate')) return +(value * 100).toFixed(2);
  if (metric === 'difficultyIndex') return +(+value).toFixed(3);
  return +(+value).toFixed(2);
}

function formatMetricValue(metric, value) {
  if (value == null) return '—';
  if (metric.includes('Rate')) return (value * 100).toFixed(1) + '%';
  if (metric === 'difficultyIndex') return (+value).toFixed(3);
  return (+value).toFixed(1);
}

function activateTab(tabName) {
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tabName);
  });
  document.querySelectorAll('.panel-pane').forEach(p => p.hidden = true);
  const panel = document.getElementById('panel' + tabName.charAt(0).toUpperCase() + tabName.slice(1));
  if (panel) panel.hidden = false;
  setTimeout(() => {
    [trendChart, rankChart, histChart, boxChart, radarChart, compareChart, yoyChart, chainChart].forEach(c => c?.resize());
    renderSideCharts();
  }, 40);
}

function applyPageView() {
  const cfg = PAGE_CONFIG[pageView] || PAGE_CONFIG.map;
  const pageTitle = document.getElementById('pageTitle');
  const titles = { map: '各省高考人数分布', trends: 'AI 趋势分析', policy: '教育改革政策影响' };
  if (pageTitle) pageTitle.textContent = titles[pageView] || 'Gaokao Atlas';

  document.body.classList.add('view-' + pageView);

  const slider = document.getElementById('yearSlider');
  if (slider) {
    slider.max = getYearMax();
    currentYear = clampYear(currentYear);
    slider.value = currentYear;
  }

  document.querySelectorAll('.tab').forEach(tab => {
    const pages = TAB_PAGES[tab.dataset.tab] || [];
    tab.hidden = !pages.includes(pageView);
  });

  const reformChip = document.getElementById('reformFilter')?.closest('.tool-chip');
  if (reformChip) reformChip.hidden = true;

  const colorChip = document.getElementById('colorMetric')?.closest('.tool-chip');
  if (colorChip) colorChip.hidden = true;

  document.getElementById('btnReset')?.remove();

  const btnTier = document.getElementById('btnTier');
  if (btnTier) btnTier.hidden = pageView === 'trends';

  const btnCompare = document.getElementById('btnCompare');
  if (btnCompare) btnCompare.hidden = pageView === 'policy';

  const btnRank = document.getElementById('btnRank');
  if (btnRank) btnRank.hidden = false;

  let btnPredict = document.getElementById('btnPredict');
  if (pageView === 'trends') {
    if (!btnPredict) {
      btnPredict = document.createElement('button');
      btnPredict.type = 'button';
      btnPredict.id = 'btnPredict';
      btnPredict.className = 'pill toggle active';
      btnPredict.textContent = '含 AI 预测';
      document.querySelector('.toolbar')?.appendChild(btnPredict);
      btnPredict.addEventListener('click', () => {
        showPredictions = !showPredictions;
        btnPredict.classList.toggle('active', showPredictions);
        btnPredict.textContent = showPredictions ? '含 AI 预测' : '仅历史数据';
        const s = document.getElementById('yearSlider');
        if (s) s.max = getYearMax();
        currentYear = clampYear(currentYear);
        if (s) s.value = currentYear;
        updateLegendHint();
        refreshAll();
      });
    }
    btnPredict.hidden = false;
    btnPredict.classList.toggle('active', showPredictions);
    btnPredict.textContent = showPredictions ? '含 AI 预测' : '仅历史数据';
  } else if (btnPredict) {
    btnPredict.hidden = true;
  }

  const eventRow = document.querySelector('.event-row');
  if (eventRow) eventRow.hidden = pageView !== 'policy';

  const comparePanel = document.getElementById('comparePanel');
  if (comparePanel && pageView === 'policy') comparePanel.hidden = true;

  updateLegendHint();
  activateTab(cfg.defaultTab);

  if (pageView === 'trends') {
    initLlmPanel();
  } else if (pageView === 'policy') {
    const pi = document.getElementById('policyInsight');
    if (pi) { pi.hidden = false; renderPolicyInsights(); }
  }
}

function updateLegendHint() {
  const hint = document.querySelector('.legend-hint');
  const cfg = PAGE_CONFIG[pageView];
  if (hint && cfg) hint.textContent = cfg.legendHint;
}

function initLlmPanel() {
  const panel = document.getElementById('llmPanel');
  if (!panel || panel.dataset.bound) return;
  panel.dataset.bound = '1';
  panel.hidden = false;

  const urlEl = document.getElementById('llmApiUrl');
  const keyEl = document.getElementById('llmApiKey');
  const modelEl = document.getElementById('llmModel');
  urlEl.value = localStorage.getItem('llmApiUrl') || 'https://api.openai.com/v1/chat/completions';
  modelEl.value = localStorage.getItem('llmModel') || 'gpt-4o-mini';

  document.getElementById('btnLlmSend')?.addEventListener('click', callLlmApi);
  urlEl.addEventListener('change', () => localStorage.setItem('llmApiUrl', urlEl.value));
  modelEl.addEventListener('change', () => localStorage.setItem('llmModel', modelEl.value));
}

function buildLlmContext() {
  const hm = getHeightMetric();
  const nat = DATA.national.find(n => n.year === currentYear);
  let ctx = `当前年份: ${currentYear}\n高度指标: ${METRIC_LABELS[hm]}\n`;
  if (nat) {
    ctx += `全国: 报名 ${formatNum(nat.examCount)}万, 本科率 ${formatRate(nat.undergraduateRate)}${nat.isPredicted ? ' (预测)' : ''}\n`;
  }
  if (selectedProvince) {
    const p = provinceMap.get(selectedProvince);
    const d = getYearData(p, currentYear);
    if (d) {
      ctx += `选中省份 ${p.name}: 报名 ${formatNum(d.examCount)}万, 本科率 ${formatRate(d.undergraduateRate)}\n`;
      ctx += `历年报名: ${p.data.filter(x => x.year <= currentYear).slice(-6).map(x => `${x.year}:${x.examCount}`).join(', ')}\n`;
    }
  }
  return ctx;
}

async function callLlmApi() {
  const url = document.getElementById('llmApiUrl').value.trim();
  const key = document.getElementById('llmApiKey').value.trim();
  const model = document.getElementById('llmModel').value.trim();
  const prompt = document.getElementById('llmPrompt').value.trim();
  const out = document.getElementById('llmResponse');
  if (!url || !prompt) {
    out.textContent = '请填写 API 地址和提示词';
    return;
  }
  out.textContent = '正在调用大模型…';
  out.classList.remove('error');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: '你是高考数据可视化分析助手，请用简洁中文回答。' },
          { role: 'user', content: `${prompt}\n\n【数据上下文】\n${buildLlmContext()}` },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || res.statusText);
    out.textContent = data.choices?.[0]?.message?.content || JSON.stringify(data, null, 2);
  } catch (e) {
    out.classList.add('error');
    out.textContent = `调用失败: ${e.message}\n\n请确认 API 地址、Key 正确，且服务端允许跨域（或配置代理）。`;
  }
}

function renderPolicyInsights() {
  const el = document.getElementById('policyInsight');
  if (!el || !DATA) return;
  const events = DATA.policyEvents.slice(0, 4);
  el.innerHTML = `
    <h4>政策时间线解读</h4>
    <p>点击底部政策节点或地图省份，观察指标随政策年份的变化。</p>
    <ul>${events.map(ev => `<li><strong>${ev.year}</strong> ${ev.title} — ${ev.desc}</li>`).join('')}</ul>`;
}

function initEvents() {
  document.getElementById('yearSlider').addEventListener('input', e => {
    currentYear = clampYear(+e.target.value);
    e.target.value = currentYear;
    refreshAll();
  });
  document.getElementById('heightMetric').addEventListener('change', () => {
    updateLegendLabel();
    renderMap();
    renderSideCharts();
  });
  document.getElementById('regionFilter').addEventListener('change', refreshAll);
  document.getElementById('rateMetric')?.addEventListener('change', () => {
    renderMap();
    renderSideCharts();
  });

  document.getElementById('btnPlay').addEventListener('click', togglePlay);
  document.getElementById('btnRank').addEventListener('click', () => {
    rankMode = !rankMode;
    document.getElementById('btnRank').classList.toggle('active', rankMode);
    renderMap();
  });
  document.getElementById('btnTier').addEventListener('click', () => {
    tierMode = !tierMode;
    document.getElementById('btnTier').classList.toggle('active', tierMode);
    renderMap();
  });
  document.getElementById('btnCompare').addEventListener('click', () => {
    compareMode = !compareMode;
    document.getElementById('btnCompare').classList.toggle('active', compareMode);
    if (!compareMode) { compareProvinces = []; updateComparePanel(); }
  });
  document.getElementById('btnToggle3D').addEventListener('click', () => {
    mapMode = mapMode === '3d' ? '2d' : '3d';
    updateModeBadge();
    renderMap();
  });

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      if (tab.hidden) return;
      activateTab(tab.dataset.tab);
    });
  });

  mapChart.on('click', params => {
    const geoName = params.name;
    if (!geoName) return;
    const name = geoToProvince(geoName);
    if (compareMode && (params.event?.event?.ctrlKey || params.event?.event?.metaKey)) {
      if (provinceMap.has(name)) toggleCompare(name);
      return;
    }
    selectedProvince = provinceMap.has(name) ? name : null;
    updateProvinceDetail(geoName);
    renderSideCharts();
  });
}

function updateModeBadge() {
  document.getElementById('modeBadge').textContent = mapMode === '3d' ? '3D' : '2D';
}

function initPolicyMarkers() {
  const box = document.getElementById('eventMarkers');
  if (!box || pageView !== 'policy') return;
  box.innerHTML = '';
  DATA.policyEvents.forEach(ev => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'event-marker';
    el.textContent = `${ev.year} ${ev.title}`;
    el.title = ev.desc;
    el.addEventListener('click', () => {
      currentYear = ev.year;
      document.getElementById('yearSlider').value = currentYear;
      document.querySelectorAll('.event-marker').forEach(m => m.classList.remove('active'));
      el.classList.add('active');
      refreshAll();
    });
    box.appendChild(el);
  });
}

function getFilteredProvinces() {
  const region = document.getElementById('regionFilter').value;
  return DATA.provinces.filter(p => region === 'all' || p.region === region);
}

function getYearData(province, year) {
  return province.data.find(d => d.year === year);
}

function formatRate(v) {
  if (v == null) return '—';
  return (v * 100).toFixed(1) + '%';
}

function formatNum(v, d = 1) {
  if (v == null) return '—';
  return (+v).toFixed(d);
}

function getMetricValue(rec, metric) {
  return rec?.[metric];
}

function buildRegionStyles() {
  const heightMetric = getHeightMetric();
  const provinces = getFilteredProvinces();
  const heightVals = provinces.map(p => getMetricValue(getYearData(p, currentYear), heightMetric));
  const hMin = Math.min(...heightVals), hMax = Math.max(...heightVals, 1);

  const sorted = [...provinces].sort((a, b) =>
    getMetricValue(getYearData(b, currentYear), getRateMetric()) -
    getMetricValue(getYearData(a, currentYear), getRateMetric()));
  const top5 = new Set(sorted.slice(0, 5).map(p => p.name));
  const bottom5 = new Set(sorted.slice(-5).map(p => p.name));

  return provinces.map(p => {
    const d = getYearData(p, currentYear);
    const hVal = getMetricValue(d, heightMetric) ?? 0;
    const ratio = hMax > hMin ? (hVal - hMin) / (hMax - hMin) : 0.5;
    const color = heightToColor(ratio);

    let opacity = d?.isPredicted ? 0.62 : 0.96;
    if (rankMode) {
      opacity = top5.has(p.name) ? 1 : bottom5.has(p.name) ? 0.92 : 0.15;
    }

    if (tierMode) {
      const tierColors = ['#FFF4CC', '#FFE699', '#FFD966', '#FFA726', '#EF6C00'];
      const ti = Math.min(tierColors.length - 1, Math.floor(ratio * tierColors.length));
      return {
        name: PROVINCE_GEO_NAMES[p.name],
        height: 0.6 + (hVal / hMax) * 9,
        value: hVal,
        itemStyle: {
          color: tierColors[ti],
          opacity,
          borderColor: 'rgba(160, 100, 50, 0.25)',
          borderWidth: 0.4,
        },
      };
    }

    return {
      name: PROVINCE_GEO_NAMES[p.name],
      height: 0.6 + (hVal / hMax) * 9,
      value: hVal,
      itemStyle: {
        color,
        opacity,
        borderColor: d?.isPredicted ? '#E88828' : 'rgba(160, 100, 50, 0.22)',
        borderWidth: d?.isPredicted ? 0.8 : 0.35,
      },
    };
  });
}

function mapTooltipFormatter(p) {
  const provName = geoToProvince(p.name);
  const prov = provinceMap.get(provName);
  if (!prov) {
    return `<strong>${provName}</strong><br/>暂无大陆统口径高考统计数据<br/><span style="color:#7A6A58">地图含台湾/港澳完整轮廓</span>`;
  }
  const d = getYearData(prov, currentYear);
  const hm = document.getElementById('heightMetric').value;
  const hVal = getMetricValue(d, hm);
  const hLabel = METRIC_LABELS[hm].replace(/\(.*\)/, '');
  return `<strong>${provName}</strong> ${currentYear}${d.isPredicted ? ' · 预测' : ''}<br/>
    ${hLabel}: ${hm.includes('Rate') ? formatRate(hVal) : formatNum(hVal)}<br/>
    高考报名: ${formatNum(d.examCount)}万 · 本科率: ${formatRate(d.undergraduateRate)}<br/>
    参与率: ${formatRate(d.participationRate)} · 难度: ${formatNum(d.difficultyIndex, 3)}`;
}

function renderMap() {
  const heightMetric = getHeightMetric();
  const regionData = buildRegionStyles();

  const sorted = getFilteredProvinces()
    .map(p => ({ name: p.name, v: getMetricValue(getYearData(p, currentYear), getRateMetric()) }))
    .sort((a, b) => b.v - a.v);
  const rankEl = document.getElementById('rankInfo');
  if (rankMode) {
    rankEl.hidden = false;
    rankEl.innerHTML = `<strong>Top5</strong> ${sorted.slice(0, 5).map(s => s.name).join('、')}<br><strong>Bottom5</strong> ${sorted.slice(-5).map(s => s.name).join('、')}`;
  } else {
    rankEl.hidden = true;
  }

  const base = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', ...TIP, formatter: mapTooltipFormatter },
  };

  if (mapMode === '3d') {
    try {
      mapChart.clear();
      mapChart.setOption({
        ...base,
        series: [{
          type: 'map3D',
          map: 'china',
          regionHeight: MAP3D_OPTS.regionHeight,
          bevelSize: MAP3D_OPTS.bevelSize,
          bevelSmoothness: MAP3D_OPTS.bevelSmoothness,
          data: regionData,
          shading: MAP3D_OPTS.shading,
          label: { show: false },
          itemStyle: MAP3D_OPTS.itemStyle,
          emphasis: {
            ...MAP_EMPHASIS,
            label: { ...MAP_EMPHASIS.label, formatter: p => geoToProvince(p.name) || '' },
          },
          viewControl: MAP3D_OPTS.viewControl,
          groundPlane: { show: false },
          postEffect: { enable: false },
          animationDurationUpdate: 550,
        }],
      });
      scheduleMapResize();
      return;
    } catch (e) {
      console.warn('3D 渲染失败，降级 2D', e);
      mapMode = '2d';
      updateModeBadge();
    }
  }

  mapChart.clear();
  mapChart.setOption({
    ...base,
    series: [{
      type: 'map',
      map: 'china',
      roam: true,
      zoom: 1.12,
      center: [104, 35.5],
      data: regionData.map(r => ({
        name: r.name,
        value: r.value,
        itemStyle: toMap2DStyle(r.itemStyle),
      })),
      label: { show: false },
      itemStyle: { borderColor: 'rgba(160, 100, 50, 0.25)', borderWidth: 0.5 },
      emphasis: {
        label: { show: true, color: '#5A5A58', formatter: p => geoToProvince(p.name) || '' },
        itemStyle: {
          areaColor: '#FFD49C',
          borderColor: '#E8C090',
          borderWidth: 1.2,
          shadowColor: 'rgba(255, 212, 156, 0.5)',
          shadowBlur: 12,
        },
      },
      animationDurationUpdate: 550,
    }],
  }, true);
  scheduleMapResize();
}

function refreshAll() {
  document.getElementById('yearDisplay').textContent = currentYear;
  const nat = DATA.national.find(n => n.year === currentYear);
  const card = document.getElementById('nationalCard');
  if (nat) {
    document.getElementById('nationalExam').textContent = formatNum(nat.examCount, 0);
    document.getElementById('nationalSub').textContent =
      `报名 ${formatNum(nat.examCount, 0)}万 · 本科率 ${formatRate(nat.undergraduateRate)} · ${nat.isPredicted ? '预测' : '实际'}`;
    card.classList.toggle('predicted', nat.isPredicted);
  }
  renderMap();
  updateProvinceDetail();
  renderSideCharts();
}

function updateProvinceDetail(geoName) {
  const el = document.getElementById('provinceDetail');
  if (!selectedProvince) {
    const hint = geoName ? geoToProvince(geoName) : null;
    const hints = {
      map: '点击地图省份查看当年实际数据。对比模式：Ctrl+单击添加/移除省份（不限数量），对比比率指标。',
      trends: '在下方填写提示词并调用你的大模型 API；可先在地图上选中省份再分析。',
      policy: '点击省份查看指标详情；底部政策节点可跳转关键改革年份。',
    };
    el.innerHTML = hint && !provinceMap.has(hint)
      ? `<h3>${hint}</h3><p>该地区暂无大陆统口径高考数据，地图保留完整中国轮廓（含台湾）。</p>`
      : `<h3>探索开始</h3><p>${hints[pageView] || hints.map}</p>`;
    return;
  }
  const p = provinceMap.get(selectedProvince);
  const d = getYearData(p, currentYear);
  el.innerHTML = `
    <h3>${p.name} <span style="font-size:0.72rem;color:var(--muted)">${currentYear}${d.isPredicted ? ' · 预测' : ''}</span></h3>
    <div class="tags">
      <span class="tag">${p.region}</span>
    </div>
    <div class="metric-grid">
      ${metricCard('高考报名', formatNum(d.examCount) + '万')}
      ${metricCard('本科录取', formatNum(d.undergraduateAdmitted) + '万')}
      ${metricCard('本科率', formatRate(d.undergraduateRate))}
      ${metricCard('参与率', formatRate(d.participationRate))}
      ${metricCard('总录取率', formatRate(d.totalAdmissionRate))}
      ${metricCard('适龄本科率', formatRate(d.ageUndergraduateRate))}
      ${metricCard('难度指数', formatNum(d.difficultyIndex, 3))}
      ${metricCard('考生增速', d.examYoY != null ? formatRate(d.examYoY) : '—')}
    </div>`;
}

function metricCard(label, value) {
  return `<div class="metric-item"><div class="m-label">${label}</div><div class="m-value">${value}</div></div>`;
}

function toggleCompare(name) {
  const i = compareProvinces.indexOf(name);
  if (i >= 0) compareProvinces.splice(i, 1);
  else compareProvinces.push(name);
  updateComparePanel();
}

function updateComparePanel() {
  const panel = document.getElementById('comparePanel');
  const list = document.getElementById('compareList');
  if (!compareProvinces.length) {
    panel.hidden = !compareMode;
    list.innerHTML = compareMode ? '<span style="color:var(--muted);font-size:0.75rem">Ctrl+单击地图省份加入/移除对比</span>' : '';
    return;
  }
  panel.hidden = false;
  list.innerHTML = compareProvinces.map(n =>
    `<span class="compare-chip" data-name="${n}">${n}<span class="remove">×</span></span>`).join('');
  list.querySelectorAll('.compare-chip').forEach(chip => {
    chip.onclick = () => toggleCompare(chip.dataset.name);
  });
  renderCompareChart();
}

function renderSideCharts() {
  const cfg = PAGE_CONFIG[pageView] || PAGE_CONFIG.map;
  if (cfg.tabs.includes('trend')) { renderTrendChart(); renderYoyChart(); }
  if (cfg.tabs.includes('rank')) renderRankChart();
  if (cfg.tabs.includes('hist')) { renderHistChart(); renderBoxChart(); }
  if (cfg.tabs.includes('radar')) renderRadarChart();
  if (cfg.tabs.includes('chain')) renderChainChart();
  if (pageView !== 'policy') updateComparePanel();
}

function renderTrendChart() {
  const prov = selectedProvince ? provinceMap.get(selectedProvince) : null;
  const years = DATA.meta.years;
  const metrics = ['examCount', 'undergraduateRate', 'participationRate'];
  const series = metrics.map((m, i) => ({
    name: METRIC_LABELS[m],
    type: 'line',
    smooth: true,
    symbol: 'circle',
    symbolSize: 5,
    yAxisIndex: m.includes('Rate') ? 1 : 0,
    data: (prov ? prov.data : DATA.national).map(d => ({
      value: m.includes('Rate') ? +(d[m] * 100).toFixed(2) : d[m],
      itemStyle: d.isPredicted ? { opacity: 0.45 } : {},
    })),
    lineStyle: { width: 2.5, color: SERIES_COLORS[i] },
    itemStyle: { color: SERIES_COLORS[i] },
  }));

  trendChart.setOption({
    backgroundColor: 'transparent',
    title: { text: prov ? `${prov.name} 趋势` : '全国趋势', textStyle: { ...CHART_TITLE, fontSize: 13 }, left: 0 },
    tooltip: { trigger: 'axis', ...TIP },
    legend: { textStyle: { color: '#7A6A58', fontSize: 10 }, top: 22 },
    grid: { left: 44, right: 44, top: 52, bottom: 28 },
    xAxis: { type: 'category', data: years, axisLabel: CHART_AXIS, axisLine: CHART_AXIS_LINE },
    yAxis: [
      { type: 'value', name: '万人', nameTextStyle: { color: '#7A6A58' }, axisLabel: CHART_AXIS, splitLine: CHART_SPLIT },
      { type: 'value', name: '%', axisLabel: { ...CHART_AXIS, formatter: '{value}%' }, splitLine: { show: false } },
    ],
    series,
  }, true);
}

function renderYoyChart() {
  const prov = selectedProvince ? provinceMap.get(selectedProvince) : null;
  const data = (prov ? prov.data : DATA.national).slice(1);
  yoyChart.setOption({
    backgroundColor: 'transparent',
    title: { text: '考生人数同比增速', textStyle: { ...CHART_TITLE, fontSize: 12 }, left: 0 },
    tooltip: { trigger: 'axis', ...TIP },
    grid: { left: 40, right: 16, top: 32, bottom: 24 },
    xAxis: { type: 'category', data: data.map(d => d.year), axisLabel: { ...CHART_AXIS, fontSize: 9 }, axisLine: CHART_AXIS_LINE },
    yAxis: { type: 'value', axisLabel: { ...CHART_AXIS, formatter: v => (v * 100).toFixed(0) + '%' }, splitLine: CHART_SPLIT },
    series: [{
      type: 'bar',
      data: data.map(d => d.examYoY),
      itemStyle: { color: p => (p.value >= 0 ? '#9DCE7E' : '#D4835A'), borderRadius: [6, 6, 0, 0] },
    }],
  }, true);
}

function renderRankChart() {
  const metric = getRateMetric();
  const sorted = getFilteredProvinces()
    .map(p => ({ name: p.name, value: getMetricValue(getYearData(p, currentYear), metric) }))
    .sort((a, b) => b.value - a.value);

  rankChart.setOption({
    backgroundColor: 'transparent',
    title: { text: `${currentYear} ${RATE_METRICS[metric] || METRIC_LABELS[metric]}`, textStyle: { ...CHART_TITLE, fontSize: 12 }, left: 0 },
    tooltip: {
      trigger: 'axis',
      ...TIP,
      formatter: params => {
        const p = params[0];
        return `${p.name}<br/>${RATE_METRICS[metric]}: ${formatMetricValue(metric, p.value)}`;
      },
    },
    grid: { left: 52, right: 48, top: 34, bottom: 8 },
    xAxis: { type: 'value', show: false },
    yAxis: {
      type: 'category',
      data: sorted.map(s => s.name).reverse(),
      axisLabel: CHART_AXIS,
      axisLine: { show: false }, axisTick: { show: false },
    },
    series: [{
      type: 'bar',
      data: sorted.map(s => s.value).reverse(),
      itemStyle: {
        borderRadius: [0, 8, 8, 0],
        color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
          { offset: 0, color: '#9DCE7E' }, { offset: 1, color: '#FFB86C' },
        ]),
      },
      label: {
        show: true, position: 'right', fontSize: 9, color: '#7A6A58',
        formatter: p => formatMetricValue(metric, p.value),
      },
    }],
  }, true);
}

function renderHistChart() {
  const metricEl = document.getElementById('colorMetric');
  if (!metricEl || !histChart) return;
  const metric = metricEl.value;
  const values = getFilteredProvinces().map(p => getMetricValue(getYearData(p, currentYear), metric));
  const min = Math.min(...values), max = Math.max(...values);
  const bins = [0, 0, 0, 0, 0, 0];
  values.forEach(v => {
    const r = max > min ? (v - min) / (max - min) : 0.5;
    bins[Math.min(5, Math.floor(r * 6))]++;
  });

  histChart.setOption({
    backgroundColor: 'transparent',
    title: { text: '指标分布直方图', textStyle: { ...CHART_TITLE, fontSize: 12 }, left: 0 },
    tooltip: { trigger: 'axis', ...TIP },
    grid: { left: 40, right: 12, top: 36, bottom: 28 },
    xAxis: {
      type: 'category',
      data: ['极低', '偏低', '中低', '中高', '偏高', '极高'],
      axisLabel: CHART_AXIS,
      axisLine: CHART_AXIS_LINE,
    },
    yAxis: { type: 'value', name: '省份数', axisLabel: CHART_AXIS, splitLine: CHART_SPLIT },
    series: [{
      type: 'bar',
      data: bins,
      barWidth: '55%',
      itemStyle: {
        borderRadius: [8, 8, 0, 0],
        color: p => COLOR_SCALES[Math.min(COLOR_SCALES.length - 1, p.dataIndex * 2)] || '#FFB86C',
      },
    }],
  }, true);
}

function renderBoxChart() {
  const metricEl = document.getElementById('colorMetric');
  if (!metricEl || !boxChart) return;
  const metric = metricEl.value;
  const values = getFilteredProvinces().map(p => getMetricValue(getYearData(p, currentYear), metric)).sort((a, b) => a - b);
  const q = p => values[Math.floor(p * (values.length - 1))] ?? 0;
  const stats = [values[0], q(0.25), q(0.5), q(0.75), values[values.length - 1]];

  boxChart.setOption({
    backgroundColor: 'transparent',
    title: { text: '五数概括 (Min-Q1-Med-Q3-Max)', textStyle: { ...CHART_TITLE, fontSize: 11 }, left: 0 },
    tooltip: { trigger: 'axis', ...TIP },
    grid: { left: 48, right: 16, top: 36, bottom: 24 },
    xAxis: { type: 'category', data: ['Min', 'Q1', 'Median', 'Q3', 'Max'], axisLabel: { ...CHART_AXIS, fontSize: 9 }, axisLine: CHART_AXIS_LINE },
    yAxis: { type: 'value', axisLabel: CHART_AXIS, splitLine: CHART_SPLIT },
    series: [{
      type: 'bar',
      data: stats,
      itemStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: '#FFB86C' }, { offset: 1, color: '#9DCE7E' },
        ]),
        borderRadius: [6, 6, 0, 0],
      },
    }],
  }, true);
}

function renderRadarChart() {
  const prov = selectedProvince ? provinceMap.get(selectedProvince) : getFilteredProvinces()[0];
  const d = prov ? getYearData(prov, currentYear) : null;
  const title = prov ? `${prov.name} 多维雷达` : '雷达图';
  const indicators = [
    { name: '本科率', max: 1 },
    { name: '总录取率', max: 1 },
    { name: '参与率', max: 1 },
    { name: '适龄本科率', max: 1 },
    { name: '难度指数', max: 1 },
  ];
  const vals = d
    ? [d.undergraduateRate, d.totalAdmissionRate, d.participationRate, d.ageUndergraduateRate, d.difficultyIndex]
    : [0, 0, 0, 0, 0];

  radarChart.setOption({
    backgroundColor: 'transparent',
    title: { text: title, textStyle: { ...CHART_TITLE, fontSize: 12 }, left: 0 },
    tooltip: { ...TIP },
    radar: {
      indicator: indicators,
      center: ['50%', '55%'],
      radius: '62%',
      axisName: { color: '#7A6A58', fontSize: 10 },
      splitLine: { lineStyle: { color: 'rgba(74, 59, 42, 0.1)' } },
      splitArea: { areaStyle: { color: ['rgba(157,206,126,0.06)', 'rgba(255,184,108,0.08)'] } },
      axisLine: { lineStyle: { color: 'rgba(122, 106, 88, 0.2)' } },
    },
    series: [{
      type: 'radar',
      data: [{
        value: vals,
        name: prov?.name || '',
        areaStyle: { color: 'rgba(255, 184, 108, 0.28)' },
        lineStyle: { color: '#FFB86C', width: 2 },
        itemStyle: { color: '#9DCE7E' },
      }],
    }],
  }, true);
}

function renderCompareChart() {
  if (!compareProvinces.length) return;
  const metric = getRateMetric();
  const years = DATA.meta.years.filter(y => y <= getYearMax());
  const yName = metric.includes('Rate') ? `${RATE_METRICS[metric]}%` : RATE_METRICS[metric];

  compareChart.setOption({
    backgroundColor: 'transparent',
    title: { text: `省际对比 · ${RATE_METRICS[metric]}`, textStyle: { ...CHART_TITLE, fontSize: 12 }, left: 0 },
    tooltip: {
      trigger: 'axis',
      ...TIP,
      formatter: params => params.map(p =>
        `${p.marker}${p.seriesName}: ${formatMetricValue(metric, p.value / (metric.includes('Rate') ? 100 : 1))}`
      ).join('<br/>'),
    },
    legend: {
      data: compareProvinces,
      textStyle: { color: '#7A6A58', fontSize: 10 },
      top: 22,
      type: 'scroll',
    },
    grid: { left: 44, right: 12, top: 52, bottom: 22 },
    xAxis: { type: 'category', data: years, axisLabel: { ...CHART_AXIS, fontSize: 9 }, axisLine: CHART_AXIS_LINE },
    yAxis: {
      type: 'value',
      name: yName,
      nameTextStyle: { color: '#7A6A58', fontSize: 10 },
      axisLabel: {
        ...CHART_AXIS,
        formatter: v => metric.includes('Rate') ? v + '%' : v,
      },
      splitLine: CHART_SPLIT,
    },
    series: compareProvinces.map((name, i) => ({
      name,
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 4,
      data: provinceMap.get(name).data
        .filter(d => d.year <= getYearMax())
        .map(d => metricToPercent(metric, d[metric])),
      lineStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length], width: 2 },
      itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
    })),
  }, true);
}

function renderChainChart() {
  const prov = selectedProvince ? provinceMap.get(selectedProvince) : null;
  const years = DATA.meta.years.filter(y => y <= 2025);
  chainChart.setOption({
    backgroundColor: 'transparent',
    title: { text: prov ? `${prov.name} 传导链` : '全国传导链', textStyle: { ...CHART_TITLE, fontSize: 12 }, left: 0 },
    tooltip: { trigger: 'axis', ...TIP },
    legend: { data: ['适龄人口', '高考报名', '本科录取'], textStyle: { color: '#7A6A58', fontSize: 10 }, top: 22 },
    grid: { left: 44, right: 12, top: 52, bottom: 28 },
    xAxis: { type: 'category', data: years, axisLabel: { ...CHART_AXIS, fontSize: 9 }, axisLine: CHART_AXIS_LINE },
    yAxis: { type: 'value', name: '万人', axisLabel: CHART_AXIS, splitLine: CHART_SPLIT },
    series: [
      { name: '适龄人口', type: 'line', smooth: true, data: (prov ? prov.data : DATA.national).filter(d => d.year <= 2025).map(d => d.agePopulation), lineStyle: { color: '#FF9E5C' }, itemStyle: { color: '#FF9E5C' } },
      { name: '高考报名', type: 'line', smooth: true, data: (prov ? prov.data : DATA.national).filter(d => d.year <= 2025).map(d => d.examCount), lineStyle: { color: '#9DCE7E' }, itemStyle: { color: '#9DCE7E' } },
      { name: '本科录取', type: 'line', smooth: true, data: (prov ? prov.data : DATA.national).filter(d => d.year <= 2025).map(d => d.undergraduateAdmitted), lineStyle: { color: '#FFB86C' }, itemStyle: { color: '#FFB86C' } },
    ],
  }, true);
}

function togglePlay() {
  playing = !playing;
  const btn = document.getElementById('btnPlay');
  const maxYear = getYearMax();
  if (playing) {
    btn.textContent = '⏸ 暂停';
    playTimer = setInterval(() => {
      currentYear = currentYear >= maxYear ? 2014 : currentYear + 1;
      document.getElementById('yearSlider').value = currentYear;
      refreshAll();
    }, 1100);
  } else {
    btn.textContent = '▶ 播放';
    clearInterval(playTimer);
  }
}

init();
