/**
 * نطحة — طبقة الربط مع المنصة (نفس نمط games/elimination-roulette/er-platform.js).
 *
 *  - اللعبة بمكتبة الألعاب (games.html).
 *  - حالة الاتصال بالبث: من الاتصال الموثّق المحفوظ ('agp:agp-stream-connection').
 *  - الشات (الدخول، والأرقام، و«نطح»): AGP.streamConnector + adapters/agp-tiktok-adapter.js ('stream:commentReceived').
 *    الاتصال من صفحة اللعبة نفسها = اللعبة تطلع بـ«البثوث الحالية» (الخادم يقرأ اسمها من
 *    مسار الصفحة — GAME_NAMES بـ backend/websocket/ws-server.js) وتنحسب إحصائيات البث.
 *  - النقاط والإحصائيات: AGPAuth.reportMatchPoints بنهاية كل مباراة (sheep-game.js).
 * يحتاج ملفات js/agp-*.js + الأدابتر + auth/auth-client.js قبله.
 */
(function () {
    'use strict';

    var AGP = window.AymanGamesPlatform || {};
    var STREAM_CONNECTION_STORAGE_KEY = 'agp:agp-stream-connection';
    var ROOT = '../../';

    function readJSON(key, fallback) { try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; } }
    function getSavedConnection() { var d = readJSON(STREAM_CONNECTION_STORAGE_KEY, null); return d && typeof d.username === 'string' && d.username ? d : null; }

    var _connected = false;
    /** يتصل ببث الحساب المربوط (لو فيه اتصال محفوظ). */
    function connect() {
        var saved = getSavedConnection();
        if (_connected || !saved || !AGP.streamConnector) return false;
        _connected = true;
        AGP.streamConnector.connect('tiktok', { username: saved.username });
        return true;
    }
    /** cb(payload) لكل تعليق: { id: 'tiktok:<user>', name, text, isFollower, avatarUrl }. ترجع دالة لإلغاء الاستماع. */
    function onComment(cb) {
        if (!AGP.events || typeof AGP.events.on !== 'function') return function () { };
        return AGP.events.on('stream:commentReceived', function (p) { if (p && typeof p.text === 'string' && p.id) cb(p); });
    }

    /** cb(status) عند تغيّر حالة الاتصال بالبث ('connected' | 'connecting' | 'disconnected' | 'error'). */
    function onStatus(cb) {
        if (!AGP.events || typeof AGP.events.on !== 'function') return function () { };
        return AGP.events.on('stream:statusChanged', function (p) { if (p && p.platform === 'tiktok') cb(p.status); });
    }

    // ---------- الشاشات الموحّدة (docs/SETTINGS_LOBBY_STYLE.md، ونفس منطق ER.frameCard بروليت الإقصاء)
    function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
    /** خلفية المؤثرات: توهّج بنفسجي ونجوم ومربعات (أول عنصر داخل ‎.agps). */
    function fx() {
        function r(a, b) { return a + Math.random() * (b - a); }
        var h = '<i class="g" style="top:-20%;right:-10%;width:900px;height:900px;background:radial-gradient(circle,rgba(124,58,237,.22),transparent 65%)"></i><i class="g" style="top:30%;left:-15%;width:800px;height:800px;background:radial-gradient(circle,rgba(139,92,246,.12),transparent 65%)"></i><i class="g" style="bottom:-30%;left:35%;width:1000px;height:700px;background:radial-gradient(circle,rgba(168,85,247,.1),transparent 65%)"></i>';
        for (var i = 0; i < 90; i++) { var z = i % 9 ? 1.5 : 3; h += '<i style="left:' + r(0, 100).toFixed(1) + '%;top:' + r(0, 100).toFixed(1) + '%;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:rgba(255,255,255,' + r(.12, .35).toFixed(2) + ')"></i>'; }
        [[88, 14, 14, 1], [73, 82, 18, 0], [16, 66, 10, 1], [42, 8, 12, 0]].forEach(function (q) { h += '<i style="left:' + q[0] + '%;top:' + q[1] + '%;width:' + q[2] + 'px;height:' + q[2] + 'px;' + (q[3] ? 'background:rgba(139,92,246,.45)' : 'border:1.5px solid rgba(139,92,246,.35)') + '"></i>'; });
        return el('<div class="sfx" aria-hidden="true">' + h + '</div>');
    }
    var OUT = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>';
    /** نافذة «الخروج؟» */
    function askExit(sub, go) {
        if (document.querySelector('.sexit')) return;
        var back = document.activeElement, d = el('<div class="sexit" role="dialog" aria-modal="true" aria-label="الخروج؟"><div><span class="ic">' + OUT + '</span><b>الخروج؟</b><p>' + esc(sub) + '</p><div class="bs"><button type="button" class="n">إلغاء</button><button type="button" class="y">خروج</button></div></div></div>');
        function shut() { d.classList.add('out'); removeEventListener('keydown', key); setTimeout(function () { d.remove(); }, 260); if (back && back.focus) back.focus({ preventScroll: true }); }
        function key(e) { if (e.key === 'Escape') shut(); }
        d.onclick = function (e) { if (e.target === d || e.target.closest('.n')) shut(); else if (e.target.closest('.y')) go(); };
        addEventListener('keydown', key); document.body.appendChild(d); d.querySelector('.n').focus({ preventScroll: true });
    }

    // بطاقات اللوبي
    var RATIO = 4.96, TAB_W = 26, TAB_H = 46;   // عرض بطاقة الإطار ÷ حجم صورتها، ومقاس لسان الإقصاء
    function rowH(w) { return Math.max(64, Math.round(w * 0.29)); }
    /** عدد البطاقات بالصف: كمبيوتر 4، آيباد (لمس) 3، والأصغر 2 ثم 1. */
    function perRow() { var w = innerWidth; return matchMedia('(pointer: coarse)').matches ? (w >= 1000 ? 3 : w >= 600 ? 2 : 1) : (w >= 1280 ? 4 : w >= 900 ? 3 : w >= 600 ? 2 : 1); }
    var KICK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.6"></circle><path d="M2.5 20c.6-3.6 3.3-5.6 6.5-5.6s5.9 2 6.5 5.6"></path><line x1="16.5" y1="11" x2="22" y2="11"></line></svg>';
    function kickBtn(p) { return '<button type="button" class="lob-kick" data-kick="' + esc(p.id) + '" aria-label="إقصاء ' + esc(p.name) + '" title="إقصاء">' + KICK + '</button>'; }
    function framed(p) { return !!(AGP.playerCard && p.frame && p.frame.imageFilename); }
    /** بطاقة لاعب باللوبي: إطاره من المنصة لو عنده، وإلا الكبسولة. alt: صورة شخصيته لو ما عنده صورة حساب. */
    function lobbyCard(p, alt) {
        var cell = document.createElement('div'); cell.className = 'lob-cell';
        if (!framed(p)) {
            var src = p.avatar || alt || '', ini = Array.from(p.name).find(function (c) { return /[^\s_\d]/.test(c); }) || '';
            cell.innerHTML = '<div class="lob-p" data-er-a="35" data-er-b="35"><div class="lob-pill"><span class="lob-av">' + esc(ini) + (src ? '<img src="' + esc(src) + '" alt="" referrerpolicy="no-referrer">' : '') + '</span><span class="lob-name">' + esc(p.name) + '</span></div>' + kickBtn(p) + '</div>';
            var im = cell.querySelector('img'); if (im) im.onerror = function () { if (alt && im.src !== alt) im.src = alt; else im.remove(); };
            return cell;
        }
        var root = el('<div class="lob-f"><div><div class="c"></div>' + kickBtn(p) + '</div></div>'), box = root.firstChild, card = box.firstChild, tab = box.lastChild, last = 0;
        function fit() {
            var w = Math.floor(root.clientWidth); if (!w || w === last) return; last = w;
            card.innerHTML = AGP.playerCard.renderHtml({ id: p.id, name: p.name, avatarUrl: p.avatar || alt || null, frame: p.frame }, { showFrame: true, fullFrame: true, basePath: ROOT, size: Math.max(20, Math.floor((w - TAB_W) / RATIO)) });
            var plates = card.querySelectorAll('[data-agp-pcard-name="1"]'), H = rowH(w);
            plates.forEach(function (x) { var h = x.clientHeight; if (h) { x.style.fontSize = Math.max(9, Math.min(22, Math.round(h * .65))) + 'px'; x.style.lineHeight = '1.2'; } });
            AGP.playerCard.fitAllNames(root);
            var z = root.getBoundingClientRect().width / root.offsetWidth || 1, b = box.getBoundingClientRect(), c = card.getBoundingClientRect(), r = plates[0] ? plates[0].getBoundingClientRect() : c;   // z: تكبير الشاشات العريضة
            // خط الاسم = مركز لوح الاسم. كم تطلع البطاقة فوقه وتحته يحدد ارتفاع صفها، فما يركب إطار على إطار
            var cy = Math.round((r.top - b.top + r.height / 2) / z);
            root.dataset.erA = Math.round(Math.max(H / 2, cy - (c.top - b.top) / z)); root.dataset.erB = Math.round(Math.max(H / 2, (c.bottom - b.top) / z - cy));
            root.style.height = 'var(--rowh,' + H + 'px)'; box.style.marginTop = 'calc(var(--ra,' + H / 2 + 'px) - ' + cy + 'px)'; box.style.visibility = 'visible';
            tab.style.left = Math.round((c.right - b.left) / z) + 'px'; tab.style.top = cy - TAB_H / 2 + 'px';
            align(cell.parentNode);
        }
        cell.appendChild(root); if (window.ResizeObserver) new ResizeObserver(fit).observe(root); cell.fit = fit;
        return cell;
    }
    /** كل بطاقات الصف على خط واحد، وارتفاع الصف من أطول إطار فيه. */
    function align(grid) {
        if (!grid || !grid.children.length) return;
        var cells = Array.from(grid.children), n = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length);
        for (var i = 0; i < cells.length; i += n) {
            var row = cells.slice(i, i + n), A = 0, B = 0;
            row.forEach(function (c) { var m = c.querySelector('[data-er-a]'); if (m) { A = Math.max(A, +m.dataset.erA); B = Math.max(B, +m.dataset.erB); } });
            if (A) row.forEach(function (c) { c.style.setProperty('--ra', A + 'px'); c.style.setProperty('--rowh', A + B + 'px'); });
        }
    }

    /**
     * صفوف الإعدادات بالتنسيق المعتمد (شاشة الإعدادات + الإعدادات داخل اللعبة).
     * opt.change(key): بعد كل تعديل مكتمل. opt.hint[key](value): شرح متغيّر للصف.
     */
    function settingsGrid(grid, S, start, opt) {
        opt = opt || {}; var ui = { values: Object.assign({}, start) };
        function field(k) { return S.FIELDS.find(function (x) { return x.key === k; }); }
        function control(f) {
            var v = ui.values[f.key], L = ' aria-label="' + esc(f.label) + '"';
            if (f.type === 'text') return '<input class="agps-input" data-k="' + f.key + '" value="' + esc(v) + '" placeholder="' + esc(f.placeholder || '') + '" maxlength="40"' + L + '>';
            if (f.type === 'number') return '<div class="agps-stepper"><button type="button" class="agps-step" data-dec="' + f.key + '" aria-label="إنقاص">−</button><input class="agps-num" type="text" inputmode="numeric" data-n="' + f.key + '" value="' + v + '"' + L + '><button type="button" class="agps-step" data-inc="' + f.key + '" aria-label="زيادة">+</button></div>';
            if (f.type === 'toggle') return '<button type="button" class="agps-switch' + (v ? ' on' : '') + '" role="switch" aria-checked="' + !!v + '" data-t="' + f.key + '"' + L + '><span class="agps-knob"></span></button>';
            return '<div class="agps-seg" role="group"' + L + '>' + f.options.map(function (o, i) { return '<button type="button" data-k="' + f.key + '" data-i="' + i + '" aria-pressed="' + (v === o[0]) + '" class="agps-seg-btn' + (v === o[0] ? ' on' : '') + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
        }
        // الصفوف تتحدّث لحالها، فالكروت ما تعيد حركة الدخول مع كل ضغطة
        var bodies = S.SECTIONS.map(function (sec, i) {
            var c = document.createElement('section'); c.className = 'agps-card'; c.style.cssText = 'grid-column:' + (sec.full ? '1 / -1' : 'auto') + ';animation-delay:' + (i * .07) + 's';
            c.innerHTML = '<div class="agps-card-head"><span class="agps-card-ico" data-t="' + sec.title + '" aria-hidden="true"></span><span class="agps-card-title">' + sec.title + '</span></div><div></div>'; grid.appendChild(c); return c.lastChild;
        });
        ui.render = function () {
            S.SECTIONS.forEach(function (sec, si) {
                bodies[si].innerHTML = S.FIELDS.filter(function (f) { return f.section === sec.n && (!f.showIf || ui.values[f.showIf[0]] === f.showIf[1]); })
                    .map(function (f) { var h = opt.hint && opt.hint[f.key], d = h ? h(ui.values[f.key]) : f.desc; return '<div class="agps-row"><div class="agps-label"><div class="agps-label-text"><span class="agps-name">' + esc(f.label) + '</span>' + (d ? '<span class="agps-hint">' + esc(d) + '</span>' : '') + '</div></div>' + control(f) + '</div>'; }).join('');
            });
        };
        ui.reset = function (v) { ui.values = Object.assign({}, v); ui.render(); };
        function set(k, v) { ui.values[k] = v; if (k === 'startSheep' || k === 'target') ui.values.target = S.sanitize(ui.values).target; if (opt.change) opt.change(k); ui.render(); }   // المطلوب للفوز لازم يزيد عن البداية
        grid.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return; var f, k, at = b.dataset, q = at.i != null ? '[data-k="' + at.k + '"][data-i="' + at.i + '"]' : at.t ? 'button[data-t="' + at.t + '"]' : at.inc ? '[data-inc="' + at.inc + '"]' : '[data-dec="' + at.dec + '"]';
            if (at.i != null) set(at.k, field(at.k).options[+at.i][0]);
            else if (at.t) set(at.t, !ui.values[at.t]);
            else if ((k = at.inc || at.dec)) { f = field(k); set(k, Math.max(f.min, Math.min(f.max, (+ui.values[k] || f.min) + (at.inc ? 1 : -1)))); }
            b = grid.querySelector(q); if (b) b.focus({ preventScroll: true });   // الصف انرسم من جديد: التركيز يبقى مكانه
        });
        grid.addEventListener('input', function (e) { var t = e.target; if (t.dataset.k) ui.values[t.dataset.k] = t.value; if (t.dataset.n) { t.value = t.value.replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/\D/g, ''); ui.values[t.dataset.n] = t.value; } });
        grid.addEventListener('change', function (e) { var t = e.target, k = t.dataset.n; if (k) { ui.values[k] = S.sanitize(ui.values)[k]; t.value = ui.values[k]; } k = k || t.dataset.k; if (k && opt.change) opt.change(k); });
        ui.render(); return ui;
    }

    window.SDPlatform = {
        settingsGrid: settingsGrid,
        esc: esc, fx: fx, askExit: askExit, perRow: perRow, lobbyCard: lobbyCard, alignLobby: align,
        connect: connect, onComment: onComment, onStatus: onStatus, getSavedConnection: getSavedConnection,
        demo: /[?&]demo=1\b/.test(location.search),   // وضع التجربة: بوتات + لوحة التجربة
        libraryUrl: ROOT + 'games.html', settingsUrl: 'index.html', gameUrl: 'game.html'
    };
}());
