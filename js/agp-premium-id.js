/**
 * ألعاب أيمن — شكل الآيدي المميز (window.AGPPremiumId).
 *
 * الآيدي العادي 8 خانات. أي آيدي من 1 لين 5 خانات (بدون صفر بالبداية) هو
 * آيدي مميز انشرى بكود (backend/premium-id/premium-id-service.js)، وفئته =
 * عدد خاناته. الشكل يُحسب من الرقم نفسه، فما يحتاج أي بيانات إضافية:
 *
 *   AGPPremiumId.tierOf('42')          → 2   (null للآيدي العادي)
 *   AGPPremiumId.info(2)               → { tier, key, name, title, min, max }
 *   AGPPremiumId.decorate(el, id)      → يضيف شكل الفئة لعنصر موجود (زر/سبان)
 *   AGPPremiumId.badge(id, {label})    → عنصر جاهز: أيقونة + #الرقم (+ اسم الفئة)
 *
 * الـCSS (وخط Readex Pro) ينحقن مرة وحدة تلقائياً. يحترم prefers-reduced-motion.
 */
(function () {
  'use strict';
  if (window.AGPPremiumId) return;

  var TIERS = {
    1: { tier: 1, key: 'single', name: 'فردي', title: 'أسطوري', min: 1, max: 9 },
    2: { tier: 2, key: 'double', name: 'ثنائي', title: 'ملكي', min: 10, max: 99 },
    3: { tier: 3, key: 'triple', name: 'ثلاثي', title: 'ماسي', min: 100, max: 999 },
    4: { tier: 4, key: 'quad', name: 'رباعي', title: 'زمردي', min: 1000, max: 9999 },
    5: { tier: 5, key: 'penta', name: 'خماسي', title: 'فضي', min: 10000, max: 99999 }
  };

  // شكل «الشارة السميكة» (اختيار صاحب المنصة): زوايا مدوّرة خفيف، حافة مصمتة تحت
  // تعطي سماكة. كل الفئات بنفس اللون الرمادي، والتمييز بالبريق والحركة بس (الأندر أقوى):
  //   ref انعكاس ثابت، shine قوة الوميض، cycle كل كم يمر، gleam نوعه (مرتين/مرة/بدون)،
  //   aura هالة ضوء تنبض حول الشارة (فردي وثنائي).
  // --pid-a و--pid-glow تستخدمها لوحة الفئة بصفحة الاسترداد (css/agp-site.css).
  var TONES = {
    1: { t1: '#dcdfe5', t2: '#adb2bc', t3: '#7d8391', edge: '#4c515d', ink: '#191c23', ref: .7, shine: 1, cycle: '3.2s', gleam: 'agp-pid-gleam2', aura: '10px', glow: 'rgba(225,230,240,.5)' },
    2: { t1: '#dcdfe5', t2: '#adb2bc', t3: '#7d8391', edge: '#4c515d', ink: '#191c23', ref: .6, shine: .9, cycle: '3.6s', gleam: 'agp-pid-gleam', aura: '6px', glow: 'rgba(215,220,232,.42)' },
    3: { t1: '#dcdfe5', t2: '#adb2bc', t3: '#7d8391', edge: '#4c515d', ink: '#191c23', ref: .5, shine: .75, cycle: '5s', gleam: 'agp-pid-gleam', aura: '0px', glow: 'rgba(205,210,222,.36)' },
    4: { t1: '#dcdfe5', t2: '#adb2bc', t3: '#7d8391', edge: '#4c515d', ink: '#191c23', ref: .4, shine: .5, cycle: '8s', gleam: 'agp-pid-gleam', aura: '0px', glow: 'rgba(195,200,214,.3)' },
    5: { t1: '#dcdfe5', t2: '#adb2bc', t3: '#7d8391', edge: '#4c515d', ink: '#191c23', ref: .34, shine: 0, cycle: '1s', gleam: 'none', aura: '0px', glow: 'rgba(190,195,208,.26)' }
  };
  var FONT = "'Readex Pro','Tajawal',system-ui,sans-serif";

  var CSS = [
    '.agp-pid{position:relative;display:inline-flex;align-items:center;gap:8px;padding:4px 12px 3px;margin-bottom:3px;border:0;border-radius:7px;',
    'font-family:' + FONT + ';font-weight:700;letter-spacing:.01em;line-height:1.35;font-variant-numeric:tabular-nums;color:var(--pid-ink);direction:ltr;unicode-bidi:isolate;overflow:hidden;isolation:isolate;',
    'background:linear-gradient(180deg,var(--pid-t1) 0%,var(--pid-t2) 48%,var(--pid-t3) 100%);',
    'box-shadow:inset 0 1.5px 0 rgba(255,255,255,.7),inset 0 -1px 0 rgba(0,0,0,.08),0 3px 0 var(--pid-edge),0 6px 10px -4px rgba(0,0,0,.55)}',
    '.agp-pid>span,.agp-pid .agp-pid-num{color:var(--pid-ink);text-shadow:0 1px 0 rgba(255,255,255,.45)}',
    '.agp-pid svg{color:var(--pid-ink)}',
    // اللمعان الواقعي (نفس الشكل، البريق بس):
    // ١) انعكاس ثابت: ضوء منحني على النص الفوقي مثل سطح المينا اللامع.
    // ٢) وميض متحرك: شريط ضوء ناعم يمر على السطح (mix-blend screen مثل انعكاس الضوء على الكروم)
    //    ووسطه خط لمعة حاد خفيف — أقوى وأكثر تكراراً للأندر (--pid-shine و--pid-cycle).
    '.agp-pid::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;',
    'background:radial-gradient(150% 95% at 50% -38%,rgba(255,255,255,var(--pid-ref)) 0%,rgba(255,255,255,calc(var(--pid-ref) * .35)) 60%,rgba(255,255,255,0) 61.5%)}',
    '.agp-pid::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;mix-blend-mode:screen;',
    'background:linear-gradient(105deg,rgba(255,255,255,0) 30%,rgba(255,255,255,calc(var(--pid-shine) * .55)) 44%,rgba(255,255,255,var(--pid-shine)) 49.5%,rgba(255,255,255,1) 50%,rgba(255,255,255,var(--pid-shine)) 50.5%,rgba(255,255,255,calc(var(--pid-shine) * .55)) 56%,rgba(255,255,255,0) 70%) no-repeat;',
    'background-size:300% 100%;background-position:150% 0;animation:var(--pid-gleam) var(--pid-cycle) cubic-bezier(.45,0,.2,1) infinite}',
    // هالة تنبض حول الفردي والثنائي (drop-shadow ما يغيّر الشكل ولا السماكة)
    '.agp-pid-t1,.agp-pid-t2{animation:agp-pid-aura var(--pid-cycle) ease-in-out infinite}',
    '.agp-pid-tag{font-size:.62em;font-weight:600;color:var(--pid-edge);text-shadow:none;direction:rtl}',
    '.agp-pid-lg{font-size:1.55em;padding:7px 18px 6px;gap:12px;border-radius:9px;margin-bottom:5px;box-shadow:inset 0 2px 0 rgba(255,255,255,.7),inset 0 -1px 0 rgba(0,0,0,.08),0 5px 0 var(--pid-edge),0 9px 14px -4px rgba(0,0,0,.55)}',
    '@keyframes agp-pid-gleam{0%{background-position:150% 0}32%,100%{background-position:-50% 0}}',
    // الفردي: وميضين ورا بعض ثم وقفة
    '@keyframes agp-pid-gleam2{0%{background-position:150% 0}24%{background-position:-50% 0}24.1%{background-position:150% 0}48%,100%{background-position:-50% 0}}',
    '@keyframes agp-pid-aura{0%,100%{filter:drop-shadow(0 0 0 rgba(255,255,255,0))}50%{filter:drop-shadow(0 0 var(--pid-aura) rgba(235,240,255,.6))}}',
    '@media (prefers-reduced-motion:reduce){.agp-pid::after{animation:none;opacity:0}.agp-pid-t1,.agp-pid-t2{animation:none}}'
  ].join('') + Object.keys(TONES).map(function (t) {
    var c = TONES[t];
    return '.agp-pid-t' + t + '{--pid-t1:' + c.t1 + ';--pid-t2:' + c.t2 + ';--pid-t3:' + c.t3 + ';--pid-edge:' + c.edge + ';--pid-ink:' + c.ink +
      ';--pid-ref:' + c.ref + ';--pid-shine:' + c.shine + ';--pid-cycle:' + c.cycle + ';--pid-gleam:' + c.gleam + ';--pid-aura:' + c.aura + ';--pid-a:' + c.t3 + ';--pid-glow:' + c.glow + '}';
  }).join('');

  function injectCss() {
    if (document.getElementById('agp-pid-css')) return;
    // خط الأرقام: Readex Pro (نفس خطوط الموقع) — يُحمَّل لو الصفحة ما حمّلته
    if (!document.getElementById('agp-pid-font')) {
      var ln = document.createElement('link');
      ln.id = 'agp-pid-font'; ln.rel = 'stylesheet';
      ln.href = 'https://fonts.googleapis.com/css2?family=Readex+Pro:wght@600;700&display=swap';
      (document.head || document.documentElement).appendChild(ln);
    }
    var st = document.createElement('style');
    st.id = 'agp-pid-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function tierOf(id) {
    var s = String(id == null ? '' : id);
    return /^[1-9][0-9]{0,4}$/.test(s) ? s.length : null;
  }
  function info(tier) { return TIERS[tier] || null; }

  /** يضيف شكل الفئة لعنصر موجود. يرجع الفئة أو null (ما يغيّر شي للآيدي العادي). */
  function decorate(el, id) {
    var t = tierOf(id);
    if (!el || !t) return null;
    injectCss();
    el.classList.add('agp-pid', 'agp-pid-t' + t);
    el.setAttribute('data-pid-tier', TIERS[t].key);
    if (!el.title || /الـID/.test(el.title)) el.title = 'آيدي مميز ' + TIERS[t].name + ' — ' + TIERS[t].title;
    return t;
  }

  /** عنصر جاهز للآيدي. opts.label = يعرض اسم الفئة جنبه، opts.large = حجم كبير. */
  function badge(id, opts) {
    opts = opts || {};
    var el = document.createElement('span');
    var num = document.createElement('span');
    num.className = 'agp-pid-num';
    num.textContent = '#' + id;
    el.appendChild(num);
    var t = decorate(el, id);
    if (t && opts.label) {
      var tag = document.createElement('span');
      tag.className = 'agp-pid-tag';
      tag.textContent = TIERS[t].name;
      el.appendChild(tag);
    }
    if (opts.large) el.classList.add('agp-pid-lg');
    return el;
  }

  // ===== نسخة الكانفس (صورة بطاقة البروفايل js/agp-profile-card.js) =====
  // نفس الشارة: تدرّج الرمادي، الحافة المصمتة تحت، الانعكاس فوق، ولمعة ثابتة
  // (الصورة ما تتحرك، فاللمعة قوتها حسب الفئة)، وهالة ضوء للفردي والثنائي.
  function canvasParts(ctx, id, h, font) {
    var t = tierOf(id); if (!t) return null;
    var fs = h * 0.6, tfs = h * 0.4, padX = h * 0.42, gap = h * 0.3;
    ctx.save();
    ctx.font = '700 ' + fs + 'px ' + font; var nw = ctx.measureText('#' + id).width;
    ctx.font = '600 ' + tfs + 'px ' + font; var tw = ctx.measureText(TIERS[t].name).width;
    ctx.restore();
    return { t: t, fs: fs, tfs: tfs, padX: padX, gap: gap, nw: nw, tw: tw, w: padX * 2 + nw + gap + tw };
  }
  /** عرض الشارة بالكانفس (0 للآيدي العادي). */
  function measureCanvas(ctx, id, h, font) { var m = canvasParts(ctx, id, h, font || FONT); return m ? m.w : 0; }
  /** يرسم الشارة: x يسارها، cy منتصفها، h ارتفاعها. يرجع العرض. */
  function drawCanvas(ctx, id, x, cy, h, font) {
    font = font || FONT;
    var m = canvasParts(ctx, id, h, font); if (!m) return 0;
    var c = TONES[m.t], w = m.w, y = cy - h / 2, r = h * 0.2, edge = h * 0.12;
    function rr(yy) {
      ctx.beginPath(); ctx.moveTo(x + r, yy);
      ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r);
      ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath();
    }
    ctx.save();
    // هالة + ظل تحت
    ctx.shadowColor = m.t <= 2 ? 'rgba(235,240,255,' + (m.t === 1 ? .75 : .5) + ')' : 'rgba(0,0,0,.5)';
    ctx.shadowBlur = m.t <= 2 ? h * (m.t === 1 ? .7 : .45) : h * .3;
    ctx.shadowOffsetY = m.t <= 2 ? 0 : h * .1;
    ctx.fillStyle = c.edge; rr(y + edge); ctx.fill();
    ctx.restore();
    ctx.save();
    // الوجه
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c.t1); g.addColorStop(.48, c.t2); g.addColorStop(1, c.t3);
    ctx.fillStyle = g; rr(y); ctx.fill();
    rr(y); ctx.clip();
    // انعكاس فوق
    var rg = ctx.createLinearGradient(0, y, 0, y + h * .55);
    rg.addColorStop(0, 'rgba(255,255,255,' + c.ref + ')'); rg.addColorStop(1, 'rgba(255,255,255,' + (c.ref * .15) + ')');
    ctx.fillStyle = rg; ctx.fillRect(x, y, w, h * .5);
    // لمعة مائلة ثابتة
    if (c.shine) {
      var lx = x + w * .62, sk = h * .35;
      var lg = ctx.createLinearGradient(lx - h * .7, 0, lx + h * .7, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.47, 'rgba(255,255,255,' + (c.shine * .45) + ')');
      lg.addColorStop(.5, 'rgba(255,255,255,' + c.shine + ')'); lg.addColorStop(.53, 'rgba(255,255,255,' + (c.shine * .45) + ')');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(lx - h * .7 + sk, y); ctx.lineTo(lx + h * .7 + sk, y); ctx.lineTo(lx + h * .7 - sk, y + h); ctx.lineTo(lx - h * .7 - sk, y + h); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    ctx.save();
    // الرقم يسار، واسم الفئة يمين (نفس الشارة بالموقع)
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.direction = 'ltr';
    ctx.font = '700 ' + m.fs + 'px ' + font;
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillText('#' + id, x + m.padX, cy + h * .05 + 1);
    ctx.fillStyle = c.ink; ctx.fillText('#' + id, x + m.padX, cy + h * .05);
    ctx.font = '600 ' + m.tfs + 'px ' + font; ctx.fillStyle = c.edge; ctx.direction = 'rtl'; ctx.textAlign = 'right';
    ctx.fillText(TIERS[m.t].name, x + w - m.padX, cy + h * .06);
    ctx.restore();
    return w;
  }

  window.AGPPremiumId = { TIERS: TIERS, tierOf: tierOf, info: info, decorate: decorate, badge: badge, injectCss: injectCss, measureCanvas: measureCanvas, drawCanvas: drawCanvas };
})();
