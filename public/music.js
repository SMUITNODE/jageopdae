// 전시장 배경음악. 녹음 파일 없이 브라우저가 그 자리에서 연주하는 잔잔한 피아노와 현이다. 매번 조금씩 달라서 되풀이되는 자리가 없다.
const hz = n => 440 * 2 ** ((n - 69) / 12);
const BEAT = 1.15, BARS = 8; // 한 박의 길이(초), 화음 하나의 박 수
// 화음마다 [낮은 음, 펼쳐 치는 음, 선율이 머무는 음]. 숫자는 건반 번호(60이 가운데 도)이고, 라장조다
const CHORDS = [
  [38, [45, 54, 57, 61], [66, 69, 73, 76]], [35, [42, 54, 57, 62], [66, 69, 74, 78]], [43, [50, 54, 59, 62], [66, 71, 74, 78]], [45, [52, 57, 59, 64], [64, 69, 71, 76]],
  [42, [49, 57, 61, 64], [64, 69, 73, 76]], [43, [50, 57, 59, 62], [66, 69, 74, 78]], [40, [47, 55, 59, 62], [67, 71, 74, 78]], [45, [52, 55, 59, 62], [64, 67, 71, 74]],
];

/** ctx의 at초부터 step번째 화음을 연주한다. 소리는 out으로 보낸다. 테스트에서는 화면 밖에서 미리 돌려 크기를 잰다. */
export function playChord(ctx, out, step, at, random = Math.random) {
  const [low, broken, tune] = CHORDS[step % CHORDS.length], long = BEAT * BARS;
  const tone = (type, f, from, to, shape, dest) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; shape(g.gain); o.connect(g).connect(dest); o.start(from); o.stop(to); return o; };
  // 현: 천천히 커졌다가 다음 화음과 겹치며 사라진다
  const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.setValueAtTime(420, at); soft.frequency.linearRampToValueAtTime(900, at + long * .55); soft.frequency.linearRampToValueAtTime(420, at + long + 3); soft.connect(out);
  for (const n of broken) for (const d of [-5, 5]) tone('sawtooth', hz(n), at, at + long + 3.2, g => { g.setValueAtTime(0, at); g.linearRampToValueAtTime(.011, at + 3.4); g.setValueAtTime(.011, at + long - 1); g.linearRampToValueAtTime(0, at + long + 3); }, soft).detune.value = d;
  tone('sine', hz(low), at, at + long + 2.2, g => { g.setValueAtTime(0, at); g.linearRampToValueAtTime(.075, at + 1.6); g.setValueAtTime(.075, at + long - 1); g.linearRampToValueAtTime(0, at + long + 2); }, out);
  // 피아노: 배음일수록 빨리 사라진다
  const key = (n, t, v) => { for (const [k, a, s] of [[1, 1, 3.4], [2, .32, 1.9], [3, .1, 1], [4.01, .045, .6]]) tone('sine', hz(n) * k, t, t + s + .1, g => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(v * a, t + .012); g.exponentialRampToValueAtTime(.0001, t + s); }, out); };
  const late = () => random() * .03; // 사람 손처럼 조금씩 어긋난다
  [0, 1, 2, 3].forEach(i => key(broken[i], at + i * BEAT / 2 + late(), .05 + random() * .012)); if (random() < .6) [2, 3].forEach((i, k) => key(broken[i], at + (5 + k * .5) * BEAT + late(), .036));
  if (step % 4 === 3) return; // 네 번에 한 번은 선율을 쉬어 간다
  let i = Math.floor(random() * tune.length);
  for (let b = 1.5; b < BARS - .5; b += random() < .3 ? .5 : random() < .6 ? 1 : 1.5) { if (random() < .24) continue; key(tune[i], at + b * BEAT + late(), .06 + random() * .03); i = Math.min(tune.length - 1, Math.max(0, i + (random() < .5 ? -1 : 1))); }
}
export const CHORD = BEAT * BARS;

/** 넓은 방의 울림을 더한 출구. 소리를 여기에 꽂으면 dest로 나간다. */
export function room(ctx, dest) {
  const into = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), echo = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 3.4), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let s = 0; for (let i = 0; i < n; i++) { const k = i / n; s += (Math.random() * 2 - 1 - s) * (.5 - k * .42); d[i] = s * (1 - k) ** 2.6 * Math.min(1, i / 900); } } // 뒤로 갈수록 작고 어두워진다
  echo.buffer = b; dry.gain.value = .75; wet.gain.value = .55; into.connect(dry).connect(dest); into.connect(echo).connect(wet).connect(dest); return into;
}

const saved = () => { try { return localStorage.hallMusic !== 'off'; } catch { return true; } };
/** 끄지 않았다면 들어오자마자 튼다. 브라우저는 화면을 한 번 누르기 전에는 소리를 막으므로, 막히면 처음 누를 때 시작한다. onChange(들리는 중인가) */
export function createMusic(onChange) {
  let ctx = null, master, into, timer = 0, step = 0, next = 0, want = saved(), low = false, dead = false;
  const FULL = 1.2, on = () => want && ctx?.state === 'running', tell = () => { if (!dead) onChange(on()); };
  const level = (v, s) => { const g = master.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); };
  const feed = () => { if (!on()) return; if (next < ctx.currentTime) next = ctx.currentTime + .1; while (next < ctx.currentTime + 3) { playChord(ctx, into, step++, next); next += CHORD; } };
  async function start() {
    if (dead || !want || document.hidden) return;
    if (!ctx) {
      const Audio = window.AudioContext ?? window.webkitAudioContext; if (!Audio) return;
      ctx = new Audio(); master = ctx.createGain(); master.gain.value = 0; const guard = ctx.createDynamicsCompressor(); master.connect(guard).connect(ctx.destination); into = room(ctx, master); ctx.onstatechange = tell;
    }
    if (ctx.state !== 'running') { ctx.resume().catch(() => {}); await new Promise(ok => { const end = setTimeout(ok, 400); ctx.addEventListener('statechange', () => { clearTimeout(end); ok(); }, { once: true }); }); }
    if (dead || !on()) return; feed(); timer ||= setInterval(feed, 1000); level(low ? 0 : FULL, 1.6); tell();
  }
  const wakeUp = e => { if (!on() && !e.target.closest?.('.music')) start(); }, seen = () => { if (document.hidden) ctx?.suspend(); else start(); }; // 단추는 스스로 켜고 끈다
  for (const t of ['pointerup', 'keydown']) addEventListener(t, wakeUp, true); document.addEventListener('visibilitychange', seen);
  start();
  return {
    get on() { return on(); },
    toggle() { const was = on(); want = !was; try { localStorage.hallMusic = want ? 'on' : 'off'; } catch {} if (want) start(); else if (ctx) { level(0, .4); setTimeout(() => { if (!want && !dead) ctx.suspend(); }, 450); } tell(); },
    duck(v) { if (v === low) return; low = v; if (on()) level(v ? 0 : FULL, .8); }, // 작품의 소리가 날 때는 비켜 준다
    get level() { return master?.gain.value ?? 0; },
    destroy() { dead = true; clearInterval(timer); for (const t of ['pointerup', 'keydown']) removeEventListener(t, wakeUp, true); document.removeEventListener('visibilitychange', seen); ctx?.close().catch(() => {}); },
  };
}
