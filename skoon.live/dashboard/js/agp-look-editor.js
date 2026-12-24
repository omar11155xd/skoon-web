/**
 * محرر الشخصية المشترك (window.AGPLookEditor) — نفس المحرر بالبروفايل (js/agp-profile-page.js — renderCharacter)
 * ومختبر الشخصيات (character-lab.html). شكل «صانع شخصيات» بالألعاب:
 *   - المعاينة الثري دي ثابتة (sticky) وتحتها تبويبات الأقسام، فيشوف التغيير مباشرة وهو يتصفح.
 *   - كل تبويب يعرض قسم واحد: عنوان (يمين) والاختيار الحالي (يسار)، وتحته صور حقيقية للخيارات أو الألوان.
 *   - شريط الحفظ ثابت تحت.
 * يحتاج قبله: games/mafia/mafia-looks.js (window.MafiaLooks)، وimportmap لـthree (المعاينة: js/agp-look-studio.js).
 *
 * AGPLookEditor.mount(host, opts) ← { dispose(), look() }
 *   opts.look       الشكل اللي يبدأ فيه (null = عشوائي)
 *   opts.saved      الشكل المحفوظ (null = ما حفظ) — للمقارنة وزر «تراجع»
 *   opts.save(look) ← Promise<{ ok, look?, error? }> — زر الحفظ
 *   opts.text       { save, saved, unsaved, none } نصوص زر الحفظ وحالته
 *   opts.toast(msg, err)
 *   opts.dev        يعرض «كود الشكل (JSON)» للمطوّر
 *   opts.stickyTop  () ← px: وين تثبت المعاينة فوق (تحت الهيدر الثابت بالصفحة)
 *   opts.tab        { get(), set(t) } يتذكّر آخر تبويب
 *   opts.base       رابط الموقع (لتحميل js/agp-look-studio.js) — افتراضي document.baseURI
 */
(function () {
  'use strict';
  var CSS = [
    '.agp-le{--le-accent-rgb:var(--accent-rgb,140,96,220)}',
    '.agp-le *{box-sizing:border-box}',
    '.agp-le button{font-family:inherit;color:inherit}',
    '.agp-le .le-body{display:grid;grid-template-columns:minmax(260px,360px) minmax(0,1fr);gap:var(--gap,14px);align-items:start}',
    '.agp-le .le-side{position:sticky;top:12px;z-index:5;display:flex;flex-direction:column;gap:10px}',
    '.agp-le .le-stage{position:relative;height:min(470px,calc(100vh - 220px));min-height:260px;border-radius:var(--r-lg,22px);overflow:hidden;border:1px solid var(--edge,rgba(255,255,255,.07));',
    '  background:radial-gradient(120% 80% at 50% 18%,rgba(var(--le-accent-rgb),.28),transparent 62%),radial-gradient(90% 60% at 50% 100%,rgba(224,112,196,.14),transparent 70%),#0b0912}',
    '.agp-le .le-flat{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:opacity .3s}',
    '.agp-le .le-stage.is-3d .le-flat{opacity:0;pointer-events:none}',
    '.agp-le .le-stage canvas{position:absolute;inset:0}',
    '.agp-le .le-hint{position:absolute;inset:auto 0 10px;text-align:center;font-size:12px;color:var(--ink-4,#8a829e);pointer-events:none}',
    '.agp-le .le-stage:not(.is-3d) .le-hint{display:none}',
    '.agp-le .le-spin{position:absolute;top:10px;inset-inline-start:10px;z-index:2;height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--edge-hi,rgba(255,255,255,.12));background:rgba(10,8,16,.65);color:var(--ink-2,#cfc8e0);font-size:13px;font-weight:700;cursor:pointer}',
    '.agp-le .le-spin[aria-pressed="true"]{color:#fff;border-color:rgba(var(--le-accent-rgb),.7)}',
    '.agp-le .le-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:6px;border-radius:var(--r-md,16px);background:rgba(0,0,0,.3);border:1px solid var(--edge,rgba(255,255,255,.07))}',
    '.agp-le .le-tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:62px;padding:6px 4px;border-radius:12px;border:1px solid transparent;background:transparent;color:var(--ink-3,#a79fbb);font-size:13px;font-weight:700;cursor:pointer;transition:background .2s,color .2s}',
    '.agp-le .le-tab svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    '.agp-le .le-tab:hover{color:#fff;background:rgba(255,255,255,.055)}',
    '.agp-le .le-tab[aria-selected="true"]{color:#fff;background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.02) 55%),rgba(var(--le-accent-rgb),.28);border-color:rgba(var(--le-accent-rgb),.6)}',
    '.agp-le .le-tab:focus-visible,.agp-le .le-tile:focus-visible,.agp-le .le-sw:focus-visible,.agp-le .le-spin:focus-visible{outline:2px solid var(--gold,#e8d8a6);outline-offset:2px}',
    '.agp-le .le-panel{border-radius:var(--r-lg,22px);background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.012) 60%,rgba(255,255,255,.022));border:1px solid var(--edge,rgba(255,255,255,.07));min-width:0}',
    '.agp-le .le-pane{padding:20px 20px 8px;display:flex;flex-direction:column;gap:22px;min-height:420px}',
    '.agp-le .le-sec-h{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:10px}',
    '.agp-le .le-sec-h h2{margin:0;font-size:16px;font-weight:800;text-align:right}',
    '.agp-le .le-sec-v{color:var(--lavender,#b28cf5);font-size:13px;font-weight:700;white-space:nowrap}',
    '.agp-le .le-note{margin:-4px 0 10px;color:var(--ink-4,#8a829e);font-size:13px}',
    '.agp-le .le-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:10px}',
    '.agp-le .le-tile{display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:6px 6px 8px;border-radius:16px;border:1px solid var(--edge-hi,rgba(255,255,255,.12));background:rgba(255,255,255,.035);color:var(--ink-2,#cfc8e0);font-size:13px;font-weight:700;line-height:1.3;cursor:pointer;position:relative;transition:background .2s,border-color .2s,transform .15s}',
    '.agp-le .le-tile:hover{background:rgba(255,255,255,.055);color:#fff}',
    '.agp-le .le-tile:active{transform:scale(.97)}',
    '.agp-le .le-tile.on{color:#fff;background:rgba(var(--le-accent-rgb),.22);border-color:rgba(var(--le-accent-rgb),.85);box-shadow:0 0 0 1px rgba(var(--le-accent-rgb),.85) inset}',
    '.agp-le .le-tile.sel{border-color:var(--gold,#e8d8a6);box-shadow:0 0 0 1px var(--gold,#e8d8a6) inset}',
    '.agp-le .le-tile.on::after{content:"";position:absolute;top:10px;inset-inline-end:10px;width:20px;height:20px;border-radius:50%;background:rgb(var(--le-accent-rgb)) url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M6 12.5l4 4 8-9\' fill=\'none\' stroke=\'white\' stroke-width=\'3\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") center/14px no-repeat}',
    '.agp-le .le-tile .pic{width:100%;aspect-ratio:1;border-radius:11px;background:radial-gradient(90% 70% at 50% 25%,rgba(var(--le-accent-rgb),.3),transparent 70%),#0b0912;display:block;object-fit:cover}',
    '.agp-le .le-tile .pic.wait{animation:agpLePulse 1.2s ease-in-out infinite}',
    '.agp-le .le-tile span{text-align:center}',
    '@keyframes agpLePulse{50%{opacity:.5}}',
    '.agp-le .le-sws{display:flex;flex-wrap:wrap;gap:10px}',
    '.agp-le .le-sw{width:38px;height:38px;border-radius:50%;border:2px solid rgba(255,255,255,.18);cursor:pointer;padding:0;transition:transform .15s}',
    '.agp-le .le-sw:hover{transform:scale(1.1)}',
    '.agp-le .le-sw.on{border-color:#fff;box-shadow:0 0 0 3px rgba(var(--le-accent-rgb),.65)}',
    // لون مخصّص: آخر دائرة (ألوان الطيف)، تفتح منتقي اللون. لو اللون مخصّص تاخذ لونه
    '.agp-le .le-custom{position:relative;width:38px;height:38px;border-radius:50%;border:2px solid rgba(255,255,255,.18);background:conic-gradient(#ff4d4d,#ffd84d,#5cff6b,#4de1ff,#5b6bff,#e04dff,#ff4d4d);cursor:pointer;display:grid;place-items:center;transition:transform .15s}',
    '.agp-le .le-custom:hover{transform:scale(1.1)}',
    '.agp-le .le-custom.on{border-color:#fff;box-shadow:0 0 0 3px rgba(var(--le-accent-rgb),.65)}',
    '.agp-le .le-custom svg{width:18px;height:18px;stroke:#fff;stroke-width:3;stroke-linecap:round;filter:drop-shadow(0 1px 1px rgba(0,0,0,.6));pointer-events:none}',
    '.agp-le .le-custom input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0}',
    '.agp-le .le-custom:focus-within{outline:2px solid var(--gold,#e8d8a6);outline-offset:2px}',
    '.agp-le .le-dev{margin:0 20px 14px;border-top:1px solid rgba(255,255,255,.07);padding-top:12px}',
    '.agp-le .le-dev summary{cursor:pointer;color:var(--ink-4,#8a829e);font-size:13px;font-weight:700}',
    '.agp-le .le-dev-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:10px 0 8px;flex-wrap:wrap}',
    '.agp-le .le-json{width:100%;min-height:70px;resize:vertical;direction:ltr;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--edge-hi,rgba(255,255,255,.12));background:rgba(0,0,0,.3);color:var(--ink-2,#cfc8e0);font:13px/1.5 ui-monospace,Menlo,Consolas,monospace}',
    '.agp-le .le-json.bad{border-color:var(--rose,#f08aa0)}',
    '.agp-le .le-bar{position:sticky;bottom:0;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 20px calc(12px + env(safe-area-inset-bottom,0px));border-radius:0 0 var(--r-lg,22px) var(--r-lg,22px);border-top:1px solid var(--edge,rgba(255,255,255,.07));background:rgba(12,10,20,.92);backdrop-filter:blur(10px);z-index:4}',
    '.agp-le .le-bar .pf-btn{height:40px;padding:0 16px}',
    '.agp-le .le-btns{display:flex;gap:8px;flex-wrap:wrap}',
    '.agp-le .le-btns .pf-btn[disabled]{opacity:.5;cursor:default}',
    '.agp-le .le-status{font-size:13px;color:var(--ink-4,#8a829e)}',
    '.agp-le .le-status.ok{color:var(--mint,#7ee0a6)}',
    '.agp-le .le-status.warn{color:var(--amber,#e8d8a6)}',
    '@media (max-width:760px){',
    '  .agp-le .le-body{grid-template-columns:minmax(0,1fr);gap:10px}',
    '  .agp-le .le-side{top:0;margin-inline:calc(-1 * var(--le-bleed,16px));padding:6px var(--le-bleed,16px) 8px;background:var(--le-side-bg,var(--night,#030305));box-shadow:0 10px 18px -12px rgba(0,0,0,.9);gap:6px}',
    '  .agp-le .le-stage{height:min(250px,34vh);min-height:180px}',
    '  .agp-le .le-tabs{display:flex;overflow-x:auto;scrollbar-width:none;padding:4px}',
    '  .agp-le .le-tabs::-webkit-scrollbar{display:none}',
    '  .agp-le .le-tab{flex:0 0 auto;flex-direction:row;min-height:40px;padding:0 12px;gap:6px}',
    '  .agp-le .le-tab svg{width:18px;height:18px}',
    '  .agp-le .le-pane{padding:16px 14px 6px;min-height:0}',
    '  .agp-le .le-grid{grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}',
    '  .agp-le .le-bar{padding-inline:14px}',
    '  .agp-le .le-bar .le-status{width:100%}',
    '  .agp-le .le-btns{width:100%}',
    '  .agp-le .le-btns .pf-btn{flex:1}',
    '}',
    '@media (prefers-reduced-motion:reduce){.agp-le .le-tile .pic.wait{animation:none}.agp-le .le-tile,.agp-le .le-tab{transition:none}}'
  ].join('\n');

  var TABS = [
    ['base', 'الأساس', '<circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>'],
    ['hair', 'الشعر', '<path d="M5 14c-1-7 3-11 7-11s8 4 7 11"/><path d="M8 9c2 1 6 1 8-1"/><path d="M5 14v5M19 14v5"/>'],
    ['outfit', 'اللبس', '<path d="M8 3l-5 4 3 3 2-1v12h8V9l2 1 3-3-5-4c-1 2-2.5 3-4 3S9 5 8 3z"/>'],
    ['acc', 'الإكسسوارات', '<path d="M3 9l4 9h10l4-9-5 4-4-7-4 7z"/>'],
    ['anim', 'الحركة', '<circle cx="13" cy="4.5" r="2"/><path d="M9 21l3-6-2-3 3-4 3 4h3M12 15l3 2v4M10 12l-4 2"/>'],
    ['mood', 'الوجه', '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2M9 9.5h.01M15 9.5h.01"/>']
  ];
  // [الحركة، الاسم، اللحظة اللي تنرسم بصورتها (ثانية)]
  var ANIMS = [[0, 'وقوف', .6], [1, 'مشي', .45], [3, 'تلويح', .9], [4, 'تصفيق', .55], [6, 'قفز', .4], [2, 'سامبا', 1], [9, 'ديسكو', 1.1], [10, 'هيب هوب', 1.1], ['win', 'رقصة الفوز', 1.3]];
  var ACC_HEAD = [0, 1, 2, 3, 4, 5, 7], ACC_FACE = [6, 10, 8], ACC_BODY = [9, 13, 11, 12];   // تقسيم الإكسسوارات (أرقام MafiaLooks.ACCS)
  var MOODS = [['smile', 'ابتسامة'], ['laugh', 'ضحك'], ['scared', 'خوف'], ['sad', 'حزن'], ['focus', 'تركيز']];

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null) return;
      if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
    });
    (kids == null ? [] : [].concat(kids)).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function injectCss() {
    if (document.getElementById('agp-le-css')) return;
    var st = document.createElement('style'); st.id = 'agp-le-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  var studioP = null;

  function mount(host, opts) {
    opts = opts || {};
    var L = window.MafiaLooks;
    injectCss();
    var T = Object.assign({ save: 'حفظ', saved: 'محفوظة', unsaved: 'فيه تعديلات ما انحفظت', none: 'شكل عشوائي — ما انحفظ' }, opts.text || {});
    var toast = opts.toast || function () { };
    var saved = opts.saved ? clone(opts.saved) : null;
    var look = L.fitGender(clone(opts.look || saved || L.randomLook()));
    var accSel = -1, animCur = 0, moodCur = 'smile', spinOn = true, gen = 0, dead = false;
    var studio = null, thumbs = null;
    var tab = opts.tab && opts.tab.get ? opts.tab.get() : null;
    if (!TABS.some(function (t) { return t[0] === tab; })) tab = 'base';

    host.classList.add('agp-le');
    host.innerHTML = '';
    var side = h('aside', { class: 'le-side', 'aria-label': 'معاينة الشخصية والأقسام' });
    var pane = h('div', { class: 'le-pane', role: 'tabpanel' });
    var barEl = h('div', { class: 'le-bar' });
    var panelEl = h('section', { class: 'le-panel', 'aria-label': 'خيارات الشخصية' }, [pane]);
    host.appendChild(h('div', { class: 'le-body' }, [side, panelEl]));

    // ---------------- المعاينة والتبويبات (ثابتة) ----------------
    var stage = h('div', { class: 'le-stage', 'aria-label': 'معاينة الشخصية — اسحب عشان تلفها' });
    var flat = h('div', { class: 'le-flat', html: L.avatarSVG(look, 190) });
    var spinBtn = h('button', { type: 'button', class: 'le-spin', 'aria-pressed': 'true', text: 'اللف شغّال', onclick: function () {
      spinOn = !spinOn; if (studio) studio.spin(spinOn);
      spinBtn.setAttribute('aria-pressed', spinOn ? 'true' : 'false'); spinBtn.textContent = spinOn ? 'اللف شغّال' : 'اللف موقف';
    } });
    stage.appendChild(flat); stage.appendChild(spinBtn);
    stage.appendChild(h('span', { class: 'le-hint', text: 'اسحب للّف' }));
    var tabBar = h('div', { class: 'le-tabs', role: 'tablist', 'aria-label': 'أقسام الشخصية' });
    TABS.forEach(function (t) {
      tabBar.appendChild(h('button', { type: 'button', class: 'le-tab', role: 'tab', 'data-t': t[0], onclick: function () { tab = t[0]; if (opts.tab && opts.tab.set) opts.tab.set(tab); renderPane(); revealPane(); } },
        [h('span', { html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + '</svg>' }).firstChild, t[1]]));
    });
    side.appendChild(stage); side.appendChild(tabBar);

    // وين تثبت المعاينة: تحت هيدر الصفحة الثابت (لو فيه)
    function placeSticky() { if (opts.stickyTop) side.style.top = Math.max(0, opts.stickyTop() | 0) + 'px'; }
    placeSticky(); window.addEventListener('resize', placeSticky);
    /** بعد تغيير القسم: لو بداية الخيارات مختفية تحت المعاينة الثابتة (الجوال) أو فوق الشاشة، ننزل/نطلع لها */
    function revealPane() {
      var top = pane.getBoundingClientRect().top, under = window.matchMedia('(max-width:760px)').matches ? side.getBoundingClientRect().bottom : (opts.stickyTop ? opts.stickyTop() : 0);
      if (top < under + 8) window.scrollBy({ top: top - under - 8, behavior: 'smooth' });
    }
    if (!studioP) studioP = import(new URL('js/agp-look-studio.js', opts.base || document.baseURI).href);
    studioP.then(function (m) {
      if (dead) return;
      try { studio = m.mount(stage, look); stage.classList.add('is-3d'); } catch (e) { toast('تعذّر تشغيل المعاينة الثري دي (WebGL).', true); }
      try { thumbs = m.thumbnailer(); renderPane(); } catch (e) { thumbs = null; }
    }).catch(function () { studioP = null; toast('تعذّر تحميل المعاينة الثري دي.', true); });

    // ---------------- الأقسام ----------------
    /** قسم: عنوان يمين والاختيار الحالي يسار (قاعدة واجهات الإعدادات)، وتحته المحتوى */
    function section(title, value, body, note) {
      return h('div', { class: 'le-sec' }, [
        h('div', { class: 'le-sec-h' }, [h('h2', { text: title }), value ? h('span', { class: 'le-sec-v', text: value }) : null]),
        note ? h('p', { class: 'le-note', text: note }) : null,
        body
      ]);
    }
    /** خيار بصورة حقيقية للشخصية (thumbs). لو تغيّر الشكل قبل ما تجهز الصورة (gen) ينلغى الطلب */
    function tile(it) {
      var img = h('img', { class: 'pic wait', alt: '' });
      var b = h('button', { type: 'button', class: 'le-tile' + (it.on ? ' on' : '') + (it.sel ? ' sel' : ''), 'aria-pressed': it.on ? 'true' : 'false', onclick: it.onPick }, [img, h('span', { text: it.label })]);
      if (thumbs) {
        var my = gen;
        thumbs.render(it.look, it.opts, function () { return my !== gen || !img.isConnected; }).then(function (url) { if (url) { img.src = url; img.classList.remove('wait'); } });
      }
      return b;
    }
    function grid(items) { return h('div', { class: 'le-grid' }, items.map(tile)); }
    /**
     * دوائر الألوان، وآخرها «لون مخصّص» (منتقي لون): cur رقم من اللوحة أو "#rrggbb".
     * onPick(قيمة، live): live = وهو يسحب بالمنتقي (تحديث خفيف بدون صور الخيارات)، وبعد ما يثبت ينادى بدونه.
     */
    function swatches(cols, cur, onPick, label) {
      var custom = L.isHex(cur);
      var list = cols.map(function (c, i) {
        var on = cur === i;
        return h('button', { type: 'button', class: 'le-sw' + (on ? ' on' : ''), style: 'background:' + c, 'aria-pressed': on ? 'true' : 'false', 'aria-label': label + ' ' + (i + 1), onclick: function () { onPick(i); } });
      });
      var input = h('input', { type: 'color', value: L.colorOf(cols, cur), 'aria-label': label + ' — لون مخصّص' });
      input.addEventListener('input', function () { onPick(input.value, true); });
      input.addEventListener('change', function () { onPick(input.value); });
      list.push(h('label', { class: 'le-custom' + (custom ? ' on' : ''), style: custom ? 'background:' + cur : null, title: 'لون مخصّص' },
        [custom ? null : h('span', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>' }).firstChild, input]));
      return h('div', { class: 'le-sws' }, list);
    }
    /** اسم اللون للعنوان: «مخصّص» للون اليدوي */
    function colName(v) { return L.isHex(v) ? 'مخصّص' : null; }
    function variant(ch) { var v = clone(look); Object.keys(ch).forEach(function (k) { v[k] = ch[k]; }); return L.fitGender(v); }
    var wasLive = false, liveRaf = 0;
    function set(k, v, live) { look[k] = v; if (live) { wasLive = true; livePaint(); } else changed(); }
    // وهو يسحب بمنتقي اللون: نحدّث المعاينة بس (مرة كل فريم، بدون تلويح)، وصور الخيارات لما يثبت
    function livePaint() { if (liveRaf) return; liveRaf = requestAnimationFrame(function () { liveRaf = 0; paint(true); }); }

    function renderPane() {
      if (dead) return;
      Array.prototype.forEach.call(tabBar.children, function (b) { b.setAttribute('aria-selected', b.getAttribute('data-t') === tab ? 'true' : 'false'); });
      pane.innerHTML = '';
      var o = L.optsFor(look), girl = !!look.girl, add = function (x) { pane.appendChild(x); };
      if (tab === 'base') {
        add(section('ولد أو بنت', girl ? 'بنت' : 'ولد', grid([[0, 'ولد'], [1, 'بنت']].map(function (g) {
          return { label: g[1], on: (girl ? 1 : 0) === g[0], look: variant({ girl: g[0] }), opts: { view: 'body' }, onPick: function () { look.girl = g[0]; L.fitGender(look); accSel = -1; changed(); } };
        }))));
        add(section('لون البشرة', colName(look.skin), swatches(L.SKIN, look.skin, function (i, live) { set('skin', i, live); }, 'لون البشرة')));
      } else if (tab === 'hair') {
        add(section('القصة', L.HAIR_STYLES[look.hair], grid(o.hair.map(function (i) {
          return { label: L.HAIR_STYLES[i], on: look.hair === i, look: variant({ hair: i }), opts: { view: 'hair' }, onPick: function () { look.hair = i; L.fitGender(look); changed(); } };
        }))));
        add(section('لون الشعر', colName(look.hairC), swatches(L.HAIR_C, look.hairC, function (i, live) { set('hairC', i, live); }, 'لون الشعر')));
      } else if (tab === 'outfit') {
        // «لبس كامل» = قطعة وحدة من فوق لين تحت (ثوب، بشت، عباية، فستان طويل). أو تنسيق قطع: علوية + سفلية. والحذاء مع الاثنين
        var full = L.isFull(look.outfit), fulls = o.outfit.filter(function (i) { return L.isFull(i) && !L.isPro(i); }), pros = o.outfit.filter(L.isPro), pro = L.isPro(look.outfit), tops = o.outfit.filter(function (i) { return !L.isFull(i); });
        var pickTop = function (i) { if (L.isFull(look.outfit) && !L.isFull(i)) look.bottom = L.defaultBottom({ outfit: i, girl: look.girl }); look.outfit = i; L.fitGender(look); changed(); };
        add(section('لبس كامل', full && !pro ? L.OUTFITS[look.outfit] : 'بدون', grid(fulls.map(function (i) {
          return { label: L.OUTFITS[i], on: look.outfit === i, look: variant({ outfit: i }), opts: { view: 'body' }, onPick: function () { pickTop(i); } };
        })), full ? 'قطعة وحدة من فوق لين تحت. لو تبي تنسّق علوي وسفلي، اختر قطعة علوية تحت.' : 'قطعة وحدة من فوق لين تحت. اختيارها يشيل القطع العلوية والسفلية.'));
        // لبس المهن (المحقق والطبيب): بألوانه الثابتة، وبالمافيا يلبسه اللي يصير محقق أو طبيب
        if (pros.length) add(section('لبس المهن', pro ? L.OUTFITS[look.outfit] : 'بدون', grid(pros.map(function (i) {
          return { label: L.OUTFITS[i], on: look.outfit === i, look: variant({ outfit: i }), opts: { view: 'body' }, onPick: function () { pickTop(i); } };
        })), 'لبس كامل بألوانه. بالمافيا: لو صرت محقق أو طبيب، يتغيّر لبسك لحاله لهذا (بجوالك، وبالشاشة لين ينكشف دورك)، وشعرك وزينتك نفسها.'));
        if (full && !pro) add(section(look.outfit === 16 ? 'لون القميص' : 'لون ' + L.OUTFITS[look.outfit], colName(look.shirt), swatches(L.SHIRT, look.shirt, function (i, live) { set('shirt', i, live); }, 'لون اللبس')));
        if (look.outfit === 10) add(section('لون البشت', colName(look.pants), swatches(L.PANTS, look.pants, function (i, live) { set('pants', i, live); }, 'لون البشت')));
        if (look.outfit === 13) add(section('لون السديري', colName(look.pants), swatches(L.PANTS, look.pants, function (i, live) { set('pants', i, live); }, 'لون السديري')));
        add(section('القطعة العلوية', full ? 'بدون' : L.OUTFITS[look.outfit], grid(tops.map(function (i) {
          var v = { outfit: i }; if (full) v.bottom = L.defaultBottom({ outfit: i, girl: look.girl });
          return { label: L.OUTFITS[i], on: look.outfit === i, look: variant(v), opts: { view: 'bust' }, onPick: function () { pickTop(i); } };
        })), full ? 'اختيار قطعة علوية يشيل «' + L.OUTFITS[look.outfit] + '» وتنسّق فوق وتحت لحالهم.' : null));
        if (!full) {
          add(section('لون القطعة العلوية', colName(look.shirt), swatches(L.SHIRT, look.shirt, function (i, live) { set('shirt', i, live); }, 'لون القطعة العلوية')));
          add(section('القطعة السفلية', L.BOTTOMS[look.bottom], grid(L.bottomsFor(look).map(function (i) {
            return { label: L.BOTTOMS[i], on: look.bottom === i, look: variant({ bottom: i }), opts: { view: 'legs' }, onPick: function () { set('bottom', i); } };
          })), look.outfit === 4 ? 'تحت الفستان القصير: الشورت ما يبان (رجول)، أو بنطلون أو تنورة طويلة.' : null));
          add(section('لون ال' + L.BOTTOMS[look.bottom], colName(look.pants), swatches(L.PANTS, look.pants, function (i, live) { set('pants', i, live); }, 'لون القطعة السفلية')));
        }
        // لو اللبس طويل يغطي الرجول (لبس كامل أو تنورة طويلة): صور الحذاء بقطعة أقصر عشان يبان الحذاء نفسه
        var covered = full || look.bottom === 3, shoeView = covered ? { outfit: 5, bottom: girl ? 1 : 0 } : {};
        add(section('الحذاء', L.SHOES[look.shoes], grid(o.shoes.map(function (i) {
          return { label: L.SHOES[i], on: look.shoes === i, look: variant(Object.assign({ shoes: i }, shoeView)), opts: { view: 'feet' }, onPick: function () { set('shoes', i); } };
        })), covered ? 'لبسك طويل ويغطي الحذاء أغلبه، فالصور هنا بلبس أقصر عشان تشوف الحذاء.' : null));
        add(section('لون الحذاء', colName(look.shoeC), swatches(L.SHOE_C, look.shoeC, function (i, live) { set('shoeC', i, live); }, 'لون الحذاء')));
        // تنسيقات جاهزة (لبس + حذاء + ألوان): اختيارها يكتب كل القطع، وأي تغيير بعدها يخليه «مخصّص»
        var cur = L.outfitSetOf(look);
        add(section('تنسيقات جاهزة', cur ? cur.n : 'مخصّص', grid(L.outfitSets(look).map(function (st) {
          return { label: st.n, on: cur === st, look: L.applyOutfitSet(clone(look), st), opts: { view: 'body' }, onPick: function () { L.applyOutfitSet(look, st); changed(); } };
        })), 'أفكار جاهزة باللبس والحذاء والألوان. بعدها تقدر تغيّر أي قطعة.'));
      } else if (tab === 'acc') {
        var m = look.accs | 0, count = 0;
        if (accSel < 0 || !(m & (1 << accSel))) { accSel = -1; o.acc.forEach(function (i) { if (accSel < 0 && (m & (1 << i))) accSel = i; }); }
        o.acc.forEach(function (i) { if (m & (1 << i)) count++; });
        var accTile = function (i) {
          var on = !!(m & (1 << i));
          return { label: L.ACCS[i], on: on, sel: on && i === accSel, look: variant({ accs: 1 << i }), opts: { view: ACC_BODY.indexOf(i) >= 0 ? (i === 12 ? 'body' : 'bust') : 'bust', yaw: i === 11 ? 2.4 : null }, onPick: function () {
            // أول ضغطة على مفعّل مو مختار: نختاره عشان نلوّنه. وإلا نلبسه أو نشيله
            if (on && accSel !== i) accSel = i; else { look.accs = (look.accs | 0) ^ (1 << i); accSel = on ? -1 : i; }
            changed();
          } };
        };
        var capped = L.isCapped(look.hair);
        [['زينة الشعر', ACC_HEAD], ['زينة الوجه', ACC_FACE], ['زينة الجسم', ACC_BODY]].forEach(function (gp, gi) {
          var ids = o.acc.filter(function (i) { return gp[1].indexOf(i) >= 0; });
          if (!ids.length) return;
          var n = ids.filter(function (i) { return m & (1 << i); }).length;
          if (gi === 0 && capped) { add(section(gp[0], null, h('span'), 'مع ' + L.HAIR_STYLES[look.hair] + ' ما تبان زينة الشعر. غيّر القصة لو تبيها.')); return; }
          add(section(gp[0], n ? 'لابس ' + n : 'بدون', grid(ids.map(accTile)), gi === 0 ? 'تقدر تلبس أكثر من واحد. اضغط مرة تلبسه، ومرة ثانية تشيله.' : null));
        });
        if (accSel >= 0) {
          var ac = look.accC && look.accC[accSel], acur = L.isHex(ac) || ac >= 0 ? ac : L.ACC_DEF[accSel];
          add(section('لون ' + L.ACCS[accSel], colName(acur), swatches(L.ACC_C, acur, function (i, live) { look.accC = (look.accC || L.ACC_DEF).slice(); look.accC[accSel] = i; if (live) { wasLive = true; livePaint(); } else changed(); }, 'لون ' + L.ACCS[accSel]),
            count > 1 ? 'عندك أكثر من إكسسوار: اضغط على اللي تبي تلوّنه (عليه إطار ذهبي).' : null));
        }
      } else if (tab === 'anim') {
        add(section('الحركة', ANIMS.filter(function (a) { return a[0] === animCur; })[0][1], grid(ANIMS.map(function (a) {
          return { label: a[1], on: animCur === a[0], look: L.fitGender(clone(look)), opts: { view: 'body', anim: a[0], t: a[2], yaw: -.5 }, onPick: function () { animCur = a[0]; if (studio) studio.play(a[0]); renderPane(); } };
        })), 'تجربة بس: تشوف شخصيتك تتحرك، وما تنحفظ مع الشكل. الألعاب تحرّكها لحالها.'));
      } else {
        var F = look.face | 0, nF = o.face.filter(function (i) { return F & (1 << i); }).length;
        add(section(girl ? 'المكياج والملامح' : 'الملامح', nF ? 'لابس ' + nF : 'بدون', grid(o.face.map(function (i) {
          var on = !!(F & (1 << i));
          return { label: L.FACES[i], on: on, look: variant({ face: 1 << i }), opts: { view: 'head', yaw: -.15 }, onPick: function () { set('face', (look.face | 0) ^ (1 << i)); } };
        })), 'تقدر تختار أكثر من واحد. اضغط مرة تضيفه، ومرة ثانية تشيله.'));
        if (F & 2) add(section('لون أحمر الشفايف', colName(look.lipC), swatches(L.LIP_C, look.lipC == null ? 0 : look.lipC, function (i, live) { set('lipC', i, live); }, 'لون أحمر الشفايف')));
        if (F & 4) add(section('لون ظل العيون', colName(look.eyeC), swatches(L.EYE_C, look.eyeC == null ? 0 : look.eyeC, function (i, live) { set('eyeC', i, live); }, 'لون ظل العيون')));
        add(section('تعبير الوجه', MOODS.filter(function (x) { return x[0] === moodCur; })[0][1], grid(MOODS.map(function (x) {
          return { label: x[1], on: moodCur === x[0], look: L.fitGender(clone(look)), opts: { view: 'head', mood: x[0], yaw: -.15 }, onPick: function () { moodCur = x[0]; if (studio) studio.mood(x[0]); renderPane(); } };
        })), 'تجربة بس: الألعاب تغيّر التعبير لحالها حسب اللعب.'));
      }
    }

    // ---------------- كود الشكل (للمطوّر) ----------------
    var json = null;
    if (opts.dev) {
      json = h('textarea', { class: 'le-json', spellcheck: 'false', 'aria-label': 'كود الشكل (JSON)' });
      panelEl.appendChild(h('details', { class: 'le-dev' }, [
        h('summary', { text: 'كود الشكل (للمطوّر)' }),
        h('div', { class: 'le-dev-row' }, [
          h('span', { class: 'le-note', style: 'margin:0', text: 'انسخ الشكل أو الصق شكل وطبّقه.' }),
          h('div', { class: 'le-btns' }, [
            h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', text: 'نسخ', onclick: function () {
              (navigator.clipboard ? navigator.clipboard.writeText(json.value) : Promise.reject()).then(function () { toast('انسخ الكود'); }, function () { json.select(); toast('حدّد الكود وانسخه يدوي.', true); });
            } }),
            h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', text: 'تطبيق', onclick: function () {
              try { var v = JSON.parse(json.value); if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0; look = L.fitGender(v); accSel = -1; changed(); toast('انطبق الشكل'); }
              catch (e) { json.classList.add('bad'); toast('الكود مو صحيح (لازم JSON مثل اللي ينسخ).', true); }
            } })
          ])
        ]),
        json
      ]));
    }

    // ---------------- الحفظ (ثابت تحت) ----------------
    var status = h('span', { class: 'le-status', role: 'status' });
    var saveBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-primary', text: T.save });
    var resetBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost', text: 'تراجع' });
    var randBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost', text: 'شكل عشوائي' });
    barEl.appendChild(status); barEl.appendChild(h('div', { class: 'le-btns' }, [randBtn, resetBtn, saveBtn]));
    panelEl.appendChild(barEl);
    var busy = false;
    function dirty() { return JSON.stringify(look) !== JSON.stringify(saved ? L.fitGender(clone(saved)) : null); }
    function syncBtns() {
      var d = dirty();
      saveBtn.disabled = busy || !d; resetBtn.style.display = d && saved ? '' : 'none';
      status.textContent = d ? T.unsaved : saved ? T.saved : T.none;
      status.className = 'le-status' + (d ? ' warn' : saved ? ' ok' : '');
    }
    saveBtn.addEventListener('click', function () {
      if (!opts.save || busy) return;
      busy = true; saveBtn.textContent = 'جارٍ الحفظ...'; syncBtns();
      var snap = clone(look);
      Promise.resolve().then(function () { return opts.save(snap); }).then(function (r) {
        busy = false; saveBtn.textContent = T.save;
        if (r && r.ok) { saved = clone(r.look || snap); } else toast((r && r.error) || 'تعذّر الحفظ، حاول مرة ثانية.', true);
        syncBtns();
      }, function () { busy = false; saveBtn.textContent = T.save; syncBtns(); toast('تعذّر الحفظ، حاول مرة ثانية.', true); });
    });
    resetBtn.addEventListener('click', function () { if (saved) { look = L.fitGender(clone(saved)); accSel = -1; changed(); } });
    randBtn.addEventListener('click', function () { look = L.fitGender(L.randomLook()); accSel = -1; changed(); });

    function paint(quiet) { flat.innerHTML = L.avatarSVG(look, 190); if (studio) studio.set(look, quiet); if (json) { json.value = JSON.stringify(look); json.classList.remove('bad'); } }
    // تغيير ثابت: المعاينة (بتلويح، إلا بعد منتقي اللون) وصور الخيارات وأزرار الحفظ
    function changed() { gen++; L.fitGender(look); paint(wasLive); wasLive = false; renderPane(); syncBtns(); }
    renderPane(); syncBtns(); if (json) json.value = JSON.stringify(look);

    // لو انشال المحرر من الصفحة (انتقل لقسم ثاني): نطفي المعاينة وصور الخيارات لحالنا
    var watch = setInterval(function () { if (!host.isConnected) api.dispose(); }, 1500);
    var api = {
      look: function () { return clone(look); },
      dirty: dirty,
      dispose: function () {
        if (dead) return;
        dead = true; gen++; clearInterval(watch);
        window.removeEventListener('resize', placeSticky);
        if (liveRaf) cancelAnimationFrame(liveRaf);
        if (studio && studio.dispose) studio.dispose();
        if (thumbs && thumbs.dispose) thumbs.dispose();
        studio = thumbs = null;
      }
    };
    return api;
  }

  window.AGPLookEditor = { mount: mount };
})();
