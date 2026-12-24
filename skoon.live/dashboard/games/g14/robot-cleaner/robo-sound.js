// روبوت التنظيف — المؤثرات الصوتية (بدون موسيقى خلفية).
// الأصوات من مكتبة Mixkit المجانية (رخصة Mixkit Sound Effects Free License) — sounds/*.mp3
// WebAudio: تتحمّل مرة وحدة، وتشتغل بعد أول لمسة/زر (سياسة المتصفحات).
const NAMES = ['vacuum', 'bump', 'toilet-up', 'splat', 'flush', 'announce-bad', 'announce-good', 'bot-spawn', 'bot-done',
  'lion', 'likes', 'milestone', 'tick', 'cancel', 'win', 'cheer', 'pause', 'resume', 'click', 'round-start', 'settings'];
const VOL_KEY = 'robo-cleaner-sound';   // { on, vol }

let ctx = null, master = null, loading = null;
const buf = {}, last = {};
let pref = { on: true, vol: 0.8 };
try { pref = Object.assign(pref, JSON.parse(localStorage.getItem(VOL_KEY) || '{}')); } catch (e) {}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = pref.on ? pref.vol : 0; master.connect(ctx.destination);
  const base = new URL('./sounds/', import.meta.url);
  loading = Promise.all(NAMES.map(n => fetch(new URL(n + '.mp3', base)).then(r => r.arrayBuffer())
    .then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then(b => { buf[n] = b; }).catch(() => {})));
  loading.then(() => hum.ready());
  return ctx;
}
// المتصفح ما يسمح بالصوت قبل تفاعل المستخدم
const unlock = () => { const c = ensure(); if (c && c.state === 'suspended') c.resume(); };
['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));

// play('splat', { vol: 0.8, rate: 1, gap: 80 }) — gap: أقل وقت (ms) بين تكرار نفس الصوت
export function play(name, o = {}) {
  if (!pref.on || !ctx || ctx.state !== 'running' || !buf[name]) return;
  const now = performance.now(), gap = o.gap ?? 60;
  if (last[name] && now - last[name] < gap) return; last[name] = now;
  const s = ctx.createBufferSource(); s.buffer = buf[name];
  s.playbackRate.value = (o.rate ?? 1) * (o.jitter ? 1 + (Math.random() - 0.5) * o.jitter : 1);
  const g = ctx.createGain(); g.gain.value = o.vol ?? 1;
  s.connect(g).connect(master); s.start();
}

// صوت شفط المكنسة: حلقة مستمرة يرتفع صوتها وطبقتها مع السرعة والشفط، وتسكت لما توقف
const hum = (() => {
  let src = null, g = null, want = 0, rate = 0.85;
  return {
    ready() {
      if (!buf.vacuum || src) return;
      src = ctx.createBufferSource(); src.buffer = buf.vacuum; src.loop = true;
      g = ctx.createGain(); g.gain.value = 0; src.connect(g).connect(master); src.start();
    },
    // speed 0..1، sucking = فيه وساخة تنشفط الحين
    set(speed, sucking, active) {
      if (!g) return;
      want = active ? 0.05 + speed * 0.25 + (sucking ? 0.14 : 0) : 0;
      rate = 0.8 + speed * 0.35 + (sucking ? 0.06 : 0);
      const t = ctx.currentTime;
      g.gain.setTargetAtTime(want, t, 0.12);
      src.playbackRate.setTargetAtTime(rate, t, 0.15);
    },
  };
})();
export const vacuum = (speed, sucking, active) => hum.set(speed, sucking, active);

export const sound = {
  get on() { return pref.on; }, get vol() { return pref.vol; },
  set(o) {
    pref = Object.assign(pref, o); try { localStorage.setItem(VOL_KEY, JSON.stringify(pref)); } catch (e) {}
    if (master) master.gain.setTargetAtTime(pref.on ? pref.vol : 0, ctx.currentTime, 0.05);
  },
};
window.__roboSound = { play, sound, get state() { return ctx ? ctx.state : 'none'; }, get loaded() { return Object.keys(buf).length; } };
