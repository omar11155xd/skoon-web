/**
 * حارس فتح الألعاب — يُحمَّل في كل صفحة لعبة يشغّلها الستريمر، مباشرة
 * بعد auth/auth-client.js.
 *
 * نفس شرط مكتبة الألعاب (games.html) وشرط الخادم عند الاتصال بالبث
 * (backend/websocket/ws-server.js): اللعبة تفتح فقط لحساب ستريمر مربوط
 * بحساب تيك توك موثَّق (AGPAuth.canPlayGames — الأدمن مستثنى)، وباشتراك فعّال بعد بدء
 * قفل الاشتراكات (subscription_access من /api/auth/me). غير كذا
 * الصفحة ما تنعرض أصلاً ويرجع لمكتبة الألعاب مع سبب المنع
 * (games.html?locked=login|not_streamer|tiktok|subscription) فتظهر له رسالة القفل.
 *
 * الفحص الأول فوري من الجلسة المحفوظة (قبل رسم الصفحة)، ثم يُعاد بعد
 * تحديث بيانات الحساب من الخادم (refreshUser) — لو انتهت الجلسة أو تغيّر
 * نوع الحساب/الربط. تعثّر الخادم مؤقتاً (5xx) ما يطرد المستخدم.
 *
 * لا يُحمَّل في صفحات اللاعبين على جوالاتهم (مثل codenames/spymaster.html)
 * ولا صفحات الإدارة (admin-*.html).
 *
 * الدقائق المجانية اليومية (backend/subscriptions/free-minutes-service.js): حساب
 * بدون اشتراك ينبض للخادم كل 30 ثانية وهو بصفحة اللعبة (الخادم هو اللي يحسب الوقت).
 * باقي 5 دقائق = تنبيه بالصفحة، وخلصت = يطلع لمكتبة الألعاب (locked=free_minutes).
 */
(function () {
    'use strict';

    var auth = window.AGPAuth;
    var script = document.currentScript;
    // جذر الموقع من مسار هذا الملف نفسه (…/auth/game-access-guard.js)
    var root = script && script.src ? script.src.replace(/auth\/game-access-guard\.js(\?.*)?$/, '') : '../../';

    // «جرّب بلعبة حقيقية» من صفحة رفع التصاميم (js/agp-design-test.js): لاعبين وهميين
    // بدون اتصال بالبث، فصاحب صلاحية رفع التصاميم يفتحها حتى لو مو ستريمر.
    function designTest() {
        try { return /[?&]designTest=1(&|$)/.test(location.search) || sessionStorage.getItem('agp:design-test') === '1'; } catch (e) { return false; }
    }

    function blockReason() {
        if (!auth || !auth.getToken || !auth.getToken()) return 'login';
        var user = auth.getCachedUser ? auth.getCachedUser() : null;
        if (!user) return 'login';
        if (auth.canPlayGames && auth.canPlayGames(user)) return null;
        if (designTest() && user.permissions && user.permissions.upload_designs) return null;
        // اشتراك منتهي (بعد بدء القفل) لحساب مستوفي باقي الشروط — أو خلصت دقائقه المجانية اليوم
        if (auth.hasSubscriptionAccess && !auth.hasSubscriptionAccess(user) &&
            ((user.permissions && (user.permissions.full_game_access || user.permissions.phone_rooms)) ||
             (auth.isStreamerAccount && auth.isStreamerAccount(user) && (user.tiktok_verified || user.kick_verified || user.twitch_verified)))) {
            return user.free_minutes && user.free_minutes.applies ? 'free_minutes' : 'subscription';
        }
        if (auth.isStreamerAccount && !auth.isStreamerAccount(user)) return 'not_streamer';
        return 'tiktok';
    }

    var blocked = false;
    function enforce() {
        if (blocked) return;
        var reason = blockReason();
        if (reason) leave(reason);
    }

    function leave(reason) {
        if (blocked) return;
        blocked = true;
        document.documentElement.style.visibility = 'hidden';
        window.location.replace(root + 'games.html?locked=' + reason);
    }

    /* ---------- الدقائق المجانية اليومية ---------- */
    var BEAT_MS = 30000;
    var beatTimer = null, warned = false;
    var gameSlug = (/\/(?:discord-)?games\/([a-z0-9-]+)\//i.exec(location.pathname) || [])[1] || '';

    function showWarning(remainingMs) {
        if (warned || !document.body) return;
        warned = true;
        var mins = Math.max(1, Math.ceil(remainingMs / 60000));
        var el = document.createElement('div');
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483000;direction:rtl;' +
            'max-width:calc(100vw - 32px);box-sizing:border-box;padding:12px 16px;border-radius:12px;background:rgba(20,16,8,.94);' +
            'border:1px solid rgba(251,191,36,.55);color:#fde68a;font:600 14px/1.7 "IBM Plex Sans Arabic",system-ui,sans-serif;' +
            'box-shadow:0 10px 30px rgba(0,0,0,.45);display:flex;gap:12px;align-items:center';
        var txt = document.createElement('span');
        txt.textContent = 'باقي ' + mins + ' دقائق من دقائقك المجانية اليوم — بعدها تنقفل الألعاب لين الساعة 12 بالليل. اشترك عشان تلعب بدون حد.';
        var x = document.createElement('button');
        x.type = 'button';
        x.textContent = 'تمام';
        x.style.cssText = 'flex:none;border:0;border-radius:8px;padding:6px 12px;background:#fbbf24;color:#1c1405;font:700 13px "IBM Plex Sans Arabic",system-ui,sans-serif;cursor:pointer';
        x.addEventListener('click', function () { el.remove(); });
        el.appendChild(txt);
        el.appendChild(x);
        document.body.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.remove(); }, 20000);
    }

    function handleFree(f) {
        if (!f || !f.applies) { stopBeat(); return; }
        if (f.remainingMs <= 0) { stopBeat(); leave('free_minutes'); return; }
        if (f.warn) showWarning(f.remainingMs);
    }
    function beat() {
        if (blocked || !auth.freeMinutesTick) return;
        auth.freeMinutesTick(gameSlug).then(function (r) {
            if (r && r.success) handleFree(r.free);
        }, function () {});
    }
    function stopBeat() { if (beatTimer) { clearInterval(beatTimer); beatTimer = null; } }
    function startBeat(user) {
        if (blocked || beatTimer || designTest() || !user || !user.free_minutes || !user.free_minutes.applies) return;
        beat();
        beatTimer = setInterval(beat, BEAT_MS);
    }

    enforce();
    if (!blocked && auth && auth.refreshUser) auth.refreshUser().then(function (user) {
        enforce();
        startBeat(user);
    }, function () {});
}());
