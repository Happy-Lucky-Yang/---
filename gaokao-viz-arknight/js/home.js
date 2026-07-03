import { bindPageLinks } from './page.js';
import { playHakimiLoad, playLifeFlow, playLoadBGM, transitionToLoad, unlockAudio, initAudio, setTheme } from './audio-manager.js';

const INTRO_CLIP = 'assets/intro-clip.mp4';
const CLIP_SECONDS = 7; // 加载动画固定 7 秒

const PROGRESS_MESSAGES = [
  '正在建立数据链接…',
  '加载省份地理数据…',
  '解析高考报名统计…',
  '构建时空分析模型…',
  '渲染 3D 地形网格…',
  '初始化可视化组件…',
  '准备就绪',
];

let introFinished = false;
let _finishCalled = false;
let clipEndResolve = null;

const GEO_NAMES = {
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

const HEIGHT_COLOR_SCALES = ['#FFF4CC', '#FFE699', '#FFD966', '#FFA726', '#EF6C00', '#D84315'];

const INTRO = { hold: 500, wind: 2400 };

function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function finishIntro(fast = false) {
  if (_finishCalled) return;
  _finishCalled = true;
  introFinished = true;
  clipEndResolve?.();
  clipEndResolve = null;

  // 进度条跳到100%
  const fill = document.getElementById('introProgressFill');
  const pct = document.getElementById('introProgressPct');
  const txt = document.getElementById('introProgressText');
  if (fill) fill.style.width = '100%';
  if (pct) pct.textContent = '100%';
  if (txt) txt.textContent = '准备就绪';

  const wrap = document.getElementById('introVideoWrap');
  const video = document.getElementById('introVideo');
  const videoVisible = document.body.classList.contains('intro-video');
  if (videoVisible && wrap) {
    wrap.classList.add('is-fading');
    video?.pause();
  }
  window.setTimeout(() => {
    wrap?.classList.remove('is-fading');
    document.body.classList.remove('intro-active', 'is-wind', 'intro-video');
    document.body.classList.add('intro-done');
    // 生命流已由哈基米播完自动切换，无需额外操作
  }, videoVisible && !fast ? 820 : 0);
}

function bindIntroSkip() {
  const wrap = document.getElementById('introVideoWrap');
  if (!wrap) return;

  // 视频结束后点击 → 进入首页
  const startHandler = (e) => {
    if (!introFinished) return;
    e.preventDefault();
    e.stopPropagation();
    // 渐黑过渡
    wrap.style.transition = 'opacity 0.8s ease-in-out';
    wrap.style.opacity = '0';
    setTimeout(() => finishIntro(false), 850);
    // 移除监听器
    wrap.removeEventListener('click', startHandler);
    wrap.removeEventListener('touchend', startHandler);
  };

  // 视频结束后绑定点击开始
  wrap._startHandler = startHandler;
}

function waitForCanPlay(video) {
  return new Promise((resolve, reject) => {
    if (video.readyState >= 3) {
      resolve();
      return;
    }
    const ok = () => { cleanup(); resolve(); };
    const fail = () => { cleanup(); reject(new Error('video')); };
    const cleanup = () => {
      video.removeEventListener('canplay', ok);
      video.removeEventListener('error', fail);
    };
    video.addEventListener('canplay', ok, { once: true });
    video.addEventListener('error', fail, { once: true });
  });
}

function waitClipEnd(video) {
  return Promise.race([
    new Promise(resolve => {
      clipEndResolve = resolve;
      video.addEventListener('ended', resolve, { once: true });
    }),
    wait(CLIP_SECONDS * 1000 + 300),
  ]);
}

async function runVideoIntro() {
  const video = document.getElementById('introVideo');
  if (!video) return false;

  if (!video.src.endsWith('intro-clip.mp4')) video.src = INTRO_CLIP;

  // 3倍慢放: 4秒视频 → ~12秒，匹配加载时长
  video.playbackRate = 1 / 3;

  // 启动进度条动画
  startProgressAnimation(CLIP_SECONDS * 1000);

  try {
    await waitForCanPlay(video);
  } catch {
    return false;
  }

  // 尝试播放视频 (muted视频通常可autoplay)
  if (video.paused) {
    try {
      await video.play();
    } catch {
      return false; // 视频播放失败，降级为wind intro
    }
  }

  // 等待视频结束或超时
  await waitClipEnd(video);

  // 标记视频已结束，允许点击“开始”
  introFinished = true;
  clipEndResolve?.();
  // 进度条跳到100%
  const fill = document.getElementById('introProgressFill');
  const pct = document.getElementById('introProgressPct');
  const txt = document.getElementById('introProgressText');
  if (fill) fill.style.width = '100%';
  if (pct) pct.textContent = '100%';
  if (txt) txt.textContent = '准备就绪';

  // 显示提示并绑定点击
  const hint = document.getElementById('introStartHint');
  if (hint) hint.classList.remove('hidden');
  const wrap = document.getElementById('introVideoWrap');
  if (wrap && wrap._startHandler) {
    wrap.addEventListener('click', wrap._startHandler);
    wrap.addEventListener('touchend', wrap._startHandler, { passive: false });
  }
  return true;
}

/* 进度条动画 */
function startProgressAnimation(totalMs) {
  const fill = document.getElementById('introProgressFill');
  const pctEl = document.getElementById('introProgressPct');
  const txtEl = document.getElementById('introProgressText');
  if (!fill) return;
  const startTime = performance.now();
  const msgCount = PROGRESS_MESSAGES.length;

  function tick(now) {
    if (introFinished) return;
    const elapsed = now - startTime;
    // 进度模拟: 快速到80%, 然后缓慢到95%, 最后等待finishIntro跳到100%
    let pct;
    if (elapsed < totalMs * 0.7) {
      pct = (elapsed / (totalMs * 0.7)) * 80;
    } else {
      pct = 80 + ((elapsed - totalMs * 0.7) / (totalMs * 0.5)) * 15;
    }
    pct = Math.min(95, pct);
    fill.style.width = pct.toFixed(0) + '%';
    if (pctEl) pctEl.textContent = pct.toFixed(0) + '%';
    // 更新状态文字
    const msgIdx = Math.min(msgCount - 2, Math.floor((pct / 95) * (msgCount - 1)));
    if (txtEl && msgIdx >= 0) txtEl.textContent = PROGRESS_MESSAGES[msgIdx];
    if (pct < 95) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function initBgParticles() {
  const box = document.getElementById('bgParticles');
  if (!box) return;
  box.innerHTML = '';
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('span');
    p.className = 'bg-particle';
    const size = 2 + Math.random() * 3;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    p.style.left = `${Math.random() * 100}%`;
    p.style.top = `${40 + Math.random() * 50}%`;
    p.style.setProperty('--dx', `${60 + Math.random() * 120}px`);
    p.style.setProperty('--dy', `${-20 - Math.random() * 50}px`);
    p.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
    p.style.animationDelay = `${Math.random() * 0.6}s`;
    // KR 暖色调粒子
    const hue = 30 + Math.random() * 25;
    p.style.background = `hsla(${hue}, 70%, 65%, 0.5)`;
    box.appendChild(p);
  }
}

async function runWindIntro() {
  initBgParticles();
  await wait(INTRO.hold);
  if (introFinished) return;
  document.body.classList.add('is-wind');
  await wait(INTRO.wind);
  if (!introFinished) finishIntro();
}

async function runIntroAnimation() {
  if (document.body.classList.contains('intro-done')) return;

  bindIntroSkip();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    finishIntro(true);
    return;
  }

  const usedVideo = await runVideoIntro();
  if (!introFinished && !usedVideo) await runWindIntro();
}

async function initBgMap() {
  const el = document.getElementById('bgMap');
  if (!el || typeof echarts === 'undefined') return;

  try {
    const [dataRes, geoRes] = await Promise.all([
      fetch('./data/gaokao-data.json'),
      fetch('./data/china-geo.json'),
    ]);
    if (!dataRes.ok || !geoRes.ok) return;

    const DATA = await dataRes.json();
    const geoJson = await geoRes.json();
    geoJson.features = geoJson.features.filter(f => f.properties?.name);
    echarts.registerMap('china', geoJson);

    const year = 2019;
    const counts = DATA.provinces.map(p => p.data.find(x => x.year === year)?.examCount || 0);
    const max = Math.max(...counts, 1);

    const mapped = DATA.provinces.map(p => {
      const d = p.data.find(x => x.year === year);
      const ratio = (d?.examCount || 0) / max;
      const ci = Math.min(HEIGHT_COLOR_SCALES.length - 1, Math.floor(ratio * (HEIGHT_COLOR_SCALES.length - 1)));
      return {
        name: GEO_NAMES[p.name],
        height: 0.5 + ratio * 6,
        itemStyle: { color: HEIGHT_COLOR_SCALES[ci], opacity: 0.72, borderWidth: 0.12 },
      };
    });

    const chart = echarts.init(el, null, { renderer: 'canvas' });
    chart.setOption({
      backgroundColor: 'transparent',
      series: [{
        type: 'map3D',
        map: 'china',
        data: mapped,
        regionHeight: 0.28,
        bevelSize: 0.4,
        bevelSmoothness: 5,
        shading: 'color',
        label: { show: false },
        itemStyle: { borderWidth: 0.12, borderColor: 'rgba(200,168,120,0.15)' },
        light: {
          main: { intensity: 0.75, shadow: false, alpha: 40, beta: 20 },
          ambient: { intensity: 0.55 },
        },
        viewControl: {
          distance: 105, alpha: 52, beta: -6,
          rotateSensitivity: 0, zoomSensitivity: 0, panSensitivity: 0,
          animation: false,
        },
        silent: true,
      }],
    });

    const resize = () => chart.resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(() => requestAnimationFrame(resize));
  } catch (e) {
    console.warn('背景地图加载跳过', e);
  }
}

bindPageLinks();
initBgMap();

// 初始化音频
initAudio();

// 加载主题并启动
setTheme().then(() => {
  // 检查是否从子页面返回主页
  const _audioState = localStorage.getItem('gaokao-audio-state');
  const isReturnHome = _audioState === 'back-to-home';
  localStorage.removeItem('gaokao-audio-state');

  if (isReturnHome) {
    // 返回主页: 跳过加载动画，直接显示菜单
    introFinished = true;
    _finishCalled = true;
    document.body.classList.remove('intro-active', 'is-wind', 'intro-video');
    document.body.classList.add('intro-done');
    const wrap = document.getElementById('introVideoWrap');
    if (wrap) wrap.style.display = 'none';
    unlockAudio();
    // 规则5: 返回首页时播放加载音乐 (不是地图音乐)
    playLoadBGM();
  } else {
    // 首次访问: 播放加载音乐 + 启动动画
    playHakimiLoad();
    runIntroAnimation();
  }
});

// 导航节点点击 → 设置音频状态后跳转
document.querySelectorAll('.nav-node').forEach(node => {
  node.addEventListener('click', () => {
    localStorage.setItem('gaokao-audio-state', 'transitioning');
  });
});
