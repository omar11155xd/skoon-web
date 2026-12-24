/**
 * صوت «أنا الذيب باكلكم»: ملفات audio/*.mp3 (تولّدها tools/wolf-voices.py و tools/wolf-music.py) مجدولة على
 * إيقاع واحد (BPM 120، الجملة = مازورة). now() ساعة اللعبة: تمشي حتى لو الصوت مقفول، فالمشاهد ما توقف.
 */
export const BPM = 120, BEAT = 60 / BPM, BAR = BEAT * 4;
const COLOR_WORDS = { red: 'الأحمر', blue: 'الأزرق', green: 'الأخضر', yellow: 'الأصفر', orange: 'البرتقالي', purple: 'البنفسجي', pink: 'الوردي', sky: 'السماوي', brown: 'البنّي', white: 'الأبيض' };
/** نص كل جملة وضربة كل كلمة (نفس جدول tools/wolf-voices.py) */
export const LINES = {
    wolf_knock: ['wolf', [['طق', 0], ['طق', 1], ['طق', 2]]], mom_who: ['mom', [['مين', 0], ['عالباب؟', 1]]],
    wolf_iam: ['wolf', [['أنا', 0], ['الذيب', .95], ['باكلهم', 2]]], mom_iam: ['mom', [['وأنا', 0], ['الأم', .95], ['بحميهم', 2]]],
    wolf_box: ['wolf', [['عندك', 0], ['علبة', .95], ['ألوان؟', 2]]], mom_which: ['mom', [['أي', 0], ['لون', .9], ['تختار؟', 2]]],
    wolf_hmm: ['wolf', [['اممممم…', 0]]], wolf_ok: ['wolf', [['طيّب!', 0]]], mom_window: ['mom', [['نط', 0], ['من', 1], ['الدريشة!', 1.5]]],
};
for (const [k, n] of Object.entries(COLOR_WORDS)) {
    LINES['wolf_pick_' + k] = ['wolf', [['أختار', 0], ['اللون', .95], [n, 2]], k];
    LINES['mom_go_' + k] = ['mom', [['يلا', 0], ['يا' + n, .95], ['اطلع!', 2.45]], k];
}
const BARS = ['am', 'am2', 'dm', 'dm2', 'e', 'e2', 'f', 'f2'].map(b => 'bar_' + b), LOOPS = ['walk_loop', 'chase_loop', 'party_loop', 'night_loop'];
const SFX = ['knock', 'howl', 'door', 'poof', 'chomp', 'whoosh', 'drop', 'beep', 'go', 'tick', 'win', 'lose', 'step'].map(s => 'sfx_' + s);

const MUSIC = .42, DUCK = .62; // الموسيقى ترتفع شوي لأن الجمل صارت ملحّنة عليها، وتنخفض تحت الصوت وقت الغناء

export function createAudio(base = 'audio/') {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), buf = {}, master = ctx.createGain(), comp = ctx.createDynamicsCompressor(), music = ctx.createGain(), voice = ctx.createGain(), fx = ctx.createGain();
    comp.threshold.value = -14; comp.ratio.value = 4; music.gain.value = MUSIC; voice.gain.value = 1; fx.gain.value = .75;
    for (const g of [music, voice, fx]) g.connect(master); master.connect(comp); comp.connect(ctx.destination);
    const names = [...Object.keys(LINES), 'wolf_laugh', 'wolf_yum', 'mom_bravo', ...BARS, ...LOOPS, ...SFX];
    // ستة ملفات بالمرة، وكل ملف له ثلاث محاولات
    const queue = names.slice(), load = async n => { for (let i = 0; i < 3; i++) { try { buf[n] = await ctx.decodeAudioData(await (await fetch(base + n + '.mp3')).arrayBuffer()); return; } catch (e) { await new Promise(r => setTimeout(r, 300 * (i + 1))); } } console.warn('صوت ناقص:', n); };
    const ready = Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await load(queue.shift()); }));
    // التوقف المؤقت: الساعة توقف (offset يشيل وقت التوقف) والصوت يتعلّق، فكل الانتظارات والجدولة تكمل من نفس المكان
    let held = 0, heldAt = 0; const now = () => ((heldAt || performance.now()) - held) / 1000, live = new Set();
    /** at = وقت بساعة now()، والباقي اختياري */
    function play(name, { at = 0, gain = 1, bus = name.startsWith('sfx') ? fx : name.startsWith('bar') || name.endsWith('loop') ? music : voice, rate = 1, loop = false } = {}) {
        if (!buf[name] || ctx.state !== 'running') return { stop() { } };
        const s = ctx.createBufferSource(), g = ctx.createGain(), w = ctx.currentTime + Math.max(0, at - now()); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(bus);
        if (loop) { s.loop = true; s.loopStart = .5; s.loopEnd = buf[name].duration - .5; s.start(w, .5); g.gain.setValueAtTime(.0001, w); g.gain.exponentialRampToValueAtTime(gain, w + .35); } else s.start(w);
        const h = { stop(f = .3) { live.delete(h); const t = ctx.currentTime; try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(.0001, t + f); s.stop(t + f + .02); } catch (e) { } } };
        if (bus === voice) { // الموسيقى تنزل تحت الجملة وترجع بعدها
            const e = w + buf[name].duration / rate, m = music.gain; m.cancelScheduledValues(w); m.setTargetAtTime(MUSIC * DUCK, w, .05); m.setTargetAtTime(MUSIC, e, .18);
        }
        live.add(h); s.onended = () => live.delete(h); return h;
    }
    let loopH = null, loopN = '';
    function loop(name, gain = 1) { if (name === loopN) return; if (loopH) loopH.stop(.5); loopN = name; loopH = name ? play(name, { loop: true, gain }) : null; }
    return { ctx, ready, now, play, loop, sfx: (n, o) => play('sfx_' + n, o), resume: () => heldAt ? Promise.resolve() : ctx.resume(), pause() { if (heldAt) return; heldAt = performance.now(); ctx.suspend(); }, unpause() { if (!heldAt) return; held += performance.now() - heldAt; heldAt = 0; ctx.resume(); }, get paused() { return !!heldAt; }, stopAll() { [...live].forEach(h => h.stop(.12)); const m = music.gain, t = ctx.currentTime; m.cancelScheduledValues(t); m.setTargetAtTime(MUSIC, t, .1); loopN = ''; loopH = null; }, volume(v) { master.gain.value = v; } };
}
