/**
 * «أنا الذيب باكلكم» — نموذج تجربة: منطق الجولة وتسلسل المشاهد والواجهة.
 * اللاعبين هنا وهميين. للربط بالبث لاحقاً تكفي دالتين:
 *   WolfGame.pick(playerId, رقم اللون 1-10)   ← تعليق اللاعب وقت الاختيار
 *   WolfGame.like(playerId, عدد)              ← تكبيس (لايكات) اللاعب وقت المطاردة
 */
import { createStage, COLORS, R, LAP, clamp } from './wolf-scene.js';
import { createAudio, LINES, BEAT, BAR } from './wolf-audio.js';

const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), pickOf = a => a[Math.random() * a.length | 0], shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const NAMES = ['سارة', 'فهد', 'نورة', 'خالد', 'ريم', 'سلطان', 'لمى', 'تركي', 'هيا', 'بدر', 'جود', 'ماجد', 'دانة', 'راكان', 'شهد', 'نايف', 'غلا', 'مشاري', 'وعد', 'سعود', 'ليان', 'عمر', 'رغد'];
const CFG = Object.assign({ pick: 25, level: 1, keyword: 'ذيب', max: 100, auto: false, boost: true, boosts: 3, vol: 50, gfx: 'auto' }, (() => { try { return JSON.parse(localStorage.getItem('wolf-settings') || '{}'); } catch (e) { return {}; } })());
if (CFG.max === 24) CFG.max = 100; // الافتراضي القديم كان 24
if (![20, 25, 30].includes(CFG.pick)) CFG.pick = 25;
if (!CFG.gfxV) { if (typeof CFG.gfx === 'number') CFG.gfx += 1; CFG.gfxV = 2; } // صارت 4 درجات: القديمة (0 ضعيفة..2 قوية) تنزاح درجة // خيارات الوقت صارت 20/25/30 (القديمة 10/15 ← 25)
const save = () => { try { localStorage.setItem('wolf-settings', JSON.stringify(CFG)); } catch (e) { } };

const A = createAudio(); let matchAt = 0, reported = false, pending = [], entryLocked = false, noticeT = 0, pickEnd = 0, ST = null, S = null, run = 0, players = [], lobby = [], round = 0, phase = 'menu', chase = null, emptyCount = 0, demoStep = 0;
const alive = () => players.filter(p => p.alive), byId = id => players.find(p => p.id === id), kid = p => ST.kids.get(p.id), me = () => players.find(p => p.me);
class Stop extends Error { }
/** كل تشغيل له رقم؛ أي مشهد قديم يوقف لحاله لما يبدأ واحد جديد */
const guard = id => { if (id !== run) throw new Stop(); };
const until = (t, id) => new Promise((ok, no) => { const f = () => { if (id !== run) return no(new Stop()); const d = t - A.now(); d <= 0 ? ok() : setTimeout(f, Math.min(60, d * 1000)); }; f(); });
const wait = (s, id) => until(A.now() + s, id);

// ================================================================ الواجهة
const ui = {
    phase(p) { phase = p; document.body.dataset.phase = p; },
    big(html, cls = '', ms = 1600) { const b = $('#big'); b.innerHTML = html; b.className = 'big show ' + cls; clearTimeout(ui.bt); if (ms) ui.bt = setTimeout(() => b.className = 'big', ms); },
    stats() { $('#alive').textContent = alive().length; $('#round').textContent = round || 1; },
    chat(p, text, cls = '') { const c = $('#chat'), hex = '#8d97c4'; /* بدون لون اللاعب: الذيب (المذيع) ما يعرف مين اختار وش */ c.appendChild(el('div', 'msg ' + cls, `<b style="--c:${hex}">${esc(p.name)}</b><span>${esc(text)}</span>`)); while (c.children.length > 6) c.firstChild.remove(); },
    sub(key, t0) { // كلمات الأغنية تضوي مع كل ضربة
        const [who, words, ck] = LINES[key], box = $('#sub'), hex = ck ? COLORS.find(c => c.k === ck).hex : ''; box.className = 'sub show ' + who;
        box.innerHTML = `<i>${who === 'wolf' ? 'الذيب' : 'الأم'}</i><p>${words.map(([w], i) => `<span${hex && i === (who === 'wolf' ? 2 : 1) ? ` style="--c:${hex}" class="col"` : ''}>${w}</span>`).join(' ')}</p>`;
        const id = run; words.forEach(([, b], i) => setTimeout(() => { if (id === run && box.querySelectorAll('p span')[i]) box.querySelectorAll('p span')[i].classList.add('on'); }, Math.max(0, (t0 + b * BEAT - A.now()) * 1000)));
    },
    noSub() { $('#sub').className = 'sub'; },
    board() {
        const g = $('#tiles'); g.innerHTML = '';
        tileCols(g); COLORS.slice(0, nCol).forEach((c, i) => { const b = el('button', 'tile', `<em>${i + 1}</em><strong>${c.n.replace('ال', '')}</strong><div class="who"></div>`); b.style.setProperty('--c', c.hex); b.type = 'button'; if ([3, 7, 9].includes(i)) b.classList.add('light'); b.onclick = () => me() && pick(me().id, i + 1); g.appendChild(b); });
    },
    boardFill() { document.querySelectorAll('#tiles .tile').forEach((t, i) => { t.classList.toggle('mine', !!me() && me().alive && me().color === i); }); /* ما نعرض مين اختار أي لون: المذيع هو الذيب */ $('#picked').textContent = `${alive().filter(p => p.color != null).length} / ${alive().length}`; },
    race() {
        const box = $('#lanes'); box.innerHTML = ''; chase.runners.forEach(r => { const d = el('div', 'lane' + (r.p.me ? ' me' : ''), `<b>${esc(r.p.name)}</b><div class="bar"><i class="w"></i><i class="k"></i></div><em class="tp" title="تكبيس بالثانية">👆 <span>0</span></em><small></small>`); d.style.setProperty('--c', COLORS[r.p.color].hex); box.appendChild(d); r.ui = { d, k: d.querySelector('.k'), w: d.querySelector('.w'), s: d.querySelector('small'), tp: d.querySelector('.tp'), tn: d.querySelector('.tp span') }; });
        $('#tap').hidden = true;
    },
};

// ================================================================ اللاعبين
/** اللاعبين من اللوبي (ولو اللوبي فاضي — مثل أزرار التجربة — يتعبّى بأسماء تجريبية) */
function makePlayers() {
    const names = shuffle(NAMES); players = []; pending = []; entryLocked = false; $('#ghAuto').dataset.lock = '0';
    const roster = lobby.length ? lobby.slice(0, CFG.max) : names.slice(0, 11).map((n, i) => ({ id: 'bot' + i, name: n }));
    roster.forEach(r => players.push({ id: r.id, name: r.name, look: r.look || null, avatar: r.avatar || null, winCard: r.winCard || null }));
    players = players.map((p, i) => ({ id: p.id, num: i + 1, name: p.name, avatar: p.avatar || null, winCard: p.winCard || null, me: !!p.me, bot: /^bot/.test(p.id), alive: true, color: null, look: p.look || null, seed: seedOf(p.id), skill: .75 + Math.random() * .5 }));
    round = 0; emptyCount = 0; ST.setKids(players); ui.stats(); $('#out').innerHTML = '';
}
/** رقم ثابت من معرّف اللاعب: نفس اللاعب ياخذ نفس الشخصية الافتراضية كل مرة */
const seedOf = id => { let h = 7; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 3 + h % 9973; };
function kill(p, why) { p.alive = false; lockEntry(); const o = $('#out'); o.prepend(el('div', 'gone', `<b>${esc(p.name)}</b><span>${why}</span>`)); while (o.children.length > 5) o.lastChild.remove(); ui.stats(); }
/** اختيار لون (من الشات أو من اللوحة): يقدر يغيّره لين يخلص الوقت */
function pick(id, n) {
    const p = byId(id) || players.find(x => idKey(x.id) === idKey(id)), c = n - 1; if (phase !== 'pick' || !p || !p.alive || !COLORS[c] || c >= nCol || p.color === c) return false;
    const k = kid(p); if (p.color == null && k) { ST.poof(k.g, ['#ffffff', '#8d97c4']); k.tag.visible = false; k.scaleTo = 0; k.spin = 10; }
    p.color = c; ui.chat(p, 'تخبّى ✓'); ui.boardFill(); A.sfx('tick', { gain: .8, rate: .8 + c * .05 }); return true;
}
/** الدخول التلقائي (سويتش بهيدر اللعب): اللي يكتب كلمة الدخول بنص المباراة.
 *  يطلع على طول لو اللاعبين يختارون ألوانهم (وباقي 4 ثواني على الأقل)، وإلا ينتظر لين مرحلة الألوان الجاية. */
function lateJoin(id, name, extra) {
    if (!CFG.auto || entryLocked || !players.length || !id || players.some(p => p.id === id) || pending.some(p => p.id === id)) return false;
    if (players.length + pending.length >= CFG.max) return false;
    const x = extra || {}, r = { id, name: String(name || id).slice(0, 24), look: x.look || null, avatar: x.avatar || null, winCard: x.winCard || null, frame: x.frame && x.frame.imageFilename ? x.frame : null };
    if (!lobby.some(p => p.id === id) && lobby.length < CFG.max) lobby.push(r); // «إعادة المباراة» تشمله
    pending.push(r); if (phase === 'pick' && pickEnd - A.now() > 4) flushLate(true); return true;
}
const LOCK_AT = 3; // الدخول التلقائي يتقفل لما يبقى هالعدد أو أقل، عشان المباراة تخلص
/** يقفل الدخول التلقائي (مرة وحدة بالمباراة) لما يبقى LOCK_AT لاعبين أو أقل، ويعلم المشاهدين بإشعار بالشاشة */
function lockEntry() {
    if (entryLocked || !CFG.auto || alive().length > LOCK_AT) return;
    entryLocked = true; pending = []; $('#ghAuto').dataset.lock = '1';
    const n = alive().length; notice(`انقفل الدخول!<small>${n === 1 ? 'باقي لاعب واحد' : n === 2 ? 'باقي لاعبين اثنين' : `باقي ${n} لاعبين`} — المباراة تكمل لين يطلع الفايز</small>`);
}
/** إشعار كبير تحت الهيدر */
function notice(html, ms = 5000) { const n = $('#notice'); n.innerHTML = html; n.classList.remove('show'); void n.offsetWidth; n.classList.add('show'); A.sfx('door', { gain: .5, rate: 1.2 }); clearTimeout(noticeT); noticeT = setTimeout(() => n.classList.remove('show'), ms); }
/** يدخّل المنتظرين للمباراة. place: يحطهم بالصف الحين (وقت اختيار الألوان)، وإلا scenePick يصفّهم مع الباقين */
function flushLate(place) {
    if (!pending.length || !ST) return;
    for (const r of pending.splice(0)) {
        const p = { id: r.id, num: players.length + 1, name: r.name, avatar: r.avatar || null, winCard: r.winCard || null, me: false, bot: false, alive: true, color: null, look: r.look, seed: seedOf(r.id), skill: .75 + Math.random() * .5, late: true };
        players.push(p); const k = ST.addKid(p);
        if (place) { const a = alive(), sp = ST.lineSpot(a.length - 1, a.length); ST.put(k, 'int', sp.x, sp.z, 0); k.tag.scale.set(1.5 * sp.f, .375 * sp.f, 1); k.mode = 'idle'; k.spin = 0; k.scale = .06; k.scaleTo = 1; k.g.visible = k.tag.visible = true; k.rig.mood('smile'); k.rig.play(0); ST.poof(k.g, ['#ffffff', '#ffd36b']); A.sfx('poof', { gain: .5, rate: 1.3 }); ui.chat(p, 'دخل اللعبة'); }
    }
    ui.stats(); if (place) ui.boardFill();
}
/** تكبيس اللاعب (لايك أو أكثر) */
const idKey = id => String(id == null ? '' : id).trim().toLowerCase().replace(/^tiktok:/, '').replace(/^@/, '');
function like(id, n = 1) { if (!chase || A.paused) return; n = Math.max(1, Math.min(60, Number(n) || 1)); const k = idKey(id), r = chase.runners.find(x => x.p.id === id || idKey(x.p.id) === k); if (r && r.state === 'run') { r.taps += n; if (chase.live) tapIn(r, n, chase.rt); else r.pre = (r.pre || 0) + n; tapPop(r, n); } }
/* مؤشر التكبيس بصف اللاعب فوق: «+N» يطلع من العدّاد مع كل دفعة توصل، والعدّاد يلمع (الدفعات القريبة تنجمع بنفس الرقم) */
function tapPop(r, n) {
    if (r.k && ST && ST.tapNum) ST.tapNum(r.k, n); /* «+N» فوق راسه بالمشهد */
    const u = r.ui; if (!u || !u.tp) return; const now = performance.now();
    if (u.pop && u.pop.isConnected && now - u.popT < 300) { u.popN += n; u.pop.textContent = '+' + u.popN; }
    else { const e = document.createElement('i'); e.className = 'pop'; e.textContent = '+' + n; u.tp.appendChild(e); setTimeout(() => e.remove(), 900); u.pop = e; u.popN = n; u.popT = now; }
    u.tp.classList.remove('got'); void u.tp.offsetWidth; u.tp.classList.add('got');
    const c = r.tc && r.tc.d; if (c && now - (r.tc.hitT || 0) > 160) { r.tc.hitT = now; c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); } // نبضة كرته تحت
}
/* لوحة التكبيس تحت: كرت لكل لاعب يركض (صورته واسمه)، عدّاده يزيد شوي شوي لين يوصل تكبيسه بالمطاردة،
   وشريطه = معدّل تكبيسه ÷ اللي يكفي للهروب (ESCAPE)، لونه من أحمر لأخضر */
const ESCAPE = [4, 4.5, 5.5];
function tapLive(on) {
    const L = $('#tapLive'); if (!L) return; L.hidden = !on; if (!on || !chase) return;
    const row = $('#tlRow'); row.innerHTML = ''; const n = chase.runners.length; L.classList.toggle('many', n > 5); L.classList.toggle('lots', n > 16);
    chase.runners.forEach(r => { const p = r.p, ini = [...p.name].find(ch => /[^\s_\d]/.test(ch)) || '؟';
        const d = el('div', 'tc', `<span class="av">${esc(ini)}${p.avatar ? `<img src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span><b>${esc(p.name)}</b><em>0</em><span class="pw"><i></i></span>`);
        d.style.setProperty('--c', COLORS[p.color] ? COLORS[p.color].hex : '#888'); row.appendChild(d); r.tc = { d, n: d.querySelector('em'), bar: d.querySelector('.pw i'), shown: 0 }; });
}
function tapLiveTick(C, real) {
    const L = $('#tapLive'); if (!L || L.hidden) return;
    for (const r of C.runners) { const t = r.tc; if (!t) continue;
        const tot = r.taps || 0; t.shown += (tot - t.shown) * (1 - Math.exp(-real * 6)); if (tot - t.shown < .5) t.shown = tot; const tx = String(Math.round(t.shown)); if (t.n.textContent !== tx) t.n.textContent = tx;
        const f = r.state === 'run' ? clamp((r.rate || (r.pre ? r.pre / 1.5 : 0)) / (ESCAPE[CFG.level] * 1.15)) : r.state === 'safe' ? 1 : 0;
        t.bar.style.transform = `scaleX(${f.toFixed(3)})`; t.d.style.setProperty('--h', Math.round(f * 120));
        t.d.classList.toggle('eaten', r.state === 'eaten' || r.state === 'grab'); t.d.classList.toggle('safe', r.state === 'safe'); }
}
/* تيك توك يرسل التكبيس دفعات، والفاصل بينها يختلف (ثانية، وأحياناً 3-5 ثواني). نحسب معدّل تكبيس كل لاعب بالثانية من
   الدفعات اللي وصلت بآخر 6 ثواني (مجموعها ÷ الوقت بين أولها وآخرها)، واللاعب يركض بسرعة هذا المعدّل بشكل متصل،
   وما يهدّي إلا إذا تأخرت الدفعة الجاية أكثر من ضعف الفاصل المعتاد (HOLD). أول دفعة تحرّكه على طول.
   الوقت هنا حقيقي (chase.rt)، فالتبطيء قرب الذيب ما يضخّم المعدّل. */
const HOLD = r => Math.min(6, Math.max(1.6, 2.2 * (r.gap || 1) + .5));
function tapIn(r, n, t) {
    const B = r.bt || (r.bt = []); if (r.lastT != null && t - r.lastT > 6) B.length = 0;
    B.push([t, n]); while (B.length > 2 && B[0][0] < t - 6) B.shift();
    let est; if (B.length >= 2) { const raw = t - B[0][0], span = Math.max(.8, B.length === 2 && !B[0][1] ? Math.min(3, raw) : raw); let s = 0; /* أول دفعة: من بداية المطاردة (لين 3 ثواني) */ for (let i = 1; i < B.length; i++) s += B[i][1]; est = s / span; r.gap = span / (B.length - 1); }
    else { r.gap = r.gap || 1; est = n / r.gap; }
    r.rate = r.rate ? r.rate * .3 + est * .7 : est; r.lastT = t;
}

// ================================================================ المشاهد
const shots = {
    room: { p: [1.3, 2.5, 8.1], l: [1.1, 1.05, 0], f: 42 },
    momDoor: { p: [-2.75, 1.5, 3.3], l: [-3.95, 1.22, .1], f: 40 },
    wolfDoor: t => ({ p: [3.0 - t * .05, 1.75, 6.05], l: [0, 1.72, 4.5], f: 36 }),
    crayon: i => { const x = -1.35 + i * .74; return { p: [x + .25, 1.35, 3.3], l: [x, .85, -1.5], f: 34 }; },
    window: { p: [-1.5, 1.9, 1.6], l: [-2.95, 2.1, -3.3], f: 42 },
};
const FRONT = { x: 0, z: 4.62 };
function wolfAt(x, z, ry, pose) { ST.wolf.root.position.set(x, 0, z); ST.wolf.root.rotation.y = ry; if (pose) ST.wolf.play(pose); }
function wolfWalk(x0, z0, x1, z1, dur, pose = 'sneak') { ST.wolf.play(pose); let t = 0, st = 0; const ry = Math.atan2(x1 - x0, z1 - z0); S.move = dt => { t += dt; const u = Math.min(1, t / dur); wolfAt(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, ry); S.focus.set(ST.wolf.root.position.x, 0, ST.wolf.root.position.z); if ((st += dt) > .56) { st = 0; A.sfx('step', { gain: .7 }); } if (u >= 1) S.move = null; }; }
function momHome() { ST.int.group.add(ST.mom.root); ST.mom.root.position.set(-3.75, 0, .25); ST.mom.root.rotation.y = -.62; ST.mom.play(0); S.momPose = 'listen'; S.momMood = 'focus'; }
/** عدد الألوان بالجولة: أول جولتين كل الألوان (10)، وبعدها لو اللاعبين أقل من 10 تصير الألوان أكثر منهم بلون واحد. */
let nCol = COLORS.length;
const colorsFor = (rd, n) => rd <= 2 ? COLORS.length : Math.min(COLORS.length, n + 1);
const tileCols = g => { g.style.setProperty('--n', nCol); g.style.setProperty('--nm', nCol <= 5 ? nCol : Math.ceil(nCol / 2)); };
function resetSet() { tapLive(false); $('#skip').hidden = true; S.move = null; S.scan = -1; S.danger = 0; S.slowTo = S.slow = 1; S.doorTo = S.doorNow = 0; S.inDoorTo = S.inDoorNow = 0; ST.int.win.open = ST.int.win.wind = 0; ST.claw.material.opacity = 0; ST.wolf.st.talk = 0; ST.wolf.st.look = ST.wolf.st.lookY = 0; ST.wolf.root.visible = ST.ext.gate.visible = true; S.momTalk = 0; chase = null; $('#tap').hidden = true; ST.int.crayons.forEach((c, i) => { c.dropTo = i < nCol ? 0 : 1; c.litTo = 0; c.g.visible = i < nCol; }); momHome(); ui.noSub(); }

/** 1) لوحة الألوان: كل لاعب يكتب رقم لونه، واللي ما يختار يقصى */
async function scenePick(id) {
    flushLate(false); round++; ST.restyle(round); /* كل جولة: لبس الأم والذيب يتغيّر */ const was = nCol; nCol = colorsFor(round, alive().length); players.forEach(p => { p.color = null; ST.setColor(p.id, null); }); resetSet(); ui.stats(); ui.board(); ui.boardFill(); $('#chat').innerHTML = '';
    alive().filter(p => p.lookDirty).forEach(p => { p.lookDirty = false; ST.refreshKid(p); }); // غيّر شكله بالبروفايل
    ST.lineUp(alive().map(kid)); players.filter(p => !p.alive).forEach(p => { kid(p).g.visible = false; }); S.momPose = null; ST.mom.root.position.set(-1.9, 0, 1.6); ST.mom.root.rotation.y = .5; ST.mom.play(3); S.momMood = 'smile';
    ST.view('int'); ST.cut('int', { p: [1.3, 3.4, 9.4], l: [1.1, .8, 0], f: 40 }); ST.glide('int', { p: [1.25, 3.05, 7.9], l: [1.2, .28, 0], f: 44 }, 1.4); A.loop('walk_loop', .45);
    ui.phase('pick'); ui.big(`الجولة ${round}<small>${nCol < was ? `الألوان صارت ${nCol} — اختر من 1 لين ${nCol}` : 'اختر لونك وتخبّى!'}</small>`, '', nCol < was ? 2400 : 1500);
    const t1 = A.now() + CFG.pick; pickEnd = t1;
    for (const p of alive()) if (p.bot) { // لاعبين البث يختارون بأنفسهم من الشات
        if (Math.random() < (alive().length > 4 ? .07 : 0)) continue; // ينسى يختار
        const c = Math.random() * nCol | 0; setTimeout(() => id === run && pick(p.id, c + 1), (1 + Math.random() * (CFG.pick - 3)) * 1000);
    }
    let last = -1; while (A.now() < t1) { const s = Math.ceil(t1 - A.now()); if (s !== last) { last = s; $('#clock').textContent = s; $('#clock').classList.toggle('hot', s <= 5); if (s <= 5) A.sfx('beep', { gain: .5 }); } $('#timebar').style.transform = `scaleX(${clamp((t1 - A.now()) / CFG.pick)})`; await wait(.08, id); if (alive().every(p => p.color != null) && t1 - A.now() > 2.4) break; }
    pickEnd = 0; ui.phase('scene'); await wait(.4, id); const lazy = alive().filter(p => p.color == null);
    if (lazy.length) await jumpOut(lazy, id); // اللي ما اختار لون: الأم تقوله «نط من الدريشة» ويطلع من اللعبة
    alive().forEach(p => { if (p.color != null) { ST.setColor(p.id, p.color); kid(p).g.visible = false; } });
}
/** اللي ما اختاروا لون يركضون للدريشة وينطّون منها برا البيت، ويطلعون من اللعبة */
async function jumpOut(lazy, id) {
    A.loop('', 0); S.momMood = 'scared'; S.momPose = 'shield'; ST.cut('int', { p: [1.6, 3.1, 3.4], l: [-1.8, 1.2, -2.6], f: 44 }); ST.glide('int', { p: [.9, 2.8, 2.1], l: [-2.5, 1.5, -3], f: 44 }, 2);
    ui.big(`ما اختاروا لون!<small>${lazy.map(p => esc(p.name)).join('، ')}</small>`, 'bad', 1700); A.play('mom_window', { at: A.now() + .1 });
    lazy.forEach(p => { kid(p).mode = 'shock'; kid(p).rig.mood('scared'); }); await wait(.45, id);
    const WX = -2.95, SILL = 1.45, IN_Z = -2.7, OUT_Z = -4.1, RUN = 6, AIR = .55; let w = 0;
    const js = lazy.map((p, i) => { const k = kid(p); return { p, k, at: Math.min(i * .12, 1.2), x: WX + (lazy.length > 1 ? (i % 3 - 1) * .32 : 0), done: false }; });
    A.sfx('whoosh', { gain: .9 }); A.sfx('door', { gain: .4, rate: 1.5 });
    S.move = dt => {
        w += dt; ST.int.win.open = clamp(w * 3.2); ST.int.win.wind = clamp(w * 2.6);
        for (const j of js) {
            if (j.done || w < j.at) continue; const k = j.k, g = k.g.position;
            if (j.air == null) { // يركض للدريشة
                if (k.mode !== 'run') { k.mode = 'run'; k.speed = 6; k.push = 0; k.fear = 1; k.tag.visible = true; }
                const dx = j.x - g.x, dz = IN_Z - g.z, d = Math.hypot(dx, dz);
                if (d < .08) { j.air = 0; j.y0 = g.y; A.sfx('whoosh', { gain: .6, rate: 1.3 }); } else { g.x += dx / d * Math.min(d, RUN * dt); g.z += dz / d * Math.min(d, RUN * dt); k.g.rotation.y = Math.atan2(dx, dz); }
            } else { // ينط من فوق عتبة الدريشة ويطيح برا
                j.air += dt; const u = clamp(j.air / AIR); k.g.rotation.y = Math.PI;
                g.z = IN_Z + (OUT_Z - IN_Z) * u; g.y = u < .55 ? SILL * Math.sin(u / .55 * Math.PI / 2) + .25 * Math.sin(u / .55 * Math.PI) : SILL * (1 - (u - .55) / .45) ** 2;
                if (u >= 1) { j.done = true; k.g.visible = false; k.g.position.y = 0; kill(j.p, 'نط من الدريشة'); A.sfx('drop', { gain: .6 }); }
            }
        }
    };
    const t0 = A.now(); while (js.some(j => !j.done) && A.now() - t0 < 5) await wait(.1, id);
    js.forEach(j => { if (!j.done) { j.done = true; j.k.g.visible = false; j.k.g.position.y = 0; kill(j.p, 'نط من الدريشة'); } });
    A.play('wolf_laugh', { gain: .7 }); await wait(.3, id); S.move = dt => { ST.int.win.open *= 1 - dt * 6; ST.int.win.wind *= 1 - dt * 6; }; await wait(.4, id); S.move = null; ST.int.win.open = ST.int.win.wind = 0; S.momPose = null; S.momMood = 'smile';
}
/** المذيع (الذيب) يختار اللون بنفسه من الشاشة أو برقمه من الكيبورد */
function askWolf(id) {
    const box = $('#wolfpick'), g = $('#wpTiles'); let res = null; g.innerHTML = '';
    tileCols(g); COLORS.slice(0, nCol).forEach((c, i) => { const b = el('button', 'tile', `<em>${i + 1}</em><strong>${c.n.replace('ال', '')}</strong>`); b.type = 'button'; b.style.setProperty('--c', c.hex); if ([3, 7, 9].includes(i)) b.classList.add('light'); b.disabled = !!ST.int.crayons[i].dropTo; b.onclick = () => { res = i; }; g.appendChild(b); });
    ui.noSub(); box.hidden = false; A.sfx('beep', { gain: .6 });
    return new Promise((ok, no) => { const f = () => { if (id !== run) { box.hidden = true; return no(new Stop()); } if (res != null) { box.hidden = true; return ok(res); } setTimeout(f, 50); }; f(); });
}
/** 2) الذيب جاي */
async function sceneArrive(id) {
    ui.phase('scene'); ui.noSub(); S.doorTo = S.doorNow = 0; momHome(); A.loop('walk_loop', .9); const n = A.play('night_loop', { loop: true, gain: .3 });
    const W = ST.wolf; ST.view('ext');
    if (round > 1) { // من الجولة 2: الذيب يوصل الباب على طول (المشي الطويل بأول جولة بس) — يوفّر 9 ثواني كل جولة
        S.focus.set(0, 0, 8); A.sfx('howl', { gain: .6 }); wolfWalk(0, 9.5, FRONT.x, FRONT.z, 2.4); ST.cut('ext', () => { const z = W.root.position.z; return { p: [.95, 2.75, z + 2.7], l: [-.1, 1.95, z - 2.5], f: 44 }; }); await wait(2.45, id);
    } else {
        wolfAt(-5.2, 25, 2.75, 'howl'); S.focus.set(-5, 0, 25); ST.cut('ext', t => ({ p: [-2.6 + t * .12, .55, 29.6 - t * .1], l: [-5.6, 2.6, 23], f: 40 })); A.sfx('howl', { gain: .9, at: A.now() + .25 }); await wait(3.1, id);
        wolfWalk(-1.4, 21, 0, 14.6, 4.6); ST.cut('ext', t => ({ p: [1.15, .34, 14.6 - t * .32], l: [-.3, .62 + t * .12, 18.6 - t * 1.15], f: 38 })); await wait(2.9, id);
        ST.cut('ext', t => ({ p: [-7.2 + t * .5, 3.6 - t * .16, 21.5 - t * .3], l: [0, 1.9, 6], f: 42 })); wolfWalk(0, 15.2, 0, 9, 3.6); await wait(3.2, id);
        wolfWalk(0, 8.4, FRONT.x, FRONT.z, 2.7); ST.cut('ext', () => { const z = W.root.position.z; return { p: [.95, 2.75, z + 2.7], l: [-.1, 1.95, z - 2.5], f: 44 }; }); await wait(2.75, id);
    }
    W.play('idle'); wolfAt(FRONT.x, FRONT.z, Math.PI); S.focus.set(0, 0, 4); A.loop('', 0); n.stop(1); await wait(.35, id);
}
/** يغنّي جملة على مازورتها */
function sing(key, t0, bar) {
    A.play(bar, { at: t0 }); A.play(key, { at: t0 }); ui.sub(key, t0); const wolf = LINES[key][0] === 'wolf'; ST.wolf.st.talk = wolf ? 1 : 0; S.momTalk = wolf ? 0 : 1; const id = run;
    setTimeout(() => { if (id === run) { ST.wolf.st.talk = 0; S.momTalk = 0; } }, (t0 - A.now() + BEAT * 3.6) * 1000);
}
/** 3) الأغنية عند الباب واختيار اللون. ترجع رقم اللون اللي فيه لاعبين */
async function sceneSong(id) {
    const W = ST.wolf; ST.view('ext'); wolfAt(FRONT.x, FRONT.z, Math.PI); S.focus.set(0, 0, 4); ST.cut('ext', shots.wolfDoor); ST.cut('int', shots.momDoor); W.play('idle');
    let T = A.now() + .12, skip = false; const next = async () => { T += BAR; while (!skip && A.now() < T - .03) await wait(.04, id); guard(id); };
    // زر «تخطي الأغنية»: الذيب يروح على طول لاختيار اللون
    const sk = $('#skip'); sk.hidden = false; sk.onclick = () => { skip = true; sk.hidden = true; A.stopAll(); ui.noSub(); ST.wolf.st.talk = 0; S.momTalk = 0; };
    A.play('bar_am', { at: T, gain: .8 }); await next();
    if (!skip) { W.play('knock', 18); sing('wolf_knock', T, 'bar_am'); for (let i = 0; i < 3; i++) { A.sfx('knock', { at: T + i * BEAT, gain: 1.2 }); setTimeout(() => { if (id === run) S.shake = .05; }, (T + i * BEAT - A.now()) * 1000); } await next(); }
    if (!skip) { ST.view('split', .3); S.momPose = 'listen'; W.play('idle'); wolfAt(FRONT.x, FRONT.z, 2.65); W.st.look = -.1; sing('mom_who', T, 'bar_am2'); await next(); }
    if (!skip) { ST.view('split', .66); wolfAt(FRONT.x, FRONT.z, 2.25); W.play('speak'); W.st.look = -.3; sing('wolf_iam', T, 'bar_dm'); S.momMood = 'scared'; await next(); }
    if (!skip) { ST.view('split', .34); S.momPose = 'brave'; S.momMood = 'focus'; W.play('angry'); sing('mom_iam', T, 'bar_am2'); await next(); }
    if (!skip) { ST.view('split', .66); W.play('speak'); sing('wolf_box', T, 'bar_dm2'); await next(); }
    if (!skip) { ST.view('split', .34); S.momPose = 'call'; W.play('think'); W.st.look = .3; sing('mom_which', T, 'bar_e2'); await next(); }
    sk.hidden = true; let quick = false; // quick: بعد لون فاضي يرجع الذيب يختار على طول بدون «اممم» ومرور النور
    // من الجولة 3: الألوان اللي ما اختارها أحد تطيح من العلبة، فالذيب يختار بس من الألوان اللي فيها لاعبين
    if (round > 2) { const empty = COLORS.map((_, i) => i).filter(i => i < nCol && !ST.int.crayons[i].dropTo && !alive().some(p => p.color === i));
        if (empty.length && empty.length < nCol) { ST.view('int'); ST.cut('int', { p: [2, 1.75, 5.4], l: [2, .8, -1.4], f: 46 }); A.sfx('drop');
            empty.forEach((i, j) => setTimeout(() => { if (run !== id) return; ST.int.crayons[i].dropTo = 1; ST.poof(ST.int.crayons[i].g, [COLORS[i].hex, '#ffffff']); }, j * 140));
            ui.big(`شلنا الألوان الفاضية<small>باقي ${nCol - empty.length} ألوان فيها لاعبين</small>`, 'low', 1900); await wait(2, id); T = A.now() + .12; } }
    for (let tries = 0; ; tries++) {
        const full = COLORS.map((_, i) => i).filter(i => alive().some(p => p.color === i)), none = COLORS.map((_, i) => i).filter(i => !full.includes(i) && !ST.int.crayons[i].dropTo);
        // «اممم»: وجه الذيب، وبعده النور يمر على الأقلام
        if ((skip && !tries) || quick) { ST.view('int'); S.momPose = 'shield'; S.momMood = 'scared'; ST.cut('int', { p: [2, 1.75, 5.4], l: [2, .8, -1.4], f: 46 }); } else {
        ST.view('ext'); W.play('think'); wolfAt(FRONT.x, FRONT.z, 1.9); W.st.look = -.25; ST.cut('ext', t => ({ p: [2.15, 1.95, 4.95], l: [0, 1.93, 4.5], f: 37 - t * 1.2 })); sing(tries ? 'wolf_ok' : 'wolf_hmm', T, tries ? 'bar_dm' : 'bar_f'); await until(T + BEAT * 2, id);
        ST.view('int'); S.momPose = 'shield'; S.momMood = 'scared'; ST.cut('int', { p: [2, 1.75, 5.4], l: [2, .8, -1.4], f: 46 }); let u = 0; S.move = dt => { u += dt; S.scan = (nCol - 1) / 2 * (1 + Math.sin(u * 3.3 - 1.2)); ST.int.crayons.forEach((k, i) => k.litTo = Math.abs(i - S.scan) < .6 ? 1 : 0); }; await next(); }
        const c = await askWolf(id); T = A.now() + .08;
        if (!alive().some(p => p.color === c)) { // لون فاضي: القلم ينفجر على طول، بدون صوت ولا مشهد الدريشة، والذيب يختار ثاني
            S.move = null; S.scan = -1; ST.int.crayons.forEach(k => k.litTo = 0); ST.int.crayons[c].dropTo = 1; ST.poof(ST.int.crayons[c].g, [COLORS[c].hex, '#ffffff']); S.shake = .08;
            ui.big(`اللون ${COLORS[c].n} فاضي!`, 'low', 1000); W.play('angry'); quick = true; await wait(.8, id); continue;
        }
        sing('wolf_pick_' + COLORS[c].k, T, 'bar_am'); await until(T + BEAT * 1.9, id);
        S.move = null; S.scan = c; ST.int.crayons.forEach((k, i) => k.litTo = i === c ? 1 : 0); ST.glide('int', shots.crayon(c), 7); A.sfx('whoosh', { gain: .6 }); await next();
        ST.int.crayons[c].dropTo = 1; A.sfx('drop'); const out = alive().filter(p => p.color === c);
        if (out.length) {
            emptyCount = 0; out.forEach((p, i) => { const k = kid(p); k.g.visible = true; k.scale = k.scaleTo = 1; k.spin = 0; k.g.rotation.y = 0; k.mode = 'shock'; k.rig.mood('scared'); k.tag.visible = true; k.g.position.z = -1.0 - (i / 4 | 0) * .55; k.g.position.x = -1.35 + c * .74 + ((i % 4) - (Math.min(4, out.length) - 1) / 2) * .62; });
            sing('mom_go_' + COLORS[c].k, T, 'bar_am2'); S.momPose = 'call'; ui.big(`<span style="color:${COLORS[c].hex}">${COLORS[c].n}</span><small>${out.map(p => esc(p.name)).join('، ')}</small>`, 'low', 2100); await next(); ui.noSub(); return c;
        }
    }
}
/** 4) المطاردة: لفة كاملة حول البيت، والذيب وراهم */
async function sceneChase(c, id) {
    S.move = null; S.scan = -1; const out = alive().filter(p => p.color === c), n = out.length, W = ST.wolf; ST.view('ext'); S.doorTo = 1; A.sfx('door', { gain: .7 }); S.inDoorTo = 0;
    ST.ext.group.add(ST.mom.root); ST.mom.root.position.set(.25, .12, 3.75); ST.mom.root.rotation.y = 0; S.momPose = 'call'; S.momMood = 'scared';
    chase = { wolf: -6.2, wv: 0, live: false, t: 0, eat: 0, target: null, runners: out.map((p, i) => ({ p, s: .2 - (i / 4 | 0) * .8, v: 0, energy: 0, bank: 0, taps: 0, state: 'run', lane: n === 1 ? 0 : ((i % 4) - (Math.min(4, n) - 1) / 2) * .82, botRate: 0, k: kid(p) })) };
    chase.runners.forEach(r => { ST.put(r.k, 'ext', 0, 0, 0); r.k.mode = 'ready'; r.k.tag.visible = true; r.k.rig.mood('scared'); ST.onTrack(r.k.g, r.s, r.lane); }); ST.onTrack(W.root, chase.wolf); W.play('idle'); W.st.look = 0; S.focus.set(0, 0, R); ui.phase('chase'); ui.race();
    ST.cut('ext', t => ({ p: [6.6 - t * .35, 1.3, R + 1.3 - t * .2], l: [-1.4, .95, R], f: 42 })); await wait(.25, id); ui.big('جهّز إصبعك!<small>كبّس عشان تهرب من الذيب</small>', 'btm', 1300); await wait(1.05, id);
    ST.cut('ext', t => { const p = W.root.position; return { p: [p.x + 2.6, 1.6, p.z + 1.7], l: [p.x, 1.9, p.z], f: 34 - t * 2 }; }); W.play('laugh'); A.play('wolf_laugh'); await wait(1, id);
    ST.cut('ext', { p: [4.6, .9, R + 1.4], l: [-1, .85, R], f: 44 }); W.play('point', 14);
    $('#tap').hidden = !chase.runners.some(r => r.p.me); tapLive(!chase.runners.some(r => r.p.me)); for (const k of [3, 2, 1]) { ui.big(String(k), 'cnt', 520); A.sfx('beep'); await wait(.55, id); } ui.big('اهرب!', 'cnt go', 800); A.sfx('go'); A.loop('chase_loop', .95); chase.live = true; W.play('laugh'); /* الذيب يوقف ثانية ونص (GRACE) وبعدها ينطلق */ chase.runners.forEach(r => { r.k.mode = 'run'; });
    // لقطات تتبدّل طول المطاردة
    const at = (s, lane, y) => { const a = s / R; return [Math.sin(a) * (R + lane), y, Math.cos(a) * (R + lane)]; }, foc = () => chase.focus || chase.runners[0],
        pack = f => chase.runners.reduce((m, r) => r.state === 'run' && r.s < f.s + 7 && r.s > m ? r.s : m, f.s); // أبعد واحد قريب، عشان الكاميرا ما تدخل بأحد
    const cams = [
        () => { const f = foc(); return { p: at(pack(f) + 4.6, .9, 1.45), l: at(f.s - 1.2, 0, 1.05), f: 46 }; },               // قدامهم والذيب وراهم
        () => ({ p: at(chase.wolf - 4.3, 1, 3.1), l: at(chase.wolf + 4, 0, .8), f: 50 }),                                 // من ورا الذيب
        () => { const f = foc(), m = (f.s + Math.max(chase.wolf, f.s - 6)) / 2; return { p: at(m + .8, 5.6, 2.1), l: at(m, 0, 1), f: 52 }; }, // من الجنب
        () => { const f = foc(), m = f.s - 1.5; return { p: at(m - 2.5, 5.5, 8.2), l: at(m + 1.2, -.6, .3), f: 46 }; },    // من فوق
        () => { const f = foc(); return { p: at(pack(f) + 2.7, -.75, .55), l: at(f.s - 2, .2, 1.25), f: 52 }; },               // عند الأرض
    ]; let ci = 0, ct = 0; ST.cut('ext', cams[0]);
    boostUI(); while (chase.runners.some(r => r.state === 'run')) { await wait(.1, id); boostUI(); if (!chase.eat && (ct += .1) > 3.6) { ct = 0; ci = (ci + 1) % cams.length; ST.cut('ext', cams[ci]); } if (chase.back) { chase.back = false; ct = 0; ST.cut('ext', cams[ci = 0]); } }
    chase.live = false; chase.over = true; boostUI(); ST.ext.gate.visible = false; S.slowTo = 1; $('#tap').hidden = true; tapLive(false); const won = chase.runners.filter(r => r.state === 'safe'), ate = chase.runners.filter(r => r.state === 'eaten'); A.loop('', 0); await wait(.5, id); ui.phase('scene');
    if (won.length) {
        const P = [2.2, 0, R - 2.9]; won.forEach((r, i) => { ST.put(r.k, 'ext', P[0] + ((i % 4) - (Math.min(4, won.length) - 1) / 2) * .95 - 1.6, P[2] - (i / 4 | 0) * .8, .2); r.k.mode = 'idle'; r.k.rig.mood('laugh'); r.k.rig.play([6, 4, 10, 2][i % 4]); }); S.momPose = null; ST.mom.play(4); S.momMood = 'laugh'; S.focus.set(0, 0, 8);
        W.root.visible = false; ST.cut('ext', t => ({ p: [2.7 - t * .25, 1.5, R + 3.4], l: [.45, 1.05, R - 4.6], f: 42 })); A.sfx('win'); A.play('mom_bravo', { at: A.now() + .3 }); ui.big(`${won.length > 1 ? 'نجوا' : 'نجا'} من الذيب!<small>${won.map(r => esc(r.p.name)).join('، ')}</small>`, 'good btm', 2700); ST.confetti(ST.wpos(won[0].k.g, 1)); await wait(1, id); ST.confetti(ST.wpos(won[0].k.g, 1.4)); await wait(2, id);
    }
    W.root.visible = true; wolfAt(-1.6, R + 3.2, .75, ate.length ? 'chew' : 'tired'); S.focus.set(-1.6, 0, R + 3); ST.cut('ext', t => ({ p: [.5 + t * .1, 1.75, R + 6.3], l: [-1.65, 1.6, R + 3.1], f: 36 }));
    if (ate.length) { A.play('wolf_yum'); ui.big(`${ate.length > 1 ? 'أكلهم' : 'أكله'} الذيب<small>${ate.map(r => esc(r.p.name)).join('، ')}</small>`, 'bad btm', 2500); await wait(1.7, id); W.play('laugh'); await wait(1.1, id); } else { A.sfx('lose'); ui.big('الذيب جاع!<small>كلهم وصلوا للأمان</small>', 'good btm', 2300); await wait(2.4, id); }
    for (const r of chase.runners) { r.k.rig.play(0); if (r.state === 'eaten') kill(r.p, 'أكله الذيب'); } chase = null; ST.ext.gate.visible = true; S.doorTo = 0; momHome();
}
/** حساب المطاردة كل إطار.
 *  سرعة الذيب لكل نمط (وتزيد 0.06 كل ثانية لين +1.2)، وأعلى سرعة للاعب = سرعة الذيب + 2 (6 / 6.5 / 7). اللي ما يكبّس يمشي 1.9. TAP_NEED: كم تكبيسة يحتاج اللاعب
 *  (أعلى = أصعب). تقريباً للهروب (محسوبة بنفس المعادلات): هادي 4 تكبيسات بالثانية، سريع 5، مسعور 6 — قبل كانت تكبيسة وحدة بالثانية تكفي، والتكبيسة القليلة تفلّت الكل. GRACE: ثواني يوقف فيها الذيب بعد «اهرب!»
 *  (كانت 3.5 عشان تكبيسات تيك توك المتأخرة توصل، وصارت 1.5). */
const WOLF_V = [4, 4.5, 5], TAP_NEED = [6, 7, 8], GRACE = 1.5, RUN_V = 1.9, EAT_T = 1;
/** انطلاقة الذيب: المذيع يضغطها وقت المطاردة (BOOSTS() مرات بكل مباراة)، فيزيد الذيب BOOST_V متر/ثانية لمدة BOOST_T ثانية. */
/*  بـ«سريع»: من 5 لـ10.5 تقريباً (ضعف سرعته). عدد الانطلاقات من الإعدادات (CFG.boosts، من 3 لـ10). */
const BOOST_V = 5.5, BOOST_T = 3.1, BOOSTS = () => clamp(Math.round(+CFG.boosts || 3), 3, 10);
let boostsLeft = BOOSTS();
const canBoost = () => CFG.boost && boostsLeft > 0 && chase && chase.live && chase.go && !(chase.boostT > 0) && chase.runners.some(r => r.state === 'run');
function boostUI() {
    const b = $('#boost'); if (!b) return; b.hidden = !(CFG.boost && chase && chase.live && !chase.over);
    b.disabled = !canBoost(); b.querySelector('.bn').innerHTML = Array.from({ length: BOOSTS() }, (_, i) => `<i class="${i < boostsLeft ? 'on' : ''}"></i>`).join('');
    b.classList.toggle('act', !!(chase && chase.boostT > 0));
}
function boost() {
    if (!canBoost()) return; boostsLeft--; chase.boostT = BOOST_T; ST.wolf.play('run', 28); A.sfx('howl', { gain: .8 }); A.sfx('whoosh');
    ui.big(`⚡ الذيب انطلق!<small>${boostsLeft ? `باقي له ${boostsLeft === 1 ? 'مرة وحدة' : boostsLeft === 2 ? 'مرتين' : boostsLeft + ' مرات'}` : 'خلصت انطلاقاته'}</small>`, 'btm', 1300); boostUI();
} // الذيب يوقف ثانية ونص بعد «اهرب!» وبعدها يركض
const DT = /[?&]designTest=1(&|$)/.test(location.search); // رابط التجربة: يبيّن كل كم ثانية توصل دفعة التكبيس
function chaseTick(dt, real = dt) {
    const C = chase, W = ST.wolf; if (!C) return; const hard = WOLF_V[CFG.level], top = hard + 2, need = TAP_NEED[CFG.level]; let lead = null, near = null;
    if (C.live) {
        C.t += dt; C.rt = (C.rt || 0) + real; if (C.t >= GRACE && !C.go) { C.go = true; W.play('run', 14); A.sfx('howl', { gain: .55 }); }
        if (C.boostT > 0 && (C.boostT -= dt) <= 0) { C.boostT = 0; if (!C.eat) ST.wolf.play('run', 14); }
        if (!C.armed) { C.armed = true; for (const r of C.runners) { if (r.pre) { r.rate = r.pre / 1.5; r.gap = 1; r.lastT = C.rt; r.bt = [[C.rt - 1.5, 0], [C.rt, r.pre]]; r.pre = 0; } else r.bt = [[C.rt, 0]]; } } // تكبيس العد 3-2-1 = بداية قوية
        const base = C.t < GRACE ? 0 : hard + Math.min(1.2, (C.t - GRACE) * .06) + (C.boostT > 0 ? BOOST_V : 0);
        C.wv += ((C.eat > 0 ? 0 : base) - C.wv) * (1 - Math.exp(-dt * (C.eat > 0 ? 3 : 6))); /* يوصل سرعته بنص ثانية تقريباً */ C.wolf += C.wv * dt;
        for (const r of C.runners) if (r.state === 'run') {
            if (r.p.bot) { r.botT = (r.botT || 0) - dt; if (r.botT <= 0) { r.botT = .5 + Math.random(); r.botRate = 7.2 * r.p.skill * (.55 + Math.random() * .85); } r.acc = (r.acc || 0) + r.botRate * real; while (r.acc >= 1) { r.acc--; like(r.p.id, 1); } }
            if (r.rate > 0 && C.rt - (r.lastT ?? 0) > HOLD(r)) r.rate *= Math.exp(-real); // وقف التكبيس: يهدّي شوي شوي
            r.energy = (r.rate || 0) / 1.1; r.v += ((RUN_V + (top - RUN_V) * Math.tanh(r.energy / need)) - r.v) * (1 - Math.exp(-dt * 3)); r.s += r.v * dt; if (!lead || r.s < lead.s) lead = r;
        }
        const mine = C.runners.find(r => r.p.me && r.state === 'run'); C.focus = mine || lead || C.focus;
        for (const r of C.runners) if (r.state === 'run') { if (r.s >= LAP) { r.state = 'safe'; r.k.mode = 'idle'; r.k.rig.play(6); r.k.rig.mood('laugh'); A.sfx('win', { gain: .7 }); ST.confetti(ST.wpos(r.k.g, .8), 26); } else if (r.s - C.wolf < 1.15 && !C.eat) { near = r; } }
        if (near) catchKid(near);
        if (C.eat > 0) { C.eat -= dt; if (C.eat <= 0) { C.eat = 0; C.back = true; S.slowTo = 1; if (C.runners.some(r => r.state === 'run')) W.play('run', 12); } }
        const gap = lead ? lead.s - C.wolf : 9; if (!C.eat) S.slowTo = lead && gap < 1.9 && lead.v < C.wv ? .55 : 1; W.st.lookY = 0;
    }
    if (!C.over) ST.onTrack(W.root, C.wolf, C.focus && C.live ? C.focus.lane * .6 : 0); if (C.live) S.focus.copy(C.focus ? C.focus.k.g.position : W.root.position);
    for (const r of C.runners) {
        const k = r.k; if (r.state === 'run') { ST.onTrack(k.g, r.s, r.lane); k.speed = r.v; k.push = clamp((r.rate || 0) / need); k.fear = r.s - C.wolf < 4.2 ? 1 : 0; if (C.live && (r.dust = (r.dust || 0) + dt * r.v) > 1.5) { r.dust = 0; ST.dust(ST.wpos(k.g)); } }
        else if (r.state === 'grab') { const h = ST.wpos(W.bones.Jaw); k.g.position.lerp(h, 1 - Math.exp(-dt * 9)); }
        if (r.ui) { r.ui.k.style.right = clamp(r.s / LAP) * 100 + '%'; r.ui.w.style.right = clamp(C.wolf / LAP, 0, .97) * 100 + '%'; r.ui.s.textContent = r.state === 'safe' ? 'نجا' : r.state === 'run' ? Math.max(0, Math.round(r.s - C.wolf)) + ' م' : 'أُكل'; r.ui.d.classList.toggle('hot', r.state === 'run' && r.s - C.wolf < 3); r.ui.d.dataset.state = r.state; const tr = String(r.state === 'run' ? Math.round(r.rate || (r.pre ? r.pre / 1.5 : 0)) : 0) + (DT && r.bt && r.bt.length > 1 ? ' · كل ' + r.gap.toFixed(1) + 'ث' : ''); if (r.ui.tn && r.ui.tn.textContent !== tr) r.ui.tn.textContent = tr; }
    }
    tapLiveTick(C, real); const m = C.runners.find(r => r.p.me); if (m) { $('#power').style.transform = `scaleX(${clamp(m.energy / (need * 1.6))})`; if (m.state !== 'run') $('#tap').hidden = true; }
}
function catchKid(r) {
    const W = ST.wolf, id = run; chase.eat = EAT_T; chase.boostT = 0; r.state = 'grab'; W.play('pounce', 20); S.slowTo = .32; r.k.mode = 'shock'; r.k.rig.mood('scared'); r.k.tag.visible = false; A.sfx('whoosh');
    ST.cut('ext', () => { const a = chase ? chase.wolf / R : 0, q = (l, s, y) => [Math.sin(a + s / R) * (R + l), y, Math.cos(a + s / R) * (R + l)]; return { p: q(2.4, 3.1, 1.15), l: q(0, .55, 1.45), f: 42 }; });
    setTimeout(() => { if (id !== run) return; ST.poof(r.k.g); A.sfx('chomp', { gain: 1.2 }); A.sfx('poof'); S.shake = .22; r.k.scaleTo = 0; r.k.spin = 18; r.state = 'eaten'; S.slowTo = .8; W.play('chew'); ui.big(`أكل ${esc(r.p.name)}!`, 'bad low', 1100); }, 620);
}
/** نتيجة المباراة لنظام نقاط المنصة (XP وعملات أيمن للاعبين والستريمر) — مرة وحدة لكل مباراة.
 *  بس لاعبين البث (tiktok:…): التجريبيين ما ينرسلون، لأن reportMatchPoints ترجع للاسم لو المعرّف مو تيك توك. */
function reportMatch(winner) {
    if (!matchAt || reported) return null; reported = true;
    const real = players.filter(p => /^tiktok:/.test(p.id)).map(p => ({ id: p.id, name: p.name }));
    if (!real.length || !window.AGPAuth || typeof AGPAuth.reportMatchPoints !== 'function') return null;
    return AGPAuth.reportMatchPoints({ players: real, winnerIds: winner && /^tiktok:/.test(winner.id) ? [winner.id] : [], teamGame: false, durationMs: Date.now() - matchAt });
}
// ================================================================ شاشة الفوز (نفس شاشة روليت الإقصاء)
/** خلفية سودا شفافة، وبطاقة الفايز (أو بطاقة الفوز اللي يملكها — js/agp-win-card.js)، والأزرار تحتها.
 *  p = الفايز، أو null لو فاز الذيب. pr = وعد نقاط المنصة (reportMatch) عشان نعرض نقاطه. */
function showWinScreen(p, pr) {
    const box = $('#winscr'), card = $('#wsCard'), n = players.length, GAME = 'أنا الذيب باكلكم';
    $('#wsTitle').textContent = p ? `🏆 الفائز في لعبة «${GAME}»` : `🐺 الذيب أكلهم كلهم!`;
    let pts = p && /^tiktok:/.test(p.id) && pr ? 'pending' : null;
    const wc = window.AymanGamesPlatform && AymanGamesPlatform.winCard, owner = p && { name: p.name, avatarUrl: p.avatar, winCard: p.winCard };
    const ptsLine = () => pts === 'pending' ? 'جارٍ احتساب النقاط' : typeof pts === 'number' ? `+${pts} نقطة` : 'النقاط للحسابات الموثّقة في الموقع';
    const draw = first => {
        if (p && wc && wc.canShow(owner)) { card.innerHTML = `<div class="ws-owned">${wc.renderHtml(owner, [ptsLine(), `المركز الأول من ${n} لاعب`, GAME], { pop: first, silent: !first })}</div>`; return; }
        const ini = p ? [...p.name].filter(c => /[^\s_\d]/.test(c)).slice(0, 2).join('') : '🐺';
        const main = !p ? `${n} لاعب` : pts === 'pending' ? '…' : typeof pts === 'number' ? `+${pts} نقطة` : '—';
        const sub = !p ? 'انأكلوا كلهم' : pts === 'pending' ? 'جارٍ احتساب النقاط' : typeof pts === 'number' ? 'تظهر في بروفايلك' : 'النقاط للحسابات الموثّقة في الموقع';
        card.innerHTML = `<div class="ws-std${first ? ' pop' : ''}${p ? '' : ' wolf'}"><svg class="ws-crown" width="60" height="40" viewBox="0 0 60 40" aria-hidden="true"><polygon points="6,36 4,15 15,25 30,5 45,25 56,15 54,36"/><circle cx="6" cy="13" r="4"/><circle cx="30" cy="4" r="4"/><circle cx="54" cy="13" r="4"/></svg>
            <div class="ws-body"><i class="ws-shine"></i><span class="ws-tag">WINNER</span><span class="ws-av">${esc(ini)}${p && p.avatar ? `<img src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>
            <b class="ws-name">${esc(p ? p.name : 'الذيب')}</b><div class="ws-pts"><b class="${typeof pts === 'number' ? 'num' : ''}">${main}</b><small>${sub}</small></div></div></div>`;
    };
    draw(true); box.hidden = false; void box.offsetWidth; box.classList.add('show'); document.body.dataset.ws = '1';
    if (pts === 'pending') pr.then(res => {
        if (box.hidden) return; const un = String(p.id).slice(7).toLowerCase();
        const aw = res && res.success && Array.isArray(res.awarded) ? res.awarded.find(a => String(a.tiktokUsername || '').toLowerCase() === un) : null;
        pts = aw ? aw.added : null; draw(false);
    }, () => { pts = null; draw(false); });
}
function hideIntro() { const b = $('#howto'); if (b) { b.hidden = true; b.classList.remove('show'); } }
function hideWinScreen() { hideIntro(); const b = $('#winscr'); b.hidden = true; b.classList.remove('show'); delete document.body.dataset.ws; }

/** 5) الفايز */
async function sceneWin(p, id) {
    const pr = reportMatch(p);
    resetSet(); ST.ext.gate.visible = false; ui.phase('win'); const k = kid(p); if (p.color == null) { p.color = 0; } ST.setColor(p.id, p.color); k.g.visible = true; k.scale = k.scaleTo = 1; k.spin = 0; ST.view('ext'); ST.put(k, 'ext', 0, R - 1.6, 0); k.mode = 'idle'; k.speed = 0; k.rig.play('win'); k.rig.mood('laugh'); k.tag.visible = true; S.doorTo = 1; S.focus.set(0, 0, R - 2);
    ST.ext.group.add(ST.mom.root); ST.mom.root.position.set(-1.7, 0, R - 2.6); ST.mom.root.rotation.y = .35; S.momPose = null; ST.mom.play(4); S.momMood = 'laugh'; wolfAt(2.5, R - 3.6, -.3, 'tired');
    ST.cut('ext', t => ({ p: [Math.sin(t * .28) * 2.6, 1.7, R + 4.2], l: [0, 1.05, R - 2], f: 40 })); A.loop('party_loop', 1); A.sfx('win'); A.play('mom_bravo', { at: A.now() + .5 });
    $('#winner').innerHTML = `<small>آخر واحد غلب الذيب</small><b>${esc(p.name)}</b>`; await wait(4.6, id); // احتفال شوي، وبعدها شاشة الفوز
    showWinScreen(p, pr);
}

/** 5ب) فوز الذيب: ما بقى ولا لاعب */
async function sceneWolfWin(id) {
    reportMatch(null); // فاز الذيب (المذيع): كل اللاعبين ياخذون نقاط المشاركة بس
    setTimeout(() => { if (id === run) showWinScreen(null, null); }, 4600);
    resetSet(); ST.ext.gate.visible = false; ui.phase('win'); S.doorTo = 0; momHome(); ST.view('ext'); const W = ST.wolf; W.root.visible = true;
    wolfAt(0, R + 2.6, 0, 'laugh'); W.st.look = 0; S.focus.set(0, 0, R + 2.6);
    ST.cut('ext', t => ({ p: [Math.sin(t * .25) * 2.4, 1.6, R + 8.6], l: [0, 2.1, R + 2.6], f: 40 })); A.sfx('howl'); A.play('wolf_laugh', { at: A.now() + 1.4 }); A.play('wolf_yum', { at: A.now() + 3.4 });
    $('#winner').innerHTML = '<small>أكلهم كلهم</small><b>الذيب فاز!</b>'; await wait(1.4, id); W.play('laugh');
    for (let i = 0; i < 4; i++) { await wait(2, id); W.play(i % 2 ? 'laugh' : 'chew'); }
}

// ================================================================ شرح اللعبة (بعد اللوبي وقبل أول جولة)
async function sceneIntro(id) {
    const box = $('#howto');
    $('#htSteps').innerHTML = [
        ['🎨', 'اكتب رقم لون من 1 لين 10 بالشات', `وتتخبّى ورا اللون. عندك ${CFG.pick} ثانية كل جولة`],
        ['🪟', 'اللي ما يختار لون ينط من الدريشة', 'ويطلع من اللعبة'],
        ['🐺', 'الذيب يغني ويختار لون', 'الذيب هو المذيع، وما يعرف مين متخبّي ورا أي لون'],
        ['❤️', 'كبّسوا بسرعة واهربوا!', 'اللي متخبّين ورا لون الذيب يهربون بالتكبيس، واللي يمسكه ياكله'],
        ['🏆', 'آخر واحد يبقى يفوز', 'ولو انأكلوا كلهم، يفوز الذيب']
    ].map(([i, t, d], n) => `<li style="--d:${(.15 + n * .12).toFixed(2)}s"><span class="ht-ico" aria-hidden="true">${i}</span><span class="ht-txt"><b>${t}</b><small>${d}</small></span></li>`).join('');
    ST.view('ext'); wolfAt(.2, R + 3.1, .5, 'idle'); S.focus.set(0, 0, R); ST.cut('ext', t => ({ p: [3.4 + Math.sin(t * .15) * .5, 1.2, R + 8.2], l: [-2, 2.35, R - 2], f: 42 }));
    A.loop('night_loop', .3); box.hidden = false; void box.offsetWidth; box.classList.add('show'); $('#htGo').focus({ preventScroll: true });
    try {
        // ما تبدأ لحالها: تنتظر المذيع يسكّرها بالزر (أو تنلغى لو طلع من المباراة)
        await new Promise((ok, no) => { let done = false; $('#htGo').onclick = () => { done = true; ok(); }; const f = () => { if (done) return; if (id !== run) return no(new Stop()); setTimeout(f, 100); }; f(); });
    } finally { box.classList.remove('show'); box.hidden = true; }
    for (const k of [3, 2, 1]) { ui.big(String(k), 'cnt', 640); A.sfx('beep'); await wait(.8, id); } // عد تنازلي، وبعدها تبدأ
    ui.big('يلا!', 'cnt go', 700); A.sfx('go'); await wait(.7, id);
}

// ================================================================ تسلسل اللعبة
/** إيقاف مؤقت / استئناف (زر الهيدر أو P): الساعة والصوت والمشهد يتجمّدون، والتكبيس ما ينحسب وهو واقف */
/** الإعدادات داخل اللعبة: نفس #sets ينتقل لنافذة #setScr، واللعبة توقف لين يرجع (لو كانت شغّالة) */
let setsState = null;
function openSets(on) {
    const scr = $('#setScr'), g = $('#sets');
    if (on) {
        if (!document.body.classList.contains('playing') || !scr.hidden) return; setsState = { paused: !A.paused, boosts: BOOSTS() }; if (setsState.paused) setPause(true);
        renderSets(); $('#setBody').appendChild(g); scr.hidden = false; $('#setGo').focus({ preventScroll: true });
    } else {
        if (scr.hidden) return; scr.hidden = true; $('#menu .agps-body').appendChild(g); const st = setsState || {}; setsState = null;
        if (st.boosts != null && BOOSTS() !== st.boosts) boostsLeft = clamp(boostsLeft + BOOSTS() - st.boosts, 0, BOOSTS()); // عدد الانطلاقات تغيّر بنص المباراة
        boostUI(); const k = $('#ghKey'); if (k) k.textContent = CFG.keyword; if (st.paused) setPause(false); else $('#setBtn').focus({ preventScroll: true });
    }
}
function setPause(on) {
    on = !!on && document.body.classList.contains('playing'); if (on === A.paused) return; if (on) { A.pause(); $('#volPop').hidden = true; } else A.unpause();
    S.paused = on; $('#pauseScr').hidden = !on; const b = $('#pauseBtn'); b.setAttribute('aria-pressed', on); b.title = on ? 'استئناف (P)' : 'إيقاف مؤقت (P)'; b.setAttribute('aria-label', on ? 'استئناف' : 'إيقاف مؤقت'); if (!on) b.focus({ preventScroll: true }); else $('#pzGo').focus();
}
async function play(from = 'pick', opts = {}) {
    openSets(false); setPause(false); const id = ++run; hideWinScreen(); A.stopAll(); await A.resume(); document.body.classList.add('playing'); dispatchEvent(new Event('wolf:play')); $('#winner').innerHTML = ''; $('#big').className = 'big'; resetSet(); ui.phase('scene');
    try {
        if (from === 'pick' || !players.length || alive().length < 2) makePlayers();
        if (opts.intro) await sceneIntro(id); // شرح اللعبة بعد اللوبي وقبل أول جولة
        if (from === 'pick') nCol = COLORS.length; // مباراة جديدة: كل الألوان
        boostsLeft = BOOSTS(); // انطلاقات الذيب تتصفّر مع كل مباراة
        if (from === 'pick') { matchAt = Date.now(); reported = false; } else matchAt = 0; // أزرار التجربة ما تنحسب
        if (from === 'win') { round = Math.max(1, round); return await sceneWin(me() && me().alive ? me() : alive()[0], id); }
        if (from !== 'pick') { round = Math.max(1, round); resetSet(); alive().forEach((p, i) => { p.color = p.color ?? (i * 3) % 9; const k = kid(p); k.g.visible = true; k.scale = k.scaleTo = 1; k.spin = 0; ST.put(k, 'int', 0, 0, 0); ST.goHide(p.id, p.color); k.g.position.set(k.to.x, 0, k.to.z); }); ui.stats(); }
        if (from === 'arrive') await sceneArrive(id);
        if (from === 'arrive' || from === 'song') await sceneChase(await sceneSong(id), id);
        if (from === 'chase') await sceneChase((me() && me().alive ? me() : alive()[0]).color, id);
        for (; ;) {
            const a = alive(); if (a.length === 1) return await sceneWin(a[0], id);
            if (!a.length) return await sceneWolfWin(id); // انقصوا كلهم (آخر اللي باقين أكلهم بنفس المطاردة) ← يفوز الذيب
            const before = a.slice(); await scenePick(id); if (alive().length < 2) continue;
            before.forEach(p => p.last = round); await sceneArrive(id); await sceneChase(await sceneSong(id), id);
        }
    } catch (e) { if (!(e instanceof Stop)) { console.error(e); throw e; } }
}
function menu() { openSets(false); setPause(false); hideWinScreen(); try { document.documentElement.setAttribute('data-agps-theme', localStorage.getItem('agp-theme') === 'dark' ? 'dark' : 'light'); } catch (e) { } run++; A.stopAll(); document.body.classList.remove('playing'); resetSet(); ui.phase('menu'); $('#big').className = 'big'; ST.view('ext'); wolfAt(.2, R + 3.1, .5, 'idle'); S.focus.set(0, 0, R); ST.wolf.st.look = 0; ST.cut('ext', t => ({ p: [3.4 + Math.sin(t * .15) * .5, 1.2, R + 8.2], l: [-2, 2.35, R - 2], f: 42 })); }

// ================================================================ شاشة الإعدادات (نفس قالب روليت الإقصاء: css/agp-settings-screen.css)
const SETS = [
    { t: 'الدخول', rows: [
        { k: 'keyword', type: 'text', l: 'كلمة الدخول', ph: 'اكتب كلمة الدخول' },
        { k: 'max', type: 'num', l: 'الحد الأقصى للاعبين', min: 4, max: 100 }] },
    { t: 'المباراة', rows: [
        { k: 'pick', type: 'seg', l: 'وقت اختيار اللون (ثانية)', opts: [[20, '20'], [25, '25'], [30, '30']] },
        { k: 'level', type: 'seg', l: 'سرعة الذيب', opts: [[0, 'هادي'], [1, 'سريع'], [2, 'مسعور']] },
        { k: 'boost', type: 'tog', l: '⚡ انطلاقة الذيب', d: 'زر يطلع للمذيع وقت المطاردة: يضغطه (أو زر المسافة) والذيب يصير أسرع بالضعف 3 ثواني، فيلحق اللاعب السريع اللي قدامه' },
        { k: 'boosts', type: 'num', l: 'عدد الانطلاقات', d: 'كم مرة يقدر المذيع يستخدم الانطلاقة بالمباراة كلها (من 3 لـ10)', min: 3, max: 10 }] },
    { t: 'الرسومات', full: true, rows: [
        { k: 'gfx', type: 'seg', l: 'جودة الرسومات', d: () => (ST && ST.quality.lowered ? `خففناها الحين لـ«${ST.quality.name}» عشان التقطيع — ` : ST && CFG.gfx === 'auto' ? `جهازك: ${ST.quality.name} — ` : '') + 'ذكية: لو صار تعليق أو تقطيع تخفّ لحالها، وترجع لما تمشي سلسة',
            opts: [['auto', 'تلقائي'], [0, 'ضعيفة جداً'], [1, 'ضعيفة'], [2, 'متوازنة'], [3, 'قوية']], set: v => ST && ST.setQuality(v) }] }];
const ACC = 'linear-gradient(90deg, #7c3aed, #a855f7)'; // ألوان المنصة (روليت الإقصاء)
const segStyle = (b, on) => { b.style.background = on ? ACC : 'transparent'; b.style.color = on ? '#fff' : '#a8a3b5'; b.style.boxShadow = on ? '0 6px 20px rgba(139,92,246,.4)' : 'none'; };
const swStyle = (b, on) => { b.setAttribute('aria-checked', on); b.style.justifyContent = on ? 'flex-start' : 'flex-end'; b.style.background = on ? ACC : 'rgba(255,255,255,.12)'; };
function renderSets() {
    const box = $('#sets'); box.innerHTML = '';
    SETS.forEach((sec, si) => {
        const C = el('section', 'agps-card', `<div class="agps-card-head"><span class="agps-card-ico" data-t="${sec.t}" aria-hidden="true"></span><span class="agps-card-title">${sec.t}</span></div>`);
        C.style.animationDelay = (si * .08).toFixed(2) + 's'; if (sec.full) C.style.gridColumn = '1 / -1';
        sec.rows.forEach(r => {
            const row = el('div', 'agps-row', `<div class="agps-label">${r.dot ? `<span class="agps-dot" style="background:${r.dot};box-shadow:0 0 8px ${r.dot}"></span>` : ''}<div class="agps-label-text"><span class="agps-name">${r.l}</span>${r.d ? `<span class="agps-hint">${typeof r.d === 'function' ? r.d() : r.d}</span>` : ''}</div></div>`); let c;
            if (r.type === 'seg') { c = el('div', 'agps-seg'); r.opts.forEach(([v, n]) => { const b = el('button', 'agps-seg-btn', n); b.type = 'button'; segStyle(b, CFG[r.k] === v); b.onclick = () => { CFG[r.k] = v; save(); c.querySelectorAll('button').forEach(x => segStyle(x, x === b)); if (r.set) { r.set(v); const h = row.querySelector('.agps-hint'); if (h && typeof r.d === 'function') h.textContent = r.d(); } }; c.append(b); }); }
            else if (r.type === 'num') {
                c = el('div', 'agps-stepper', `<button type="button" class="agps-step" aria-label="إنقاص">−</button><input class="agps-num" type="text" inputmode="numeric" aria-label="${r.l}"><button type="button" class="agps-step" aria-label="زيادة">+</button>`);
                const [dn, inp, up] = c.children, set = v => { CFG[r.k] = clamp(Math.round(+v || r.min), r.min, r.max); inp.value = CFG[r.k]; save(); lobbyUI(); };
                inp.value = CFG[r.k]; dn.onclick = () => set(CFG[r.k] - 1); up.onclick = () => set(CFG[r.k] + 1); inp.onchange = () => set(String(inp.value).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660));
            }
            else if (r.type === 'tog') { c = el('button', 'agps-switch', '<span class="agps-knob"></span>'); c.type = 'button'; c.setAttribute('role', 'switch'); c.setAttribute('aria-label', r.l); swStyle(c, !!CFG[r.k]); c.onclick = () => { CFG[r.k] = !CFG[r.k]; swStyle(c, CFG[r.k]); save(); lobbyUI(); }; }
            else { c = el('input', 'agps-input'); c.value = CFG[r.k]; c.placeholder = r.ph || ''; c.maxLength = 16; c.oninput = () => { CFG[r.k] = c.value.trim() || 'ذيب'; save(); lobbyUI(); }; }
            row.append(c); C.append(row);
        });
        box.append(C);
    });
}
/** خلفية الشاشتين: توهجات بنفسجية ونجوم ومربعات — نفس buildFx بروليت الإقصاء */
function buildFx() {
    const r = (a, b) => a + Math.random() * (b - a); let h = '';
    [['top:-20%;right:-10%;width:900px;height:900px', '.22', '124,58,237'], ['top:30%;left:-15%;width:800px;height:800px', '.12', '139,92,246'], ['bottom:-30%;left:35%;width:1000px;height:700px', '.1', '168,85,247']]
        .forEach(([p, o, c]) => { h += `<i style="${p};background:radial-gradient(circle, rgba(${c},${o}), transparent 65%)"></i>`; });
    for (let i = 0; i < 90; i++) { const z = i % 9 ? 1.5 : 3; h += `<b style="left:${r(0, 100)}%;top:${r(0, 100)}%;width:${z}px;height:${z}px;background:rgba(255,255,255,${r(.12, .35).toFixed(2)})"></b>`; }
    [[88, 14, 14, 1], [73, 82, 18, 0], [16, 66, 10, 1], [42, 8, 12, 0]].forEach(([x, y, z, f]) => { h += `<s style="left:${x}%;top:${y}%;width:${z}px;height:${z}px;${f ? 'background:rgba(139,92,246,.45)' : 'border:1.5px solid rgba(139,92,246,.35)'}"></s>`; });
    document.querySelectorAll('.agps-fx').forEach(f => { f.innerHTML = h; });
}

// ================================================================ اللوبي (نفس لوبي روليت الإقصاء)
const CARD_W = 359, TAB_W = 26, TAB_H = 46, RATIO = 4.96; // بطاقة اللاعب مع لسان الإقصاء: حجم ثابت بكل الشاشات
const rowH = w => Math.max(64, Math.round(w * .29));
const KICK_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.6"></circle><path d="M2.5 20c.6-3.6 3.3-5.6 6.5-5.6s5.9 2 6.5 5.6"></path><line x1="16.5" y1="11" x2="22" y2="11"></line></svg>';
/** شكل البروفايل يوصل مع كل تعليق: لو اللاعب غيّره وهو باللوبي أو باللعبة، يتحدّث.
 *  باللوبي يطلع مع بداية المباراة، وبنص المباراة تنبني شخصيته من جديد مع بداية الجولة الجاية (مو وسط المطاردة). */
const lookKey = l => l ? JSON.stringify(l) : '';
function syncLook(id, look) {
    look = look || null; const k = lookKey(look);
    for (const x of lobby.concat(pending)) if (x.id === id && lookKey(x.look) !== k) x.look = look;
    const p = players.find(x => x.id === id); if (p && lookKey(p.look) !== k) { p.look = look; p.lookDirty = true; if (phase === 'lobby' || phase === 'menu') p.lookDirty = false; }
}
/** يدخل لاعب للوبي (من الشات أو التجربة). يرجع false لو مكرر أو اللوبي ممتلئ */
function join(id, name, extra) {
    if (!id || lobby.some(p => p.id === id)) return false;
    if (lobby.length >= CFG.max) { toast('اللوبي ممتلئ'); return false; }
    const x = extra || {}; const p = { id, name: String(name || id).slice(0, 24), look: x.look || null, avatar: x.avatar || null, winCard: x.winCard || null, frame: x.frame && x.frame.imageFilename ? x.frame : null }; lobby.push(p); lobbyUI();
    // دخولية اللاعب (js/agp-entrance.js): تطلع بس للي عنده دخولية مفعّلة، مرة لكل دخول للوبي
    const AE = window.AymanGamesPlatform && AymanGamesPlatform.entrance; if (AE && x.entrance && x.entrance.templateKey) try { AE.play({ id, name: p.name, avatarUrl: p.avatar, frame: p.frame, entrance: x.entrance }, { rejoin: true }); } catch (e) { console.warn('wolf: entrance', e); }
    return true;
}
function kick(id) { lobby = lobby.filter(p => p.id !== id); lobbyUI(); }
let toastT = 0; function toast(t) { let e = $('.lob-toast'); if (!e) { e = el('div', 'lob-toast'); document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 2200); }
function perRow() { const vw = innerWidth, w = Math.min(vw, 1560) - 28 - 2 * Math.min(30, Math.max(18, vw * .024)) - 4, g = Math.min(40, Math.max(24, vw * .026)); return Math.max(1, Math.min(3, Math.floor((w + g) / (CARD_W + g)))); }
function plainCard(p) {
    const ini = [...p.name].find(ch => /[^\s_\d]/.test(ch)) || '؟';
    const d = el('div', 'lob-plain', `<div class="lob-pill"><span class="lob-av">${esc(ini)}${p.avatar ? `<img src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span><span class="lob-nm" dir="rtl">${esc(p.name)}</span></div><button type="button" class="lob-kick" aria-label="إقصاء ${esc(p.name)}" title="إقصاء">${KICK_SVG}</button>`);
    d.dir = 'ltr'; d.querySelector('.lob-kick').onclick = () => kick(p.id); return d;
}
/** بطاقة بإطار اللاعب (AGP.playerCard) — نفس ER.frameCard: لوح الاسم بنص الصف، ولسان الإقصاء ملتصق بنهاية الإطار */
function framedCard(p, cell) {
    const PC = window.AymanGamesPlatform && AymanGamesPlatform.playerCard; if (!PC) return plainCard(p);
    const w = Math.floor(cell.clientWidth) || CARD_W, H = rowH(w);
    const d = el('div', 'lob-framed'), box = el('div', 'lob-fbox'); d.style.height = H + 'px'; box.style.visibility = 'hidden';
    box.innerHTML = '<div>' + PC.renderHtml({ id: p.id, name: p.name, avatarUrl: p.avatar, frame: p.frame }, { showFrame: true, fullFrame: true, basePath: '../../', size: Math.max(20, Math.floor((w - TAB_W) / RATIO)) }) + '</div>';
    const k = el('button', 'lob-kick', KICK_SVG); k.type = 'button'; k.title = 'إقصاء'; k.setAttribute('aria-label', 'إقصاء ' + p.name); k.onclick = () => kick(p.id); box.append(k); d.append(box);
    requestAnimationFrame(() => {
        const plates = box.querySelectorAll('[data-agp-pcard-name="1"]');
        plates.forEach(pl => { const ph = pl.clientHeight; if (ph) { pl.style.fontSize = Math.max(9, Math.min(22, Math.round(ph * .65))) + 'px'; pl.style.lineHeight = '1.2'; } });
        try { PC.fitAllNames(box); } catch (e) { }
        const bb = box.getBoundingClientRect(), pl = plates[0];
        if (pl) { const rr = pl.getBoundingClientRect(), c = box.firstChild.getBoundingClientRect(); box.style.marginTop = Math.round(H / 2 - (rr.top - bb.top + rr.height / 2)) + 'px'; k.style.left = Math.round(c.right - bb.left) + 'px'; k.style.top = Math.round(rr.top - bb.top + rr.height / 2 - TAB_H / 2) + 'px'; }
        else { k.style.left = Math.round(box.firstChild.getBoundingClientRect().right - bb.left) + 'px'; k.style.top = Math.round(H / 2 - TAB_H / 2) + 'px'; }
        box.style.visibility = 'visible';
    });
    return d;
}
function lobbyUI() {
    $('#lKey').textContent = CFG.keyword; $('#lMax').textContent = CFG.max; $('#lCount').textContent = lobby.length;
    $('.lob-card').classList.toggle('has', lobby.length > 0); const n = lobby.length;
    $('#start').style.opacity = n < 2 ? .4 : 1;
    const L = $('#lList'); L.style.gridTemplateColumns = `repeat(${perRow()}, min(${CARD_W}px, 100%))`;
    if ($('body').dataset.phase !== 'lobby') return;
    const have = new Map([...L.children].map(x => [x.dataset.id, x]));
    have.forEach((x, id) => { if (!lobby.some(p => p.id === id)) x.remove(); });
    lobby.forEach(p => { if (have.has(p.id)) return; const cell = el('div', 'lob-cell'); cell.dataset.id = p.id; L.append(cell); cell.append(p.frame ? framedCard(p, cell) : plainCard(p)); });
}
function relayoutLobby() { $('#lList').innerHTML = ''; lobbyUI(); }
function toLobby() { document.documentElement.removeAttribute('data-agps-theme'); ui.phase('lobby'); relayoutLobby(); } // اللوبي درجته ثابتة دائماً

// ================================================================ الأزرار
function bindUI() {
    if (/[?&]demo=1(&|$)/.test(location.search)) document.body.classList.add('demo'); // أزرار مشاهد التجربة (#jump) تطلع بس برابط التجربة
    buildFx(); renderSets(); lobbyUI();
    $('#toLobby').onclick = toLobby; document.querySelector('[data-back]').onclick = menu;
    document.querySelector('[data-exit]').onclick = () => { location.href = '../../games.html'; };
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (phase === 'lobby') relayoutLobby(); }, 150); });
    $('#start').onclick = () => { if (lobby.length < 2) return toast('يحتاج لاعبين على الأقل'); play('pick', { intro: true }); }; document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { b.blur(); play(b.dataset.go); }); $('#exit').onclick = menu; $('#again').onclick = () => play('pick');
    const autoUI = () => { const b = $('#autoSw'); b.setAttribute('aria-checked', CFG.auto ? 'true' : 'false'); $('#ghAuto').dataset.on = CFG.auto ? '1' : '0'; $('#ghKey').textContent = CFG.keyword; };
    $('#autoSw').onclick = e => { CFG.auto = !CFG.auto; save(); autoUI(); e.currentTarget.blur(); toast(CFG.auto ? `الدخول التلقائي شغّال — اكتبوا «${CFG.keyword}»` : 'الدخول التلقائي مقفّل'); }; autoUI(); window.addEventListener('wolf:play', autoUI);
    $('#newMatch').onclick = () => { lobby = []; players = []; matchAt = 0; menu(); lobbyUI(); }; // مباراة جديدة: تصفير اللاعبين ← الإعدادات، والدخول يبدأ من جديد باللوبي
    $('#winExit').onclick = () => { run++; A.stopAll(); location.href = '../../games.html'; };
    // مستوى الصوت: زر السماعة يفتح شريط (0–100، الافتراضي 50 ويتحفظ)
    const vb = $('#mute'), vp = $('#volPop'), vi = $('#vol'), setVol = v => { CFG.vol = clamp(Math.round(+v), 0, 100); vi.value = CFG.vol; $('#volV').textContent = CFG.vol; A.volume(CFG.vol / 100); vb.setAttribute('aria-pressed', CFG.vol === 0 ? 'true' : 'false'); };
    $('#pauseBtn').onclick = () => setPause(!A.paused); $('#pzGo').onclick = () => setPause(false);
    // ملء الشاشة: يطلع الزر بس لو المتصفح يدعمه (آيفون سفاري ما يدعمه للصفحات)
    const D = document, fsEl = () => D.fullscreenElement || D.webkitFullscreenElement, fb = $('#fsBtn');
    const fsUI = () => { const on = !!fsEl(); fb.setAttribute('aria-pressed', on); fb.title = on ? 'خروج من ملء الشاشة (F)' : 'ملء الشاشة (F)'; fb.setAttribute('aria-label', on ? 'خروج من ملء الشاشة' : 'ملء الشاشة'); };
    const fsToggle = () => { const E = D.documentElement; try { if (fsEl()) (D.exitFullscreen || D.webkitExitFullscreen).call(D); else { const r = (E.requestFullscreen || E.webkitRequestFullscreen).call(E); if (r && r.catch) r.catch(() => { }); } } catch (e) { } };
    fb.hidden = !(D.fullscreenEnabled || D.webkitFullscreenEnabled); fb.onclick = fsToggle; D.addEventListener('fullscreenchange', fsUI); D.addEventListener('webkitfullscreenchange', fsUI);
    addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && $('#setScr').hidden && !/^(INPUT|TEXTAREA)$/.test(D.activeElement && D.activeElement.tagName)) fsToggle(); });
    $('#setBtn').onclick = () => openSets(true); $('#setGo').onclick = $('#setX').onclick = () => openSets(false);
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#setScr').hidden) { e.preventDefault(); openSets(false); } }, true);
    addEventListener('keydown', e => { if (e.code === 'KeyP' && !e.repeat && $('#setScr').hidden && !/^(INPUT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName)) setPause(!A.paused); });
    const volOpen = o => { vp.hidden = !o; vb.setAttribute('aria-expanded', o ? 'true' : 'false'); };
    setVol(CFG.vol); vi.oninput = () => setVol(vi.value); vi.onchange = save;
    vb.onclick = e => { e.stopPropagation(); volOpen(vp.hidden); };
    addEventListener('pointerdown', e => { if (!vp.hidden && !e.target.closest('.gh-vol')) volOpen(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !vp.hidden) { volOpen(false); vb.focus(); } });
    $('#boost').onclick = boost;
    const tap = () => { if (me() && chase && chase.live) { like(me().id, 1); const t = $('#tap'); t.classList.remove('hit'); void t.offsetWidth; t.classList.add('hit'); } };
    $('#tap').addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
    addEventListener('keydown', e => { if (e.repeat || !$('#setScr').hidden) return; if (e.code === 'Space' && phase === 'chase') { e.preventDefault(); if (me()) tap(); else if (!A.paused) boost(); } else if (phase === 'pick' && /^[0-9]$/.test(e.key) && me()) pick(me().id, +e.key || 10); else if (!$('#wolfpick').hidden && /^[0-9]$/.test(e.key)) { const b = $('#wpTiles').children[(+e.key || 10) - 1]; if (b && !b.disabled) b.click(); } });
}
// ================================================================ البث (تيك توك / غرفة الجوالات)
// تطبيع نص الشات قبل المقارنة (نفس فكرة norm بروليت الإقصاء): الأرقام العربية، الهمزات، التشكيل، "ال"
const norm = t => String(t == null ? '' : t).normalize('NFKC').trim().replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/).map(w => w.replace(/^ال/, '')).join('');
function stream() {
    const AGP = window.AymanGamesPlatform, KEY = 'agp:agp-stream-connection'; if (!AGP || !AGP.events) return;
    let on = false, liveLikes = false, poll = 0;
    const live = () => { let st = null; try { st = AGP.streamConnector && AGP.streamConnector.getStatus('tiktok'); } catch (e) { } const ok = st === 'connected', c = ok ? '#34d399' : on ? '#fbbf24' : '#f87171', b = $('#live'), t = ok ? 'متصل بالبث' : on ? 'جاري الاتصال…' : 'غير متصل بالبث';
        b.style.cssText = `background:${ok ? 'rgba(52,211,153,.08)' : 'rgba(248,113,113,.06)'};border-color:${ok ? 'rgba(52,211,153,.3)' : 'rgba(248,113,113,.28)'};color:${c}`; b.title = t; b.querySelector('.agps-live-dot').style.background = c; b.querySelector('.agps-live-txt').textContent = t; $('#golive').hidden = ok; const g = $('#glive'); if (g) { g.dataset.s = ok ? 'ok' : on ? 'wait' : 'off'; g.title = t; } };
    const takeLike = p => { if (p && p.id) like(p.id, p.count ?? p.likeCount ?? 1); };
    // احتياط: لو الخادم ما يرسل التكبيس لحظياً، نقرأ عدّاد المكبّسين كل ثانية (نفس شد الحبل وفورمولا)
    const startPoll = () => { if (poll || liveLikes) return; let base = null, busy = false; poll = setInterval(() => { const AU = window.AGPAuth; if (liveLikes) { clearInterval(poll); poll = 0; return; } if (busy || !AU || typeof AU.request !== 'function') return; busy = true;
        AU.request('/api/stream/session-stats?sections=likers:20').then(d => { busy = false; if (liveLikes || !d || !d.success || !d.stats || !d.stats.sections) return; const list = d.stats.sections.likers || [], next = {}; list.forEach(r => { if (r && r.username) next[r.username] = +r.count || 0; });
            if (base) list.forEach(r => { if (!r || !r.username) return; const dl = next[r.username] - (base[r.username] ?? 0); if (dl > 0) takeLike({ id: r.username, count: dl }); }); base = Object.assign(base || {}, next); }, () => { busy = false; }); }, 1000); };
    const connect = () => { let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { } if (on || !saved || !saved.username || !AGP.streamConnector) return live(); on = true; startPoll(); try { AGP.streamConnector.connect('tiktok', { username: saved.username }); } catch (e) { console.warn('wolf: connect failed', e); } live(); };
    AGP.events.on('stream:commentReceived', p => {
        if (!p || !p.id || typeof p.text !== 'string') return; const t = norm(p.text); if (p.characterLook !== undefined) syncLook(p.id, p.characterLook);
        if (t === norm(CFG.keyword)) { const x = { avatar: p.avatarUrl, frame: p.frame, look: p.characterLook, entrance: p.entrance, winCard: p.winCard }; if (phase === 'lobby') join(p.id, p.name || p.id, x); else if (phase !== 'menu') lateJoin(p.id, p.name || p.id, x); } // كلمة الدخول ← اللوبي، أو بنص المباراة لو الدخول التلقائي شغّال
        else if (phase === 'pick' && /^(10|[1-9])$/.test(t)) pick(p.id, +t);                           // رقم اللون ← يتخبّى
    });
    AGP.events.on('stream:likeReceived', p => { liveLikes = true; if (poll) { clearInterval(poll); poll = 0; } takeLike(p); }); // التكبيس ← يهرب من الذيب
    AGP.events.on('stream:statusChanged', live); addEventListener('storage', e => { if (e.key === KEY) connect(); }); addEventListener('agp:stream-connected', connect); connect();
}
(async () => {
    try {
        await document.fonts.load('700 40px "IBM Plex Sans Arabic"').catch(() => { }); await document.fonts.load('60px Lalezar', 'الأمان').catch(() => { });
        ST = await createStage($('#stage'), { gfx: CFG.gfx }); S = ST.S; S.onSplit = x => { $('#split').style.left = x + 'px'; }; S.frame = (dt, real) => { if (S.move) S.move(dt); chaseTick(dt, real); };
        bindUI(); try { stream(); } catch (e) { console.warn('wolf: stream', e); } await A.ready; menu(); document.body.classList.add('ready');
        window.WolfGame = { pick, like, play, menu, join, lateJoin, kill, kick, get lobby() { return lobby; }, get players() { return players; }, get chase() { return chase; }, stage: ST, audio: A, CFG };
    } catch (e) { console.error(e); $('#load').textContent = 'تعذّر تشغيل المشهد الثري دي. حدّث الصفحة أو جرّب متصفح ثاني.'; }
})();
