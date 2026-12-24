/**
 * AGP WIN CARD — owned "win card" (backend/collectibles: user_win_cards).
 * Shown only when the winning player owns an enabled card
 * (player.winCard = {cardKey}, attached per comment by the TikTok
 * connector); everyone else keeps the game's normal winner card.
 *
 * The game keeps its own win screen — only the winner's card inside it is
 * swapped. Games using the shared AGP.playerCard.renderTrophyCard() get this
 * automatically (kind 'winner', detail lines via opts.winCardLines). Games
 * with their own winner card do:
 *   if (AGP.winCard && AGP.winCard.canShow(winner)) {
 *       box.innerHTML = AGP.winCard.renderHtml(winner, ['المركز الأول', '12 نقطة']);
 *   }
 *
 * Layout: the winner's photo inside the circle, the name in the middle
 * banner, up to 3 detail lines (points/rank) in the large bottom panel.
 * Every position is a percentage of the card image's own pixel size
 * (CARD_TEMPLATES), so the card fills any container width. The photo sits
 * behind the frame, slightly larger than the circular hole so its edge
 * hides under the rim.
 *
 * Requires js/agp-core.js (and js/agp-events.js for join-time preloading).
 */

window.AymanGamesPlatform = window.AymanGamesPlatform || {};

(function (AGP) {
    'use strict';

    var STYLE_ID = 'agp-win-card-styles';

    // Resolved from this script's own URL so games at any depth load the
    // image without passing a basePath.
    var ASSETS_BASE = (function () {
        var script = document.currentScript;
        var src = script && script.src;
        return src ? src.replace(/js\/agp-win-card\.js(\?.*)?$/, 'assets/win-cards/') : '../../assets/win-cards/';
    }());

    // الفراشات (tpl.fx) من js/agp-butterflies.js — يُحمَّل تلقائياً.
    (function loadFx() {
        if (AGP.butterflies || document.getElementById('agp-bf-script')) return;
        var s = document.createElement('script');
        s.id = 'agp-bf-script';
        s.src = ASSETS_BASE.replace(/assets\/win-cards\/$/, 'js/agp-butterflies.js');
        (document.head || document.documentElement).appendChild(s);
    }());

    // البطاقات المرفوعة من صفحة التصاميم (js/agp-uploaded-designs.js) — يُحمَّل تلقائياً.
    (function loadUploaded() {
        if (AGP.uploadedDesigns || document.getElementById('agp-ud-script')) return;
        var s = document.createElement('script');
        s.id = 'agp-ud-script';
        s.src = ASSETS_BASE.replace(/assets\/win-cards\/$/, 'js/agp-uploaded-designs.js');
        (document.head || document.documentElement).appendChild(s);
    }());

    // ملف البطاقة: اسم ملف بـassets/win-cards/، أو رابط كامل (بطاقة مرفوعة على Cloudinary).
    function asset(file) {
        return /^(https?:|blob:|data:)/i.test(String(file)) ? file : ASSETS_BASE + file;
    }

    // Keys must match WIN_CARD_CATALOG in backend/collectibles/collectibles-service.js.
    // Boxes are in the image's own pixels: {x, y, w, h}.
    var CARD_TEMPLATES = {
        // فوز الريس (أزرق) — 1024×1536. "فوز الريس" مطبوعة بالصورة نفسها؛
        // الدائرة شفافة (الصورة خلفها)، الاسم بالشريط الأوسط، والنقاط/الترتيب
        // بالكرت السفلي الكبير.
        'rais-blue': {
            image: 'win-card-rais-blue.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 287, y: 387, w: 450, h: 450 },
            holeBleed: 8,
            nameBox: { x: 215, y: 926, w: 594, h: 90 },
            detailBox: { x: 190, y: 1180, w: 644, h: 195 },
            textColor: 'linear-gradient(180deg,#ffffff 0%,#e6edf7 45%,#a9bad3 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#cfe0f7 50%,#8fb2e6 100%)',
            fallbackBg: '#0b2350',
            fallbackColor: '#cfe0f7'
        },
        // فوز بنات (أزرق) — 1024×1536. الدائرة شفافة (الصورة خلفها)، الاسم
        // باللوح الكريمي الأوسط، والنقاط/الترتيب بالكرت السفلي الأزرق الفاتح.
        // اللوحان فاتحان — نص أزرق غامق بدل الأبيض.
        'girls-blue': {
            image: 'win-card-girls-blue.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 270, y: 340, w: 484, h: 484 },
            holeBleed: 8,
            nameBox: { x: 225, y: 990, w: 574, h: 95 },
            detailBox: { x: 175, y: 1185, w: 674, h: 200 },
            textColor: 'linear-gradient(180deg,#3a5fa8 0%,#2b4a86 50%,#16306a 100%)',
            detailColor: 'linear-gradient(180deg,#3a5fa8 0%,#2b4a86 50%,#16306a 100%)',
            fallbackBg: '#dce7f7',
            fallbackColor: '#2b4a86'
        },
        // ساكورا الوردي — منح محدود (حصري لشخص واحد). 1024×1536. الدائرة
        // شفافة (281→743 × 304→773)، الاسم داخل اللوح البيضاوي، والنقاط/الترتيب
        // بالكرت السفلي. اللوحان زهري فاتح — نص وردي غامق.
        'sakura-pink': {
            image: 'win-card-sakura-pink.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 280, y: 306, w: 465, h: 465 },
            holeBleed: 8,
            nameBox: { x: 240, y: 950, w: 545, h: 100 },
            detailBox: { x: 180, y: 1185, w: 640, h: 185 },
            textColor: 'linear-gradient(180deg,#8a3a5c 0%,#6b2546 50%,#4a1530 100%)',
            detailColor: 'linear-gradient(180deg,#8a3a5c 0%,#6b2546 50%,#4a1530 100%)',
            fallbackBg: '#f7dbe4',
            fallbackColor: '#6b2546'
        },
        // القطة الزرقاء — منح محدود. 1024×1536. الدائرة شفافة (256→765 ×
        // 274→778)، الاسم داخل اللوح البيضاوي تحت القطة (222→782 × 964→1056)،
        // والنقاط/الترتيب بالكرت السفلي (108→916 × 1204→1410) بعيداً عن
        // النجوم. اللوحان أزرق فاتح — نص أزرق غامق.
        // تصميم ستيتش (بدل القطة القديمة، نفس المفتاح والاسم) — الأصل JPG 1079×1620
        // بخلفية بيضاء: فُرّغت الخلفية والدائرة وصُغّرت على 1024×1536. الشريطين
        // أزرق فاتح لامع، فالنص أبيض بظل غامق؛ والثاني صغير فسطرين بس (maxLines).
        'blue-kitty': {
            image: 'win-card-blue-kitty-stitch.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 233, y: 495, w: 580, h: 550 },
            holeBleed: 8,
            nameBox: { x: 200, y: 1245, w: 645, h: 92 },
            detailBox: { x: 205, y: 1379, w: 635, h: 98 },
            textColor: 'linear-gradient(180deg,#ffffff 0%,#eef5ff 50%,#cfe2ff 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#eef5ff 50%,#cfe2ff 100%)',
            fallbackBg: '#0b2a6b',
            fallbackColor: '#cfe2ff',
            maxLines: 2,
            detailScale: 0.56                                  // الشريط الثاني قصير: سطرين أصغر
        },
        // الخفاش الذهبي — منح محدود. الأصل JPG 832×1248 بمربعات «شفافية»
        // مرسومة: فُرّغت الخلفية والدائرة لشفافية حقيقية، وكُبّرت على 1024×1536.
        // الدائرة 195→826 × 351→961، الاسم باللوح الأسود الأول (161→863 ×
        // 986→1149)، والنقاط/الترتيب باللوح الثاني (116→909 × 1188→1445).
        // اللوحان أسود — نص ذهبي.
        'gold-bat': {
            image: 'win-card-gold-bat.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 195, y: 351, w: 631, h: 610 },
            holeBleed: 8,
            nameBox: { x: 190, y: 1000, w: 644, h: 135 },
            detailBox: { x: 150, y: 1205, w: 724, h: 225 },
            textColor: 'linear-gradient(180deg,#fff3c4 0%,#f3c43a 50%,#b8863b 100%)',
            detailColor: 'linear-gradient(180deg,#fff3c4 0%,#f3c43a 50%,#b8863b 100%)',
            fallbackBg: '#111216',
            fallbackColor: '#f3c43a'
        },
        // التاج المجنّح — منح محدود. الأصل PNG 1024×1536 بخلفية سوداء: فُرّغت
        // الخلفية والدائرة لشفافية حقيقية، وتمدّد بالطول 4% عشان يعبّي البطاقة
        // كاملة مثل باقي البطاقات. الدائرة 219→800 × 275→826، واللوح الكريمي
        // 159→864 × 944→1299: الاسم بأعلاه والنقاط/الترتيب تحته. لوح فاتح — نص
        // بني ذهبي. الصوت مقطع صاحب المشروع كامل (5.4 ثانية) بمستوى -16 LUFS.
        'winged-crown': {
            image: 'win-card-winged-crown.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 219, y: 275, w: 581, h: 551 },
            holeBleed: 8,
            nameBox: { x: 200, y: 975, w: 624, h: 125 },
            detailBox: { x: 200, y: 1110, w: 624, h: 185 },
            textColor: 'linear-gradient(180deg,#b8801f 0%,#8a5a12 50%,#5c3a08 100%)',
            detailColor: 'linear-gradient(180deg,#b8801f 0%,#8a5a12 50%,#5c3a08 100%)',
            fallbackBg: '#f3e6c8',
            fallbackColor: '#8a5a12',
            sound: 'win-card-winged-crown.mp3'
        },
        // عملية إقصاء (الشاب والسلاح والجناحين وقناع الخفاش) — منح محدود، نفس
        // باكج بطاقة الإقصاء «عملية إقصاء». الأصل 832×1248 بخلفية سوداء: فُرّغت
        // الخلفية والدائرة وكُبّرت على 1024×1536. الاسم بالشريط الأول والنقاط
        // والترتيب بالثاني، و«بدون اسم اللعبة» بطلب صاحب المشروع (maxLines: 2).
        'operation': {
            image: 'win-card-operation.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 261, y: 600, w: 497, h: 497 },
            holeBleed: 8,
            nameBox: { x: 230, y: 1125, w: 565, h: 112 },
            detailBox: { x: 200, y: 1262, w: 625, h: 178 },
            textColor: 'linear-gradient(180deg,#ffffff 0%,#d9d9d9 50%,#9a9a9a 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#cfcfcf 50%,#8a8a8a 100%)',
            fallbackBg: '#111216',
            fallbackColor: '#dddddd',
            maxLines: 2
        },
        // القطة الوردية — منح محدود. الأصل JPG 1333×2000 بخلفية بيضاء: فُرّغت
        // الخلفية (الأبيض الصافي بس، فشعر القطة يبقى) والدائرة، وصُغّرت على
        // 1024×1536. الاسم باللوح الوردي الأول والنقاط/الترتيب بالثاني، بنص وردي غامق.
        'pink-kitty': {
            image: 'win-card-pink-kitty.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 318, y: 479, w: 398, h: 396 },
            holeBleed: 8,
            nameBox: { x: 261, y: 1045, w: 515, h: 131 },
            detailBox: { x: 261, y: 1291, w: 515, h: 142 },
            textColor: 'linear-gradient(180deg,#e0558a 0%,#b52a60 55%,#7d1742 100%)',
            detailColor: 'linear-gradient(180deg,#e0558a 0%,#b52a60 55%,#7d1742 100%)',
            fallbackBg: '#fde4ea',
            fallbackColor: '#b52a60',
            maxLines: 2,
            // لمعات خفيفة جداً (js/agp-butterflies.js): [x%, y%, حجم% من العرض]
            sparkles: [[44, 4, 4.5], [7.5, 35, 4], [93.8, 30, 4], [35, 54, 3.5], [67.5, 37.5, 3.5], [24.7, 67, 3.5], [76.5, 94, 3.5], [84.8, 52, 3.5]],
            sparkleRgb: '255,200,220'
        },
        // الفينيق الناري — 1024×1536، نفس تصميم إطار الاسم وبطاقة الإقصاء. الأصل
        // بخلفية بيضاء: فُرّغت الخلفية والدائرة، وداخل اللوحين صار جمري غامق
        // عشان يبين النص الذهبي. اللوحين أضيق من باقي الكروت فخط التفاصيل أصغر.
        'phoenix': {
            image: 'win-card-phoenix.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 338, y: 549, w: 346, h: 357 },
            holeBleed: 8,
            nameBox: { x: 318, y: 990, w: 388, h: 135 },
            detailBox: { x: 320, y: 1258, w: 384, h: 150 },
            detailScale: 0.62,
            zoom: 1.4,                                         // الأجنحة عريضة: يكبر 40% ويطلع برا مكانه
            textColor: 'linear-gradient(180deg,#fff6d0 0%,#ffcf5a 45%,#e8891e 100%)',
            detailColor: 'linear-gradient(180deg,#fff3c4 0%,#ffd27a 50%,#f0a040 100%)',
            fallbackBg: '#3a0a03',
            fallbackColor: '#ffcf5a'
        },
        // سبايدر — منح محدود. WebP متحرك (627×801، 15 إطار/ثانية، 6 ثواني يتكرر
        // بسلاسة — آخر لقطة نفس الأولى) من مقطع Grok بخلفية سوداء: سبايدر مان ينط
        // من فوق الحلقة، يركض على يمينها (ويمر ثانية وحدة قدام الصورة ~2.2→3.2ث،
        // معتمد من صاحب المشروع)، وينط يرجع يجلس. فُرّغ الأسود والتوهج الأحمر
        // صار شفاف ناعم، والصوت انشال. التصميم الثابت (الأصل 1024×1536)
        // مصغّر 0.8 بنص المقطع، والمقاسات محوّلة منه وطابقت الفتحة بالمقطع
        // (161→464 × 272→588). المساحة حول البطاقة للركض والنطة — zoom يكبّرها
        // لتطلع الحلقة بحجم باقي البطاقات.
        'spider': {
            image: 'win-card-spider.webp',
            width: 627,
            height: 801,
            photoHole: { x: 157, y: 275, w: 310, h: 320 },
            holeBleed: 5,
            nameBox: { x: 183, y: 662, w: 261, h: 45 },
            detailBox: { x: 195, y: 712, w: 236, h: 50 },
            detailScale: 0.46,                                // الكانفس أعرض من البطاقة (مساحة الركض) فالخط النسبي يكبر — يصغر هنا
            maxLines: 2,
            zoom: 2,
            textColor: 'linear-gradient(180deg,#ffffff 0%,#ffe0e0 50%,#ffb3b3 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#ffd0d0 50%,#ff9a9a 100%)',
            fallbackBg: '#1a0408',
            fallbackColor: '#ffb3b3'
        },
        // الثعبان الأسود — منح محدود. WebP متحرك (480×716، 15 إطار/ثانية، 6 ثواني
        // تتكرر بسلاسة) من مقطع Grok بخلفية خضراء: فُرّغ الأخضر، وانشالت إضاءة
        // برتقالية وشرارات كانت على الخلفية وداخل الدائرة. الثعبان يلتف حول البطاقة
        // ورأسه يتحرك طول الوقت. بدون صوت (بطلب صاحب المشروع). مقاس على الأصل
        // 784×1168 وصُغّر بنفس النسبة: الدائرة مركزها 391,443 ونصف قطرها 200،
        // الاسم باللوح الأول (190→595 × 710→765)، والتفاصيل باللوح الكبير (170→615 × 820→1000).
        'black-serpent': {
            image: 'win-card-black-serpent.webp',
            width: 480,
            height: 716,
            photoHole: { x: 117, y: 149, w: 245, h: 245 },
            holeBleed: 5,
            nameBox: { x: 116, y: 435, w: 248, h: 34 },
            detailBox: { x: 104, y: 503, w: 272, h: 110 },
            textColor: 'linear-gradient(180deg,#ffffff 0%,#ffd6d6 45%,#ff6a6a 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#ffc9c9 50%,#ff5a5a 100%)',
            fallbackBg: '#1a0506',
            fallbackColor: '#ff8a7a'
        },
        // ذئاب الجحيم (رؤوس الذئاب الثلاثة) — منح محدود. WebP متحرك (448×672،
        // 15 إطار/ثانية، 6 ثواني يتكرر) من مقطع Grok بخلفية سوداء بدون صوته:
        // فُرّغ الأسود والفتحة، والدخان والتوهج حول البطاقة شفاف ناعم. الفتحة
        // بيضاوية (118→331 × 167→414)، الاسم باللوح الأول والنقاط/الترتيب بالكبير.
        // backGlow: توهج ناري يتنفس ورا الرؤوس + حدود مضيئة، عشان الرؤوس
        // السوداء تبين على خلفيات الألعاب الغامقة.
        'cerberus': {
            image: 'win-card-cerberus.webp',
            width: 448,
            height: 672,
            photoHole: { x: 118, y: 167, w: 213, h: 247 },
            holeBleed: 4,
            nameBox: { x: 112, y: 432, w: 225, h: 46 },
            detailBox: { x: 85, y: 494, w: 280, h: 94 },
            textColor: 'linear-gradient(180deg,#fff3c4 0%,#f3c43a 50%,#b8863b 100%)',
            detailColor: 'linear-gradient(180deg,#fff3c4 0%,#f3c43a 50%,#b8863b 100%)',
            fallbackBg: '#111216',
            fallbackColor: '#f3c43a',
            backGlow: '255,90,20'
        },
        // أندروميدا — منح محدود. WebP متحرك (600×815، 15 إطار/ثانية، 6 ثواني
        // يتكرر) من مقطع صاحب المشروع بخلفية خضراء: سماء اللوحين تتحرك بلقطات
        // المقطع نفسه، والباقي ثابت مثله، وفُرّغ الأخضر. الفتحة دائرة
        // (150→449 × 83→382)، الاسم باللوح الأول والنقاط/الترتيب بالثاني.
        'andromeda': {
            image: 'win-card-andromeda.webp',
            width: 600,
            height: 815,
            photoHole: { x: 149, y: 82, w: 302, h: 302 },
            holeBleed: 4,
            nameBox: { x: 125, y: 452, w: 350, h: 70 },
            detailBox: { x: 125, y: 604, w: 350, h: 95 },
            detailScale: 0.72,                                 // اللوح قصير — ثلاث أسطر تدخل داخله
            textColor: 'linear-gradient(180deg,#ffffff 0%,#fff0cf 55%,#f6cf8a 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#fff0cf 55%,#f6cf8a 100%)',
            fallbackBg: '#160a33',
            fallbackColor: '#f6cf8a'
        },
        // حتحت — منح محدود. تصميم تحت البحر (فارس + «حتحت» فوق الحلقة، الحلقة
        // ظاهرة كاملة)، الأصل JPG 1184×1680: فُرّغت الفتحة الداكنة داخل الحلقة
        // (256→929 × 366→998) وبقيت أذرع الأخطبوط والموج فوقها. الصورة مستطيل
        // (photoShape: 'rect') يغطي الفتحة كلها والإطار يقصّها، فتملاها بدون
        // فراغات. الاسم باللوح الأول والنقاط/الترتيب بالثاني. الخلفية الكحلية
        // فُرّغت (اللي متصل بالحواف والفراغات الداكنة بين الموج والحلقة) بحواف ناعمة.
        'hathat': {
            image: 'win-card-hathat.png',
            width: 1184,
            height: 1680,
            photoHole: { x: 256, y: 366, w: 673, h: 632 },
            photoShape: 'rect',
            photoMask: 'win-card-hathat-photo-mask.png',      // الخلفية شفافة: الصورة بشكل الفتحة بس
            holeBleed: 18,
            nameBox: { x: 324, y: 1107, w: 546, h: 120 },
            detailBox: { x: 405, y: 1339, w: 377, h: 143 },
            detailScale: 0.62,
            textColor: 'linear-gradient(180deg,#ffffff 0%,#dff6ff 45%,#9fd6ea 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#cdf0ff 50%,#86cde6 100%)',
            fallbackBg: '#071927',
            fallbackColor: '#9fd6ea',
            maxLines: 2
        },
        // حتحت1 — منح محدود (باكج حتحت1): التصميم الأصلي لبطاقة فوز حتحت قبل تصميم
        // تحت البحر، رجع كبطاقة مستقلة. الأصل JPG 1024×1536 بخلفية بيضاء: فُرّغت
        // الخلفية والدائرة (204→819 × 322→921) مع إبقاء لمعات المعدن البيضاء. "حتحت"
        // مطبوعة فوق، الاسم باللوح الكحلي الأول والنقاط/الترتيب بالثاني.
        'hathat1': {
            image: 'win-card-hathat1.png',
            width: 1024,
            height: 1536,
            photoHole: { x: 204, y: 322, w: 615, h: 599 },
            holeBleed: 8,
            nameBox: { x: 225, y: 978, w: 574, h: 88 },
            detailBox: { x: 215, y: 1132, w: 594, h: 136 },
            textColor: 'linear-gradient(180deg,#ffffff 0%,#e3ebf7 45%,#a9b8cf 100%)',
            detailColor: 'linear-gradient(180deg,#ffffff 0%,#cfe0ff 50%,#8fb2f0 100%)',
            fallbackBg: '#0b1a3d',
            fallbackColor: '#cfe0ff',
            maxLines: 2
        },
        // الزنبق الأحمر — منح محدود. الأصل JPG 1079×1122 بخلفية كحلية: فُرّغت
        // الخلفية (مع إزالة الأزرق من الأطراف) والدائرة، وصُغّرت على عرض 1024.
        // التصميم فيه لوح واحد (الاسم)، فالكانفس 1024×1300 والنقاط/الترتيب تحت
        // الرسمة بخط فاتح. fx: ومضة وبتلات عند الظهور، توهج يتنفس حول الصورة،
        // لمعة على الإطار كل ~2.2 ثانية، وفراشات تلف حول البطاقة.
        'red-lily': {
            image: 'win-card-red-lily.png',
            width: 1024,
            height: 1300,
            photoHole: { x: 309, y: 203, w: 422, h: 395 },
            holeBleed: 8,
            nameBox: { x: 237, y: 679, w: 565, h: 104 },
            detailBox: { x: 150, y: 1085, w: 724, h: 200 },
            textColor: 'linear-gradient(180deg,#fff3e0 0%,#f5d6a8 50%,#d9a066 100%)',
            detailColor: 'linear-gradient(180deg,#fff3e0 0%,#f5d6a8 50%,#d9a066 100%)',
            fallbackBg: '#1a0507',
            fallbackColor: '#f5d6a8',
            maxLines: 2,
            fx: { skin: 'red-lily', rgb: '255,50,80' },
            // لون الباكج (winCard.color من backend SKIN_COLORS): صورة ملونة + لون التوهج والبتلات.
            colors: {
                blue:   { image: 'win-card-red-lily-blue.webp', rgb: '70,140,255', petal: ['#4d8dff', '#0b2f8a'] },
                purple: { image: 'win-card-red-lily-purple.webp', rgb: '170,90,255', petal: ['#a65bff', '#3d0a8a'] },
                pink:   { image: 'win-card-red-lily-pink.webp', rgb: '255,70,170', petal: ['#ff4fb0', '#8a0a52'] },
                green:  { image: 'win-card-red-lily-green.webp', rgb: '60,220,120', petal: ['#3ddc7a', '#0a6b30'] },
                gold:   { image: 'win-card-red-lily-gold.webp', rgb: '255,190,60', petal: ['#ffc23d', '#8a5a07'] }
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

    function boxStyle(box, tpl) {
        return 'left:' + pct(box.x, tpl.width) + ';top:' + pct(box.y, tpl.height) +
            ';width:' + pct(box.w, tpl.width) + ';height:' + pct(box.h, tpl.height) + ';';
    }

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
            '.agp-wincard{position:relative;width:100%;container-type:inline-size;direction:rtl;}',
            '.agp-wincard-frame{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;display:block;}',
            // tpl.backGlow (اختياري، "r,g,b"): توهج يتنفس ورا أعلى البطاقة + حدود مضيئة حول الإطار.
            '.agp-wc-backglow{position:absolute;left:-12%;right:-12%;top:-14%;height:42%;z-index:0;pointer-events:none;',
            'background:radial-gradient(ellipse 50% 50% at 50% 55%,rgba(255,230,170,.9) 0%,rgba(var(--g),.95) 22%,rgba(var(--g),.55) 45%,rgba(var(--g),0) 72%);',
            'filter:blur(2cqw);mix-blend-mode:screen;animation:agp-wc-backglow 2.4s ease-in-out infinite;}',
            '@keyframes agp-wc-backglow{0%,100%{opacity:.8;transform:scale(.96)}50%{opacity:1;transform:scale(1.05)}}',
            // البطاقات المرفوعة (tpl.up): توهج حول شكل البطاقة يتنفس، ولمعة تمر عليها.
            '.agp-wincard-frame.agp-wc-upglow{animation:agp-wc-upglow 2.4s ease-in-out infinite;}',
            '@keyframes agp-wc-upglow{0%,100%{filter:drop-shadow(0 0 .8cqw rgba(var(--agp-wc-ug),.75)) drop-shadow(0 0 2.2cqw rgba(var(--agp-wc-ug),.35))}',
            '50%{filter:drop-shadow(0 0 1.5cqw rgba(var(--agp-wc-ug),.95)) drop-shadow(0 0 4cqw rgba(var(--agp-wc-ug),.55))}}',
            '.agp-wc-upshine{position:absolute;inset:0;z-index:4;pointer-events:none;overflow:hidden;mix-blend-mode:screen;-webkit-mask-size:100% 100%;mask-size:100% 100%;}',
            '.agp-wc-upshine::before{content:"";position:absolute;top:-20%;left:-60%;width:35%;height:140%;',
            'background:linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent);transform:skewX(-20deg);',
            'animation:agp-wc-upshine 3.2s ease-in-out .3s infinite;}',
            '@keyframes agp-wc-upshine{0%{left:-60%}55%,100%{left:130%}}',
            '@media (prefers-reduced-motion:reduce){.agp-wincard-frame.agp-wc-upglow{animation:none;filter:drop-shadow(0 0 1.2cqw rgba(var(--agp-wc-ug),.8))}.agp-wc-upshine::before{animation:none;opacity:0}}',
            '.agp-wincard-glowframe{filter:drop-shadow(0 0 1.2cqw rgba(var(--g),.9)) drop-shadow(0 0 3cqw rgba(var(--g),.55));}',
            '.agp-wincard-avatar{position:absolute;z-index:1;border-radius:50%;overflow:hidden;}',
            '.agp-wincard-avatar img{width:100%;height:100%;object-fit:cover;display:block;}',
            '.agp-wincard-avatar-fallback{width:100%;height:100%;display:flex;align-items:center;justify-content:center;',
            'font-weight:800;font-size:14cqw;font-family:"Cairo","Noto Kufi Arabic",sans-serif;}',
            '.agp-wincard-text{position:absolute;z-index:3;display:flex;align-items:center;justify-content:center;',
            'text-align:center;font-family:"Cairo","Noto Kufi Arabic",sans-serif;font-weight:900;line-height:1.15;',
            'white-space:nowrap;overflow:hidden;-webkit-background-clip:text;background-clip:text;color:transparent;',
            'filter:drop-shadow(0 .3cqw .35cqw rgba(0,0,0,.75));}',
            '.agp-wincard-detail{position:absolute;z-index:3;display:flex;flex-direction:column;align-items:center;',
            'justify-content:center;gap:1.2cqw;text-align:center;font-family:"Cairo","Noto Kufi Arabic",sans-serif;}',
            '.agp-wincard-line{max-width:100%;font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;',
            '-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 .3cqw .35cqw rgba(0,0,0,.75));}',
            // tpl.fx — transform/opacity بس. البداية تتأخر بالسالب (--el) لو البطاقة
            // انرسمت من جديد (وصلت النقاط) فتكمل الحركة بدل ما تعيد الظهور.
            '.agp-wc-flash{position:absolute;inset:-4%;z-index:5;pointer-events:none;mix-blend-mode:screen;',
            'background:radial-gradient(ellipse at 50% 32%,rgba(255,242,235,.95) 0%,rgba(255,70,90,.5) 24%,rgba(140,0,20,0) 62%);',
            'animation:agp-wc-flash .8s ease-out var(--el,0s) both;}',
            '@keyframes agp-wc-flash{0%{opacity:0;transform:scale(.25)}18%{opacity:.95}100%{opacity:0;transform:scale(1.15)}}',
            '.agp-wc-halo{position:absolute;z-index:0;border-radius:50%;pointer-events:none;mix-blend-mode:screen;',
            'background:radial-gradient(circle,rgba(var(--g),0) 44%,rgba(var(--g),.8) 56%,rgba(var(--g),0) 71%);',
            'animation:agp-wc-halo 2.6s ease-in-out var(--el,0s) infinite;}',
            '@keyframes agp-wc-halo{0%,100%{opacity:.25;transform:scale(.97)}50%{opacity:.7;transform:scale(1.03)}}',
            '.agp-wc-sweep{position:absolute;inset:0;z-index:4;pointer-events:none;overflow:hidden;mix-blend-mode:screen;',
            '-webkit-mask-size:100% 100%;mask-size:100% 100%;}',
            '.agp-wc-band{position:absolute;top:-20%;left:0;height:140%;width:28%;opacity:0;',
            'background:linear-gradient(90deg,transparent,rgba(255,236,225,.85),transparent);',
            'animation:agp-wc-band 2.2s linear calc(var(--el,0s) + .6s) infinite;}',
            '@keyframes agp-wc-band{0%{opacity:0;transform:translateX(-160%) skewX(-20deg)}17%{opacity:1}34%{opacity:0;transform:translateX(420%) skewX(-20deg)}100%{opacity:0;transform:translateX(420%) skewX(-20deg)}}',
            '.agp-wc-petal{position:absolute;left:50%;top:32%;width:3cqw;height:1.7cqw;margin:-.85cqw 0 0 -1.5cqw;z-index:5;pointer-events:none;',
            'border-radius:70% 10% 70% 10%;background:linear-gradient(135deg,var(--p1,#ff3a4e),var(--p2,#9e0718));opacity:0;',
            'animation:agp-ec-petal2 var(--t,1.8s) cubic-bezier(.15,.7,.3,1) calc(var(--el,0s) + var(--d,0s)) both;}',
            '@keyframes agp-ec-petal2{0%{opacity:0;transform:translate(0,0) rotate(0deg) scale(var(--s,1))}',
            '10%{opacity:1}70%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--r)) scale(var(--s,1))}}',
            '@media (prefers-reduced-motion:reduce){.agp-wc-flash,.agp-wc-halo,.agp-wc-sweep,.agp-wc-petal{display:none}}',
            '.agp-wincard-pop{animation:agpWinCardPop .55s cubic-bezier(.2,1.3,.4,1) both;}',
            '@keyframes agpWinCardPop{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}'
        ].join('');
        document.head.appendChild(style);
    }

    function avatarHtml(player, tpl) {
        var name = playerName(player);
        var initials = escapeHtml(name.trim().slice(0, 2).toUpperCase() || '؟');
        var fallback = '<div class="agp-wincard-avatar-fallback" style="background:' + tpl.fallbackBg +
            ';color:' + tpl.fallbackColor + ';">' + initials + '</div>';
        var inner = player && player.avatarUrl
            ? '<img src="' + escapeHtml(player.avatarUrl) + '" alt="" referrerpolicy="no-referrer" ' +
              'onerror="this.parentNode.innerHTML=this.parentNode.getAttribute(\'data-fallback\');">'
            : fallback;
        var b = tpl.holeBleed;
        var hole = { x: tpl.photoHole.x - b, y: tpl.photoHole.y - b, w: tpl.photoHole.w + b * 2, h: tpl.photoHole.h + b * 2 };
        // photoShape 'rect': فتحة مو دائرية — الصورة تغطي المستطيل كله والإطار يقصّها.
        var shape = tpl.photoShape === 'rect' ? 'border-radius:0;' : '';
        // photoMask (اختياري): قناع بشكل الفتحة بالضبط (مكبّر شوي تحت الحلقة) بنفس
        // مقاس مربع الصورة — لبطاقة خلفيتها شفافة، فأطراف المستطيل ما تطلع برا الإطار.
        if (tpl.photoMask) {
            var mk = 'url(' + ASSETS_BASE + tpl.photoMask + ')';
            shape += '-webkit-mask-image:' + mk + ';mask-image:' + mk + ';-webkit-mask-size:100% 100%;mask-size:100% 100%;';
        }
        return '<div class="agp-wincard-avatar" style="' + boxStyle(hole, tpl) + shape + 'background:' + tpl.fallbackBg +
            ';" data-fallback="' + escapeHtml(fallback) + '">' + inner + '</div>';
    }

    // Font shrinks for long names so the name always fits the banner
    // (6.4cqw fits ~12 characters across nameBox.w).
    // zoom (اختياري): كرت أجنحته عريضة ولوحاته بالنص صغيرة ينعرض أكبر من مكانه
    // (240px بأغلب الألعاب) وهو بالوسط، والأجنحة تطلع برا المكان يمين ويسار.
    // WIN_CARD_SCALE: كل بطاقات الفوز بكل الألعاب تنعرض أكبر بهالنسبة من مكانها
    // (240px → 360px، وروليت الإقصاء 284 → 426) بطلب صاحب المشروع، بدون تعديل
    // أي لعبة. كرت فيه zoom أكبر (الفينيق) ياخذ الأكبر منهم، ما يتضاعف.
    var WIN_CARD_SCALE = 1.5;
    function zoomStyle(tpl) {
        var z = Math.max(WIN_CARD_SCALE, Number(tpl.zoom) || 1);
        if (!(z > 1)) return '';
        return 'width:' + (z * 100).toFixed(1) + '%;margin-inline:' + (-(z - 1) * 50).toFixed(1) + '%;';
    }

    function nameFontSize(text) {
        var len = Array.from(text).length;
        return Math.max(2.6, Math.min(6.4, 76 / Math.max(len, 1))).toFixed(2) + 'cqw';
    }

    // Bottom-panel lines: the first line is the headline, the rest smaller.
    function lineFontSize(text, index, count) {
        var len = Array.from(text).length;
        var max = index === 0 ? (count > 2 ? 6 : 7) : (count > 2 ? 4.4 : 5);
        // One line each — long text (e.g. "لا يوجد حساب مرتبط…") shrinks to fit.
        var fit = (index === 0 ? 112 : 84) / Math.max(len, 1);
        return Math.max(2.2, Math.min(max, fit)).toFixed(2) + 'cqw';
    }

    function templateFor(player) {
        var key = player && player.winCard && player.winCard.cardKey;
        var tpl = (key && CARD_TEMPLATES[key]) || null;
        // بطاقة مرفوعة (مفتاحها 'up-<id>'): قالبها جاي مع اللاعب أو من قائمة التصاميم.
        if (!tpl && key && AGP.uploadedDesigns) return AGP.uploadedDesigns.card('win', key, player.winCard.tpl);
        // لون الباكج: نفس القالب بصورة ولون مؤثرات ثانية (المقاسات نفسها).
        var theme = tpl && tpl.colors && tpl.colors[player.winCard.color];
        if (!theme) return tpl;
        var out = Object.assign({}, tpl, { image: theme.image, petal: theme.petal });
        if (tpl.fx && theme.rgb) out.fx = Object.assign({}, tpl.fx, { rgb: theme.rgb });
        return out;
    }

    function preload(tpl) {
        var img = new Image();
        img.src = asset(tpl.image);
        audioFor(tpl);
    }

    // صوت خاص لكل بطاقة (اختياري: tpl.sound) — نسخة Audio وحدة لكل ملف.
    // يشتغل تلقائياً مرة وحدة لما تظهر البطاقة (renderHtml)، بدون أي تعديل
    // بملفات الألعاب — حتى لو اللعبة ترسمها بـpop:false (أغلب الألعاب تحط
    // حركة الظهور على غلافها وترسم البطاقة نفسها بدون حركة).
    // إعادة الرسم ما تعيد الصوت: يعيده بس لو البطاقة اختفت (ما انرسمت خلال
    // SOUND_HIDDEN_MS) ومر SOUND_GAP_MS من آخر تشغيل — يعني فوز جديد.
    var SOUND_GAP_MS = 20000;
    var SOUND_HIDDEN_MS = 2500;
    var _audio = {};
    var _lastPlayed = {};
    var _lastRendered = {};
    function audioFor(tpl) {
        if (!tpl.sound || typeof Audio === 'undefined') return null;
        if (!_audio[tpl.sound]) {
            _audio[tpl.sound] = new Audio(asset(tpl.sound));
            _audio[tpl.sound].preload = 'auto';
        }
        return _audio[tpl.sound];
    }
    function playOnce(player, tpl, volume) {
        var a = audioFor(tpl);
        if (!a) return false;
        var key = ((player && player.id) || playerName(player)) + '|' + tpl.image;
        var now = Date.now(), seen = _lastRendered[key];
        _lastRendered[key] = now;
        if (_lastPlayed[key] && (now - _lastPlayed[key] < SOUND_GAP_MS || (seen && now - seen < SOUND_HIDDEN_MS))) return false;
        _lastPlayed[key] = now;
        try {
            a.volume = typeof volume === 'number' ? Math.max(0, Math.min(1, volume)) : 1;
            a.currentTime = 0;
            var p = a.play();
            if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (e) { return false; }
        return true;
    }

    function normalizeLines(lines) {
        return (Array.isArray(lines) ? lines : [lines])
            .filter(function (l) { return l !== null && l !== undefined && String(l).trim() !== ''; })
            .map(String)
            .slice(0, 3);
    }

    // نص نقاط المنصة المكتسبة من pointsHtml الخاص باللعبة (نفس نص البطاقة
    // العادية: "+14 نقطة" / "تعذّر جلب النقاط الآن" / ...) بدون السطر الفرعي.
    function pointsLineFromHtml(html) {
        if (!html) return '';
        var box = document.createElement('div');
        box.innerHTML = html;
        var sub = box.querySelectorAll('.agp-points-sub');
        for (var i = 0; i < sub.length; i++) sub[i].parentNode.removeChild(sub[i]);
        return (box.textContent || '').replace(/\s+/g, ' ').trim();
    }

    // tpl.fx: وقت أول ظهور لكل لاعب — إعادة الرسم خلال FX_SAME_MS تكمل الحركة
    // من مكانها (تأخير سالب) بدل ما تعيد الظهور، ونفس المحتوى يرجع نفس HTML
    // بالضبط (فـReact ما يلمس الصفحة).
    var FX_SAME_MS = 20000;
    var _fxShown = {}, _fxHtml = {};
    function rnd(i) { var x = Math.sin(i * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); }
    function fxHtml(player, tpl, sig) {
        var key = ((player && player.id) || playerName(player)) + '|' + tpl.image;
        var now = Date.now(), first = _fxShown[key];
        if (!first || now - first > FX_SAME_MS) { first = _fxShown[key] = now; _fxHtml = {}; }
        var cacheKey = key + '|' + sig + '|' + Boolean(AGP.butterflies);
        if (_fxHtml[cacheKey]) return _fxHtml[cacheKey];
        var fx = tpl.fx, el = (now - first) / 1000, elv = '--el:' + (-el).toFixed(2) + 's;';
        var b = 70, h = tpl.photoHole, mask = 'url(' + escapeHtml(asset(tpl.image)) + ')';
        var html = '<div class="agp-wc-flash" style="' + elv + '"></div>' +
            '<div class="agp-wc-halo" style="--g:' + fx.rgb + ';' + elv + boxStyle({ x: h.x - b, y: h.y - b, w: h.w + b * 2, h: h.h + b * 2 }, tpl) + '"></div>' +
            '<div class="agp-wc-sweep" style="-webkit-mask-image:' + mask + ';mask-image:' + mask + ';"><div class="agp-wc-band" style="' + elv + '"></div></div>';
        for (var i = 0; i < 12; i++) {
            var a = rnd(i) * 6.283, d = 30 + rnd(i + 30) * 40;
            html += '<i class="agp-wc-petal" style="' + elv + '--dx:' + (Math.cos(a) * d).toFixed(1) + 'cqw;--dy:' + (Math.sin(a) * d * 0.8 + 10).toFixed(1) +
                'cqw;--r:' + Math.round((rnd(i + 60) - 0.5) * 720) + 'deg;--s:' + (0.7 + rnd(i + 90) * 0.8).toFixed(2) +
                ';--t:' + (1.5 + rnd(i + 120) * 0.8).toFixed(2) + 's;--d:' + (0.06 + rnd(i + 150) * 0.12).toFixed(2) + 's;"></i>';
        }
        if (AGP.butterflies) {
            html += AGP.butterflies.html({ preset: 'win', skin: fx.skin, aspect: tpl.height / tpl.width, elapsedMs: now - first });
        }
        _fxHtml[cacheKey] = html;
        return html;
    }

    // مؤثرات البطاقة المرفوعة (tpl.up من صفحة التصاميم): التوهج على صورة
    // البطاقة نفسها (agp-wc-upglow)، ولمعة تمر عليها، وفراشات.
    function upFxHtml(player, tpl) {
        var u = tpl.up, html = '';
        if (u.shine) {
            var mask = 'url(' + escapeHtml(asset(tpl.image)) + ')';
            html += '<div class="agp-wc-upshine" style="-webkit-mask-image:' + mask + ';mask-image:' + mask + ';"></div>';
        }
        if (u.butterflies && AGP.butterflies) {
            // نفس وقت الظهور الأول (مثل fxHtml) — إعادة الرسم ما تعيد الفراشات من أولها.
            var key = ((player && player.id) || playerName(player)) + '|' + tpl.image, now = Date.now();
            if (!_upShown[key] || now - _upShown[key] > FX_SAME_MS) _upShown[key] = now;
            html += AGP.butterflies.html({ preset: 'win', skin: u.butterflies, aspect: tpl.height / tpl.width, elapsedMs: now - _upShown[key] });
        }
        return html;
    }
    var _upShown = {};

    AGP.winCard = {
        pointsLineFromHtml: pointsLineFromHtml,

        /** True only when the winning player owns a known, enabled card. */
        canShow: function (player) {
            return Boolean(templateFor(player));
        },

        /**
         * @param {Object} player - the winning player (must own a card)
         * @param {Array<string>|string} [lines] - up to 3 detail lines for
         *   the bottom panel (rank, earned points, game...). First line is largest.
         * @param {Object} [opts]
         * @param {boolean} [opts.pop=true] - false skips the pop-in animation (for
         *   re-renders, e.g. when the earned points arrive after the card is shown)
         * @param {boolean} [opts.silent=false] - true never plays the card's sound
         *   (the sound plays once when the card first shows, pop or not)
         * @returns {string} HTML for the card; fills its container's width
         */
        renderHtml: function (player, lines, opts) {
            var tpl = templateFor(player);
            if (!tpl) return '';
            injectStyles();

            var name = playerName(player);
            var nameStyle = boxStyle(tpl.nameBox, tpl) + 'font-size:' + nameFontSize(name) +
                ';background-image:' + tpl.textColor + ';';

            var list = normalizeLines(lines);
            // lineOrder (اختياري، البطاقات المرفوعة): أي الأسطر تطلع وبأي ترتيب —
            // أرقام مواقعها [0 النقاط، 1 الترتيب، 2 اسم اللعبة] بأغلب الألعاب.
            if (Array.isArray(tpl.lineOrder)) list = tpl.lineOrder.map(function (i) { return list[i]; }).filter(Boolean);
            // maxLines (اختياري): يقص الأسطر الأخيرة — آخر سطر من 3 هو اسم اللعبة بكل الألعاب.
            // (بطاقة مرفوعة بدون كرت سفلي: maxLines = 0 → بدون أسطر.)
            if (typeof tpl.maxLines === 'number') list = list.slice(0, tpl.maxLines);
            // detailScale (اختياري): يصغّر خط أسطر الكرت السفلي لشريط قصير.
            var detailHtml = list.map(function (line, i) {
                return '<div class="agp-wincard-line" style="font-size:' + (tpl.detailScale ? (parseFloat(lineFontSize(line, i, list.length)) * tpl.detailScale).toFixed(2) + 'cqw' : lineFontSize(line, i, list.length)) +
                    ';background-image:' + tpl.detailColor + ';">' + escapeHtml(line) + '</div>';
            }).join('');

            var pop = !(opts && opts.pop === false);
            if (tpl.sound && !(opts && opts.silent)) playOnce(player, tpl, opts && opts.volume);
            return '<div class="agp-wincard' + (pop ? ' agp-wincard-pop' : '') + '" style="aspect-ratio:' + tpl.width + '/' + tpl.height + ';' + zoomStyle(tpl) +
                (tpl.petal ? '--p1:' + tpl.petal[0] + ';--p2:' + tpl.petal[1] + ';' : '') +
                (tpl.backGlow ? '--g:' + tpl.backGlow + ';' : '') + '">' +
                avatarHtml(player, tpl) +
                (tpl.backGlow ? '<div class="agp-wc-backglow"></div>' : '') +
                '<img class="agp-wincard-frame' + (tpl.backGlow ? ' agp-wincard-glowframe' : '') + (tpl.up && tpl.up.glow ? ' agp-wc-upglow' : '') + '" src="' + escapeHtml(asset(tpl.image)) + '" alt=""' +
                (tpl.up && tpl.up.glow ? ' style="--agp-wc-ug:' + tpl.up.glow + ';"' : '') + '>' +
                '<div class="agp-wincard-text" style="' + nameStyle + '">' + escapeHtml(name) + '</div>' +
                (detailHtml ? '<div class="agp-wincard-detail" style="' + boxStyle(tpl.detailBox, tpl) + '">' + detailHtml + '</div>' : '') +
                (tpl.fx ? fxHtml(player, tpl, name + '|' + list.join('|')) : '') +
                (tpl.up ? upFxHtml(player, tpl) : '') +
                (tpl.sparkles && AGP.butterflies && AGP.butterflies.sparkles ? AGP.butterflies.sparkles(tpl.sparkles, { rgb: tpl.sparkleRgb }) : '') +
                '</div>';
        },

        /** True when the winner's card has its own sound. */
        hasSound: function (player) {
            var tpl = templateFor(player);
            return Boolean(tpl && tpl.sound);
        },

        /** Plays the card's sound now (e.g. a profile button), ignoring the repeat gap. */
        playSound: function (player, volume) {
            var tpl = templateFor(player);
            if (!tpl || !tpl.sound) return false;
            var key = ((player && player.id) || playerName(player)) + '|' + tpl.image;
            _lastPlayed[key] = 0; _lastRendered[key] = 0;
            return playOnce(player, tpl, volume);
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
            AGP.winCard.preloadFor(payload && payload.player);
        });
    }
}(window.AymanGamesPlatform));
