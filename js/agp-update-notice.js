/**
 * إعلان «تحديث 5 دقايق» — نافذة «مرة وحدة» بالرئيسية (index.html) ومكتبة الألعاب (games.html).
 *
 * - صورة القطو + «فيه تحديث مدته 5 دقايق بس»: تقدر تلعب عادي، بس بيصير تقطيع
 *   بالاتصال ثواني بشكل متقطع. وزر واحد «تم، فديت كبدك» يقفلها (وESC والضغط برا بعد).
 * - تطلع بس خلال نافذة زمنية: من WINDOW_START لمدة WINDOW_MINUTES (20 دقيقة).
 *   اللي يدخل بعدها ما يشوفها أبداً. WINDOW_START = null يعني موقّفة (تطلع بالمعاينة بس).
 * - مرة وحدة لكل شخص: localStorage 'agp:notice:<KEY>:<user id|guest>'، ومسجّل الدخول
 *   ينحفظ بحسابه بالسيرفر (GET/POST /api/notices/seen — backend/notices/seen-notices.js)
 *   فما تطلع له مرة ثانية بجهاز ثاني.
 *
 * لإعلان تحديث جديد بالمستقبل: غيّر NOTICE_KEY و WINDOW_START (والنص لو تبي).
 * للمعاينة بدون ما ينحفظ وبدون شرط الوقت: index.html?notice=update-preview
 */
(function () {
    'use strict';

    var NOTICE_KEY = 'update-5min-2026-12';
    // بداية النافذة بتوقيت السعودية (+03:00). null = موقّفة (تطلع بالمعاينة بس).
    var WINDOW_START = new Date('2026-12-15T00:47:00+03:00').getTime(); // 12:47 ص بتوقيت السعودية
    var WINDOW_MINUTES = 20;
    var IMG = 'assets/notices/shy-update.jpg';

    var A = window.AGPAuth;
    var preview = /[?&]notice=update-preview\b/.test(location.search);

    function inWindow() {
        if (!WINDOW_START) return false;
        var now = Date.now();
        return now >= WINDOW_START && now < WINDOW_START + WINDOW_MINUTES * 60 * 1000;
    }
    function loggedIn() { return !!(A && A.getToken && A.getToken()); }
    function userId() {
        try { var u = loggedIn() && A.getCachedUser ? A.getCachedUser() : null; return u && u.id ? String(u.id) : ''; } catch (e) { return ''; }
    }
    function localKey() { return 'agp:notice:' + NOTICE_KEY + ':' + (userId() || 'guest'); }
    /** شافها قبل؟ لو التخزين مو متاح نعتبره شافها (ما نزعج أحد). */
    function seenLocally() {
        try { return localStorage.getItem(localKey()) === '1'; } catch (e) { return true; }
    }
    function markShown() {
        if (preview) return;
        try { localStorage.setItem(localKey(), '1'); } catch (e) {}
        if (loggedIn() && A.request) {
            A.request('/api/notices/seen', { method: 'POST', body: { key: NOTICE_KEY } }).catch(function () {});
        }
    }

    var CSS = '' +
        '.agp-un-bg{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;direction:rtl;' +
        'background:radial-gradient(60% 50% at 50% 40%,rgba(124,58,237,.25),transparent 70%),rgba(4,3,8,.7);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);' +
        'animation:agpUnBg .3s ease both;transition:opacity .4s ease}' +
        '.agp-un-bg.is-out{opacity:0}' +
        '.agp-un{position:relative;width:min(380px,100%);max-height:calc(100vh - 32px);overflow-y:auto;scrollbar-width:none;border-radius:32px;color:#f7f5fc;text-align:center;' +
        'padding:0 22px 22px;box-sizing:border-box;background:#120d1d;font:500 15px/1.7 "IBM Plex Sans Arabic",system-ui,sans-serif;' +
        'box-shadow:0 50px 100px -30px rgba(0,0,0,1),0 0 0 1px rgba(255,255,255,.07),0 0 80px -20px rgba(168,85,247,.55);animation:agpUnIn .55s cubic-bezier(.22,1.2,.36,1) both}' +
        '.agp-un::-webkit-scrollbar{display:none}' +
        '.agp-un.no-img{padding-top:28px}' +
        '.agp-un-hero{display:block;width:calc(100% + 44px);margin:0 -22px;height:clamp(200px,34vh,270px);object-fit:cover;object-position:50% 35%;background:#1a1329;' +
        '-webkit-mask-image:linear-gradient(180deg,#000 60%,transparent);mask-image:linear-gradient(180deg,#000 60%,transparent)}' +
        '.agp-un-tag{display:inline-flex;align-items:center;gap:6px;margin-top:-14px;position:relative;padding:5px 12px;border-radius:999px;font-size:12.5px;font-weight:700;' +
        'color:#e9d5ff;background:rgba(168,85,247,.16);box-shadow:inset 0 0 0 1px rgba(216,180,254,.3)}' +
        '.agp-un-tag i{width:7px;height:7px;border-radius:50%;background:#c084fc;box-shadow:0 0 0 0 rgba(192,132,252,.7);animation:agpUnPulse 1.6s ease-out infinite}' +
        '.agp-un h3{margin:12px 0 0;font:800 23px/1.45 "Noto Kufi Arabic","IBM Plex Sans Arabic",sans-serif;text-wrap:balance}' +
        '.agp-un h3 span{background:linear-gradient(90deg,#d8b4fe,#a855f7);-webkit-background-clip:text;background-clip:text;color:transparent}' +
        '.agp-un p{margin:10px 0 0;font-size:15.5px;line-height:1.85;color:#e2dcef;text-wrap:pretty}' +
        '.agp-un p b{color:#fff}' +
        '.agp-un-ok{position:relative;overflow:hidden;display:block;width:100%;height:52px;margin-top:20px;border:none;border-radius:18px;cursor:pointer;' +
        'font:800 16px "IBM Plex Sans Arabic",sans-serif;color:#fff;background:linear-gradient(135deg,#6d28d9,#a855f7 55%,#d8b4fe);' +
        'box-shadow:0 16px 34px -12px rgba(139,92,246,1),inset 0 1px 0 rgba(255,255,255,.35);transition:transform .15s;touch-action:manipulation}' +
        '.agp-un-ok:active{transform:scale(.97)}' +
        '.agp-un-ok::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45),transparent);transform:skewX(-20deg);animation:agpUnSh 3s ease-in-out 1s infinite}' +
        '@keyframes agpUnBg{from{opacity:0}to{opacity:1}}' +
        '@keyframes agpUnIn{from{opacity:0;transform:translateY(24px) scale(.94)}to{opacity:1;transform:none}}' +
        '@keyframes agpUnSh{0%{left:-60%}45%,100%{left:130%}}' +
        '@keyframes agpUnPulse{0%{box-shadow:0 0 0 0 rgba(192,132,252,.7)}100%{box-shadow:0 0 0 8px rgba(192,132,252,0)}}' +
        '@media (prefers-reduced-motion:reduce){.agp-un,.agp-un-bg,.agp-un-ok::after,.agp-un-tag i{animation:none}}';

    function show() {
        if (document.getElementById('agp-un-css')) return;
        var st = document.createElement('style');
        st.id = 'agp-un-css';
        st.textContent = CSS;
        document.head.appendChild(st);

        var bg = document.createElement('div');
        bg.className = 'agp-un-bg';
        bg.innerHTML = '<div class="agp-un" role="dialog" aria-modal="true" aria-labelledby="agp-un-t">' +
            '<img class="agp-un-hero" alt="" src="' + IMG + '">' +
            '<span class="agp-un-tag"><i aria-hidden="true"></i>تحديث شغّال الحين</span>' +
            '<h3 id="agp-un-t">فيه تحديث مدته <span>5 دقايق بس</span></h3>' +
            '<p>عادي تقدر تلعب لو حاب، بس بيكون فيه <b>تقطيع بالاتصال ثواني</b> بشكل متقطع.<br>تحمّلنا فديت كبدك 🤍</p>' +
            '<button type="button" class="agp-un-ok">تم، فديت كبدك</button>' +
            '</div>';

        var card = bg.querySelector('.agp-un');
        var hero = bg.querySelector('.agp-un-hero');
        hero.onerror = function () { card.classList.add('no-img'); hero.parentNode.removeChild(hero); };

        function close() {
            if (!bg.parentNode) return;
            document.removeEventListener('keydown', onKey, true);
            bg.classList.add('is-out');
            setTimeout(function () { if (bg.parentNode) bg.parentNode.removeChild(bg); }, 420);
        }
        function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }
        bg.querySelector('.agp-un-ok').onclick = close;
        bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
        document.addEventListener('keydown', onKey, true);

        document.body.appendChild(bg);
        bg.querySelector('.agp-un-ok').focus({ preventScroll: true });
        // أول ما تطلع نحسبها — حتى لو سكّر الصفحة بدون ما يضغط
        markShown();
    }

    function start() {
        if (preview) { show(); return; }
        if (!inWindow() || seenLocally()) return;
        if (!loggedIn() || !A.request) { show(); return; }
        A.request('/api/notices/seen?key=' + encodeURIComponent(NOTICE_KEY)).then(function (r) {
            if (r && r.success && !r.seen) { if (inWindow() && !seenLocally()) show(); }
            else if (r && r.success) { try { localStorage.setItem(localKey(), '1'); } catch (e) {} }
        }).catch(function () {});
    }

    // بعد ما تستقر الصفحة شوي (المكتبة تبني محتواها بعد التحميل)
    function delayed() { setTimeout(start, 1200); }
    if (document.readyState !== 'loading') delayed(); else document.addEventListener('DOMContentLoaded', delayed);
}());
