/**
 * Gaokao Atlas - 中国新高考时空可视化
 * 3D map3D（含台湾）+ 2D 自动降级 + 多视图联动
 */

import {
  playClickSfx, playDiscoverSfx, playKRMap, playAchieve,
  playCreditsMusic, stopCreditsMusic, playMapBGM, initAudio, setTheme,
} from './audio-manager.js';

const METRIC_LABELS = {
  examCount: '高考报名人数(万)',
  agePopulation: '同年龄段人口(万)',
  universityAdmitted: '大学录取人数(万)',
  undergraduateAdmitted: '本科录取人数(万)',
  participationRate: '高考参与率',
  totalAdmissionRate: '总录取率',
  undergraduateRate: '本科上线率',
  ageUniversityRate: '适龄人口大学升学率',
  ageUndergraduateRate: '适龄人口本科上线率',
  difficultyIndex: '综合难度指数',
};

/* 置信度标签颜色 */
const CONF_STYLES = {
  '官方':   { bg: '#4CAF50', text: '#fff', label: '官方' },
  '估算':   { bg: '#FF9800', text: '#fff', label: '估算' },
  '线性插补': { bg: '#2196F3', text: '#fff', label: '插补' },
  '预测':   { bg: '#9C27B0', text: '#fff', label: '预测' },
};
function confBadge(d) {
  const c = d?.confidence || '官方';
  const s = CONF_STYLES[c] || CONF_STYLES['官方'];
  return `<span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:0.68rem;background:${s.bg};color:${s.text};margin-left:4px">${s.label}</span>`;
}
function confColor(c) {
  return (CONF_STYLES[c] || CONF_STYLES['官方']).bg;
}

const HEIGHT_COLOR_SCALES = [
  '#FFF4CC', '#FFE699', '#FFD966', '#FFBF40', '#FFA726', '#FB8C00', '#EF6C00', '#D84315',
];

const SERIES_COLORS = [
  '#FFA726', '#66BB6A', '#EF5350', '#AB47BC', '#42A5F5',
  '#FF7043', '#8D6E63', '#26A69A', '#5C6BC0', '#D4E157',
  '#EC407A', '#7E57C2', '#29B6F6', '#FFCA28', '#9CCC65',
];

const RATE_METRICS = {
  undergraduateRate: '本科上线率',
  totalAdmissionRate: '总录取率',
  participationRate: '高考参与率',
  ageUndergraduateRate: '适龄本科上线率',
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
  backgroundColor: 'rgba(245, 230, 200, 0.96)',
  borderColor: 'rgba(74, 53, 32, 0.4)',
  borderWidth: 2,
  textStyle: { color: '#3A2A1A', fontSize: 12, fontFamily: 'DM Sans, Noto Serif SC, sans-serif' },
  padding: [10, 14],
  extraCssText: 'box-shadow: inset 0 2px 0 rgba(255,255,255,0.25), inset 0 -3px 0 rgba(0,0,0,0.15), 0 4px 12px rgba(74,53,32,0.2); border-radius: 6px;',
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
let playing = false;
let playTimer = null;
let mapMode = '3d';
let pageView = 'map';
let mapResizeObserver = null;

/* ========== 成就系统 ========== */
const ACHIEVEMENTS = [
  { id: 'first-province',  icon: '🗺️', title: '初探华夏',     desc: '首次选中一个省份' },
  { id: 'ten-provinces',   icon: '🌏', title: '纵览天下',     desc: '选中过10个不同省份' },
  { id: 'all-metrics',     icon: '📊', title: '数据极客',     desc: '切换过所有4种高度指标' },
  { id: 'time-traveler',   icon: '⏳', title: '时光旅者',     desc: '拖动年份滑块遍历5个不同年份' },
  { id: 'quote-collector', icon: '📖', title: '语录收藏家',   desc: '触发所有4种主题的语录' },
  { id: 'trend-seer',      icon: '📈', title: '趋势先知',     desc: '查看趋势图' },
  { id: 'policy-expert',   icon: '📜', title: '政策通',       desc: '访问政策页面' },
  { id: 'all-pages',       icon: '🏆', title: '全域探索',     desc: '访问所有3个子页面' },
  { id: 'hardest-province',icon: '🔥', title: '知难而进',     desc: '发现综合难度最大的省份' },
  { id: 'explore-all',     icon: '🌟', title: '九州尽览',     desc: '探索全部省份' },
  { id: 'credits-viewer',  icon: '🎬', title: '幕后英雄',     desc: '查看创作团队信息' },
  { id: 'half-done',       icon: '⭐', title: '半程勇者',     desc: '完成一半的成就' },
  { id: 'all-done',        icon: '👑', title: '传说缔造者',   desc: '完成所有成就' },
];

/** 非元成就总数 (排除 half-done 和 all-done 自身) */
const TOTAL_REGULAR = ACHIEVEMENTS.filter(a => a.id !== 'half-done' && a.id !== 'all-done').length;

let achievedSet = new Set(JSON.parse(localStorage.getItem('gaokao-achievements') || '[]'));
let _visitedProvinces = new Set(JSON.parse(localStorage.getItem('gaokao-vis-provinces') || '[]'));
let _visitedMetrics = new Set(JSON.parse(localStorage.getItem('gaokao-vis-metrics') || '[]'));
let _visitedYears = new Set(JSON.parse(localStorage.getItem('gaokao-vis-years') || '[]'));
let _visitedPages = new Set(JSON.parse(localStorage.getItem('gaokao-vis-pages') || '[]'));
let _seenQuoteThemes = new Set(JSON.parse(localStorage.getItem('gaokao-quote-themes') || '[]'));
let _entranceComplete = false; // 标记主界面是否已完全进入
let _exploredProvinces = new Set(JSON.parse(localStorage.getItem('gaokao-explored') || '[]'));

function saveAchievements() {
  localStorage.setItem('gaokao-achievements', JSON.stringify([...achievedSet]));
}

function unlockAchievement(id) {
  if (achievedSet.has(id)) return;
  // 探索类成就必须等待主界面完全进入后才触发
  const explorationAchievements = ['all-metrics', 'trend-seer', 'policy-expert', 'all-pages', 'quote-collector'];
  if (explorationAchievements.includes(id) && !_entranceComplete) return;
  const ach = ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return;
  achievedSet.add(id);
  saveAchievements();
  playAchieve(); // 播放真实成就音效文件
  showAchievementToast(ach.icon, ach.title, ach.desc);
  // 检查元成就 (half-done / all-done)
  _checkMetaAchievements();
}

/** 检查元成就: 半程勇者 / 传说缔造者 */
function _checkMetaAchievements() {
  const regularCount = ACHIEVEMENTS
    .filter(a => a.id !== 'half-done' && a.id !== 'all-done')
    .filter(a => achievedSet.has(a.id)).length;
  // 半程勇者: 完成一半非元成就
  if (regularCount >= Math.ceil(TOTAL_REGULAR / 2)) {
    if (!achievedSet.has('half-done')) {
      const ach = ACHIEVEMENTS.find(a => a.id === 'half-done');
      achievedSet.add('half-done');
      saveAchievements();
      playAchieve();
      showAchievementToast(ach.icon, ach.title, ach.desc);
    }
  }
  // 传说缔造者: 完成所有非元成就
  if (regularCount >= TOTAL_REGULAR) {
    if (!achievedSet.has('all-done')) {
      const ach = ACHIEVEMENTS.find(a => a.id === 'all-done');
      achievedSet.add('all-done');
      saveAchievements();
      playAchieve();
      showAchievementToast(ach.icon, ach.title, ach.desc);
    }
  }
}

function _saveTrackingSets() {
  localStorage.setItem('gaokao-vis-provinces', JSON.stringify([..._visitedProvinces]));
  localStorage.setItem('gaokao-vis-metrics', JSON.stringify([..._visitedMetrics]));
  localStorage.setItem('gaokao-vis-years', JSON.stringify([..._visitedYears]));
  localStorage.setItem('gaokao-vis-pages', JSON.stringify([..._visitedPages]));
}

function showAchievementToast(icon, title, desc) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-title">${title}</span><div class="toast-desc">${desc}</div>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

function renderAchievementPanel() {
  const list = document.getElementById('achieveList');
  if (!list) return;
  const unlockedCount = ACHIEVEMENTS.filter(a => achievedSet.has(a.id)).length;
  list.innerHTML = ACHIEVEMENTS.map(a => {
    const unlocked = achievedSet.has(a.id);
    return `<div class="ach-item ${unlocked ? 'unlocked' : 'locked'}">
      <span class="ach-badge">${unlocked ? a.icon : '🔒'}</span>
      <div><span class="ach-name">${a.title}</span><div class="ach-desc">${a.desc}</div></div>
    </div>`;
  }).join('') + `
    <div style="text-align:center;margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.1)">
      <span style="color:var(--muted);font-size:0.75rem">已解锁 ${unlockedCount}/${ACHIEVEMENTS.length}</span>
      <button onclick="__resetAchievements()" style="display:block;margin:8px auto 0;padding:6px 16px;background:rgba(180,60,60,0.3);border:1px solid rgba(180,60,60,0.6);color:#e8a0a0;border-radius:6px;cursor:pointer;font-size:0.75rem;transition:all 0.2s" onmouseover="this.style.background='rgba(180,60,60,0.5)'" onmouseout="this.style.background='rgba(180,60,60,0.3)'">重置成就</button>
    </div>`;
}

/** 重置所有成就与追踪数据 */
function resetAchievements() {
  if (!confirm('确定要重置所有成就吗？\n这将清除所有已解锁的成就和进度记录。')) return;
  achievedSet.clear();
  _visitedProvinces.clear();
  _visitedMetrics.clear();
  _visitedYears.clear();
  _visitedPages.clear();
  _seenQuoteThemes.clear();
  _exploredProvinces.clear();
  _goldBurstTriggered = false;
  localStorage.removeItem('gaokao-achievements');
  localStorage.removeItem('gaokao-vis-provinces');
  localStorage.removeItem('gaokao-vis-metrics');
  localStorage.removeItem('gaokao-vis-years');
  localStorage.removeItem('gaokao-vis-pages');
  localStorage.removeItem('gaokao-quote-themes');
  localStorage.removeItem('gaokao-explored');
  renderAchievementPanel();
  updateExploreCounter();
  updateExploredBtnMarks();
  showAchievementToast('🔄', '成就已重置', '所有成就和进度已清除');
}

function openAchievePanel() {
  renderAchievementPanel();
  const el = document.getElementById('achieveOverlay');
  if (el) el.classList.remove('hidden');
  // 打开面板不播放成就音效，仅在解锁新成就时播放
}

function closeAchievePanel() {
  const el = document.getElementById('achieveOverlay');
  if (el) el.classList.add('hidden');
}

window.__openAchieve = openAchievePanel;
window.__closeAchieve = closeAchievePanel;
window.__resetAchievements = resetAchievements;

/** 检查是否选中了当年难度最大的省份 */
function _checkHardestProvince(clickedName) {
  if (!DATA || !DATA.provinces) return;
  const year = typeof currentYear !== 'undefined' ? currentYear : 2024;
  let maxDiff = -1, hardestName = '';
  for (const p of DATA.provinces) {
    const yd = p.data.find(x => x.year === year);
    const diff = yd?.difficultyIndex ?? 0;
    if (diff > maxDiff) { maxDiff = diff; hardestName = p.name; }
  }
  if (hardestName && clickedName === hardestName) {
    unlockAchievement('hardest-province');
  }
}

/* ========== 音效系统 (已迁移至 audio-manager.js) ========== */

/* ========== 语录系统 ========== */
const QUOTES = [
  // ──── 魔戒 ────
  { text: '所有的金矿都埋在地下，所有的光辉都等待被发掘。', source: '甘道夫 · 魔戒' },
  { text: '即使是渺小的人，也能改变世界的走向。', source: '弗罗多 · 魔戒' },
  { text: '不是所有流浪的人都迷了路。', source: '阿拉贡 · 魔戒' },
  { text: '世间所有的相遇，都是久别重逢。', source: '甘道夫 · 魔戒' },
  { text: '在黑暗中行走，不是为了融入黑暗，而是为了带来光明。', source: '凯兰崔尔 · 魔戒' },
  { text: '真正的勇气不是没有恐惧，而是心怀恐惧依然前行。', source: '山姆 · 魔戒' },
  { text: '有些东西值得争取，有些东西值得守护。', source: '阿拉贡 · 魔戒' },
  { text: '黑暗终将过去，黎明终将到来。', source: '托尔金 · 魔戒' },
  { text: '即使是最小的身影，也能改变未来的方向。', source: '甘道夫 · 魔戒' },
  { text: '世界并不完美，但值得为之奋斗。', source: '托尔金 · 魔戒' },
  { text: '不要急于评判，因为连智者也无法看透所有结局。', source: '甘道夫 · 魔戒' },
  // ──── 明日方舟 ────
  { text: '每一个选择都是一次告别，每一次告别都是一次重生。', source: '明日方舟' },
  { text: '即使前路漫漫，也要相信光的方向。', source: '阿米娅 · 明日方舟' },
  { text: '真正的力量，不在于征服，而在于守护。', source: '明日方舟' },
  { text: '数据是沉默的证人，而我们是它的翻译者。', source: '博士 · 明日方舟' },
  { text: '黎明前的黑暗最浓，但曙光也最亮。', source: '明日方舟' },
  { text: '每一场战斗都有代价，每一次选择都有意义。', source: '博士 · 明日方舟' },
  { text: '我们不是为了胜利而战，而是为了那些无法再战的人而战。', source: '阿米娅 · 明日方舟' },
  { text: '理解他人的痛苦，是改变世界的第一步。', source: '阿米娅 · 明日方舟' },
  { text: '在废墟中种下的花，比花园里的更坚韧。', source: '明日方舟' },
  { text: '历史不会重复，但总会押韵。', source: '凯尔希 · 明日方舟' },
  // ──── Kingdom Rush ────
  { text: '真正的勇者，不在于战胜多少敌人，而在于守护了多少人。', source: 'Kingdom Rush' },
  { text: '每个人都是自己命运的铸造者。', source: 'Kingdom Rush' },
  { text: '最坚固的堡垒，建在信念之上。', source: 'Kingdom Rush' },
  { text: '胜利不属于最强的人，而属于最团结的人。', source: 'Kingdom Rush' },
  { text: '英雄不是天生的，而是在战火中锻造的。', source: 'Kingdom Rush' },
  { text: '守护比征服更需要勇气。', source: 'Kingdom Rush' },
  { text: '真正的力量不在于你拥有什么，而在于你愿意守护什么。', source: 'Kingdom Rush' },
  // ──── DOTA2 ────
  { text: '不要害怕失败，害怕的是不敢开始。', source: 'DOTA2' },
  { text: '高地可以失守，但信念不能崩塌。', source: 'DOTA2' },
  { text: '真正的强者，不是从不失败，而是从不放弃。', source: 'DOTA2' },
  { text: '不要等待机会，要创造机会。', source: 'DOTA2' },
  { text: '逆风的方向，更适合飞翔。', source: 'DOTA2' },
  { text: '每一次失败，都是通往成功的必经之路。', source: 'DOTA2' },
  { text: '数据不会说谎，但解读数据的人可能会。', source: 'DOTA2' },
  { text: '最暗的时刻，恰恰是黎明前。', source: 'DOTA2' },
  // ──── Gaokao Atlas ────
  { text: '用数据说话，让事实发声。', source: 'Gaokao Atlas' },
  { text: '每一个数字背后，都是一个真实的生命。', source: 'Gaokao Atlas' },
  { text: '数据是历史的回声，也是未来的预言。', source: 'Gaokao Atlas' },
  { text: '理解过去，才能看清未来的轮廓。', source: 'Gaokao Atlas' },
  { text: '数据不会说谎，但真相需要被耐心解读。', source: 'Gaokao Atlas' },
];

function getRandomQuote() {
  return QUOTES[Math.floor(Math.random() * QUOTES.length)];
}

/** 获取语录主题（从 source 中提取） */
function getQuoteTheme(source) {
  if (source.includes('魔戒') || source.includes('托尔金') || source.includes('甘道夫') || source.includes('阿拉贡') || source.includes('弗罗多') || source.includes('山姆') || source.includes('索林') || source.includes('凯兰崔尔')) return '魔戒';
  if (source.includes('明日方舟') || source.includes('阿米娅') || source.includes('凯尔希') || source.includes('博士')) return '明日方舟';
  if (source.includes('Kingdom Rush') || source.includes('KR') || source.includes('矮人')) return 'KR';
  if (source.includes('DOTA') || source.includes('刀塔')) return 'DOTA2';
  return '其他';
}

/** 记录语录主题并检查成就 */
function trackQuoteTheme(quote) {
  const theme = getQuoteTheme(quote.source);
  if (theme === '其他') return;
  _seenQuoteThemes.add(theme);
  localStorage.setItem('gaokao-quote-themes', JSON.stringify([..._seenQuoteThemes]));
  if (_seenQuoteThemes.size >= 4) unlockAchievement('quote-collector');
}

/** 进入主界面时的中央语录动画（全屏暗背景 + 大字渐显渐隐） */
function showQuoteOverlay() {
  const q = getRandomQuote();
  trackQuoteTheme(q); // 记录语录主题
  const overlay = document.createElement('div');
  overlay.className = 'quote-center-overlay';
  overlay.innerHTML = `
    <div class="quote-center-bg"></div>
    <div class="quote-center-content">
      <div class="quote-center-text">「${q.text}」</div>
      <div class="quote-center-author">—— ${q.source}</div>
    </div>`;
  document.body.appendChild(overlay);
  // 渐入
  requestAnimationFrame(() => overlay.classList.add('show'));
  // 2.5s 后渐出
  setTimeout(() => {
    overlay.classList.add('fade-out');
    setTimeout(() => overlay.remove(), 1200);
  }, 2500);
}

/** 右侧面板底部语录（低调展示） */
function refreshPanelQuote() {
  const el = document.getElementById('panelQuote');
  if (!el) return;
  const q = getRandomQuote();
  trackQuoteTheme(q); // 记录语录主题
  el.innerHTML = `<span class="pq-text">「${q.text}」</span><span class="pq-src">—— ${q.source}</span>`;
  // 重新触发淡入动画
  el.classList.remove('pq-fade');
  void el.offsetWidth;
  el.classList.add('pq-fade');
}

/* ========== 迷雾探索系统 ========== */
let _goldBurstTriggered = false;

function exploreProvince(name) {
  if (!name || !provinceMap.has(name)) return;
  _exploredProvinces.add(name);
  localStorage.setItem('gaokao-explored', JSON.stringify([..._exploredProvinces]));
  updateExploreCounter();
  updateExploredBtnMarks();
  // 探索全图成就 + 金色粒子爆发
  if (DATA && _exploredProvinces.size >= DATA.provinces.length && !_goldBurstTriggered) {
    _goldBurstTriggered = true;
    triggerGoldBurst();
    unlockAchievement('explore-all');
  }
}

function updateExploreCounter() {
  const el = document.getElementById('exploreCounter');
  if (!el) return;
  const total = DATA ? DATA.provinces.length : 31;
  const explored = _exploredProvinces.size;
  const pct = Math.round((explored / total) * 100);
  el.innerHTML = `
    <div class="ec-label">⚑ 已探索</div>
    <div class="ec-count">${explored} / ${total} 省</div>
    <div class="ec-bar"><div class="ec-fill" style="width:${pct}%"></div></div>`;
}

/** 更新快捷省份按钮的已探索标记 */
function updateExploredBtnMarks() {
  document.querySelectorAll('.qp-btn').forEach(btn => {
    const name = btn.dataset.province;
    if (name && _exploredProvinces.has(name)) {
      btn.classList.add('qp-explored');
    } else {
      btn.classList.remove('qp-explored');
    }
  });
}

/* ========== 菜单系统 ========== */
const MENU_HEIGHT_OPTS = [
  { value: 'examCount', label: '高考报名人数' },
  { value: 'undergraduateAdmitted', label: '本科录取人数' },
  { value: 'universityAdmitted', label: '总录取人数' },
  { value: 'agePopulation', label: '同年龄段人口' },
];
const MENU_RATE_OPTS = [
  { value: 'undergraduateRate', label: '本科上线率' },
  { value: 'totalAdmissionRate', label: '总录取率' },
  { value: 'participationRate', label: '高考参与率' },
  { value: 'ageUndergraduateRate', label: '适龄本科上线率' },
  { value: 'difficultyIndex', label: '综合难度指数' },
];
const MENU_REGION_OPTS = [
  { value: 'all', label: '全部' },
  { value: '东部', label: '东部' },
  { value: '中部', label: '中部' },
  { value: '西部', label: '西部' },
  { value: '东北', label: '东北' },
  { value: '新高考', label: '新高考' },
  { value: '老高考', label: '老高考' },
];

let menuSoundEnabled = true;

function updateMenuDisplay() {
  const hVal = document.getElementById('heightMetric')?.value || 'examCount';
  const rVal = document.getElementById('rateMetric')?.value || 'undergraduateRate';
  const regVal = document.getElementById('regionFilter')?.value || 'all';
  const hEl = document.getElementById('menuHeightVal');
  const rEl = document.getElementById('menuRateVal');
  const regEl = document.getElementById('menuRegionVal');
  if (hEl) hEl.textContent = MENU_HEIGHT_OPTS.find(o => o.value === hVal)?.label || hVal;
  if (rEl) rEl.textContent = MENU_RATE_OPTS.find(o => o.value === rVal)?.label || rVal;
  if (regEl) regEl.textContent = MENU_REGION_OPTS.find(o => o.value === regVal)?.label || regVal;
}

function openMenu() {
  const menu = document.getElementById('gameMenu');
  if (!menu) return;
  menu.classList.remove('hidden');
  menu.style.display = 'flex';
  menu.style.animation = 'none';
  void menu.offsetWidth;
  menu.style.animation = 'menuFadeIn 0.5s ease-out';
  closeOptionOverlay();
  updateMenuDisplay();
  if (menuSoundEnabled) playClickSfx();
}

function closeMenu() {
  const menu = document.getElementById('gameMenu');
  if (!menu) return;
  menu.style.animation = 'menuFadeOut 0.5s ease forwards';
  setTimeout(() => {
    menu.classList.add('hidden');
    menu.style.display = 'none';
  }, 500);
}

function closeOptionOverlay() {
  const overlay = document.getElementById('menuOptionOverlay');
  if (overlay) { overlay.classList.remove('visible'); overlay.innerHTML = ''; }
}

function toggleOption(type, el) {
  if (menuSoundEnabled) playClickSfx();
  const overlay = document.getElementById('menuOptionOverlay');
  if (!overlay) return;
  // 如果已显示且点击的是同一类型，则关闭
  if (overlay.classList.contains('visible') && overlay.dataset.type === type) {
    closeOptionOverlay(); return;
  }
  const opts = type === 'height' ? MENU_HEIGHT_OPTS : type === 'rate' ? MENU_RATE_OPTS : MENU_REGION_OPTS;
  const selId = type === 'height' ? 'heightMetric' : type === 'rate' ? 'rateMetric' : 'regionFilter';
  const current = document.getElementById(selId)?.value;
  overlay.dataset.type = type;
  overlay.innerHTML = '<div class="menu-option-list">' +
    opts.map(o => `<div class="menu-option-item${o.value === current ? ' selected' : ''}" data-value="${o.value}">${o.label}</div>`).join('') +
    '</div>';
  // 定位下拉菜单到菜单项右侧（game-menu 是 fixed; inset: 0，所以用视口坐标）
  if (el) {
    const itemRect = el.getBoundingClientRect();
    if (itemRect) {
      // 边界检测：右侧空间不足时改为左侧显示
      const overlayWidth = 200; // 预估最大宽度
      const viewportW = window.innerWidth;
      if (itemRect.right + overlayWidth + 16 > viewportW) {
        // 左侧显示：overlay 右边缘对齐 item 左边缘
        overlay.style.left = 'auto';
        overlay.style.right = (viewportW - itemRect.left + 8) + 'px';
      } else {
        // 右侧显示：overlay 左边缘在 item 右边缘 + 8px
        overlay.style.left = (itemRect.right + 8) + 'px';
        overlay.style.right = 'auto';
      }
      // 边界检测：底部溢出时向上偏移
      const overlayHeight = opts.length * 40 + 12;
      const viewportH = window.innerHeight;
      if (itemRect.top + overlayHeight > viewportH - 20) {
        overlay.style.top = Math.max(8, itemRect.top - overlayHeight + itemRect.height) + 'px';
      } else {
        overlay.style.top = itemRect.top + 'px';
      }
    }
  }
  overlay.querySelectorAll('.menu-option-item').forEach(item => {
    item.addEventListener('click', () => {
      const sel = document.getElementById(selId);
      if (sel) { sel.value = item.dataset.value; sel.dispatchEvent(new Event('change')); }
      if (menuSoundEnabled) playClickSfx();
      closeOptionOverlay();
      updateMenuDisplay();
    });
  });
  overlay.classList.add('visible');
}

function cycleRegion(el) {
  toggleOption('region', el);
}

function startExploration() {
  closeOptionOverlay();
  closeMenu();
  if (menuSoundEnabled) playClickSfx();

  // 呼吸过渡: 渐黑 → 语录浮现 → 渐亮
  const overlay = document.getElementById('breathOverlay');
  const app = document.getElementById('app');
  if (overlay) {
    overlay.classList.add('breath-in');
    setTimeout(() => {
      app.classList.remove('hidden');
      app.classList.add('app-ready', 'app-unfurl');
      refreshAll();
      scheduleMapResize();
      // 等待布局稳定后重新调整所有图表尺寸 (修复首次进入时趋势图宽度异常)
      requestAnimationFrame(() => {
        [trendChart, rankChart, histChart, boxChart, radarChart, compareChart, yoyChart, chainChart].forEach(c => c?.resize());
      });
      setTimeout(() => {
        [trendChart, rankChart, histChart, boxChart, radarChart, compareChart, yoyChart, chainChart].forEach(c => c?.resize());
        renderSideCharts();
      }, 120);
      // 语录在较黑时浮现
      setTimeout(showQuoteOverlay, 300);
      setTimeout(() => {
        overlay.classList.remove('breath-in');
        overlay.classList.add('breath-out');
        setTimeout(() => overlay.classList.remove('breath-out'), 1500);
        // 标记主界面已完全进入，触发探索类成就检查
        _entranceComplete = true;
        if (pageView === 'policy') unlockAchievement('policy-expert');
        if (_visitedPages.size >= 3) unlockAchievement('all-pages');
        // 重新检查数据极客和趋势先知（如果之前已满足条件但未触发）
        if (_visitedMetrics.size >= 4) unlockAchievement('all-metrics');
      }, 1200);
    }, 1000);
  } else {
    app.classList.remove('hidden');
    app.classList.add('app-ready');
    refreshAll();
    scheduleMapResize();
    // 等待布局稳定后重新调整图表尺寸
    requestAnimationFrame(() => {
      [trendChart, rankChart, histChart, boxChart, radarChart, compareChart, yoyChart, chainChart].forEach(c => c?.resize());
    });
    // 无动画直接标记进入完成
    _entranceComplete = true;
    if (pageView === 'policy') unlockAchievement('policy-expert');
    if (_visitedPages.size >= 3) unlockAchievement('all-pages');
    if (_visitedMetrics.size >= 4) unlockAchievement('all-metrics');
  }
}

// 暴露给 HTML onclick 调用
window.__menu = { openMenu, closeMenu, toggleOption, cycleRegion, startExploration };

/* ========== 感谢名单 (角落按钮 + 确认弹窗) ========== */
function showCredits() {
  const el = document.getElementById('creditsOverlay');
  if (!el) return;
  el.classList.remove('hidden');
  const scroll = el.querySelector('.credits-scroll');
  if (scroll) scroll.classList.add('active');
  playCreditsMusic();
  // 成就: 幕后英雄
  unlockAchievement('credits-viewer');
}

function closeCredits() {
  const el = document.getElementById('creditsOverlay');
  if (!el) return;
  el.classList.add('hidden');
  const scroll = el.querySelector('.credits-scroll');
  if (scroll) scroll.classList.remove('active');
  stopCreditsMusic();
  // 显示角落按钮
  const cornerBtn = document.getElementById('creditsCornerBtn');
  if (cornerBtn) cornerBtn.classList.remove('hidden');
  localStorage.setItem('gaokao-credits-shown', '1');
}

function showTeamPopup() {
  const el = document.getElementById('teamPopup');
  if (!el) return;
  el.classList.remove('hidden');
}

function hideTeamPopup() {
  const el = document.getElementById('teamPopup');
  if (el) el.classList.add('hidden');
}

function onTeamYes() {
  hideTeamPopup();
  showCredits();
}

function onTeamNo() {
  hideTeamPopup();
  // 显示角落按钮，不再自动弹窗
  const cornerBtn = document.getElementById('creditsCornerBtn');
  if (cornerBtn) cornerBtn.classList.remove('hidden');
  localStorage.setItem('gaokao-credits-shown', '1');
}

function showCornerBtn() {
  const cornerBtn = document.getElementById('creditsCornerBtn');
  if (cornerBtn) cornerBtn.classList.remove('hidden');
}

// 暴露给 HTML onclick
window.__showCredits = showCredits;
window.__closeCredits = closeCredits;
window.__hideTeamPopup = hideTeamPopup;
window.__onTeamYes = onTeamYes;
window.__onTeamNo = onTeamNo;
window.__showTeamPopup = showTeamPopup;

/** 各子页面专属能力划分 */
const PAGE_CONFIG = {
  map: {
    yearMax: 2026,
    defaultTab: 'detail',
    tabs: ['detail', 'rank', 'radar'],
    legendHint: '颜色与 3D 高度均绑定「高度指标」· 仅历史实际数据',
  },
  trends: {
    yearMax: 2026,
    defaultTab: 'trend',
    tabs: ['trend', 'rank', 'radar'],
    legendHint: '颜色随高度指标变化 · 仅历史实际数据',
  },
  policy: {
    yearMax: 2026,
    defaultTab: 'policy',
    tabs: ['policy', 'chain', 'detail', 'rank'],
    legendHint: '颜色随高度指标变化 · 点击底部政策节点查看政策解读',
  },
};

const TAB_PAGES = {
  detail: ['map', 'policy'],
  trend: ['trends'],
  rank: ['map', 'trends', 'policy'],
  radar: ['map', 'trends'],
  chain: ['policy'],
  policy: ['policy'],
};

const provinceMap = new Map();

function getYearMax() {
  return PAGE_CONFIG[pageView]?.yearMax ?? 2026;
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

/* ========== 全局 Canvas 粒子系统 ========== */
let _particleCtx = null;
let _particles = [];
let _particleCanvas = null;

function initParticleCanvas() {
  _particleCanvas = document.createElement('canvas');
  _particleCanvas.id = 'particleCanvas';
  document.body.appendChild(_particleCanvas);
  _particleCtx = _particleCanvas.getContext('2d');
  const COUNT = 25;

  function resize() {
    _particleCanvas.width = window.innerWidth;
    _particleCanvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  for (let i = 0; i < COUNT; i++) {
    _particles.push(createAmbientParticle());
  }

  function draw() {
    _particleCtx.clearRect(0, 0, _particleCanvas.width, _particleCanvas.height);
    for (let i = _particles.length - 1; i >= 0; i--) {
      const p = _particles[i];
      _particleCtx.beginPath();
      _particleCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      _particleCtx.fillStyle = `hsla(${p.hue}, ${p.sat || 60}%, ${p.light || 65}%, ${p.alpha})`;
      _particleCtx.fill();
      p.x += p.dx;
      p.y += p.dy;
      p.alpha += (Math.random() - 0.5) * 0.02;
      p.alpha = Math.max(p.minAlpha || 0.05, Math.min(p.maxAlpha || 0.5, p.alpha));
      // 衰减爆发粒子
      if (p.burst) {
        p.dx *= 0.98;
        p.dy *= 0.98;
        p.alpha -= 0.003;
        if (p.alpha <= 0.01) { _particles.splice(i, 1); continue; }
      }
      if (p.y < -10) { p.y = _particleCanvas.height + 10; p.x = Math.random() * _particleCanvas.width; }
      if (p.x < -10 || p.x > _particleCanvas.width + 10) p.x = Math.random() * _particleCanvas.width;
    }
    requestAnimationFrame(draw);
  }
  draw();
}

function createAmbientParticle() {
  return {
    x: Math.random() * (_particleCanvas?.width || 800),
    y: Math.random() * (_particleCanvas?.height || 600),
    r: 1 + Math.random() * 2,
    dx: (Math.random() - 0.5) * 0.3,
    dy: -0.2 - Math.random() * 0.5,
    alpha: 0.15 + Math.random() * 0.35,
    hue: 25 + Math.random() * 30,
  };
}

/** 金色粒子爆发 (探索全图时触发) */
function triggerGoldBurst() {
  if (!_particleCanvas || !_particleCtx) return;
  const cx = _particleCanvas.width / 2;
  const cy = _particleCanvas.height / 2;
  const BURST_COUNT = 80;
  for (let i = 0; i < BURST_COUNT; i++) {
    const angle = (Math.PI * 2 / BURST_COUNT) * i + (Math.random() - 0.5) * 0.5;
    const speed = 2 + Math.random() * 5;
    _particles.push({
      x: cx, y: cy,
      r: 1.5 + Math.random() * 3,
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      alpha: 0.8 + Math.random() * 0.2,
      hue: 40 + Math.random() * 15,
      sat: 85, light: 65,
      minAlpha: 0, maxAlpha: 1,
      burst: true,
    });
  }
  // 屏幕闪光效果
  const flash = document.createElement('div');
  flash.className = 'gold-flash';
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 1200);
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
    // 不直接显示 app，等待菜单确认
    updateMenuDisplay();

    // 数据置信度说明
    if (DATA.meta.dataNotice) {
      const noticeEl = document.createElement('div');
      noticeEl.className = 'data-notice';
      noticeEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">
        <strong style="font-size:0.72rem">数据置信度:</strong>
        ${Object.entries(CONF_STYLES).map(([k, v]) => `<span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:0.68rem;background:${v.bg};color:${v.text}">${v.label}</span>`).join('')}
        <span style="font-size:0.65rem;color:var(--muted);margin-left:4px">${DATA.meta.dataNotice}</span>
      </span>`;
      document.body.appendChild(noticeEl);
    }
    await waitFrames(2);

    if (!canWebGL()) mapMode = '2d';
    updateModeBadge();
    applyPageView();
    // 地图渲染延迟到 startExploration() 调用时

    // 音频: 先加载 manifest, 再直接播放地图音乐 (新页面旧音频已销毁，无需渐弱)
    initAudio();
    setTheme().then(() => playMapBGM());

    // 首页返回链接: 设置音频状态为生命流
    document.querySelectorAll('[data-nav="index.html"]').forEach(link => {
      link.addEventListener('click', () => {
        localStorage.setItem('gaokao-audio-state', 'back-to-home');
      });
    });

    // KR胜利音乐逻辑已移入 activateTab() 内部

    // 成就: 页面访问追踪（仅累加，解锁延迟到 startExploration 后）
    _visitedPages.add(pageView);
    _saveTrackingSets();

    // 感谢名单: 直接显示角落按钮
    showCornerBtn();

    // 全局粒子系统
    initParticleCanvas();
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
  if (value == null) return '<span style="color:#9E9E9E;font-size:0.75rem">数据暂缺</span>';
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

  // 成就触发: 趋势先知
  if (tabName === 'trend') unlockAchievement('trend-seer');

  // 展开按钮仅对政策解读Tab可见
  const expandBtn = document.getElementById('btnPolicyExpand');
  if (expandBtn) {
    expandBtn.style.display = (tabName === 'policy') ? '' : 'none';
    // 切换到非政策Tab时自动收起展开
    if (tabName !== 'policy') {
      const ws = document.querySelector('.workspace');
      if (ws && ws.classList.contains('workspace--policy-expanded')) {
        ws.classList.remove('workspace--policy-expanded');
        expandBtn.textContent = '⛶ 展开';
      }
    }
  }

  setTimeout(() => {
    [trendChart, rankChart, histChart, boxChart, radarChart, compareChart, yoyChart, chainChart].forEach(c => c?.resize());
    renderSideCharts();
  }, 40);
}

function applyPageView() {
  const cfg = PAGE_CONFIG[pageView] || PAGE_CONFIG.map;
  const pageTitle = document.getElementById('pageTitle');
  const titles = { map: '各省高考人数分布', trends: '高考趋势分析', policy: '教育改革政策影响' };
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

  const btnCompare = document.getElementById('btnCompare');
  if (btnCompare) btnCompare.hidden = pageView === 'policy';

  const btnRank = document.getElementById('btnRank');
  if (btnRank) btnRank.hidden = false;

  const eventRow = document.querySelector('.event-row');
  if (eventRow) eventRow.hidden = pageView !== 'policy';

  const comparePanel = document.getElementById('comparePanel');
  if (comparePanel && pageView === 'policy') comparePanel.hidden = true;

  updateLegendHint();
  activateTab(cfg.defaultTab);

  if (pageView === 'policy') {
    renderPolicyCards();
  }
}

function updateLegendHint() {
  const hint = document.querySelector('.legend-hint');
  const cfg = PAGE_CONFIG[pageView];
  if (hint && cfg) hint.textContent = cfg.legendHint;
}

const CAT_STYLES = {
  '考试改革': { color: '#E88B3A', icon: '📝' },
  '招生扩缩': { color: '#6BBF6B', icon: '📈' },
  '人口因素': { color: '#5B9BD5', icon: '👥' },
  '特殊事件': { color: '#C06060', icon: '⚠️' },
};
function renderPolicyCards() {
  const el = document.getElementById('policyCards');
  if (!el || !DATA) return;
  const events = DATA.policyEvents;
  el.innerHTML = events.map((ev, i) => {
    const cat = CAT_STYLES[ev.category] || { color: '#999', icon: '📋' };
    const ev_data = ev.dataEvidence || {};
    const provChips = (ev.affectedProvinces || []).map(p =>
      `<button class="policy-province-chip" data-province="${p}">${p}</button>`
    ).join('');
    const evidenceHtml = ev_data.metric ? `
      <div class="policy-evidence">
        <span class="ev-label">${ev_data.label || ''}</span>
        <span class="ev-before">${ev_data.before}</span>
        <span class="ev-arrow">→</span>
        <span class="ev-after">${ev_data.after}</span>
        <span class="ev-highlight" style="background:${cat.color}22;color:${cat.color}">${ev_data.highlight}</span>
      </div>` : '';
    return `
    <div class="policy-card" data-year="${ev.year}" id="policyCard_${i}">
      <div class="policy-card-header">
        <span class="policy-year-badge">${ev.year}</span>
        <span class="policy-category-tag" style="background:${cat.color}18;color:${cat.color};border:1px solid ${cat.color}44">${cat.icon} ${ev.category}</span>
      </div>
      <h4 class="policy-card-title">${ev.title}</h4>
      <p class="policy-card-desc">${ev.desc}</p>
      ${ev.impact ? `<div class="policy-impact"><strong>数据影响：</strong>${ev.impact}</div>` : ''}
      ${evidenceHtml}
      ${provChips ? `<div class="policy-provinces">${provChips}</div>` : ''}
      ${ev.analysis ? `<details class="policy-analysis"><summary>展开分析</summary><p>${ev.analysis}</p></details>` : ''}
    </div>`;
  }).join('');
  // 绑定省份跳转
  el.querySelectorAll('.policy-province-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.province;
      if (provinceMap.has(name)) {
        selectedProvince = name;
        updateProvinceDetail(name);
        renderSideCharts();
        activateTab('detail');
        highlightQuickProvinceBtn(name);
      }
    });
  });
}

function initEvents() {
  document.getElementById('yearSlider').addEventListener('input', e => {
    currentYear = clampYear(+e.target.value);
    e.target.value = currentYear;
    showYearBubble(currentYear);
    // 时间轴齿轮增强: 拖动时显示齿轮转动
    const bar = e.target.closest('.timeline-bar');
    if (bar) {
      bar.classList.add('scrubbing');
      bar.style.setProperty('--gear-angle', ((currentYear - 2014) * 30) + 'deg');
      clearTimeout(bar._scrubTimer);
      bar._scrubTimer = setTimeout(() => bar.classList.remove('scrubbing'), 300);
    }
    // 成就: 时光旅者
    _visitedYears.add(currentYear);
    if (_visitedYears.size >= 5) unlockAchievement('time-traveler');
    _saveTrackingSets();
    refreshAll();
  });
  document.getElementById('heightMetric').addEventListener('change', () => {
    // 成就: 数据极客
    _visitedMetrics.add(getHeightMetric());
    if (_visitedMetrics.size >= 4) unlockAchievement('all-metrics');
    _saveTrackingSets();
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

  /* 政策解读面板展开/收起 */
  const expandBtn = document.getElementById('btnPolicyExpand');
  if (expandBtn) {
    let _expanded = false;
    expandBtn.addEventListener('click', () => {
      _expanded = !_expanded;
      const ws = document.querySelector('.workspace');
      if (ws) ws.classList.toggle('workspace--policy-expanded', _expanded);
      expandBtn.textContent = _expanded ? '⛶ 收起' : '⛶ 展开';
    });
  }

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
    // 高亮快捷按钮
    highlightQuickProvinceBtn(name);
    // 迷雾探索: 点击探索新省份
    exploreProvince(selectedProvince);
    // 发现领地税效
    if (selectedProvince) playDiscoverSfx();
    // 3D 选中反馈: 高度提升 + 金色边框 (通过 renderMap 重新构建样式)
    renderMap();
    // 成就: 初探华夏 + 纵览天下
    if (selectedProvince) {
      _visitedProvinces.add(selectedProvince);
      unlockAchievement('first-province');
      if (_visitedProvinces.size >= 10) unlockAchievement('ten-provinces');
      // 成就: 知难而进 (发现难度最大的省份)
      _checkHardestProvince(selectedProvince);
    }
    _saveTrackingSets();
  });

  // 快捷省份按钮
  document.querySelectorAll('.qp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.province;
      if (!provinceMap.has(name)) {
        // 香港/澳门无数据
        updateProvinceDetail(PROVINCE_GEO_NAMES[name] || name);
        selectedProvince = null;
        renderSideCharts();
        highlightQuickProvinceBtn(name);
        return;
      }
      selectedProvince = name;
      updateProvinceDetail(PROVINCE_GEO_NAMES[name] || name);
      renderSideCharts();
      highlightQuickProvinceBtn(name);
      // 发现领地税效
      playDiscoverSfx();
      // 迷雾探索
      exploreProvince(name);
      // 3D 选中反馈
      renderMap();
      // 成就: 初探华夏 + 纵览天下
      _visitedProvinces.add(name);
      unlockAchievement('first-province');
      if (_visitedProvinces.size >= 10) unlockAchievement('ten-provinces');
      // 成就: 知难而进
      _checkHardestProvince(name);
      _saveTrackingSets();
    });
  });

  // 全国统计卡片点击：返回全国视图
  const nationalCard = document.getElementById('nationalCard');
  if (nationalCard) {
    nationalCard.style.cursor = 'pointer';
    nationalCard.addEventListener('click', () => {
      selectedProvince = null;
      compareProvinces = [];
      updateProvinceDetail();
      renderSideCharts();
      renderMap();
      highlightQuickProvinceBtn(null);
      if (menuSoundEnabled) playClickSfx();
    });
  }
}

function highlightQuickProvinceBtn(activeName) {
  document.querySelectorAll('.qp-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.province === activeName);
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
      // 切换到政策解读Tab并高亮对应卡片
      activateTab('policy');
      const cardId = `policyCard_${DATA.policyEvents.indexOf(ev)}`;
      const card = document.getElementById(cardId);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('highlight');
        setTimeout(() => card.classList.remove('highlight'), 2000);
      }
    });
    box.appendChild(el);
  });
}

function getFilteredProvinces() {
  const region = document.getElementById('regionFilter').value;
  if (region === 'all') return DATA.provinces;
  if (region === '新高考') {
    return DATA.provinces.filter(p => p.reformYear && p.reformYear <= currentYear);
  }
  if (region === '老高考') {
    return DATA.provinces.filter(p => !p.reformYear || p.reformYear > currentYear);
  }
  return DATA.provinces.filter(p => p.region === region);
}

function getYearData(province, year) {
  return province.data.find(d => d.year === year);
}

function formatRate(v) {
  if (v == null) return '<span style="color:#9E9E9E;font-size:0.75rem">数据暂缺</span>';
  return (v * 100).toFixed(1) + '%';
}

function formatNum(v, d = 1) {
  if (v == null) return '<span style="color:#9E9E9E;font-size:0.75rem">数据暂缺</span>';
  return (+v).toFixed(d);
}

function getMetricValue(rec, metric) {
  return rec?.[metric];
}

function buildRegionStyles() {
  const heightMetric = getHeightMetric();
  const regionFilter = document.getElementById('regionFilter').value;
  const isReformFilter = regionFilter === '新高考' || regionFilter === '老高考';
  
  // 新高考/老高考模式：显示所有省份，但区分匹配/不匹配
  // 地理区域模式：只显示匹配的省份
  const provinces = isReformFilter ? DATA.provinces : getFilteredProvinces();
  
  // 计算颜色范围时，只基于"活跃"省份
  const activeProvinces = getFilteredProvinces();
  const heightVals = activeProvinces.map(p => getMetricValue(getYearData(p, currentYear), heightMetric)).filter(v => v != null);
  const hMin = Math.min(...heightVals), hMax = Math.max(...heightVals, 1);

  const sorted = [...activeProvinces].sort((a, b) =>
    getMetricValue(getYearData(b, currentYear), getRateMetric()) -
    getMetricValue(getYearData(a, currentYear), getRateMetric()));
  const top5 = new Set(sorted.slice(0, 5).map(p => p.name));
  const bottom5 = new Set(sorted.slice(-5).map(p => p.name));

  return provinces.map(p => {
    const d = getYearData(p, currentYear);
    const hVal = getMetricValue(d, heightMetric) ?? 0;
    const ratio = hMax > hMin ? (hVal - hMin) / (hMax - hMin) : 0.5;
    
    // 判断是否为"活跃"省份（匹配当前筛选）
    const isActive = activeProvinces.includes(p);
    
    // 迷雾探索: 未探索省份使用暗色低透明度
    const isExplored = _exploredProvinces.has(p.name);
    if (isActive && !isExplored && _entranceComplete) {
      return {
        name: PROVINCE_GEO_NAMES[p.name],
        height: 0.4,
        value: hVal,
        itemStyle: {
          color: '#2a2018',
          opacity: 0.3,
          borderColor: 'rgba(80,60,40,0.2)',
          borderWidth: 0.2,
          borderType: 'solid',
        },
      };
    }

    // 非活跃省份用灰色，低透明度
    if (!isActive) {
      return {
        name: PROVINCE_GEO_NAMES[p.name],
        height: 0.6 + (hVal / hMax) * 9,
        value: hVal,
        itemStyle: {
          color: '#C8C0B8',  // 淡灰色
          opacity: 0.35,
          borderColor: 'rgba(160, 100, 50, 0.15)',
          borderWidth: 0.3,
          borderType: 'solid',
        },
      };
    }
    
    const color = heightToColor(ratio);
    let opacity = d?.isPredicted ? 0.55 : (d?.confidence === '线性插补' || d?.confidence === '估算') ? 0.72 : 0.96;
    if (rankMode) {
      opacity = top5.has(p.name) ? 1 : bottom5.has(p.name) ? 0.92 : 0.15;
    }
    const bdrColor = d?.isPredicted ? '#9C27B0' : d?.confidence === '线性插补' ? '#2196F3' : d?.confidence === '估算' ? '#FF9800' : 'rgba(160, 100, 50, 0.22)';
    // 选中省份特殊高亮: 金色边框 + 高度提升
    const isSelected = p.name === selectedProvince;
    const selHeight = isSelected ? 1.8 : 1;
    const selBdrColor = isSelected ? '#FFD700' : bdrColor;
    const selBdrWidth = isSelected ? 2.0 : (d?.isPredicted ? 1.0 : d?.confidence === '线性插补' ? 0.7 : 0.35);

    return {
      name: PROVINCE_GEO_NAMES[p.name],
      height: (0.6 + (hVal / hMax) * 9) * selHeight,
      value: hVal,
      itemStyle: {
        color,
        opacity,
        borderColor: selBdrColor,
        borderWidth: selBdrWidth,
        borderType: d?.isPredicted ? 'dashed' : 'solid',
        ...(isSelected ? { shadowColor: 'rgba(255,215,0,0.5)', shadowBlur: 12 } : {}),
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
  
  // 新高考/老高考状态提示
  const regionFilter = document.getElementById('regionFilter').value;
  let reformHint = '';
  if (regionFilter === '新高考' || regionFilter === '老高考') {
    const reformYear = prov.reformYear;
    if (reformYear && reformYear <= currentYear) {
      reformHint = `<br/><span style="color:#4CAF50;font-size:0.75rem">✓ 新高考 (${reformYear}年启动)</span>`;
    } else if (reformYear) {
      reformHint = `<br/><span style="color:#FF9800;font-size:0.75rem">○ 新高考 (${reformYear}年启动，当前仍为老高考)</span>`;
    } else {
      reformHint = `<br/><span style="color:#9E9E9E;font-size:0.75rem">○ 老高考 (尚未改革，数据仅供参考)</span>`;
    }
  }
  
  return `<strong>${provName}</strong> ${currentYear}${confBadge(d)}<br/>
    ${hLabel}: ${hm.includes('Rate') ? formatRate(hVal) : formatNum(hVal)}<br/>
    高考报名: ${formatNum(d.examCount)}万<br/>
    本科上线率: ${formatRate(d.undergraduateRate)} · 参与率: ${formatRate(d.participationRate)}<br/>
    难度: ${formatNum(d.difficultyIndex, 3)}${reformHint}${d.source ? `<br/><span style="color:#9A8A78;font-size:0.7rem">来源: ${d.source}</span>` : ''}`;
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
      }, true);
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

/* ========== 数据驱动烛火氛围 ========== */
function getNationalTension() {
  if (!DATA || !DATA.national) return 0.5;
  const nat = DATA.national.find(n => n.year === currentYear);
  if (!nat) return 0.5;
  // 报名人数越多 + 本科上线率越低 = 压力越大
  const examNorm = Math.max(0, Math.min(1, (nat.examCount - 900) / (1400 - 900)));
  const rateNorm = 1 - (nat.undergraduateRate || 0.4);
  return Math.max(0, Math.min(1, examNorm * 0.6 + rateNorm * 0.4));
}

function updateAmbience() {
  const tension = getNationalTension();
  // 高压力: 烛火动画加速 (duration * 0.6); 低压力: 更平缓 (duration * 1.3)
  const speedFactor = 1.3 - tension * 0.7; // tension=0 → 1.3, tension=1 → 0.6
  const candleA = document.querySelector('.candle-a');
  const candleB = document.querySelector('.candle-b');
  const candleC = document.querySelector('.candle-c');
  if (candleA) candleA.style.animationDuration = (9.7 * speedFactor).toFixed(1) + 's';
  if (candleB) candleB.style.animationDuration = (6.1 * speedFactor).toFixed(1) + 's';
  if (candleC) candleC.style.animationDuration = (3.7 * speedFactor).toFixed(1) + 's';
  // 高压力时烛火更亮，低压力时更暗
  const glow = document.querySelector('.candle-glow');
  if (glow) glow.style.opacity = (0.6 + tension * 0.4).toFixed(2);
}

function refreshAll() {
  document.getElementById('yearDisplay').textContent = currentYear;
  const nat = DATA.national.find(n => n.year === currentYear);
  const card = document.getElementById('nationalCard');
  if (nat) {
    countUp(document.getElementById('nationalExam'), nat.examCount);
    document.getElementById('nationalSub').textContent =
      `报名 ${formatNum(nat.examCount, 0)}万 · 本科上线率 ${formatRate(nat.undergraduateRate)} · ${nat.isPredicted ? '预测' : '实际'}`;
    card.classList.toggle('predicted', nat.isPredicted);
  }
  renderMap();
  updateProvinceDetail();
  renderSideCharts();
  updateExploreCounter();
  updateExploredBtnMarks();
  updateAmbience();
}

/* ========== 省份卷轴档案 ========== */
const PROVINCE_LORE = {
  北京: { icon: '🏯', tag: '教育高地', lore: '首都名校林立，本科上线率长期位居前列，教育资源集中。', quote: '帝都风华，文脉千年。' },
  天津: { icon: '⛩️', tag: '直辖市', lore: '紧邻首都，教育资源优越，考生规模小而精。', quote: '津门故里，学风浓厚。' },
  河北: { icon: '🏰', tag: '高考大省', lore: '衡水模式发源地，考生规模庞大，竞争极为激烈。', quote: '燕赵多慷慨悲歌之士。' },
  山西: { icon: '🏔️', tag: '中部崛起', lore: '晋地学子苦读不辜，近年来本科上线率稳步提升。', quote: '表里山河，蕴秀吐芳。' },
  内蒙古: { icon: '🐎', tag: '边疆教育', lore: '草原儿女志存高远，蒙授汉语双语教育并行。', quote: '敢勒马长嘶，敢问苍茫。' },
  辽宁: { icon: '⚓', tag: '东北老工业', lore: '工业基地转型中，教育资源丰富，考生规模平稳。', quote: '辽沈大地，重焕生机。' },
  吉林: { icon: '❄️', tag: '东北教育', lore: '黑土地上的求知者，高考参与率较高。', quote: '白山黑水，书声琅琅。' },
  黑龙江: { icon: '🌲', tag: '东北教育', lore: '最北省份，考生规模受人口外流影响逐步下降。', quote: '冰城学子，志向高远。' },
  上海: { icon: '🏙️', tag: '教育高地', lore: '新高考改革先行者，本科上线率全国领先。', quote: '海纳百川，有容乃大。' },
  江苏: { icon: '📚', tag: '教育强省', lore: '自古文教昌盛，高考难度曾经全国最高，素有“地狱模式”之称。', quote: '江南才子甲天下。' },
  浙江: { icon: '🌊', tag: '新高考先锋', lore: '全国首批新高考改革试点，7选3模式开创先河。', quote: '浙江精神，敢为人先。' },
  安徽: { icon: '🖌️', tag: '中部崛起', lore: '徽派文化发源地，毛坦厂中学闻名全国。', quote: '徽骆驼精神，苦读成才。' },
  福建: { icon: '⛵', tag: '沿海教育', lore: '海上丝绸之路起点，考生规模中等偏上。', quote: '爱拼才会赢。' },
  江西: { icon: '🏞️', tag: '中部崛起', lore: '红色革命老区，教育资源相对有限，学子奋发图强。', quote: '赣鄱大地，红色传承。' },
  山东: { icon: '⛰️', tag: '高考大省', lore: '孔孟之乡，重教传统深厚，考生规模全国前列。', quote: '学而不厌，诲人不倦。' },
  河南: { icon: '🏛️', tag: '高考大省', lore: '考生人数全国第一，千军万马过独木桥的典型代表。', quote: '中原大地，英才辈出。' },
  湖北: { icon: '🌉', tag: '教育强省', lore: '九省通衢，高校云集，黄冈密卷闻名全国。', quote: '天上九头鸟，地下湖北佬。' },
  湖南: { icon: '🌶️', tag: '教育强省', lore: '湘人敢为人先，长郡雅礼名校辈出。', quote: '惟楚有材，于斯为盛。' },
  广东: { icon: '🌺', tag: '人口大省', lore: '经济第一省，考生规模庞大，外来人口子女教育需求旺盛。', quote: '敢为天下先。' },
  广西: { icon: '🌿', tag: '西部地区', lore: '少数民族自治区，教育资源待均衡，学子勤奋刻苦。', quote: '桂地多才俊。' },
  海南: { icon: '🏖️', tag: '新兴教育', lore: '自贸港建设中，人才引进带动教育水平提升。', quote: '海角天涯，志在四方。' },
  重庆: { icon: '🌆', tag: '直辖市', lore: '山城学子，新高考改革后教育格局重塑。', quote: '巴山蜀水，灵秀所钟。' },
  四川: { icon: '🐼', tag: '人口大省', lore: '天府之国，考生规模全国前列，竞争激烈。', quote: '蜀道难，学子更难。' },
  贵州: { icon: '🏔️', tag: '西部地区', lore: '脱贫攻坚主战场，教育扶贫成效显著。', quote: '山旮昇里飞出金凤凰。' },
  云南: { icon: '🌸', tag: '西部地区', lore: '多民族聚居，教育资源逐步改善。', quote: '彩云之南，梦想起飞。' },
  西藏: { icon: '🏔️', tag: '边疆教育', lore: '海拔最高省份，考生规模最小，教育援藏持续推进。', quote: '雪山下的求学之路。' },
  陕西: { icon: '🏺', tag: '教育强省', lore: '古都长安，高校众多，教育底蕴深厚。', quote: '长安一片月，万户捣衣声。' },
  甘肃: { icon: '🏜️', tag: '西部地区', lore: '丝路重镇，教育资源相对有限，学子奋发向上。', quote: '大漠孤烟，书声不缀。' },
  青海: { icon: '🏔️', tag: '西部地区', lore: '高原省份，考生规模小，教育援建持续推进。', quote: '高原之上，仰望星空。' },
  宁夏: { icon: '🌾', tag: '西部地区', lore: '塞上江南，考生规模小而教育投入持续增长。', quote: '宁寂之地，宁静致远。' },
  新疆: { icon: '🕌', tag: '边疆教育', lore: '最大省份，多民族教育并行，内高班政策惠泽学子。', quote: '天山南北，书声共鸣。' },
  台湾: { icon: '🏝️', tag: '待统一', lore: '宝岛台湾，教育体系自成一体。', quote: '一水之隔，文脉相通。' },
  香港: { icon: '🌃', tag: '特别行政区', lore: '一国两制，教育体系与内地不同。', quote: '东方之珠，中西融汇。' },
  澳门: { icon: '🎰', tag: '特别行政区', lore: '特区教育体系独特，考生规模极小。', quote: '濠江之畔，小而精。' },
};

function updateProvinceDetail(geoName) {
  const el = document.getElementById('provinceDetail');
  if (!selectedProvince) {
    const hint = geoName ? geoToProvince(geoName) : null;
    const hints = {
      map: '点击地图上的省份疆域，查看当年实际数据。对比模式：Ctrl+单击添加/移除省份（最多5省），对比排名指标。',
      trends: '在下方填写提示词并召唤大模型 API；可先在地图上选中省份再分析。',
      policy: '点击省份查看指标详情；底部政策印章可跳转关键改革年份。',
    };
    el.innerHTML = hint && !provinceMap.has(hint)
      ? `<h3>${hint}</h3><p>该地区暂无大陆统口径高考数据，地图保留完整中国轮廓（含台湾）。</p>`
      : `<h3>探索开始</h3><p>${hints[pageView] || hints.map}</p>`;
    return;
  }
  const p = provinceMap.get(selectedProvince);
  const d = getYearData(p, currentYear);
  const cc = confColor(d.confidence);
  const lore = PROVINCE_LORE[selectedProvince];
  // 卷轴档案头部
  const scrollHeader = lore ? `
    <div class="province-scroll province-scroll-unfurl">
      <div class="ps-icon">${lore.icon}</div>
      <div class="ps-info">
        <div class="ps-name-row">
          <h3>${p.name}</h3>
          <span class="province-tag">${lore.tag}</span>
        </div>
        <div class="ps-lore">${lore.lore}</div>
        <div class="ps-quote">„${lore.quote}“</div>
      </div>
    </div>` : `<h3>${p.name}</h3>`;
  el.innerHTML = `
    ${scrollHeader}
    <div class="detail-meta">
      <span style="font-size:0.72rem;color:var(--muted)">${currentYear}</span>${confBadge(d)}
      <div class="tags">
        <span class="tag">${p.region}</span>
        <span class="tag" style="background:${cc}18;color:${cc};border:1px solid ${cc}44">${d.confidence || '官方'}</span>
      </div>
    </div>
    <div class="metric-grid">
      ${metricCard('高考报名', formatNum(d.examCount) + '万')}
      ${metricCard('本科录取', formatNum(d.undergraduateAdmitted) + '万')}
      ${metricCard('本科上线率', formatRate(d.undergraduateRate))}
      ${metricCard('参与率', formatRate(d.participationRate))}
      ${metricCard('总录取率', formatRate(d.totalAdmissionRate))}
      ${metricCard('适龄本科上线率', formatRate(d.ageUndergraduateRate))}
      ${metricCard('难度指数', formatNum(d.difficultyIndex, 3))}
      ${metricCard('考生增速', d.examYoY != null ? formatRate(d.examYoY) : '—')}
    </div>
    ${d.source ? `<p style="margin:4px 0 0;font-size:0.7rem;color:var(--muted)">数据来源: ${d.source}</p>` : ''}`;
}

function metricCard(label, value) {
  return `<div class="metric-item"><div class="m-label">${label}</div><div class="m-value">${value}</div></div>`;
}

function toggleCompare(name) {
  const i = compareProvinces.indexOf(name);
  if (i >= 0) compareProvinces.splice(i, 1);
  else if (compareProvinces.length < 5) compareProvinces.push(name);
  updateComparePanel();
}

function updateComparePanel() {
  const panel = document.getElementById('comparePanel');
  const list = document.getElementById('compareList');
  if (!compareProvinces.length) {
    panel.hidden = !compareMode;
    list.innerHTML = compareMode ? '<span style="color:var(--muted);font-size:0.75rem">Ctrl+单击地图省份加入/移除对比（最多5省）</span>' : '';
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
  refreshPanelQuote();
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
      itemStyle: d.isPredicted ? { opacity: 0.45, borderColor: '#9C27B0' } : {},
    })),
    lineStyle: {
      width: 2.5,
      color: SERIES_COLORS[i],
      type: 'solid',
    },
    itemStyle: { color: SERIES_COLORS[i] },
    markArea: i === 0 ? {
      silent: true,
      data: [[
        { xAxis: '2027', itemStyle: { color: 'rgba(156, 39, 176, 0.06)' }, label: { show: true, position: 'top', formatter: '预测区间', color: '#9C27B0', fontSize: 9 } },
        { xAxis: '2030' },
      ]],
    } : undefined,
  }));

  trendChart.setOption({
    backgroundColor: 'transparent',
    title: { text: prov ? `${prov.name} 趋势` : '全国趋势', textStyle: { ...CHART_TITLE, fontSize: 13 }, left: 0 },
    tooltip: {
      trigger: 'axis',
      ...TIP,
      formatter: params => {
        const yr = params[0]?.axisValue;
        const rec = (prov ? prov.data : DATA.national).find(d => d.year == yr);
        const badge = rec ? confBadge(rec) : '';
        const src = rec?.source ? `<br/><span style="color:#9A8A78;font-size:0.7rem">${rec.source}</span>` : '';
        return `<strong>${yr}</strong>${badge}<br/>` +
          params.map(p => `${p.marker}${p.seriesName}: ${p.seriesName.includes('%') ? p.value?.toFixed(1) + '%' : p.value?.toFixed(1)}`).join('<br/>') + src;
      },
    },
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
  const n = sorted.length;
  // 动态高度: 省份越多越高，保证每条至少 18px
  const barH = Math.max(18, Math.min(28, Math.floor(800 / n)));
  const chartH = Math.max(400, n * barH + 80);
  const rankEl = document.getElementById('rankChart');
  if (rankEl) rankEl.style.height = chartH + 'px';
  setTimeout(() => rankChart?.resize(), 10);

  rankChart.setOption({
    backgroundColor: 'transparent',
    title: { text: `${currentYear} ${RATE_METRICS[metric] || METRIC_LABELS[metric]}（${n}省排名）`, textStyle: { ...CHART_TITLE, fontSize: 13 }, left: 0 },
    tooltip: {
      trigger: 'axis',
      ...TIP,
      formatter: params => {
        const p = params[0];
        const rank = n - p.dataIndex;
        return `No.${rank} ${p.name}<br/>${RATE_METRICS[metric]}: ${formatMetricValue(metric, p.value)}`;
      },
    },
    grid: { left: 68, right: 72, top: 40, bottom: 8 },
    xAxis: {
      type: 'value',
      show: true,
      axisLabel: { ...CHART_AXIS, formatter: v => metric.includes('Rate') ? (v * 100).toFixed(0) + '%' : v.toFixed(2) },
      splitLine: CHART_SPLIT,
    },
    yAxis: {
      type: 'category',
      data: sorted.map(s => s.name).reverse(),
      axisLabel: { ...CHART_AXIS, fontSize: 11, fontWeight: 500 },
      axisLine: { show: false }, axisTick: { show: false },
    },
    series: [{
      type: 'bar',
      data: sorted.map((s, i) => {
        const ratio = n > 1 ? (n - 1 - i) / (n - 1) : 0.5;
        return {
          value: s.value,
          itemStyle: {
            borderRadius: [0, 6, 6, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: ratio > 0.7 ? '#FFB86C' : '#9DCE7E' },
              { offset: 1, color: ratio > 0.7 ? '#FF7043' : ratio > 0.3 ? '#FFB86C' : '#8BC34A' },
            ]),
          },
        };
      }).reverse(),
      barWidth: '58%',
      label: {
        show: true, position: 'right', fontSize: 10, color: '#7A6A58',
        formatter: p => formatMetricValue(metric, p.value),
      },
    }],
  }, true);
}

function renderHistChart() {
  const metricEl = document.getElementById('colorMetric');
  if (!metricEl) { console.warn('renderHistChart: #colorMetric 不存在，跳过'); return; }
  if (!histChart) return;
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
        color: p => HEIGHT_COLOR_SCALES[Math.min(HEIGHT_COLOR_SCALES.length - 1, p.dataIndex * 2)] || '#FFB86C',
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
  const title = prov ? `${prov.name} 多维雷达 · ${currentYear}` : '雷达图';

  // 指标定义：键名、显示名、单位
  const metricDefs = [
    { key: 'undergraduateRate',     name: '本科上线率',     unit: '%' },
    { key: 'totalAdmissionRate',    name: '总录取率',       unit: '%' },
    { key: 'participationRate',     name: '参与率',         unit: '%' },
    { key: 'ageUndergraduateRate',  name: '适龄本科上线率', unit: '%' },
    { key: 'difficultyIndex',       name: '难度指数',       unit: '' },
  ];

  // 计算当前年份所有省份的各指标最大值，用于动态缩放
  const allProvData = getFilteredProvinces()
    .map(p => getYearData(p, currentYear))
    .filter(Boolean);
  const maxVals = metricDefs.map(m => {
    const vals = allProvData.map(d => d[m.key] || 0);
    const maxV = Math.max(...vals, 0.01);
    return maxV * 1.15; // 留出15%余量，让最高值不贴边
  });

  const indicators = metricDefs.map((m, i) => ({
    name: m.name,
    max: maxVals[i],
  }));

  const vals = d
    ? metricDefs.map(m => d[m.key] || 0)
    : [0, 0, 0, 0, 0];

  // 计算全国平均数据作为参考线
  const natData = DATA.national.find(n => n.year === currentYear);
  const natVals = natData
    ? metricDefs.map(m => natData[m.key] || 0)
    : [0, 0, 0, 0, 0];

  // 格式化 tooltip
  const fmtVal = (val, unit) => unit === '%' ? (val * 100).toFixed(1) + '%' : val.toFixed(3);

  radarChart.setOption({
    backgroundColor: 'transparent',
    title: { text: title, textStyle: { ...CHART_TITLE, fontSize: 14 }, left: 0 },
    tooltip: {
      ...TIP,
      trigger: 'item',
      formatter: params => {
        if (!params.value || !params.value.length) return '';
        let html = `<b style="font-size:13px">${params.name}</b><br/><br/>`;
        params.value.forEach((v, i) => {
          const metric = metricDefs[i];
          const formattedVal = metric.unit === '%' ? (v * 100).toFixed(1) + '%' : v.toFixed(3);
          html += `<span style="font-size:12px">${metric.name}: <b>${formattedVal}</b></span><br/>`;
        });
        return html;
      },
    },
    legend: {
      data: [prov?.name || '', '全国平均'],
      bottom: 0,
      textStyle: { color: '#5A4A38', fontSize: 12, fontWeight: 500 },
      itemWidth: 16, itemHeight: 10,
    },
    radar: {
      indicator: indicators,
      center: ['50%', '52%'],
      radius: '58%',
      axisName: { color: '#5A4A38', fontSize: 12, fontWeight: 600 },
      splitLine: { lineStyle: { color: 'rgba(74, 59, 42, 0.15)' } },
      splitArea: { areaStyle: { color: ['rgba(157,206,126,0.08)', 'rgba(255,184,108,0.12)'] } },
      axisLine: { lineStyle: { color: 'rgba(122, 106, 88, 0.3)' } },
    },
    series: [{
      type: 'radar',
      data: [
        {
          value: vals,
          name: prov?.name || '',
          areaStyle: { color: 'rgba(255, 184, 108, 0.55)' },
          lineStyle: { color: '#FFB86C', width: 3 },
          itemStyle: { color: '#FFB86C' },
          symbol: 'circle',
          symbolSize: 6,
        },
        {
          value: natVals,
          name: '全国平均',
          areaStyle: { color: 'rgba(157, 206, 126, 0.40)' },
          lineStyle: { color: '#9DCE7E', width: 2, type: 'dashed' },
          itemStyle: { color: '#9DCE7E' },
          symbol: 'circle',
          symbolSize: 4,
        },
      ],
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
  const years = DATA.meta.years.filter(y => y <= 2026);
  const events = DATA.policyEvents.filter(ev => ev.year <= 2026);
  // 政策标注线（仅画竖线，文字用 graphic 纵向排列在 x 轴下方）
  const policyMarkLines = events.map(ev => ({
    xAxis: String(ev.year),
    label: { show: false },
    lineStyle: { color: 'rgba(180,140,60,0.35)', type: 'dashed', width: 1 },
  }));
  // 计算每个事件标签位置，古书式纵向排列（每字一行，不旋转）
  const chartWidth = chainChart.getWidth();
  const gridLeft = 44, gridRight = 12;
  const plotWidth = chartWidth - gridLeft - gridRight;
  const yearCount = years.length;
  const graphicElements = [];
  const CHAR_SIZE = 11; // 每个字的高度
  const MAX_CHARS = 6;   // 标题已精简，最多显示6个字
  events.forEach((ev, i) => {
    const yearIdx = years.indexOf(ev.year);
    if (yearIdx < 0) return;
    const xRatio = (yearIdx + 0.5) / yearCount;
    const xPos = gridLeft + xRatio * plotWidth;
    // 截断标题，每字一行形成纵向排列
    const chars = ev.title.substring(0, MAX_CHARS);
    const verticalText = chars.split('').join('\n');
    graphicElements.push({
      type: 'text',
      id: `policy-label-${i}`,
      left: xPos - CHAR_SIZE / 2,
      bottom: 4, // 放在 x 轴年份标签下方，保持间距
      z: 100,
      style: {
        text: verticalText,
        fill: '#8B6914',
        fontSize: 10,
        fontWeight: 500,
        textAlign: 'center',
        textVerticalAlign: 'top',
        lineHeight: CHAR_SIZE,
        width: CHAR_SIZE,
      },
    });
  });
  // 根据最大字数计算需要的底部空间（x轴标签 + 间距 + 纵向文字）
  const maxChars = Math.max(...events.map(e => Math.min(e.title.length, MAX_CHARS)));
  const bottomSpace = maxChars * CHAR_SIZE + 30;
  chainChart.setOption({
    backgroundColor: 'transparent',
    title: { text: prov ? `${prov.name} 传导链` : '全国传导链', textStyle: { ...CHART_TITLE, fontSize: 12 }, left: 0 },
    tooltip: { trigger: 'axis', ...TIP,
      formatter: params => {
        let html = `<b>${params[0]?.axisValue || ''}年</b><br/><br/>`;
        params.forEach(p => {
          html += `${p.marker} ${p.seriesName}: <b>${(p.value || 0).toFixed(1)}万</b><br/>`;
        });
        return html;
      },
    },
    legend: { data: ['适龄人口', '高考报名', '本科录取'], textStyle: { color: '#5A4A38', fontSize: 12, fontWeight: 500 }, top: 22 },
    grid: { left: 48, right: 12, top: 54, bottom: bottomSpace },
    xAxis: { type: 'category', data: years, axisLabel: { ...CHART_AXIS, fontSize: 11, color: '#5A4A38' }, axisLine: CHART_AXIS_LINE },
    yAxis: { type: 'value', name: '万人', nameTextStyle: { color: '#5A4A38', fontSize: 12, fontWeight: 600 }, axisLabel: { ...CHART_AXIS, fontSize: 11, color: '#5A4A38' }, splitLine: CHART_SPLIT },
    graphic: graphicElements,
    series: [
      { name: '适龄人口', type: 'line', smooth: true, symbol: 'circle', symbolSize: 5,
        data: (prov ? prov.data : DATA.national).filter(d => d.year <= 2026).map(d => d.agePopulation),
        lineStyle: { color: '#E07B10', width: 3 }, itemStyle: { color: '#E07B10' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(224,123,16,0.22)' }, { offset: 1, color: 'rgba(224,123,16,0.02)' }] } } },
      { name: '高考报名', type: 'line', smooth: true, symbol: 'circle', symbolSize: 5,
        data: (prov ? prov.data : DATA.national).filter(d => d.year <= 2026).map(d => d.examCount),
        lineStyle: { color: '#3D9140', width: 3 }, itemStyle: { color: '#3D9140' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(61,145,64,0.22)' }, { offset: 1, color: 'rgba(61,145,64,0.02)' }] } },
        markLine: { silent: true, symbol: 'none', data: policyMarkLines } },
      { name: '本科录取', type: 'line', smooth: true, symbol: 'circle', symbolSize: 5,
        data: (prov ? prov.data : DATA.national).filter(d => d.year <= 2026).map(d => d.undergraduateAdmitted),
        lineStyle: { color: '#C05818', width: 3 }, itemStyle: { color: '#C05818' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(192,88,24,0.22)' }, { offset: 1, color: 'rgba(192,88,24,0.02)' }] } } },
    ],
  }, true);
}

function togglePlay() {
  playing = !playing;
  const btn = document.getElementById('btnPlay');
  const bar = document.querySelector('.timeline-bar');
  const maxYear = getYearMax();
  if (playing) {
    btn.textContent = '⏸ 时光穿梭中…';
    bar?.classList.add('time-traveling');
    playTimer = setInterval(() => {
      currentYear = currentYear >= maxYear ? 2014 : currentYear + 1;
      document.getElementById('yearSlider').value = currentYear;
      refreshAll();
    }, 1100);
  } else {
    btn.textContent = '▶ 播放';
    bar?.classList.remove('time-traveling');
    clearInterval(playTimer);
  }
}

/* ========== 年份气泡 ========== */
function showYearBubble(year) {
  const slider = document.getElementById('yearSlider');
  if (!slider) return;
  let bubble = slider.parentElement.querySelector('.year-bubble');
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.className = 'year-bubble';
    slider.parentElement.style.position = 'relative';
    slider.parentElement.appendChild(bubble);
  }
  bubble.textContent = year;
  const rect = slider.getBoundingClientRect();
  const pct = (year - +slider.min) / (+slider.max - +slider.min);
  bubble.style.left = `${pct * rect.width + slider.offsetLeft}px`;
}

/* ========== KPI 数字滚动 ========== */
function countUp(el, target, duration = 600) {
  if (!el) return;
  const start = parseFloat(el.textContent) || 0;
  const diff = target - start;
  if (Math.abs(diff) < 0.01) { el.textContent = target.toFixed(1); return; }
  const startTime = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = (start + diff * eased).toFixed(target % 1 === 0 ? 0 : 1);
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

init();
