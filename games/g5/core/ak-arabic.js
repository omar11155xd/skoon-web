/**
 * «صِدها» — تطبيع النص العربي ومطابقة الإجابة الكتابية باسم الرمز.
 *
 * التطبيع (normalize): أحرف إنجليزية صغيرة، بدون تشكيل ولا تطويل، أشكال الألف كلها
 * «ا»، التاء المربوطة «ه»، الألف المقصورة «ي»، ؤ←و ئ←ي، الحروف الخليجية (چ←ك گ←ق
 * ڤ←ف پ←ب)، بدون علامات ترقيم أو إيموجي، مسافة وحدة بين الكلمات، و«ال» التعريف
 * تنشال من أول كل كلمة أطول من 3 حروف (السيارة = سيارة).
 *
 * المطابقة على الرسالة كاملة (لا مطابقة جزئية داخل جملة)، بهالترتيب:
 *   1) تامة بعد التطبيع (مع أو بدون مسافات).
 *   2) «مرنة»: الحروف المكررة تنضم (سيااارة = سيارة)، والحروف اللي تختلط بالكتابة
 *      تتوحّد (ظ=ض، ذ=ز، ث=س)، والكلمة المكررة بالرسالة تنحسب مرة (سيارة سيارة).
 *   3) غلطة كتابة: كلمة 5 حروف أو أكثر بغلطة وحدة (حرف ناقص، زايد، مختلف، أو حرفين
 *      متبادلين)، و9 حروف أو أكثر بغلطتين. تنقبل بس لو كل الأسماء القريبة لرمز واحد، وما
 *      فيها كلمات أكثر من الاسم (سيارة حمراء ما تنقبل).
 * الكلمات القصيرة (4 حروف وأقل) لازم تكون صح، فكلمات عامة مثل «شيء» أو «حيوان» أو
 * «قلبي» ما تطابق أي رمز. الفهرس ينبني مرة وحدة، ولو اسم يشير لرمزين يرمي خطأ عند
 * التحميل (والاختبارات تتأكد).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./ak-symbols'));
    else { root.AKFASH = root.AKFASH || {}; root.AKFASH.Arabic = factory(root.AKFASH.Symbols); }
})(typeof self !== 'undefined' ? self : this, function (Symbols) {
    'use strict';


    var TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
    var MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ؤ': 'و', 'ئ': 'ي', 'چ': 'ك', 'گ': 'ق', 'ڤ': 'ف', 'پ': 'ب', 'ک': 'ك', 'ی': 'ي', 'ھ': 'ه' };
    var MAP_RE = new RegExp('[' + Object.keys(MAP).join('') + ']', 'g');

    function normalize(text) {
        var s = String(text == null ? '' : text).toLowerCase();
        s = s.replace(TASHKEEL, '').replace(/ـ/g, '');
        s = s.replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); });
        s = s.replace(MAP_RE, function (c) { return MAP[c]; });
        s = s.replace(/[^\p{L}\p{N}\s]/gu, ' ');
        s = s.replace(/\s+/g, ' ').trim();
        if (!s) return '';
        return s.split(' ').map(function (w) { return w.length > 3 && w.indexOf('ال') === 0 ? w.slice(2) : w; }).join(' ');
    }

    /** كل الأسماء المقبولة لرمز (قبل التطبيع): الاسم الرسمي، البدائل، والاسم الإنجليزي */
    function namesOf(sym) { return [sym.nameAr].concat(sym.aliases, [sym.nameEn]); }

    function buildIndex(symbols) {
        var index = new Map(), conflicts = [];
        function put(k, id, src) {
            if (!k) return;
            if (index.has(k) && index.get(k) !== id) conflicts.push('"' + src + '" → ' + index.get(k) + ' & ' + id);
            else index.set(k, id);
        }
        symbols.forEach(function (sym) {
            namesOf(sym).forEach(function (n) {
                var k = normalize(n);
                put(k, sym.id, n);
                put(k.replace(/ /g, ''), sym.id, n);
            });
        });
        return { index: index, conflicts: conflicts };
    }

    var BUILT = buildIndex(Symbols.SYMBOLS);
    if (BUILT.conflicts.length) throw new Error('akfash-arabic: conflicting aliases: ' + BUILT.conflicts.join('; '));
    var INDEX = BUILT.index;

    // ---- المطابقة المرنة وغلطات الكتابة
    var LOOSE_MAP = { 'ظ': 'ض', 'ذ': 'ز', 'ث': 'س' };
    function loose(k) {
        return k.replace(/ /g, '').replace(/[ظذث]/g, function (c) { return LOOSE_MAP[c]; }).replace(/(.)\1+/gu, '$1');
    }
    var AMBIGUOUS = -1;
    var LOOSE = new Map(), WORDS = new Map();    // WORDS: أكثر عدد كلمات للاسم (كرة قدم = 2)
    INDEX.forEach(function (id, k) {
        var l = loose(k);
        if (!l) return;
        LOOSE.set(l, LOOSE.has(l) && LOOSE.get(l) !== id ? AMBIGUOUS : id);
        WORDS.set(l, Math.max(WORDS.get(l) || 0, k.split(' ').length));
    });
    var LOOSE_KEYS = Array.from(LOOSE.keys());

    /** مسافة دامرو-ليفنشتاين (حذف/إضافة/تبديل حرف، وتبادل حرفين متجاورين)، مع حد أعلى */
    function distance(a, b, max) {
        if (Math.abs(a.length - b.length) > max) return max + 1;
        var A = Array.from(a), B = Array.from(b), n = A.length, m = B.length, d = [], i, j;
        for (i = 0; i <= n; i++) { d[i] = [i]; }
        for (j = 0; j <= m; j++) d[0][j] = j;
        for (i = 1; i <= n; i++) {
            var best = Infinity;
            for (j = 1; j <= m; j++) {
                var c = A[i - 1] === B[j - 1] ? 0 : 1;
                var v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
                if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
                d[i][j] = v; if (v < best) best = v;
            }
            if (best > max) return max + 1;
        }
        return d[n][m];
    }
    function allowedTypos(len) { return len >= 9 ? 2 : len >= 5 ? 1 : 0; }

    function looseMatch(k) {
        var l = loose(k);
        if (!l) return null;
        if (LOOSE.has(l)) { var e = LOOSE.get(l); return e === AMBIGUOUS ? null : e; }
        var max = allowedTypos(Array.from(l).length), words = k.split(' ').length;
        if (!max) return null;
        var found = null;
        for (var i = 0; i < LOOSE_KEYS.length; i++) {
            var key = LOOSE_KEYS[i];
            if (allowedTypos(Array.from(key).length) === 0) continue;   // الأسماء القصيرة ما تنطابق بغلطة
            if (words > WORDS.get(key)) continue;                         // كلمة زايدة بالرسالة = مو غلطة كتابة
            if (distance(l, key, max) > max) continue;
            var id = LOOSE.get(key);
            if (id === AMBIGUOUS || (found != null && found !== id)) return null;
            found = id;
        }
        return found;
    }

    /**
     * رقم الرمز اللي يطابق النص بالضبط بعد التطبيع، أو null.
     * @param {string} text
     * @returns {number|null}
     */
    function matchAnswer(text) {
        var k = normalize(String(text == null ? '' : text).slice(0, 80));
        if (!k) return null;
        if (INDEX.has(k)) return INDEX.get(k);
        var compact = k.replace(/ /g, '');
        if (INDEX.has(compact)) return INDEX.get(compact);
        // نفس الكلمة مكررة بالرسالة (سيارة سيارة) ← تنحسب مرة
        var words = k.split(' ');
        if (words.length > 1 && words.every(function (w) { return w === words[0]; })) return matchAnswer(words[0]);
        return looseMatch(k);
    }

    return { normalize: normalize, matchAnswer: matchAnswer, buildIndex: buildIndex, namesOf: namesOf, INDEX: INDEX, distance: distance };
});
