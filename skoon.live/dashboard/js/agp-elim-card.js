/**
 * AGP ELIM CARD — owned "elimination card" (backend/collectibles:
 * user_elim_cards). Shown only when the eliminating player owns an
 * enabled card (player.elimCard = {cardKey}, attached per comment by the
 * TikTok connector); everyone else keeps the game's normal announcement.
 *
 * Shared by any game with an elimination moment:
 *   if (AGP.elimCard && AGP.elimCard.canShow(actor)) {
 *       box.innerHTML = AGP.elimCard.renderHtml(actor, target);
 *   }
 * Layout: the eliminator's photo in the right circle, the eliminated
 * player's in the left circle, "<actor> أقصى <target>" in the bottom banner.
 * البطاقة تطلع بعد لما صاحبها يطلع بنفسه أو بانتهاء الوقت (opts.reason):
 * self = صورته بالدائرتين و«X أقصى نفسه»، timeout = صورته و⏱ و«X طلع بانتهاء الوقت».
 *
 * Every position is a percentage of the card image's own pixel size
 * (CARD_TEMPLATES), so the card scales to any width. Photos sit behind the
 * frame, 8px larger than each circular hole on every side so their edges
 * hide under the gold rim.
 *
 * Requires js/agp-core.js (and js/agp-events.js for join-time preloading).
 */

window.AymanGamesPlatform = window.AymanGamesPlatform || {};

(function (AGP) {
    'use strict';

    var STYLE_ID = 'agp-elim-card-styles';

    // Resolved from this script's own URL so games at any depth
    // (games/<id>/index.html) load the image without passing a basePath.
    var ASSETS_BASE = (function () {
        var script = document.currentScript;
        var src = script && script.src;
        return src ? src.replace(/js\/agp-elim-card\.js(\?.*)?$/, 'assets/elim-cards/') : '../../assets/elim-cards/';
    }());

    // الفراشات (tpl.fx.butterflies) من js/agp-butterflies.js — يُحمَّل هنا
    // تلقائياً بدل ما نضيفه لكل صفحة لعبة.
    (function loadFx() {
        if (AGP.butterflies || document.getElementById('agp-bf-script')) return;
        var s = document.createElement('script');
        s.id = 'agp-bf-script';
        s.src = ASSETS_BASE.replace(/assets\/elim-cards\/$/, 'js/agp-butterflies.js');
        (document.head || document.documentElement).appendChild(s);
    }());

    // البطاقات المرفوعة من صفحة التصاميم (js/agp-uploaded-designs.js) — يُحمَّل تلقائياً.
    (function loadUploaded() {
        if (AGP.uploadedDesigns || document.getElementById('agp-ud-script')) return;
        var s = document.createElement('script');
        s.id = 'agp-ud-script';
        s.src = ASSETS_BASE.replace(/assets\/elim-cards\/$/, 'js/agp-uploaded-designs.js');
        (document.head || document.documentElement).appendChild(s);
    }());

    // ملف البطاقة: اسم ملف بـassets/elim-cards/، أو رابط كامل (بطاقة مرفوعة على Cloudinary).
    function asset(file) {
        return /^(https?:|blob:|data:)/i.test(String(file)) ? file : ASSETS_BASE + file;
    }

    // Keys must match ELIM_CARD_CATALOG in backend/collectibles/collectibles-service.js.
    // Boxes are in the image's own pixels: {x, y, w, h}.
    var CARD_TEMPLATES = {
        'ksa-green': {
            image: 'elim-card-ksa-green.png',
            width: 1672,
            height: 941,
            actorHole: { x: 1101, y: 341, w: 312, h: 293 },  // right circle
            targetHole: { x: 257, y: 341, w: 311, h: 294 },  // left circle
            holeBleed: 8,
            textBox: { x: 490, y: 700, w: 682, h: 95 },      // safe area inside the bottom banner
            textColor: 'linear-gradient(180deg,#fff3c4 0%,#e9c77b 45%,#b8863b 100%)'
        },
        // بطاقة الأرنب الأزرق — 1536×896. "عملية إقصاء" مطبوعة بالصورة نفسها،
        // فالجملة "X أقصى Y" تنكتب بالمساحة الكريمية تحت الخط الفاصل السفلي
        // (أضيق من لوح السعودية → fontScale)، بلون أزرق يناسب الخلفية الفاتحة.
        'blue-bunny': {
            image: 'elim-card-blue-bunny.png',
            width: 1536,
            height: 896,
            actorHole: { x: 1036, y: 249, w: 240, h: 240 },  // right circle
            targetHole: { x: 259, y: 250, w: 241, h: 240 },  // left circle
            holeBleed: 6,
            textBox: { x: 560, y: 498, w: 416, h: 74 },      // under the lower divider, above the bunny
            textColor: 'linear-gradient(180deg,#6f9be0 0%,#3d68b8 55%,#2a4c8f 100%)',
            textFilter: 'drop-shadow(0 .1cqw .12cqw rgba(255,255,255,.9))',
            fontScale: 0.66,
            sound: 'elim-card-blue-bunny.wav'                  // "poof" ناعم + أجراس سحرية
        },
        // بطاقة الريس الكريستالية — 1672×941. "الريس" و"عملية إقصاء" مطبوعة
        // بالصورة، فالجملة "X أقصى Y" تنكتب تحت الخط الفاصل فوق الجوهرة السفلية.
        'crystal-crown': {
            image: 'elim-card-crystal-crown.png',
            width: 1672,
            height: 941,
            actorHole: { x: 1090, y: 218, w: 381, h: 364 },  // right circle
            targetHole: { x: 199, y: 219, w: 381, h: 363 },  // left circle
            holeBleed: 8,
            textBox: { x: 600, y: 596, w: 472, h: 60 },      // under the divider, above the lower gem
            textColor: 'linear-gradient(180deg,#2c5aa8 0%,#163a7a 55%,#0b2457 100%)',
            textFilter: 'drop-shadow(0 0 .25cqw rgba(255,255,255,.95)) drop-shadow(0 0 .12cqw #fff)',
            fontScale: 0.72,
            avatarBg: '#0f2a5c',
            sound: 'elim-card-crystal-crown.mp3'
        },
        // البجعة الوردية — منح محدود (حصري لشخص واحد). 1640×959. "عملية
        // إقصاء" مطبوعة باللوح الأوسط ولا يوجد مكان كافٍ للجملة، فالبطاقة
        // بدون textBox (الصورتين فقط) — بطلب صاحب المشروع.
        'pink-swan': {
            image: 'elim-card-pink-swan.png',
            width: 1640,
            height: 959,
            actorHole: { x: 1158, y: 286, w: 319, h: 312 },  // right circle
            targetHole: { x: 164, y: 286, w: 319, h: 311 },  // left circle
            holeBleed: 8,
            avatarBg: '#f7dbe4',
            sound: 'elim-card-pink-swan.mp3'
        },
        // عزوز (جماجم وسلاسل فضية) — منح محدود. 1641×959. الصورة الأصلية بدون
        // شفافية: الخلفية والدائرتين فُرّغت. "عملية إقصاء" مطبوعة باللوح الأوسط،
        // فالبطاقة بدون textBox (الصورتين فقط) مثل البجعة الوردية.
        'azooz': {
            image: 'elim-card-azooz.png',
            width: 1641,
            height: 959,
            actorHole: { x: 1127, y: 212, w: 307, h: 295 },  // right circle
            targetHole: { x: 205, y: 212, w: 304, h: 295 },  // left circle
            holeBleed: 8,
            avatarBg: '#111216',
            sound: 'elim-card-azooz.mp3'
        },
        // القطة الزرقاء — منح محدود. 1642×958. "عملية إقصاء" مطبوعة باللوح
        // الأوسط، فالبطاقة بدون textBox (الصورتين فقط) مثل البجعة الوردية.
        // الدائرتين = حدود الفتحتين الشفافتين بالبكسل. الصوت = المقطع الجديد
        // اللي أرسله صاحب المشروع كامل (3.5 ثانية)، بمستوى -16 LUFS.
        // تصميم ستيتش (بدل القطة القديمة، نفس المفتاح والاسم والصوت) — الأصل JPG
        // 1079×609 بخلفية بيضاء: فُرّغت الخلفية والدائرتين، وكُبّر على عرض 1642
        // ووُسّط على 958. «عملية اقصاء» مطبوعة، والجملة "X أقصى Y" بالشريط الكحلي.
        'blue-kitty': {
            image: 'elim-card-blue-kitty-stitch.png',
            width: 1642,
            height: 958,
            actorHole: { x: 1166, y: 284, w: 330, h: 342 },  // right circle
            targetHole: { x: 143, y: 284, w: 330, h: 342 },  // left circle
            holeBleed: 8,
            textBox: { x: 300, y: 680, w: 1040, h: 143 },     // inside the navy bottom bar
            textColor: 'linear-gradient(180deg,#ffffff 0%,#dbeaff 50%,#9cc4ff 100%)',
            fontScale: 1.3,
            avatarBg: '#0b2a6b',
            // نور أزرق ثلجي على الشريط والدائرتين ينبض مع الصوت (7 × 500ms = طول المقطع)
            glow: { box: { x: 269, y: 665, w: 1103, h: 173 }, rgb: '150,205,255', beats: 7, beatMs: 500, holes: true },
            sound: 'elim-card-blue-kitty.mp3'
        },
        // الفرس المجنّح الأسود — منح محدود (باكج مع إطار frame-black-pegasus.png).
        // الأصل JPG 1080×1135 بخلفية بيضاء ومربعات شفافية مرسومة بالدائرتين:
        // فُرّغت الخلفية والدائرتين لشفافية حقيقية، وقُص الفراغ ووُسّط على
        // 1642×958. ما فيها "عملية إقصاء" مطبوعة، فالجملة "X أقصى Y" تنكتب
        // داخل اللوح الأسود الأوسط (رفيع → fontScale) بتدرّج ذهبي. بدون صوت حالياً.
        'black-pegasus': {
            image: 'elim-card-black-pegasus.png',
            width: 1642,
            height: 958,
            actorHole: { x: 1190, y: 430, w: 304, h: 292 },  // right circle
            targetHole: { x: 145, y: 432, w: 306, h: 290 },  // left circle
            holeBleed: 8,
            textBox: { x: 521, y: 539, w: 599, h: 62 },      // inside the black plate
            textColor: 'linear-gradient(180deg,#fff3c4 0%,#e9c77b 45%,#b8863b 100%)',
            fontScale: 0.85,
            avatarBg: '#111216'
        },
        // الخفاش الذهبي — منح محدود (باكج مع frame-gold-bat.png وبطاقة الفوز).
        // الأصل JPG 1079×630 بخلفية بيضاء: فُرّغت الخلفية والدائرتين لشفافية
        // حقيقية، وتعبّت خلفية «عملية إقصاء» بأسود متدرّج، وكُبّرت بنفس النسبة
        // على 1642×958. الجملة "X أقصى Y" بالشريط الأبيض السفلي (277→1364 ×
        // 653→826، تحت شعار الوسط) بنص أسود. الصوت أول 2.8 ثانية من مقطع صاحب
        // المشروع مع خفوت بالنهاية، بمستوى -16 LUFS.
        'gold-bat': {
            image: 'elim-card-gold-bat.png',
            width: 1642,
            height: 958,
            actorHole: { x: 1139, y: 240, w: 353, h: 347 },  // right circle
            targetHole: { x: 146, y: 240, w: 354, h: 345 },  // left circle
            holeBleed: 8,
            textBox: { x: 330, y: 695, w: 982, h: 115 },      // inside the white bottom bar
            textColor: 'linear-gradient(180deg,#3a3a3a 0%,#161616 55%,#000 100%)',
            textFilter: 'drop-shadow(0 0 .12cqw rgba(255,255,255,.9))',
            fontScale: 0.85,
            avatarBg: '#111216',
            sound: 'elim-card-gold-bat.mp3'
        },
        // التاج المجنّح — منح محدود. الأصل JPG 1008×516 بخلفية سوداء: فُرّغت
        // الخلفية والدائرتين لشفافية حقيقية، وكُبّرت بنفس النسبة على 1642×958.
        // "عملية اقصاء" مطبوعة باللوح الأوسط، فالبطاقة بدون textBox (الصورتين
        // فقط). الصوت مقطع صاحب المشروع كامل (ثانية وحدة) بمستوى -16 LUFS:
        // يشتغل مرة وحدة لما تظهر البطاقة، وباقي وقتها صامت.
        'winged-crown': {
            image: 'elim-card-winged-crown.png',
            width: 1642,
            height: 958,
            actorHole: { x: 1125, y: 298, w: 340, h: 352 },  // right circle
            targetHole: { x: 192, y: 296, w: 362, h: 359 },  // left circle
            holeBleed: 8,
            avatarBg: '#f3e6c8',
            sound: 'elim-card-winged-crown.mp3'
        },
        // عملية إقصاء (الشاب والجناحين السوداء) — منح محدود. الأصل 1254×1254
        // بمربعات شفافية مرسومة: فُرّغت الخلفية والدائرتين، وقُص الفراغ ووُسّط
        // على 1642×958. الجملة "X أقصى Y" داخل الشريط الأسود السفلي بتدرّج فضي،
        // وفوق الشريط نور يشع مع الصوت (glow). الصوت مقطع صاحب المشروع (4 ثواني)
        // بمستوى -16 LUFS مع خفوت بالنهاية.
        'operation': {
            image: 'elim-card-operation.png',
            width: 1642,
            height: 958,
            actorHole: { x: 1121, y: 343, w: 281, h: 319 },  // right circle
            targetHole: { x: 243, y: 343, w: 284, h: 319 },  // left circle
            holeBleed: 8,
            textBox: { x: 420, y: 730, w: 795, h: 117 },      // inside the black bottom bar
            textColor: 'linear-gradient(180deg,#ffffff 0%,#dfe3ea 45%,#9aa1ad 100%)',
            fontScale: 1.35,
            avatarBg: '#111216',
            // الاسمين بلونين: اللي أقصى ذهبي، واللي انقصى أحمر، و«أقصى» فضي
            actorColor: 'linear-gradient(180deg,#fff3c4 0%,#f0cf7f 45%,#c08d3a 100%)',
            targetColor: 'linear-gradient(180deg,#ffd0d0 0%,#ff6b6b 50%,#c22a2a 100%)',
            glow: { box: { x: 357, y: 715, w: 921, h: 147 }, rgb: '225,232,255', beats: 8, beatMs: 500, holes: true },
            sound: 'elim-card-operation.mp3'
        },
        // القطة الوردية (قطة بيضاء وغيوم وردية) — منح محدود. الأصل JPG 1280×720
        // بخلفية بيضاء: فُرّغت الخلفية (الأبيض الصافي بس، فشعر القطة الأبيض
        // يبقى) والدائرتين، وانشالت بقع سوداء تحت الأشرطة، وكُبّرت على 1642×958.
        // "عملية اقصاء" مطبوعة، والجملة "X أقصى Y" باللوح الوردي السفلي.
        'pink-kitty': {
            image: 'elim-card-pink-kitty.png',
            width: 1642,
            height: 958,
            actorHole: { x: 1160, y: 181, w: 343, h: 360 },  // right circle
            targetHole: { x: 139, y: 181, w: 343, h: 360 },  // left circle
            holeBleed: 8,
            textBox: { x: 372, y: 648, w: 892, h: 131 },      // inside the pink bottom plate
            textColor: 'linear-gradient(180deg,#e0558a 0%,#b52a60 55%,#7d1742 100%)',
            textFilter: 'drop-shadow(0 0 .15cqw rgba(255,255,255,.9))',
            fontScale: 1.4,
            avatarBg: '#fde4ea',
            // الصوت أول 2.9 ثانية من مقطع صاحب المشروع (نهاية أول جملة موسيقية)،
            // -16 LUFS مع خفوت آخر 0.4 ثانية — يخلص مع نافذة الروليت (3 ثواني).
            sound: 'elim-card-pink-kitty.mp3',
            // fx: ظهور ناعم + ومضة وردية وانفجار قلوب، قلوب تطلع بهدوء، نبضة على
            // الدائرتين ولمعة مع ضربات الصوت، واختفاء ناعم من 2.45 ثانية (outroMs).
            fx: { totalMs: 2900, outroMs: 2450, accents: [820, 1390, 1940], sweeps: [[320, 900], [1390, 1950]], rgb: '255,120,170', burst: 'heart', floaters: 9 },
            petal: ['#ff8fb8', '#e0457f'],
            // لمعات خفيفة جداً (js/agp-butterflies.js): [x%, y%, حجم% من العرض]
            sparkles: [[50.6, 8, 2.4], [56, 33, 2], [10.7, 10, 2.4], [89, 10, 2.4], [18.7, 72, 2], [81.8, 74, 2], [49.8, 91, 2.2], [97.8, 41.5, 1.8]],
            sparkleRgb: '255,200,220'
        },
        // الفينيق الناري (فينيق بين حلقتين نار ولوح أحمر) — 1642×958. الأصل JPG
        // بخلفية بيضاء: فُرّغت الخلفية والدائرتين وكل الفراغات البيضاء بين النار
        // (مع تنعيم الحواف ضد الأبيض)، وقُص الفراغ ووُسّع التصميم على كامل البطاقة.
        // الجملة "X أقصى Y" باللوح الأحمر السفلي. الصوت أول 3 ثواني من مقطع صاحب
        // المشروع (طقطقة نار)، -16 LUFS مع دخول وخفوت ناعمين.
        // fx.fire: البطاقة تنكشف من تحت لفوق كأن النار تطلع وتكوّنها، وبعدها حركة
        // خفيفة: أطراف النار تتموّج بهدوء، توهج دافي، جمر قليل، ودفء على صورة اللي
        // انقصى. تختفي بهدوء من 2.6 ثانية.
        'phoenix': {
            image: 'elim-card-phoenix.png',
            width: 1642,
            height: 958,
            actorHole: { x: 1101, y: 265, w: 360, h: 360 },  // right circle
            targetHole: { x: 128, y: 265, w: 364, h: 365 },  // left circle
            holeBleed: 8,
            textBox: { x: 360, y: 783, w: 887, h: 93 },      // inside the red bottom plate
            textColor: 'linear-gradient(180deg,#fff6d0 0%,#ffcf5a 45%,#e8891e 100%)',
            textFilter: 'drop-shadow(0 .12cqw .18cqw rgba(60,0,0,.9))',
            fontScale: 1.5,
            avatarBg: '#1a0703',
            sound: 'elim-card-phoenix.mp3',
            fx: { fire: true, totalMs: 3000, outroMs: 2600 },
            // fire: البطاقة تنرسم من core (بدون أطراف النار) وفوقها flames تتموّج (fireFxHtml).
            fire: { core: 'elim-card-phoenix-core.webp', flames: 'elim-card-phoenix-flames.webp' }
        },
        // ذئاب الجحيم — منح محدود. WebP متحرك (884×504، 12 إطار/ثانية، 6 ثواني
        // يتكرر) من مقطع Grok بخلفية سوداء: فُرّغ الأسود والدائرتين، وانشالت أول
        // لقطة (بيضاء)، وانضاف فراغ شفاف حوله، وآذان الرؤوس المقصوصة بحافة المقطع
        // تتلاشى بنعومة. «عملية إقصاء» مطبوعة باللوح الأوسط. الدائرتين مقاستين
        // من كل اللقطات (نصف قطر ≈99 هنا)، والصور تملاها كاملة تحت الحلقة.
        // الصوت من مقطع صاحب المشروع (Cerberus sounds) كامل 5.9 ثانية، -16 LUFS.
        'cerberus': {
            durationMs: 6000, // مدة حركة البطاقة — الألعاب تخلي نافذة الإقصاء لين تخلص (holdMs)
            image: 'elim-card-cerberus.webp',
            width: 884,
            height: 504,
            actorHole: { x: 604, y: 164, w: 197, h: 197 },   // right circle
            targetHole: { x: 81, y: 163, w: 198, h: 198 },   // left circle
            holeBleed: 8,
            textBox: { x: 274, y: 386, w: 336, h: 41 },      // inside the glowing bottom plate
            textColor: 'linear-gradient(180deg,#ffffff 0%,#ffd9c2 45%,#ff8a4a 100%)',
            textFilter: 'drop-shadow(0 .12cqw .2cqw rgba(0,0,0,.95))',
            avatarBg: '#140607',
            zoom: 1.05,
            sound: 'elim-card-cerberus.mp3',
            replay: true
        },
        // الثعبان الأسود — منح محدود. WebP متحرك (876×524، 24 إطار/ثانية، 4 ثواني
        // ويوقف على آخر إطار) من مقطع Grok بخلفية خضراء: فُرّغ الأخضر، وأُضيف
        // فراغ شفاف 70px حوله، وتلاشت حواف القطع (جسم الثعبان من فوق والكريستالات
        // من اليسار) بدل الخط المستقيم. الثعبان ينزل ويعض الدائرة اليسار (اللي
        // انقصى) ~1.58 ثانية، وتنفجر الكريستالات حولها. الصوت صوت المقطع نفسه.
        // replay: كل ظهور جديد يبدأ المقطع من أوله (شوف replaySrc).
        // shatter: صورة اللي انقصى تومض وتتشقق مع العضة، وتتكسر قطع تطيح وتختفي.
        'black-serpent': {
            durationMs: 4050, // مدة حركة البطاقة — الألعاب تخلي نافذة الإقصاء لين تخلص (holdMs)
            image: 'elim-card-black-serpent.webp',
            width: 876,
            height: 524,
            actorHole: { x: 523, y: 168, w: 176, h: 176 },   // right circle
            targetHole: { x: 175, y: 168, w: 176, h: 176 },  // left circle (the snake strikes it)
            holeBleed: 8,
            textBox: { x: 262, y: 377, w: 352, h: 34 },      // the dark band inside the bottom plate
            textColor: 'linear-gradient(180deg,#ffffff 0%,#ffd6d6 45%,#ff6a6a 100%)',
            textFilter: 'drop-shadow(0 .12cqw .2cqw rgba(0,0,0,.95))',
            avatarBg: '#140607',
            zoom: 1.3, // حولها 70px شفافة (عشان ما ينقص شي) — تتكبر لتطلع بحجم باقي البطاقات
            sound: 'elim-card-black-serpent.mp3',
            replay: true,
            shatter: { hitMs: 1580, crackMs: 1650, breakMs: 1950 }
        },
        // حتحت — منح محدود. WebP متحرك (868×440، 15 إطار/ثانية، 6 ثواني ويوقف على
        // آخر إطار) من مقطع بخلفية بيضاء 1248×704: فُرّغ الأبيض (التوهج الأزرق شفاف
        // ناعم)، وأُضيف فراغ شفاف 70px يمين ويسار عشان ما تنقص جواهر الحلقة، وتلاشي
        // 16px بس على حافة المقطع (ضوء الانفجار يوصلها). الفارس بالنص يطعن
        // الدائرة اليسار (اللي انقصى) بالرمح ~2.4 ثانية وتنفجر بضوء أزرق؛ لب الانفجار
        // أبيض مثل الخلفية، فداخل الدائرة يبقى صلب من الضربة ويغطي الصورة، والهالة
        // حولها تختفي مع الانفجار. الدائرتين ثابتتين بكل المقطع (اليسار 100→394 ×
        // 205→499 واليمين 850→1150 × 202→502 على 1248×704). ما فيه لوح للنص،
        // فـ«X أقصى Y» تحت البطاقة. الصوت صوت المقطع نفسه بمستوى وسط (~-19.5 LUFS).
        'hathat': {
            durationMs: 6100, // مدة حركة البطاقة — الألعاب تخلي نافذة الإقصاء لين تخلص (holdMs)
            image: 'elim-card-hathat.webp',
            width: 918,
            height: 440,
            actorHole: { x: 600, y: 126, w: 188, h: 188 },   // right circle
            targetHole: { x: 131, y: 128, w: 184, h: 184 },   // left circle (the trident strikes it)
            holeBleed: 6,
            textBox: { x: 275, y: 368, w: 368, h: 38 },      // under the card (no banner in the design)
            textColor: 'linear-gradient(180deg,#ffffff 0%,#dff6ff 45%,#8fd3f0 100%)',
            textFilter: 'drop-shadow(0 .12cqw .25cqw rgba(0,10,30,.95))',
            avatarBg: '#071927',
            // حولها فراغ شفاف (110px على المقطع، يسار فيه تكملة أشعة الانفجار اللي المقطع
            // الأصلي قاصها، والانفجار ينتهي بدائرة تتلاشى) — تتكبر لحجم باقي البطاقات
            zoom: 1.216,
            sound: 'elim-card-hathat.mp3',
            replay: true
        },
        // سبايدر — WebP متحرك (863×521، 24 إطار/ثانية، 4 ثواني ويوقف على آخر
        // إطار) من مقطع Grok بخلفية سوداء: فُرّغ الأسود (والفراغات بين خيوط الشبكة)،
        // وأُضيف فراغ شفاف حوله (60px فوق و50 بالباقي على المقطع الأصلي) عشان ما
        // ينقص شي، وانبنت قمة رأس سبايدر مان اللي كانت مقصوصة بحافة المقطع.
        // سبايدر مان (يمين = اللي أقصى) يرمي الشبكة على الدائرة اليسار (اللي انقصى)
        // وتهتز ~2.1→2.9 ثانية — follow يخلي الصورة تهتز معها. الصوت أول 4.1
        // ثانية من مقطع صاحب المشروع، أخفض 3 dB، وخفوت بالنهاية. مقاس على المقطع نفسه: اليمين
        // 880→1143 × 214→477، اليسار 114→383 × 207→477، اللوح 367→973 × 528→596.
        'spider': {
            durationMs: 4080, // مدة حركة البطاقة — الألعاب تخلي نافذة الإقصاء لين تخلص (holdMs)
            image: 'elim-card-spider.webp',
            width: 863,
            height: 521,
            actorHole: { x: 595, y: 175, w: 169, h: 169 },   // right circle (Spider-Man)
            targetHole: { x: 105, y: 171, w: 173, h: 173 },  // left circle (caught in the web)
            holeBleed: 8,
            textBox: { x: 267, y: 376, w: 388, h: 44 },      // inside the red bottom plate
            textColor: 'linear-gradient(180deg,#ffffff 0%,#ffe0e0 50%,#ffb3b3 100%)',
            textFilter: 'drop-shadow(0 .12cqw .2cqw rgba(40,0,0,.95))',
            avatarBg: '#14040a',
            zoom: 1.1, // الفراغ الشفاف حولها — تتكبر لتطلع بحجم باقي البطاقات
            sound: 'elim-card-spider.mp3',
            replay: true,
            follow: { ms: 4032, frames: [[0, 0, 0], [33.33, 0, 0], [34.38, -0.17, 0], [36.46, -0.17, 0], [37.5, -0.34, 0], [48.96, -0.34, 0], [50, -0.51, -0.34], [51.04, -1.02, -0.68], [52.08, -1.86, -1.19], [53.12, -2.37, -2.2], [54.17, -2.54, -3.22], [55.21, -2.37, -4.41], [56.25, -2.03, -5.25], [57.29, -1.69, -5.76], [58.33, -1.69, -6.1], [59.38, -1.69, -6.61], [60.42, -1.86, -6.78], [61.46, -2.03, -6.95], [62.5, -2.37, -6.78], [63.54, -2.2, -5.93], [64.58, -1.53, -4.92], [65.62, -2.88, -3.9], [66.67, -4.07, -2.37], [67.71, -1.36, -0.68], [68.75, 1.69, 0.34], [69.79, -0.34, -0.34], [70.83, -1.69, -1.02], [71.88, -0.34, -0.17], [72.92, 0.68, -0.17], [73.96, -0.68, -0.51], [75, -0.68, -0.34], [76.04, 0.51, 0], [77.08, 0.34, 0], [78.12, 0, -0.17], [79.17, 0.34, 0], [80.21, 0, 0], [81.25, -0.17, 0], [100, -0.17, 0]] }
        },
        // أندروميدا (هلال وشمس وغيوم بنفسجية) — منح محدود. مقطع صاحب المشروع
        // (LiveNebula) كما هو: كل الحركة حركة المقطع المعتمد بلقطاته، بدون أي حركة مضافة، وانشال الأخضر بس.
        // video: MP4 (854×480، 6 ثواني، 1.5MB) النص الفوقي ألوانه والنص التحتي شفافيته،
        // ويرسمه agp-ec-video. الدوائر تتحرك بالمقطع، فـtracks = مكان الدائرة بكل لقطة
        // (إزاحة x بالبكسل من لقطة from)، والصورة تنتقل بنفس لحظة رسم اللقطة، فما
        // تنفصل عن دائرتها. image = أول لقطة (تطلع لين يبدأ المقطع، وللقوائم).
        // الصوت صوت المقطع مخفّض 10 dB.
        'andromeda': {
            durationMs: 6000,
            image: 'elim-card-andromeda.webp',
            video: 'elim-card-andromeda.mp4',
            fps: 30,
            width: 854,
            height: 480,
            actorHole: { x: 518.6, y: 77.8, w: 168.1, h: 168 },   // right circle
            targetHole: { x: 167.2, y: 77.8, w: 168.1, h: 168 },  // left circle (the bolt strikes it)
            holeBleed: 3.5,
            textBox: { x: 191, y: 304, w: 471, h: 71 },
            textColor: 'linear-gradient(180deg,#ffffff 0%,#f3e4ff 45%,#ffd58a 100%)',
            textFilter: 'drop-shadow(0 .1cqw .2cqw rgba(8,0,30,1)) drop-shadow(0 0 .7cqw rgba(20,0,60,.9))',
            fontScale: 1.75,
            avatarBg: '#150a2e',
            sound: 'elim-card-andromeda.mp3',
            tracks: {
                target: { from: 58, dx: [0, -6.2, -6.2, -21.8, -31.6, -31.6, -53.8, -66.7, -66.7, -96.1, -112.5, -112.5, -148.6, -168.6, -168.6, -211.3, -234.4, -234.4, -283.8, -310, -310, -366.5, -366.5] },
                actor: { from: 87, dx: [0, -0.4, -0.9, -0.9, -3.6, -5.3, -5.3, -11.6, -15.6, -15.6, -24.9, -30.7, -30.7, -44, -51.2, -51.2, -66.3, -74.3, -74.3, -90.7, -99.2, -99.2, -115.2, -122.8, -122.8, -137, -143.2, -143.2, -154.8, -159.7, -159.7, -167.2, -170.4, -170.4, -174.4, -175.3, -175.3, -176.6, -176.6] }
            }
        },
        // سيلفر (قرصان ودفّة وأعلام سوداء) — منح محدود. WebP متحرك (1248×728، 8 ثواني)
        // من مقطع Grok بخلفية خضراء: فُرّغ الأخضر والدائرتين، والشخصية بس تتحرك وباقي
        // التصميم ثابت. لقطات الضحك مرتبة على ضربات الصوت (كل فتحة فم على «ها»)، فأي
        // تغيير بالصوت يحتاج ترتيب جديد للقطات. الشريط مكتوب فيه Silver، فالبطاقة بدون
        // جملة (الصورتين بس) بطلب صاحب المشروع. الصوت مقطعه كامل (7.6 ثانية، -16 LUFS).
        'silver': {
            durationMs: 7600,
            image: 'elim-card-silver.webp',
            width: 1248,
            height: 728,
            actorHole: { x: 810, y: 214, w: 336, h: 316 },   // right circle
            targetHole: { x: 102, y: 212, w: 338, h: 316 },  // left circle
            holeBleed: 8,
            avatarBg: '#0e0f16',
            // ظهور واختفاء بزوم (agp-ec-show)، وقبل النهاية صورة اللي انقصى تحمر بخفة وتصغر.
            show: { targetOutMs: 6400, outMs: 7400 },
            sound: 'elim-card-silver.mp3',
            replay: true
        },
        // الزنبق الأحمر (تاج وفراشات وزنبق أحمر) — منح محدود. الأصل JPG 1080×607
        // بخلفية سوداء: فُرّغت الخلفية والدائرتين، وكُبّرت بنفس النسبة على
        // 1642×958. «عملية إقصاء» مطبوعة باللوح الأوسط فبدون جملة. التاج على
        // الدائرة اليسار، فاللي أقصى باليسار هنا (عكس باقي البطاقات).
        // الصوت أول 4.3 ثانية من مقطع صاحب المشروع، -16 LUFS مع خفوت بالنهاية.
        // fx: ومضة وبتلات عند الظهور، نبضة على الدائرتين ولمعة على الإطار مع
        // ضربات الصوت (accents)، وفراشات تطير حول البطاقة وتمشي مع نهاية الصوت.
        'red-lily': {
            image: 'elim-card-red-lily.png',
            width: 1642,
            height: 958,
            actorHole: { x: 220, y: 282, w: 341, h: 350 },   // left circle (crown)
            targetHole: { x: 1090, y: 291, w: 353, h: 342 }, // right circle
            holeBleed: 8,
            avatarBg: '#1a0507',
            sound: 'elim-card-red-lily.mp3',
            fx: { skin: 'red-lily', totalMs: 4300, leaveMs: 3600, accents: [1220, 2350, 3530], sweeps: [[450, 1050], [1220, 1800], [3530, 4000]], rgb: '255,50,80' },
            // لون الباكج (elimCard.color من backend SKIN_COLORS): صورة ملونة + لون النبضات والبتلات.
            colors: {
                blue:   { image: 'elim-card-red-lily-blue.webp', rgb: '70,140,255', petal: ['#4d8dff', '#0b2f8a'] },
                purple: { image: 'elim-card-red-lily-purple.webp', rgb: '170,90,255', petal: ['#a65bff', '#3d0a8a'] },
                pink:   { image: 'elim-card-red-lily-pink.webp', rgb: '255,70,170', petal: ['#ff4fb0', '#8a0a52'] },
                green:  { image: 'elim-card-red-lily-green.webp', rgb: '60,220,120', petal: ['#3ddc7a', '#0a6b30'] },
                gold:   { image: 'elim-card-red-lily-gold.webp', rgb: '255,190,60', petal: ['#ffc23d', '#8a5a07'] }
            }
        }
    };

    function escapeHtml(value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function playerName(player) {
        return (player && (player.name || player.id)) || '—';
    }

    function pct(value, total) {
        return (value / total * 100).toFixed(3) + '%';
    }

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
            '.agp-elimcard{position:relative;width:100%;container-type:inline-size;direction:rtl;}',
            '.agp-elimcard-frame{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;display:block;}',
            // البطاقات المرفوعة (tpl.up): توهج حول شكل البطاقة يتنفس، ولمعة تمر عليها.
            '.agp-elimcard-frame.agp-ec-upglow{animation:agp-ec-upglow 2.4s ease-in-out infinite;}',
            '@keyframes agp-ec-upglow{0%,100%{filter:drop-shadow(0 0 .5cqw rgba(var(--agp-ec-ug),.75)) drop-shadow(0 0 1.4cqw rgba(var(--agp-ec-ug),.35))}',
            '50%{filter:drop-shadow(0 0 1cqw rgba(var(--agp-ec-ug),.95)) drop-shadow(0 0 2.6cqw rgba(var(--agp-ec-ug),.55))}}',
            '.agp-ec-upshine{position:absolute;inset:0;z-index:4;pointer-events:none;overflow:hidden;mix-blend-mode:screen;-webkit-mask-size:100% 100%;mask-size:100% 100%;}',
            '.agp-ec-upshine::before{content:"";position:absolute;top:-20%;left:-40%;width:22%;height:140%;',
            'background:linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent);transform:skewX(-20deg);',
            'animation:agp-ec-upshine 3.2s ease-in-out .3s infinite;}',
            '@keyframes agp-ec-upshine{0%{left:-40%}55%,100%{left:120%}}',
            '@media (prefers-reduced-motion:reduce){.agp-elimcard-frame.agp-ec-upglow{animation:none;filter:drop-shadow(0 0 .8cqw rgba(var(--agp-ec-ug),.8))}.agp-ec-upshine::before{animation:none;opacity:0}}',
            '.agp-elimcard-avatar{position:absolute;z-index:1;border-radius:50%;overflow:hidden;background:#0d3b2c;}',
            '.agp-elimcard-avatar img{width:100%;height:100%;object-fit:cover;display:block;}',
            '.agp-elimcard-avatar-fallback{width:100%;height:100%;display:flex;align-items:center;justify-content:center;',
            'color:#e9c77b;font-weight:800;font-size:6cqw;}',
            // بطاقات الفيديو (tpl.video): الصورتين تنقص عند حافة المقطع مثل الدوائر.
            '.agp-ec-clip{position:absolute;inset:0;z-index:1;overflow:hidden;}',
            'agp-ec-video{position:absolute;inset:0;z-index:2;display:block;pointer-events:none;}',
            'agp-ec-video canvas{position:absolute;inset:0;width:100%;height:100%;display:block;}',
            '.agp-elimcard-text{position:absolute;z-index:3;display:flex;align-items:center;justify-content:center;',
            'text-align:center;font-family:"Cairo","Noto Kufi Arabic",sans-serif;font-weight:900;line-height:1.1;',
            'white-space:nowrap;overflow:hidden;-webkit-background-clip:text;background-clip:text;color:transparent;',
            'filter:drop-shadow(0 .15cqw .2cqw rgba(0,0,0,.7));}',
            // نور الشريط (tpl.glow): هالة حول الشريط تنبض مع الصوت، ولمعة ضوء
            // تمر عليه، وبعد ما يخلص الصوت يبقى توهج هادي يتنفس.
            '.agp-elimcard-glow{position:absolute;z-index:3;pointer-events:none;border-radius:999px;',
            '--g:var(--agp-ec-rgb,225,232,255);',
            'box-shadow:0 0 1.2cqw .25cqw rgba(var(--g),.55),inset 0 0 1.6cqw rgba(var(--g),.35);',
            'animation:agp-ec-pulse var(--beat,500ms) ease-out var(--beats,8),agp-ec-breathe 2.6s ease-in-out var(--total,4000ms) infinite;}',
            '.agp-elimcard-glow-sweep{position:absolute;inset:0;border-radius:inherit;overflow:hidden;}',
            '.agp-elimcard-glow-sweep::before{content:"";position:absolute;top:-10%;bottom:-10%;left:-60%;width:32%;',
            'background:linear-gradient(100deg,transparent 0%,rgba(var(--g),.25) 30%,rgba(255,255,255,.9) 50%,rgba(var(--g),.25) 70%,transparent 100%);',
            'mix-blend-mode:screen;filter:blur(.25cqw);transform:skewX(-18deg);',
            'animation:agp-ec-sweep calc(var(--total,4000ms) / 3) ease-in-out 3;}',
            '@keyframes agp-ec-pulse{0%{box-shadow:0 0 3.2cqw 1cqw rgba(var(--g),.95),inset 0 0 2.6cqw rgba(var(--g),.75)}',
            '100%{box-shadow:0 0 1.2cqw .25cqw rgba(var(--g),.45),inset 0 0 1.4cqw rgba(var(--g),.28)}}',
            '@keyframes agp-ec-breathe{0%,100%{box-shadow:0 0 1cqw .2cqw rgba(var(--g),.35),inset 0 0 1.2cqw rgba(var(--g),.22)}',
            '50%{box-shadow:0 0 1.8cqw .45cqw rgba(var(--g),.6),inset 0 0 1.8cqw rgba(var(--g),.38)}}',
            '@keyframes agp-ec-sweep{0%{left:-60%}100%{left:115%}}',
            // نفس النور على دائرتي الصور (glow.holes): الحلقة تنبض، ونقطة ضوء تدور حولها.
            '@property --agp-ec-a{syntax:"<angle>";inherits:false;initial-value:0deg}',
            '.agp-elimcard-glow.agp-elimcard-ring{border-radius:50%;}',
            '.agp-elimcard-ring-spin{position:absolute;inset:-3%;border-radius:50%;',
            'background:conic-gradient(from var(--agp-ec-a),transparent 0deg,transparent 250deg,rgba(var(--g),.35) 300deg,#fff 345deg,transparent 360deg);',
            '-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 1.1cqw),#000 calc(100% - .9cqw),#000 calc(100% - .2cqw),transparent 100%);',
            'mask:radial-gradient(closest-side,transparent calc(100% - 1.1cqw),#000 calc(100% - .9cqw),#000 calc(100% - .2cqw),transparent 100%);',
            'filter:blur(.15cqw) drop-shadow(0 0 .6cqw rgba(var(--g),.9));',
            'animation:agp-ec-spin calc(var(--total,4000ms) / 2) linear 2,agp-ec-spin 6s linear var(--total,4000ms) infinite;}',
            '@keyframes agp-ec-spin{to{--agp-ec-a:360deg}}',
            // tpl.fx — كل الحركة transform/opacity بس (كرت الشاشة).
            '.agp-ec-flash{position:absolute;inset:-6% -4%;z-index:5;pointer-events:none;mix-blend-mode:screen;',
            'background:radial-gradient(ellipse at 50% 50%,rgba(255,242,235,.95) 0%,rgba(255,70,90,.5) 22%,rgba(140,0,20,0) 60%);',
            'animation:agp-ec-flash .8s ease-out both;}',
            '@keyframes agp-ec-flash{0%{opacity:0;transform:scale(.25)}18%{opacity:.95}100%{opacity:0;transform:scale(1.15)}}',
            '.agp-ec-pulse{position:absolute;z-index:3;border-radius:50%;pointer-events:none;mix-blend-mode:screen;opacity:0;',
            'background:radial-gradient(circle,rgba(var(--g),0) 50%,rgba(var(--g),.7) 58%,rgba(var(--g),0) 67%);}',
            '.agp-ec-sweep{position:absolute;inset:0;z-index:4;pointer-events:none;overflow:hidden;mix-blend-mode:screen;',
            '-webkit-mask-size:100% 100%;mask-size:100% 100%;}',
            '.agp-ec-band{position:absolute;top:-20%;left:0;height:140%;width:24%;opacity:0;',
            'background:linear-gradient(90deg,transparent,rgba(255,236,225,.85),transparent);}',
            '.agp-ec-petal{position:absolute;left:50%;top:50%;width:1.5cqw;height:.85cqw;margin:-.42cqw 0 0 -.75cqw;z-index:5;pointer-events:none;',
            'border-radius:70% 10% 70% 10%;background:linear-gradient(135deg,var(--p1,#ff3a4e),var(--p2,#9e0718));opacity:0;',
            'animation:agp-ec-petal var(--t,1.8s) cubic-bezier(.15,.7,.3,1) var(--d,0s) both;}',
            '@keyframes agp-ec-petal{0%{opacity:0;transform:translate(0,0) rotate(0deg) scale(var(--s,1))}',
            '10%{opacity:1}70%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--r)) scale(var(--s,1))}}',
            // fx.burst:'heart' — قلوب بدل البتلات (نفس حركة الانفجار)، وfx.floaters — قلوب تطلع لفوق بهدوء.
            '.agp-ec-heart{position:absolute;left:50%;top:50%;width:2.1cqw;aspect-ratio:20/18;margin:-.95cqw 0 0 -1.05cqw;z-index:5;pointer-events:none;opacity:0;',
            'color:var(--p1,#ff8fb8);animation:agp-ec-petal var(--t,1.8s) cubic-bezier(.15,.7,.3,1) var(--d,0s) both;}',
            '.agp-ec-heart svg,.agp-ec-float svg{display:block;width:100%;height:100%;}',
            '.agp-ec-float{position:absolute;width:1.7cqw;aspect-ratio:20/18;z-index:5;pointer-events:none;opacity:0;color:var(--p1,#ff8fb8);',
            'animation:agp-ec-float var(--t,2.2s) ease-out var(--d,0s) var(--n,1) both;}',
            '@keyframes agp-ec-float{0%{opacity:0;transform:translate(0,0) scale(.5) rotate(0deg)}18%{opacity:.9}',
            '60%{transform:translate(var(--sx),-9cqw) scale(1) rotate(var(--r))}100%{opacity:0;transform:translate(calc(var(--sx) * -.5),-16cqw) scale(.8) rotate(0deg)}}',
            // fx.burst:'ember' — جمر مضيء بدل البتلات (نفس حركة الانفجار)، والـfloaters جمر يطلع.
            '.agp-ec-ember{position:absolute;left:50%;top:50%;width:.9cqw;height:.9cqw;margin:-.45cqw 0 0 -.45cqw;z-index:5;pointer-events:none;opacity:0;border-radius:50%;',
            'background:radial-gradient(circle,#fff6d8 0%,var(--p1,#ffd25a) 40%,var(--p2,#e0400c) 100%);box-shadow:0 0 .8cqw .25cqw rgba(255,120,30,.85);',
            'animation:agp-ec-petal var(--t,1.8s) cubic-bezier(.15,.7,.3,1) var(--d,0s) both;}',
            '.agp-ec-float.agp-ec-float-ember{width:.7cqw;height:.7cqw;aspect-ratio:auto;border-radius:50%;',
            'background:radial-gradient(circle,#fff6d8 0%,var(--p1,#ffd25a) 45%,var(--p2,#e0400c) 100%);box-shadow:0 0 .7cqw .2cqw rgba(255,120,30,.8);}',
            // fx.fire — نار ناعمة وخفيفة (شوف fireFxHtml).
            '.agp-ec-fire-layer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;background-size:100% 100%;background-repeat:no-repeat;}',
            '.agp-ec-fire-flames{z-index:2;filter:url(#agp-ec-heat);transform-origin:50% 60%;animation:agp-ec-lick 2.6s ease-in-out infinite;}',
            '.agp-ec-fire-glow{z-index:2;filter:blur(.4cqw) brightness(1.4);mix-blend-mode:screen;opacity:.2;animation:agp-ec-warm 2.2s ease-in-out infinite;}',
            '@keyframes agp-ec-lick{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.008)}}',
            '@keyframes agp-ec-warm{0%,100%{opacity:.16}50%{opacity:.34}}',
            // دفء خفيف على صورة اللي انقصى (توهج داخلي يتنفّس).
            '.agp-ec-warmth{position:absolute;z-index:1;border-radius:50%;pointer-events:none;mix-blend-mode:screen;opacity:0;',
            'box-shadow:inset 0 0 3cqw .6cqw rgba(255,120,30,.7),inset 0 -2cqw 3cqw 0 rgba(255,80,10,.45);',
            'animation:agp-ec-warmin .8s ease-out .5s forwards,agp-ec-breathe-w 2.2s ease-in-out 1.3s infinite;}',
            '@keyframes agp-ec-warmin{to{opacity:.6}}',
            '@keyframes agp-ec-breathe-w{0%,100%{opacity:.6}50%{opacity:.85}}',
            // الظهور: البطاقة تنكشف من تحت لفوق بحافة ناعمة (النار تطلع وتكوّنها) مع دفء خفيف.
            '.agp-ec-rise{-webkit-mask-image:linear-gradient(to top,#000 44%,transparent 56%);mask-image:linear-gradient(to top,#000 44%,transparent 56%);',
            '-webkit-mask-size:100% 240%;mask-size:100% 240%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;',
            'animation:agp-ec-reveal 1s cubic-bezier(.3,.7,.3,1) both,agp-ec-ignite 1.2s ease-out both,agp-ec-out .5s cubic-bezier(.45,0,.55,1) var(--out,2600ms) forwards;}',
            '@keyframes agp-ec-reveal{from{-webkit-mask-position:0 0;mask-position:0 0}to{-webkit-mask-position:0 100%;mask-position:0 100%}}',
            '@keyframes agp-ec-ignite{0%{opacity:0;transform:translateY(1.5%);filter:brightness(1.5) saturate(1.2)}35%{opacity:1}100%{opacity:1;transform:none;filter:none}}',
            // fx.outroMs — ظهور واختفاء البطاقة نفسها (البطاقة تختفي مع نهاية صوتها).
            '.agp-ec-io{animation:agp-ec-in .65s cubic-bezier(.2,1.25,.4,1) both,agp-ec-out .45s cubic-bezier(.45,0,.55,1) var(--out,2450ms) forwards;}',
            // tpl.show — زوم للبطاقة بالظهور والاختفاء، وصورة كل لاعب تدخل بزوم داخل حلقتها.
            // بالنهاية صورة اللي انقصى (الثانية) تحمر بخفة وتصغر لين تختفي، ثم البطاقة.
            '.agp-ec-show{animation:agp-ec-show-in .5s cubic-bezier(.2,.7,.3,1) both,agp-ec-show-out .45s cubic-bezier(.5,0,.8,.4) var(--out) forwards;}',
            '@keyframes agp-ec-show-in{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}',
            '@keyframes agp-ec-show-out{from{opacity:1;transform:none}to{opacity:0;transform:scale(.6)}}',
            '.agp-ec-show>.agp-elimcard-avatar>*{animation:agp-ec-show-in .45s cubic-bezier(.2,.7,.3,1) .3s both;}',
            '.agp-ec-show>.agp-elimcard-avatar:nth-child(2)>*{border-radius:50%;animation:agp-ec-show-in .45s cubic-bezier(.2,.7,.3,1) .3s both,agp-ec-show-gone .6s cubic-bezier(.5,0,.8,.4) calc(var(--tout) + .25s) forwards;}',
            '@keyframes agp-ec-show-gone{0%{opacity:1;transform:none}70%{opacity:1}100%{opacity:0;transform:scale(.2)}}',
            '.agp-ec-show>.agp-elimcard-avatar:nth-child(2)::after{content:"";position:absolute;inset:0;border-radius:50%;opacity:0;',
            'background:radial-gradient(circle,rgba(255,40,40,.12),rgba(225,20,30,.32));animation:agp-ec-show-red .95s ease-in-out var(--tout);}',
            '@keyframes agp-ec-show-red{0%{opacity:0}30%,65%{opacity:1}100%{opacity:0}}',
            '@media (prefers-reduced-motion:reduce){.agp-ec-show,.agp-ec-show>.agp-elimcard-avatar>*,.agp-ec-show>.agp-elimcard-avatar::after{animation:none!important}}',
            '@keyframes agp-ec-in{0%{opacity:0;transform:scale(.86);filter:blur(6px) brightness(1.6)}60%{opacity:1;transform:scale(1.03);filter:blur(0) brightness(1.12)}100%{opacity:1;transform:scale(1);filter:none}}',
            '@keyframes agp-ec-out{0%{opacity:1;transform:scale(1);filter:none}25%{opacity:1;transform:scale(1.03)}100%{opacity:0;transform:scale(.9) translateY(-3%);filter:blur(5px)}}',
            // tpl.shatter — صورة اللي انقصى: ومضة حمرا ورجفة مع العضة (--hit)، تبهت
            // وتتشقق (--crack)، وبعدين تتكسر قطع تطيح وتختفي (--brk) ويبقى توهج غامق.
            // القطع داخل الدائرة نفسها (تحت الإطار)، وكلها transform/opacity.
            '.agp-ec-sh{position:absolute;inset:0;}',
            '.agp-ec-sh-whole{position:absolute;inset:0;',
            'animation:agp-ec-sh-hit .4s ease-out var(--hit) both,agp-ec-sh-fade .35s ease-out var(--crack) forwards,agp-ec-sh-gone 0s linear var(--brk) forwards;}',
            '@keyframes agp-ec-sh-hit{0%{transform:none}20%{transform:translate(-3%,1%)}40%{transform:translate(3%,-2%)}60%{transform:translate(-2%,2%)}80%{transform:translate(2%,0)}100%{transform:none}}',
            '@keyframes agp-ec-sh-fade{to{filter:grayscale(1) brightness(.72)}}',
            '@keyframes agp-ec-sh-gone{to{opacity:0}}',
            '.agp-ec-sh-flash{position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;',
            'background:radial-gradient(circle at 15% 50%,rgba(255,235,225,.9),rgba(255,40,40,.75) 45%,rgba(160,0,0,.5));',
            'animation:agp-ec-sh-flash .45s ease-out var(--hit) both;}',
            '@keyframes agp-ec-sh-flash{0%{opacity:0}25%{opacity:.85}100%{opacity:0}}',
            '.agp-ec-sh-cracks{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;overflow:visible;',
            'animation:agp-ec-sh-gone 0s linear var(--brk) forwards;}',
            '.agp-ec-sh-cracks path{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;',
            'animation:agp-ec-sh-draw .3s ease-out var(--crack) forwards;}',
            '@keyframes agp-ec-sh-draw{to{stroke-dashoffset:0}}',
            '.agp-ec-sh-shards{position:absolute;inset:0;opacity:0;animation:agp-ec-sh-on 0s linear var(--brk) forwards;}',
            '@keyframes agp-ec-sh-on{to{opacity:1}}',
            '.agp-ec-shard{position:absolute;inset:0;filter:grayscale(1) brightness(.72);',
            'animation:agp-ec-shard var(--t) cubic-bezier(.35,.05,.75,.9) calc(var(--brk) + var(--d)) both;}',
            '@keyframes agp-ec-shard{0%{opacity:1;transform:none}60%{opacity:.9}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--r)) scale(.45)}}',
            '.agp-ec-shard>*{position:absolute;inset:0;width:100%;height:100%;}',
            '.agp-ec-shard img{object-fit:cover;display:block;}',
            '.agp-ec-sh-ember{position:absolute;inset:0;z-index:0;opacity:0;pointer-events:none;',
            'background:radial-gradient(circle,rgba(120,0,10,.55) 0%,rgba(60,0,6,.85) 60%,rgba(20,0,2,.95) 100%);',
            'animation:agp-ec-sh-on .5s ease-out var(--brk) forwards,agp-ec-sh-ember 2.2s ease-in-out calc(var(--brk) + .5s) infinite;}',
            '@keyframes agp-ec-sh-ember{0%,100%{filter:brightness(1)}50%{filter:brightness(1.6)}}',
            '@media (prefers-reduced-motion:reduce){.agp-ec-sh-flash,.agp-ec-sh-cracks,.agp-ec-sh-shards{display:none}.agp-ec-sh-whole{animation:agp-ec-sh-gone .4s ease-out var(--brk) forwards}}',
            '@media (prefers-reduced-motion:reduce){.agp-ec-flash,.agp-ec-pulse,.agp-ec-sweep,.agp-ec-petal,.agp-ec-heart,.agp-ec-ember,.agp-ec-float,.agp-ec-fire-layer,.agp-ec-warmth{display:none}.agp-ec-io,.agp-ec-rise{animation:none;-webkit-mask-image:none;mask-image:none}}',
            '.agp-elimcard-part{-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;}',
            '@media (prefers-reduced-motion:reduce){.agp-elimcard-glow{animation:none}.agp-elimcard-glow-sweep::before,.agp-elimcard-ring-spin{animation:none;opacity:0}}'
        ].join('');
        document.head.appendChild(style);
    }

    function holeStyle(hole, bleed, tpl) {
        return 'left:' + pct(hole.x - bleed, tpl.width) + ';top:' + pct(hole.y - bleed, tpl.height) +
            ';width:' + pct(hole.w + bleed * 2, tpl.width) + ';height:' + pct(hole.h + bleed * 2, tpl.height) + ';';
    }

    // دائرة بدل صورة (مثلاً ⏱ لما يطلع اللاعب بانتهاء الوقت).
    function glyphHtml(glyph, hole, tpl, extra) {
        return '<div class="agp-elimcard-avatar" style="' + holeStyle(hole, tpl.holeBleed, tpl) + (extra || '') +
            (tpl.avatarBg ? 'background:' + tpl.avatarBg + ';' : '') + '"><div class="agp-elimcard-avatar-fallback" style="font-size:11cqw">' + glyph + '</div></div>';
    }

    function samePlayer(a, b) {
        if (!a || !b) return false;
        if (a === b) return true;
        if (a.id && b.id) return String(a.id) === String(b.id);
        return playerName(a) === playerName(b);
    }

    // tpl.follow (اختياري): الدائرة نفسها تتحرك بالمقطع (سبايدر: تهتز لما تمسكها
    // الشبكة) — صورة اللي انقصى تمشي معها بنفس التوقيت عشان ما يبان فراغ.
    // frames = [[نسبة الوقت %, إزاحة x, إزاحة y]] والإزاحة % من حجم خانة الصورة،
    // مقاسة لقطة لقطة من المقطع. تبدأ مع ظهور البطاقة (نفس لحظة بداية المقطع).
    function followStyle(key, tpl) {
        var f = tpl.follow;
        if (!f || typeof document === 'undefined') return '';
        var name = 'agp-ec-follow-' + key, id = name + '-kf';
        if (!document.getElementById(id) && document.head) {
            var st = document.createElement('style');
            st.id = id;
            st.textContent = '@keyframes ' + name + '{' + f.frames.map(function (k) {
                return k[0] + '%{transform:translate(' + k[1] + '%,' + k[2] + '%)}';
            }).join('') + '}';
            document.head.appendChild(st);
        }
        return 'animation:' + name + ' ' + f.ms + 'ms linear both;';
    }

    function avatarHtml(player, hole, tpl, extra) {
        var name = playerName(player);
        var initials = escapeHtml(name.trim().slice(0, 2).toUpperCase() || '؟');
        var fallback = '<div class="agp-elimcard-avatar-fallback">' + initials + '</div>';
        var inner = player && player.avatarUrl
            ? '<img src="' + escapeHtml(player.avatarUrl) + '" alt="" referrerpolicy="no-referrer" ' +
              'onerror="this.parentNode.innerHTML=this.parentNode.getAttribute(\'data-fallback\');">'
            : fallback;
        return '<div class="agp-elimcard-avatar" style="' + holeStyle(hole, tpl.holeBleed, tpl) + (extra || '') +
            (tpl.avatarBg ? 'background:' + tpl.avatarBg + ';' : '') + '" data-fallback="' + escapeHtml(fallback) + '">' + inner + '</div>';
    }

    // Font shrinks for long names so the sentence always fits the banner
    // (3.4cqw fits ~20 characters across textBox.w).
    function fontSizeFor(text, scale) {
        var len = Array.from(text).length;
        var k = scale || 1;
        return (Math.max(1.2, Math.min(3.4, 64 / Math.max(len, 1))) * k).toFixed(2) + 'cqw';
    }

    // خط اسم بمربع لحاله (actorNameBox/targetNameBox بالبطاقات المرفوعة): أكبر
    // خط يدخل المربع بالعرض والطول، بنسبة لعرض البطاقة (cqw).
    function boxFontSize(text, b, tpl) {
        var len = Math.max(Array.from(text).length, 1);
        var px = Math.min(b.h * 0.62, b.w / (len * 0.56));
        return Math.max(0.8, px / tpl.width * 100).toFixed(2) + 'cqw';
    }

    function templateFor(player) {
        var key = player && player.elimCard && player.elimCard.cardKey;
        var tpl = (key && CARD_TEMPLATES[key]) || null;
        // بطاقة مرفوعة (مفتاحها 'up-<id>'): قالبها جاي مع اللاعب أو من قائمة التصاميم.
        if (!tpl && key && AGP.uploadedDesigns) return AGP.uploadedDesigns.card('elim', key, player.elimCard.tpl);
        // لون الباكج: نفس القالب بصورة ولون مؤثرات ثانية (المقاسات نفسها).
        var theme = tpl && tpl.colors && tpl.colors[player.elimCard.color];
        if (!theme) return tpl;
        var out = Object.assign({}, tpl, { image: theme.image, petal: theme.petal });
        if (tpl.fx && theme.rgb) out.fx = Object.assign({}, tpl.fx, { rgb: theme.rgb });
        return out;
    }

    // بطاقات الفيديو (tpl.video): <agp-ec-video key> يشغّل المقطع من أوله أول ما تنحط
    // البطاقة بالصفحة، ويرسم كل لقطة بشفافيتها (WebGL) ويحط الصورتين بمكان الدائرتين
    // بنفس اللقطة. لو ما اشتغل الفيديو أو WebGL تبقى أول لقطة ثابتة (tpl.image).
    var VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
    var FS = 'precision mediump float;varying vec2 v;uniform sampler2D t;void main(){' +
        'float a=texture2D(t,vec2(v.x,.5+v.y*.5)).r;a=clamp((a-.03)/.94,0.,1.);' +
        'vec3 c=texture2D(t,vec2(v.x,min(v.y*.5,.499))).rgb;gl_FragColor=vec4(min(c,vec3(a)),a);}';

    function glPainter(canvas) {
        var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
        if (!gl) return null;
        var prog = gl.createProgram();
        [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (d) {
            var sh = gl.createShader(d[0]);
            gl.shaderSource(sh, d[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
        });
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        var p = gl.getAttribLocation(prog, 'p');
        gl.enableVertexAttribArray(p);
        gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
        [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });
        return {
            draw: function (video) {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            },
            free: function () { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
        };
    }

    function startVideoCard(el) {
        var tpl = CARD_TEMPLATES[el.getAttribute('key')];
        if (!tpl || !tpl.video) return null;
        var card = el.parentNode, canvas = document.createElement('canvas'), video = document.createElement('video');
        canvas.width = tpl.width; canvas.height = tpl.height;
        var painter = glPainter(canvas), still = el.querySelector('img'), stopped = false, url = null;
        if (!painter) return null;
        var src = ASSETS_BASE + tpl.video;
        if (_blobs[src]) src = url = URL.createObjectURL(_blobs[src]);
        video.muted = true; video.playsInline = true; video.preload = 'auto';
        var slot = tpl.actorHole.w + tpl.holeBleed * 2;
        var place = function (who, n) {
            var t = tpl.tracks && tpl.tracks[who], av = card.querySelector('[data-ec-who="' + who + '"] .agp-elimcard-avatar');
            if (!t || !av) return;
            var dx = n <= t.from ? 0 : t.dx[Math.min(n - t.from, t.dx.length - 1)];
            av.style.transform = 'translateX(' + (dx / slot * 100).toFixed(3) + '%)';
        };
        var paint = function (time) {
            if (stopped) return;
            try { painter.draw(video); } catch (e) { return; }
            var n = Math.floor(time * tpl.fps + 0.5) + 1; // رقم اللقطة من 1
            place('target', n); place('actor', n);
            if (still) { el.appendChild(canvas); still.remove(); still = null; }
        };
        if (video.requestVideoFrameCallback) {
            var onFrame = function (now, meta) { paint(meta.mediaTime); if (!stopped) video.requestVideoFrameCallback(onFrame); };
            video.requestVideoFrameCallback(onFrame);
        } else {
            var tick = function () {
                if (stopped) return;
                if (video.readyState >= 2) paint(Math.floor(video.currentTime * tpl.fps + 0.001) / tpl.fps);
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        }
        video.src = src;
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
        return function () {
            stopped = true; video.pause(); video.removeAttribute('src'); video.load(); painter.free();
            if (url) URL.revokeObjectURL(url);
        };
    }

    if (window.customElements && !customElements.get('agp-ec-video')) {
        customElements.define('agp-ec-video', class extends HTMLElement {
            connectedCallback() { if (!this._stop) this._stop = startVideoCard(this); }
            disconnectedCallback() { if (this._stop) { this._stop(); this._stop = null; } }
        });
    }

    // صوت خاص لكل بطاقة (اختياري: tpl.sound) — نسخة Audio وحدة لكل ملف.
    var _audio = {};
    function audioFor(tpl) {
        if (!tpl.sound || typeof Audio === 'undefined') return null;
        if (!_audio[tpl.sound]) {
            _audio[tpl.sound] = new Audio(asset(tpl.sound));
            _audio[tpl.sound].preload = 'auto';
        }
        return _audio[tpl.sound];
    }

    function preload(tpl) {
        // replay: نحمّلها Blob بس (لو انفتحت بـImage تبدأ حركتها قبل الظهور).
        if (tpl.replay) loadBlob(tpl);
        else new Image().src = asset(tpl.image);
        if (tpl.video) loadBlob({ image: tpl.video });
        if (tpl.fire) [tpl.fire.core, tpl.fire.flames].forEach(function (f) { new Image().src = ASSETS_BASE + f; });
        audioFor(tpl);
    }

    // keyframes لكل بطاقة fx (تتولد مرة وحدة): نبضات على ضربات الصوت ولمعات الإطار.
    var _fxMade = {};
    function fxKeyframes(key, fx) {
        if (_fxMade[key]) return;
        _fxMade[key] = true;
        var T = fx.totalMs, p = function (ms) { return (Math.max(0, Math.min(T, ms)) / T * 100).toFixed(2) + '%'; };
        var pulse = ['0%{opacity:0;transform:scale(.92)}'];
        fx.accents.forEach(function (a) {
            pulse.push(p(a - 30) + '{opacity:.18;transform:scale(.96)}', p(a) + '{opacity:1;transform:scale(1.06)}', p(a + 520) + '{opacity:.18;transform:scale(1)}');
        });
        pulse.push('100%{opacity:0;transform:scale(1)}');
        var band = ['0%{opacity:0;transform:translateX(-160%) skewX(-20deg)}'];
        fx.sweeps.forEach(function (w) {
            band.push(p(w[0]) + '{opacity:0;transform:translateX(-160%) skewX(-20deg)}', p((w[0] + w[1]) / 2) + '{opacity:1}',
                p(w[1]) + '{opacity:0;transform:translateX(520%) skewX(-20deg)}', p(w[1] + 1) + '{opacity:0;transform:translateX(-160%) skewX(-20deg)}');
        });
        band.push('100%{opacity:0;transform:translateX(-160%) skewX(-20deg)}');
        var st = document.getElementById(STYLE_ID);
        st.appendChild(document.createTextNode('@keyframes agp-ec-pulse-' + key + '{' + pulse.join('') + '}@keyframes agp-ec-band-' + key + '{' + band.join('') + '}'));
    }

    function rnd(i) { var x = Math.sin(i * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); }
    var HEART_SVG = '<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M10 17.5C4.2 13 1 9.9 1 6.2 1 3.4 3.2 1.2 5.9 1.2c1.7 0 3.2.9 4.1 2.2.9-1.3 2.4-2.2 4.1-2.2 2.7 0 4.9 2.2 4.9 5 0 3.7-3.2 6.8-9 11.3z" fill="currentColor"/></svg>';

    // tpl.fire — مؤثرات النار (بدون prefers-reduced-motion؛ معه تطلع الصورة الكاملة ثابتة).
    function fireOn(tpl) {
        if (!tpl.fire) return false;
        try { return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return true; }
    }

    // فلتر التشويه الحراري المشترك (#agp-ec-heat) — مرة وحدة بالصفحة.
    function ensureHeatFilter() {
        if (document.getElementById('agp-ec-heat-defs')) return;
        var add = function () {
            if (document.getElementById('agp-ec-heat-defs') || !document.body) return;
            var wrap = document.createElement('div');
            wrap.innerHTML = '<svg id="agp-ec-heat-defs" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0">' +
                '<filter id="agp-ec-heat" x="-5%" y="-25%" width="110%" height="150%" color-interpolation-filters="sRGB">' +
                '<feTurbulence type="fractalNoise" baseFrequency="0.04 0.1" numOctaves="2" seed="5" result="n">' +
                '<animate attributeName="baseFrequency" dur="3.2s" repeatCount="indefinite" values="0.04 0.1;0.044 0.11;0.038 0.095;0.04 0.1"/>' +
                '</feTurbulence>' +
                '<feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G"/>' +
                '</filter></svg>';
            document.body.appendChild(wrap.firstChild);
        };
        if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
    }

    function fireFxHtml(tpl) {
        ensureHeatFilter();
        var flames = 'background-image:url(' + escapeHtml(ASSETS_BASE + tpl.fire.flames) + ');';
        var h = tpl.targetHole;
        var html = '<div class="agp-ec-fire-layer agp-ec-fire-glow" style="' + flames + '"></div>' +
            '<div class="agp-ec-fire-layer agp-ec-fire-flames" style="' + flames + '"></div>' +
            '<div class="agp-ec-warmth" style="' + holeStyle(h, 0, tpl) + '"></div>';
        // جمر قليل يطلع ببطء بعد ما تكتمل البطاقة (نصه من جهة اللي انقصى).
        var stop = (tpl.fx.outroMs || tpl.fx.totalMs) / 1000;
        var cx = (h.x + h.w / 2) / tpl.width * 100;
        for (var k = 0; k < 8; k++) {
            var t = 2 + rnd(k + 200) * 0.8, dl = 0.8 + rnd(k + 230) * 0.9;
            var n = Math.max(1, Math.floor((stop - dl) / t));
            var left = k < 4 ? cx - 10 + rnd(k + 260) * 20 : 15 + rnd(k + 260) * 70;
            var top = k < 4 ? 45 + rnd(k + 290) * 25 : 55 + rnd(k + 290) * 30;
            html += '<i class="agp-ec-float agp-ec-float-ember" style="left:' + left.toFixed(1) + '%;top:' + top.toFixed(1) + '%;opacity:.8;' +
                '--sx:' + ((rnd(k + 320) - 0.5) * 4).toFixed(1) + 'cqw;--r:0deg;--t:' + t.toFixed(2) + 's;--d:' + dl.toFixed(2) + 's;--n:' + n + ';"></i>';
        }
        return html;
    }

    // tpl.shatter — قطع مثلثات (شبكة 4×4 مهزوزة شوي) تطير بعيد عن مكان العضة
    // (يسار الدائرة) وتطيح لتحت. ثابتة (rnd) فنفس الكسر بكل مرة.
    var SHARDS = (function () {
        var G = 4, pts = [], out = [];
        for (var r = 0; r <= G; r++) {
            pts.push([]);
            for (var c = 0; c <= G; c++) {
                var j = function (v, i) { return (v === 0 || v === G) ? v / G * 100 : (v / G + (rnd(i) - 0.5) * 0.12) * 100; };
                pts[r].push([j(c, r * 7 + c + 400), j(r, r * 11 + c + 500)]);
            }
        }
        var imp = [12, 50];
        for (r = 0; r < G; r++) {
            for (c = 0; c < G; c++) {
                var a = pts[r][c], b = pts[r][c + 1], d = pts[r + 1][c + 1], e = pts[r + 1][c];
                [[a, b, d], [a, d, e]].forEach(function (t, k) {
                    var cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
                    var dx = cx - imp[0], dy = cy - imp[1], dist = Math.sqrt(dx * dx + dy * dy) || 1, i = out.length;
                    var sp = 30 + rnd(i + 600) * 35;
                    out.push({
                        poly: t.map(function (p) { return p[0].toFixed(1) + '% ' + p[1].toFixed(1) + '%'; }).join(','),
                        dx: (dx / dist * sp).toFixed(1) + '%',
                        dy: (dy / dist * sp * 0.6 + 45 + rnd(i + 650) * 35).toFixed(1) + '%',   // تطيح لتحت
                        r: Math.round((rnd(i + 700) - 0.5) * 300) + 'deg',
                        d: (dist / 100 * 0.18).toFixed(3) + 's',                             // القريبة من العضة أول
                        t: (0.55 + rnd(i + 750) * 0.35).toFixed(2) + 's'
                    });
                });
            }
        }
        return out;
    }());
    var CRACKS = ['M12 50 L30 44 L41 30 L55 24 L70 12', 'M12 50 L33 52 L50 47 L66 55 L88 50',
        'M12 50 L27 63 L40 70 L47 86', 'M30 44 L34 30 L31 14', 'M50 47 L57 63 L72 74 L80 88', 'M41 30 L52 36 L60 33'];

    function shatterHtml(player, tpl) {
        var name = playerName(player);
        var initials = escapeHtml(name.trim().slice(0, 2).toUpperCase() || '؟');
        var fallback = '<div class="agp-elimcard-avatar-fallback">' + initials + '</div>';
        var inner = player && player.avatarUrl
            ? '<img src="' + escapeHtml(player.avatarUrl) + '" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML=this.parentNode.getAttribute(\'data-fallback\');">'
            : fallback;
        var s = tpl.shatter, fb = ' data-fallback="' + escapeHtml(fallback) + '"';
        var paths = CRACKS.map(function (d) { return '<path d="' + d + '" pathLength="1"/>'; }).join('');
        var shards = SHARDS.map(function (p) {
            return '<div class="agp-ec-shard"' + fb + ' style="clip-path:polygon(' + p.poly + ');--dx:' + p.dx + ';--dy:' + p.dy +
                ';--r:' + p.r + ';--d:' + p.d + ';--t:' + p.t + ';">' + inner + '</div>';
        }).join('');
        return '<div class="agp-elimcard-avatar" style="' + holeStyle(tpl.targetHole, tpl.holeBleed, tpl) +
            (tpl.avatarBg ? 'background:' + tpl.avatarBg + ';' : '') + '">' +
            '<div class="agp-ec-sh" style="--hit:' + s.hitMs + 'ms;--crack:' + s.crackMs + 'ms;--brk:' + s.breakMs + 'ms;">' +
            '<div class="agp-ec-sh-ember"></div>' +
            '<div class="agp-ec-sh-whole"' + fb + '>' + inner + '</div>' +
            '<div class="agp-ec-sh-flash"></div>' +
            '<svg class="agp-ec-sh-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
            '<g stroke="rgba(255,40,30,.85)" stroke-width="2.6">' + paths + '</g><g stroke="#ffe6dc" stroke-width="1">' + paths + '</g></svg>' +
            '<div class="agp-ec-sh-shards">' + shards + '</div>' +
            '</div></div>';
    }

    // tpl.replay — صورة متحركة تمشي مرة وحدة (WebP بدون تكرار): المتصفح ما يعيد
    // تشغيلها لو انعرضت من جديد بنفس الرابط (تكمل من مكانها أو توقف على آخر
    // إطار). فنحمّل الملف مرة وحدة كـBlob، وكل ظهور جديد ياخذ رابط blob جديد
    // فيبدأ من أوله بدون تحميل ثاني. إعادة رسم نفس الظهور (React) ترجع نفس
    // الرابط، والظهور الجديد = لاعبين ثانيين أو ما انرسمت من REPLAY_GAP_MS.
    var REPLAY_GAP_MS = 2500;
    var _blobs = {}, _blobLoading = {}, _replay = {};
    function loadBlob(tpl) {
        var src = ASSETS_BASE + tpl.image;
        if (_blobs[src] || _blobLoading[src] || typeof fetch !== 'function' || !window.URL || !URL.createObjectURL) return;
        _blobLoading[src] = true;
        fetch(src).then(function (r) { return r.ok ? r.blob() : null; })
            .then(function (b) { if (b) _blobs[src] = b; _blobLoading[src] = false; })
            .catch(function () { _blobLoading[src] = false; });
    }
    function replaySrc(tpl, key) {
        var src = ASSETS_BASE + tpl.image, now = Date.now(), cur = _replay[src];
        // tpl.show: حركة الظهور ما تنعاد لو انرسمت الشاشة من جديد (تعليق بالشات، أو إقفال النافذة).
        var same = cur && cur.key === key && now - cur.last < (tpl.show ? tpl.durationMs + REPLAY_GAP_MS : REPLAY_GAP_MS);
        if (same) { cur.last = now; return cur.url; }
        var url = _blobs[src] ? URL.createObjectURL(_blobs[src]) : src + (src.indexOf('?') < 0 ? '?' : '&') + 'r=' + now;
        if (cur && /^blob:/.test(cur.url)) {
            var old = cur.url;
            setTimeout(function () { try { URL.revokeObjectURL(old); } catch (e) { /* ignore */ } }, 30000);
        }
        _replay[src] = { key: key, url: url, last: now };
        loadBlob(tpl);
        return url;
    }

    function fxHtml(key, tpl) {
        var fx = tpl.fx;
        if (fx.fire) return fireOn(tpl) ? fireFxHtml(tpl) : '';
        fxKeyframes(key, fx);
        var T = fx.totalMs + 'ms', mask = 'url(' + escapeHtml(asset(tpl.image)) + ')';
        var html = '<div class="agp-ec-flash"></div>';
        [tpl.actorHole, tpl.targetHole].forEach(function (h) {
            var pad = Math.round(h.w * 0.22);
            html += '<div class="agp-ec-pulse" style="--g:' + fx.rgb + ';' + holeStyle(h, pad, tpl) +
                'animation:agp-ec-pulse-' + key + ' ' + T + ' linear both;"></div>';
        });
        html += '<div class="agp-ec-sweep" style="-webkit-mask-image:' + mask + ';mask-image:' + mask + ';">' +
            '<div class="agp-ec-band" style="animation:agp-ec-band-' + key + ' ' + T + ' linear both;"></div></div>';
        var heart = fx.burst === 'heart', ember = fx.burst === 'ember';
        for (var i = 0; i < (ember ? 22 : 14); i++) {
            var a = rnd(i) * 6.283, d = 18 + rnd(i + 30) * 30;
            html += '<i class="' + (heart ? 'agp-ec-heart' : ember ? 'agp-ec-ember' : 'agp-ec-petal') + '" style="--dx:' + (Math.cos(a) * d).toFixed(1) + 'cqw;--dy:' + (Math.sin(a) * d * 0.6 + 6).toFixed(1) +
                'cqw;--r:' + Math.round((rnd(i + 60) - 0.5) * 720) + 'deg;--s:' + (0.7 + rnd(i + 90) * 0.8).toFixed(2) +
                ';--t:' + (1.5 + rnd(i + 120) * 0.8).toFixed(2) + 's;--d:' + (0.06 + rnd(i + 150) * 0.12).toFixed(2) + 's;">' + (heart ? HEART_SVG : '') + '</i>';
        }
        // قلوب تطلع بهدوء من اللوح والدوائر، وتخلص قبل الاختفاء (عدد دورات محدود).
        if (fx.floaters) {
            var stop = (fx.outroMs || fx.totalMs) / 1000;
            for (var k = 0; k < fx.floaters; k++) {
                var t = 1.9 + rnd(k + 200) * 0.9, dl = 0.35 + rnd(k + 230) * 1.1;
                var n = Math.max(1, Math.floor((stop - dl) / t));
                html += '<i class="agp-ec-float' + (ember ? ' agp-ec-float-ember' : '') + '" style="left:' + (14 + rnd(k + 260) * 72).toFixed(1) + '%;top:' + (62 + rnd(k + 290) * 26).toFixed(1) + '%;' +
                    '--sx:' + ((rnd(k + 320) - 0.5) * 6).toFixed(1) + 'cqw;--r:' + Math.round((rnd(k + 350) - 0.5) * 40) + 'deg;' +
                    '--t:' + t.toFixed(2) + 's;--d:' + dl.toFixed(2) + 's;--n:' + n + ';' + (k % 3 === 0 ? 'color:var(--p2,#e0457f);' : '') + '">' + (ember ? '' : HEART_SVG) + '</i>';
            }
        }
        if (AGP.butterflies && fx.skin) {
            html += AGP.butterflies.html({ preset: 'elim', skin: fx.skin, aspect: tpl.height / tpl.width, totalMs: fx.totalMs, leaveMs: fx.leaveMs });
        }
        return html;
    }

    // مؤثرات البطاقة المرفوعة (tpl.up من صفحة التصاميم): التوهج على صورة
    // البطاقة نفسها (agp-ec-upglow)، ولمعة تمر عليها، وفراشات.
    function upFxHtml(tpl) {
        var u = tpl.up, html = '';
        if (u.shine) {
            var mask = 'url(' + escapeHtml(asset(tpl.image)) + ')';
            html += '<div class="agp-ec-upshine" style="-webkit-mask-image:' + mask + ';mask-image:' + mask + ';"></div>';
        }
        if (u.butterflies && AGP.butterflies) {
            html += AGP.butterflies.html({ preset: 'elim', skin: u.butterflies, aspect: tpl.height / tpl.width, totalMs: 4000, leaveMs: 3300 });
        }
        return html;
    }

    AGP.elimCard = {
        /** True only when the eliminating player owns a known, enabled card. */
        canShow: function (actor) {
            return Boolean(templateFor(actor));
        },

        /**
         * @param {Object} actor - صاحب البطاقة: اللي أقصى، أو اللي طلع بنفسه/بالوقت
         * @param {Object} target - اللي انقصى (يتجاهل مع self/timeout)
         * @param {Object} [opts]
         * @param {string} [opts.reason] - 'kill' (الافتراضي) · 'self' أقصى نفسه ·
         *   'timeout' طلع بانتهاء الوقت. لو actor وtarget نفس اللاعب يصير 'self' تلقائياً.
         * @returns {string} HTML for the card; fills its container's width
         */
        renderHtml: function (actor, target, opts) {
            var tpl = templateFor(actor);
            if (!tpl) return '';
            injectStyles();
            var reason = opts && opts.reason;
            if (reason !== 'self' && reason !== 'timeout') reason = samePlayer(actor, target) ? 'self' : 'kill';
            if (reason !== 'kill') target = actor;

            // textBox اختياري — بطاقة بدونه تعرض الصورتين فقط بدون جملة.
            var textHtml = '';
            var tb = tpl.textBox;
            if (tb) {
                // الجملة على 3 أجزاء: [الاسم] [الفعل] [المقصى] — تتغير مع سبب الطلعة.
                var parts = reason === 'self' ? [playerName(actor), 'أقصى', 'نفسه']
                    : reason === 'timeout' ? [playerName(actor), 'طلع بانتهاء', 'الوقت']
                    : [playerName(actor), 'أقصى', playerName(target)];
                var text = parts.join(' ');
                var textStyle = 'left:' + pct(tb.x, tpl.width) + ';top:' + pct(tb.y, tpl.height) +
                    ';width:' + pct(tb.w, tpl.width) + ';height:' + pct(tb.h, tpl.height) +
                    ';font-size:' + fontSizeFor(text, tpl.fontScale) + ';background-image:' + tpl.textColor + ';' +
                    (tpl.textFilter ? 'filter:' + tpl.textFilter + ';' : '');
                // actorColor/targetColor (اختياري): كل اسم بلونه عشان يتميّز المُقصي عن المُقصى.
                var inner = escapeHtml(text);
                if (tpl.actorColor || tpl.targetColor) {
                    var part = function (str, grad) {
                        return '<span class="agp-elimcard-part" style="background-image:' + (grad || tpl.textColor) + ';">' + escapeHtml(str) + '</span>';
                    };
                    inner = reason === 'timeout'
                        ? part(parts[0], tpl.targetColor) + '&nbsp;' + part(parts[1] + ' ' + parts[2], tpl.textColor)
                        : part(parts[0], tpl.actorColor) + '&nbsp;' + part(parts[1], tpl.textColor) + '&nbsp;' + part(parts[2], tpl.targetColor);
                }
                textHtml = '<div class="agp-elimcard-text" style="' + textStyle + '">' + inner + '</div>';
            }

            // اسم تحت كل دائرة (اختياري، البطاقات المرفوعة): actorNameBox/targetNameBox.
            var nameBoxHtml = function (b, str, grad) {
                if (!b) return '';
                return '<div class="agp-elimcard-text agp-elimcard-name" style="left:' + pct(b.x, tpl.width) + ';top:' + pct(b.y, tpl.height) +
                    ';width:' + pct(b.w, tpl.width) + ';height:' + pct(b.h, tpl.height) + ';font-size:' + boxFontSize(str, b, tpl) +
                    ';background-image:' + (grad || tpl.textColor) + ';">' + escapeHtml(str) + '</div>';
            };
            textHtml += nameBoxHtml(tpl.actorNameBox, playerName(actor), tpl.actorColor) +
                nameBoxHtml(tpl.targetNameBox, reason === 'timeout' ? 'انتهى الوقت' : playerName(target), tpl.targetColor);

            // نور يشع على الشريط مع الصوت (اختياري: tpl.glow) — يبدأ لحظة ما
            // تنرسم البطاقة، ونفس لحظة playSound بالألعاب.
            var glowHtml = '';
            var gl = tpl.glow;
            if (gl) {
                var beats = gl.beats || 8, beatMs = gl.beatMs || 500;
                glowHtml = '<div class="agp-elimcard-glow" style="left:' + pct(gl.box.x, tpl.width) + ';top:' + pct(gl.box.y, tpl.height) +
                    ';width:' + pct(gl.box.w, tpl.width) + ';height:' + pct(gl.box.h, tpl.height) +
                    ';--agp-ec-rgb:' + gl.rgb + ';--beats:' + beats + ';--beat:' + beatMs + 'ms;--total:' + (beats * beatMs) + 'ms;">' +
                    '<div class="agp-elimcard-glow-sweep"></div></div>';
                if (gl.holes) {
                    [tpl.actorHole, tpl.targetHole].forEach(function (hole) {
                        glowHtml += '<div class="agp-elimcard-glow agp-elimcard-ring" style="' + holeStyle(hole, tpl.holeBleed, tpl) +
                            '--agp-ec-rgb:' + gl.rgb + ';--beats:' + beats + ';--beat:' + beatMs + 'ms;--total:' + (beats * beatMs) + 'ms;">' +
                            '<div class="agp-elimcard-ring-spin"></div></div>';
                    });
                }
            }

            var io = tpl.fx && tpl.fx.outroMs;
            // tpl.fire: الصورة الأساسية core، والظهور انكشاف من تحت لفوق (agp-ec-rise).
            var burning = fireOn(tpl);
            var follow = followStyle(actor.elimCard.cardKey, tpl);
            var burnTarget = reason === 'timeout' ? glyphHtml('⏱', tpl.targetHole, tpl, follow)
                : tpl.shatter ? shatterHtml(target, tpl) : avatarHtml(target, tpl.targetHole, tpl, follow);
            var frameSrc = burning ? ASSETS_BASE + tpl.fire.core
                : tpl.replay ? replaySrc(tpl, playerName(actor) + '|' + playerName(target) + '|' + reason) : asset(tpl.image);
            // tpl.zoom (اختياري): بطاقة حولها مساحة شفافة (الثعبان الأسود) تطلع أصغر
            // من غيرها بنفس الخانة — تتكبر حول منتصفها بدون ما تغيّر مكان اللعبة لها.
            var z = Number(tpl.zoom) || 1;
            var zoomCss = z > 1 ? 'width:' + (z * 100).toFixed(1) + '%;margin-inline:' + (-(z - 1) * 50).toFixed(1) + '%;' : '';
            return '<div class="agp-elimcard' + (io ? (tpl.fx.fire ? ' agp-ec-rise' : ' agp-ec-io') : '') + (tpl.show ? ' agp-ec-show' : '') + '" style="aspect-ratio:' + tpl.width + '/' + tpl.height + ';' + zoomCss +
                (io ? '--out:' + tpl.fx.outroMs + 'ms;' : '') +
                (tpl.show ? '--out:' + tpl.show.outMs + 'ms;--tout:' + tpl.show.targetOutMs + 'ms;' : '') +
                (tpl.petal ? '--p1:' + tpl.petal[0] + ';--p2:' + tpl.petal[1] + ';' : '') + '">' +
                (tpl.video
                    ? '<div class="agp-ec-clip" data-ec-who="actor">' + avatarHtml(actor, tpl.actorHole, tpl) + '</div>' +
                        '<div class="agp-ec-clip" data-ec-who="target">' + burnTarget + '</div>' +
                        '<agp-ec-video key="' + escapeHtml(actor.elimCard.cardKey) + '"><img class="agp-elimcard-frame" src="' + escapeHtml(asset(tpl.image)) + '" alt=""></agp-ec-video>'
                    : avatarHtml(actor, tpl.actorHole, tpl) +
                        burnTarget +
                        '<img class="agp-elimcard-frame' + (tpl.up && tpl.up.glow ? ' agp-ec-upglow' : '') + '" src="' + escapeHtml(frameSrc) + '" alt=""' +
                        (tpl.up && tpl.up.glow ? ' style="--agp-ec-ug:' + tpl.up.glow + ';"' : '') + '>') +
                glowHtml +
                textHtml +
                (tpl.fx ? fxHtml(actor.elimCard.cardKey, tpl) : '') +
                (tpl.up ? upFxHtml(tpl) : '') +
                (tpl.sparkles && AGP.butterflies && AGP.butterflies.sparkles ? AGP.butterflies.sparkles(tpl.sparkles, { rgb: tpl.sparkleRgb }) : '') +
                '</div>';
        },

        /**
         * كم تظل نافذة الإقصاء مفتوحة: baseMs (مدة اللعبة العادية)، أو مدة حركة
         * البطاقة (tpl.durationMs) + هامش صغير لو أطول، فالبطاقة المتحركة تكمل
         * حركتها قبل ما تنقفل. اللي بدون بطاقة يرجع baseMs.
         */
        holdMs: function (actor, baseMs) {
            var tpl = templateFor(actor);
            var base = Number(baseMs) || 0;
            var d = tpl && Number(tpl.durationMs);
            // التصاميم المرفوعة قبل حفظ المدة: طول صوتها لو انقرأ.
            if (!(d > 0) && tpl && tpl.uploaded && tpl.sound) {
                var a = audioFor(tpl);
                if (a && isFinite(a.duration) && a.duration > 0) d = Math.min(15000, a.duration * 1000);
            }
            return d > 0 ? Math.max(base, d + 400) : base;
        },

        /** True when the eliminating player's card has its own sound. */
        hasSound: function (actor) {
            var tpl = templateFor(actor);
            return Boolean(tpl && tpl.sound);
        },

        /**
         * Plays the card's own sound once — call when the card appears (not
         * on every re-render). volume 0..1 (default 1); 0 skips play()
         * entirely (iOS takes over the audio session on any play() call).
         * @returns {boolean} true if a card sound was started
         */
        playSound: function (actor, volume) {
            var tpl = templateFor(actor);
            var a = tpl && audioFor(tpl);
            var v = typeof volume === 'number' ? Math.max(0, Math.min(1, volume)) : 1;
            if (!a || v <= 0) return false;
            try {
                a.volume = v;
                a.currentTime = 0;
                var p = a.play();
                if (p && typeof p.catch === 'function') p.catch(function () {});
            } catch (e) { return false; }
            return true;
        },

        /** Warm the image cache so the card shows without a load flash. */
        preloadFor: function (player) {
            var tpl = templateFor(player);
            if (tpl) preload(tpl);
        }
    };

    // Owners get their card image cached as soon as they join.
    if (AGP.events && typeof AGP.events.on === 'function') {
        AGP.events.on('player:joined', function (payload) {
            AGP.elimCard.preloadFor(payload && payload.player);
        });
    }
}(window.AymanGamesPlatform));
