/**
 * نطحة — تعريف الإعدادات (شاشة الإعدادات + منطق اللعبة + التحكم عن بعد).
 * نفس شكل cowboy-duel/cd-settings.js: text · number · choice · toggle. الحفظ في localStorage.
 */
(function (root) {
    'use strict';
    var FIELDS = [
        { key: 'startSheep', type: 'choice', section: 1, label: 'عدد الأغنام اللي يبدأ بها كل لاعب', default: 5, options: [[3, '3'], [5, '5'], [10, '10'], [15, '15'], [20, '20']], desc: 'المواجهة على غنمة وحدة أو أكثر، وما تتجاوز أغنام أقل اللاعبين في المواجهة.' },
        { key: 'end', type: 'choice', section: 1, label: 'طريقة انتهاء اللعبة', default: 'target', options: [['target', 'أول من يجمع عدد من الأغنام'], ['time', 'انتهاء الوقت، وأكبر قطيع يفوز'], ['last', 'آخر لاعب يبقى معه قطيع']], desc: 'بكل الطرق يطلع اللي يفقد كل أغنامه، واللي ما يكتب بالشات خلال 20 ثانية.' },
        { key: 'target', type: 'number', section: 1, label: 'عدد الأغنام المطلوب للفوز', min: 4, max: 500, default: 20, showIf: ['end', 'target'], desc: 'لازم يكون أكثر من العدد اللي يبدأ به اللاعب.' },
        { key: 'minutes', type: 'choice', section: 1, label: 'مدة اللعبة', default: 10, options: [[5, '5 دقائق'], [10, '10 دقائق'], [15, '15 دقيقة'], [20, '20 دقيقة'], [30, '30 دقيقة']], showIf: ['end', 'time'], desc: 'إذا انتهى الوقت تكتمل المواجهة الجارية، ثم يفوز صاحب أكبر قطيع.' },
        { key: 'keyword', type: 'text', section: 2, label: 'كلمة الدخول', placeholder: 'اكتب كلمة الدخول', default: 'دخول', desc: 'المشاهد يكتبها بالشات عشان يدخل وياخذ رقم.' },
        { key: 'maxPlayers', type: 'number', section: 2, label: 'الحد الأقصى للاعبين', min: 2, max: 100, default: 100 },
        { key: 'who', type: 'choice', section: 2, label: 'من يمكنه الانضمام؟', default: 'all', options: [['all', 'الجميع'], ['followers', 'المتابعون فقط']] },
        { key: 'quality', type: 'choice', section: 3, label: 'جودة الرسومات', default: 'auto', options: [['auto', 'تلقائي'], ['high', 'عالية'], ['mid', 'متوازنة'], ['low', 'ضعيفة'], ['min', 'ضعيفة جداً']],
          desc: 'تلقائي: يختار اللي يناسب الجهاز. وبكل الخيارات تخف لحالها لو صار تقطيع.' },
        { key: 'sound', type: 'toggle', section: 3, label: 'الأصوات', default: true, desc: 'ثغاء الأغنام والحوافر والنطحة والطبول والجمهور.', options: [[false, 'متوقفة'], [true, 'مفعّلة']] }
    ];
    var SECTIONS = [{ n: 1, title: 'الأغنام والفوز', full: true }, { n: 2, title: 'الدخول' }, { n: 3, title: 'العرض والصوت' }];
    var KEY = 'sheep-duel:settings';

    function defaults() { var o = {}; FIELDS.forEach(function (f) { o[f.key] = f.default; }); return o; }
    function sanitize(v) {
        var d = defaults(), out = {}; v = v || {};
        FIELDS.forEach(function (f) {
            var x = v[f.key];
            if (f.type === 'number') { x = Math.round(+x); out[f.key] = isFinite(x) ? Math.min(f.max, Math.max(f.min, x)) : d[f.key]; }
            else if (f.type === 'text') out[f.key] = typeof x === 'string' && x.trim() ? x.trim().slice(0, 40) : d[f.key];
            else out[f.key] = f.options.some(function (o) { return o[0] === x; }) ? x : d[f.key];
        });
        out.target = Math.max(out.target, out.startSheep + 1);   // ما ينفع يفوز أحد من البداية
        return out;
    }
    function load() { try { return sanitize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return defaults(); } }
    function save(v) { v = sanitize(v); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { } return v; }

    root.SDSettings = { FIELDS: FIELDS, SECTIONS: SECTIONS, defaults: defaults, sanitize: sanitize, load: load, save: save };
}(window));
