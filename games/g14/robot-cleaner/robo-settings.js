// روبوت التنظيف — شاشة الإعدادات (قبل البداية، ومن زر «الإعدادات» أثناء اللعب).
// كل تعديل ينحفظ ويتطبق على طول: الكميات، الهدايا، المتابعة واللايكات والمشاركة، والرسومات.
// الصفوف RTL: اسم الخيار يمين، وعنصر التحكم يسار (قاعدة واجهات الإعدادات بالمنصة).

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const num = (s) => { const v = Number(String(s).replace(/[^\d]/g, '')); return Number.isFinite(v) ? v : 0; };
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const CDN = 'https://p16-webcast.tiktokcdn.com/img/';
const QNAMES = ['ضعيف جداً', 'منخفض', 'متوسط', 'عالي', 'فائق'];

// opts: { cfg(), save(what), reset(), giftImg(g), onStart(), onNewRound(), quality: { mode(), set(m) }, sound: { on, vol, set(o), test() }, onOpen(on) }
// opts.page: عنصر الصفحة (شاشة الإعدادات الأساسية index.html) بدل النافذة المنبثقة — أقسام مرقّمة بكروت + اختيار الماب
//   opts.foot: مكان زر «ابدأ اللعب» أسفل الصفحة، opts.maps: قائمة الخرائط، opts.comingSoon: عدد الخرائط المخفية
export function mountSettings(opts) {
  const page = !!opts.page;
  const root = page ? opts.page : h('div', 'rs');
  if (!page) { root.id = 'settings'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'الإعدادات'); }
  const card = h('div', page ? 'rs-grid' : 'rs-card'); root.appendChild(card);
  if (!page) document.body.appendChild(root);
  let mode = page ? 'page' : 'start', catalog = null, catalogP = null, secN = 0;

  // ------------------------------------------------------------- عناصر التحكم
  function amountInput(value, onSet, min = 1) {
    const i = h('input', 'rs-num'); i.type = 'text'; i.inputMode = 'numeric'; i.dir = 'ltr'; i.value = fmt(value); i.setAttribute('aria-label', 'الكمية');
    const commit = () => { const v = Math.max(min, num(i.value)); i.value = fmt(v); onSet(v); };
    i.addEventListener('input', () => { const v = num(i.value); if (v >= min) onSet(v); });
    i.addEventListener('change', commit); i.addEventListener('blur', commit);
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
    return i;
  }
  function pills(options, value, onSet) {
    const g = h('div', 'rs-pills'); g.setAttribute('role', 'group');
    const mark = () => [...g.children].forEach((x, k) => { const a = options[k][0] === value; x.classList.toggle('on', a); x.setAttribute('aria-pressed', String(a)); });
    options.forEach(([v, label, cls]) => {
      const b = h('button', 'rs-pill' + (cls ? ' ' + cls : ''), label); b.type = 'button';
      b.onclick = () => { value = v; mark(); onSet(v); };
      g.appendChild(b);
    });
    mark();
    return g;
  }
  function toggle(value, onSet, label) {
    const l = h('label', 'rs-toggle'); const i = h('input'); i.type = 'checkbox'; i.checked = !!value; i.setAttribute('aria-label', label || '');
    i.onchange = () => onSet(i.checked); l.appendChild(i); l.appendChild(h('span')); return l;
  }
  function row(label, desc, ...controls) {
    const r = h('div', 'rs-row');
    const L = h('div', 'rs-label'); if (label) L.appendChild(h('b', null, label)); if (desc) L.appendChild(h('small', null, desc)); r.appendChild(L);
    const C = h('div', 'rs-ctl'); controls.filter(Boolean).forEach(c => C.appendChild(c)); r.appendChild(C);
    return r;
  }
  const KIND = [['good', 'مساعد', 'good'], ['bad', 'مخرّب', 'bad']];
  const sign = (k) => (k === 'bad' ? '+' : '-');

  // ------------------------------------------------------------- البناء
  function render() {
    const cfg = opts.cfg();
    if (card.childElementCount) card.classList.add('rs-still');   // بعد أول عرض: بدون حركة دخول عند كل تعديل
    const top = card.scrollTop, ptop = page ? root.scrollTop : 0; card.textContent = ''; secN = 0;
    if (page) mapSection(cfg);
    const head = h('div', 'rs-head'); if (page) head.hidden = true;
    head.appendChild(h('h2', null, mode === 'start' ? 'إعدادات روبوت التنظيف' : 'الإعدادات'));
    head.appendChild(h('p', null, mode === 'start' ? 'جهّز الجولة قبل ما تبدأ. أي تعديل ينحفظ للمرة الجاية.' : 'التعديلات تتطبق على طول على اللعبة.'));
    if (mode === 'live') { const x = h('button', 'rs-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'إغلاق'); x.onclick = close; head.appendChild(x); }
    card.appendChild(head);

    // الوساخة
    const s1 = section('الوساخة');
    s1.appendChild(row('رقم الوساخة الإجمالي', 'الرقم اللي يبدأ منه عدّاد DIRT LEFT',
      amountInput(cfg.startCount, (v) => { cfg.startCount = v; opts.save('count'); }, 1000)));
    s1.appendChild(row(page ? 'اختيار سريع' : '', null, pills([[100000, '100 ألف'], [500000, '500 ألف'], [1000000, 'مليون'], [5000000, '5 ملايين']], cfg.startCount,
      (v) => { cfg.startCount = v; opts.save('count'); render(); })));
    const cov = h('div', 'rs-slider'); const rg = h('input'); rg.type = 'range'; rg.min = 10; rg.max = 100; rg.step = 5; rg.value = cfg.coverage; rg.dir = 'ltr'; rg.setAttribute('aria-label', 'حجم الوساخة');
    const cv = h('output', null, cfg.coverage + '%');
    rg.oninput = () => { cfg.coverage = +rg.value; cv.textContent = rg.value + '%'; opts.save('coverage'); };
    cov.appendChild(cv); cov.appendChild(rg);
    s1.appendChild(row('حجم الوساخة', mode === 'live' ? 'كم من أرضية المحل وسخة. يتطبق مع الجولة الجديدة' : 'كم من أرضية المحل تكون وسخة بالبداية', cov));
    const ww = h('div', 'rs-slider'); ww.appendChild(amountInput(cfg.winWait || 45, (v) => { cfg.winWait = Math.min(600, v); opts.save('winWait'); }, 5)); ww.appendChild(h('span', null, 'ثانية'));
    s1.appendChild(row('وقت الفوز بعد التنظيف', 'كم ثانية ينتظر بعد ما يوصل العدّاد صفر قبل الفوز، وأي تخريب يلغيه. التلقائي 45', ww));
    if (mode === 'live') { const nb = h('button', 'rs-btn ghost', 'جولة جديدة بهذي الإعدادات'); nb.type = 'button'; nb.onclick = () => { opts.onNewRound(); close(); }; s1.appendChild(row('', null, nb)); }

    // تفاعلات البث
    const s4 = section('تفاعلات البث');
    const inter = (key, label, desc, extra) => {
      const o = cfg[key];
      s4.appendChild(row(label, desc, toggle(o.on, (v) => { o.on = v; opts.save(key); render(); }, label)));
      if (!o.on) return;
      const sub = h('div', 'rs-sub');
      sub.appendChild(row('النوع', null, pills(KIND, o.kind, (v) => { o.kind = v; opts.save(key); render(); })));
      if (extra) extra(sub, o);
      sub.appendChild(row(o.kind === 'bad' ? 'تزيد الوساخة' : 'تشيل الوساخة', null, amountInput(o.amount, (v) => { o.amount = v; opts.save(key); })));
      s4.appendChild(sub);
    };
    inter('follow', 'المتابعة (فولو)', 'كل متابعة جديدة');
    inter('likes', 'التكبيس (لايكات)', 'كل مجموعة تكبيسات', (sub, o) => sub.appendChild(row('كل كم تكبيسة', null, amountInput(o.per, (v) => { o.per = v; opts.save('likes'); }))));
    inter('share', 'مشاركة البث (شير)', 'كل مشاركة للبث');
    s4.appendChild(row('أي هدية ثانية', 'هدية مو بالقائمتين: تساعد حسب سعرها', toggle(cfg.other.on, (v) => { cfg.other.on = v; opts.save('other'); render(); }, 'أي هدية ثانية')));
    if (cfg.other.on) { const sub = h('div', 'rs-sub'); sub.appendChild(row('تشيل لكل عملة', null, amountInput(cfg.other.perCoin, (v) => { cfg.other.perCoin = v; opts.save('other'); }))); s4.appendChild(sub); }

    giftSection('المخرّبين', 'bad', 'تزيد الوساخة');
    giftSection('المساعدين', 'good', 'تشيل الوساخة');

    // الرسومات
    const s5 = section('الرسومات', page);
    const qm = opts.quality.mode();
    s5.appendChild(row('جودة الرسومات', page ? 'تلقائي = اللعبة تختار حسب قوة جهازك، وتنزّلها لو صار تقطيع' : 'تلقائي = حسب قوة جهازك', pills([['auto', 'تلقائي'], ...QNAMES.map((n, k) => [k, n])], qm, (v) => { opts.quality.set(v); })));
    // الصوت: تشغيل/إيقاف + مستوى (المؤثرات بس، ما فيه موسيقى خلفية)
    if (opts.sound) {
      const snd = opts.sound;
      const sl = h('div', 'rs-slider'); const vr = h('input'); vr.type = 'range'; vr.min = 0; vr.max = 100; vr.step = 5; vr.value = Math.round(snd.vol * 100); vr.dir = 'ltr'; vr.setAttribute('aria-label', 'مستوى الصوت');
      const vo = h('output', null, vr.value + '%');
      vr.oninput = () => { vo.textContent = vr.value + '%'; snd.set({ vol: vr.value / 100 }); };
      vr.onchange = () => snd.test && snd.test();
      sl.appendChild(vo); sl.appendChild(vr);
      s5.appendChild(row('المؤثرات الصوتية', 'أصوات الشفط والهدايا والفوز', toggle(snd.on, (v) => { snd.set({ on: v }); if (v && snd.test) snd.test(); render(); }, 'المؤثرات الصوتية')));
      if (snd.on) s5.appendChild(row('مستوى الصوت', null, sl));
    }

    // الأزرار
    const foot = h('div', 'rs-foot'); if (page) { opts.foot.textContent = ''; foot.className = 'rs-pagefoot'; }
    const reset = h('button', 'rs-btn ghost', 'رجّع الافتراضي'); reset.type = 'button';
    reset.onclick = () => { if (reset.dataset.sure) { opts.reset(); render(); return; } reset.dataset.sure = '1'; reset.textContent = 'متأكد؟ اضغط مرة ثانية'; setTimeout(() => { delete reset.dataset.sure; reset.textContent = 'رجّع الافتراضي'; }, 3000); };
    const go = h('button', 'rs-btn main', mode === 'live' ? 'تم' : 'ابدأ اللعب'); go.type = 'button'; go.id = 'rsGo';
    if (page) go.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>');
    go.onclick = () => { if (mode !== 'live') opts.onStart(); if (!page) close(); };
    if (page) { foot.appendChild(go); foot.appendChild(reset); opts.foot.appendChild(foot); }
    else { foot.appendChild(reset); foot.appendChild(go); card.appendChild(foot); }
    card.scrollTop = top; if (page) root.scrollTop = ptop;

    function section(title, full) {
      const s = h('section', 'rs-sec' + (full ? ' full' : ''));
      const t = h('h3'); if (page) t.appendChild(h('span', 'rs-n', String(++secN))); t.appendChild(h('span', null, title)); s.appendChild(t);
      card.appendChild(s); return s;
    }
    // اختيار الماب: أول كرت الماب المتاح بصورته واسمه، والباقي مخفي «قريباً»
    function mapSection(cfg) {
      const s = section('اختيار الماب', true), list = h('div', 'rs-maps'); list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', 'اختيار الماب');
      (opts.maps || []).forEach(m => {
        const on = cfg.map === m.id, b = h('button', 'rs-map' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on));
        const fig = h('span', 'rs-map-img'); const im = new Image(); im.alt = ''; im.src = new URL(m.img, opts.base || location.href).href; fig.appendChild(im);
        if (on) fig.appendChild(h('span', 'rs-map-check', '✓'));
        b.appendChild(fig); const tx = h('span', 'rs-map-tx'); tx.appendChild(h('b', null, m.name)); tx.appendChild(h('small', null, m.sub)); b.appendChild(tx);
        b.onclick = () => { cfg.map = m.id; opts.save('map'); render(); };
        list.appendChild(b);
      });
      for (let k = 0; k < (opts.comingSoon || 0); k++) {
        const b = h('div', 'rs-map soon soon' + k); b.setAttribute('aria-label', 'ماب قريباً');
        const fig = h('span', 'rs-map-img'); fig.appendChild(h('span', 'rs-map-q', '?'));
        fig.insertAdjacentHTML('beforeend', '<span class="rs-lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>');
        b.appendChild(fig); const tx = h('span', 'rs-map-tx'); tx.appendChild(h('b', null, 'ماب قريباً')); tx.appendChild(h('small', null, 'يفتح بالتحديثات الجاية')); b.appendChild(tx);
        list.appendChild(b);
      }
      s.appendChild(list);
    }
    function giftSection(title, kind, desc) {
      const s = section(title); s.classList.add(kind);
      const list = cfg.gifts.filter(g => g.kind === kind);
      if (!list.length) s.appendChild(h('p', 'rs-empty', 'ما فيه هدايا. أضف وحدة من تحت.'));
      list.forEach(g => {
        const r = h('div', 'rs-row rs-gift');
        const L = h('div', 'rs-label'); const img = opts.giftImg(g);
        if (img) { const im = new Image(); im.className = 'rs-gi'; im.alt = ''; im.referrerPolicy = 'no-referrer'; im.onerror = () => im.replaceWith(h('span', 'rs-gi ph', '🎁')); im.src = img; L.appendChild(im); }
        else L.appendChild(h('span', 'rs-gi ph', '🎁'));
        const tx = h('div'); tx.appendChild(h('b', null, g.label)); tx.appendChild(h('small', null, desc + (g.coins ? ' · ' + fmt(g.coins) + ' عملة' : ''))); L.appendChild(tx); r.appendChild(L);
        const C = h('div', 'rs-ctl');
        const all = kind === 'good' && g.amount === 'all';
        if (!all) { const sg = h('span', 'rs-sign ' + kind, sign(kind)); C.appendChild(sg); C.appendChild(amountInput(g.amount, (v) => { g.amount = v; opts.save('gifts'); })); }
        else C.appendChild(h('span', 'rs-all', 'ينظّف الكل'));
        if (kind === 'good') { const a = h('button', 'rs-chip' + (all ? ' on' : ''), 'الكل'); a.type = 'button'; a.title = 'ينظّف المحل كامل'; a.setAttribute('aria-pressed', String(all));
          a.onclick = () => { g.amount = all ? 100000 : 'all'; opts.save('gifts'); render(); }; C.appendChild(a); }
        const sw = h('button', 'rs-icon', '⇄'); sw.type = 'button'; sw.title = kind === 'bad' ? 'انقلها للمساعدين' : 'انقلها للمخرّبين'; sw.setAttribute('aria-label', sw.title);
        sw.onclick = () => { g.kind = kind === 'bad' ? 'good' : 'bad'; if (g.kind === 'bad' && g.amount === 'all') g.amount = 100000; opts.save('gifts'); render(); };
        const del = h('button', 'rs-icon del', '✕'); del.type = 'button'; del.title = 'احذف'; del.setAttribute('aria-label', 'احذف ' + g.label);
        del.onclick = () => { cfg.gifts.splice(cfg.gifts.indexOf(g), 1); opts.save('gifts'); render(); };
        C.appendChild(sw); C.appendChild(del); r.appendChild(C); s.appendChild(r);
      });
      const add = h('button', 'rs-btn add ' + kind, '+ أضف هدية ' + (kind === 'bad' ? 'تخريب' : 'مساعدة')); add.type = 'button';
      add.onclick = () => picker(kind);
      s.appendChild(add);
    }
  }

  // ------------------------------------------------------------- اختيار هدية من قائمة تيك توك
  function loadCatalog() {
    if (catalogP) return catalogP;
    catalogP = fetch(new URL('./gifts/catalog.json', import.meta.url)).then(r => r.json())
      .then(list => (catalog = list.map(([id, en, ar, coins, url]) => ({ id, en, ar, coins, url }))))
      .catch(() => { catalogP = null; return null; });
    return catalogP;
  }
  function picker(kind) {
    const ov = h('div', 'rs-pick'); const box = h('div', 'rs-pick-box'); ov.appendChild(box);
    const head = h('div', 'rs-pick-head'); head.appendChild(h('b', null, 'اختر هدية ' + (kind === 'bad' ? 'للتخريب' : 'للمساعدة')));
    const x = h('button', 'rs-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'إغلاق'); x.onclick = () => ov.remove(); head.appendChild(x);
    const q = h('input', 'rs-search'); q.type = 'search'; q.placeholder = 'ابحث باسم الهدية (عربي أو إنجليزي) أو سعرها'; q.setAttribute('aria-label', 'ابحث عن هدية');
    const grid = h('div', 'rs-pick-grid'); grid.appendChild(h('p', 'rs-empty', 'يحمّل قائمة الهدايا…'));
    box.appendChild(head); box.appendChild(q); box.appendChild(grid);
    ov.addEventListener('pointerdown', (e) => { if (e.target === ov) ov.remove(); });
    root.appendChild(ov); q.focus();
    const have = new Set(opts.cfg().gifts.map(g => g.gid));
    const draw = () => {
      if (!catalog) return;
      const k = q.value.trim().toLowerCase();
      const list = catalog.filter(g => !k || g.en.toLowerCase().includes(k) || g.ar.includes(k) || String(g.coins) === k).slice(0, 120);
      grid.textContent = '';
      if (!list.length) { grid.appendChild(h('p', 'rs-empty', 'ما لقينا هدية بهالاسم')); return; }
      list.forEach(g => {
        const b = h('button', 'rs-pick-item' + (have.has(g.id) ? ' have' : '')); b.type = 'button';
        const im = new Image(); im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.onerror = () => im.replaceWith(h('span', 'rs-gi ph', '🎁')); im.src = CDN + g.url; b.appendChild(im);
        b.appendChild(h('b', null, g.ar || g.en)); b.appendChild(h('small', null, fmt(g.coins) + ' عملة' + (have.has(g.id) ? ' · مضافة' : '')));
        b.onclick = () => { addGift(g, kind); ov.remove(); };
        grid.appendChild(b);
      });
    };
    q.addEventListener('input', draw);
    loadCatalog().then((c) => { if (c) draw(); else { grid.textContent = ''; grid.appendChild(h('p', 'rs-empty', 'ما قدرنا نحمّل قائمة الهدايا. جرّب مرة ثانية.')); } });
  }
  function addGift(g, kind) {
    const cfg = opts.cfg();
    const old = cfg.gifts.find(x => x.gid === g.id);
    const amount = Math.max(1000, Math.round(g.coins * 100 / 1000) * 1000);
    if (old) { old.kind = kind; if (kind === 'bad' && old.amount === 'all') old.amount = amount; }
    else cfg.gifts.push({ gid: g.id, label: g.ar || g.en, amount, kind, img: '', url: g.url, coins: g.coins, names: [g.en, g.ar].filter(Boolean) });
    opts.save('gifts'); render();
  }

  // ------------------------------------------------------------- فتح وإغلاق
  if (page) render();
  function open(m) { mode = m || 'live'; render(); root.hidden = false; opts.onOpen && opts.onOpen(true, mode); setTimeout(() => { const b = card.querySelector('#rsGo'); if (b && mode === 'start') b.focus(); }, 0); }
  function close() { if (root.hidden) return; root.hidden = true; root.querySelectorAll('.rs-pick').forEach(x => x.remove()); opts.onOpen && opts.onOpen(false, mode); }
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const p = root.querySelector('.rs-pick'); if (p) p.remove(); else if (mode === 'live') close(); } e.stopPropagation(); });
  root.addEventListener('pointerdown', (e) => { if (e.target === root && mode === 'live') close(); });
  return { open, close, refresh() { if (!root.hidden) render(); }, get isOpen() { return !root.hidden; } };
}
