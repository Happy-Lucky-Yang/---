/**
 * Kingdom Rush 风格音效系统 (Web Audio API)
 * 所有音效通过振荡器合成，无需外部音频文件
 */

let audioCtx = null;
let soundEnabled = localStorage.getItem('krSound') !== 'off';

function getCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function createGain(ctx, volume = 0.15) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, ctx.currentTime);
  g.connect(ctx.destination);
  return g;
}

/** 木质按钮音 —— 短促中频 */
export function playClick() {
  if (!soundEnabled) return;
  const ctx = getCtx();
  const g = createGain(ctx, 0.12);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(420, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  osc.connect(g);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.15);
}

/** 号角音 —— 低频上扬，页面跳转/启动 */
export function playHorn() {
  if (!soundEnabled) return;
  const ctx = getCtx();
  const g = createGain(ctx, 0.1);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(180, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(360, ctx.currentTime + 0.3);
  osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.6);
  g.gain.setValueAtTime(0.001, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
  osc.connect(g);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.75);
}

/** 石质碰撞音 —— 切换 tab/选择年份 */
export function playStone() {
  if (!soundEnabled) return;
  const ctx = getCtx();
  const g = createGain(ctx, 0.08);
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(150, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.06);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
  osc.connect(g);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.12);
}

/** 胜利铜管音 —— 解锁成就 */
export function playAchieve() {
  if (!soundEnabled) return;
  const ctx = getCtx();
  const notes = [392, 494, 587, 784]; // G4, B4, D5, G5
  notes.forEach((freq, i) => {
    const g = createGain(ctx, 0.08);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const t = ctx.currentTime + i * 0.12;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(g);
    osc.start(t);
    osc.stop(t + 0.4);
  });
}

/** 气流音 —— 3D 旋转/折叠面板 */
export function playWhoosh() {
  if (!soundEnabled) return;
  const ctx = getCtx();
  const bufferSize = ctx.sampleRate * 0.3;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(800, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.25);
  filter.Q.value = 2;
  const g = createGain(ctx, 0.06);
  source.connect(filter);
  filter.connect(g);
  source.start(ctx.currentTime);
}

/** 切换音效开关 */
export function toggleSound() {
  soundEnabled = !soundEnabled;
  localStorage.setItem('krSound', soundEnabled ? 'on' : 'off');
  if (soundEnabled) playClick();
  return soundEnabled;
}

/** 获取当前音效状态 */
export function isSoundEnabled() {
  return soundEnabled;
}
