import { bindPageLinks } from './page.js';

const INTRO_CLIP = 'assets/intro-clip.mp4';
const CLIP_SECONDS = 4;

let introFinished = false;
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
  if (introFinished) return;
  introFinished = true;
  clipEndResolve?.();
  clipEndResolve = null;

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
  }, videoVisible && !fast ? 820 : 0);
}

function bindIntroSkip() {
  const wrap = document.getElementById('introVideoWrap');
  if (!wrap) return;

  const skip = e => {
    if (introFinished || !document.body.classList.contains('intro-video')) return;
    e.preventDefault();
    finishIntro(true);
  };

  wrap.addEventListener('click', skip);
  wrap.addEventListener('touchend', skip, { passive: false });
  document.addEventListener('keydown', e => {
    if (['Escape', ' ', 'Enter'].includes(e.key)) skip(e);
  });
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

  try {
    await waitForCanPlay(video);
  } catch {
    return false;
  }

  if (video.paused) {
    try {
      await video.play();
    } catch {
      return false;
    }
  }

  await waitClipEnd(video);
  if (!introFinished) finishIntro();
  return true;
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
runIntroAnimation();
