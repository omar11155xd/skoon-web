/**
 * نطحة — الرسومات الذكية (نفس فكرة «أنا الذيب باكلكم»: games/wolf/wolf-scene.js).
 *
 *  - «تلقائي»: يبدأ بالدرجة اللي تناسب الجهاز (guess).
 *  - اختيار يدوي: لو كان أعلى من قدرة الجهاز نبدأ باللي يناسبه، ونرفع لين اختيار المذيع بس لو مشت سلسة.
 *  - بكل الحالات: لو صار تقطيع تنزل الدقة أول (خطوتين)، وبعدها درجة كاملة.
 * الدرجات: 0 ضعيفة جداً، 1 ضعيفة، 2 متوازنة، 3 عالية. وش تعني كل درجة بالمشهد: TIER بـsheep-scene.js.
 */
(function (root) {
    'use strict';
    var KEYS = ['min', 'low', 'mid', 'high'], NAMES = ['ضعيفة جداً', 'ضعيفة', 'متوازنة', 'عالية'], STEP = [1, .85, .7], cached = null;

    /** درجة الجهاز من كرت الشاشة والمعالج والذاكرة. */
    function guess() {
        if (cached != null) return cached;
        var n = navigator, ua = n.userAgent || '', mob = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (n.maxTouchPoints > 1 && /Mac/.test(ua)), cpu = n.hardwareConcurrency || 4, mem = n.deviceMemory || 8, gpu = '';
        try {
            var g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); gpu = g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : '';
            var x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
        } catch (err) { }
        if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) || cpu <= 2 || mem <= 2) cached = 0;   // الرسم على المعالج، أو جهاز ضعيف مرة
        else if (/mali-[4t]|adreno.{0,6}[1-5]\d\d\b|powervr|intel.{0,12}hd graphics( [2-5]\d{0,3})?\b(?! 6)/i.test(gpu)) cached = 1;
        else cached = mob || cpu <= 4 || mem <= 4 || /intel|mali|adreno/i.test(gpu) ? 2 : 3;
        return cached;
    }

    /** مراقب الأداء. apply() تنّادى مع كل تغيير، وframe(ثواني) مع كل إطار مرسوم. */
    function create(choice, apply) {
        var q = { tier: 0, cut: 0, top: 0, choice: choice }, w = {};
        function clear() { w.sum = w.max = w.n = w.hitch = 0; }
        function changed() { clear(); w.good = 0; w.wait = 2; if (apply) apply(); }
        function lvl() { return q.tier * 3 - q.cut; }
        function start(c) { var k = KEYS.indexOf(c), dev = guess(); q.choice = c; q.top = k < 0 ? dev : k; q.tier = Math.min(q.top, dev); q.cut = 0; w.lim = 99; w.up = 0; }
        q.set = function (c) { start(c); changed(); };
        q.scale = function () { return STEP[q.cut]; };
        q.name = function () { return NAMES[q.tier]; };
        q.frame = function (s) {
            if (s > 2) return;                                   // الصفحة كانت مخفية
            if (w.up > 0) w.up -= s;
            if (w.wait > 0) { w.wait -= s; return; }            // بعد كل تغيير نستنى ثانيتين
            w.sum += s; w.n++; w.max = Math.max(w.max, s); if (s > .07) w.hitch++;
            if (w.sum < 1.5) return;
            var lag = [.045, .045, .036, .0225][q.tier], avg = w.n > 2 ? (w.sum - w.max) / (w.n - 1) : w.sum / w.n, t = q.tier;   // أطول إطار ما ينحسب: تحميل مرة وحدة مو بطء
            // 30 إطار ثابت بـ«متوازنة» مقبول (وضع توفير الطاقة بالآيباد)، و«عالية» لازم تمشي أسرع
            var slow = avg > lag || w.hitch >= 3, smooth = avg < [.0355, .0355, .0185, .0185][t] && !w.hitch, sum = w.sum; clear();
            if (slow) {
                if (!q.tier && q.cut > 1) return;   // ما بقى شي ينزل
                if (avg > lag * 1.5 && q.tier) { q.tier--; q.cut = 0; }   // بطيء مرة: درجة كاملة على طول
                else if (q.cut < 2) q.cut++; else { q.tier--; q.cut = 0; }
                if (w.up > 0) w.lim = lvl(); w.up = 0; changed();   // رفعنا وما تحمّل: ما نعيدها
            } else if (!smooth) w.good = 0;
            else if ((q.cut || q.tier < q.top) && lvl() < w.lim && (w.good += sum) > 20) { if (q.cut) q.cut--; else { q.tier++; q.cut = 2; } w.up = 20; changed(); }
        };
        start(choice); clear(); w.good = 0; w.wait = 3;
        return q;
    }

    /** سطر الشرح تحت خيار الجودة. live: المراقب الشغّال داخل اللعبة (اختياري). */
    function hint(choice, live) {
        var dev = guess(), k = KEYS.indexOf(choice), top = k < 0 ? dev : k, now = live && live.choice === choice ? live.tier : Math.min(top, dev), n = function (i) { return '«' + NAMES[i] + '»'; };
        if (live && live.choice === choice && now < Math.min(top, dev)) return 'خففناها الحين لـ' + n(now) + ' عشان التقطيع، وترجع لما تمشي سلسة.';
        if (k < 0) return 'يختار اللي يناسب جهازك، ويخفف لحاله لو صار تقطيع. جهازك: ' + n(dev) + '.';
        if (now < top) return 'جهازك يناسبه ' + n(dev) + '، فنبدأ منها ونرفع لو تحمّل.';
        return ['للأجهزة الضعيفة جداً: أقل دقة، وبدون ظلال ولا تفاصيل.', 'للأجهزة الضعيفة: دقة أقل وبدون ظلال.', 'مناسبة لأغلب الأجهزة.', 'أوضح صورة وظلال ناعمة. للأجهزة القوية.'][k] + (k ? ' وتخف لحالها لو صار تقطيع.' : '');
    }
    root.SDGfx = { guess: guess, create: create, hint: hint, KEYS: KEYS, NAMES: NAMES };
}(window));
