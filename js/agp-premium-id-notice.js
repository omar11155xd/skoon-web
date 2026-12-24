/**
 * إعلان «الآيدي المميز صار متوفر» — نافذة «مرة وحدة» بالرئيسية (index.html) ومكتبة الألعاب (games.html).
 *
 *  - فوق: شارات الفئات الخمس الحقيقية (js/agp-premium-id.js) بلمعانها وحركتها، والفردي بالنص أكبر.
 *  - تحت: وش هو الآيدي المميز، وين يطلع (البروفايل، التوب، بطاقة البث، صورة البروفايل)،
 *    وزرين: «احصل على آيديك» (المتجر store.html) و«عندي كود» (redeem.html)، و✕ للإغلاق.
 *  - مرة وحدة لكل مستخدم للأبد: localStorage 'agp:notice:<KEY>:<user id|guest>' (اللي شافها زائر
 *    ما تطلع له بعد ما يسجّل دخول)، ومسجّل الدخول ينحفظ بحسابه بالسيرفر (GET/POST /api/notices/seen —
 *    backend/notices/seen-notices.js) فما تطلع له بأي جهاز ثاني.
 *  - تنتظر لين تنقفل أي نافذة إعلان ثانية، ولو المستخدم قفل كل التنويهات بهالزيارة
 *    (window.__agpNoticesDismissed / حدث 'agp:notices:dismiss-all') ما تطلع.
 *
 * للمعاينة بدون ما ينحفظ: index.html?notice=premium-id-preview
 */
(function () {
    'use strict';

    var NOTICE_KEY = 'premium-id-launch-2026-12';
    var STORE_URL = 'store.html';
    var REDEEM_URL = 'redeem.html';
    var FONT = '"Readex Pro","IBM Plex Sans Arabic",system-ui,sans-serif';
    var A = window.AGPAuth;
    var preview = /[?&]notice=premium-id-preview\b/.test(location.search);

    function user() { try { return A && A.getCachedUser ? A.getCachedUser() : null; } catch (e) { return null; } }
    function loggedIn() { return Boolean(A && A.getToken && A.getToken()); }
    function keyFor(id) { return 'agp:notice:' + NOTICE_KEY + ':' + id; }
    function localKeys() { var u = user(); return u && u.id ? [keyFor(u.id), keyFor('guest')] : [keyFor('guest')]; }
    function seenLocally() { try { return localKeys().some(function (k) { return localStorage.getItem(k) === '1'; }); } catch (e) { return true; } }
    function saveLocal() { try { localKeys().forEach(function (k) { localStorage.setItem(k, '1'); }); } catch (e) {} }
    function saveServer() { if (loggedIn() && A.request) A.request('/api/notices/seen', { method: 'POST', body: { key: NOTICE_KEY } }).catch(function () {}); }
    function markSeen() { if (preview) return; saveLocal(); saveServer(); }

    var CSS = '' +
        '.agp-pin-bg{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;direction:rtl;' +
        'background:radial-gradient(55% 45% at 50% 38%,rgba(200,205,225,.14),transparent 70%),rgba(4,4,9,.78);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);' +
        'animation:agpPinFade .3s ease both;transition:opacity .25s ease}' +
        '.agp-pin-bg.is-out{opacity:0}' +
        '.agp-pin-bg *{box-sizing:border-box}' +
        '.agp-pin{position:relative;display:flex;flex-direction:column;width:min(500px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);border-radius:28px;overflow:hidden;' +
        'color:#f3f4f8;text-align:right;font:500 15px/1.75 ' + FONT + ';background:#111016;' +
        'border:1px solid rgba(220,223,229,.16);box-shadow:0 44px 100px -28px rgba(0,0,0,.95),0 0 90px -30px rgba(210,215,235,.35);animation:agpPinIn .45s cubic-bezier(.2,.9,.3,1.05) both}' +
        '.agp-pin-x{position:absolute;top:14px;left:14px;z-index:3;width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(10,10,14,.55);' +
        'color:#e8e9ee;font-size:15px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}' +
        '.agp-pin-x:hover{background:rgba(255,255,255,.12)}' +
        // المسرح: الفئات الخمس على منصة ضوء
        '.agp-pin-stage{position:relative;flex:none;height:232px;overflow:hidden;' +
        'background:radial-gradient(70% 80% at 50% 105%,rgba(225,230,245,.22) 0%,rgba(160,168,190,.08) 45%,transparent 75%),' +
        'radial-gradient(90% 70% at 50% -10%,rgba(255,255,255,.07),transparent 60%),linear-gradient(180deg,#1b1a22 0%,#15141b 60%,#111016 100%)}' +
        '.agp-pin-stage::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.025) 0 1px,transparent 1px 46px);' +
        '-webkit-mask-image:radial-gradient(70% 90% at 50% 100%,#000,transparent);mask-image:radial-gradient(70% 90% at 50% 100%,#000,transparent)}' +
        '.agp-pin-stage::after{content:"";position:absolute;inset:auto 0 0 0;height:56px;background:linear-gradient(180deg,rgba(17,16,22,0),#111016)}' +
        '.agp-pin-tag{position:absolute;top:16px;right:18px;z-index:2;display:inline-flex;align-items:center;gap:7px;padding:4px 12px;border-radius:999px;' +
        'font:700 12.5px/1.6 ' + FONT + ';color:#f2f3f7;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16)}' +
        '.agp-pin-tag i{width:7px;height:7px;border-radius:50%;background:#e6e9f2;animation:agpPinPulse 1.8s ease-out infinite}' +
        '.agp-pin-row{position:absolute;left:0;right:0;z-index:1;display:flex;justify-content:center;align-items:center;gap:12px;direction:ltr}' +
        '.agp-pin-row.r1{top:66px}.agp-pin-row.r2{top:146px;gap:10px}' +
        // الطلعة على غلاف الشارة، عشان ما تلغي حركة الشارة نفسها (هالة الفردي والثنائي)
        '.agp-pin-b{display:inline-flex;animation:agpPinRise .6s cubic-bezier(.2,.9,.3,1.1) both}' +
        '.agp-pin-row.r1 .agp-pid{font-size:1.6em}' +
        '.agp-pin-row.r2 .agp-pid{font-size:.98em}' +
        '.agp-pin-body{flex:1 1 auto;overflow-y:auto;padding:4px 26px 6px;scrollbar-width:thin}' +
        '.agp-pin-body h2{margin:0 0 6px;font:800 23px/1.45 ' + FONT + ';color:#fff;text-wrap:balance}' +
        '.agp-pin-body h2 span{background:linear-gradient(90deg,#ffffff,#b8bfcd);-webkit-background-clip:text;background-clip:text;color:transparent}' +
        '.agp-pin-body p{margin:0;color:#d3d5de;font-size:15px;text-wrap:pretty}' +
        '.agp-pin-body p b{color:#fff;font-weight:700}' +
        '.agp-pin-where{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:14px 0 0;padding:0;list-style:none}' +
        '.agp-pin-where li{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:13px;font-size:13.5px;color:#e6e8ef;' +
        'background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08)}' +
        '.agp-pin-where li svg{flex:none;width:17px;height:17px;color:#cfd4df}' +
        '.agp-pin-note{margin-top:12px!important;font-size:13px!important;color:#9fa3b1!important}' +
        '.agp-pin-foot{display:flex;gap:10px;padding:16px 26px 22px}' +
        '.agp-pin-go{position:relative;overflow:hidden;flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:52px;border-radius:15px;text-decoration:none;' +
        'font:800 16px ' + FONT + ';color:#16171c;background:linear-gradient(180deg,#f4f5f8 0%,#cfd3db 55%,#a9afbb 100%);' +
        'box-shadow:inset 0 1.5px 0 rgba(255,255,255,.85),0 4px 0 #5e6472,0 14px 26px -12px rgba(220,225,240,.55)}' +
        '.agp-pin-go::after{content:"";position:absolute;top:0;bottom:0;width:38%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.75),transparent);' +
        'transform:skewX(-20deg);animation:agpPinSh 3.4s ease-in-out 1.2s infinite}' +
        '.agp-pin-go:hover{filter:brightness(1.05)}' +
        '.agp-pin-go:active{transform:translateY(2px);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.85),0 2px 0 #5e6472}' +
        '.agp-pin-code{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 22px;border-radius:15px;text-decoration:none;' +
        'font:700 15px ' + FONT + ';color:#e9eaf0;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14)}' +
        '.agp-pin-code:hover{background:rgba(255,255,255,.1)}' +
        '.agp-pin :focus-visible{outline:2px solid #e6e9f2;outline-offset:3px}' +
        '@keyframes agpPinFade{from{opacity:0}to{opacity:1}}' +
        '@keyframes agpPinIn{from{opacity:0;transform:translateY(16px) scale(.96)}to{opacity:1;transform:none}}' +
        '@keyframes agpPinRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
        '@keyframes agpPinSh{0%{left:-60%}40%,100%{left:130%}}' +
        '@keyframes agpPinPulse{0%{box-shadow:0 0 0 0 rgba(230,233,242,.7)}100%{box-shadow:0 0 0 8px rgba(230,233,242,0)}}' +
        '@media (max-width:640px){.agp-pin{border-radius:24px;font-size:14px}.agp-pin-stage{height:200px}.agp-pin-row.r1{top:58px}.agp-pin-row.r2{top:130px;gap:6px}' +
            '.agp-pin-row.r1 .agp-pid{font-size:1.35em}.agp-pin-row.r2 .agp-pid{font-size:.72em}.agp-pin-body{padding:2px 18px 4px}.agp-pin-body h2{font-size:20px}' +
            '.agp-pin-body p{font-size:14.5px}.agp-pin-where li{font-size:12.5px;padding:7px 10px}.agp-pin-foot{padding:14px 18px 18px;flex-direction:column}.agp-pin-code{min-height:46px}}' +
        '@media (prefers-reduced-motion:reduce){.agp-pin,.agp-pin-bg,.agp-pin-b,.agp-pin-go::after,.agp-pin-tag i{animation:none}}';

    var IC = {
        user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
        top: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
        live: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>',
        img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>'
    };

    function badgesHtml() {
        var P = window.AGPPremiumId;
        if (!P) return '';
        function b(id, delay) {
            return '<span class="agp-pin-b" style="animation-delay:' + delay + 's">' + P.badge(id, { label: true }).outerHTML + '</span>';
        }
        return '<div class="agp-pin-row r1">' + b('7', .15) + '</div>' +
            '<div class="agp-pin-row r2">' + b('99', .3) + b('777', .4) + b('2026', .5) + b('55555', .6) + '</div>';
    }

    function show() {
        if (document.querySelector('.agp-pin-bg')) return;
        var style = document.createElement('style');
        style.textContent = CSS;
        document.head.appendChild(style);
        var bg = document.createElement('div');
        bg.className = 'agp-pin-bg';
        bg.innerHTML =
            '<div class="agp-pin" role="dialog" aria-modal="true" aria-labelledby="agp-pin-t" aria-describedby="agp-pin-d">' +
              '<button type="button" class="agp-pin-x" aria-label="إغلاق">✕</button>' +
              '<div class="agp-pin-stage" aria-hidden="true">' +
                '<span class="agp-pin-tag"><i></i>جديد</span>' + badgesHtml() +
              '</div>' +
              '<div class="agp-pin-body">' +
                '<h2 id="agp-pin-t">الآيدي المميز <span>صار متوفر</span></h2>' +
                '<p id="agp-pin-d">اختر رقم قصير يميّزك، من <b>خانة وحدة</b> لين <b>5 خانات</b>. كل فئة لها شكلها ولمعانها، وكل ما قلّت الخانات صار أندر.</p>' +
                '<ul class="agp-pin-where">' +
                  '<li>' + IC.user + 'ببروفايلك</li>' +
                  '<li>' + IC.top + 'بقوائم التوب</li>' +
                  '<li>' + IC.live + 'ببطاقة بثك المباشر</li>' +
                  '<li>' + IC.img + 'بصورة بروفايلك</li>' +
                '</ul>' +
                '<p class="agp-pin-note">الأرقام محدودة، وكل رقم ياخذه شخص واحد بس.</p>' +
              '</div>' +
              '<div class="agp-pin-foot">' +
                '<a class="agp-pin-go" href="' + STORE_URL + '">احصل على آيديك</a>' +
                '<a class="agp-pin-code" href="' + REDEEM_URL + '">عندي كود</a>' +
              '</div>' +
            '</div>';

        function close() {
            if (!bg.parentNode) return;
            document.removeEventListener('keydown', onKey, true);
            document.removeEventListener('agp:notices:dismiss-all', close);
            bg.classList.add('is-out');
            setTimeout(function () { bg.remove(); style.remove(); }, 260);
        }
        function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }
        bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
        bg.querySelector('.agp-pin-x').addEventListener('click', close);
        document.addEventListener('keydown', onKey, true);
        document.addEventListener('agp:notices:dismiss-all', close);
        document.body.appendChild(bg);
        markSeen(); // أول ما تطلع تنحسب — حتى لو سكّر الصفحة
        try { bg.querySelector('.agp-pin-go').focus({ preventScroll: true }); } catch (e) {}
    }

    /** تنتظر لين ما يكون فيه نافذة إعلان ثانية مفتوحة، بعدين تطلع. */
    function whenFree(fn) {
        var tries = 0;
        (function check() {
            if (window.__agpNoticesDismissed) return;
            if (document.querySelector('.agp-sn-bg, .agp-ln-bg, .agp-sr-bg, .agp-cn-bg, .agp-pa-bg, .agp-chn-bg, .agp-un-bg, .agp-ngt')) { if (++tries < 1200) setTimeout(check, 500); return; }
            fn();
        }());
    }

    function start() {
        if (window.__agpNoticesDismissed) return;
        if (preview) { whenFree(show); return; }
        if (seenLocally()) { saveServer(); return; }   // شافها بهالجهاز (حتى قبل ما يسجّل دخول) ← تنحسب لحسابه بعد
        if (!loggedIn() || !A.request) { whenFree(show); return; }
        A.request('/api/notices/seen?key=' + encodeURIComponent(NOTICE_KEY)).then(function (r) {
            if (r && r.success && !r.seen) { if (!seenLocally()) whenFree(show); }
            else if (r && r.success) saveLocal();
        }).catch(function () {});
    }

    // بعد التنويهات الثانية (عملات أيمن تبدأ بعد ثانيتين، والشخصيات بعد 2.6) عشان ما تطلع فوقها
    function delayed() { setTimeout(start, 3200); }
    if (document.readyState !== 'loading') delayed(); else document.addEventListener('DOMContentLoaded', delayed);
}());
