/**
 * اكشفها — ربط شاشات اللعبة (.dc.html) بالمنصة.
 *
 * الشاشات الثلاث (index.html الإعدادات، lobby.html اللوبي، game.html
 * المباراة) تشتغل عبر support.js. هذا الملف هو طبقة الربط الوحيدة بينها
 * وبين المنصة (نفس نمط games/draw/dr-platform.js):
 *  - حالة الاتصال بالبث: من الاتصال الموثّق المحفوظ بمكتبة الألعاب
 *    (games.html → localStorage 'agp:agp-stream-connection').
 *  - الشات: AGP.streamConnector + adapters/agp-tiktok-adapter.js
 *    (الحدث 'stream:commentReceived').
 *  - الإعدادات بـ 'ks-settings'، اللاعبين بـ 'ks-roster' ([أسماء])، وبيانات
 *    اللاعبين (id/صورة/إطار) بـ 'ks-players'.
 *  - قراءة الحرف من الشات (KS.parseLetter): الحرف لحاله أو اسمه بكل الطرق
 *    («ر»، «راء»، «را»، «الراء»، «حرف الراء»)، ومطابقته مع خانات الكلمة
 *    بتسامح الإملاء (KS.tileHas): الهمزات والتاء المربوطة والألف المقصورة.
 *  - مطابقة الكلمة كاملة (KS.sameWord) بنفس تسامح KS.norm.
 *  - بطاقة اللاعب صاحب الإطار: KS.frameCard() عبر AGP.playerCard المشترك.
 * يحتاج تحميل ملفات js/agp-*.js + الأدابتر + auth/auth-client.js +
 * js/agp-player-card.js قبله.
 */
(function () {
    'use strict';

    var AGP = window.AymanGamesPlatform || {};
    var STREAM_CONNECTION_STORAGE_KEY = 'agp:agp-stream-connection';

    function readJSON(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
    }
    function writeJSON(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
    }

    function getSavedConnection() {
        var data = readJSON(STREAM_CONNECTION_STORAGE_KEY, null);
        return data && typeof data.username === 'string' && data.username ? data : null;
    }

    // تطبيع النص قبل المقارنة — كلمة الدخول والكلمة كاملة من الشات.
    // التشكيل والتطويل والرموز غير المرئية والترقيم · أ إ آ ٱ ← ا · ة ← ه · ى ← ي · ؤ ← و · ئ ← ي · حذف ء
    // الحروف الفارسية (ی ک ہ) · الأرقام العربية والفارسية · "ال" أول كل كلمة · المسافات · تكرار الحرف.
    function norm(s) {
        // الأرقام العربية/الفارسية تتحول قبل حذف التشكيل (مداها داخل مدى التشكيل ً-ٰ فكانت تنحذف)
        return String(s == null ? '' : s).normalize('NFKC').trim()
            .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
            .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
            .replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[​-‏‪-‮⁦-⁩﻿]/g, '')
            .replace(/[أإآٱٲٳ]/g, 'ا').replace(/[ةۃہە]/g, 'ه')
            .replace(/[ىیېۍ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '').replace(/ک/g, 'ك')
            .toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '')
            .split(/\s+/).map(function (w) { return w.replace(/^ال/, ''); }).join('')
            .replace(/(\p{L})\1+/gu, '$1');
    }

    /**
     * الكلمة كاملة من الشات = كلمة الجولة؟ نفس تسامح norm()، ومعها تجاهل
     * المسافات و«ال» بأي مكان (عبدالله = عبد الله، كرة القدم = كره قدم).
     */
    function squash(s) { return norm(String(s == null ? '' : s).replace(/\s+/g, '')).replace(/ال/g, ''); }
    function sameWord(text, word) {
        var a = norm(text), b = norm(word);
        if (!a || !b) return false;
        return a === b || squash(text) === squash(word);
    }

    // ---- الحروف ----
    // مفتاح الحرف اللي يكتبه اللاعب: الهمزات على الألف ← ا، ئ ؤ ← ء، ة ← ه، ى ← ي.
    function guessKey(ch) {
        if (/[أإآٱ]/.test(ch)) return 'ا';
        if (/[ئؤ]/.test(ch)) return 'ء';
        if (ch === 'ة') return 'ه';
        if (ch === 'ى' || ch === 'ی') return 'ي';
        if (ch === 'ک') return 'ك';
        return ch;
    }
    // كل المفاتيح اللي تكشف خانة الكلمة — «ب» تكشف ب، و«ا» تكشف أ وإ وآ وى،
    // و«ء» تكشف كل حرف فيه همزة، و«ه» أو «ت» تكشف التاء المربوطة.
    var TILE_KEYS = {
        'أ': ['ا', 'ء'], 'إ': ['ا', 'ء'], 'آ': ['ا', 'ء'], 'ٱ': ['ا'],
        'ة': ['ه', 'ت'], 'ى': ['ي', 'ا'], 'ئ': ['ي', 'ء'], 'ؤ': ['و', 'ء']
    };
    function tileHas(tile, key) {
        if (!tile || !key) return false;
        var keys = TILE_KEYS[tile];
        return keys ? keys.indexOf(key) >= 0 : tile === key;
    }
    // مفتاح الخانة الأساسي (للتلميح: يكشف الحرف وكل تكراراته)
    function tileKey(tile) { return TILE_KEYS[tile] ? TILE_KEYS[tile][0] : tile; }
    function isLetter(ch) { return /[ء-ي]/.test(ch); }

    // أسماء الحروف بعد التطبيع الخفيف (بدون همزة، ة ← ه، ى ← ي)
    var LETTER_NAMES = {
        'ا': ['الف', 'اليف'], 'ب': ['با', 'بي'], 'ت': ['تا'], 'ث': ['ثا'], 'ج': ['جيم', 'جم'], 'ح': ['حا'], 'خ': ['خا'],
        'د': ['دال'], 'ذ': ['ذال'], 'ر': ['را', 'ري'], 'ز': ['زاي', 'زين', 'زا', 'زي'], 'س': ['سين'], 'ش': ['شين'],
        'ص': ['صاد'], 'ض': ['ضاد'], 'ط': ['طا'], 'ظ': ['ظا'], 'ع': ['عين'], 'غ': ['غين'], 'ف': ['فا'], 'ق': ['قاف'],
        'ك': ['كاف'], 'ل': ['لام'], 'م': ['ميم'], 'ن': ['نون'], 'ه': ['ها', 'تامربوطه', 'مربوطه', 'تامدوره'],
        'و': ['واو', 'وا'], 'ي': ['يا', 'يي', 'الفمقصوره', 'مقصوره'], 'ء': ['همزه', 'همزا']
    };
    var NAME_TO_LETTER = {};
    Object.keys(LETTER_NAMES).forEach(function (k) { LETTER_NAMES[k].forEach(function (n) { NAME_TO_LETTER[n] = k; }); });

    /**
     * حرف من رسالة الشات أو null. يقبل الحرف لحاله أو اسمه بأي كتابة:
     * «ر»، «ر؟»، «رررر»، «راء»، «را»، «الراء»، «حرف ر»، «حرف الراء»، «تاء مربوطة».
     * يرجع مفتاح الحرف (guessKey) للمطابقة مع tileHas.
     */
    function parseLetter(text) {
        var t = String(text == null ? '' : text).normalize('NFKC').trim()
            .replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[​-‏‪-‮⁦-⁩﻿]/g, '')
            .replace(/[^ء-ي\s]/g, ' ').trim();
        if (!t) return null;
        t = t.replace(/^(حرف|الحرف)\s+/, '').replace(/\s+/g, '');
        if (!t) return null;
        // الحرف لحاله (ولو تكرر «ررر»)
        var chars = Array.from(t);
        if (chars.every(function (c) { return c === chars[0]; }) && chars.length <= 4) return guessKey(chars[0]);
        // اسم الحرف: «باء» ← «با»، «الراء» ← «را»
        var n = t.replace(/[أإآٱ]/g, 'ا').replace(/ء/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ئ]/g, 'ي').replace(/ؤ/g, 'و');
        if (NAME_TO_LETTER[n]) return NAME_TO_LETTER[n];
        if (n.indexOf('ال') === 0 && NAME_TO_LETTER[n.slice(2)]) return NAME_TO_LETTER[n.slice(2)];
        return null;
    }

    /**
     * بطاقة لاعب بإطاره من المنصة (عنصر React يُمرَّر للقالب) — تُرسم عبر
     * AGP.playerCard.renderHtml(showFrame) المشترك مع باقي الألعاب، ويُحسب
     * حجمها من عرض الخانة الفعلي حتى تتوافق مع شبكة بطاقات اللوبي.
     * onKick (اختياري): زر الإقصاء × داخل حدود الإطار نفسه على الطرف
     * الداخلي للوح الاسم (يُقاس موضع اللوح بعد الرسم بكل إطار).
     * ارتفاع البطاقة المؤطّرة ثابت 100px (LOBBY_CARD_HEIGHT_PX في
     * js/agp-player-card.js) والإطار يتوسّط داخله.
     */
    var FRAME_CARD_HEIGHT = 100; // نفس LOBBY_CARD_HEIGHT_PX في js/agp-player-card.js
    var FRAME_CARD_WIDTH_RATIO = 4.96; // عرض البطاقة ≈ 4.95 × حجم الصورة (basicCardTotalWidth)
    var X_SIZE = 24; // مساحة زر × داخل لوح الاسم
    var _FrameCard = null;
    function frameCard(player, onKick) {
        var React = window.React;
        if (!React || !AGP.playerCard) return null;
        if (!_FrameCard) {
            _FrameCard = function (props) {
                var ref = React.useRef(null), boxRef = React.useRef(null);
                var st = React.useState(0), w = st[0], setW = st[1];
                var xs = React.useState(null), xPos = xs[0], setXPos = xs[1];
                React.useLayoutEffect(function () {
                    var node = ref.current;
                    if (!node) return;
                    var measure = function () { setW(Math.floor(node.clientWidth)); };
                    measure();
                    if (!window.ResizeObserver) return;
                    var ro = new ResizeObserver(measure);
                    ro.observe(node);
                    return function () { ro.disconnect(); };
                }, []);
                // خط الاسم يتبع ارتفاع لوح الاسم بكل إطار، ثم الأسماء الطويلة تتحرك داخل اللوح (fitAllNames).
                React.useEffect(function () {
                    if (!w || !ref.current) return;
                    var plates = ref.current.querySelectorAll('[data-agp-pcard-name="1"]');
                    for (var i = 0; i < plates.length; i++) {
                        var ph = plates[i].clientHeight;
                        if (ph) { plates[i].style.fontSize = Math.max(9, Math.min(14, Math.round(ph * 0.65))) + 'px'; plates[i].style.lineHeight = '1.2'; }
                        // مساحة × تُقتطع من عرض اللوح نفسه حتى الاسم وحركته ما يدخلون تحت ×
                        if (props.onKick) { var pl = plates[i]; if (!pl.dataset.w) pl.dataset.w = pl.style.width; pl.style.width = 'calc(' + pl.dataset.w + ' - ' + X_SIZE + 'px)'; }
                    }
                    AGP.playerCard.fitAllNames(ref.current);
                    if (props.onKick && plates[0] && boxRef.current) {
                        var b = boxRef.current.getBoundingClientRect(), r = plates[0].getBoundingClientRect();
                        var next = { left: Math.round(r.right - b.left), top: Math.round(r.top - b.top + r.height / 2 - X_SIZE / 2) };
                        if (!xPos || xPos.left !== next.left || xPos.top !== next.top) setXPos(next);
                    }
                });
                var p = props.player;
                var H = FRAME_CARD_HEIGHT;
                var html = w ? AGP.playerCard.renderHtml(
                    { id: p.id, name: p.name, avatarUrl: p.avatar || null, frame: p.frame },
                    { showFrame: true, basePath: '../../', size: Math.max(20, Math.floor(w / FRAME_CARD_WIDTH_RATIO)) }
                ) : '';
                var h = React.createElement;
                var hov = React.useState(false), hover = hov[0], setHover = hov[1];
                var kick = props.onKick && xPos ? h('button', {
                    key: 'x', type: 'button', 'aria-label': 'إقصاء ' + p.name, onClick: props.onKick,
                    onMouseEnter: function () { setHover(true); }, onMouseLeave: function () { setHover(false); },
                    style: { position: 'absolute', top: xPos.top, left: xPos.left, zIndex: 10, width: X_SIZE, height: X_SIZE, border: 'none', background: 'transparent', padding: 0,
                        color: '#fca5a5', cursor: 'pointer', display: 'grid', placeItems: 'center', opacity: hover ? 1 : 0.75,
                        transform: hover ? 'scale(1.15)' : 'none', transition: 'opacity .2s, transform .2s', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.9))' }
                }, h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', 'aria-hidden': true },
                    h('line', { x1: 6, y1: 6, x2: 18, y2: 18 }), h('line', { x1: 18, y1: 6, x2: 6, y2: 18 }))) : null;
                return h('div', {
                    ref: ref,
                    style: { width: '100%', minWidth: 0, height: H, display: 'flex', justifyContent: 'center', alignItems: 'center', direction: 'ltr', overflow: 'visible' }
                }, h('div', { ref: boxRef, style: { position: 'relative', lineHeight: 0 } }, [
                    h('div', { key: 'card', dangerouslySetInnerHTML: { __html: html } }),
                    kick
                ]));
            };
        }
        return React.createElement(_FrameCard, { key: 'fc-' + player.name, player: player, onKick: onKick });
    }

    /**
     * بطاقة الفوز المملوكة (js/agp-win-card.js) كعنصر React بعرض 240px —
     * تحل محل بطاقة الفائز العادية بنفس مكانها بشاشة الفوز، فقط لو الفائز
     * يملك بطاقة مفعّلة. player: {name, avatarUrl, winCard}. lines: أسطر
     * الكرت السفلي (الترتيب/النقاط). ترجع null لو ما يملك بطاقة.
     */
    function winCard(player, lines, key, width) {
        var React = window.React;
        if (!React || !AGP.winCard || !player || !AGP.winCard.canShow(player)) return null;
        // الحركة على الغلاف (مرة وحدة عند الظهور) — المحتوى يتحدّث بدونها لما توصل النقاط.
        return React.createElement('div', { key: key || 'wc', style: { width: width || 240, maxWidth: '100%', lineHeight: 0, animation: 'agpWinCardPop .55s cubic-bezier(.2,1.3,.4,1) both' }, dangerouslySetInnerHTML: { __html: AGP.winCard.renderHtml(player, lines, { pop: false }) } });
    }
    function hasWinCard(player) {
        return !!(player && AGP.winCard && AGP.winCard.canShow(player));
    }

    var _connected = false;
    function connect() {
        var saved = getSavedConnection();
        if (_connected || !saved || !AGP.streamConnector) return false;
        _connected = true;
        AGP.streamConnector.connect('tiktok', { username: saved.username });
        return true;
    }

    /** cb(payload) لكل تعليق من شات البث. ترجع دالة لإلغاء الاستماع. */
    function onComment(cb) {
        if (!AGP.events || typeof AGP.events.on !== 'function') return function () {};
        return AGP.events.on('stream:commentReceived', function (payload) {
            if (!payload || typeof payload.text !== 'string' || !payload.id) return;
            cb(payload);
        });
    }

    /** صورة حساب تيك توك الموثّق للاستريمر (من حسابه بالمنصة) أو null. */
    function streamerAvatar() {
        try {
            var u = window.AGPAuth && typeof window.AGPAuth.getCachedUser === 'function' ? window.AGPAuth.getCachedUser() : null;
            return (u && u.tiktok_avatar_url) || null;
        } catch (e) { return null; }
    }

    /**
     * سجل اللاعبين: الشاشات تتعامل بالأسماء (كما في التصميم)، وهنا نربط كل
     * اسم بـ id ثابت من المنصة (tiktok:<username>) وصورته وإطاره وفيديو
     * فوزه. لو تكرر اسم العرض لحسابين مختلفين يُضاف رقم
     * للاسم الثاني حتى يبقى كل اسم فريداً.
     */
    function createRegistry(initial) {
        var byName = Object.assign({}, initial || {});
        var byId = {};
        Object.keys(byName).forEach(function (n) { if (byName[n] && byName[n].id) byId[byName[n].id] = n; });
        function winVideoOf(payload) {
            var v = payload.winVideo || payload.winVideoUrl || null;
            if (v && typeof v === 'object') v = v.url || v.src || null;
            return typeof v === 'string' && v ? v : null;
        }
        return {
            nameFor: function (payload) {
                if (byId[payload.id]) {
                    var known = byName[byId[payload.id]];
                    if (payload.avatarUrl) known.avatar = payload.avatarUrl;
                    if (payload.frame !== undefined) known.frame = payload.frame || null;
                    if (payload.elimCard !== undefined) known.elimCard = payload.elimCard || null;
                    if (payload.winCard !== undefined) known.winCard = payload.winCard || null;
                    var wv = winVideoOf(payload); if (wv) known.winVideo = wv;
                    return byId[payload.id];
                }
                var base = String(payload.name || payload.id).trim() || String(payload.id);
                var name = base, k = 2;
                while (byName[name]) name = base + ' ' + (k++);
                byName[name] = { id: payload.id, avatar: payload.avatarUrl || null, frame: payload.frame || null, elimCard: payload.elimCard || null, winCard: payload.winCard || null, winVideo: winVideoOf(payload) };
                byId[payload.id] = name;
                return name;
            },
            has: function (name) { return !!byName[name]; },
            avatar: function (name) { return (byName[name] && byName[name].avatar) || null; },
            id: function (name) { return (byName[name] && byName[name].id) || null; },
            winVideo: function (name) { return (byName[name] && byName[name].winVideo) || null; },
            // اللاعب بصيغة AGP ({id, name, avatarUrl}) — لنقاط المنصة
            player: function (name) {
                var p = byName[name] || {};
                return { id: p.id || name, name: name, avatarUrl: p.avatar || null, elimCard: p.elimCard || null, winCard: p.winCard || null };
            },
            // لاعب عنده إطار مفعّل من المنصة → بيانات بطاقته، وإلا null
            framed: function (name) {
                var p = byName[name];
                return p && p.frame && p.frame.imageFilename ? { name: name, id: p.id, avatar: p.avatar, frame: p.frame } : null;
            },
            all: function () { return byName; }
        };
    }

    window.KS = {
        libraryUrl: new URL('../../games.html', location.href).href, // نفس الدومين (مكتبة الألعاب)
        keys: { setup: 'ks-settings', prefs: 'ks-prefs', roster: 'ks-roster', players: 'ks-players', autoJoin: 'ks-autojoin' },
        readJSON: readJSON,
        writeJSON: writeJSON,
        getSavedConnection: getSavedConnection,
        norm: norm,
        sameWord: sameWord,
        parseLetter: parseLetter,
        tileHas: tileHas,
        tileKey: tileKey,
        isLetter: isLetter,
        frameCard: frameCard,
        winCard: winCard,
        hasWinCard: hasWinCard,
        connect: connect,
        onComment: onComment,
        streamerAvatar: streamerAvatar,
        createRegistry: createRegistry
    };
}());
