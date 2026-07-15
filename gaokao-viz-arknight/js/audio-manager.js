/**
 * Gaokao Atlas - 音频管理器
 * 单主题音乐系统 (子文件夹结构)
 *
 * 音频规则:
 * 1. 成就: 完成新成就时播放一遍，不影响其他音乐音量
 * 2. 地图: 主界面随机播放，离开时渐弱
 * 3. 点击: 按钮点击音效，2秒冷却
 * 4. 感谢: 进入时渐弱旧音乐并播放，离开时渐弱
 * 5. 加载: 网页加载时播放，贯穿首页，进入主界面时渐弱切换为地图音乐
 */

const AUDIO_BASE = './music_resorces/';

/* ====== 当前主题 (修改此处在复制项目时切换) ====== */
const THEME_FOLDER = '明日方舟';
/* ==================================================== */

/* 内部状态 */
let _manifest = null;       // manifest.json 内容
let _bgm = null;            // 唯一的 BGM Audio 实例
let _bgmCategory = '';      // 当前 BGM 所属类别 ('加载'/'地图'/'感谢')
let _bgmTrack = '';         // 当前播放的文件路径
let _clickPool = [];        // 点击音效池 (预加载 Audio[])
let _achievePool = [];      // 成就音效池
let _lastClickTime = 0;
const CLICK_COOLDOWN = 2000; // 2秒冷却
let _audioInited = false;
let _userReady = false;     // 用户交互后才允许播放
let _pendingAction = null;  // 等待解锁后执行的播放操作

/* ========== 辅助函数 ========== */

function fadeIn(audio, target = 0.5, duration = 1500) {
  audio.volume = 0;
  audio.play().catch(() => {});
  const step = target / (duration / 50);
  const id = setInterval(() => {
    if (audio.volume + step >= target) {
      audio.volume = target;
      clearInterval(id);
    } else {
      audio.volume = Math.min(1, audio.volume + step);
    }
  }, 50);
  return id;
}

function fadeOut(audio, duration = 1500) {
  if (!audio || audio.paused) return;
  const start = audio.volume;
  const step = start / (duration / 50);
  const id = setInterval(() => {
    if (audio.volume - step <= 0.01) {
      audio.volume = 0;
      audio.pause();
      clearInterval(id);
    } else {
      audio.volume = Math.max(0, audio.volume - step);
    }
  }, 50);
  return id;
}

/** 构造音频路径: AUDIO_BASE + THEME_FOLDER + /类别/ + 文件名 */
function buildPath(category, filename) {
  return AUDIO_BASE + THEME_FOLDER + '/' + category + '/' + filename;
}

/** 从同类曲目中随机选一首 (不连续重复上一首) */
function pickRandom(category) {
  if (!_manifest || !_manifest[category] || _manifest[category].length === 0) return null;
  const tracks = _manifest[category];
  if (tracks.length === 1) return buildPath(category, tracks[0]);
  let pick;
  do {
    pick = tracks[Math.floor(Math.random() * tracks.length)];
  } while (buildPath(category, pick) === _bgmTrack && tracks.length > 1);
  return buildPath(category, pick);
}

/** 停止所有 BGM (严格互斥的核心) */
function stopAllBGM() {
  if (_bgm) {
    fadeOut(_bgm, 1000);
    const old = _bgm;
    setTimeout(() => { try { old.src = ''; } catch {} }, 1200);
    _bgm = null;
  }
  _bgmCategory = '';
  _bgmTrack = '';
}

/** 渐弱停止所有 BGM (更长的渐弱时间) */
function fadeOutAllBGM(duration = 1500) {
  if (_bgm) {
    fadeOut(_bgm, duration);
    const old = _bgm;
    setTimeout(() => { try { old.src = ''; } catch {} }, duration + 200);
    _bgm = null;
  }
  _bgmCategory = '';
  _bgmTrack = '';
}

/** 播放指定类别的 BGM (内部, 先停旧再启新) */
function _playBGM(category, volume = 0.45) {
  // 未解锁时缓存操作, 等解锁后执行
  if (!_userReady) {
    _pendingAction = () => _playBGM(category, volume);
    return;
  }
  const src = pickRandom(category);
  if (!src) { console.warn('[audio] 无可用曲目:', category); return; }

  // 淡出旧 BGM
  if (_bgm && !_bgm.paused) {
    const old = _bgm;
    fadeOut(old, 1000);
    setTimeout(() => { try { old.src = ''; } catch {} }, 1200);
  }

  _bgm = new Audio(src);
  _bgm.loop = false; // 手动续播以实现随机
  _bgm.volume = 0;
  _bgmCategory = category;
  _bgmTrack = src;

  fadeIn(_bgm, volume, 1800);

  // 注册 ended: 同类随机续播
  _bgm.addEventListener('ended', () => {
    if (_bgmCategory !== category) return; // 已切换类别
    _playBGM(category, volume);
  }, { once: true });

  // 注册 error: 曲目加载失败时跳过并播放下一首
  _bgm.addEventListener('error', () => {
    console.warn('[audio] 曲目加载失败，跳过:', _bgmTrack);
    if (_bgmCategory === category) _playBGM(category, volume);
  }, { once: true });

  localStorage.setItem('gaokao-audio-state', category);
}

/* ========== 公开 API ========== */

/**
 * 加载主题 manifest (无参数, 使用硬编码主题)
 * @returns {Promise<void>}
 */
export async function setTheme() {
  try {
    const res = await fetch(AUDIO_BASE + THEME_FOLDER + '/manifest.json');
    if (!res.ok) throw new Error('manifest加载失败');
    _manifest = await res.json();
  } catch (e) {
    console.warn('[audio] manifest加载失败，使用空配置:', e);
    _manifest = {};
  }
  _preloadClicks();
  _preloadAchieve();
}

/** 播放加载音乐 (贯穿首页，进入子页面时自动切换为地图音乐) */
export function playLoadBGM() {
  _playBGM('加载', 0.5);
}

/** 播放地图/主界面音乐 (进入子页面时播放，离开时渐弱) */
export function playMapBGM() {
  _playBGM('地图', 0.35);
}

/** 播放感谢名单音乐 (进入时渐弱旧音乐，离开时渐弱) */
export function playCreditsMusic() {
  if (!_userReady) return;
  fadeOutAllBGM(1500);
  setTimeout(() => _playBGM('感谢', 0.5), 1600);
}

/** 停止感谢音乐, 恢复地图音乐 */
export function stopCreditsMusic() {
  fadeOutAllBGM(1500);
  setTimeout(() => playMapBGM(), 1600);
}

/** 点击音效 (随机, 2秒冷却) */
export function playClickSfx() {
  if (!_userReady) return;
  const now = Date.now();
  if (now - _lastClickTime < CLICK_COOLDOWN) return;
  _lastClickTime = now;
  if (_clickPool.length === 0) _preloadClicks();
  const idx = Math.floor(Math.random() * _clickPool.length);
  const a = _clickPool[idx];
  if (a) {
    a.currentTime = 0;
    a.volume = 0.6;
    a.play().catch(() => {});
  }
}

/** 发现领地税效 (无冷却，复用点击音效池但音量更高) */
export function playDiscoverSfx() {
  if (!_userReady) return;
  if (_clickPool.length === 0) _preloadClicks();
  const idx = Math.floor(Math.random() * _clickPool.length);
  const a = _clickPool[idx];
  if (a) {
    a.currentTime = 0;
    a.volume = 0.85;
    a.play().catch(() => {});
  }
}

/** 成就音效 (播放一遍，不影响其他音乐音量) */
export function playAchieve() {
  if (!_userReady) return;
  if (_achievePool.length === 0) _preloadAchieve();
  const idx = Math.floor(Math.random() * _achievePool.length);
  const a = _achievePool[idx];
  if (a) {
    a.currentTime = 0;
    a.volume = 0.95;
    a.play().catch(() => {});
    // 播完不做任何操作，不影响BGM
  }
}

/** 兼容旧接口: playVictory → playAchieve */
export function playVictory() { playAchieve(); }
export function stopVictory() {} // 成就音是一次性的, 不需要 stop

/** 淡出所有 BGM (页面离开前) */
export function fadeOutAll(duration = 800) {
  if (_bgm) fadeOut(_bgm, duration);
}

/** 从加载音乐过渡到地图音乐 (首页→子页面) */
export function transitionToMap() {
  fadeOutAllBGM(1500);
  setTimeout(() => playMapBGM(), 1600);
}

/** 从地图音乐过渡到加载音乐 (子页面→首页) */
export function transitionToLoad() {
  fadeOutAllBGM(1500);
  setTimeout(() => playLoadBGM(), 1600);
}

/** 根据页面上下文恢复音乐 */
export function restoreForPage(pageType) {
  const state = localStorage.getItem('gaokao-audio-state');
  if (pageType === 'home') {
    // 返回首页: 如果之前是地图音乐，切换为加载音乐
    if (state === '地图') {
      transitionToLoad();
    } else if (!_bgm || _bgm.paused) {
      playLoadBGM();
    }
  } else {
    // 子页面: 播放地图音乐
    if (state === '加载' || state === '感谢' || !state || !_bgm || _bgm.paused) {
      transitionToMap();
    }
  }
}

/** 兼容旧接口 */
export function playHakimiLoad() { playLoadBGM(); }
export function playLifeFlow() { playMapBGM(); }
export function transitionToLifeFlow() { transitionToMap(); }
export function playKRMap() { playMapBGM(); }
export function playKRMain() { playMapBGM(); }

/** 预加载点击音效池 */
function _preloadClicks() {
  if (!_manifest || !_manifest['点击']) {
    _clickPool = [];
    return;
  }
  _clickPool = _manifest['点击'].map(f => {
    const a = new Audio(buildPath('点击', f));
    a.preload = 'auto';
    a.volume = 0.6;
    return a;
  });
}

/** 预加载成就音效池 */
function _preloadAchieve() {
  if (!_manifest || !_manifest['成就']) {
    _achievePool = [];
    return;
  }
  _achievePool = _manifest['成就'].map(f => {
    const a = new Audio(buildPath('成就', f));
    a.preload = 'auto';
    a.volume = 0.95;
    return a;
  });
}

/** 初始化: 绑定全局点击音效 + 用户交互门控 */
export function initAudio() {
  if (_audioInited) return;
  _audioInited = true;

  document.addEventListener('click', _unlockHandler);
  document.addEventListener('touchstart', _unlockHandler);
  document.addEventListener('keydown', _unlockHandler);

  // 自动解锁: muted 视频播放时视为用户交互
  const video = document.getElementById('introVideo');
  if (video) {
    const onPlaying = () => { _unlockHandler(); video.removeEventListener('playing', onPlaying); };
    video.addEventListener('playing', onPlaying);
    const onTimeUpdate = () => { _unlockHandler(); video.removeEventListener('timeupdate', onTimeUpdate); };
    video.addEventListener('timeupdate', onTimeUpdate);
    if (video.readyState >= 3) {
      setTimeout(() => { if (!_userReady) _unlockHandler(); }, 300);
    }
    setTimeout(() => { if (!_userReady) _unlockHandler(); }, 1500);
  }

  // 为按钮绑定点击音效
  document.addEventListener('click', (e) => {
    const target = e.target.closest('button, .pill, .tab, .menu-item, .start-rune, .menu-option-item, .nav-node, .menu-toggle-btn, a[href]');
    if (target) playClickSfx();
  });
}

/** 解锁函数 */
function _unlockHandler() {
  if (_userReady) return;
  _userReady = true;
  document.removeEventListener('click', _unlockHandler);
  document.removeEventListener('touchstart', _unlockHandler);
  document.removeEventListener('keydown', _unlockHandler);
  if (_pendingAction) {
    const action = _pendingAction;
    _pendingAction = null;
    action();
  }
}

/** 强制解锁音频 */
export function unlockAudio() {
  _userReady = true;
  document.removeEventListener('click', _unlockHandler);
  document.removeEventListener('touchstart', _unlockHandler);
  document.removeEventListener('keydown', _unlockHandler);
}
