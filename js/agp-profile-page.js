/**
 * صفحة البروفايل (profile.html) — المنطق كامل.
 *
 * الصفحة كانت ملف مضغوط (Bundled) يرسم القالب ثم يعبّيه سكربت يدوّر على
 * النصوص. انكتبت من جديد كصفحة عادية بنفس الوظائف:
 * - زر «لاعب | ستريمر» فوق يبدّل البروفايل بين وضعين (يظهر للكل، ويُحفظ
 *   الاختيار بالمتصفح). أول مرة: ستريمر لحسابات الستريمر، ولاعب للباقي.
 * - قائمة جانبية يمين مقسّمة تصنيفات، وكل قسم يفتح محتواه جنبها.
 *   الرابط يحفظ القسم (#frames مثلاً)، و#win-codes يفتح وضع الستريمر.
 * - أقسام صاحب الحساب فقط (تعديل، ربط تيك توك، الأكواد، الدعم...) ما
 *   تطلع للزائر اللي يشوف بروفايل غيره (?id=).
 * - الخادم يرسل النقاط والمقتنيات لصاحب الحساب أو الأدمن فقط
 *   (handlePublicProfile بـbackend/http/auth-router.js)، فالأقسام اللي
 *   تعتمد عليها تختفي لو البيانات مو موجودة.
 *
 * الشكل (بطلب صاحب المنصة): زجاج سميك بألوان هوية ألعاب أيمن — بنفسجي
 * للاعب، وردي أوركيدي للستريمر، وذهبي للمكافآت. الأقسام أزرار زجاجية
 * بأيقونة، والأزرار الأساسية بلون الوضع. بدون إيموجي بالواجهة.
 */
(function () {
  'use strict';

  /* ================================================================ أدوات */

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (Array.isArray(kids) ? kids : kids === undefined ? [] : [kids]).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }
  function $(sel) { return document.querySelector(sel); }
  function num(v) { return Number(v || 0).toLocaleString('en-US'); }
  function formatDate(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleDateString('ar-u-ca-gregory', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { return '—'; }
  }
  function isStreamerAccount(p) { return !!(p && (p.is_streamer || p.can_run_games || p.role === 'admin')); }
  /** صاحب البروفايل عنده صلاحية «تشغيل كامل» (يمنحها الأدمن) — يقدر يفعّل كود
   *  الاشتراك مثل الستريمر (الخادم: subscription-service.js canRedeem). */
  function hasFullGameAccess() {
    var u = S.owner ? cachedUser() : null;
    return !!(u && u.permissions && u.permissions.full_game_access);
  }
  /** صاحب البروفايل عنده صلاحية «غرفة الجوالات» — تنحسب عليه الدقائق المجانية ويقدر يشترك. */
  function hasPhoneRooms() {
    var u = S.owner ? cachedUser() : null;
    return !!(u && u.permissions && u.permissions.phone_rooms);
  }
  /** صاحب البروفايل عنده صلاحية «رفع التصاميم» (يمنحها الأدمن يدوياً) — يطلع له قسم «الصلاحيات». */
  function hasDesignUploads() {
    var u = S.owner ? cachedUser() : null;
    return !!(u && u.permissions && u.permissions.upload_designs);
  }
  /** قسم مقفول لغير الستريمر؟ «الاشتراك» مفتوح كمان لصلاحيتي «تشغيل كامل» و«غرفة الجوالات». */
  function sectionLocked(sec) {
    if (!sec.streamerOnly || isStreamerAccount(S.p)) return false;
    return !(sec.id === 'subscription' && (hasFullGameAccess() || hasPhoneRooms()));
  }
  function roleLabel(p) {
    if (p.role === 'admin') return 'أدمن';
    // ستريمر = اختار "ستريمر" بالتسجيل، أو حوّله الأدمن (can_run_games).
    return (p.is_streamer || p.can_run_games) ? 'ستريمر' : 'لاعب';
  }
  function levelName(l) { return l ? (l.displayNameAr || l.display_name_ar || l.slug || '') : ''; }
  function plural(n, one, many) { return num(n) + ' ' + (n === 1 ? one : many); }
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) {}
    return null;
  }
  function cachedUser() {
    try { return window.AGPAuth && window.AGPAuth.getCachedUser ? window.AGPAuth.getCachedUser() : null; } catch (e) { return null; }
  }
  function showToast(text, bad) {
    var t = h('div', { class: 'agp-ed-toast' + (bad ? ' bad' : ''), role: 'status', text: text });
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }
  function copyText(text, done) {
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove(); done();
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }

  /* أيقونات خطية 16px بنفس الوزن — بدل الإيموجي بالقائمة والعناوين */
  var ICONS = {
    home: '<path d="M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/>',
    link: '<path d="M10 14.2a3.8 3.8 0 0 0 5.4 0l3-3a3.8 3.8 0 0 0-5.4-5.4l-1 1"/><path d="M14 9.8a3.8 3.8 0 0 0-5.4 0l-3 3a3.8 3.8 0 0 0 5.4 5.4l1-1"/>',
    star: '<path d="m12 4 2.5 5.1 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z"/>',
    frame: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 15.5-4.5-4.5-8 8"/>',
    person: '<circle cx="12" cy="5.5" r="2.3"/><path d="M12 8.5v6M7.5 11h9M9 20.5l3-6 3 6"/>',
    sparkle: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.6 6.6l2 2M15.4 15.4l2 2M6.6 17.4l2-2M15.4 8.6l2-2"/>',
    cards: '<rect x="4" y="7" width="11" height="13.5" rx="1.8"/><path d="M8.5 3.5H18a2 2 0 0 1 2 2V17"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5.5 12v8.5h13V12M12 8v12.5M12 8C10.5 4 7 4 7 6.2 7 7.6 9 8 12 8zM12 8c1.5-4 5-4 5-1.8C17 7.6 15 8 12 8z"/>',
    chart: '<path d="M4 20h16M7 16.5V11M12 16.5V6M17 16.5v-4"/>',
    trophy: '<path d="M8.5 20.5h7M12 16v4.5M7.5 4h9v5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5v1a3 3 0 0 0 3 3M16.5 6h3v1a3 3 0 0 1-3 3"/>',
    signal: '<circle cx="12" cy="12" r="1.8"/><path d="M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8M5.8 5.8a8.8 8.8 0 0 0 0 12.4M18.2 5.8a8.8 8.8 0 0 1 0 12.4"/>',
    monitor: '<rect x="3.5" y="4.5" width="17" height="11.5" rx="1.8"/><path d="M8.5 20h7M12 16v4"/>',
    medal: '<circle cx="12" cy="15" r="4.8"/><path d="M9 10.8 6.5 3.5h3.6L12 7.4l1.9-3.9h3.6L15 10.8"/>',
    clock: '<circle cx="12" cy="12" r="8.3"/><path d="M12 7.5V12l3 2"/>',
    pad: '<rect x="2.5" y="7" width="19" height="10.5" rx="4"/><path d="M7 12.2h3.2M8.6 10.6v3.2M15 11h.01M17 13.4h.01"/>',
    ticket: '<path d="M4 7.5h16v3a1.8 1.8 0 0 0 0 3.6v2.4H4v-2.4a1.8 1.8 0 0 0 0-3.6z"/><path d="M14 7.5v9" stroke-dasharray="1.6 1.8"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12 20 3M16.5 6.5l2.5 2.5M14 9l2 2"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.2 2.9-5 5.5-5s4.9 1.8 5.5 5"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17 14.6c2 .5 3.2 2.1 3.6 4.9"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    crown: '<path d="M4 8.5 8 12l4-6 4 6 4-3.5-1.6 9.5H5.6z"/><path d="M6 20.5h12"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    refresh: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19.5 4.5v4h-4"/>',
    close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    sound: '<path d="M4.5 9.5h3.2L12 6v12l-4.3-3.5H4.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
    coin: '<circle cx="12" cy="12" r="8.3"/><path d="M12 7.2 15.3 16h-1.8l-.7-1.9h-1.6l-.7 1.9H8.7zm0 3.4-.6 1.8h1.2z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.8A1.8 1.8 0 0 0 14.2 4H5.8A1.8 1.8 0 0 0 4 5.8v8.4A1.8 1.8 0 0 0 5.8 16H8"/>'
  };
  function icon(name, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', 'pf-ic' + (cls ? ' ' + cls : ''));
    s.innerHTML = ICONS[name] || '';
    return s;
  }

  // كتل بناء موحّدة للأقسام
  function panel(title, sub, kids, extraClass) {
    return h('div', { class: 'pf-panel' + (extraClass ? ' ' + extraClass : '') }, [
      title ? h('div', { class: 'pf-panel-head' }, [
        h('h3', { class: 'pf-panel-title', text: title }),
        sub ? (typeof sub === 'string' ? h('span', { class: 'pf-panel-sub', text: sub }) : sub) : null
      ]) : null
    ].concat(kids || []));
  }
  function emptyNote(text) { return h('div', { class: 'pf-empty', text: text }); }
  function kvRow(k, v) { return h('div', { class: 'pf-kv' }, [h('span', { class: 'pf-kv-k', text: k }), typeof v === 'string' ? h('span', { class: 'pf-kv-v', text: v }) : h('span', { class: 'pf-kv-v' }, v)]); }
  function pill(text, kind) { return h('span', { class: 'pf-pill' + (kind ? ' ' + kind : ''), text: text }); }
  // صف أرقام واحد مقسوم بخطوط رفيعة: العنوان فوق والرقم تحته
  function kpiStrip(items) {
    return h('div', { class: 'pf-kpis', style: '--n:' + items.length }, items.map(function (it) {
      return h('div', { class: 'pf-kpi' }, [
        h('div', { class: 'pf-kpi-l', text: it.label }),
        h('div', { class: 'pf-kpi-v num' }, [it.value, it.unit ? h('span', { class: 'pf-unit', text: ' ' + it.unit }) : null]),
        it.note ? h('div', { class: 'pf-kpi-n', text: it.note }) : null
      ]);
    }));
  }
  // صف أداة: الوصف يمين والزر يسار (قاعدة صفوف الإعدادات بالمنصة)
  function toolRow(ic, title, desc, control, extraClass) {
    return h('div', { class: 'pf-tool' + (extraClass ? ' ' + extraClass : '') }, [
      h('div', { class: 'pf-tool-txt' }, [
        h('div', { class: 'pf-tool-title' }, [ic ? icon(ic) : null, h('span', { text: title })]),
        desc ? h('div', { class: 'pf-tool-desc', text: desc }) : null
      ]),
      control
    ]);
  }
  function soonBtn() { return h('span', { class: 'pf-btn pf-btn-soon', 'aria-disabled': 'true', title: 'إطلاق جديد قريباً', text: 'قريباً' }); }
  // حلقة تقدّم رفيعة: لون الوضع على الجزء المكتمل بس
  function ring(pct, label) {
    pct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    var r = 42, c = 2 * Math.PI * r;
    var wrap = h('div', { class: 'pf-ring', role: 'img', 'aria-label': label + ' — ' + pct + '٪' });
    wrap.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="' + r + '" class="pf-ring-track"/>' +
      '<circle cx="50" cy="50" r="' + r + '" class="pf-ring-arc" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>';
    wrap.appendChild(h('span', { class: 'pf-ring-pct num', text: pct + '%' }));
    return wrap;
  }

  /* ================================================================ الحالة */

  var S = {
    p: null,          // بيانات البروفايل من الخادم
    owner: false,     // المستخدم يشوف بروفايله هو
    mode: 'player',   // player | streamer
    section: null,
    remoteAccess: [], // بثوث أعطت صاحب الحساب صلاحية التحكم
    winCodes: null,   // أكواد جوائز الفوز (تنجاب أول ما ينفتح القسم)
    emailUnverified: null,
    team: null,       // فريقي + الفرق اللي أنا فيها (/api/teams/mine)
    grants: null,     // أكواد منحها لي ستريمر (/api/collectibles/grants)
    unread: 0
  };

  /* ===================================================== تعريف الأقسام */
  // أقسام قليلة ومدموجة: كل قسم يبان بشاشة وحدة قدر الإمكان.
  // mode: player | streamer | both — owner: لصاحب الحساب فقط
  // show(p): شرط إضافي — streamerOnly: يطلع مقفول لحساب اللاعب العادي
  var GROUPS = [
    { id: 'account', label: 'الحساب' },
    { id: 'items', label: 'المقتنيات' },
    { id: 'broadcast', label: 'البث' },
    { id: 'community', label: 'المجتمع' },
    { id: 'help', label: 'الدعم' }
  ];
  // بروفايل الستريمر = كل خيارات اللاعب + أدوات البث، وأدواته تطلع أول بالقائمة
  var STREAMER_ORDER = ['account', 'broadcast', 'community', 'items', 'help'];
  function orderedGroups() {
    if (S.mode !== 'streamer') return GROUPS;
    return STREAMER_ORDER.map(function (id) { return GROUPS.filter(function (g) { return g.id === id; })[0]; });
  }

  var SECTIONS = [
    { id: 'overview', group: 'account', mode: 'both', icon: 'home', label: 'نظرة عامة', render: renderOverview },
    { id: 'account', group: 'account', mode: 'both', icon: 'user', label: 'حسابي', render: renderAccount },
    { id: 'platforms', group: 'account', mode: 'both', owner: true, icon: 'link', label: 'ربط المنصات', render: renderPlatforms },
    { id: 'level', group: 'account', mode: 'both', icon: 'star', label: 'المستوى', show: function (p) { return !!p.points; }, render: renderLevel },
    { id: 'wallet', group: 'account', mode: 'both', owner: true, icon: 'coin', label: 'عملات أيمن', render: renderWallet },
    // «الصلاحيات»: أدوات يفتحها الأدمن لحساب معيّن (admin.html ← التصاميم ← أصحاب الصلاحية)
    { id: 'permissions', group: 'account', mode: 'both', owner: true, icon: 'key', label: 'الصلاحيات', show: function () { return hasDesignUploads(); }, render: renderPermissions },

    { id: 'frames', group: 'items', mode: 'both', icon: 'frame', label: 'الإطارات', show: function (p) { return !!p.frames; }, render: renderFrames },
    { id: 'win-cards', group: 'items', mode: 'both', icon: 'trophy', label: 'بطاقات الفوز', show: function (p) { return !!p.winCards; }, render: renderWinCards },
    { id: 'elim-cards', group: 'items', mode: 'both', icon: 'cards', label: 'بطاقات الإقصاء', show: function (p) { return !!p.elimCards; }, render: renderElimCards },
    { id: 'character', group: 'items', mode: 'both', icon: 'person', label: 'الشخصيات', show: function (p) { return S.owner || p.character !== undefined; }, render: renderCharacter },
    { id: 'entrance', group: 'items', mode: 'both', icon: 'sparkle', label: 'الدخولية', show: function (p) { return !!p.entrance || !!(p.entrances && p.entrances.length); }, render: renderEntrance },
    { id: 'codes', group: 'items', mode: 'both', owner: true, icon: 'gift', label: 'أكوادي', render: renderCodes },

    { id: 'subscription', group: 'broadcast', mode: 'streamer', owner: true, streamerOnly: true, icon: 'crown', label: 'الاشتراك', render: renderSubscription },
    { id: 'broadcast', group: 'broadcast', mode: 'streamer', icon: 'chart', label: 'إحصائيات البث', render: renderBroadcast },
    { id: 'win-codes', group: 'broadcast', mode: 'streamer', owner: true, streamerOnly: true, icon: 'medal', label: 'الإطارات والجوائز', render: renderRewards },

    { id: 'community', group: 'community', mode: 'both', owner: true, icon: 'users', label: 'مجتمعي', render: renderCommunity },
    { id: 'teams', group: 'community', mode: 'both', owner: true, icon: 'search', label: 'ابحث عن ستريمر', render: renderTeams },
    { id: 'remote', group: 'community', mode: 'both', owner: true, icon: 'signal', label: 'التحكم عن بعد', show: function (p) { return isStreamerAccount(p) || S.remoteAccess.length > 0; }, render: renderRemote },

    { id: 'soon', group: 'help', mode: 'streamer', icon: 'clock', label: 'قريباً', render: renderSoon },
    { id: 'support', group: 'help', mode: 'both', owner: true, icon: 'ticket', label: 'تذاكري', render: renderSupport }
  ];
  // روابط قديمة (#info، #win-codes من شاشة الفوز...) توصل للقسم المدموج الجديد
  var ALIASES = { info: 'account', tiktok: 'platforms', 'remote-control': 'remote', 'remote-access': 'remote', screens: 'soon',
    'stream-stats': 'broadcast', 'streamer-level': 'broadcast', cards: 'win-cards', redeem: 'codes', rewards: 'win-codes', coins: 'wallet',
    team: 'community', chat: 'community', friends: 'community' };

  function sectionVisible(sec) {
    if (sec.mode !== 'both' && sec.mode !== S.mode) return false;
    if (sec.owner && !S.owner) return false;
    if (sec.show && !sec.show(S.p)) return false;
    return true;
  }
  function visibleSections() { return SECTIONS.filter(sectionVisible); }
  function findSection(id) { id = ALIASES[id] || id; return SECTIONS.filter(function (s) { return s.id === id; })[0] || null; }

  /* ===================================================== صف العنوان */

  function renderHero() {
    var p = S.p;
    var name = p.display_name || p.username || 'اسم المستخدم';
    $('#pfName').textContent = name;
    document.title = name + ' — ألعاب أيمن';

    var av = $('#pfAvatar');
    av.innerHTML = '';
    if (p.avatar_image_base64) av.appendChild(h('img', { src: p.avatar_image_base64, alt: '' }));
    else av.appendChild(h('span', { class: 'pf-avatar-fallback', text: (name || '؟').charAt(0) }));
    if (S.owner) {
      av.classList.add('editable');
      av.setAttribute('role', 'button');
      av.setAttribute('tabindex', '0');
      av.setAttribute('aria-label', 'تغيير الصورة');
      av.setAttribute('title', 'تغيير الصورة');
    }

    // سطر واحد رمادي تحت الاسم: الدور · الـID · تاريخ الانضمام · حالة تيك توك
    var meta = $('#pfChips');
    meta.innerHTML = '';
    var roleKey = p.role === 'admin' ? 'admin' : (p.is_streamer || p.can_run_games) ? 'streamer' : 'player';
    meta.appendChild(h('span', { class: 'pf-role pf-role-' + roleKey, text: roleLabel(p) }));
    if (p.custom_id) {
      var idBtn = h('button', { type: 'button', class: 'pf-meta-btn num', title: 'نسخ الـID', 'aria-label': 'نسخ الـID ' + p.custom_id }, [h('span', { text: 'ID #' + p.custom_id }), icon('copy')]);
      // آيدي مميز (1–5 خانات، انشرى بكود) يطلع بشكل فئته — js/agp-premium-id.js
      if (window.AGPPremiumId) window.AGPPremiumId.decorate(idBtn, p.custom_id);
      idBtn.addEventListener('click', function () {
        copyText(p.custom_id, function () {
          idBtn.firstChild.textContent = 'تم النسخ';
          setTimeout(function () { idBtn.firstChild.textContent = 'ID #' + p.custom_id; }, 1500);
        });
      });
      meta.appendChild(idBtn);
    }
    // رصيد عملات أيمن — لصاحب الحساب بس، ويفتح قسم «عملات أيمن». الرصيد
    // من الخادم لما ينطلق نظام العملات (p.coins)، وقبلها «—».
    if (S.owner) {
      var bal = typeof p.coins === 'number' ? num(p.coins) : '—';
      meta.appendChild(h('a', { href: '#wallet', 'data-sec': 'wallet', class: 'pf-coin-chip', title: 'رصيد عملات أيمن', 'aria-label': 'رصيد عملات أيمن: ' + bal }, [
        h('span', { class: 'pf-coin-chip-ic' }, coinMini()), h('span', { class: 'num', text: bal })
      ]));
    }
    if (p.joined_at) meta.appendChild(h('span', { text: 'انضم ' + formatDate(p.joined_at) }));
    // شارة توثيق تيك توك — بألوان تيك توك، أو مقطّعة لو الحساب مو مربوط
    meta.appendChild(p.tiktok_verified
      ? h('span', { class: 'pf-tt-badge', title: p.tiktok_username ? '@' + p.tiktok_username : 'حساب تيك توك موثّق' }, [h('img', { src: 'tiktok-logo.png', alt: '' }), 'موثّق بتيك توك', icon('check')])
      : h('a', { class: 'pf-tt-badge off', href: S.owner ? '#tiktok' : null, 'data-sec': S.owner ? 'tiktok' : null }, [h('img', { src: 'tiktok-logo.png', alt: '' }), 'تيك توك غير مربوط']));

    var acts = $('#pfHeroActions');
    acts.innerHTML = '';
    if (S.owner) {
      if (p.role === 'admin') acts.appendChild(h('a', { href: 'admin.html', class: 'pf-btn pf-btn-ghost' }, 'لوحة الأدمن'));
      acts.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost', onclick: function () { openEditModal(); } }, 'تعديل الملف'));
      if (window.AGPProfileCard) acts.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-primary', onclick: function () { window.AGPProfileCard.open(S.p); } }, 'بطاقة إحصائياتي'));
    }
    paintModeSwitch();
  }

  function paintModeSwitch() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (b) {
      var on = b.getAttribute('data-mode') === S.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    var sw = $('#pfMode');
    if (sw) sw.setAttribute('data-active', S.mode);
    document.body.setAttribute('data-pf-mode', S.mode);
  }

  /* ===================================================== القائمة الجانبية */

  /* شريط الأقسام بالجوال يسحب أفقياً: سهم بطرف الشريط (مع تلاشي) يبيّن إن فيه أقسام
     أكثر لليسار، وسهم يرجّع لليمين بعد السحب. الضغط عليها يسحب الشريط بنعومة. */
  function updateNavHints() {
    var side = document.querySelector('.pf-side'), nav = $('#pfSideNav');
    if (!side || !nav) return;
    if (!S.navHints) {
      var chev = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
      var more = h('button', { type: 'button', class: 'pf-nav-hint pf-nav-more', 'aria-label': 'أقسام أكثر', tabindex: '-1' });
      more.innerHTML = '<span>' + chev('M14.5 6 8.5 12l6 6') + '</span>';
      var back = h('button', { type: 'button', class: 'pf-nav-hint pf-nav-back', 'aria-label': 'رجوع لأول الأقسام', tabindex: '-1' });
      back.innerHTML = '<span>' + chev('M9.5 6l6 6-6 6') + '</span>';
      // RTL: السحب لليسار = scrollLeft بالسالب
      more.addEventListener('click', function () { nav.scrollBy({ left: -nav.clientWidth * 0.7, behavior: 'smooth' }); });
      back.addEventListener('click', function () { nav.scrollBy({ left: nav.clientWidth * 0.7, behavior: 'smooth' }); });
      side.appendChild(more); side.appendChild(back);
      nav.addEventListener('scroll', updateNavHints, { passive: true });
      window.addEventListener('resize', updateNavHints);
      S.navHints = true;
    }
    var max = nav.scrollWidth - nav.clientWidth, pos = Math.abs(nav.scrollLeft);
    var mobile = window.innerWidth < 900 && max > 4;
    side.classList.toggle('can-more', mobile && pos < max - 4);
    side.classList.toggle('can-back', mobile && pos > 4);
  }

  function renderSideNav() {
    var nav = $('#pfSideNav');
    nav.innerHTML = '';
    var vis = visibleSections();
    orderedGroups().forEach(function (g) {
      var items = vis.filter(function (s) { return s.group === g.id; });
      if (!items.length) return;
      var grp = h('div', { class: 'pf-side-group' }, [h('div', { class: 'pf-side-label', text: g.label })]);
      items.forEach(function (s) {
        var locked = sectionLocked(s);
        var badge = null;
        // العدّاد بس على شي يحتاج إجراء: ردود الدعم الجديدة
        if (s.id === 'support' && S.unread > 0) badge = h('span', { class: 'pf-side-count num', title: 'ردود جديدة من فريق الدعم', text: S.unread > 99 ? '99+' : String(S.unread) });
        if (s.id === 'community' && commCount() > 0) badge = h('span', { class: 'pf-side-count num', title: 'رسائل جديدة وطلبات صداقة', text: commCount() > 99 ? '99+' : String(commCount()) });
        if (s.id === 'codes' && pendingGrants() > 0) badge = h('span', { class: 'pf-side-count num', title: 'أكواد وصلتك ما استرديتها', text: String(pendingGrants()) });
        if (s.id === 'account' && S.emailUnverified) badge = h('span', { class: 'pf-side-dot', title: 'الإيميل غير مؤكد' });
        if (s.id === 'subscription' && S.subAlert) badge = h('span', { class: 'pf-side-dot' + (S.subAlert.expired ? ' red' : ''), title: S.subAlert.expired ? 'اشتراكك منتهي' : 'اشتراكك قرب ينتهي' });
        if (locked) badge = icon('lock', 'pf-side-lock');
        var a = h('a', {
          href: '#' + s.id,
          class: 'pf-side-item' + (s.id === S.section ? ' on' : ''),
          'aria-current': s.id === S.section ? 'page' : null,
          'data-sec': s.id
        }, [h('span', { class: 'pf-side-ic' }, icon(s.icon)), h('span', { class: 'pf-side-txt', text: s.label }), badge]);
        grp.appendChild(a);
      });
      nav.appendChild(grp);
    });
    updateNavHints();
  }

  /* ===================================================== التنقل */

  function go(sectionId, opts) {
    opts = opts || {};
    var sec = findSection(sectionId);
    if (sec && sec.mode !== 'both' && sec.mode !== S.mode) setMode(sec.mode, { keepSection: true });
    if (!sec || !sectionVisible(sec)) sec = visibleSections()[0];
    stopPoll(); closeMenu();
    S.section = sec.id;
    if (!opts.noHash && location.hash !== '#' + sec.id) history.replaceState(null, '', location.pathname + location.search + '#' + sec.id);
    renderSideNav();
    var c = $('#pfContent');
    c.innerHTML = '';
    var locked = sectionLocked(sec);
    var body = h('div', { class: 'pf-content-body pf-anim' });
    c.appendChild(h('h2', { class: 'pf-content-title', text: sec.label }));
    c.appendChild(body);
    try {
      if (locked) body.appendChild(lockedNotice());
      else sec.render(body, S.p);
    } catch (e) {
      body.appendChild(emptyNote('تعذّر عرض هذا القسم.'));
      var AGP = window.AymanGamesPlatform; if (AGP && AGP.log) AGP.log('profile: section render failed', e);
    }
    var active = document.querySelector('.pf-side-item.on');
    if (active && active.scrollIntoView && window.innerWidth < 900) active.scrollIntoView({ block: 'nearest', inline: 'center' });
    setTimeout(updateNavHints, 350);
    if (opts.scroll && window.innerWidth < 900) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function setMode(mode, opts) {
    opts = opts || {};
    if (mode !== 'player' && mode !== 'streamer') return;
    if (mode === S.mode && !opts.keepSection) return;
    S.mode = mode;
    store('agp_profile_mode', mode);
    paintModeSwitch();
    if (!opts.keepSection) {
      var cur = findSection(S.section);
      go(cur && sectionVisible(cur) ? cur.id : 'overview');
      // الشاشة كلها تبدّل ألوانها، ورسالة قصيرة تأكد وين صرت
      document.body.classList.remove('pf-switching'); void document.body.offsetWidth; document.body.classList.add('pf-switching');
      setTimeout(function () { document.body.classList.remove('pf-switching'); }, 700);
      showToast(mode === 'streamer' ? 'صرت ببروفايل الستريمر' : 'صرت ببروفايل اللاعب');
    }
  }

  function lockedNotice() {
    return h('div', { class: 'pf-lock' }, [
      icon('lock', 'pf-lock-ic'),
      h('div', { class: 'pf-lock-t', text: 'هذي الأداة لحسابات الستريمر' }),
      h('div', { class: 'pf-lock-d', text: 'حسابك حالياً حساب لاعب. أدوات البث تتفعّل لما يكون حسابك ستريمر.' })
    ]);
  }

  /* ===================================================== الأقسام */

  function emailBanner() {
    if (!S.owner || !S.emailUnverified) return null;
    return h('div', { class: 'pf-notice' }, [
      h('div', { class: 'pf-notice-txt' }, [
        h('strong', { text: 'إيميلك غير مؤكد. ' }),
        'أكّده عشان تقدر تستعيد حسابك لو نسيت كلمة المرور أو اسم المستخدم.'
      ]),
      h('button', { type: 'button', class: 'pf-btn pf-btn-ghost', onclick: function () {
        openEmailVerifyModal(S.emailUnverified.email, function () { S.emailUnverified = null; go(S.section, { noHash: true }); });
      } }, 'أكّد الإيميل')
    ]);
  }

  /** تنبيه الاشتراك (≤5 أيام أو منتهي) — للستريمر بس. */
  function subBanner() {
    var a = S.subAlert;
    if (!S.owner || !a || S.mode !== 'streamer' || S.section === 'subscription') return null;
    return h('div', { class: 'pf-notice' + (a.expired ? ' pf-notice-red' : '') }, [
      h('div', { class: 'pf-notice-txt' }, a.expired
        ? [h('strong', { text: 'اشتراكك منتهي. ' }), 'جدّده عشان تكمل بدون انقطاع.']
        : [h('strong', { text: 'اشتراكك قرب ينتهي. ' }), 'باقي ' + daysText(a.remainingMs) + '، مدّده من الحين.']),
      h('a', { href: '#subscription', class: 'pf-btn pf-btn-ghost', 'data-sec': 'subscription' }, a.expired ? 'جدّد الاشتراك' : 'مدّد الاشتراك')
    ]);
  }
  /** يحدّث تنبيه الاشتراك من حالة الخادم ويعيد رسم القائمة لو تغيّر. */
  function setSubAlert(sub) {
    var next = !sub ? null : (!sub.active ? { expired: true } : sub.expiringSoon ? { remainingMs: sub.remainingMs } : null);
    var changed = JSON.stringify(next) !== JSON.stringify(S.subAlert);
    S.subAlert = next;
    if (changed) renderSideNav();
    return changed;
  }

  function activeFrame(p) { return (p.frames || []).filter(function (x) { return x.equipped; })[0] || null; }

  function playerLevelInfo(p) {
    var pts = p.points || {};
    var total = pts.totalPoints || 0;
    var cur = pts.currentLevel, next = pts.nextLevel;
    var base = cur ? cur.pointsRequired : 0;
    var pct = next ? ((total - base) / Math.max(1, next.pointsRequired - base)) * 100 : (cur ? 100 : 0);
    var note = next
      ? ('باقي ' + num(Math.max(0, next.pointsRequired - total)) + ' نقطة على مستوى «' + levelName(next) + '»')
      : (cur ? 'وصلت أعلى مستوى متاح حالياً' : 'لا توجد مستويات مفعَّلة بعد');
    return { total: total, pct: pct, note: note, cur: cur, next: next };
  }

  function streamerLevelInfo(p) {
    var sl = p.streamerLevel || {};
    var next = sl.nextLevel;
    var need = next ? (next.minSp != null ? next.minSp : next.min_sp) : null;
    var note = next
      ? (need != null ? 'باقي ' + num(Math.max(0, need - (sl.sp || 0))) + ' SP على مستوى «' + levelName(next) + '»' : 'المستوى التالي: ' + levelName(next))
      : (sl.currentLevel ? 'وصلت أعلى مستوى متاح حالياً' : 'ابدأ البث عشان تجمع SP');
    return { sp: sl.sp || 0, pct: sl.progressPercent || (sl.currentLevel && !next ? 100 : 0), cur: sl.currentLevel, note: note };
  }

  // الكتلة القائدة: الحلقة + الرقم الأكبر بالصفحة + المستوى وكم باقي
  function levelLead(opts) {
    return h('div', { class: 'pf-lead' }, [
      ring(opts.pct, opts.ringLabel),
      h('div', { class: 'pf-lead-txt' }, [
        h('div', { class: 'pf-lead-l', text: opts.label }),
        h('div', { class: 'pf-lead-v num' }, [opts.value, h('span', { class: 'pf-unit', text: ' ' + opts.unit })]),
        h('div', { class: 'pf-lead-lvl', text: opts.level ? 'المستوى: ' + opts.level : 'بدون مستوى بعد' }),
        h('div', { class: 'pf-lead-n', text: opts.note })
      ])
    ]);
  }

  function renderOverview(body, p) {
    var banner = emailBanner();
    if (banner) body.appendChild(banner);
    var sb = subBanner();
    if (sb) body.appendChild(sb);

    if (S.mode === 'player') {
      if (p.points) {
        var L = playerLevelInfo(p);
        body.appendChild(panel(null, null, [
          levelLead({ pct: L.pct, ringLabel: 'التقدّم للمستوى التالي', label: 'نقاط الخبرة', value: num(L.total), unit: 'نقطة', level: levelName(L.cur), note: L.note }),
          kpiStrip([
            { label: 'جولات مكتملة', value: num(p.points.gamesPlayed) },
            { label: 'فوز', value: num(p.points.gamesWon) },
            { label: 'نسبة الفوز', value: (p.points.winRatePct || 0) + '%' }
          ])
        ], 'pf-panel-lead'));
        var cardRow = profileCardRow(); if (cardRow) body.appendChild(cardRow);
      }
    } else {
      var s = p.stats || {};
      var kids = [];
      if (p.streamerLevel) {
        var SL = streamerLevelInfo(p);
        kids.push(levelLead({ pct: SL.pct, ringLabel: 'التقدّم لمستوى الستريمر التالي', label: 'نقاط الستريمر', value: num(SL.sp), unit: 'SP', level: levelName(SL.cur), note: SL.note }));
      }
      kids.push(kpiStrip([
        { label: 'عدد البثوث', value: num(s.total_broadcasts) },
        { label: 'ساعات البث', value: String(Math.round(((s.total_live_ms || 0) / 3600000) * 10) / 10), unit: 'ساعة' },
        { label: 'قيمة الهدايا', value: num(s.total_gifts_value), unit: 'ألماسة' }
      ]));
      body.appendChild(panel(null, null, kids, 'pf-panel-lead'));
    }

    var row = h('div', { class: 'pf-row2' });
    row.appendChild(panel('ملخص الحساب', null, [h('div', { class: 'pf-kvs' }, [
      kvRow('نوع الحساب', roleLabel(p)),
      kvRow('اسم المستخدم', p.username || '—'),
      kvRow('انضم في', formatDate(p.joined_at)),
      kvRow('حساب تيك توك', p.tiktok_verified ? (p.tiktok_username ? '@' + p.tiktok_username : 'مرتبط') : 'غير مربوط')
    ])]));

    if (S.mode === 'player' && p.frames) {
      // العنصر الخاص بالمنصة: الإطار المفعّل نفسه بحجمه
      var f = activeFrame(p);
      row.appendChild(panel('الإطار المفعّل', S.owner ? h('a', { href: '#frames', class: 'pf-link', 'data-sec': 'frames' }, 'غيّر الإطار') : null, [
        f ? h('div', { class: 'pf-frame-show' }, [
          f.imageFilename ? h('img', { src: f.imageFilename, alt: f.displayNameAr || '', loading: 'lazy' }) : null,
          h('div', { class: 'pf-frame-name', text: f.displayNameAr || f.frameRef })
        ]) : h('div', { class: 'pf-empty' }, ['ما فعّلت إطار بعد. ', S.owner ? h('a', { href: '#frames', class: 'pf-link', 'data-sec': 'frames' }, 'اختر إطار من مقتنياتك') : null])
      ]));
    } else if (S.mode === 'streamer' && S.owner && isStreamerAccount(p)) {
      row.appendChild(panel('أدوات البث', null, [h('div', { class: 'pf-kvs' }, [
        kvRow('فريقك', h('a', { href: '#team', class: 'pf-link', 'data-sec': 'team' }, 'الأعضاء')),
        kvRow('الإطارات والجوائز', h('a', { href: '#win-codes', class: 'pf-link', 'data-sec': 'win-codes' }, 'أكواد ومنح')),
        kvRow('التحكم عن بعد', h('a', { href: '#remote', class: 'pf-link', 'data-sec': 'remote' }, 'إدارة'))
      ])]));
    }
    body.appendChild(row);
  }

  /* ---------- حسابي: البيانات + تيك توك + الحذف بقسم واحد */
  function renderAccount(body, p) {
    var banner = emailBanner();
    if (banner) body.appendChild(banner);
    // تشغيل الألعاب: حساب ستريمر + تيك توك موثَّق (بدون موافقة أدمن).
    var play = p.role === 'admin' ? pill('مفعّلة', 'ok')
      : !(p.is_streamer || p.can_run_games) ? pill('لحسابات الستريمر')
      : p.tiktok_verified ? pill('مفعّلة', 'ok') : pill('تحتاج ربط تيك توك', 'warn');
    body.appendChild(panel('بيانات الحساب', S.owner ? h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { openEditModal(); } }, 'تعديل') : null, [
      h('div', { class: 'pf-kvs pf-kvs-2' }, [
        kvRow('اسم العرض', p.display_name || p.username || '—'),
        kvRow('اسم المستخدم', p.username || '—'),
        kvRow('نوع الحساب', roleLabel(p)),
        kvRow('تاريخ الانضمام', formatDate(p.joined_at)),
        kvRow('تشغيل الألعاب', play)
      ])
    ]));
    if (S.owner) {
      body.appendChild(h('div', { class: 'pf-danger-row' }, [
        h('span', { text: 'حذف الحساب يمسح نقاطك ومقتنياتك نهائياً.' }),
        h('button', { type: 'button', class: 'pf-btn pf-btn-danger pf-btn-sm', onclick: deleteAccount }, 'حذف الحساب')
      ]));
    }
  }

  // حذف الحساب الذاتي — تأكيد مزدوج لأنه نهائي (handleDeleteMyAccount بـauth-router.js).
  function deleteAccount(e) {
    var btn = e.currentTarget;
    var label = btn.textContent;
    var typed = window.prompt('هذا الإجراء نهائي ولا يمكن التراجع عنه — كل بياناتك ونقاطك وربط حسابك بتيك توك بتُحذف تماماً.\n\nاكتب كلمة "حذف" بالضبط للتأكيد:');
    if (typed === null) return;
    if (typed.trim() !== 'حذف') { window.alert('لم تتطابق الكلمة — تم إلغاء الحذف.'); return; }
    if (!window.confirm('تأكيد أخير: هل أنت متأكد تماماً من حذف حسابك نهائياً؟')) return;
    btn.disabled = true;
    btn.textContent = 'جارٍ الحذف...';
    window.AGPAuth.deleteMyAccount().then(function (result) {
      if (result && result.success) {
        try { window.AGPAuth.logout && window.AGPAuth.logout(); } catch (er) {}
        try { localStorage.removeItem('agp_auth_token'); localStorage.removeItem('agp_auth_user'); } catch (er) {}
        window.alert('تم حذف حسابك نهائياً.');
        window.location.href = './';
      } else {
        btn.disabled = false; btn.textContent = label;
        window.alert('تعذّر حذف الحساب: ' + (result && result.error ? result.error : 'خطأ غير معروف'));
      }
    }).catch(function () { btn.disabled = false; btn.textContent = label; });
  }

  // «صورة بروفايل»: صورة ستوري بإحصائيات اللاعب (js/agp-profile-card.js)
  function profileCardRow() {
    if (!S.owner || !window.AGPProfileCard) return null;
    return h('div', { class: 'pf-cardrow' }, [
      h('span', { class: 'pf-cardrow-ic' }, icon('frame')),
      h('div', { class: 'pf-lrow-txt' }, [
        h('div', { class: 'pf-lrow-t', text: 'بطاقة إحصائياتك' }),
        h('div', { class: 'pf-lrow-s', text: 'مستواك ونقاطك وعدد فوزك بصورة وحدة جاهزة للستوري.' })
      ]),
      h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', onclick: function () { window.AGPProfileCard.open(S.p); } }, 'بطاقة إحصائياتي')
    ]);
  }

  /* ---------- ربط المنصات: تيك توك + كيك + تويتش (backend/auth/*-oauth-service.js) */
  function platformLogo(kind) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = kind === 'kick'
      ? '<path fill="#53fc18" d="M5 4h4v4h2V6h2V4h4v5h-2v2h-2v2h2v2h2v5h-4v-2h-2v-2H9v4H5z"/>'
      : '<path fill="#fff" d="M5.5 3 4 6.5v12h4V21h2.5l2.5-2.5h3.5L21 14V3zm13.5 10-2.5 2.5h-4L10 18v-2.5H7V5h12z"/><path fill="#fff" d="M15.5 7.5h2v5h-2zm-5 0h2v5h-2z"/>';
    return s;
  }
  function renderPlatforms(body, p) {
    var linked = !!p.tiktok_verified;
    var grid = h('div', { class: 'pf-plats' });
    grid.appendChild(platformCard({
      kind: 'tiktok', name: 'تيك توك', logo: h('img', { src: 'tiktok-logo.png', alt: '' }),
      status: linked ? pill('مربوط', 'ok') : pill('غير مربوط', 'warn'),
      line: linked ? (p.tiktok_username ? '@' + p.tiktok_username : 'الحساب مرتبط') : 'نقاطك وشخصيتك بالألعاب تحتاج ربط',
      button: tiktokButton(p), on: linked
    }));
    LINK_PLATFORMS.forEach(function (def) {
      var on = !!(p[def.kind + '_verified'] && p[def.kind + '_username']);
      grid.appendChild(platformCard({
        kind: def.kind, name: def.name, logo: platformLogo(def.kind),
        status: on ? pill('مربوط', 'ok') : pill('غير مربوط', 'warn'),
        line: on ? def.url + p[def.kind + '_username'] : def.hint,
        button: linkPlatformButton(def, on), on: on
      }));
    });
    body.appendChild(grid);
    body.appendChild(h('p', { class: 'pf-hint', text: 'الربط رسمي من المنصة نفسها، وما نشوف كلمة المرور أبداً.' }));
  }
  // كيك وتويتش: نفس طريقة تيك توك — زر يودي لموافقة المنصة (AGPAuth.start*Link)
  // والرجوع على profile.html?kick_link= / ?twitch_link= (handlePlatformReturn).
  var LINK_PLATFORMS = [
    { kind: 'kick', name: 'كيك', url: 'kick.com/', hint: 'شغّل الألعاب لمتابعينك على كيك',
      start: function () { window.AGPAuth.startKickLink(); }, unlink: function () { return window.AGPAuth.unlinkKick(); } },
    { kind: 'twitch', name: 'تويتش', url: 'twitch.tv/', hint: 'خل شات تويتش يلعب معك (الربط لازم عشان تويتش يسمح بقراءة الشات)',
      start: function () { window.AGPAuth.startTwitchLink(); }, unlink: function () { return window.AGPAuth.unlinkTwitch(); } }
  ];
  function linkPlatformButton(def, on) {
    if (!S.owner || !window.AGPAuth || !window.AGPAuth.startKickLink) return null;
    var btn = h('button', { type: 'button', class: 'pf-plat-btn' + (on ? ' danger' : ''), text: on ? 'إلغاء الربط' : 'ربط ' + def.name });
    btn.addEventListener('click', function () {
      if (!on) { def.start(); return; }
      if (!window.confirm('متأكد تبي تلغي ربط حساب ' + def.name + '؟')) return;
      btn.disabled = true;
      def.unlink().then(function (r) {
        btn.disabled = false;
        if (r && r.success) window.location.reload();
        else showToast('تعذّر إلغاء الربط، جرّب مرة ثانية.', true);
      }).catch(function () { btn.disabled = false; });
    });
    return btn;
  }

  function platformCard(o) {
    return h('div', { class: 'pf-plat pf-plat-' + o.kind + (o.on ? ' on' : ''), id: o.kind === 'tiktok' ? 'tiktok' : null }, [
      h('div', { class: 'pf-plat-top' }, [h('span', { class: 'pf-plat-logo' }, o.logo), o.status]),
      h('div', { class: 'pf-plat-name', text: o.name }),
      h('div', { class: 'pf-plat-line', text: o.line }),
      o.button
    ]);
  }

  // زر تيك توك: ربط بتسجيل الدخول الرسمي، أو إلغاء الربط
  function tiktokButton(p) {
    var btn;
    if (p.tiktok_verified) {
      btn = h('button', { type: 'button', class: 'pf-plat-btn danger', text: 'إلغاء الربط' });
      // POST /api/auth/tiktok/unlink عبر AGPAuth.unlinkTikTok
      btn.addEventListener('click', function () {
        if (!window.confirm('متأكد تبي تلغي ربط حساب تيك توك؟')) return;
        btn.disabled = true;
        window.AGPAuth.unlinkTikTok().then(function (result) {
          btn.disabled = false;
          if (result && result.success) window.location.reload();
          else if (result && result.error === 'tiktok_only_account') window.alert('حسابك أنشأته بتيك توك وما له طريقة دخول ثانية — لو ألغيت الربط ما تقدر تدخل حسابك. أضف إيميل وكلمة مرور أو اربط جوجل أولاً، بعدها تقدر تلغي الربط.');
          else window.alert('تعذّر إلغاء الربط: ' + (result && result.error ? result.error : 'خطأ غير معروف'));
        }).catch(function () { btn.disabled = false; });
      });
    } else {
      btn = h('button', { type: 'button', class: 'pf-plat-btn', text: 'ربط تيك توك' });
      // تسجيل دخول تيك توك الرسمي — انتقال مباشر لخادمنا وهو يحوّل (302) لتيك توك
      // (backend/auth/tiktok-oauth-service.js). جلب الرابط بالخلفية طلّع شاشة بيضاء عند ناس كثير.
      btn.addEventListener('click', function () {
        var token = window.AGPAuth && window.AGPAuth.getToken ? window.AGPAuth.getToken() : null;
        if (!token) { window.location.href = 'login.html'; return; }
        var apiBase = (window.AGPAuth && window.AGPAuth.API_BASE) || '';
        window.location.href = apiBase + '/api/auth/tiktok/oauth/start?token=' + encodeURIComponent(token);
      });
    }
    return btn;
  }

  function renderLevel(body, p) {
    var L = playerLevelInfo(p);
    body.appendChild(panel(null, null, [
      levelLead({ pct: L.pct, ringLabel: 'التقدّم للمستوى التالي', label: 'نقاط الخبرة', value: num(L.total), unit: 'نقطة', level: levelName(L.cur), note: L.note }),
      kpiStrip([
        { label: 'جولات مكتملة', value: num(p.points.gamesPlayed) },
        { label: 'فوز', value: num(p.points.gamesWon) },
        { label: 'نسبة الفوز', value: (p.points.winRatePct || 0) + '%' }
      ])
    ], 'pf-panel-lead'));
    var cardBtn = profileCardRow(); if (cardBtn) body.appendChild(cardBtn);
    // القيم من points-service.js نفسه — ما تنكتب يدوياً هنا.
    var r = p.points.rules;
    if (r) body.appendChild(h('details', { class: 'pf-more' }, [
      h('summary', { text: 'كيف تكسب النقاط؟' }),
      h('div', { class: 'pf-kvs pf-kvs-2' }, [
        kvRow('إكمال جولة', num(r.perCompletedRound) + ' نقاط'),
        kvRow('الفوز', num(r.winBonus) + ' فردي · ' + num(r.teamWinBonus) + ' فريق'),
        kvRow('كل ساعة لعب', num(r.perHourPlayed) + ' نقاط'),
        kvRow('الحد اليومي', num(r.dailyCap) + ' نقطة')
      ])
    ]));
  }

  function itemCard(opts) {
    var card = h('div', { class: 'pf-item' + (opts.wide ? ' wide' : '') });
    var box = h('div', { class: 'pf-item-art', style: opts.artHeight ? '--art-h:' + opts.artHeight + 'px' : null });
    if (opts.img) {
      var im = h('img', { src: opts.img, alt: opts.name || '', loading: 'lazy' });
      im.onerror = function () { im.style.display = 'none'; };
      box.appendChild(im);
    } else if (opts.glyph) box.appendChild(h('span', { class: 'pf-item-glyph', text: opts.glyph }));
    card.appendChild(box);
    card.appendChild(h('div', { class: 'pf-item-row' }, [h('div', { class: 'pf-item-name', text: opts.name }), opts.status || null]));
    if (opts.control) card.appendChild(opts.control);
    return card;
  }
  // زر إجراء على عنصر: يعطّل نفسه، ينادي الخادم، ويعيد التحميل لو نجح
  function actionBtn(label, fn, cls) {
    var b = h('button', { type: 'button', class: 'pf-btn pf-btn-sm ' + (cls || 'pf-btn-ghost'), text: label });
    b.addEventListener('click', function () {
      b.disabled = true; b.textContent = 'جارٍ...';
      fn().then(function (r) {
        if (r && r.success) window.location.reload();
        else { b.disabled = false; b.textContent = label; showToast('تعذّر التنفيذ، حاول مرة ثانية.', true); }
      }).catch(function () { b.disabled = false; b.textContent = label; });
    });
    return b;
  }

  function renderFrames(body, p) {
    var frames = (p.frames || []).slice().sort(function (a, b) { return (b.equipped ? 1 : 0) - (a.equipped ? 1 : 0); });
    var grid = h('div', { class: 'pf-items pf-items-frames' });
    if (!frames.length) grid.appendChild(emptyNote('ما عندك إطارات بعد. تجيك من المتجر أو المستويات أو أكواد الجوائز.'));
    frames.forEach(function (f) {
      var ctl = h('div', { class: 'pf-item-ctl' }, [f.equipped ? null : (S.owner ? actionBtn('تفعيل', function () { return window.AGPAuth.equipFrame(f.frameType, f.frameRef); }) : null)]);
      grid.appendChild(itemCard({ img: f.previewImage || f.imageFilename, name: f.displayNameAr || f.frameRef, artHeight: 76, status: f.equipped ? pill('مفعّل', 'ok') : null, control: ctl }));
      isAnimatedImage(f.imageFilename).then(function (moving) {
        if (moving) ctl.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { openFramePreview(f); } }, [icon('play'), 'معاينة الحركة']));
      });
      // إطار يسمح بتخصيص الاسم: صاحبه يكتب اسمه ويختار خطه ولونه وحجمه.
      if (S.owner && f.nameCustomizable) {
        ctl.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { openFrameNameEditor(p, f); } }, ['✎ تخصيص الاسم']));
      }
      // باكج ملوّن (مثل الزنبق الأحمر): لون واحد للإطار وبطاقتي الإقصاء والفوز.
      if (S.owner && f.skin && f.skinColors && f.skinColors.length > 1) {
        ctl.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { openSkinColorEditor(p, f); } }, ['🎨 لون الباكج']));
      }
    });
    body.appendChild(panel('إطاراتي', S.owner ? h('a', { href: '#codes', class: 'pf-link', 'data-sec': 'codes' }, 'عندك كود؟') : plural(frames.length, 'إطار', 'إطار'), [grid]));
  }

  /* ---------- تخصيص الاسم على الإطار: نص + خط + لون + حجم، مع معاينة حية
   * بنفس شكل اللوبي (AGP.playerCard). الحفظ: AGPAuth.setFrameName. */
  var FRAME_NAME_ERRORS = {
    name_too_long: 'الاسم طويل، الحد 16 حرف.',
    invalid_chars: 'الاسم يقبل حروف وأرقام ومسافات و _ - . بس.',
    invalid_name: 'الاسم ما يقبل روابط.',
    not_customizable: 'هذا الإطار ما يدعم تخصيص الاسم.',
    not_owned: 'ما تملك هذا الإطار.'
  };
  function openFrameNameEditor(p, f) {
    var PC = window.AymanGamesPlatform && window.AymanGamesPlatform.playerCard;
    if (!PC || !PC.nameStyleOptions) return showToast('التخصيص ما تحمّل، حدّث الصفحة.', true);
    var opts = PC.nameStyleOptions(f.imageFilename);
    var MAX = 16;
    var cur = f.customName || {};
    var st = { text: cur.text || '', font: cur.font || opts.fonts[0].key, color: cur.color || opts.defaultColor || opts.colors[0].key, size: cur.size || 100 };
    var tiktokName = p.tiktok_display_name || p.tiktok_username || p.display_name || p.username || 'اسمك';
    var sheet = openSheet('تخصيص الاسم', 'اسمك هنا يطلع على إطارك باللوبي بدل اسم تيك توك.');
    var sheetEl = sheet.body.closest('.agp-ed-sheet');
    if (sheetEl) sheetEl.classList.add('pf-fn-sheet');

    // المعاينة: نفس بطاقة اللوبي (AGP.playerCard)، مكبّرة بقدر عرض النافذة
    var stage = h('div', { class: 'pf-fn-stage' });
    function paint() {
      var html = PC.renderHtml({
        id: 'preview', name: tiktokName, avatarUrl: p.avatar_image_base64 || p.tiktok_avatar_url || null,
        frame: { imageFilename: f.imageFilename, customName: st.text.trim() ? st : null, color: f.color || null, tpl: f.tpl || null }
      }, { showFrame: true });
      var z = Math.max(0.8, Math.min(1.7, ((stage.clientWidth || 300) - 24) / 300));
      stage.innerHTML = '';
      stage.appendChild(h('span', { class: 'pf-fn-stage-tag', text: 'معاينة اللوبي' }));
      stage.appendChild(h('div', { style: 'zoom:' + z.toFixed(2), html: html }));
    }

    function row(label, sub, ctl) {
      return h('div', { class: 'pf-fn-row' }, [
        h('div', { class: 'pf-fn-label' }, [label, sub]),
        h('div', { class: 'pf-fn-ctl' }, [ctl])
      ]);
    }

    // الاسم + عدّاد الحروف
    var count = h('span', { class: 'pf-fn-count' });
    var input = h('input', { type: 'text', class: 'pf-input', maxlength: String(MAX), value: st.text, placeholder: tiktokName, 'aria-label': 'الاسم', dir: 'auto' });
    function updCount() { var n = Array.from(input.value).length; count.textContent = n + '/' + MAX; count.classList.toggle('full', n >= MAX); }
    input.addEventListener('input', function () { st.text = input.value; updCount(); drawFonts(); paint(); });
    updCount();

    // الخطوط: بلاطة لكل خط فيها اسمك بنفس الخط
    var fontsBox = h('div', { class: 'pf-fn-fonts', role: 'radiogroup', 'aria-label': 'الخط' });
    opts.fonts.forEach(function (ft) { PC.loadNameFont(ft.key); });
    function drawFonts() {
      var sample = st.text.trim() || 'نايف';
      // الاسم الطويل يصغر بقدر عرض البلاطة بدل ما ينقص (--n = عدد الحروف)
      var n = Math.max(Array.from(sample).length, 4);
      fontsBox.innerHTML = '';
      opts.fonts.forEach(function (ft) {
        var on = st.font === ft.key;
        var b = h('button', { type: 'button', class: 'pf-fn-font' + (on ? ' on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false', title: ft.label }, [
          h('b', { style: "font-family:'" + ft.family + "',Cairo,sans-serif;--n:" + n, text: sample }),
          h('span', { text: ft.label })
        ]);
        b.addEventListener('click', function () { st.font = ft.key; drawFonts(); paint(); });
        fontsBox.appendChild(b);
      });
    }
    drawFonts();

    // الألوان: دوائر بس، واسم اللون المختار تحت العنوان
    var colorName = h('small');
    var swatches = h('div', { class: 'pf-fn-swatches', role: 'radiogroup', 'aria-label': 'اللون' });
    function drawColors() {
      swatches.innerHTML = '';
      opts.colors.forEach(function (c) {
        var on = st.color === c.key;
        if (on) colorName.textContent = c.label;
        var b = h('button', { type: 'button', class: 'pf-fn-sw' + (on ? ' on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false', 'aria-label': c.label, title: c.label,
          style: 'background:' + c.swatch + ';box-shadow:' + (on ? '' : '0 0 10px ' + c.swatch + '55') });
        b.addEventListener('click', function () { st.color = c.key; drawColors(); paint(); });
        swatches.appendChild(b);
      });
    }
    drawColors();

    // الحجم: − شريط + والقيمة
    var val = h('span', { class: 'pf-fn-val' });
    var slider = h('input', { type: 'range', min: String(opts.sizeMin), max: String(opts.sizeMax), step: '5', value: String(st.size), 'aria-label': 'حجم الاسم' });
    function setSize(v) { st.size = Math.max(opts.sizeMin, Math.min(opts.sizeMax, v)); slider.value = String(st.size); val.textContent = st.size + '%'; paint(); }
    slider.addEventListener('input', function () { setSize(parseInt(slider.value, 10)); });
    var minus = h('button', { type: 'button', class: 'pf-fn-step', 'aria-label': 'أصغر', text: '−', onclick: function () { setSize(st.size - 5); } });
    var plus = h('button', { type: 'button', class: 'pf-fn-step', 'aria-label': 'أكبر', text: '+', onclick: function () { setSize(st.size + 5); } });
    val.textContent = st.size + '%';

    function save(clear) {
      var payload = clear ? { text: '', font: st.font, color: st.color, size: st.size } : st;
      return window.AGPAuth.setFrameName(f.frameType, f.frameRef, payload).then(function (r) {
        if (r && r.success) { showToast(clear ? 'رجع اسم تيك توك.' : 'انحفظ اسمك.'); setTimeout(function () { window.location.reload(); }, 600); return r; }
        showToast(FRAME_NAME_ERRORS[r && r.error] || 'تعذّر الحفظ، حاول مرة ثانية.', true);
        return r;
      });
    }
    var saveBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-primary', text: 'حفظ الاسم' });
    saveBtn.addEventListener('click', function () {
      if (!st.text.trim()) { input.focus(); return showToast('اكتب اسمك أول، أو اضغط «رجوع لاسم تيك توك».', true); }
      saveBtn.disabled = true; save(false).then(function (r) { if (!r || !r.success) saveBtn.disabled = false; }, function () { saveBtn.disabled = false; });
    });
    var resetBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost', text: 'رجوع لاسم تيك توك' });
    resetBtn.addEventListener('click', function () { resetBtn.disabled = true; save(true).then(function (r) { if (!r || !r.success) resetBtn.disabled = false; }, function () { resetBtn.disabled = false; }); });

    sheet.body.appendChild(stage);
    sheet.body.appendChild(h('div', { class: 'pf-fn-rows' }, [
      row('الاسم', null, h('div', { class: 'pf-fn-field' }, [input, count])),
      row('الخط', null, fontsBox),
      row('اللون', colorName, swatches),
      row('الحجم', null, h('div', { class: 'pf-fn-size' }, [minus, slider, plus, val]))
    ]));
    sheet.body.appendChild(h('div', { class: 'pf-fn-actions' }, [saveBtn, f.customName ? resetBtn : null]));
    paint();
    // الخطوط تتحمّل من Google — نعيد الرسم بعد ما توصل.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  }

  /* ---------- لون الباكج: لون واحد يطبق على الإطار وبطاقتي الإقصاء والفوز.
   * المعاينة بنفس شكل الألعاب (AGP.playerCard وAGP.elimCard). الحفظ: AGPAuth.setSkinColor. */
  var SKIN_COLOR_INFO = {
    red: { label: 'أحمر (الأصلي)', swatch: '#e0142c' }, blue: { label: 'أزرق', swatch: '#3b7bff' },
    purple: { label: 'بنفسجي', swatch: '#9b4dff' }, pink: { label: 'وردي', swatch: '#ff3ea5' },
    green: { label: 'أخضر', swatch: '#22c55e' }, gold: { label: 'ذهبي', swatch: '#f0b429' }
  };
  var SKIN_COLOR_ERRORS = { not_owned: 'ما تملك هذا الباكج.', invalid_color: 'اللون غير متاح.', invalid_skin: 'هذا الإطار ما له ألوان.' };
  function openSkinColorEditor(p, f) {
    var A = window.AymanGamesPlatform || {};
    var PC = A.playerCard, EC = A.elimCard;
    var st = { color: f.color || f.skinColors[0] };
    var me = { id: 'preview', name: p.tiktok_display_name || p.tiktok_username || p.display_name || p.username || 'اسمك', avatarUrl: p.avatar_image_base64 || p.tiktok_avatar_url || null };
    var sheet = openSheet('لون الباكج', 'اللون يتغير بالإطار وبطاقة الإقصاء وبطاقة الفوز مع بعض.');
    var sheetEl = sheet.body.closest('.agp-ed-sheet');
    if (sheetEl) sheetEl.classList.add('pf-fn-sheet');
    var stage = h('div', { class: 'pf-fn-stage', style: 'flex-direction:column;gap:14px' });
    function paint() {
      stage.innerHTML = '';
      stage.appendChild(h('span', { class: 'pf-fn-stage-tag', text: 'معاينة' }));
      if (PC) {
        var z = Math.max(0.8, Math.min(1.7, ((stage.clientWidth || 300) - 24) / 300));
        stage.appendChild(h('div', { style: 'zoom:' + z.toFixed(2), html: PC.renderHtml({ id: 'preview', name: me.name, avatarUrl: me.avatarUrl,
          frame: { imageFilename: f.imageFilename, customName: f.customName || null, color: st.color, tpl: f.tpl || null } }, { showFrame: true }) }));
      }
      var elimMe = Object.assign({}, me, { elimCard: { cardKey: f.skin, color: st.color } });
      if (EC && EC.canShow(elimMe)) {
        stage.appendChild(h('div', { style: 'width:100%;max-width:420px;line-height:0', html: EC.renderHtml(elimMe, { name: 'لاعب', avatarUrl: null }) }));
      }
    }
    var colorName = h('small');
    var swatches = h('div', { class: 'pf-fn-swatches', role: 'radiogroup', 'aria-label': 'لون الباكج' });
    function drawColors() {
      swatches.innerHTML = '';
      f.skinColors.forEach(function (k) {
        var c = SKIN_COLOR_INFO[k] || { label: k, swatch: '#888' };
        var on = st.color === k;
        if (on) colorName.textContent = c.label;
        var b = h('button', { type: 'button', class: 'pf-fn-sw' + (on ? ' on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false', 'aria-label': c.label, title: c.label,
          style: 'background:' + c.swatch + ';box-shadow:' + (on ? '' : '0 0 10px ' + c.swatch + '55') });
        b.addEventListener('click', function () { st.color = k; drawColors(); paint(); });
        swatches.appendChild(b);
      });
    }
    drawColors();
    var saveBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-primary', text: 'حفظ اللون' });
    saveBtn.addEventListener('click', function () {
      saveBtn.disabled = true;
      window.AGPAuth.setSkinColor(f.skin, st.color).then(function (r) {
        if (r && r.success) { showToast('انحفظ اللون.'); setTimeout(function () { window.location.reload(); }, 600); return; }
        saveBtn.disabled = false;
        showToast(SKIN_COLOR_ERRORS[r && r.error] || 'تعذّر الحفظ، حاول مرة ثانية.', true);
      }, function () { saveBtn.disabled = false; showToast('تعذّر الحفظ، حاول مرة ثانية.', true); });
    });
    sheet.body.appendChild(stage);
    sheet.body.appendChild(h('div', { class: 'pf-fn-rows' }, [
      h('div', { class: 'pf-fn-row' }, [h('div', { class: 'pf-fn-label' }, ['اللون', colorName]), h('div', { class: 'pf-fn-ctl' }, [swatches])])
    ]));
    sheet.body.appendChild(h('div', { class: 'pf-fn-actions' }, [saveBtn]));
    paint();
  }

  /* ---------- الشخصيات: شخصية اللاعب بالألعاب (js/agp-vrm-characters.js).
     صاحب البروفايل: المحرر المشترك (js/agp-look-editor.js — نفس مختبر الشخصيات): معاينة ثري دي ثابتة وتبويبات
     الأساس · الشعر · اللبس (لبس كامل، علوي وسفلي، حذاء، تنسيقات) · الإكسسوارات · الحركة · الوجه، وكل خيار بصورة.
     الشكل ينحفظ بالحساب (AGPAuth.setCharacterLook)، والألعاب تاخذه لحالها (character/characterLook مع تعليقات البث، والمافيا بالحساب).
     الزائر: يشوف الشخصية بس (ثري دي تلف). */
  var lookStudio = null, lookStudioP = null, lookEditor = null;
  function renderCharacter(body, p) {
    var L = window.MafiaLooks;
    if (lookStudio) { lookStudio.dispose(); lookStudio = null; }
    if (lookEditor) { lookEditor.dispose(); lookEditor = null; }
    if (!L) { body.appendChild(panel(null, null, [emptyNote('تعذّر تحميل محرر الشخصية. حدّث الصفحة.')])); return; }
    var saved = p.characterLook || null;

    if (S.owner && window.AGPLookEditor) {
      var host = h('div', { class: 'pf-ch-ed' });
      body.appendChild(panel(null, null, [
        h('p', { class: 'pf-muted', text: 'خصّص شخصيتك واحفظها: تطلع معك بكل الألعاب الثري دي لما يكون حسابك موثّق بتيك توك، وبالمافيا لما تدخل بحسابك.' }),
        host
      ]));
      lookEditor = window.AGPLookEditor.mount(host, {
        saved: saved, toast: showToast,
        text: { save: 'حفظ الشخصية', saved: 'محفوظة ✓ — تطلع معك بالألعاب', none: 'ما حفظت شخصية بعد — الألعاب تعطيك شكل عشوائي' },
        tab: { get: function () { return segMemory.character; }, set: function (t) { segMemory.character = t; } },
        // المعاينة تثبت تحت الهيدر (وبالجوال تحت شريط الأقسام الثابت كمان)
        stickyTop: function () {
          var top = document.querySelector('.pf-top'), sd = document.querySelector('.pf-side'), th = top ? top.offsetHeight : 0;
          return window.matchMedia('(max-width:760px)').matches ? th + (sd ? sd.offsetHeight + 12 : 6) : th + 14;
        },
        save: function (look) {
          return window.AGPAuth.setCharacterLook(look).then(function (r) {
            if (!(r && r.success)) return { ok: false };
            p.characterLook = r.look || look; p.character = r.character;
            showToast('انحفظت شخصيتك ✓ — تطلع معك بالألعاب');
            return { ok: true, look: p.characterLook };
          });
        }
      });
      return;
    }

    // الزائر: معاينة ثري دي تلف (وقبل ما تتحمّل، أو لو ما اشتغل WebGL، رسمة الشخصية)
    if (!saved) { body.appendChild(panel(null, null, [emptyNote(S.owner ? 'تعذّر تحميل محرر الشخصية. حدّث الصفحة.' : 'ما خصّص شخصيته بعد.')])); return; }
    var look = L.fitGender(JSON.parse(JSON.stringify(saved)));
    var stage = h('div', { class: 'pf-ch-stage', 'aria-label': 'شخصيته — اسحب عشان تلفها' });
    stage.appendChild(h('div', { class: 'pf-ch-flat', html: L.avatarSVG(look, 190) }));
    stage.appendChild(h('span', { class: 'pf-ch-hint', text: 'اسحب للّف' }));
    body.appendChild(panel(null, null, [h('div', { class: 'pf-ch pf-ch-view' }, [stage])]));
    if (!lookStudioP) lookStudioP = import(new URL('js/agp-look-studio.js', document.baseURI).href);
    lookStudioP.then(function (m) {
      if (!stage.isConnected) return;
      try { lookStudio = m.mount(stage, look); stage.classList.add('is-3d'); } catch (e) { }
    }).catch(function () { lookStudioP = null; });
  }

  /* ---------- المقتنيات: كل نوع بقسم، والمتحرك يتحرك، واللي له صوت يشتغل صوته */
  function cardsGrid(kind, list, toggleFn, emptyText, artHeight) {
    var grid = h('div', { class: 'pf-items pf-items-cards' });
    if (!list.length) grid.appendChild(emptyNote(emptyText));
    list.forEach(function (c) {
      var extra = [];
      // بطاقة الإقصاء: «معاينة» دايماً، و«تشغيل الصوت» لو لها صوت خاص.
      // بطاقة الفوز: تطلع بحركة بالألعاب، فلها «معاينة الحركة».
      if (kind === 'elim') {
        extra.push(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { openCardPreview('elim', c); } }, [icon('play'), 'معاينة']));
        if (cardHasSound('elim', c)) extra.push(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { cardApi('elim').playSound(previewPlayer('elim', c), 1); } }, [icon('sound'), 'تشغيل الصوت']));
      } else if (kind === 'win' && cardApi('win') && cardApi('win').canShow(previewPlayer('win', c))) {
        extra.push(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { openCardPreview('win', c); } }, [icon('play'), 'معاينة الحركة']));
      }
      var ctl = h('div', { class: 'pf-item-ctl' + (extra.length > 1 ? ' three' : '') }, [
        S.owner ? actionBtn(c.enabled ? 'إيقاف' : 'تفعيل', function () { return toggleFn(c.cardKey, !c.enabled); }) : null
      ].concat(extra));
      grid.appendChild(itemCard({
        img: c.previewImage || c.imageFilename, name: cleanCardName(c.displayNameAr || c.cardKey), artHeight: artHeight,
        status: c.enabled ? pill('مفعّلة', 'ok') : pill('موقوفة'),
        control: ctl
      }));
    });
    return grid;
  }

  // هل ملف الصورة متحرك؟ نقرأ أول بايتات الملف: GIF بأكثر من إطار، WebP فيه ANIM، أو PNG فيه acTL (APNG).
  var animCache = {};
  function isAnimatedImage(url) {
    if (!url) return Promise.resolve(false);
    if (animCache[url]) return animCache[url];
    animCache[url] = fetch(url).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (buf) {
      if (!buf) return false;
      var b = new Uint8Array(buf), n = Math.min(b.length, 600000), i;
      var sig = String.fromCharCode(b[0], b[1], b[2]);
      if (sig === 'GIF') {
        var frames = 0;
        for (i = 0; i < n - 2; i++) if (b[i] === 0x21 && b[i + 1] === 0xF9 && b[i + 2] === 0x04 && ++frames > 1) return true;
        return false;
      }
      var tag = function (s) { for (i = 0; i < n - 3; i++) if (b[i] === s.charCodeAt(0) && b[i + 1] === s.charCodeAt(1) && b[i + 2] === s.charCodeAt(2) && b[i + 3] === s.charCodeAt(3)) return true; return false; };
      if (String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP') return tag('ANIM');
      if (b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return tag('acTL');
      return false;
    }).catch(function () { return false; });
    return animCache[url];
  }
  function openFramePreview(f) {
    var sheet = openSheet(f.displayNameAr || f.frameRef, 'كذا يتحرك إطارك.');
    var stage = h('div', { class: 'pf-preview pf-preview-frame' });
    function paint() { stage.innerHTML = ''; stage.appendChild(h('img', { src: f.imageFilename + (f.imageFilename.indexOf('?') > -1 ? '&' : '?') + 'r=' + Date.now(), alt: '', class: 'pf-preview-img' })); stage.classList.remove('pf-pop'); void stage.offsetWidth; stage.classList.add('pf-pop'); }
    paint();
    sheet.body.appendChild(stage);
    sheet.body.appendChild(h('div', { class: 'pf-actions pf-actions-center' }, [h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: paint }, [icon('play'), 'إعادة الحركة'])]));
  }

  // «بطاقة الإقصاء — عزوز (منح محدود)» ← «عزوز»
  function cleanCardName(n) { return String(n || '').replace(/^بطاقة (الإقصاء|الفوز)\s*[—-]\s*/, '').replace(/\s*\(منح محدود\)\s*$/, ''); }
  function previewPlayer(kind, c) {
    var p = S.p || {};
    var pl = { name: p.display_name || p.username || 'أنت', avatarUrl: p.avatar_image_base64 || p.tiktok_avatar_url || null };
    pl[kind === 'elim' ? 'elimCard' : 'winCard'] = { cardKey: c.cardKey, color: c.color || null, tpl: c.tpl || null };
    return pl;
  }
  function cardApi(kind) { var A = window.AymanGamesPlatform || {}; return kind === 'elim' ? A.elimCard : A.winCard; }
  function cardHasSound(kind, c) { var api = cardApi(kind); return !!(api && api.hasSound && api.hasSound(previewPlayer(kind, c))); }

  // معاينة البطاقة بشكلها الحقيقي بالألعاب (نفس js/agp-elim-card.js وjs/agp-win-card.js)
  function openCardPreview(kind, c) {
    var api = cardApi(kind);
    var sheet = openSheet(cleanCardName(c.displayNameAr || c.cardKey), kind === 'elim' ? 'كذا تطلع بطاقتك لما تقصي لاعب بالألعاب.' : 'كذا تطلع بطاقتك لما تفوز بجولة.');
    var stage = h('div', { class: 'pf-preview' });
    var me = previewPlayer(kind, c);
    function paint() {
      if (api && api.canShow && api.canShow(me)) {
        stage.innerHTML = kind === 'elim'
          ? api.renderHtml(me, { name: 'لاعب', avatarUrl: null })
          : api.renderHtml(me, ['المركز الأول', '+10 نقاط'], { pop: true });
      } else {
        stage.innerHTML = '';
        if (c.imageFilename) stage.appendChild(h('img', { src: c.imageFilename, alt: '', class: 'pf-preview-img' }));
      }
      stage.classList.remove('pf-pop'); void stage.offsetWidth; stage.classList.add('pf-pop');
    }
    paint();
    sheet.body.appendChild(stage);
    var actions = h('div', { class: 'pf-actions pf-actions-center' });
    actions.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: paint }, [icon('play'), 'إعادة الحركة']));
    if (api && api.hasSound && api.hasSound(me)) {
      actions.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', onclick: function () { paint(); api.playSound(me, 1); } }, [icon('sound'), 'تشغيل الصوت']));
    }
    sheet.body.appendChild(actions);
  }

  function renderWinCards(body, p) {
    var win = p.winCards || [];
    body.appendChild(panel(null, null, [cardsGrid('win', win, function (k, on) { return window.AGPAuth.toggleWinCard(k, on); }, 'ما عندك بطاقات فوز بعد.', 150)]));
  }
  function renderElimCards(body, p) {
    var elim = p.elimCards || [];
    body.appendChild(panel(null, null, [cardsGrid('elim', elim, function (k, on) { return window.AGPAuth.toggleElimCard(k, on); }, 'ما عندك بطاقات إقصاء بعد.', 104)]));
  }
  // الدخوليات: 5 نماذج (نيترو/ملكي/الأميرة/العاصفة/النوتات) تُمنح من الأدمن. صاحب الحساب
  // يختار وحدة من اللي يملكها، ويعدّل نصها ولونها، ويوقفها أو يشغّلها، ويعاينها
  // بشكلها الحقيقي (js/agp-entrance.js — نفس اللي يطلع باللوبي).
  var ENT_INFO = {
    nitro: { name: 'نيترو', sound: true, desc: 'لهب نيترو وانطلاق — بصوت', art: 'radial-gradient(circle at 30% 40%,#bfe3ff,#2f7dff 35%,#06112b 75%)' },
    royal: { name: 'ملكي', desc: 'ضوء ذهبي ولمعات — بدون صوت', art: 'radial-gradient(circle at 50% 20%,#fff2c4,#e0a93a 35%,#1a1004 80%)' },
    princess: { name: 'الأميرة', desc: 'أضواء وردية وفراشات — بدون صوت', art: 'radial-gradient(circle at 40% 40%,#ffe0f0,#ff6fb4 35%,#2a0618 80%)' },
    storm: { name: 'العاصفة', sound: true, desc: 'غيوم وصواعق حقيقية — بصوت', art: 'radial-gradient(circle at 60% 10%,#f2f5ff,#8a93a8 30%,#0b0d14 75%)' },
    notes: { name: 'النوتات', desc: 'موجة نوتات موسيقية والإطار يدخل معها — بدون صوت', art: 'radial-gradient(circle at 35% 45%,#fff6dc,#f0bf5a 30%,#3a1a5e 62%,#0d0618 85%)' }
  };
  var ENT_COLORS = {
    blue: ['أزرق', '#3d8bff'], red: ['أحمر', '#ff4d4d'], green: ['أخضر', '#2fd47a'], purple: ['بنفسجي', '#9b6bff'], gold: ['ذهبي', '#e8b13c'],
    silver: ['فضي', '#c9d1dc'], rose: ['ذهبي وردي', '#e59a82'], pink: ['وردي', '#ff6fb4'], sky: ['سماوي', '#5ec2ff'], white: ['أبيض', '#f2f4f8']
  };
  function entPreview(p, key, text, color, volume) {
    if (!window.AymanGamesPlatform || !window.AymanGamesPlatform.entrance) return showToast('المعاينة ما تحمّلت، حدّث الصفحة.', true);
    var fr = (p.frames || []).filter(function (f) { return f.equipped; })[0];
    window.AymanGamesPlatform.entrance.preview({
      id: 'preview', name: p.display_name || p.username || 'أنت', avatarUrl: p.avatar_image_base64 || p.tiktok_avatar_url || null,
      frame: fr ? { imageFilename: fr.imageFilename, tpl: fr.tpl || null } : null, entrance: { templateKey: key, entranceText: text, color: color, volume: volume === undefined ? 100 : volume }
    });
  }
  function renderEntrance(body, p) {
    var e = p.entrance, owned = p.entrances || [];
    // enabled يوصل من قاعدة البيانات رقم (1/0) مو true/false — فـ0 لازم ينحسب «موقوفة»،
    // وإلا بعد الإيقاف تطلع «مفعّلة» وزر «إيقاف» يعيد الإيقاف بدل التشغيل.
    var entOff = !!e && (e.enabled === false || Number(e.enabled) === 0);
    if (!S.owner) {
      body.appendChild(panel(null, null, [e ? h('div', { class: 'pf-kvs' }, [
        kvRow('الدخولية', (ENT_INFO[e.template_key] || {}).name || e.template_key || '—'),
        e.entrance_text ? kvRow('النص', e.entrance_text) : null,
        kvRow('الحالة', entOff ? pill('موقوفة', 'warn') : pill('مفعّلة', 'ok'))
      ]) : emptyNote('ما عنده دخولية.')]));
      return;
    }
    // اللي يملكها
    var grid = h('div', { class: 'pf-items pf-items-frames' });
    if (!owned.length) grid.appendChild(emptyNote('ما عندك دخوليات بعد. تنمنح من إدارة المنصة.'));
    owned.forEach(function (o) {
      var info = ENT_INFO[o.key] || { name: o.displayNameAr, desc: '', art: '#222' };
      var active = e && e.template_key === o.key;
      var card = h('div', { class: 'pf-item' }, [
        h('div', { class: 'pf-item-art', style: '--art-h:76px;background:' + info.art + ';border-radius:12px' }),
        h('div', { class: 'pf-item-row' }, [h('div', { class: 'pf-item-name', text: info.name }), active ? pill(entOff ? 'موقوفة' : 'مفعّلة', entOff ? 'warn' : 'ok') : null]),
        h('div', { class: 'pf-muted', style: 'font-size:calc(12px * var(--pf-fs, 1));margin:2px 0 6px', text: info.desc }),
        h('div', { class: 'pf-item-ctl' }, [
          // المختارة: زر إيقاف/تشغيل مباشر · غيرها: «اختيار» تصير هي المختارة
          active ? actionBtn(entOff ? 'تشغيل' : 'إيقاف', function () { return window.AGPAuth.toggleEntrance(entOff); }, entOff ? 'pf-btn-primary' : 'pf-btn-ghost')
            : actionBtn('تفعيل', function () { return window.AGPAuth.equipEntrance(o.key); }),
          h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { entPreview(p, o.key, active ? e.entrance_text : o.defaultText, active ? e.color : o.colors[0], active ? e.volume : 100); } }, [icon('play'), 'معاينة'])
        ])
      ]);
      grid.appendChild(card);
    });
    var kids = [grid];
    // إعدادات المفعّلة: النص + اللون + تشغيل/إيقاف
    if (e && ENT_INFO[e.template_key]) {
      var cat = owned.filter(function (o) { return o.key === e.template_key; })[0] || { colors: [], defaultText: '' };
      var input = h('input', { type: 'text', class: 'pf-input', maxlength: '40', value: e.entrance_text || '', placeholder: cat.defaultText, 'aria-label': 'نص الدخولية' });
      var saveText = actionBtn('حفظ النص', function () { return window.AGPAuth.updateEntranceSettings({ text: input.value }); }, 'pf-btn-primary');
      var chips = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, cat.colors.map(function (c) {
        var meta = ENT_COLORS[c] || [c, '#888'], on = (e.color || cat.colors[0]) === c;
        var b = h('button', { type: 'button', class: 'pf-chip', title: meta[0], style: 'cursor:pointer;gap:7px;' + (on ? 'outline:2px solid ' + meta[1] + ';outline-offset:1px' : '') }, [
          h('span', { style: 'width:14px;height:14px;border-radius:50%;display:inline-block;background:' + meta[1] + ';box-shadow:0 0 8px ' + meta[1] }), meta[0]]);
        if (!on) b.addEventListener('click', function () {
          b.disabled = true;
          window.AGPAuth.updateEntranceSettings({ color: c }).then(function (r) { if (r && r.success) window.location.reload(); else { b.disabled = false; showToast('تعذّر تغيير اللون.', true); } });
        });
        return b;
      }));
      // لون حر: أي لون يختاره اللاعب (#rrggbb) — المؤثرات والتوهّج تتلوّن عليه (resolveColor بـagp-entrance.js).
      var isHex = /^#[0-9a-f]{6}$/i.test(e.color || '');
      var picker = h('input', { type: 'color', value: isHex ? e.color : ((ENT_COLORS[e.color || cat.colors[0]] || [])[1] || '#ff6fb4'), 'aria-label': 'لون حر للدخولية',
        style: 'width:26px;height:22px;padding:0;border:0;background:none;cursor:pointer' });
      var custom = h('label', { class: 'pf-chip', title: 'اختر أي لون', style: 'cursor:pointer;gap:7px;' + (isHex ? 'outline:2px solid ' + e.color + ';outline-offset:1px' : '') }, [picker, 'لون حر']);
      picker.addEventListener('change', function () {
        var c = String(picker.value || '').toLowerCase();
        if (!/^#[0-9a-f]{6}$/.test(c)) return;
        picker.disabled = true;
        window.AGPAuth.updateEntranceSettings({ color: c }).then(function (r) { if (r && r.success) window.location.reload(); else { picker.disabled = false; showToast('تعذّر تغيير اللون.', true); } });
      });
      chips.appendChild(custom);
      var enabled = !entOff;
      // الصوت (للدخوليات اللي لها صوت بس): شريط 0–100، ينحفظ لما تفلت الشريط، و0 = بدون صوت.
      var vol = e.volume === undefined || e.volume === null ? 100 : e.volume;
      var volVal = h('span', { style: 'min-width:46px;text-align:center;font-weight:800;direction:ltr', text: vol === 0 ? 'صامت' : vol + '%' });
      var volSlider = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(vol), 'aria-label': 'صوت الدخولية', style: 'width:180px;accent-color:var(--accent);direction:ltr' });
      volSlider.addEventListener('input', function () { var v = parseInt(volSlider.value, 10); volVal.textContent = v === 0 ? 'صامت' : v + '%'; });
      volSlider.addEventListener('change', function () {
        var v = parseInt(volSlider.value, 10);
        window.AGPAuth.updateEntranceSettings({ volume: v }).then(function (r) {
          if (r && r.success) { e.volume = v; showToast(v === 0 ? 'الدخولية صارت بدون صوت.' : 'انحفظ مستوى الصوت.'); }
          else showToast('تعذّر حفظ الصوت.', true);
        });
      });
      kids.push(h('div', { class: 'pf-kvs', style: 'margin-top:14px' }, [
        kvRow('النص اللي يطلع تحت اسمك', h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, [input, saveText])),
        kvRow('اللون', chips),
        ENT_INFO[e.template_key].sound ? kvRow('الصوت', h('div', { style: 'display:flex;gap:10px;align-items:center' }, [volSlider, volVal])) : null,
        kvRow('الحالة', h('div', { style: 'display:flex;gap:8px;align-items:center' }, [
          pill(enabled ? 'مفعّلة' : 'موقوفة', enabled ? 'ok' : 'warn'),
          actionBtn(enabled ? 'إيقاف' : 'تشغيل', function () { return window.AGPAuth.toggleEntrance(!enabled); }),
          h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', onclick: function () { entPreview(p, e.template_key, input.value || cat.defaultText, e.color || cat.colors[0], e.volume === undefined ? 100 : e.volume); } }, [icon('play'), 'معاينة'])
        ]))
      ]));
      kids.push(h('p', { class: 'pf-field-help', text: 'دخوليتك تطلع بالشاشة أول ما تدخل لوبي أي لعبة (لازم حسابك موثّق بتيك توك). تطلع مع إطارك المفعّل لو عندك واحد.' }));
    }
    body.appendChild(panel('دخولياتي', plural(owned.length, 'دخولية', 'دخولية'), kids));
  }

  /* ---------- محفظة عملات أيمن (تصميم جاهز — النظام نفسه ينبني لاحقاً) */
  // عملة أيمن: عملة معدنية ذهبية حقيقية — سماكة وحافة محزّزة، حبيبات على
  // المحيط، كتابة بارزة، وشعار ألعاب أيمن نفسه منقوش بالنص (قناع من صورة
  // الشعار، معبّأ ذهب بظل وإضاءة عشان يبان بارز).
  var COIN_LOGO = 'android-chrome-512x512.png';
  var coinSeq = 0;
  // نسخة خفيفة للأيقونات الصغيرة (جنب الأرقام والشارة بالهيدر): نفس الألوان
  // والشعار بعناصر قليلة، بدل العملة المفصّلة (~200 عنصر وأقنعة) بكل سطر.
  var miniSeq = 0;
  function coinMini() {
    var id = 'pfm' + (++miniSeq);
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'pf-coin');
    s.innerHTML =
      '<defs><radialGradient id="' + id + '" cx=".36" cy=".3" r=".9"><stop offset="0" stop-color="#ffefb8"/><stop offset=".45" stop-color="#e6bd5c"/><stop offset="1" stop-color="#8e6419"/></radialGradient></defs>' +
      '<circle cx="12" cy="12" r="11" fill="#8a5f17"/>' +
      '<circle cx="12" cy="12" r="10" fill="url(#' + id + ')"/>' +
      '<circle cx="12" cy="12" r="7.4" fill="none" stroke="#7a5212" stroke-opacity=".55" stroke-width=".8"/>' +
      '<image href="' + COIN_LOGO + '" x="6.5" y="6.5" width="11" height="11"/>';
    return s;
  }
  function coinSvg(cls) {
    var id = 'pfc' + (++coinSeq);
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 140 146'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'pf-coin' + (cls ? ' ' + cls : ''));
    var reeds = '', beads = '', lathe = '', i;
    for (i = 0; i < 120; i++) reeds += '<rect x="69.4" y="2" width="1.2" height="5.5" transform="rotate(' + (i * 3) + ' 70 70)"/>';
    for (i = 0; i < 60; i++) beads += '<circle cx="70" cy="16.2" r="1.15" transform="rotate(' + (i * 6) + ' 70 70)"/>';
    for (i = 0; i < 10; i++) lathe += '<circle cx="70" cy="70" r="' + (8 + i * 4.2) + '"/>';
    var lg = function (sfx, stops, x2, y2) { return '<linearGradient id="' + id + sfx + '" x1="0" y1="0" x2="' + (x2 || 1) + '" y2="' + (y2 || 1) + '">' + stops + '</linearGradient>'; };
    var logo = function (dx, dy, fill, op) {
      return '<g transform="translate(' + dx + ' ' + dy + ')"><rect x="38" y="36" width="64" height="64" fill="' + fill + '" opacity="' + op + '" mask="url(#' + id + 'm)"/></g>';
    };
    s.innerHTML =
      '<defs>' +
        lg('e', '<stop offset="0" stop-color="#7a5212"/><stop offset=".5" stop-color="#b8862e"/><stop offset="1" stop-color="#5c3b0a"/>') +
        lg('r', '<stop offset="0" stop-color="#fff2c4"/><stop offset=".25" stop-color="#e6c066"/><stop offset=".55" stop-color="#a8761f"/><stop offset=".8" stop-color="#eccb72"/><stop offset="1" stop-color="#8a5f17"/>') +
        '<radialGradient id="' + id + 'f" cx=".36" cy=".3" r=".9"><stop offset="0" stop-color="#ffefb8"/><stop offset=".35" stop-color="#e6bd5c"/><stop offset=".75" stop-color="#bb8b2d"/><stop offset="1" stop-color="#8e6419"/></radialGradient>' +
        lg('a', '<stop offset="0" stop-color="#fff7da"/><stop offset=".45" stop-color="#eccb76"/><stop offset="1" stop-color="#a97b26"/>', 0, 1) +
        '<linearGradient id="' + id + 's" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".33" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/><stop offset=".86" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
        '<radialGradient id="' + id + 'd" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#b9862c"/><stop offset=".7" stop-color="#8c6118"/><stop offset="1" stop-color="#5e3f0c"/></radialGradient>' +
        '<mask id="' + id + 'm" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="140"><image href="' + COIN_LOGO + '" x="38" y="36" width="64" height="64"/></mask>' +
        '<path id="' + id + 'top" d="M23 70a47 47 0 0 1 94 0"/>' +
        '<path id="' + id + 'bot" d="M19.5 70a50.5 50.5 0 0 0 101 0"/>' +
        '<clipPath id="' + id + 'c"><circle cx="70" cy="70" r="66"/></clipPath>' +
      '</defs>' +
      // سماكة العملة وظلها
      '<ellipse cx="70" cy="139.5" rx="52" ry="5" fill="#000" opacity=".35"/>' +
      '<circle cx="70" cy="75" r="66" fill="url(#' + id + 'e)"/>' +
      '<g fill="#3e2806" opacity=".45" transform="translate(0 5)">' + reeds + '</g>' +
      // الوجه: حافة مرفوعة، حبيبات، وأرضية معدنية بخطوط خراطة
      '<circle cx="70" cy="70" r="66" fill="url(#' + id + 'r)"/>' +
      '<g fill="#6b4810" opacity=".35">' + reeds + '</g>' +
      '<circle cx="70" cy="70" r="57" fill="#6e4a11" opacity=".55"/>' +
      '<circle cx="70" cy="70" r="56" fill="url(#' + id + 'f)"/>' +
      '<g fill="none" stroke="#fff3cf" stroke-opacity=".07">' + lathe + '</g>' +
      '<circle cx="70" cy="70" r="56" fill="none" stroke="#fff6dc" stroke-opacity=".55" stroke-width="1"/>' +
      '<g fill="#fff3cf" opacity=".85">' + beads + '</g>' +
      '<circle cx="70" cy="70" r="51" fill="none" stroke="#7a5212" stroke-opacity=".5" stroke-width=".8"/>' +
      // الكتابة البارزة
      '<g font-family="Cairo,system-ui,sans-serif" font-weight="800" text-anchor="middle">' +
        '<text font-size="10" fill="#5e3f0c" transform="translate(.6 .8)"><textPath href="#' + id + 'top" startOffset="50%">عملة ألعاب أيمن</textPath></text>' +
        '<text font-size="10" fill="#fff1c7"><textPath href="#' + id + 'top" startOffset="50%">عملة ألعاب أيمن</textPath></text>' +
        '<text font-size="8.5" letter-spacing="3" fill="#5e3f0c" transform="translate(.6 .8)"><textPath href="#' + id + 'bot" startOffset="50%">• AGP COIN •</textPath></text>' +
        '<text font-size="8.5" letter-spacing="3" fill="#fff1c7"><textPath href="#' + id + 'bot" startOffset="50%">• AGP COIN •</textPath></text>' +
      '</g>' +
      // ميدالية غائرة بالنص، وعليها شعار ألعاب أيمن بارز: ظل غامق، إضاءة، ثم ذهب لامع
      '<circle cx="70" cy="68" r="35" fill="url(#' + id + 'd)"/>' +
      '<circle cx="70" cy="68" r="35" fill="none" stroke="#3e2806" stroke-opacity=".55" stroke-width="2.2"/>' +
      '<path d="M43 88a35 35 0 0 0 54 0" fill="none" stroke="#fff3cf" stroke-opacity=".45" stroke-width="1.2"/>' +
      logo(2, 2.6, '#2e1c03', '.85') +
      logo(-1, -1, '#fffbe9', '.95') +
      logo(0, 0, 'url(#' + id + 'a)', '1') +
      // لمعان معدني
      '<g clip-path="url(#' + id + 'c)"><rect x="0" y="0" width="140" height="140" fill="url(#' + id + 's)"/></g>' +
      '<circle cx="70" cy="70" r="66" fill="none" stroke="#fff6dc" stroke-opacity=".6" stroke-width=".8"/>';
    return s;
  }
  /* رصيد العملات من الخادم (backend/coins/coins-service.js) — يتحمّل مرة
     لصاحب الحساب ويتحدث بعد أي استرداد أو منح. */
  var COIN_ERRORS = {
    insufficient_balance: 'رصيدك ما يكفي.',
    already_owned: 'تملك هذا العنصر من قبل.',
    sold_out: 'خلصت الكمية.',
    not_available: 'العنصر ما عاد متوفر.',
    insufficient_pool: 'رصيد التوزيع ما يكفي.',
    user_not_found: 'ما لقينا لاعب بهذا الـID أو اليوزر.',
    self_grant: 'ما تقدر تمنح نفسك.',
    invalid_amount: 'اكتب عدد صحيح.',
    streamers_only: 'رصيد التوزيع للستريمرز بس.',
    daily_limit: 'وصلت حد الإهداء اليومي.',
    account_too_new: 'حسابك جديد — الإهداء يتفعّل بعد 7 أيام من التسجيل.',
    not_verified: 'وثّق حسابك بتيك توك عشان تقدر تهدي.'
  };
  function coinError(r) { return (r && COIN_ERRORS[r.error]) || 'تعذّر التنفيذ، حاول مرة ثانية.'; }
  function loadWallet(after) {
    if (!S.owner || !window.AGPAuth || typeof window.AGPAuth.getCoinWallet !== 'function') return Promise.resolve(null);
    return window.AGPAuth.getCoinWallet().then(function (r) {
      if (!r || !r.success) return null;
      S.wallet = r.wallet; S.coinShop = r.shop || []; S.coinGift = r.gift || null;
      S.p.coins = r.wallet.balance;
      var chip = document.querySelector('.pf-coin-chip .num');
      if (chip) chip.textContent = num(r.wallet.balance);
      if (after) after();
      return r;
    }).catch(function () { return null; });
  }
  // بعد الاسترداد: نجيب البروفايل من جديد عشان العنصر يطلع بمقتنياتك على طول
  function refreshProfileData() {
    if (!window.AGPAuth || !S.p || !S.p.custom_id) return Promise.resolve();
    return window.AGPAuth.getPublicProfile(S.p.custom_id).then(function (r) {
      if (r && r.success && r.profile) { r.profile.coins = S.p.coins; S.p = r.profile; window.__profileData = r.profile; }
    }).catch(function () {});
  }
  function coinAmount(n, cls) { return h('span', { class: 'pf-coin-amt' + (cls ? ' ' + cls : '') }, [h('span', { class: 'pf-coin-amt-ic' }, coinMini()), h('span', { class: 'num', text: num(n) })]); }
  function resetTimeText(ms) {
    var left = Math.max(0, (ms || 0) - Date.now());
    var hrs = Math.floor(left / 3600000), mins = Math.floor((left % 3600000) / 60000);
    return hrs > 0 ? 'يتجدد بعد ' + hrs + ' ساعة و' + mins + ' دقيقة (12:00 ص)' : 'يتجدد بعد ' + mins + ' دقيقة (12:00 ص)';
  }
  function bar(value, max) {
    var pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
    return h('div', { class: 'pf-coin-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(value) }, [h('span', { style: 'width:' + pct + '%' })]);
  }

  /* ---------- قسم «عملات أيمن»: بطاقة الرصيد فوق، وتحتها تبويبات:
     اليوم · المتجر · إهداء · السجل · كيف تكسب. كل شي يخص العملات هنا. */
  var KIND_LABEL = { frame: 'إطار', elim: 'بطاقة إقصاء', win: 'بطاقة فوز', entrance: 'دخولية' };
  // حركات فيها اسم شخص: «هدية من فلان»، «أهديت فلان»
  var NAMED_REASONS = { gift_sent: 1, gift_received: 1, streamer_gift: 1, pool_grant: 1 };
  function openWalletTab(tab) { segMemory.wallet = tab; go('wallet', { noHash: true }); }

  function renderWallet(body) {
    var w = S.wallet;
    if (!w) {
      body.appendChild(h('div', { class: 'pf-panel pf-wallet' }, [
        h('div', { class: 'pf-wallet-coin' }, coinSvg('spin')),
        h('div', { class: 'pf-wallet-txt' }, [h('div', { class: 'pf-lead-l', text: 'رصيدك من عملات أيمن' }), h('div', { class: 'pf-wallet-v' }, [h('span', { class: 'num', text: '…' })])])
      ]));
      loadWallet(function () { if (S.section === 'wallet') go('wallet', { noHash: true }); });
      return;
    }
    var t = w.today;
    var streamer = Boolean(S.coinGift && S.coinGift.isStreamer);

    // بطاقة الرصيد: الرقم الأهم أول شي، وتحته كسب اليوم، وأزرار سريعة
    var balances = [h('div', { class: 'pf-wallet-bal' }, [
      h('div', { class: 'pf-lead-l', text: 'رصيدك' }),
      h('div', { class: 'pf-wallet-v' }, [h('span', { class: 'num', text: num(w.balance) }), h('span', { class: 'pf-unit', text: ' عملة' })])
    ])];
    if (streamer) balances.push(h('div', { class: 'pf-wallet-bal pf-wallet-pool' }, [
      h('div', { class: 'pf-lead-l', text: 'رصيد التوزيع' }),
      h('div', { class: 'pf-wallet-v' }, [h('span', { class: 'num', text: num(w.poolBalance) }), h('span', { class: 'pf-unit', text: ' عملة' })])
    ]));
    body.appendChild(h('div', { class: 'pf-panel pf-wallet' }, [
      h('div', { class: 'pf-wallet-coin' }, coinSvg('spin')),
      h('div', { class: 'pf-wallet-txt pf-wallet-grow' }, [
        h('div', { class: 'pf-wallet-bals' }, balances),
        h('div', { class: 'pf-wallet-today' }, [
          h('div', { class: 'pf-wallet-today-row' }, [h('span', { text: 'كسبت اليوم' }), h('span', { class: 'num', text: num(t.earned) + ' من ' + num(t.cap) })]),
          bar(t.earned, t.cap),
          h('div', { class: 'pf-field-help', text: t.earned >= t.cap ? 'وصلت الحد اليومي. ' + resetTimeText(t.resetsAt) : resetTimeText(t.resetsAt) })
        ]),
        h('div', { class: 'pf-wallet-actions' }, [
          h('button', { type: 'button', class: 'pf-btn pf-btn-sm pf-btn-primary', onclick: function () { openWalletTab('shop'); } }, [icon('gift'), 'استرد من المتجر']),
          h('button', { type: 'button', class: 'pf-btn pf-btn-sm pf-btn-ghost', onclick: function () { openWalletTab('send'); } }, [icon('users'), 'أهدِ عملات'])
        ])
      ])
    ]));

    var shop = S.coinShop || [];
    var affordable = shop.filter(function (it) { return !it.owned && it.remaining !== 0 && it.price <= w.balance; }).length;
    body.appendChild(segTabs([
      { id: 'today', label: 'اليوم', render: renderCoinToday },
      { id: 'shop', label: 'المتجر', count: affordable || null, render: renderCoinShop },
      { id: 'send', label: 'إهداء', render: renderCoinSend },
      { id: 'history', label: 'السجل', render: renderCoinHistory },
      { id: 'earn', label: 'كيف تكسب', render: renderCoinEarn }
    ], 'wallet'));
  }

  /* اليوم: المهام والسلسلة (وكسب البث للستريمر) */
  function renderCoinToday() {
    var w = S.wallet, t = w.today, rules = w.rules;
    var wrap = h('div', { class: 'pf-content-body' });
    var rows = t.missions.map(function (m) {
      return h('div', { class: 'pf-coin-row' + (m.done ? ' done' : '') }, [
        h('span', { class: 'pf-coin-row-l' }, [h('span', { class: 'pf-coin-row-t', text: m.label }), h('span', { class: 'pf-coin-row-s num', text: m.progress + ' من ' + m.target })]),
        m.done ? pill('تم +' + m.reward, 'ok') : coinAmount(m.reward, 'muted')
      ]);
    });
    rows.push(h('div', { class: 'pf-coin-row' + (t.allMissionsDone ? ' done' : '') }, [
      h('span', { class: 'pf-coin-row-l' }, [h('span', { class: 'pf-coin-row-t', text: 'خلّص المهام الثلاث' }), h('span', { class: 'pf-coin-row-s', text: 'مكافأة إضافية' })]),
      t.allMissionsDone ? pill('تم +' + t.allMissionsReward, 'ok') : coinAmount(t.allMissionsReward, 'muted')
    ]));
    wrap.appendChild(panel('مهام اليوم', 'تتجدد 12:00 ص', rows));
    var left = rules.player.streakEvery - (t.streakDays % rules.player.streakEvery);
    wrap.appendChild(panel('سلسلة الأيام', null, [h('div', { class: 'pf-coin-row' }, [
      h('span', { class: 'pf-coin-row-l' }, [
        h('span', { class: 'pf-coin-row-t', text: t.streakDays ? plural(t.streakDays, 'يوم', 'أيام') + ' ورا بعض' : 'ما بدأت سلسلة للحين' }),
        h('span', { class: 'pf-coin-row-s', text: 'العب كل يوم — باقي ' + plural(left, 'يوم', 'أيام') + ' على المكافأة' })
      ]),
      coinAmount(rules.player.streakBonus, 'muted')
    ])]));
    if (S.coinGift && S.coinGift.isStreamer) {
      wrap.appendChild(panel('كسبك من البث اليوم', null, [
        h('div', { class: 'pf-wallet-today-row' }, [h('span', { text: 'حد الستريمر اليومي' }), h('span', { class: 'num', text: num(t.streamerEarned) + ' من ' + num(t.streamerCap) })]),
        bar(t.streamerEarned, t.streamerCap),
        h('p', { class: 'pf-field-help', text: 'ربع اللي تكسبه من البث يروح لرصيد التوزيع، تهديه للاعبينك من تبويب «إهداء».' })
      ]));
    }
    return wrap;
  }

  /* المتجر: اللي اختاره الأدمن، مع زر استرداد واضح لكل عنصر */
  function renderCoinShop() {
    var w = S.wallet, shop = S.coinShop || [];
    var wrap = h('div', { class: 'pf-content-body' });
    if (!shop.length) { wrap.appendChild(panel(null, null, [emptyNote('ما فيه عناصر للاسترداد الحين. ترقّب الإضافات الجاية.')])); return wrap; }
    var grid = h('div', { class: 'pf-items pf-coin-shop' });
    shop.forEach(function (it) {
      var ctl;
      if (it.owned) ctl = h('button', { type: 'button', class: 'pf-btn pf-btn-sm pf-btn-ghost', disabled: true, text: 'تملكه' });
      else if (it.remaining === 0) ctl = h('button', { type: 'button', class: 'pf-btn pf-btn-sm pf-btn-ghost', disabled: true, text: 'خلصت الكمية' });
      else if (w.balance < it.price) ctl = h('button', { type: 'button', class: 'pf-btn pf-btn-sm pf-btn-ghost', disabled: true, text: 'باقي لك ' + num(it.price - w.balance) + ' عملة' });
      else ctl = redeemBtn(it);
      grid.appendChild(itemCard({
        img: it.image || null, glyph: it.image ? null : '✨', name: it.name, artHeight: 90,
        status: it.owned ? pill('تملكه', 'ok') : null,
        control: h('div', { class: 'pf-coin-shop-ctl' }, [
          h('div', { class: 'pf-coin-shop-meta' }, [coinAmount(it.price), h('span', { class: 'pf-coin-shop-kind', text: (KIND_LABEL[it.kind] || '') + (it.remaining != null && it.remaining > 0 ? ' · باقي ' + num(it.remaining) : '') })]),
          ctl
        ])
      }));
    });
    wrap.appendChild(panel('متجر العملات', 'رصيدك ' + num(w.balance) + ' عملة', [
      grid,
      h('p', { class: 'pf-field-help', text: 'اللي تسترده يطلع بمقتنياتك على طول (الإطارات، البطاقات، الدخوليات). كل عنصر ينسترد مرة وحدة.' })
    ]));
    return wrap;
  }

  /* إهداء: 1) لمين  2) كم (ومن أي رصيد للستريمر)  3) تأكيد وإرسال */
  var giftDraft = { target: null, amount: '', source: 'main' };
  function renderCoinSend() {
    var w = S.wallet, g = S.coinGift || { sources: ['main'], isStreamer: false };
    var wrap = h('div', { class: 'pf-content-body' });
    if (g.blocked) {
      var msg = g.blocked === 'not_verified'
        ? 'الإهداء للحسابات الموثّقة بتيك توك. وثّق حسابك من «ربط المنصات» وترجع تهدي.'
        : 'حسابك جديد. الإهداء يتفعّل ' + (g.availableAt ? 'يوم ' + formatDate(new Date(g.availableAt).toISOString()) : 'بعد 7 أيام من التسجيل') + '.';
      wrap.appendChild(panel('إهداء عملات', null, [
        h('p', { class: 'pf-muted', text: msg }),
        g.blocked === 'not_verified' ? h('a', { href: '#platforms', 'data-sec': 'platforms', class: 'pf-btn pf-btn-sm pf-btn-primary', text: 'وثّق حسابك' }) : null
      ]));
      return wrap;
    }
    if (g.sources.indexOf(giftDraft.source) < 0) giftDraft.source = g.sources[0];
    var avail = giftDraft.source === 'pool' ? w.poolBalance : w.balance;
    var cap = g.isStreamer ? avail : Math.min(avail, g.remainingToday);

    // الخطوة 1: لمين؟
    var step1 = h('div', { class: 'pf-gift-step' });
    var who = h('input', { type: 'search', class: 'pf-input', placeholder: 'الـID (مثل 1234) أو يوزر تيك توك', 'aria-label': 'المستلم', autocomplete: 'off' });
    var findBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost', text: 'بحث' });
    function doFind() {
      var q = who.value.trim();
      if (!q) { showToast('اكتب الـID أو يوزر تيك توك.', true); return; }
      findBtn.disabled = true; findBtn.textContent = '...';
      window.AGPAuth.lookupCoinRecipient(q).then(function (r) {
        findBtn.disabled = false; findBtn.textContent = 'بحث';
        if (!r || !r.success) { showToast(coinError(r), true); return; }
        giftDraft.target = r.target; repaint();
      }).catch(function () { findBtn.disabled = false; findBtn.textContent = 'بحث'; showToast(coinError(null), true); });
    }
    findBtn.addEventListener('click', doFind);
    who.addEventListener('keydown', function (e) { if (e.key === 'Enter') doFind(); });
    var tg = giftDraft.target;
    step1.appendChild(h('div', { class: 'pf-gift-step-h' }, [h('span', { class: 'pf-gift-n', text: '1' }), h('span', { text: 'لمين تهدي؟' })]));
    if (tg) {
      step1.appendChild(h('div', { class: 'pf-gift-who' }, [
        tg.avatarUrl ? h('img', { src: tg.avatarUrl, alt: '', class: 'pf-gift-av', referrerpolicy: 'no-referrer' }) : h('span', { class: 'pf-gift-av pf-gift-av-ph', text: (tg.name || '?').charAt(0) }),
        h('span', { class: 'pf-coin-row-l' }, [
          h('span', { class: 'pf-coin-row-t', text: tg.name }),
          h('span', { class: 'pf-coin-row-s', text: [tg.customId ? 'ID #' + tg.customId : '', tg.tiktokUsername ? '@' + tg.tiktokUsername : ''].filter(Boolean).join(' · ') })
        ]),
        pill(tg.isStreamer ? 'ستريمر' : 'لاعب'),
        h('button', { type: 'button', class: 'pf-btn pf-btn-sm pf-btn-ghost', text: 'تغيير', onclick: function () { giftDraft.target = null; repaint(); } })
      ]));
    } else {
      step1.appendChild(h('div', { class: 'pf-gift-find' }, [who, findBtn]));
      step1.appendChild(h('p', { class: 'pf-field-help', text: 'تقدر تهدي أي لاعب أو ستريمر. الـID يطلع ببروفايله جنب اسمه.' }));
    }

    // الخطوة 2: كم؟ ومن أي رصيد
    var step2 = h('div', { class: 'pf-gift-step' + (tg ? '' : ' off') });
    step2.appendChild(h('div', { class: 'pf-gift-step-h' }, [h('span', { class: 'pf-gift-n', text: '2' }), h('span', { text: 'كم عملة؟' })]));
    if (g.sources.length > 1) {
      step2.appendChild(h('div', { class: 'pf-coin-row' }, [
        h('span', { class: 'pf-coin-row-t', text: 'من أي رصيد' }),
        h('div', { class: 'pf-gift-src' }, g.sources.map(function (src) {
          var label = src === 'pool' ? 'التوزيع (' + num(w.poolBalance) + ')' : 'رصيدي (' + num(w.balance) + ')';
          return h('button', { type: 'button', class: 'pf-gift-chip' + (giftDraft.source === src ? ' on' : ''), text: label, onclick: function () { giftDraft.source = src; repaint(); } });
        }))
      ]));
    }
    var amount = h('input', { type: 'number', class: 'pf-input pf-input-amt', placeholder: 'العدد', min: '1', step: '1', inputmode: 'numeric', 'aria-label': 'عدد العملات', value: giftDraft.amount });
    var quick = h('div', { class: 'pf-gift-src' }, [10, 25, 50, 100].filter(function (n) { return n <= cap; }).map(function (n) {
      return h('button', { type: 'button', class: 'pf-gift-chip' + (Number(giftDraft.amount) === n ? ' on' : ''), text: String(n), onclick: function () { giftDraft.amount = String(n); repaint(); } });
    }));
    step2.appendChild(h('div', { class: 'pf-gift-amount' }, [quick, amount]));
    step2.appendChild(h('p', { class: 'pf-field-help', text: g.isStreamer
      ? 'متاح ' + num(avail) + ' عملة من ' + (giftDraft.source === 'pool' ? 'رصيد التوزيع' : 'رصيدك') + ' — بدون حد يومي للستريمر.'
      : 'باقي لك اليوم ' + num(g.remainingToday) + ' من ' + num(g.dailyLimit) + ' عملة (يتجدد 12:00 ص).' }));

    // الخطوة 3: إرسال
    var send = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-gift-send' });
    function syncSend() {
      var n = Math.floor(Number(amount.value));
      giftDraft.amount = amount.value;
      var ok = tg && n >= 1 && n <= cap;
      send.disabled = !ok;
      send.textContent = !tg ? 'اختر المستلم أول' : !(n >= 1) ? 'اكتب العدد' : n > cap ? 'أكثر من المتاح (' + num(cap) + ')' : 'أرسل ' + num(n) + ' عملة لـ ' + tg.name;
    }
    amount.addEventListener('input', syncSend);
    syncSend();
    send.addEventListener('click', function () {
      var n = Math.floor(Number(amount.value));
      if (!window.confirm('تأكيد: ترسل ' + num(n) + ' عملة لـ ' + tg.name + '؟ ما تقدر تسترجعها بعد الإرسال.')) return;
      send.disabled = true; send.textContent = 'جارٍ الإرسال...';
      window.AGPAuth.grantCoins(tg.customId || tg.tiktokUsername, n, giftDraft.source).then(function (r) {
        if (!r || !r.success) { showToast(coinError(r), true); syncSend(); return; }
        showToast('وصلت ' + num(n) + ' عملة لـ ' + tg.name + '.');
        giftDraft = { target: null, amount: '', source: giftDraft.source };
        loadWallet(function () { openWalletTab('send'); });
      }).catch(function () { showToast(coinError(null), true); syncSend(); });
    });

    function repaint() { openWalletTab('send'); }
    wrap.appendChild(panel('إهداء عملات', g.isStreamer ? 'ستريمر' : null, [step1, step2, send,
      h('p', { class: 'pf-field-help', text: 'العملات توصل حساب المستلم على طول وتطلع بسجله باسمك.' })]));
    return wrap;
  }

  /* السجل: كل حركة دخلت أو طلعت، مع فلتر */
  var historyFilter = 'all';
  function renderCoinHistory() {
    var w = S.wallet;
    var wrap = h('div', { class: 'pf-content-body' });
    var all = w.history || [];
    var list = all.filter(function (e) { return historyFilter === 'all' || (historyFilter === 'in' ? e.amount > 0 : e.amount < 0); });
    var filters = h('div', { class: 'pf-gift-src' }, [['all', 'الكل'], ['in', 'دخل'], ['out', 'طلع']].map(function (f) {
      return h('button', { type: 'button', class: 'pf-gift-chip' + (historyFilter === f[0] ? ' on' : ''), text: f[1], onclick: function () { historyFilter = f[0]; openWalletTab('history'); } });
    }));
    var rows = list.map(function (e) {
      var plus = e.amount > 0;
      var title = NAMED_REASONS[e.reason] && e.note ? e.label + ' ' + e.note : e.label;
      var sub = [NAMED_REASONS[e.reason] ? '' : e.note, e.wallet === 'pool' ? 'رصيد التوزيع' : '', new Date(e.createdAt).toLocaleString('ar-u-ca-gregory', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })].filter(Boolean).join(' · ');
      return h('div', { class: 'pf-coin-row' }, [
        h('span', { class: 'pf-coin-row-l' }, [h('span', { class: 'pf-coin-row-t', text: title }), h('span', { class: 'pf-coin-row-s', text: sub })]),
        h('span', { class: 'pf-coin-delta num ' + (plus ? 'plus' : 'minus'), text: (plus ? '+' : '−') + num(Math.abs(e.amount)) })
      ]);
    });
    wrap.appendChild(panel('سجل الحركات', filters, rows.length ? rows : [emptyNote('ما فيه حركات هنا.')]));
    return wrap;
  }

  /* كيف تكسب: القواعد من الخادم نفسه */
  function renderCoinEarn() {
    var w = S.wallet, rules = w.rules, pl = rules.player, st = rules.streamer;
    var wrap = h('div', { class: 'pf-content-body' });
    wrap.appendChild(panel('اللاعب', 'للحسابات الموثّقة بتيك توك', [h('div', { class: 'pf-kv-list' }, [
      kvRow('إكمال مباراة', coinAmount(pl.match)),
      kvRow('فوز (فردي)', coinAmount(pl.soloWin)),
      kvRow('فوز (فريقين)', coinAmount(pl.teamWin)),
      kvRow('أول مباراة باليوم', coinAmount(pl.firstMatchOfDay)),
      kvRow('كل مهمة يومية', coinAmount(pl.mission)),
      kvRow('كل ' + pl.streakEvery + ' أيام لعب متتالية', coinAmount(pl.streakBonus)),
      kvRow('الحد اليومي', num(pl.dailyCap) + ' عملة')
    ]), h('p', { class: 'pf-field-help', text: 'توب ' + rules.weeklyPlayers.length + ' لاعبين بالفوز كل أسبوع ياخذون جوائز من ' + num(rules.weeklyPlayers[0]) + ' عملة للأول (خارج الحد اليومي).' })]));
    if (S.coinGift && S.coinGift.isStreamer) {
      wrap.appendChild(panel('الستريمر', 'وقت البث بس', [h('div', { class: 'pf-kv-list' }, [
        kvRow('مباراة فيها ' + st.minVerifiedPlayers + ' لاعبين موثّقين+', coinAmount(st.match)),
        kvRow('كل ساعة لعب', coinAmount(st.perHour)),
        kvRow('كل ' + st.playersEvery + ' لاعبين جدد باليوم', coinAmount(st.playersBonus)),
        kvRow('ترقية مستوى الستريمر', (st.levelBonusPerLevel) + ' × رقم المستوى'),
        kvRow('الحد اليومي', num(st.dailyCap) + ' عملة')
      ]), h('p', { class: 'pf-field-help', text: 'ربع كسبك يروح لرصيد التوزيع. وتوب ' + rules.weeklyStreamers.length + ' ستريمرز بالساعات كل أسبوع ياخذون من ' + num(rules.weeklyStreamers[0]) + ' عملة للأول.' })]));
    }
    var g = S.coinGift || {};
    wrap.appendChild(panel('الإهداء', null, [h('div', { class: 'pf-kv-list' }, [
      kvRow('اللاعب', 'لين ' + num((S.coinGift && S.coinGift.dailyLimit) || 100) + ' عملة باليوم'),
      kvRow('الستريمر', 'من رصيده أو رصيد التوزيع، بدون حد'),
      kvRow('الشرط', 'حساب موثّق وعمره ' + num(g.minAccountDays || 7) + ' أيام+')
    ])]));
    return wrap;
  }

  function redeemBtn(it) {
    var b = h('button', { type: 'button', class: 'pf-btn pf-btn-sm pf-btn-primary', text: 'استرداد' });
    b.addEventListener('click', function () {
      if (!window.confirm('تسترد «' + it.name + '» مقابل ' + num(it.price) + ' عملة؟')) return;
      b.disabled = true; b.textContent = 'جارٍ...';
      window.AGPAuth.redeemCoinItem(it.id).then(function (r) {
        if (!r || !r.success) { b.disabled = false; b.textContent = 'استرداد'; showToast(coinError(r), true); return; }
        showToast('تم! «' + it.name + '» انضاف لمقتنياتك.');
        Promise.all([loadWallet(), refreshProfileData()]).then(function () { if (S.section === 'wallet') openWalletTab('shop'); else renderSideNav(); });
      }).catch(function () { b.disabled = false; b.textContent = 'استرداد'; showToast(coinError(null), true); });
    });
    return b;
  }

  /* ---------- اشتراك الستريمر: المدة المتبقية + التعليق + كود التفعيل
     (backend/subscriptions/subscription-service.js) */
  var SUB_ERRORS = {
    invalid_code: 'الكود غير صحيح، تأكد منه.',
    code_used: 'هذا الكود مستخدم من قبل.',
    code_burned: 'هذا الكود موقوف.',
    not_streamer: 'الاشتراك لحسابات الستريمر.',
    expired: 'اشتراكك منتهي.',
    invalid_mode: 'اختر تمديد أو تجديد.',
    already_paused: 'اشتراكك معلّق أصلاً.',
    no_pauses_left: 'خلص رصيد التعليق لهالاشتراك.',
    monthly_pause_used: 'استخدمت تعليق هالشهر، تقدر تعلّق الشهر الجاي.',
    not_paused: 'الاشتراك مو معلّق.',
    open_ended: 'اشتراكك مفتوح — ما يحتاج تعليق.',
    tiktok_trial_used: 'حساب التيك توك المربوط استخدم التجربة المجانية قبل، وما تنعطى مرتين.',
    tiktok_not_linked: 'اربط حساب تيك توك أول عشان تفعّل التجربة المجانية.',
    had_subscription: 'التجربة المجانية للحسابات اللي ما اشتركت قبل.',
    not_started: 'التجربة المجانية تبدأ مع نظام الاشتراكات.'
  };
  function monthsText(n) { return n === 1 ? 'شهر' : n === 2 ? 'شهرين' : n <= 10 ? n + ' أشهر' : n + ' شهر'; }
  var SUB_EVENT = {
    activate: 'تفعيل', extend: 'تمديد', renew: 'تجديد', pause: 'تعليق', resume: 'فك التعليق', auto_resume: 'انفك التعليق تلقائياً',
    admin_add: 'إضافة أيام', admin_subtract: 'خصم أيام', admin_end: 'إنهاء الاشتراك',
    trial: 'تجربة مجانية', admin_grant: 'منح اشتراك', admin_open: 'اشتراك مفتوح', admin_close: 'إلغاء الاشتراك المفتوح', admin_compensate: 'تعويض أيام'
  };
  var SUB_SOURCE = { code: 'بكود', store: 'من المتجر', admin: 'من الإدارة', user: '', system: '' };
  function daysText(ms) {
    var d = Math.floor(ms / 86400000), hrs = Math.floor((ms % 86400000) / 3600000);
    if (d <= 0) return hrs <= 0 ? 'أقل من ساعة' : hrs + ' ساعة';
    return d + (d === 1 ? ' يوم' : d === 2 ? ' يومين' : d <= 10 ? ' أيام' : ' يوم') + (hrs ? ' و' + hrs + ' ساعة' : '');
  }
  function renderSubscription(body) {
    var box = h('div', { class: 'pf-content-body' }, [h('div', { class: 'pf-skel-row', style: 'height:150px' })]);
    body.appendChild(box);
    function load() {
      if (typeof window.AGPAuth.getSubscription !== 'function') { paint(null); return; }
      window.AGPAuth.getSubscription().then(function (r) {
        if (r && r.success) setSubAlert(r.subscription);
        if (document.body.contains(box)) paint(r && r.success ? r.subscription : null, r || {});
      })
        .catch(function () { box.innerHTML = ''; box.appendChild(h('div', { class: 'pf-empty' }, ['تعذّر تحميل الاشتراك. ', h('button', { type: 'button', class: 'pf-textbtn', onclick: load }, 'إعادة المحاولة')])); });
    }
    function act(btn, fn, okText) {
      var label = btn.textContent;
      btn.disabled = true; btn.textContent = 'جارٍ...';
      fn().then(function (r) {
        if (r && r.success) { showToast(okText); load(); }
        else { btn.disabled = false; btn.textContent = label; showToast(SUB_ERRORS[r && r.error] || 'تعذّر التنفيذ، حاول مرة ثانية.', true); }
      }).catch(function () { btn.disabled = false; btn.textContent = label; });
    }
    function paint(sub, extra) {
      extra = extra || {};
      box.innerHTML = '';
      var state = !sub ? 'none' : sub.paused ? 'paused' : sub.active ? 'active' : 'expired';
      var labels = { none: 'ما عندك اشتراك', active: 'فعّال', paused: 'معلّق', expired: 'منتهي' };
      var open = !!(sub && sub.openEnded); // اشتراك مفتوح من الإدارة: بدون مدة ولا تعليق
      var totalMs = sub && !open ? Math.max(sub.remainingMs, sub.endsAt - sub.startedAt, 1) : 1;
      var pct = open ? 100 : sub && sub.active ? Math.max(0, Math.min(100, Math.round(100 * sub.remainingMs / totalMs))) : 0;
      var days = sub && sub.active ? Math.floor(sub.remainingMs / 86400000) : 0;
      var hours = sub && sub.active ? Math.floor((sub.remainingMs % 86400000) / 3600000) : 0;

      // الدائرة: الأيام الباقية بالنص، والحلقة تنقص مع المدة
      var r = 52, c = 2 * Math.PI * r;
      var dial = h('div', { class: 'pf-sub-dial', role: 'img', 'aria-label': open ? 'اشتراك مفتوح' : sub && sub.active ? ('باقي ' + daysText(sub.remainingMs)) : labels[state] });
      dial.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="' + r + '" class="pf-sub-track"/>' +
        '<circle cx="60" cy="60" r="' + r + '" class="pf-sub-arc" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>';
      dial.appendChild(h('div', { class: 'pf-sub-dial-in' }, open ? [icon('crown', 'pf-sub-dial-ic'), h('span', { class: 'pf-sub-dial-u', text: 'مفتوح' })] : sub && sub.active ? [
        h('span', { class: 'pf-sub-dial-n num', text: String(days) }),
        h('span', { class: 'pf-sub-dial-u', text: days === 1 ? 'يوم باقي' : 'يوم باقي' }),
        h('span', { class: 'pf-sub-dial-h num', text: '+ ' + hours + ' ساعة' })
      ] : [icon('crown', 'pf-sub-dial-ic'), h('span', { class: 'pf-sub-dial-u', text: labels[state] })]));

      var ringCard = h('div', { class: 'pf-panel pf-sub pf-sub-' + state }, [
        dial,
        h('div', { class: 'pf-sub-info' }, [
          h('div', { class: 'pf-sub-plan', text: open ? 'اشتراك مفتوح' : sub && sub.months > 0 ? 'اشتراك ' + monthsText(sub.months) : 'اشتراك الستريمر' }),
          pill(labels[state], state === 'active' ? 'ok' : state === 'paused' ? 'warn' : null),
          h('div', { class: 'pf-sub-end', text: open ? 'بدون تاريخ انتهاء — من الإدارة' : sub && sub.active ? ('ينتهي ' + formatDate(sub.endsAt)) : state === 'expired' ? 'انتهى، جدّده بكود جديد' : 'فعّله بكود الاشتراك' })
        ])
      ]);
      if (sub && (sub.expiringSoon || !sub.active)) {
        box.appendChild(h('div', { class: 'pf-notice' + (sub.active ? '' : ' pf-notice-red') }, [
          h('div', { class: 'pf-notice-txt' }, sub.active
            ? [h('strong', { text: 'اشتراكك قرب ينتهي. ' }), 'باقي ' + daysText(sub.remainingMs) + '، مدّده بكود أو من المتجر.']
            : [h('strong', { text: 'اشتراكك منتهي. ' }), 'فعّل كود جديد أو اشترك من المتجر.'])
        ]));
      }
      var grid = h('div', { class: 'pf-sub-grid' }, [ringCard]);

      // التعليق (المفتوح ما يحتاج)
      if (sub && sub.active && !open) {
        var left = Math.max(0, sub.pausesAllowed - sub.pausesUsed);
        var ctl;
        if (sub.paused) {
          ctl = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm' }, [icon('play'), 'فك التعليق']);
          ctl.addEventListener('click', function () {
            if (!window.confirm('تفك التعليق الحين؟ ينحسب لك تعليق كامل حتى لو ما كملت 5 أيام.')) return;
            act(ctl, window.AGPAuth.resumeSubscription, 'رجع اشتراكك يشتغل');
          });
        } else {
          ctl = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', disabled: !sub.canPause, title: sub.canPause ? null : (SUB_ERRORS[sub.pauseBlocked] || '') }, [icon('pause'), 'تعليق']);
          ctl.addEventListener('click', function () {
            if (!window.confirm('تعلّق اشتراكك 5 أيام؟ أيامها ما تنحسب من مدتك، وتقدر تفكه بدري.')) return;
            act(ctl, window.AGPAuth.pauseSubscription, 'انعلّق اشتراكك');
          });
        }
        var note = sub.paused
          ? 'معلّق لين ' + formatDate(sub.pauseUntil) + '، وينفك تلقائياً.'
          : sub.canPause ? 'لين ' + sub.pauseMaxDays + ' أيام، وما تنحسب من مدتك.' : (SUB_ERRORS[sub.pauseBlocked] || '');
        grid.appendChild(h('div', { class: 'pf-panel pf-sub-pause' }, [
          h('div', { class: 'pf-panel-head' }, [h('h3', { class: 'pf-panel-title', text: 'التعليق' }), h('span', { class: 'pf-panel-sub num', text: 'باقي ' + left + ' من ' + sub.pausesAllowed })]),
          h('div', { class: 'pf-pause-dots' }, Array.apply(null, Array(sub.pausesAllowed)).map(function (_, k) {
            return h('span', { class: 'pf-pause-dot' + (k < sub.pausesUsed ? ' used' : ''), title: k < sub.pausesUsed ? 'مستخدم' : 'متاح' });
          })),
          h('p', { class: 'pf-lrow-s pf-sub-note', text: note }),
          ctl
        ]));
      }

      // الدقائق المجانية اليومية (backend/subscriptions/free-minutes-service.js) —
      // لأي حساب بدون اشتراك فعّال بعد بدء القفل
      var free = extra.free;
      if (free && free.applies) {
        var limitMin = Math.round(free.limitMs / 60000);
        var usedMin = Math.min(limitMin, Math.floor(free.usedMs / 60000));
        var leftMin = Math.ceil(free.remainingMs / 60000);
        var untilMs = Math.max(0, free.resetAt - Date.now());
        var untilTxt = Math.floor(untilMs / 3600000) + ' ساعة و' + Math.floor((untilMs % 3600000) / 60000) + ' دقيقة';
        var freePct = limitMin ? Math.round(100 * free.remainingMs / free.limitMs) : 0;
        grid.appendChild(h('div', { class: 'pf-panel pf-sub-free' + (free.remainingMs <= 0 ? ' out' : free.warn ? ' low' : '') }, [
          h('div', { class: 'pf-panel-head' }, [h('h3', { class: 'pf-panel-title', text: 'دقائقك المجانية اليوم' }), h('span', { class: 'pf-panel-sub num', text: 'استخدمت ' + usedMin + ' من ' + limitMin + ' دقيقة' })]),
          h('div', { class: 'pf-free-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(limitMin), 'aria-valuenow': String(Math.max(0, limitMin - usedMin)), 'aria-label': 'الدقائق الباقية' }, [
            h('div', { class: 'pf-free-fill', style: 'width:' + freePct + '%' })
          ]),
          h('div', { class: 'pf-free-row' }, [
            h('span', { class: 'pf-free-left num', text: free.remainingMs > 0 ? 'باقي ' + leftMin + ' دقيقة' : 'خلصت دقائق اليوم' }),
            h('span', { class: 'num', text: 'تتجدد 12 بالليل (بعد ' + untilTxt + ')' })
          ]),
          h('p', { class: 'pf-lrow-s pf-sub-note', text: 'ينحسب الوقت اللي تكون فيه داخل الألعاب (وغرفة الجوالات). اشترك عشان تلعب بدون حد.' })
        ]));
      }
      box.appendChild(grid);

      // يوم التجربة المجاني (backend: startTrial) — لحساب ما اشترك قبل وتيك توكه
      // ما جرّب قبل. يظهر بعد بدء القفل بس (reason 'not_started' = مخفي).
      var trial = extra.trial;
      if (!sub && trial && (trial.available || trial.reason === 'tiktok_not_linked' || trial.reason === 'tiktok_trial_used')) {
        var tBody;
        if (trial.available) {
          var tBtn = h('button', { type: 'button', class: 'pf-btn pf-btn-primary' }, [icon('crown'), 'فعّل يوم مجاني']);
          tBtn.addEventListener('click', function () {
            if (!window.confirm('تفعّل يوم التجربة المجاني الحين؟ يبدأ العد من لحظة التفعيل (24 ساعة)، وتنعطى مرة وحدة بس.')) return;
            act(tBtn, window.AGPAuth.startSubscriptionTrial, 'تفعّل يوم التجربة المجاني');
          });
          tBody = [h('p', { class: 'pf-lrow-s', text: 'جرّب كل الألعاب يوم كامل (24 ساعة) بدون اشتراك. التجربة مرة وحدة لكل حساب تيك توك.' }), tBtn];
        } else {
          tBody = [h('p', { class: 'pf-lrow-s', text: SUB_ERRORS[trial.reason] })];
        }
        box.appendChild(panel('التجربة المجانية', null, tBody));
      }

      // الكود: تمديد أو تجديد للاشتراك الفعّال، وتفعيل للمنتهي
      var active = !!(sub && sub.active);
      var mode = active ? 'extend' : null;
      var MODES = {
        extend: { btn: 'تمديد', help: 'يضيف مدة الكود على نهاية اشتراكك الحالي، ويزيد رصيد التعليق.' },
        renew: { btn: 'تجديد', help: 'يبدأ دورة جديدة من الحين بمدة الكود، والأيام الباقية تنضاف لها وما تضيع. رصيد التعليق يبدأ من جديد.' }
      };
      var input = h('input', { id: 'pfSubCode', type: 'text', class: 'pf-input pf-input-code', placeholder: 'SUB-XXXX-XXXX', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'كود الاشتراك' });
      var btn = h('button', { type: 'button', class: 'pf-btn pf-btn-primary', text: active ? MODES.extend.btn : 'تفعيل' });
      var help = h('div', { class: 'pf-field-help', text: active ? MODES.extend.help : 'كود الاشتراك يبدأ مدتك من لحظة التفعيل.' });
      var msg = h('div', { class: 'pf-msg', 'aria-live': 'polite' });
      var seg = null;
      if (active) {
        seg = h('div', { class: 'pf-seg', role: 'tablist', 'aria-label': 'نوع العملية' });
        ['extend', 'renew'].forEach(function (m) {
          seg.appendChild(h('button', { type: 'button', role: 'tab', class: m === mode ? 'on' : null, 'aria-selected': m === mode ? 'true' : 'false', onclick: function () {
            mode = m;
            Array.prototype.forEach.call(seg.children, function (b) { var on = b === this; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }, this);
            btn.textContent = MODES[m].btn; help.textContent = MODES[m].help;
          } }, m === 'extend' ? 'تمديد الاشتراك' : 'تجديد الاشتراك'));
        });
      }
      function redeem() {
        var code = input.value.trim();
        if (!code) { msg.textContent = 'اكتب الكود أولاً.'; msg.className = 'pf-msg err'; return; }
        if (mode === 'renew' && !window.confirm('تبدأ دورة جديدة من الحين؟ أيامك الباقية تنضاف لها، ورصيد التعليق يبدأ من جديد.')) return;
        var label = btn.textContent;
        btn.disabled = true; btn.textContent = 'جارٍ...';
        window.AGPAuth.redeemSubscriptionCode(code, mode).then(function (r) {
          btn.disabled = false; btn.textContent = label;
          if (r && r.success) {
            var dur = monthsText(r.months);
            showToast((r.mode === 'renew' ? 'تجدّد اشتراكك (' + dur + ')' : r.mode === 'extend' ? 'تمدّد اشتراكك ' + dur : 'تفعّل اشتراكك (' + dur + ')') + (r.veyro ? ' + فيرو' : ''));
            load();
            // تحديث الحساب المحفوظ (subscription_access) عشان الألعاب تفتح على طول
            if (window.AGPAuth.refreshUser) window.AGPAuth.refreshUser().catch(function () {});
          } else { msg.textContent = SUB_ERRORS[r && r.error] || 'تعذّر التفعيل، حاول مرة ثانية.'; msg.className = 'pf-msg err'; }
        }).catch(function () { btn.disabled = false; btn.textContent = label; });
      }
      btn.addEventListener('click', redeem);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') redeem(); });
      box.appendChild(panel(active ? 'تمديد أو تجديد' : 'تفعيل الاشتراك', null, [seg, h('div', { class: 'pf-redeem' }, [input, btn]), help, msg]));

      // الشراء من المتجر — يظهر بس لما يكون فيه منتجات اشتراك ظاهرة بالمتجر
      var products = extra.storeProducts || [];
      if (products.length) {
        box.appendChild(panel(active ? 'جدّد من المتجر' : 'اشترك من المتجر', 'الدفع يفعّل اشتراكك تلقائياً، ولو فعّال يتمدّد.' + (products.some(function (pr) { return pr.veyro; }) ? ' باقة «+ فيرو» تفعّل معه اشتراك فيرو بنفس المدة.' : ''), [
          h('div', { class: 'pf-sub-buy' }, products.map(function (pr) {
            return h('a', { class: 'pf-btn pf-btn-ghost', href: 'store.html' + (pr.categoryId ? '#c-' + pr.categoryId : ''), 'data-product': String(pr.id) }, [
              icon('crown'), (active ? 'جدّد ' : 'اشترك ') + monthsText(pr.months) + (pr.veyro ? ' + فيرو' : ''), h('span', { class: 'pf-sub-price num', text: pr.price + ' ر.س' })
            ]);
          }))
        ]));
      }

      // سجل الاشتراك
      var events = extra.events || [];
      if (events.length) {
        box.appendChild(panel('سجل الاشتراك', null, [
          h('ul', { class: 'pf-sub-log' }, events.map(function (e) {
            var what = (SUB_EVENT[e.type] || e.type) + (e.months ? ' ' + monthsText(e.months) : (e.days && /^admin_(add|subtract)$/.test(e.type) ? ' ' + e.days + ' يوم' : ''));
            var srcLabel = SUB_SOURCE[e.source] || '';
            var ref = e.ref && (e.source === 'store' || e.source === 'code') ? e.ref : '';
            return h('li', null, [
              h('span', { class: 'pf-sub-log-t', text: what }),
              srcLabel || ref ? h('span', { class: 'pf-sub-log-s' }, [srcLabel, ref ? h('bdi', { dir: 'ltr', class: 'pf-sub-log-ref', text: (e.source === 'store' ? '#' : '') + ref }) : null]) : null,
              h('span', { class: 'pf-sub-log-d num', text: formatDate(e.at) })
            ]);
          }))
        ]));
      }

      // إدارة الاشتراك — تتفعّل مع بوابة الدفع
      if (sub) {
        box.appendChild(panel('إدارة الاشتراك', null, [
          h('div', { class: 'pf-sub-manage' }, [
            h('span', { class: 'pf-btn pf-btn-soon pf-btn-sm', 'aria-disabled': 'true', title: 'يتفعّل مع الدفع الإلكتروني' }, [icon('refresh'), 'تجديد تلقائي', h('span', { class: 'pf-soon-chip', text: 'قريباً' })]),
            h('span', { class: 'pf-btn pf-btn-soon pf-btn-sm', 'aria-disabled': 'true', title: 'يتفعّل مع الدفع الإلكتروني' }, [icon('close'), 'إلغاء الاشتراك', h('span', { class: 'pf-soon-chip', text: 'قريباً' })])
          ])
        ]));
      }
      box.appendChild(h('details', { class: 'pf-more' }, [
        h('summary', { text: 'كيف يشتغل التعليق؟' }),
        h('ul', { class: 'pf-steps' }, [
          'كل شهر بالاشتراك له تعليق واحد، حده 5 أيام.',
          'اشتراك الشهرين: تعليقين، واحد بكل شهر.',
          'أيام التعليق ما تنحسب من مدتك، النهاية تتأجل بقدرها.',
          'ينفك تلقائياً بعد 5 أيام، ولو فكيته بدري ينحسب تعليق كامل.'
        ].map(function (x) { return h('li', { text: x }); }))
      ]));
    }
    load();
  }

  /* ---------- الجوائز (الستريمر): أكواد الفوز + منح عملات + أكواد يومية */
  function renderRewards(body, p) {
    var tabs = [
      { id: 'codes', label: 'أكواد الفوز', render: function () { var w = h('div'); renderWinCodes(w, p); return w; } },
      { id: 'hourly', label: 'أكواد ساعات البث', render: function () { var w = h('div'); renderHourlyCodes(w); return w; } },
      { id: 'daily', label: 'أكواد يومية', render: renderDailyCodes }
    ];
    body.appendChild(segTabs(tabs, 'rewards'));
  }
  function renderDailyCodes() {
    var days = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
    return h('div', { class: 'pf-content-body' }, [
      panel('كود كل يوم', pill('قريباً'), [
        h('p', { class: 'pf-muted', text: 'تكسب كود جوائز جديد كل يوم مع نشاط بثّك، وتمنحه لفريقك أو تسترده لنفسك.' }),
        h('div', { class: 'pf-daily' }, days.map(function (d, i) {
          return h('div', { class: 'pf-day' + (i === 6 ? ' big' : '') }, [h('span', { class: 'pf-day-n', text: d }), icon(i === 6 ? 'gift' : 'medal'), h('span', { class: 'pf-day-s', text: i === 6 ? 'كود مميز' : 'كود' })]);
        }))
      ])
    ]);
  }

  // تبويبات صغيرة داخل قسم (تتذكر آخر تبويب)
  var segMemory = {};
  function segTabs(tabs, key) {
    var wrap = h('div', { class: 'pf-segwrap' });
    var bar = h('div', { class: 'pf-seg', role: 'tablist' });
    var pane = h('div', { class: 'pf-segpane' });
    function show(id) {
      segMemory[key] = id;
      Array.prototype.forEach.call(bar.children, function (b) { var on = b.getAttribute('data-t') === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      pane.innerHTML = '';
      pane.appendChild(tabs.filter(function (t) { return t.id === id; })[0].render());
    }
    tabs.forEach(function (t) {
      bar.appendChild(h('button', { type: 'button', role: 'tab', 'data-t': t.id, onclick: function () { show(t.id); } }, [t.label, t.count != null ? h('span', { class: 'pf-seg-n num', text: String(t.count) }) : null]));
    });
    wrap.appendChild(bar); wrap.appendChild(pane);
    show(segMemory[key] && tabs.some(function (t) { return t.id === segMemory[key]; }) ? segMemory[key] : tabs[0].id);
    return wrap;
  }

  var REDEEM_ERRORS = {
    invalid_code: 'الكود غير صحيح، تأكد منه وحاول مرة ثانية.',
    code_used: 'هذا الكود مستخدم من قبل.',
    code_burned: 'هذا الكود ملغي ولا يمكن استخدامه.',
    already_owned: 'عندك كل العناصر اللي بهذا الكود من قبل.',
    rate_limited: 'محاولات كثيرة، حاول بعد ربع ساعة.',
    code_full: 'هذا الكود وصل الحد الأقصى من الاستخدام.',
    already_redeemed: 'استخدمت هذا الكود من قبل.',
    invalid_frame: 'هذا الإطار مو متاح بهذا الكود، اختر غيره.'
  };

  // استرداد كود (يدوي أو ممنوح أو كود فوز الستريمر لنفسه): كود الاختيار يفتح
  // قائمة الإطارات، والباقي يضيف العنصر مباشرة. done(text, ok) لعرض النتيجة.
  function redeemCode(code, done) {
    return window.AGPAuth.redeemFrameCode(code).then(function (result) {
      if (!(result && result.success)) { done(REDEEM_ERRORS[result && result.error] || 'تعذّر الاسترداد، حاول مرة ثانية.', false); return; }
      if (result.kind === 'choice') {
        done('اختر إطارك من القائمة.', true);
        window.AGPFramePicker.open({
          title: 'اختر إطارك',
          subtitle: 'تختار إطار واحد، وينضاف مباشرة لمقتنياتك.',
          choices: result.choices,
          onPick: function (choice, name) {
            return window.AGPAuth.redeemChoiceCode(result.code, choice.frameType, choice.frameRef).then(function (r) {
              if (r && r.success) {
                done('تم! انضاف إطار "' + name + '" لمقتنياتك.', true);
                setTimeout(function () { window.location.reload(); }, 1300);
                return { ok: true };
              }
              return { ok: false, error: REDEEM_ERRORS[r && r.error] || 'تعذّر الاسترداد، حاول مرة ثانية.' };
            });
          }
        });
        return;
      }
      if (result.kind === 'bundle') {
        var names = function (list) { return (list || []).map(function (i) { return i.displayNameAr; }).filter(Boolean).join('، '); };
        var m = 'تم! انضاف لك باكج "' + ((result.bundle && result.bundle.name) || '') + '": ' + names(result.granted) + '.';
        if (result.alreadyOwned && result.alreadyOwned.length) m += ' (كان عندك من قبل: ' + names(result.alreadyOwned) + ')';
        done(m, true);
        setTimeout(function () { window.location.reload(); }, 2200);
        return;
      }
      if (result.kind === 'entrance') {
        var en = (result.entrance && result.entrance.displayNameAr) || '';
        done('تم! انضافت دخولية ' + (en ? '"' + en + '" ' : '') + 'لمقتنياتك.', true);
        setTimeout(function () { window.location.reload(); }, 1300);
        return;
      }
      var isCard = result.kind === 'elim' || result.kind === 'win';
      var name = ((isCard ? result.card : result.frame) || {}).displayNameAr || '';
      done(isCard ? 'تم! انضافت ' + (name ? '"' + name + '" ' : 'البطاقة ') + 'لمقتنياتك.' : 'تم! انضاف إطار ' + (name ? '"' + name + '" ' : '') + 'لمقتنياتك.', true);
      setTimeout(function () { window.location.reload(); }, 1300);
    }).catch(function () { done('تعذّر الاتصال، حاول مرة ثانية.', false); });
  }

  // أكوادي: الأكواد اللي منحها لي ستريمر + خانة كود يدوي
  function renderCodes(body) {
    var input = h('input', { id: 'pfRedeemCode', type: 'text', class: 'pf-input pf-input-code', placeholder: 'AGP-XXXX-XXXX', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'الكود' });
    var btn = h('button', { type: 'button', class: 'pf-btn pf-btn-primary', text: 'استرداد' });
    var msg = h('div', { class: 'pf-msg', 'aria-live': 'polite' });
    function setMsg(text, ok) { msg.textContent = text; msg.className = 'pf-msg ' + (ok ? 'ok' : 'err'); }
    function go2() {
      var code = input.value.trim();
      if (!code) { setMsg('اكتب الكود أولاً.', false); return; }
      btn.disabled = true; btn.textContent = 'جارٍ...';
      redeemCode(code, function (t, ok) { setMsg(t, ok); btn.disabled = false; btn.textContent = 'استرداد'; });
    }
    btn.addEventListener('click', go2);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go2(); });

    var list = h('div', { class: 'pf-list' }, [h('div', { class: 'pf-skel-row' })]);
    body.appendChild(panel('أكواد وصلتك', null, [list]));
    body.appendChild(panel('عندك كود؟', null, [h('div', { class: 'pf-redeem' }, [input, btn]), msg]));

    function paint(grants) {
      list.innerHTML = '';
      if (!grants.length) { list.appendChild(emptyNote('ما وصلك كود للحين. لما يمنحك ستريمر كود من فريقه يطلع هنا.')); return; }
      grants.forEach(function (g) {
        var rowMsg = h('span', { class: 'pf-row-msg' });
        var action;
        if (g.redeemed) action = pill('تم الاسترداد', 'ok');
        else if (g.burned) action = pill('ملغي');
        else {
          action = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', text: 'استرداد' });
          action.addEventListener('click', function () {
            action.disabled = true; action.textContent = 'جارٍ...';
            redeemCode(g.code, function (t, ok) { rowMsg.textContent = ok ? '' : t; action.disabled = false; action.textContent = 'استرداد'; if (!ok) showToast(t, true); });
          });
        }
        list.appendChild(h('div', { class: 'pf-lrow' }, [
          avatarEl(g.from),
          h('div', { class: 'pf-lrow-txt' }, [
            h('div', { class: 'pf-lrow-t', text: 'كود جائزة من ' + (g.from.name || 'ستريمر') }),
            h('div', { class: 'pf-lrow-s', text: formatDate(g.grantedAt) }),
            rowMsg
          ]),
          action
        ]));
      });
    }
    if (S.grants) { paint(S.grants); return; }
    loadGrants().then(function () { if (document.body.contains(list)) paint(S.grants || []); });
  }
  function loadGrants() {
    if (typeof window.AGPAuth.getMyGrants !== 'function') { S.grants = []; return Promise.resolve(); }
    return window.AGPAuth.getMyGrants().then(function (r) { S.grants = (r && r.success && r.grants) || []; }).catch(function () { S.grants = S.grants || []; });
  }
  function pendingGrants() { return (S.grants || []).filter(function (g) { return !g.redeemed && !g.burned; }).length; }

  function metaLine(parts) {
    var el = h('div', { class: 'pf-lrow-s' });
    parts.filter(Boolean).forEach(function (part, i) {
      if (i) el.appendChild(document.createTextNode(' · '));
      el.appendChild(h('bdi', { text: part }));
    });
    return el;
  }

  function avatarEl(u) {
    u = u || {};
    return u.avatar ? h('img', { src: u.avatar, alt: '', class: 'pf-av' }) : h('span', { class: 'pf-av', 'aria-hidden': 'true', text: (u.name || '؟').charAt(0) });
  }

  /* ---------- البث: المستوى + الإحصائيات بقسم واحد */
  function renderBroadcast(body, p) {
    var s = p.stats || {};
    var hours = Math.round(((s.total_live_ms || 0) / 3600000) * 10) / 10;
    if (p.streamerLevel) {
      var SL = streamerLevelInfo(p);
      body.appendChild(panel(null, null, [levelLead({ pct: SL.pct, ringLabel: 'التقدّم لمستوى الستريمر التالي', label: 'نقاط الستريمر', value: num(SL.sp), unit: 'SP', level: levelName(SL.cur), note: SL.note })], 'pf-panel-lead'));
    }
    body.appendChild(panel('أرقام بثوثك', null, [h('div', { class: 'pf-stats6' }, [
      { l: 'البثوث', v: num(s.total_broadcasts) },
      { l: 'ساعات البث', v: String(hours) },
      { l: 'التعليقات', v: num(s.total_comments) },
      { l: 'متابعين جدد', v: num(s.total_follows) },
      { l: 'لاعبون انضموا', v: num(s.total_players) },
      { l: 'قيمة الهدايا', v: num(s.total_gifts_value), n: num(s.total_gifts) + ' هدية' }
    ].map(function (k) { return h('div', { class: 'pf-kpi' }, [h('div', { class: 'pf-kpi-l', text: k.l }), h('div', { class: 'pf-kpi-v num', text: k.v }), k.n ? h('div', { class: 'pf-kpi-n', text: k.n }) : null]); }))]));
  }

  /* ---------- أكواد جوائز الفوز: كل كود صف فيه «استرداد» و«منح» */
  var GAME_NAMES = { 'penalty': 'بلنتي', 'fastest-answer': 'أسرع إجابة' };
  function renderWinCodes(body) {
    var list = h('div', { class: 'pf-list' }, [h('div', { class: 'pf-skel-row' })]);
    body.appendChild(panel('أكوادك', h('a', { href: '#team', class: 'pf-link', 'data-sec': 'team' }, 'فريقك'), [list]));
    body.appendChild(h('details', { class: 'pf-more' }, [
      h('summary', { text: 'كيف تشتغل الأكواد؟' }),
      h('ul', { class: 'pf-steps' }, [
        'كل كود له عدد استخدامات، تشوفه تحت الكود.',
        '«استرداد»: تستخدم الكود لنفسك وتختار إطارك.',
        '«منح»: تختار عضو من فريقك، ويوصله الكود بحسابه يسترده ويختار إطاره.',
        'كل منح ياخذ استخدام واحد من رصيد الكود.'
      ].map(function (t) { return h('li', { text: t }); }))
    ]));

    function paint(codes) {
      list.innerHTML = '';
      if (!codes.length) { list.appendChild(emptyNote('ما عندك أكواد للحين. تطلع هنا لما تفوز بمباراة بين بثين.')); return; }
      codes.forEach(function (c) {
        var full = c.uses >= c.maxUses, off = Boolean(c.burnedAt);
        var left = Math.max(0, c.maxUses - c.uses);
        var actions = h('div', { class: 'pf-lrow-act' });
        if (!off && !c.redeemedBySelf && !full) {
          var rb = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', text: 'استرداد' });
          rb.addEventListener('click', function () {
            rb.disabled = true; rb.textContent = 'جارٍ...';
            redeemCode(c.code, function (t, ok) { rb.disabled = false; rb.textContent = 'استرداد'; if (!ok) showToast(t, true); });
          });
          actions.appendChild(rb);
        }
        if (!off && !full) actions.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', text: 'منح', onclick: function () { openGrantModal(c); } }));
        var copy = h('button', { type: 'button', class: 'pf-iconbtn', title: 'نسخ الكود', 'aria-label': 'نسخ الكود' }, icon('copy'));
        copy.addEventListener('click', function () { copyText(c.code, function () { showToast('انسخ الكود'); }); });
        actions.appendChild(copy);
        list.appendChild(h('div', { class: 'pf-lrow pf-code-row' + (off || full ? ' dim' : '') }, [
          h('div', { class: 'pf-lrow-txt' }, [
            h('div', { class: 'pf-code-v', text: c.code }),
            h('div', { class: 'pf-lrow-s', text: (GAME_NAMES[c.game] || c.game) + (c.teamName ? ' · ' + c.teamName : '') + ' · ' + new Date(c.createdAt).toLocaleDateString('ar-u-ca-gregory', { day: 'numeric', month: 'long' }) }),
            h('div', { class: 'pf-uses' }, [
              h('span', { class: 'pf-uses-bar' }, h('span', { style: 'width:' + Math.round(100 * Math.min(1, c.uses / Math.max(1, c.maxUses))) + '%' })),
              h('span', { class: 'pf-uses-t num', text: off ? 'موقوف' : full ? 'اكتمل' : 'باقي ' + left + ' من ' + c.maxUses }),
              (c.grants && c.grants.length) ? h('span', { class: 'pf-uses-t', text: '· ممنوح لـ ' + c.grants.length }) : null
            ])
          ]),
          actions
        ]));
      });
    }
    if (S.winCodes) { paint(S.winCodes); return; }
    window.AGPAuth.getWinRewardCodes().then(function (res) {
      S.winCodes = (res && res.success && res.codes) || [];
      if (document.body.contains(list)) paint(S.winCodes);
    }).catch(function () {
      list.innerHTML = '';
      list.appendChild(h('div', { class: 'pf-empty' }, ['تعذّر تحميل الأكواد. ', h('button', { type: 'button', class: 'pf-textbtn', onclick: function () { go('win-codes', { noHash: true }); } }, 'إعادة المحاولة')]));
    });
  }

  /* ---------- أكواد ساعات البث: كود إطار مجاني لكل ساعة بث (للمشترك)
   * backend/collectibles/hourly-frame-reward.js — كل كود يستخدم مرة وحدة:
   * «استرداد» لحسابك، «منح» لعضو بفريقك، أو تنسخه وتعطيه أي أحد. */
  var HOURLY_GRANT_ERRORS = {
    not_team_member: 'هذا الشخص مو بفريقك.',
    already_owned: 'هذا الشخص عنده الإطار من قبل.',
    code_used: 'الكود مستخدم من قبل.',
    code_burned: 'الكود موقوف.',
    not_your_code: 'هذا الكود مو لك.',
    rate_limited: 'محاولات كثيرة، حاول بعد شوي.'
  };
  function renderHourlyCodes(body) {
    var head = h('div');
    var list = h('div', { class: 'pf-list' }, [h('div', { class: 'pf-skel-row' })]);
    body.appendChild(head);
    body.appendChild(panel('أكواد ساعات البث', null, [list]));
    body.appendChild(h('details', { class: 'pf-more' }, [
      h('summary', { text: 'كيف تشتغل؟' }),
      h('ul', { class: 'pf-steps' }, [
        'كل ساعة ونص بث كاملة (وقت المباريات المكتملة) يطلع لك كود إطار مجاني — للمشتركين.',
        'يطلع لك إشعار بصفحة اللعبة أول ما يطلع الكود.',
        '«استرداد»: الإطار ينضاف لمقتنياتك.',
        '«منح»: تختار عضو من فريقك، والإطار يوصل لحسابه مباشرة.',
        'أو انسخ الكود وأعطه أي أحد، يسترده من «أكوادي».',
        'كل كود يستخدم مرة وحدة، وبدون حد لعدد الأكواد.'
      ].map(function (t) { return h('li', { text: t }); }))
    ]));

    function paintHead(r) {
      head.innerHTML = '';
      var t = r.today || {};
      var mins = Math.floor((t.carryMs || 0) / 60000);
      var note = !r.enabled ? 'المكافأة موقوفة حالياً.'
        : !r.subscriber ? 'المكافأة للمشتركين — اشترك وتبدأ تجمع كود كل ساعة ونص بث.'
        : 'باقي ' + (Math.round((t.intervalMs || 5400000) / 60000) - mins) + ' دقيقة على الكود الجاي · أكواد اليوم: ' + t.issued;
      head.appendChild(panel(null, null, [h('div', { class: 'pf-lrow' }, [
        r.frame && r.frame.imageFilename ? h('img', { src: r.frame.imageFilename, alt: '', class: 'pf-av', style: 'object-fit:contain;background:transparent' }) : null,
        h('div', { class: 'pf-lrow-txt' }, [
          h('div', { class: 'pf-lrow-t', text: r.frame && r.frame.displayNameAr ? 'إطار ' + r.frame.displayNameAr : 'كود إطار كل ساعة ونص بث' }),
          h('div', { class: 'pf-lrow-s', text: note })
        ])
      ])]));
    }

    function paint(codes) {
      list.innerHTML = '';
      if (!codes.length) { list.appendChild(emptyNote('ما عندك أكواد للحين. تطلع هنا مع كل ساعة ونص بث كاملة.')); return; }
      codes.forEach(function (c) {
        var done = c.redeemed || c.burned;
        var actions = h('div', { class: 'pf-lrow-act' });
        if (!done) {
          var rb = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', text: 'استرداد' });
          rb.addEventListener('click', function () {
            rb.disabled = true; rb.textContent = 'جارٍ...';
            redeemCode(c.code, function (t, ok) { rb.disabled = false; rb.textContent = 'استرداد'; showToast(t, !ok); });
          });
          actions.appendChild(rb);
          actions.appendChild(h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', text: 'منح', onclick: function () { openHourlyGrantModal(c); } }));
          var copy = h('button', { type: 'button', class: 'pf-iconbtn', title: 'نسخ الكود', 'aria-label': 'نسخ الكود' }, icon('copy'));
          copy.addEventListener('click', function () { copyText(c.code, function () { showToast('انسخ الكود'); }); });
          actions.appendChild(copy);
        } else {
          actions.appendChild(pill(c.burned ? 'موقوف' : c.redeemedBySelf ? 'استرديته' : 'مستخدم', c.burned ? '' : 'ok'));
        }
        var status = c.burned ? null : c.redeemedBy ? 'استخدمه ' + (c.redeemedBy.name || ('#' + c.redeemedBy.customId)) : null;
        list.appendChild(h('div', { class: 'pf-lrow pf-code-row' + (done ? ' dim' : '') }, [
          h('div', { class: 'pf-lrow-txt' }, [
            h('div', { class: 'pf-code-v', text: c.code }),
            metaLine([(c.frame && c.frame.displayNameAr) || '', new Date(c.createdAt).toLocaleDateString('ar-u-ca-gregory', { day: 'numeric', month: 'long' }), status])
          ]),
          actions
        ]));
      });
    }

    if (typeof window.AGPAuth.getHourlyFrameCodes !== 'function') { list.innerHTML = ''; list.appendChild(emptyNote('غير متاح حالياً.')); return; }
    window.AGPAuth.getHourlyFrameCodes().then(function (r) {
      if (!(r && r.success)) throw new Error('load');
      paintHead(r);
      paint(r.codes || []);
    }).catch(function () {
      list.innerHTML = '';
      list.appendChild(h('div', { class: 'pf-empty' }, ['تعذّر تحميل الأكواد. ', h('button', { type: 'button', class: 'pf-textbtn', onclick: function () { go('win-codes', { noHash: true }); } }, 'إعادة المحاولة')]));
    });
  }

  // نافذة «منح» كود ساعة البث: تختار عضو من فريقك، والإطار يوصل لحسابه مباشرة
  function openHourlyGrantModal(c) {
    var sheet = openSheet('منح الكود', 'اختر عضو من فريقك، ويوصله الإطار بحسابه مباشرة.');
    var filter = h('input', { type: 'search', class: 'pf-input pf-input-sm', placeholder: 'ابحث بالاسم أو اليوزر', 'aria-label': 'ابحث بفريقك' });
    var list = h('div', { class: 'pf-list pf-list-scroll' }, [h('div', { class: 'pf-skel-row' })]);
    sheet.body.appendChild(filter);
    sheet.body.appendChild(list);
    var granted = false;
    loadTeam().then(function () {
      var members = (S.team && S.team.members) || [];
      function paint() {
        var q = filter.value.trim().replace(/^@/, '').toLowerCase();
        list.innerHTML = '';
        if (!members.length) {
          list.appendChild(h('div', { class: 'pf-empty' }, ['فريقك فاضي — تقدر تنسخ الكود وتعطيه أي أحد. ', h('a', { href: '#team', class: 'pf-link', 'data-sec': 'team', onclick: function () { sheet.close(); } }, 'فريقك')]));
          return;
        }
        var shown = members.filter(function (m) { return !q || (m.name || '').toLowerCase().indexOf(q) > -1 || (m.tiktok || '').toLowerCase().indexOf(q) > -1 || String(m.customId).indexOf(q) > -1; });
        if (!shown.length) { list.appendChild(emptyNote('ما فيه عضو بهالاسم.')); return; }
        shown.forEach(function (m) {
          var act = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', text: 'منح' });
          act.addEventListener('click', function () {
            act.disabled = true; act.textContent = 'جارٍ...';
            window.AGPAuth.grantHourlyFrameCode(c.code, m.customId).then(function (r) {
              if (r && r.success) { granted = true; showToast('وصل الإطار لـ ' + m.name); sheet.close(); return; }
              act.disabled = false; act.textContent = 'منح';
              showToast(HOURLY_GRANT_ERRORS[r && r.error] || 'تعذّر المنح، حاول مرة ثانية.', true);
            }).catch(function () { act.disabled = false; act.textContent = 'منح'; });
          });
          list.appendChild(h('div', { class: 'pf-lrow' }, [
            avatarEl(m),
            h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t', text: m.name }), metaLine([m.tiktok ? '@' + m.tiktok : '#' + m.customId])]),
            act
          ]));
        });
      }
      filter.addEventListener('input', paint);
      paint();
    });
    sheet.onClose = function () { if (granted) go('win-codes', { noHash: true }); };
  }

  // نافذة «منح»: أعضاء الفريق مع بحث سريع، وكل عضو زر منح
  function openGrantModal(c) {
    var granted = {};
    (c.grants || []).forEach(function (g) { granted[g.customId] = g; });
    var sheet = openSheet('منح الكود', 'اختر عضو من فريقك. يوصله الكود بحسابه ويختار إطاره بنفسه.');
    var filter = h('input', { type: 'search', class: 'pf-input pf-input-sm', placeholder: 'ابحث بالاسم أو اليوزر', 'aria-label': 'ابحث بفريقك' });
    var list = h('div', { class: 'pf-list pf-list-scroll' }, [h('div', { class: 'pf-skel-row' })]);
    var left = h('div', { class: 'pf-sheet-note num', text: 'باقي ' + Math.max(0, c.maxUses - c.uses) + ' استخدام' });
    sheet.body.appendChild(filter);
    sheet.body.appendChild(list);
    sheet.body.appendChild(left);
    loadTeam().then(function () {
      var members = (S.team && S.team.members) || [];
      function paint() {
        var q = filter.value.trim().replace(/^@/, '').toLowerCase();
        list.innerHTML = '';
        if (!members.length) {
          list.appendChild(h('div', { class: 'pf-empty' }, ['فريقك فاضي. ', h('a', { href: '#team', class: 'pf-link', 'data-sec': 'team', onclick: function () { sheet.close(); } }, 'شوف كيف يدخلون فريقك')]));
          return;
        }
        var shown = members.filter(function (m) { return !q || (m.name || '').toLowerCase().indexOf(q) > -1 || (m.tiktok || '').toLowerCase().indexOf(q) > -1 || String(m.customId).indexOf(q) > -1; });
        if (!shown.length) { list.appendChild(emptyNote('ما فيه عضو بهالاسم.')); return; }
        shown.forEach(function (m) {
          var g = granted[m.customId];
          var act;
          if (g) act = pill(g.redeemed ? 'استرده' : 'ممنوح', 'ok');
          else {
            act = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', text: 'منح' });
            act.addEventListener('click', function () {
              act.disabled = true; act.textContent = 'جارٍ...';
              window.AGPAuth.grantWinCode(c.code, m.customId).then(function (r) {
                if (r && r.success) {
                  granted[m.customId] = { customId: m.customId, redeemed: false };
                  c.uses += 1; c.grants = (c.grants || []).concat([{ customId: m.customId, name: m.name, redeemed: false }]);
                  left.textContent = 'باقي ' + Math.max(0, c.maxUses - c.uses) + ' استخدام';
                  showToast('انمنح الكود لـ ' + m.name);
                  if (c.uses >= c.maxUses) { sheet.close(); }
                  paint();
                } else {
                  act.disabled = false; act.textContent = 'منح';
                  showToast(GRANT_ERRORS[r && r.error] || 'تعذّر المنح، حاول مرة ثانية.', true);
                }
              }).catch(function () { act.disabled = false; act.textContent = 'منح'; });
            });
          }
          list.appendChild(h('div', { class: 'pf-lrow' }, [
            avatarEl(m),
            h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t', text: m.name }), metaLine([m.tiktok ? '@' + m.tiktok : '#' + m.customId])]),
            act
          ]));
        });
      }
      filter.addEventListener('input', paint);
      paint();
    });
    sheet.onClose = function () { go('win-codes', { noHash: true }); };
  }
  var GRANT_ERRORS = {
    not_team_member: 'هذا الشخص مو بفريقك.',
    code_full: 'الكود خلص رصيده.',
    already_granted: 'منحته هذا الكود من قبل.',
    already_redeemed: 'هذا الشخص استخدم الكود من قبل.',
    code_burned: 'الكود موقوف.',
    not_your_code: 'هذا الكود مو لك.'
  };

  // نافذة صغيرة عامة (نفس شكل نافذة التعديل)
  function openSheet(title, sub) {
    var ov = h('div', { class: 'agp-ed-overlay' });
    var bodyEl = h('div', { class: 'pf-sheet-body' });
    var api = { body: bodyEl, onClose: null, close: close };
    var sheet = h('div', { class: 'agp-ed-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, [
      h('div', { class: 'agp-ed-head' }, [h('span', { class: 'agp-ed-title', text: title }), h('button', { type: 'button', class: 'agp-ed-x', 'aria-label': 'إغلاق', text: '×', onclick: close })]),
      sub ? h('p', { class: 'pf-sheet-sub', text: sub }) : null,
      bodyEl
    ]);
    ov.appendChild(sheet);
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() {
      document.removeEventListener('keydown', onKey);
      ov.classList.remove('open'); document.body.style.overflow = '';
      setTimeout(function () { ov.remove(); }, 200);
      if (api.onClose) api.onClose();
    }
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { ov.classList.add('open'); });
    return api;
  }

  /* ---------- فريقك (للستريمر) */
  function loadTeam() {
    if (S.team) return Promise.resolve(S.team);
    if (typeof window.AGPAuth.teamMine !== 'function') { S.team = { members: [], teams: [] }; return Promise.resolve(S.team); }
    return window.AGPAuth.teamMine().then(function (r) { S.team = (r && r.success) ? r : { members: [], teams: [] }; return S.team; })
      .catch(function () { S.team = { members: [], teams: [] }; return S.team; });
  }
  function renderTeam(body, p) {
    var count = h('span', { class: 'pf-panel-sub num' });
    var filter = h('input', { type: 'search', class: 'pf-input pf-input-sm', placeholder: 'ابحث بفريقك', 'aria-label': 'ابحث بفريقك', hidden: true });
    var list = h('div', { class: 'pf-list' }, [h('div', { class: 'pf-skel-row' })]);
    var idBtn = h('button', { type: 'button', class: 'pf-chipbtn num', title: 'نسخ الـID' }, [h('span', { text: '#' + p.custom_id }), icon('copy')]);
    if (window.AGPPremiumId) window.AGPPremiumId.decorate(idBtn, p.custom_id);
    idBtn.addEventListener('click', function () { copyText(String(p.custom_id), function () { showToast('انسخ الـID'); }); });
    body.appendChild(h('div', { class: 'pf-invite' }, [
      h('span', { text: 'متابعينك يدخلون فريقك من «ابحث عن ستريمر» بالـID ' }), idBtn,
      p.tiktok_username ? h('span', { text: ' أو @' + p.tiktok_username }) : null
    ]));
    body.appendChild(panel('أعضاء فريقك', count, [filter, list]));
    loadTeam().then(function (t) {
      var members = t.members || [];
      count.textContent = plural(members.length, 'عضو', 'عضو');
      filter.hidden = members.length < 7;
      function paint() {
        var q = filter.value.trim().replace(/^@/, '').toLowerCase();
        list.innerHTML = '';
        if (!members.length) { list.appendChild(emptyNote('فريقك فاضي للحين. شارك الـID مع متابعينك.')); return; }
        members.filter(function (m) { return !q || (m.name || '').toLowerCase().indexOf(q) > -1 || (m.tiktok || '').toLowerCase().indexOf(q) > -1; }).forEach(function (m) {
          var rm = h('button', { type: 'button', class: 'pf-iconbtn danger', title: 'شيل من الفريق', 'aria-label': 'شيل ' + m.name + ' من الفريق', text: '×' });
          rm.addEventListener('click', function () {
            if (!window.confirm('تشيل ' + m.name + ' من فريقك؟')) return;
            rm.disabled = true;
            window.AGPAuth.teamRemove(m.customId).then(function (r) {
              if (r && r.success) { members = members.filter(function (x) { return x.customId !== m.customId; }); count.textContent = plural(members.length, 'عضو', 'عضو'); paint(); }
              else rm.disabled = false;
            }).catch(function () { rm.disabled = false; });
          });
          list.appendChild(h('div', { class: 'pf-lrow' }, [
            avatarEl(m),
            h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t', text: m.name }), metaLine([m.tiktok ? '@' + m.tiktok : null, 'انضم ' + formatDate(m.joinedAt)])]),
            rm
          ]));
        });
      }
      filter.addEventListener('input', paint);
      paint();
    });
  }

  /* ===================================================== «مجتمعي»: الفريق + الشات + الأصدقاء
     (backend/community/team-chat-service.js و friends-service.js) — التحديث بالسحب كل بضع ثواني */
  var POLL_MS = 4000;
  var COMM_ERRORS = {
    not_member: 'ما أنت عضو بهالفريق.', muted: 'أنت مكتوم بهالشات.', empty: 'اكتب رسالة أولاً.', too_fast: 'شوي شوي، انتظر ثانية.',
    forbidden: 'ما عندك صلاحية لهذا.', member_not_found: 'العضو مو موجود بالفريق.', team_not_found: 'الفريق مو موجود.',
    user_not_found: 'ما لقينا الحساب.', self: 'هذا حسابك.', blocked: 'ما تقدر، فيه حظر بينكم.', already_friends: 'أنتم أصدقاء أصلاً.',
    no_request: 'الطلب ما عاد موجود.', too_many_requests: 'عندك طلبات كثيرة معلّقة.', friends_full: 'وصلت الحد الأقصى للأصدقاء.',
    not_friends: 'الرسائل بين الأصدقاء بس.', invalid_duration: 'مدة الكتم غير صحيحة.', too_many_moderators: 'وصلت الحد الأقصى للمشرفين (20).',
    message_not_found: 'الرسالة انحذفت.'
  };
  var MUTES = [[10, '10 دقايق'], [60, 'ساعة'], [1440, 'يوم'], [0, 'دائم']];
  var ROLE_LABEL = { owner: 'صاحب الفريق', mod: 'مشرف' };
  function commErr(r) { return COMM_ERRORS[r && r.error] || 'تعذّر التنفيذ، حاول مرة ثانية.'; }

  /** مؤقّت السحب: واحد بس بأي وقت، ويوقف لو العنصر انشال من الصفحة.
      يتباطأ لو المحادثة هادية (4 ← 8 ← 15 ← 30 ثانية) ويرجع 4 ثواني أول ما
      توصل رسالة أو يرسل المستخدم. التبويب المخفي ما يسحب، ولما يرجع يسحب على طول.
      fn ترجع Promise بـtrue لو وصل شي جديد. */
  var POLL_STEPS = [POLL_MS, 8000, 15000, 30000];
  function startPoll(el, fn) {
    stopPoll();
    var poll = { step: 0, timer: null, busy: false };
    function tick() {
      poll.timer = null;
      if (S.poll !== poll) return;
      if (!document.body.contains(el)) { stopPoll(); return; }
      if (document.hidden) { schedule(); return; }
      poll.busy = true;
      Promise.resolve(fn()).then(function (fresh) {
        poll.busy = false;
        poll.step = fresh ? 0 : Math.min(POLL_STEPS.length - 1, poll.step + 1);
        schedule();
      }, function () { poll.busy = false; schedule(); });
    }
    function schedule() { if (S.poll === poll && !poll.timer) poll.timer = setTimeout(tick, POLL_STEPS[poll.step]); }
    poll.now = function () { poll.step = 0; if (poll.timer) { clearTimeout(poll.timer); poll.timer = null; } if (!poll.busy) tick(); };
    poll.onVis = function () { if (!document.hidden) poll.now(); };
    document.addEventListener('visibilitychange', poll.onVis);
    S.poll = poll;
    schedule();
  }
  /** المستخدم سوّى شي بالمحادثة: ارجع للسحب السريع. */
  function pollSoon() { if (S.poll && S.poll.now) { S.poll.step = 0; } }
  function stopPoll() {
    var poll = S.poll;
    if (!poll) return;
    S.poll = null;
    if (poll.timer) clearTimeout(poll.timer);
    document.removeEventListener('visibilitychange', poll.onVis);
  }

  function chatTime(ms) {
    var d = new Date(ms), now = new Date();
    var t = d.toLocaleTimeString('ar', { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? t : d.toLocaleDateString('ar', { day: 'numeric', month: 'short' }) + ' · ' + t;
  }
  function muteText(m) { return !m ? '' : m.until ? 'مكتوم لين ' + chatTime(m.until) : 'مكتوم دائماً'; }

  /** شارة «مجتمعي» بالقائمة: غير المقروء + طلبات الصداقة. */
  function commCount() { var c = S.comm; return c ? (c.teamUnread || 0) + (c.incoming || 0) + (c.dmUnread || 0) : 0; }
  function refreshCommunity() {
    if (typeof window.AGPAuth.communitySummary !== 'function') return Promise.resolve();
    return window.AGPAuth.communitySummary().then(function (r) {
      if (!r || !r.success) return;
      var before = commCount();
      S.comm = r;
      if (commCount() !== before) renderSideNav();
    }).catch(function () {});
  }

  /** قائمة صغيرة تنفتح من زر «⋯». items = [[label, fn, danger?], ...] أو null للفاصل. */
  function openMenu(anchor, items) {
    closeMenu();
    var m = h('div', { class: 'pf-menu', role: 'menu' });
    items.forEach(function (it) {
      if (!it) { m.appendChild(h('div', { class: 'pf-menu-sep' })); return; }
      if (typeof it === 'string') { m.appendChild(h('div', { class: 'pf-menu-h', text: it })); return; }
      m.appendChild(h('button', { type: 'button', role: 'menuitem', class: it[2] ? 'danger' : null, onclick: function () { closeMenu(); it[1](); } }, it[0]));
    });
    m.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenu(); anchor.focus(); } });
    // بجسم الصفحة وثابت فوق كل شي، عشان ما ينقص داخل صندوق الشات القابل للتمرير
    document.body.appendChild(m);
    // مع تكبير الصفحة (store-scale.js) إحداثيات getBoundingClientRect ممكن تختلف عن إحداثيات CSS — نقسم على النسبة
    var k = (m.getBoundingClientRect().width / (m.offsetWidth || 1)) || 1;
    var rr = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    var r = { left: rr.left / k, right: rr.right / k, top: rr.top / k, bottom: rr.bottom / k };
    var vw = window.innerWidth / k, vh = window.innerHeight / k;
    var left = document.documentElement.dir === 'rtl' || getComputedStyle(document.body).direction === 'rtl' ? r.left : r.right - mw;
    left = Math.max(8, Math.min(left, vw - mw - 8));
    var top = r.bottom + 6;
    if (top + mh > vh - 8) top = Math.max(8, r.top - mh - 6);
    m.style.left = left + 'px'; m.style.top = top + 'px';
    S.menu = m;
    window.addEventListener('scroll', closeMenu, { once: true, capture: true });
    window.addEventListener('resize', closeMenu, { once: true });
    var first = m.querySelector('button'); if (first) first.focus({ preventScroll: true });
    setTimeout(function () { document.addEventListener('click', menuOutside, true); }, 0);
  }
  function menuOutside(e) { if (S.menu && !S.menu.contains(e.target)) closeMenu(); }
  function closeMenu() { if (S.menu) { S.menu.remove(); S.menu = null; } document.removeEventListener('click', menuOutside, true); }
  function moreBtn(label, onOpen) {
    var b = h('button', { type: 'button', class: 'pf-iconbtn pf-more-btn', 'aria-label': label, title: label, 'aria-haspopup': 'menu', text: '⋯' });
    b.addEventListener('click', function (e) { e.stopPropagation(); onOpen(b); });
    return h('span', { class: 'pf-menu-anchor' }, [b]);
  }

  function renderCommunity(body, p) {
    var c = S.comm || {};
    body.appendChild(segTabs([
      { id: 'team', label: 'الفريق', render: function () { stopPoll(); var w = h('div', { class: 'pf-content-body' }); renderTeamTab(w, p); return w; } },
      { id: 'chat', label: 'الشات', count: c.teamUnread || null, render: function () { stopPoll(); return renderTeamChat(p); } },
      { id: 'friends', label: 'الأصدقاء', count: ((c.incoming || 0) + (c.dmUnread || 0)) || null, render: function () { stopPoll(); return renderFriends(p); } }
    ], 'community'));
  }
  /** يفتح «مجتمعي» على تبويب معيّن (من أزرار داخل الأقسام). */
  function openCommunityTab(tab) { segMemory.community = tab; go('community'); }

  /* ---------- تبويب الفريق: فريقك (للستريمر) + الفرق اللي أنت فيها */
  function renderTeamTab(w, p) {
    if (isStreamerAccount(p)) {
      w.appendChild(panel('مشرفين الشات', h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { openMembersSheet({ customId: p.custom_id }, 'owner'); } }, [icon('users'), 'إدارة المشرفين']), [
        h('p', { class: 'pf-field-help', text: 'المشرف يحذف الرسائل ويكتم ويطرد الأعضاء بشات فريقك. تختارهم من أعضاء فريقك.' })
      ]));
      renderTeam(w, p);
    }
    var list = h('div', { class: 'pf-list' }, [h('div', { class: 'pf-skel-row' })]);
    w.appendChild(panel('فرق انضميت لها', h('a', { href: '#teams', class: 'pf-textbtn', 'data-sec': 'teams' }, 'ابحث عن ستريمر'), [list]));
    loadTeam().then(function (t) {
      list.innerHTML = '';
      if (!(t.teams || []).length) { list.appendChild(emptyNote('ما انضميت لأي فريق للحين. ابحث عن ستريمر بالـID أو يوزر تيك توك.')); return; }
      t.teams.forEach(function (st) {
        list.appendChild(h('div', { class: 'pf-lrow' }, [
          avatarEl(st),
          h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t', text: st.name }), metaLine([st.tiktok ? '@' + st.tiktok : null, plural(st.members, 'عضو', 'عضو')])]),
          h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { S.chatTeam = st.customId; openCommunityTab('chat'); } }, 'الشات')
        ]));
      });
    });
  }

  /* ---------- تبويب الشات: شات الفريق + الإشراف */
  function renderTeamChat(p) {
    var wrap = h('div', { class: 'pf-content-body' }, [h('div', { class: 'pf-skel-row', style: 'height:320px' })]);
    window.AGPAuth.communityTeams().then(function (r) {
      wrap.innerHTML = '';
      var teams = (r && r.success && r.teams) || [];
      if (!teams.length) {
        wrap.appendChild(panel(null, null, [
          emptyNote(isStreamerAccount(p) ? 'تعذّر تحميل الشات.' : 'انضم لفريق ستريمر عشان تكتب بشاته.'),
          h('a', { href: '#teams', class: 'pf-btn pf-btn-primary pf-btn-sm', 'data-sec': 'teams' }, 'ابحث عن ستريمر')
        ]));
        return;
      }
      var cur = teams.filter(function (t) { return t.customId === S.chatTeam; })[0] || teams[0];
      S.chatTeam = cur.customId;
      if (teams.length > 1) {
        var bar = h('div', { class: 'pf-tchips', role: 'tablist', 'aria-label': 'اختر الفريق' });
        teams.forEach(function (t) {
          bar.appendChild(h('button', { type: 'button', role: 'tab', class: 'pf-tchip' + (t.customId === cur.customId ? ' on' : ''), 'aria-selected': t.customId === cur.customId ? 'true' : 'false',
            onclick: function () { S.chatTeam = t.customId; stopPoll(); var n = renderTeamChat(p); wrap.replaceWith(n); } },
            [avatarEl(t), h('span', { text: t.role === 'owner' ? 'فريقي' : t.name }), t.unread && t.customId !== cur.customId ? h('span', { class: 'pf-seg-n num', text: String(t.unread) }) : null]));
        });
        wrap.appendChild(bar);
      }
      wrap.appendChild(chatBox(cur, p));
    }).catch(function () { wrap.innerHTML = ''; wrap.appendChild(emptyNote('تعذّر تحميل الشات.')); });
    return wrap;
  }

  function chatBox(team, p) {
    var st = { lastId: 0, since: 0, role: null, muted: null, ids: {} };
    var feed = h('div', { class: 'pf-chat-feed', role: 'log', 'aria-live': 'polite', 'aria-label': 'رسائل الشات' }, [h('div', { class: 'pf-skel-row' })]);
    var roleSlot = h('span');
    var manage = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', hidden: true, onclick: function () { openMembersSheet(team, st.role, reloadAll); } }, [icon('users'), 'الأعضاء والمشرفين']);
    var muteNote = h('div', { class: 'pf-chat-muted', hidden: true });
    var input = h('textarea', { class: 'pf-input pf-chat-input', rows: '1', maxlength: '500', placeholder: 'اكتب رسالة للفريق…', 'aria-label': 'رسالتك' });
    var send = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-chat-send', text: 'إرسال' });
    var box = h('div', { class: 'pf-panel pf-chat' }, [
      h('div', { class: 'pf-chat-head' }, [avatarEl(team), h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t', text: team.role === 'owner' ? 'شات فريقك' : 'شات فريق ' + team.name }), roleSlot]), manage]),
      feed, muteNote,
      h('div', { class: 'pf-chat-compose' }, [input, send])
    ]);

    function nearBottom() { return feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80; }
    function msgRow(m) {
      var canDel = m.mine || (st.role === 'owner' && m.author.role !== 'owner') || (st.role === 'mod' && m.author.role === 'member');
      var canMod = !m.mine && ((st.role === 'owner' && m.author.role !== 'owner') || (st.role === 'mod' && m.author.role === 'member'));
      var actions = null;
      if (canDel || canMod) {
        actions = moreBtn('خيارات الرسالة', function (btn) {
          var items = [];
          if (canDel) items.push(['حذف الرسالة', function () { act(window.AGPAuth.teamChatDelete(team.customId, m.id), 'انحذفت الرسالة', function () { removeMsg(m.id); }); }, true]);
          if (canMod) {
            items.push(null, 'كتم ' + m.author.name);
            MUTES.forEach(function (mu) { items.push([mu[1], function () { act(window.AGPAuth.teamChatMute(team.customId, m.author.customId, mu[0]), 'انكتم ' + m.author.name); }]); });
            items.push(null, ['طرد من الفريق', function () {
              if (!window.confirm('تطرد ' + m.author.name + ' من الفريق؟ يطلع من الشات ويقدر ينضم مرة ثانية.')) return;
              act(window.AGPAuth.teamChatKick(team.customId, m.author.customId), 'انطرد ' + m.author.name, function () { S.team = null; });
            }, true]);
          }
          openMenu(btn, items);
        });
      }
      return h('div', { class: 'pf-msg-row' + (m.mine ? ' mine' : ''), 'data-id': String(m.id) }, [
        m.mine ? null : avatarEl(m.author),
        h('div', { class: 'pf-bubble' }, [
          m.mine ? null : h('div', { class: 'pf-bubble-who' }, [h('bdi', { text: m.author.name }), ROLE_LABEL[m.author.role] ? h('span', { class: 'pf-crole pf-crole-' + m.author.role, text: ROLE_LABEL[m.author.role] }) : null]),
          h('div', { class: 'pf-bubble-t', dir: 'auto', text: m.body }),
          h('div', { class: 'pf-bubble-at', text: chatTime(m.at) })
        ]),
        actions
      ]);
    }
    function removeMsg(id) { var el = feed.querySelector('[data-id="' + id + '"]'); if (el) el.remove(); delete st.ids[id]; if (!feed.querySelector('.pf-msg-row')) feed.appendChild(emptyNote('ما فيه رسائل للحين. ابدأ السالفة!')); }
    function addMsgs(list, forceScroll) {
      var stick = forceScroll || nearBottom();
      var empty = feed.querySelector('.pf-empty, .pf-skel-row'); if (empty && list.length) empty.remove();
      list.forEach(function (m) { if (st.ids[m.id]) return; st.ids[m.id] = true; feed.appendChild(msgRow(m)); st.lastId = Math.max(st.lastId, m.id); });
      if (stick) feed.scrollTop = feed.scrollHeight;
    }
    function applyMeta(r) {
      if (r.myRole !== st.role) {
        st.role = r.myRole;
        roleSlot.innerHTML = '';
        roleSlot.appendChild(ROLE_LABEL[st.role] ? pill(ROLE_LABEL[st.role], st.role === 'owner' ? 'ok' : 'warn') : h('div', { class: 'pf-lrow-s', text: 'عضو' }));
        manage.hidden = !(st.role === 'owner' || st.role === 'mod');
      }
      st.muted = r.muted;
      muteNote.hidden = !r.muted;
      muteNote.textContent = r.muted ? muteText(r.muted) + '، ما تقدر تكتب بالشات.' : '';
      input.disabled = send.disabled = !!r.muted;
    }
    function load(first) {
      return window.AGPAuth.teamChat(team.customId, first ? 0 : st.lastId, first ? 0 : st.since).then(function (r) {
        if (!r || !r.success) {
          if (r && (r.error === 'not_member' || r.error === 'team_not_found')) { stopPoll(); feed.innerHTML = ''; feed.appendChild(emptyNote('ما عدت عضو بهالفريق.')); input.disabled = send.disabled = true; }
          return;
        }
        st.since = r.now;
        applyMeta(r);
        if (first) { feed.innerHTML = ''; st.ids = {}; if (!r.messages.length) feed.appendChild(emptyNote('ما فيه رسائل للحين. ابدأ السالفة!')); }
        (r.removed || []).forEach(removeMsg);
        addMsgs(r.messages, first);
        if (first && S.comm && S.comm.teamUnread) refreshCommunity();
        return (r.messages || []).length > 0 || (r.removed || []).length > 0;
      }).catch(function () {});
    }
    function reloadAll() { load(true); }
    function act(promise, ok, after) {
      promise.then(function (r) { if (r && r.success) { showToast(ok); if (after) after(); load(false); } else showToast(commErr(r), true); }).catch(function () { showToast(commErr(null), true); });
    }
    function doSend() {
      var text = input.value.trim();
      if (!text || send.disabled) return;
      send.disabled = true;
      window.AGPAuth.teamChatSend(team.customId, text).then(function (r) {
        send.disabled = !!st.muted;
        if (r && r.success) { input.value = ''; autoGrow(); addMsgs([r.message], true); input.focus(); pollSoon(); }
        else { showToast(commErr(r), true); if (r && r.error === 'muted') load(false); }
      }).catch(function () { send.disabled = false; });
    }
    function autoGrow() { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; }
    send.addEventListener('click', doSend);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); doSend(); } });
    input.addEventListener('input', autoGrow);
    load(true);
    startPoll(box, function () { return load(false); });
    return box;
  }

  /** أعضاء الفريق للإشراف: مشرفين، كتم/فك، طرد. */
  function openMembersSheet(team, myRole, onChange) {
    var sheet = openSheet('الأعضاء والمشرفين', myRole === 'owner' ? 'أضف مشرفين يساعدونك بالشات: يحذفون الرسائل ويكتمون ويطردون الأعضاء.' : 'المشرف يقدر يكتم ويطرد الأعضاء (مو المشرفين).');
    var filter = h('input', { type: 'search', class: 'pf-input pf-input-sm', placeholder: 'ابحث بالاسم أو اليوزر', 'aria-label': 'ابحث بالأعضاء' });
    var list = h('div', { class: 'pf-list pf-list-scroll' }, [h('div', { class: 'pf-skel-row' })]);
    sheet.body.appendChild(filter);
    sheet.body.appendChild(list);
    var members = [];
    function load() {
      window.AGPAuth.teamChatMembers(team.customId).then(function (r) {
        if (!r || !r.success) { list.innerHTML = ''; list.appendChild(emptyNote(commErr(r))); return; }
        members = r.members; paint();
      });
    }
    function run(promise, ok) {
      promise.then(function (r) { if (r && r.success) { showToast(ok); load(); if (onChange) onChange(); } else showToast(commErr(r), true); });
    }
    function paint() {
      var q = filter.value.trim().replace(/^@/, '').toLowerCase();
      list.innerHTML = '';
      var shown = members.filter(function (m) { return !q || (m.name || '').toLowerCase().indexOf(q) > -1 || (m.tiktok || '').toLowerCase().indexOf(q) > -1; });
      if (!shown.length) { list.appendChild(emptyNote(members.length ? 'ما فيه نتائج.' : 'فريقك فاضي للحين.')); return; }
      shown.forEach(function (m) {
        var canMod = myRole === 'owner' || m.role === 'member';
        var items = [];
        if (myRole === 'owner') items.push(m.role === 'mod'
          ? ['شيل الإشراف', function () { run(window.AGPAuth.setTeamModerator(m.customId, false), 'انشال الإشراف من ' + m.name); }]
          : ['خلّه مشرف', function () { run(window.AGPAuth.setTeamModerator(m.customId, true), 'صار ' + m.name + ' مشرف'); }]);
        if (canMod) {
          if (m.muted) items.push(['فك الكتم', function () { run(window.AGPAuth.teamChatUnmute(team.customId, m.customId), 'انفك كتم ' + m.name); }]);
          items.push(null, 'كتم');
          MUTES.forEach(function (mu) { items.push([mu[1], function () { run(window.AGPAuth.teamChatMute(team.customId, m.customId, mu[0]), 'انكتم ' + m.name); }]); });
          items.push(null, ['طرد من الفريق', function () {
            if (!window.confirm('تطرد ' + m.name + ' من الفريق؟')) return;
            S.team = null; run(window.AGPAuth.teamChatKick(team.customId, m.customId), 'انطرد ' + m.name);
          }, true]);
        }
        list.appendChild(h('div', { class: 'pf-lrow' }, [
          avatarEl(m),
          h('div', { class: 'pf-lrow-txt' }, [
            h('div', { class: 'pf-lrow-t' }, [h('bdi', { text: m.name }), m.role === 'mod' ? h('span', { class: 'pf-crole pf-crole-mod', text: 'مشرف' }) : null]),
            metaLine([m.tiktok ? '@' + m.tiktok : null, '#' + m.customId, muteText(m.muted) || null])
          ]),
          items.length ? moreBtn('خيارات ' + m.name, function (btn) { openMenu(btn, items); }) : null
        ]));
      });
    }
    filter.addEventListener('input', paint);
    load();
  }

  /* ---------- تبويب الأصدقاء: إضافة، طلبات، قائمة، ومحادثة خاصة */
  function renderFriends(p) {
    var wrap = h('div', { class: 'pf-content-body' });
    if (S.dmWith) { wrap.appendChild(dmView(S.dmWith, function () { S.dmWith = null; var n = renderFriends(p); wrap.replaceWith(n); })); return wrap; }

    var input = h('input', { type: 'search', class: 'pf-input', placeholder: 'الـID أو يوزر تيك توك', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'أضف صديق' });
    var results = h('div', { class: 'pf-list' });
    var myId = h('button', { type: 'button', class: 'pf-chipbtn num', title: 'نسخ الـID' }, ['#' + p.custom_id, icon('copy')]);
    myId.addEventListener('click', function () { copyText(String(p.custom_id), function () { showToast('انسخ الـID'); }); });
    wrap.appendChild(panel('أضف صديق', h('span', { class: 'pf-panel-sub' }, ['الـID حقك ', myId]), [h('div', { class: 'pf-searchbox' }, [icon('search'), input]), results]));
    var incomingBox = h('div');
    var friendsList = h('div', { class: 'pf-list' }, [h('div', { class: 'pf-skel-row' })]);
    var friendsCount = h('span', { class: 'pf-panel-sub num' });
    var extra = h('div');
    wrap.appendChild(incomingBox);
    wrap.appendChild(panel('أصدقائي', friendsCount, [friendsList]));
    wrap.appendChild(extra);

    function rerender() { var n = renderFriends(p); wrap.replaceWith(n); }
    function action(name, cid, ok) {
      return window.AGPAuth.friendAction(name, cid).then(function (r) {
        if (r && r.success) { if (ok) showToast(ok); refreshCommunity(); return r; }
        showToast(commErr(r), true); return null;
      }).catch(function () { showToast(commErr(null), true); return null; });
    }
    function relBtn(u) {
      var map = { none: ['إضافة', 'pf-btn-primary', 'request'], outgoing: ['إلغاء الطلب', 'pf-btn-ghost', 'cancel'], incoming: ['قبول', 'pf-btn-primary', 'accept'],
        blocked: ['فك الحظر', 'pf-btn-ghost', 'unblock'] };
      if (u.relation === 'self') return pill('أنت');
      if (u.relation === 'friend') return h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { S.dmWith = u; rerender(); } }, 'راسله');
      var cfg = map[u.relation] || map.none;
      var b = h('button', { type: 'button', class: 'pf-btn pf-btn-sm ' + cfg[1], text: cfg[0] });
      b.addEventListener('click', function () {
        b.disabled = true;
        action(cfg[2], u.customId).then(function (r) {
          b.disabled = false;
          if (!r) return;
          u.relation = r.status || 'none';
          showToast(u.relation === 'outgoing' ? 'انرسل طلب الصداقة لـ' + u.name : u.relation === 'friend' ? 'صرتوا أصدقاء' : 'تم');
          b.replaceWith(relBtn(u));
          if (u.relation === 'friend') loadLists();
        });
      });
      return b;
    }
    function userRow(u, right, sub) {
      return h('div', { class: 'pf-lrow' }, [avatarEl(u), h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t' }, [h('bdi', { text: u.name })]), sub || metaLine([u.tiktok ? '@' + u.tiktok : null, '#' + u.customId])]), right]);
    }

    var timer = null, seq = 0;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var qv = input.value.trim();
      if (qv.replace(/^[@#]/, '').length < 2) { results.innerHTML = ''; return; }
      timer = setTimeout(function () {
        var my = ++seq;
        window.AGPAuth.friendsSearch(qv).then(function (r) {
          if (my !== seq) return;
          results.innerHTML = '';
          var list = (r && r.results) || [];
          if (!list.length) { results.appendChild(emptyNote('ما لقينا أحد بهالـID أو اليوزر.')); return; }
          list.forEach(function (u) { results.appendChild(userRow(u, relBtn(u))); });
        });
      }, 300);
    });

    function loadLists() {
      window.AGPAuth.friendsList().then(function (r) {
        if (!r || !r.success) { friendsList.innerHTML = ''; friendsList.appendChild(emptyNote('تعذّر تحميل الأصدقاء.')); return; }
        // طلبات واردة
        incomingBox.innerHTML = '';
        if (r.incoming.length) {
          incomingBox.appendChild(panel('طلبات صداقة', h('span', { class: 'pf-panel-sub num', text: String(r.incoming.length) }), [h('div', { class: 'pf-list' }, r.incoming.map(function (u) {
            var yes = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', text: 'قبول', onclick: function () { yes.disabled = true; action('accept', u.customId, 'صرتوا أصدقاء مع ' + u.name).then(function () { loadLists(); }); } });
            var no = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', text: 'رفض', onclick: function () { no.disabled = true; action('decline', u.customId).then(function () { loadLists(); }); } });
            return userRow(u, h('div', { class: 'pf-row-btns' }, [yes, no]));
          }))], 'pf-panel-hl'));
        }
        // الأصدقاء
        friendsCount.textContent = r.friends.length ? plural(r.friends.length, 'صديق', 'صديق') : '';
        friendsList.innerHTML = '';
        if (!r.friends.length) friendsList.appendChild(emptyNote('ما عندك أصدقاء للحين. أضفهم بالـID أو يوزر تيك توك.'));
        r.friends.forEach(function (u) {
          var sub = u.last ? h('div', { class: 'pf-lrow-s pf-last' }, [u.last.mine ? 'أنت: ' : '', h('bdi', { text: u.last.body })]) : metaLine([u.tiktok ? '@' + u.tiktok : null, '#' + u.customId]);
          var menu = moreBtn('خيارات ' + u.name, function (btn) {
            openMenu(btn, [
              ['حذف من الأصدقاء', function () { if (window.confirm('تحذف ' + u.name + ' من أصدقائك؟')) action('remove', u.customId, 'انحذف من أصدقائك').then(loadLists); }],
              ['حظر', function () { if (window.confirm('تحظر ' + u.name + '؟ ينحذف من أصدقائك وما يقدر يراسلك أو يرسل لك طلب.')) action('block', u.customId, 'انحظر ' + u.name).then(loadLists); }, true]
            ]);
          });
          var row = userRow(u, h('div', { class: 'pf-row-btns' }, [u.unread ? h('span', { class: 'pf-side-count num', text: String(u.unread) }) : null, menu]), sub);
          row.classList.add('pf-lrow-click');
          row.setAttribute('tabindex', '0');
          row.setAttribute('role', 'button');
          row.setAttribute('aria-label', 'محادثة ' + u.name);
          function open(e) { if (e.target.closest('.pf-menu-anchor, .pf-menu')) return; S.dmWith = u; rerender(); }
          row.addEventListener('click', open);
          row.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(e); });
          friendsList.appendChild(row);
        });
        // المرسلة والمحظورين
        extra.innerHTML = '';
        if (r.outgoing.length || r.blocked.length) {
          var kids = [];
          if (r.outgoing.length) kids.push(h('div', { class: 'pf-side-label', text: 'طلبات أرسلتها' }), h('div', { class: 'pf-list' }, r.outgoing.map(function (u) {
            return userRow(u, h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', text: 'إلغاء', onclick: function () { action('cancel', u.customId, 'انلغى الطلب').then(loadLists); } }));
          })));
          if (r.blocked.length) kids.push(h('div', { class: 'pf-side-label', text: 'المحظورين' }), h('div', { class: 'pf-list' }, r.blocked.map(function (u) {
            return userRow(u, h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', text: 'فك الحظر', onclick: function () { action('unblock', u.customId, 'انفك الحظر').then(loadLists); } }));
          })));
          extra.appendChild(h('details', { class: 'pf-more' }, [h('summary', { text: 'الطلبات المرسلة والمحظورين (' + (r.outgoing.length + r.blocked.length) + ')' })].concat(kids)));
        }
      }).catch(function () {});
    }
    loadLists();
    return wrap;
  }

  /** محادثة خاصة مع صديق. */
  function dmView(friend, onBack) {
    var st = { lastId: 0, ids: {} };
    var feed = h('div', { class: 'pf-chat-feed', role: 'log', 'aria-live': 'polite', 'aria-label': 'المحادثة' }, [h('div', { class: 'pf-skel-row' })]);
    var input = h('textarea', { class: 'pf-input pf-chat-input', rows: '1', maxlength: '500', placeholder: 'اكتب رسالة…', 'aria-label': 'رسالتك' });
    var send = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-chat-send', text: 'إرسال' });
    var back = h('button', { type: 'button', class: 'pf-btn pf-btn-ghost pf-btn-sm', onclick: function () { stopPoll(); onBack(); } }, '→ رجوع');
    var box = h('div', { class: 'pf-panel pf-chat' }, [
      h('div', { class: 'pf-chat-head' }, [back, avatarEl(friend), h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t' }, [h('bdi', { text: friend.name })]), metaLine([friend.tiktok ? '@' + friend.tiktok : null, '#' + friend.customId])])]),
      feed,
      h('div', { class: 'pf-chat-compose' }, [input, send])
    ]);
    function row(m) {
      return h('div', { class: 'pf-msg-row' + (m.mine ? ' mine' : ''), 'data-id': String(m.id) }, [
        h('div', { class: 'pf-bubble' }, [h('div', { class: 'pf-bubble-t', dir: 'auto', text: m.body }), h('div', { class: 'pf-bubble-at', text: chatTime(m.at) })])
      ]);
    }
    function setSeen(id) {
      Array.prototype.forEach.call(feed.querySelectorAll('.pf-seen'), function (x) { x.remove(); });
      var el = id && feed.querySelector('[data-id="' + id + '"] .pf-bubble-at');
      if (el) el.appendChild(h('span', { class: 'pf-seen', text: ' · شافها' }));
    }
    function add(list, force) {
      var stick = force || feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
      var empty = feed.querySelector('.pf-empty, .pf-skel-row'); if (empty && list.length) empty.remove();
      list.forEach(function (m) { if (st.ids[m.id]) return; st.ids[m.id] = true; feed.appendChild(row(m)); st.lastId = Math.max(st.lastId, m.id); });
      if (stick) feed.scrollTop = feed.scrollHeight;
    }
    function load(first) {
      return window.AGPAuth.friendChat(friend.customId, first ? 0 : st.lastId).then(function (r) {
        if (!r || !r.success) {
          if (r && r.error === 'not_friends') { stopPoll(); feed.innerHTML = ''; feed.appendChild(emptyNote('ما عدتوا أصدقاء، فالمحادثة مقفلة.')); input.disabled = send.disabled = true; }
          return;
        }
        if (first) { feed.innerHTML = ''; if (!r.messages.length) feed.appendChild(emptyNote('ابدأ المحادثة مع ' + friend.name + '.')); }
        add(r.messages, first);
        setSeen(r.seenUpTo);
        if (first) refreshCommunity();
        return (r.messages || []).length > 0;
      }).catch(function () {});
    }
    function doSend() {
      var text = input.value.trim();
      if (!text || send.disabled) return;
      send.disabled = true;
      window.AGPAuth.friendChatSend(friend.customId, text).then(function (r) {
        send.disabled = false;
        if (r && r.success) { input.value = ''; input.style.height = 'auto'; add([r.message], true); input.focus(); pollSoon(); }
        else showToast(commErr(r), true);
      }).catch(function () { send.disabled = false; });
    }
    send.addEventListener('click', doSend);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); doSend(); } });
    input.addEventListener('input', function () { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; });
    load(true);
    startPoll(box, function () { return load(false); });
    return box;
  }

  /* ---------- ابحث عن ستريمر (للكل) + فرقي */
  function renderTeams(body) {
    var input = h('input', { id: 'pfTeamSearch', type: 'search', class: 'pf-input', placeholder: 'الـID أو يوزر تيك توك', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'ابحث عن ستريمر' });
    var results = h('div', { class: 'pf-list' });
    var mineList = h('div', { class: 'pf-list' }, [h('div', { class: 'pf-skel-row' })]);
    body.appendChild(panel(null, null, [h('div', { class: 'pf-searchbox' }, [icon('search'), input]), results]));
    body.appendChild(panel('فرقي', null, [mineList]));

    function joinBtn(st, onDone) {
      var joined = st.joined;
      var b = h('button', { type: 'button', class: 'pf-btn pf-btn-sm ' + (joined ? 'pf-btn-ghost' : 'pf-btn-primary'), text: joined ? 'اطلع' : 'انضم' });
      b.addEventListener('click', function () {
        b.disabled = true;
        var fn = joined ? window.AGPAuth.teamLeave : window.AGPAuth.teamJoin;
        fn(st.customId).then(function (r) {
          b.disabled = false;
          if (r && r.success) {
            joined = !joined; st.joined = joined;
            b.textContent = joined ? 'اطلع' : 'انضم';
            b.className = 'pf-btn pf-btn-sm ' + (joined ? 'pf-btn-ghost' : 'pf-btn-primary');
            showToast(joined ? 'انضميت لفريق ' + st.name : 'طلعت من فريق ' + st.name);
            S.team = null; if (onDone) onDone();
          } else showToast('تعذّر التنفيذ، حاول مرة ثانية.', true);
        }).catch(function () { b.disabled = false; });
      });
      return b;
    }
    function stRow(st, onDone) {
      return h('div', { class: 'pf-lrow' }, [
        avatarEl(st),
        h('div', { class: 'pf-lrow-txt' }, [
          h('div', { class: 'pf-lrow-t', text: st.name }),
          metaLine([st.tiktok ? '@' + st.tiktok : null, '#' + st.customId, st.members != null ? plural(st.members, 'عضو', 'عضو') : null])
        ]),
        st.self ? pill('أنت') : joinBtn(st, onDone)
      ]);
    }
    function paintMine() {
      loadTeam().then(function (t) {
        mineList.innerHTML = '';
        var teams = t.teams || [];
        if (!teams.length) { mineList.appendChild(emptyNote('ما انضميت لأي فريق. ابحث عن الستريمر اللي تتابعه وانضم لفريقه.')); return; }
        teams.forEach(function (st) { st.joined = true; mineList.appendChild(stRow(st, paintMine)); });
      });
    }
    var timer = null, seq = 0;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var q = input.value.trim();
      if (q.replace(/^[@#]/, '').length < 2) { results.innerHTML = ''; return; }
      timer = setTimeout(function () {
        var my = ++seq;
        window.AGPAuth.teamSearch(q).then(function (r) {
          if (my !== seq) return;
          results.innerHTML = '';
          var list = (r && r.success && r.results) || [];
          if (!list.length) { results.appendChild(emptyNote('ما لقينا ستريمر بهذا الـID أو اليوزر.')); return; }
          list.forEach(function (st) { results.appendChild(stRow(st, paintMine)); });
        }).catch(function () {});
      }, 300);
    });
    paintMine();
  }

  /* ---------- التحكم عن بعد: بثّي + البثوث اللي أتحكم فيها بقسم واحد */
  function renderRemote(body, p) {
    var RC = window.AymanGamesPlatform && window.AymanGamesPlatform.remoteControl;
    if (isStreamerAccount(p) && RC) {
      var state = h('span', { class: 'pf-pill' });
      var btn = h('button', { type: 'button', class: 'pf-btn pf-btn-primary pf-btn-sm', 'data-rc-btn': '1', onclick: function () { RC.openPanel(); } });
      var paint = function () {
        var on = RC.isEnabled();
        state.textContent = on ? 'مفعّل' : 'متوقف';
        state.className = 'pf-pill' + (on ? ' ok' : '');
        btn.textContent = on ? 'إدارة' : 'تفعيل';
      };
      paint();
      if (RC.loadConfig) RC.loadConfig().then(paint, paint);
      paintRemote = paint;
      body.appendChild(panel('بثّي', state, [
        h('div', { class: 'pf-lrow pf-lrow-plain' }, [
          h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-s', text: 'تضيف يوزر تيك توك لأشخاص يشغّلون ألعابك من جوالهم أو بأوامر الشات.' })]),
          btn
        ])
      ]));
    }
    if (S.remoteAccess.length) {
      body.appendChild(panel('بثوث تتحكم فيها', null, [h('div', { class: 'pf-list' }, S.remoteAccess.map(function (st) {
        return h('div', { class: 'pf-lrow' }, [
          avatarEl(st),
          h('div', { class: 'pf-lrow-txt' }, [h('div', { class: 'pf-lrow-t', text: st.name || 'ستريمر' })]),
          h('a', { href: 'control.html?s=' + encodeURIComponent(st.id), class: 'pf-btn pf-btn-primary pf-btn-sm' }, 'افتح')
        ]);
      }))]));
    }
  }
  var paintRemote = null;
  window.addEventListener('agp:remote-control-changed', function () { if (paintRemote && document.querySelector('[data-rc-btn]')) paintRemote(); });

  function renderSoon(body) {
    body.appendChild(panel(null, null, [h('div', { class: 'pf-kvs' }, [
      ['شاشات البث', 'أليرتات وتوب وأهداف لـOBS وLIVE Studio'],
      ['صورة ستوري لآخر بث', 'الداعمين والمتفاعلين بصورة وحدة'],
      ['تحليلات الجمهور', 'مين يتفاعل معك أكثر، ومتى'],
      ['البث القادم', 'تعلن عن بثك الجاي لفريقك'],
      ['إنجازات الستريمر', 'شارات تنفتح مع نشاطك']
    ].map(function (c) {
      return h('div', { class: 'pf-kv pf-kv-2' }, [
        h('div', null, [h('div', { class: 'pf-kv-title', text: c[0] }), h('div', { class: 'pf-kv-k', text: c[1] })]),
        pill('قريباً')
      ]);
    }))]));
  }

  function renderPermissions(body) {
    body.appendChild(panel(null, null, [h('div', { class: 'pf-lrow pf-lrow-plain' }, [
      h('div', { class: 'pf-lrow-txt' }, [
        h('div', { class: 'pf-lrow-t', text: 'رفع التصاميم' }),
        h('div', { class: 'pf-lrow-s', text: 'ارفع إطارات وبطاقات إقصاء وفوز. تطلع بالموقع بعد موافقة الأدمن، وبعدها تولّد لها أكواد استرداد.' })
      ]),
      h('a', { href: 'admin-designs.html', class: 'pf-btn pf-btn-primary pf-btn-sm' }, 'فتح')
    ])]));
  }

  function renderSupport(body) {
    body.appendChild(panel(null, null, [h('div', { class: 'pf-lrow pf-lrow-plain' }, [
      h('div', { class: 'pf-lrow-txt' }, [
        h('div', { class: 'pf-lrow-t', text: 'تذاكر الدعم' }),
        h('div', { class: 'pf-lrow-s', text: S.unread > 0 ? ('عندك ' + plural(S.unread, 'رد جديد', 'ردود جديدة') + ' من فريق الدعم.') : 'تابع تذاكرك أو افتح تذكرة جديدة.' })
      ]),
      h('a', { href: 'support-tickets.html?tab=list', class: 'pf-btn pf-btn-primary pf-btn-sm' }, 'فتح')
    ])]));
  }

  /* ===================================================== تعديل الملف */
  // نافذة واحدة لتغيير الصورة والاسم واسم المستخدم — نفس المنطق السابق:
  // قص مربع وضغط تحت حد الخادم (~85KB)، الاسم ≤ 40، اسم المستخدم 3–30
  // حرف/رقم/_/. ومرة كل 7 أيام (auth-service.updateUsername).
  var EDIT_NAME_MAX = 40;
  var EDIT_USER_MIN = 3, EDIT_USER_MAX = 30;
  var EDIT_USER_RE = /^[\p{L}\p{N}_.]+$/u;
  var AVATAR_MAX_LEN = 80 * 1024;
  var editState = { pendingAvatar: null, busy: false };

  function editErrorText(code) {
    var map = {
      empty_display_name: 'الاسم ما يصير يكون فاضي.',
      display_name_too_long: 'الاسم أطول من ' + EDIT_NAME_MAX + ' حرف.',
      image_too_large: 'الصورة كبيرة جداً، جرّب صورة ثانية.',
      invalid_image_format: 'نوع الصورة غير مدعوم (PNG أو JPG أو WEBP).',
      empty_image: 'اختر صورة أولاً.',
      username_too_short: 'اسم المستخدم لازم ' + EDIT_USER_MIN + ' خانات على الأقل.',
      username_too_long: 'اسم المستخدم أطول من ' + EDIT_USER_MAX + ' خانة.',
      username_invalid_chars: 'اسم المستخدم: حروف وأرقام و _ و . فقط، بدون مسافات أو @.',
      username_taken: 'اسم المستخدم هذا مأخوذ، جرّب اسم ثاني.'
    };
    if (code && code.error === 'username_change_cooldown') return cooldownText(code.nextChangeAt);
    return map[code] || 'حصل خطأ، جرّب مرة ثانية.';
  }
  function cooldownText(nextAt) {
    var ms = (Number(nextAt) || 0) - Date.now();
    if (ms <= 0) return 'تقدر تغيّر اسم المستخدم الحين.';
    var days = Math.floor(ms / 86400000), hours = Math.ceil((ms % 86400000) / 3600000);
    if (hours === 24) { days += 1; hours = 0; }
    var parts = [];
    if (days) parts.push(days === 1 ? 'يوم' : days === 2 ? 'يومين' : days + ' أيام');
    if (hours) parts.push(hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتين' : hours + ' ساعات');
    return 'تقدر تغيّر اسم المستخدم مرة كل 7 أيام، باقي ' + (parts.join(' و ') || 'أقل من ساعة') + '.';
  }

  function processAvatarFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) { reject('invalid_image_format'); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject('invalid_image_format'); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject('invalid_image_format'); };
        img.onload = function () {
          var side = Math.min(img.width, img.height);
          var sx = (img.width - side) / 2, sy = (img.height - side) / 2;
          var sizes = [320, 256, 200, 160];
          for (var si = 0; si < sizes.length; si++) {
            var out = Math.min(sizes[si], side);
            var canvas = document.createElement('canvas');
            canvas.width = out; canvas.height = out;
            var ctx = canvas.getContext('2d');
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);
            for (var q = 0.9; q >= 0.5; q -= 0.1) {
              var url = canvas.toDataURL('image/jpeg', q);
              if (url.length <= AVATAR_MAX_LEN) { resolve(url); return; }
            }
          }
          reject('image_too_large');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function closeEditModal() {
    var ov = document.querySelector('.agp-ed-overlay');
    if (!ov || editState.busy) return;
    ov.classList.remove('open');
    document.removeEventListener('keydown', editKeyHandler);
    setTimeout(function () { ov.remove(); }, 200);
    document.body.style.overflow = '';
  }
  function editKeyHandler(e) { if (e.key === 'Escape') closeEditModal(); }

  function openEditModal(focus) {
    var p = S.p;
    if (!p || !S.owner || document.querySelector('.agp-ed-overlay')) return;
    editState.pendingAvatar = null;
    var currentName = p.display_name || p.username || '';
    var currentAvatar = p.avatar_image_base64 || '';
    var currentUser = p.username || '';

    var ov = document.createElement('div');
    ov.className = 'agp-ed-overlay';
    ov.innerHTML =
      '<div class="agp-ed-sheet" role="dialog" aria-modal="true" aria-label="تعديل الملف">' +
        '<div class="agp-ed-head"><span class="agp-ed-title">تعديل الملف</span><button type="button" class="agp-ed-x" aria-label="إغلاق">×</button></div>' +
        '<div class="agp-ed-photo">' +
          '<div class="agp-ed-avatar" title="اضغط أو اسحب صورة هنا"><div class="agp-ed-avatar-in"></div></div>' +
          '<div class="agp-ed-photo-btns"><button type="button" class="agp-ed-btn" data-pick>تغيير الصورة</button><button type="button" class="agp-ed-btn ghost" data-undo style="display:none">تراجع عن الصورة</button></div>' +
          '<div class="agp-ed-hint">PNG أو JPG أو WEBP، نقصّها ونضغطها تلقائياً</div>' +
        '</div>' +
        '<div class="agp-ed-field">' +
          '<label class="agp-ed-label" for="agp-ed-name"><span>اسم العرض</span><span class="agp-ed-count"></span></label>' +
          '<input id="agp-ed-name" class="agp-ed-input" type="text" autocomplete="off" maxlength="' + (EDIT_NAME_MAX + 20) + '">' +
        '</div>' +
        '<div class="agp-ed-field">' +
          '<label class="agp-ed-label" for="agp-ed-user"><span>اسم المستخدم (للدخول)</span><span class="agp-ed-count" data-user-count></span></label>' +
          '<input id="agp-ed-user" class="agp-ed-input" type="text" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="' + (EDIT_USER_MAX + 10) + '">' +
          '<div class="agp-ed-hint" style="margin-top:6px;text-align:start">حروف وأرقام و _ و . فقط · مرة كل 7 أيام · تسجّل دخولك فيه بعد التغيير</div>' +
        '</div>' +
        '<div class="agp-ed-msg" aria-live="polite"></div>' +
        '<div class="agp-ed-actions"><button type="button" class="agp-ed-btn primary" data-save>حفظ التغييرات</button><button type="button" class="agp-ed-btn ghost" data-cancel>إلغاء</button></div>' +
        '<input type="file" accept="image/png,image/jpeg,image/webp" style="display:none" data-file>' +
      '</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';

    var sheet = ov.querySelector('.agp-ed-sheet');
    var avatarWrap = ov.querySelector('.agp-ed-avatar');
    var avatarIn = ov.querySelector('.agp-ed-avatar-in');
    var fileInput = ov.querySelector('[data-file]');
    var undoBtn = ov.querySelector('[data-undo]');
    var nameInput = ov.querySelector('#agp-ed-name');
    var countEl = ov.querySelector('.agp-ed-count');
    var userInput = ov.querySelector('#agp-ed-user');
    var userCountEl = ov.querySelector('[data-user-count]');
    var msgEl = ov.querySelector('.agp-ed-msg');
    var saveBtn = ov.querySelector('[data-save]');

    function renderPreview(src) {
      avatarIn.innerHTML = '';
      if (src) { var im = document.createElement('img'); im.src = src; im.alt = ''; avatarIn.appendChild(im); }
    }
    function setMsg(text, kind) { msgEl.textContent = text || ''; msgEl.className = 'agp-ed-msg' + (kind ? ' ' + kind : ''); }
    function refresh() {
      var len = nameInput.value.trim().length;
      countEl.textContent = len + ' / ' + EDIT_NAME_MAX;
      countEl.classList.toggle('over', len > EDIT_NAME_MAX);
      var nameChanged = nameInput.value.trim() !== currentName;
      var valid = len > 0 && len <= EDIT_NAME_MAX;
      var u = userInput.value.trim().replace(/^@+/, '');
      userCountEl.textContent = u.length + ' / ' + EDIT_USER_MAX;
      var userChanged = u !== currentUser;
      var userValid = u.length >= EDIT_USER_MIN && u.length <= EDIT_USER_MAX && EDIT_USER_RE.test(u);
      userCountEl.classList.toggle('over', userChanged && !userValid);
      saveBtn.disabled = editState.busy || !(editState.pendingAvatar || (nameChanged && valid) || (userChanged && userValid)) || (nameChanged && !valid) || (userChanged && !userValid);
    }
    function handleFile(file) {
      if (!file) return;
      setMsg('جارٍ تجهيز الصورة...');
      processAvatarFile(file).then(function (url) {
        editState.pendingAvatar = url;
        renderPreview(url);
        undoBtn.style.display = '';
        setMsg('');
        refresh();
      }).catch(function (code) { setMsg(editErrorText(code), 'err'); });
    }

    renderPreview(currentAvatar);
    nameInput.value = currentName;
    userInput.value = currentUser;
    refresh();

    avatarWrap.addEventListener('click', function () { fileInput.click(); });
    ov.querySelector('[data-pick]').addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', function () { handleFile(fileInput.files && fileInput.files[0]); fileInput.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { avatarWrap.addEventListener(ev, function (e) { e.preventDefault(); avatarWrap.classList.add('drag'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { avatarWrap.addEventListener(ev, function (e) { e.preventDefault(); avatarWrap.classList.remove('drag'); }); });
    avatarWrap.addEventListener('drop', function (e) { handleFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); });
    undoBtn.addEventListener('click', function () { editState.pendingAvatar = null; renderPreview(currentAvatar); undoBtn.style.display = 'none'; refresh(); });
    nameInput.addEventListener('input', function () { setMsg(''); refresh(); });
    nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !saveBtn.disabled) saveBtn.click(); });
    userInput.addEventListener('input', function () { setMsg(''); refresh(); });
    userInput.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !saveBtn.disabled) saveBtn.click(); });
    ov.querySelector('.agp-ed-x').addEventListener('click', closeEditModal);
    ov.querySelector('[data-cancel]').addEventListener('click', closeEditModal);
    ov.addEventListener('click', function (e) { if (e.target === ov) closeEditModal(); });
    sheet.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('keydown', editKeyHandler);

    saveBtn.addEventListener('click', function () {
      var newName = nameInput.value.trim();
      var nameChanged = newName !== currentName;
      var newUser = userInput.value.trim().replace(/^@+/, '');
      var userChanged = newUser !== currentUser;
      var avatar = editState.pendingAvatar;
      editState.busy = true;
      saveBtn.textContent = 'جارٍ الحفظ...';
      refresh();
      setMsg('');
      var chain = Promise.resolve();
      if (avatar) chain = chain.then(function () {
        return window.AGPAuth.updateAvatarImage(avatar).then(function (r) {
          if (!(r && r.success)) throw (r && r.error) || 'unknown';
          p.avatar_image_base64 = avatar;
          currentAvatar = avatar;
          editState.pendingAvatar = null;
          undoBtn.style.display = 'none';
        });
      });
      if (nameChanged) chain = chain.then(function () {
        return window.AGPAuth.updateDisplayName(newName).then(function (r) {
          if (!(r && r.success)) throw (r && r.error) || 'unknown';
          p.display_name = r.displayName || newName;
          currentName = p.display_name;
        });
      });
      if (userChanged) chain = chain.then(function () {
        return window.AGPAuth.updateUsername(newUser).then(function (r) {
          if (r && r.error === 'username_change_cooldown') throw r;
          if (!(r && r.success)) throw (r && r.error) || 'unknown';
          p.username = r.username || newUser;
          currentUser = p.username;
        });
      });
      chain.then(function () {
        editState.busy = false;
        closeEditModal();
        renderHero();
        go(S.section, { noHash: true });
        showToast('تم حفظ التعديلات');
      }).catch(function (code) {
        editState.busy = false;
        saveBtn.textContent = 'حفظ التغييرات';
        setMsg(editErrorText(code), 'err');
        refresh();
        // اللي انحفظ قبل الخطأ يبان بالصفحة
        renderHero();
      });
    });

    requestAnimationFrame(function () { ov.classList.add('open'); });
    if (focus === 'name') setTimeout(function () { nameInput.focus(); nameInput.select(); }, 120);
    if (focus === 'photo') setTimeout(function () { fileInput.click(); }, 60);
  }

  /* ===================================================== تأكيد الإيميل */
  // رمز 6 أرقام (AGPAuth.sendEmailVerification / verifyEmail). الإيميل
  // المؤكد هو اللي توصله رسائل «نسيت كلمة المرور/الحساب».
  function emailErrorText(r) {
    var err = r && r.error;
    var map = {
      invalid_email: 'تأكد من البريد الإلكتروني.',
      email_taken: 'هذا الإيميل مستخدم بحساب ثاني.',
      already_verified: 'إيميلك مؤكد من قبل.',
      invalid_or_expired_code: 'الرمز غلط أو انتهت صلاحيته.',
      email_send_failed: 'تعذّر إرسال الإيميل، حاول بعد شوي.'
    };
    if (err === 'code_resend_wait') return 'انتظر ' + ((r && r.retryAfter) || 60) + ' ثانية قبل ما تطلب رمز جديد.';
    return map[err] || 'حصل خطأ، جرّب مرة ثانية.';
  }

  function openEmailVerifyModal(currentEmail, onDone) {
    if (document.querySelector('.agp-ed-overlay')) return;
    var ov = document.createElement('div');
    ov.className = 'agp-ed-overlay';
    ov.innerHTML =
      '<div class="agp-ed-sheet" role="dialog" aria-modal="true" aria-label="تأكيد الإيميل">' +
        '<div class="agp-ed-head"><span class="agp-ed-title">تأكيد البريد الإلكتروني</span><button type="button" class="agp-ed-x" aria-label="إغلاق">×</button></div>' +
        '<div class="agp-ed-hint" style="text-align:start;line-height:1.8;margin-top:6px" data-sub></div>' +
        '<div class="agp-ed-field" data-email-f><label class="agp-ed-label" for="agp-ev-email"><span>البريد الإلكتروني</span></label>' +
          '<input id="agp-ev-email" class="agp-ed-input" type="email" dir="ltr" autocomplete="email"></div>' +
        '<div class="agp-ed-field" data-code-f style="display:none"><label class="agp-ed-label" for="agp-ev-code"><span>الرمز اللي وصلك بالإيميل</span></label>' +
          '<input id="agp-ev-code" class="agp-ed-input" type="text" dir="ltr" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="123456"></div>' +
        '<div class="agp-ed-msg" aria-live="polite"></div>' +
        '<div class="agp-ed-actions"><button type="button" class="agp-ed-btn primary" data-go></button><button type="button" class="agp-ed-btn ghost" data-back style="display:none">تغيير الإيميل</button></div>' +
      '</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    var sub = ov.querySelector('[data-sub]'), emailF = ov.querySelector('[data-email-f]'), codeF = ov.querySelector('[data-code-f]');
    var emailIn = ov.querySelector('#agp-ev-email'), codeIn = ov.querySelector('#agp-ev-code');
    var msg = ov.querySelector('.agp-ed-msg'), goBtn = ov.querySelector('[data-go]'), back = ov.querySelector('[data-back]');
    var busy = false, step = 1, sentTo = '';
    function setMsg(t, kind) { msg.textContent = t || ''; msg.className = 'agp-ed-msg' + (kind ? ' ' + kind : ''); }
    function show(n) {
      step = n;
      emailF.style.display = n === 1 ? '' : 'none';
      codeF.style.display = n === 2 ? '' : 'none';
      back.style.display = n === 2 ? '' : 'none';
      goBtn.textContent = n === 1 ? 'أرسل رمز التأكيد' : 'تأكيد';
      sub.textContent = n === 1
        ? 'تأكد إن هذا إيميلك الصحيح (تقدر تغيّره)، ونرسل له رمز من 6 أرقام. بعد التأكيد تقدر تستعيد حسابك عليه لو نسيت بياناته.'
        : 'أرسلنا الرمز إلى ' + sentTo + '، صالح 15 دقيقة. (لو ما لقيته شوف مجلد الرسائل المزعجة)';
      (n === 1 ? emailIn : codeIn).focus();
    }
    function close() { if (busy) return; document.removeEventListener('keydown', onKey); ov.classList.remove('open'); setTimeout(function () { ov.remove(); }, 200); document.body.style.overflow = ''; }
    function onKey(e) { if (e.key === 'Escape') close(); else if (e.key === 'Enter') goBtn.click(); }
    document.addEventListener('keydown', onKey);
    ov.querySelector('.agp-ed-x').addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    back.addEventListener('click', function () { setMsg(''); codeIn.value = ''; show(1); });
    goBtn.addEventListener('click', function () {
      if (busy) return;
      var pr;
      if (step === 1) {
        var em = emailIn.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { setMsg('تأكد من البريد الإلكتروني.', 'err'); return; }
        busy = true; goBtn.disabled = true; setMsg('جارٍ الإرسال...');
        pr = window.AGPAuth.sendEmailVerification(em).then(function (r) {
          if (r && r.success) { sentTo = r.email || em; setMsg(''); show(2); }
          else setMsg(emailErrorText(r), 'err');
        });
      } else {
        var code = codeIn.value.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }).replace(/\D/g, '');
        if (code.length !== 6) { setMsg('الرمز 6 أرقام.', 'err'); return; }
        busy = true; goBtn.disabled = true; setMsg('جارٍ التأكيد...');
        pr = window.AGPAuth.verifyEmail(code).then(function (r) {
          if (r && r.success) { busy = false; close(); showToast('تم تأكيد إيميلك'); if (onDone) onDone(r.email); }
          else setMsg(emailErrorText(r), 'err');
        });
      }
      pr.catch(function () { setMsg('تعذّر الوصول للخادم.', 'err'); }).then(function () { busy = false; goBtn.disabled = false; });
    });
    emailIn.value = currentEmail || '';
    show(1);
    requestAnimationFrame(function () { ov.classList.add('open'); });
  }

  /* ===================================================== رجوع ربط تيك توك */

  // رجوع ربط كيك/تويتش (?kick_link= أو ?twitch_link=)
  function handlePlatformReturn() {
    var params = new URLSearchParams(window.location.search);
    var def = LINK_PLATFORMS.filter(function (d) { return params.get(d.kind + '_link'); })[0];
    if (!def) return;
    var res = params.get(def.kind + '_link');
    var msgMap = {
      success: 'تم ربط حساب ' + def.name + ' بنجاح.',
      cancelled: 'ألغيت عملية الربط.',
      invalid_state: 'انتهت صلاحية محاولة الربط، جرّب مرة ثانية.',
      missing_code: 'حصل خطأ أثناء الربط، جرّب مرة ثانية.',
      token_exchange_failed: 'تعذّر إكمال الربط مع ' + def.name + '، جرّب مرة ثانية.',
      user_info_failed: 'تعذّر جلب بيانات قناتك من ' + def.name + '، جرّب مرة ثانية.',
      already_linked: 'حساب ' + def.name + ' هذا مرتبط بحساب ثاني في الموقع.',
      not_configured: 'ربط ' + def.name + ' غير متاح حالياً.',
      link_failed: 'تعذّر حفظ الربط، جرّب مرة ثانية.'
    };
    var ok = res === 'success';
    showToast(msgMap[res] || 'حصل خطأ غير متوقع.', !ok);
    history.replaceState({}, '', window.location.pathname + '#tiktok');
    if (ok) setTimeout(function () { window.location.reload(); }, 900);
  }

  function handleTikTokReturn() {
    var res = new URLSearchParams(window.location.search).get('tiktok_link');
    if (!res) return;
    var msgMap = {
      success: 'تم ربط حساب تيك توك بنجاح.',
      cancelled: 'ألغيت عملية الربط.',
      invalid_state: 'انتهت صلاحية محاولة الربط، جرّب مرة ثانية.',
      missing_code: 'حصل خطأ أثناء الربط، جرّب مرة ثانية.',
      token_exchange_failed: 'تعذّر إكمال الربط مع تيك توك، جرّب مرة ثانية.',
      user_info_failed: 'تعذّر جلب بيانات حسابك من تيك توك، جرّب مرة ثانية.',
      already_linked: 'حساب التيك توك هذا مرتبط بحساب AGP ثاني بالفعل.',
      link_failed: 'تعذّر حفظ الربط، جرّب مرة ثانية.'
    };
    var ok = res === 'success';
    showToast(msgMap[res] || 'حصل خطأ غير متوقع.', !ok);
    history.replaceState({}, '', window.location.pathname + '#tiktok');
    if (ok) setTimeout(function () { window.location.reload(); }, 900);
  }

  /* ===================================================== التشغيل */

  function showState(kind) {
    var c = $('#pfContent');
    document.body.classList.add('pf-state');
    $('#pfSideNav').innerHTML = '';
    c.innerHTML = '';
    if (kind === 'login') {
      $('#pfName').textContent = 'سجّل دخولك';
      c.appendChild(h('div', { class: 'pf-lock' }, [
        icon('user', 'pf-lock-ic'),
        h('div', { class: 'pf-lock-t', text: 'سجّل دخولك عشان تشوف بروفايلك' }),
        h('div', { class: 'pf-lock-d', text: 'بروفايلك فيه نقاطك ومقتنياتك وأدوات البث.' }),
        h('a', { href: 'login.html', class: 'pf-btn pf-btn-primary' }, 'تسجيل الدخول')
      ]));
    } else {
      $('#pfName').textContent = 'تعذّر تحميل البروفايل';
      c.appendChild(h('div', { class: 'pf-lock' }, [
        icon('clock', 'pf-lock-ic'),
        h('div', { class: 'pf-lock-t', text: kind === 'missing' ? 'البروفايل غير موجود' : 'تعذّر تحميل البروفايل' }),
        h('div', { class: 'pf-lock-d', text: kind === 'missing' ? 'تأكد من الرابط أو الـID.' : 'تأكد من اتصالك وحاول مرة ثانية.' }),
        h('button', { type: 'button', class: 'pf-btn pf-btn-ghost', onclick: function () { location.reload(); } }, 'إعادة المحاولة')
      ]));
    }
  }

  function showRestricted() {
    document.body.classList.add('pf-state');
    $('#pfSideNav').innerHTML = '';
    $('#pfHeroActions').innerHTML = '';
    var chips = $('#pfChips');
    chips.innerHTML = '';
    if (S.p.custom_id) chips.appendChild(h('span', { class: 'pf-chip', text: 'ID #' + S.p.custom_id }));
    var c = $('#pfContent');
    c.innerHTML = '';
    c.appendChild(h('div', { class: 'pf-lock' }, [
      icon('lock', 'pf-lock-ic'),
      h('div', { class: 'pf-lock-t', text: 'تفاصيل البروفايل خاصة بصاحبه' }),
      h('div', { class: 'pf-lock-d', text: 'النقاط والمقتنيات والإحصائيات تطلع لصاحب الحساب بس.' })
    ]));
  }

  function start(p) {
    var me = cachedUser();
    S.p = p;
    S.owner = Boolean(me && me.custom_id && me.custom_id === p.custom_id);
    window.__profileData = p;
    window.__profileIsOwner = S.owner;
    document.body.classList.remove('pf-state', 'pf-loading');
    document.body.classList.toggle('pf-visitor', !S.owner);

    var hash = (location.hash || '').replace('#', '');
    var saved = store('agp_profile_mode');
    S.mode = saved === 'player' || saved === 'streamer' ? saved : (isStreamerAccount(p) ? 'streamer' : 'player');
    var hashSec = findSection(hash);
    if (hashSec && hashSec.mode !== 'both') S.mode = hashSec.mode;

    renderHero();
    // زائر يشوف بروفايل غيره: الخادم يرسل الاسم والـID بس (restricted)
    if (p.restricted && !S.owner) { showRestricted(); return; }
    go(hashSec ? hashSec.id : 'overview', { noHash: !hashSec });
    if (hash === 'win-codes' || hash === 'codes') setTimeout(function () { $('#pfContent').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 150);

    if (!S.owner) return;
    handleTikTokReturn();
    handlePlatformReturn();
    // الحالة الحقيقية من الخادم — النسخة المحفوظة بالمتصفح ممكن تكون قديمة.
    var hadDesign = hasDesignUploads();
    if (window.AGPAuth.refreshUser) window.AGPAuth.refreshUser().then(function (u) {
      // صلاحية انمنحت/انسحبت بعد آخر دخول: «الصلاحيات» تطلع/تختفي على طول.
      if (hasDesignUploads() !== hadDesign) {
        if (hash === 'permissions' && hasDesignUploads()) go('permissions');
        else if (S.section === 'permissions') go('overview', { noHash: true });
        else renderSideNav();
      }
      if (u && u.email_verified === false) { S.emailUnverified = { email: u.email }; go(S.section, { noHash: true }); }
    }).catch(function () {});
    if (typeof window.AGPAuth.supportUnreadCount === 'function') window.AGPAuth.supportUnreadCount().then(function (r) {
      if (r && r.success && r.unread > 0) { S.unread = r.unread; renderSideNav(); if (S.section === 'support') go('support', { noHash: true }); }
    }).catch(function () {});
    if (window.AGPAuth.request) window.AGPAuth.request('/api/remote-control/access').then(function (r) {
      S.remoteAccess = (r && r.success && r.streamers) || [];
      if (S.remoteAccess.length) {
        if (findSection(hash) && findSection(hash).id === 'remote') go('remote'); else renderSideNav();
      }
    }).catch(function () {});
    // تنبيه الاشتراك (قرب الانتهاء/منتهي) — شارة بالقائمة + شريط بالنظرة العامة
    if ((isStreamerAccount(p) || hasFullGameAccess() || hasPhoneRooms()) && typeof window.AGPAuth.getSubscription === 'function') window.AGPAuth.getSubscription().then(function (r) {
      if (r && r.success && setSubAlert(r.subscription) && S.section === 'overview') go('overview', { noHash: true });
    }).catch(function () {});
    // «مجتمعي»: رسائل جديدة وطلبات صداقة — شارة بالقائمة
    refreshCommunity();
    // أكواد ممنوحة ما انستردت — شارة على «أكوادي»
    loadGrants().then(function () { if (pendingGrants() > 0) renderSideNav(); });
    // رصيد عملات أيمن (شارة الهيدر + قسم المحفظة)
    loadWallet();
  }

  function init() {
    wireChrome();
    if (!window.AGPAuth) { showState('error'); return; }
    var params = new URLSearchParams(window.location.search);
    var customId = params.get('id');
    if (!customId) { var c = cachedUser(); if (c && c.custom_id) customId = c.custom_id; }
    if (!customId) { showState('login'); return; }
    window.AGPAuth.getPublicProfile(customId).then(function (result) {
      if (result && result.success && result.profile) start(result.profile);
      else showState(result && result.error === 'not_found' ? 'missing' : 'error');
    }).catch(function () { showState('error'); });
  }

  // أحداث ثابتة بالصفحة: زر الوضع، القائمة الجانبية، الصورة، الخروج، قائمة الجوال
  function wireChrome() {
    document.addEventListener('click', function (e) {
      var modeBtn = e.target.closest('[data-mode]');
      if (modeBtn && S.p) { setMode(modeBtn.getAttribute('data-mode')); return; }
      var secLink = e.target.closest('[data-sec]');
      if (secLink && S.p) { e.preventDefault(); go(secLink.getAttribute('data-sec'), { scroll: !secLink.classList.contains('pf-side-item') }); return; }
      var av = e.target.closest('#pfAvatar.editable');
      if (av) { openEditModal('photo'); return; }
      var out = e.target.closest('[data-logout]');
      if (out) {
        e.preventDefault();
        if (window.AGPAuth && window.AGPAuth.logout) window.AGPAuth.logout().then(function () { window.location.href = './'; }, function () { window.location.href = './'; });
        else window.location.href = './';
        return;
      }
      var burger = e.target.closest('#pfBurger');
      if (burger) {
        var open = document.body.classList.toggle('pf-menu-open');
        burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        return;
      }
      if (document.body.classList.contains('pf-menu-open') && !e.target.closest('.pf-nav')) {
        document.body.classList.remove('pf-menu-open');
        $('#pfBurger').setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.id === 'pfAvatar' && e.target.classList.contains('editable')) { e.preventDefault(); openEditModal('photo'); }
    });
    // أسهم الكيبورد تتنقل بين زرّي الوضع (نمط tablist)
    var sw = $('#pfMode');
    if (sw) sw.addEventListener('keydown', function (e) {
      if (!S.p || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      var next = S.mode === 'player' ? 'streamer' : 'player';
      setMode(next);
      var b = sw.querySelector('[data-mode="' + next + '"]'); if (b) b.focus();
    });
    window.addEventListener('hashchange', function () {
      var id = (location.hash || '').replace('#', '');
      if (S.p && id && id !== S.section && findSection(id)) go(id, { noHash: true });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
