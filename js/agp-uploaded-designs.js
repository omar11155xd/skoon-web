/**
 * AGP UPLOADED DESIGNS — قوالب التصاميم المرفوعة من صفحة admin-designs.html
 * (إطارات وبطاقات إقصاء وبطاقات فوز)، عشان تنعرض بأي لعبة بدون تعديل فيها.
 *
 * القالب يوصل غالباً مع اللاعب نفسه من السيرفر (player.frame.tpl،
 * player.elimCard.tpl، player.winCard.tpl). بس بعض الألعاب تنقل الإطار أو
 * البطاقة بدون القالب، فهذا الملف يحمّل كل القوالب مرة وحدة من
 * GET /api/designs/templates ويحفظها، والعرض يدوّر فيها لو ما لقى القالب مع اللاعب.
 *
 * يحمّله تلقائياً js/agp-player-card.js وjs/agp-elim-card.js وjs/agp-win-card.js
 * — ما يحتاج يضاف لصفحات الألعاب.
 *
 *   AGP.uploadedDesigns.frame(imageFilename, player.frame.tpl) → قالب FRAME_TEMPLATES أو null
 *   AGP.uploadedDesigns.card('elim'|'win', cardKey, player.elimCard.tpl) → قالب CARD_TEMPLATES أو null
 * القالب اللي يوصل مع اللاعب ينظَّف وينحفظ، فأي عرض بعده بنفس المفتاح يلقاه.
 */

window.AymanGamesPlatform = window.AymanGamesPlatform || {};

(function (AGP) {
    'use strict';
    if (AGP.uploadedDesigns) return;

    var DEFAULT_API = 'https://project-testing-akds.onrender.com';
    var store = { frames: {}, elim: {}, win: {} };

    function apiBase() {
        return (window.AGPAuth && window.AGPAuth.API_BASE) || DEFAULT_API;
    }

    function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

    function load() {
        if (typeof fetch !== 'function') return;
        try {
            fetch(apiBase() + '/api/designs/templates', { credentials: 'omit' })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (j) {
                    var t = j && j.templates;
                    if (!isObj(t)) return;
                    ['frames', 'elim', 'win'].forEach(function (k) {
                        if (!isObj(t[k])) return;
                        Object.keys(t[k]).forEach(function (key) {
                            // اللي وصل مع لاعب أحدث من القائمة — ما ينكتب فوقه.
                            if (store[k][key]) return;
                            var c = k === 'frames' ? cleanFrame(t[k][key]) : cleanCard(k, t[k][key]);
                            if (c) store[k][key] = c;
                        });
                    });
                })
                .catch(function () { /* بدون نت: يكفي القالب اللي يوصل مع اللاعب */ });
        } catch (e) { /* ignore */ }
    }

    /* ------------------------------------------------------------------
     * تنظيف القالب: يوصل مع اللاعب، فما ناخذ منه إلا أرقام وألوان بصيغة
     * معروفة وروابط Cloudinary — قبل ما ينحط بأي style أو src.
     * ------------------------------------------------------------------ */
    var URL_RE = /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/(image|video)\/upload\/[^"'<>\s()\\]+$/i;
    var RGB_RE = /^\d{1,3},\d{1,3},\d{1,3}$/;
    var HEXC_RE = /^#[0-9a-f]{6}$/i;
    var GRAD_RE = /^linear-gradient\(180deg,#[0-9a-f]{6} 0%,#[0-9a-f]{6} 50%,#[0-9a-f]{6} 100%\)$/i;

    function n(v) { v = Number(v); return isFinite(v) ? v : null; }
    // blob: = معاينة صفحة الرفع قبل الحفظ (ملف محلي بنفس الصفحة).
    var BLOB_RE = /^blob:https?:\/\/[^"'<>\s()\\]+$/i;
    function url(v) { return typeof v === 'string' && (URL_RE.test(v) || BLOB_RE.test(v)) ? v : null; }
    function rgb(v) { return typeof v === 'string' && RGB_RE.test(v) ? v : null; }
    function hex(v, d) { return typeof v === 'string' && HEXC_RE.test(v) ? v : d; }
    function grad(v, d) { return typeof v === 'string' && GRAD_RE.test(v) ? v : d; }
    function box(b) {
        if (!isObj(b)) return null;
        var o = { x: n(b.x), y: n(b.y), w: n(b.w), h: n(b.h) };
        return o.x === null || o.y === null || !(o.w > 0) || !(o.h > 0) ? null : o;
    }
    function up(u) {
        u = isObj(u) ? u : {};
        return { glow: rgb(u.glow), shine: Boolean(u.shine), butterflies: u.butterflies === 'red-lily' ? 'red-lily' : null };
    }
    var GOLD = 'linear-gradient(180deg,#fff3c4 0%,#e9c77b 50%,#b8863b 100%)';

    function cleanCard(kind, t) {
        if (!isObj(t) || !url(t.image) || !(n(t.width) > 0) || !(n(t.height) > 0)) return null;
        var o = { image: t.image, width: n(t.width), height: n(t.height), holeBleed: Math.max(0, Math.min(40, n(t.holeBleed) || 6)), up: up(t.up), uploaded: true };
        if (url(t.sound)) o.sound = t.sound;
        // حجم العرض بالألعاب (1–1.5) — نفس zoom البطاقات المكتوبة بالكود.
        if (n(t.zoom) > 1) o.zoom = Math.min(1.5, n(t.zoom));
        o.textColor = grad(t.textColor, GOLD);
        if (kind === 'elim') {
            o.actorHole = box(t.actorHole); o.targetHole = box(t.targetHole);
            if (!o.actorHole || !o.targetHole) return null;
            if (box(t.textBox)) o.textBox = box(t.textBox);
            if (box(t.actorNameBox)) o.actorNameBox = box(t.actorNameBox);
            if (box(t.targetNameBox)) o.targetNameBox = box(t.targetNameBox);
            o.avatarBg = hex(t.avatarBg, '#111216');
            // كم تظل نافذة الإقصاء (طول الحركة أو الصوت) — يقراها AGP.elimCard.holdMs.
            if (n(t.durationMs) > 0) o.durationMs = Math.min(15000, Math.round(n(t.durationMs)));
            return o;
        }
        o.photoHole = box(t.photoHole); o.nameBox = box(t.nameBox);
        if (!o.photoHole || !o.nameBox) return null;
        o.detailBox = box(t.detailBox) || { x: 0, y: 0, w: 1, h: 1 };
        if (!box(t.detailBox)) o.maxLines = 0;
        // ترتيب الأسطر: أرقام 0–2 بدون تكرار.
        if (Array.isArray(t.lineOrder)) {
            o.lineOrder = t.lineOrder.filter(function (v, i, a) { return v === 0 || v === 1 || v === 2 ? a.indexOf(v) === i : false; }).slice(0, 3);
        }
        o.detailColor = grad(t.detailColor, o.textColor);
        o.fallbackBg = hex(t.fallbackBg, '#111216');
        o.fallbackColor = hex(t.fallbackColor, '#ffffff');
        return o;
    }

    function cleanFrame(t) {
        if (!isObj(t)) return null;
        var keys = ['canvasW', 'canvasH', 'contentTop', 'contentHeight', 'avatarLeftPct', 'avatarTopPct', 'avatarWidthPct',
            'avatarHeightPct', 'nameLeftPct', 'nameTopPct', 'nameWidthPct', 'nameHeightPct'];
        var o = {};
        for (var i = 0; i < keys.length; i++) {
            o[keys[i]] = n(t[keys[i]]);
            if (o[keys[i]] === null) return null;
        }
        if (!(o.canvasW > 0) || !(o.contentHeight > 0)) return null;
        o.textColor = hex(t.textColor, '#ffffff');
        if (t.printedName) o.printedName = true;
        if (rgb(t.edgeGlow)) o.edgeGlow = t.edgeGlow;
        if (t.shine) o.shine = true;
        if (t.butterflies === 'red-lily') o.butterflies = 'red-lily';
        // الإطار المرفوع يطلع كامل بدون قص، ويكبر بحجم العرض (zoom).
        if (t.overflowTop) o.overflowTop = true;
        if (n(t.zoom) > 1) o.zoom = Math.min(1.5, n(t.zoom));
        // رابط عرض مضغوط من Cloudinary (المفتاح يظل رابط الملف الأصلي).
        if (url(t.src)) o.src = t.src;
        return o;
    }

    AGP.uploadedDesigns = {
        /** قالب إطار مرفوع (من اللاعب أو من القائمة)، منظّف — أو null. */
        frame: function (imageFilename, fromPlayer) {
            if (fromPlayer) {
                var c = cleanFrame(fromPlayer);
                if (c && imageFilename) store.frames[imageFilename] = c;
                if (c) return c;
            }
            return (imageFilename && store.frames[imageFilename]) || null;
        },
        /** قالب بطاقة مرفوعة 'elim'|'win' (من اللاعب أو من القائمة)، منظّف — أو null. */
        card: function (kind, key, fromPlayer) {
            var bag = kind === 'win' ? store.win : store.elim;
            if (fromPlayer) {
                var c = cleanCard(kind, fromPlayer);
                if (c && key) bag[key] = c;
                if (c) return c;
            }
            return (key && bag[key]) || null;
        },
        cleanCard: cleanCard,
        cleanFrame: cleanFrame
    };

    load();
}(window.AymanGamesPlatform));
