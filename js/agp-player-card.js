/**
 * AGP PLAYER CARD — shared player card (avatar + name [+ frame]) reused
 * across the lobby and any elimination/return-selection modal, instead of
 * each game building its own.
 *
 * Data always comes from the real TikTok account (avatarUrl/name from the
 * incoming comment payload — see tiktok-connector.js), never from the
 * platform profile, even if that account is also logged in.
 *
 * The frame renders only when opts.showFrame === true (lobby only, by
 * design — elimination/return modals always render frameless) and
 * player.frame is set (verified + linked TikTok account with an equipped
 * frame — see backend/collectibles/collectibles-service.js:
 * getEquippedFrameForVerifiedTikTok).
 *
 * FRAME_TEMPLATES below holds one independently pixel-measured entry per
 * frame image file (canvas dimensions differ file to file — square vs.
 * wide), not a shared constant: canvasW/canvasH, the vertical content
 * window (contentTop/contentHeight), and the avatar circle + name plate
 * position/size as percentages of that content window. Each entry's key
 * is the exact filename from DEFAULT_FRAME_CATALOG (backend/db/database.js)
 * — a key that doesn't match a registered filename silently falls back to
 * the founder template. `frame-level-3.png` is registered in the catalog
 * but the image file doesn't exist in the repo yet, so that level
 * currently shows the founder fallback frame.
 *
 * Any new frame file must be pixel-measured the same way before adding an
 * entry (copying another entry's numbers produces a broken layout) and
 * must be a true-alpha transparent PNG with an empty avatar circle and
 * empty name plate. Optional per-entry `textColor` (hex) overrides the
 * default white name text for frames with a light name plate.
 *
 * Requires js/agp-core.js only.
 */

window.AymanGamesPlatform = window.AymanGamesPlatform || {};

(function (AGP) {
    'use strict';

    if (!AGP.log) { AGP.log = function () {}; }

    var STYLE_ID = 'agp-pcard-styles';

    var AVATAR_SIZE_PX = 60;

    // Fixed height for lobby cards only (showFrame===true), covering both
    // framed and frameless cards so the two don't visually mismatch. 100px
    // fits 8 of 12 frames uncropped; the rest crop via the same
    // avatar+name-centered logic in computeLayout(). Doesn't affect
    // frameless card usage outside the lobby (e.g. elimination/return
    // modals keep their natural height).
    var LOBBY_CARD_HEIGHT_PX = 100;

    // بطاقة اللاعب البدون-إطار (basic) -- كبسولة واحدة بحد أبيض تحتضن
    // الصورة والاسم معاً (بدون تراكب الصورة فوق اللوح كما كان سابقاً)،
    // بنفس تصميم design_handoff الجديد (كبسولة كاملة 277×51 عند حجم صورة
    // 43px). النسب أدناه محسوبة من نفس المرجع فتحافظ على تناسق الشكل مهما
    // تغيّر حجم الصورة (opts.size) لكل لعبة على حدة؛ opts.width/opts.height
    // يتجاوزان الحساب النسبي كلياً لو احتاجت لعبة قياساً ثابتاً بالبكسل
    // بالضبط (هذا ما تستخدمه خلية الحروف: size:43, width:277, height:51).
    var PILL_WIDTH_RATIO = 210 / 65; // عرض لوح الاسم نسبةً لحجم الصورة
    var GAP_RATIO = 17 / 43; // المسافة بين الصورة واللوح
    var PAD_H_RATIO = 7 / 43; // حشوة الكبسولة الأفقية
    var PAD_V_RATIO = 4 / 43; // حشوة الكبسولة الرأسية
    var NAME_FONT_RATIO = 29 / 43;
    function basicCardTotalWidth(avatarSize) {
        var pillW = Math.round(avatarSize * PILL_WIDTH_RATIO);
        var gap = Math.round(avatarSize * GAP_RATIO);
        var padH = Math.round(avatarSize * PAD_H_RATIO);
        return avatarSize + gap + pillW + padH * 2;
    }

    // Key = exact frame image filename (player.frame.imageFilename).
    // avatar*/name* percentages are relative to the content window
    // (canvasW x contentHeight), not the full canvas.
    var FRAME_TEMPLATES = {
        'frame-founder.png': {
            canvasW: 1254, canvasH: 1254, contentTop: 254, contentHeight: 613,
            avatarLeftPct: 9.73, avatarTopPct: 33.12, avatarWidthPct: 24.24, avatarHeightPct: 51.71,
            nameLeftPct: 42.11, nameTopPct: 51.55, nameWidthPct: 47.13, nameHeightPct: 21.86
        },
        'frame-level-5.png': {
            canvasW: 1536, canvasH: 1024, contentTop: 160, contentHeight: 616,
            avatarLeftPct: 9.51, avatarTopPct: 21.75, avatarWidthPct: 22.66, avatarHeightPct: 56.17,
            nameLeftPct: 32.55, nameTopPct: 33.12, nameWidthPct: 65.36, nameHeightPct: 41.56,
            textColor: '#1c1c24' // light name plate — default white isn't legible
        },
        'frame-level-2.png': {
            canvasW: 1536, canvasH: 1024, contentTop: 175, contentHeight: 515,
            avatarLeftPct: 8.20, avatarTopPct: 19.03, avatarWidthPct: 22.33, avatarHeightPct: 61.94,
            nameLeftPct: 31.25, nameTopPct: 34.37, nameWidthPct: 65.17, nameHeightPct: 40.00,
            textColor: '#1c1c24' // light name plate — default white isn't legible
        },
        // [0.45.6] = "frame-level-1.png" (كان مسجَّلاً خطأً باسم "frame-blacksteel.png").
        'frame-level-1.png': {
            canvasW: 1254, canvasH: 1254, contentTop: 399, contentHeight: 410,
            avatarLeftPct: 7.66, avatarTopPct: 12.20, avatarWidthPct: 24.32, avatarHeightPct: 74.88,
            nameLeftPct: 32.70, nameTopPct: 26.83, nameWidthPct: 64.99, nameHeightPct: 58.78
        },
        // [0.45.6] = "frame-supporter.png" (كان مسجَّلاً خطأً باسم "frame-phoenix.png").
        'frame-supporter.png': {
            canvasW: 1254, canvasH: 1254, contentTop: 234, contentHeight: 687,
            avatarLeftPct: 12.68, avatarTopPct: 38.43, avatarWidthPct: 25.76, avatarHeightPct: 46.87,
            nameLeftPct: 46.25, nameTopPct: 53.28, nameWidthPct: 46.65, nameHeightPct: 21.83
        },
        // [0.45.6] = "frame-level-4.png" (كان مسجَّلاً خطأً باسم "frame-purple.png").
        'frame-level-4.png': {
            canvasW: 1536, canvasH: 1024, contentTop: 212, contentHeight: 536,
            avatarLeftPct: 8.33, avatarTopPct: 16.98, avatarWidthPct: 23.18, avatarHeightPct: 67.54,
            nameLeftPct: 31.90, nameTopPct: 34.51, nameWidthPct: 64.91, nameHeightPct: 39.74
        },
        // [0.45.6] = "frame-level-7.png" (كان مسجَّلاً خطأً باسم "frame-celestial.png").
        'frame-level-7.png': {
            canvasW: 1254, canvasH: 1254, contentTop: 391, contentHeight: 452,
            avatarLeftPct: 9.81, avatarTopPct: 23.67, avatarWidthPct: 19.14, avatarHeightPct: 51.99,
            nameLeftPct: 30.70, nameTopPct: 24.12, nameWidthPct: 64.99, nameHeightPct: 54.20,
            textColor: '#1c1c24' // لوحة الاسم فاتحة (سحاب وردي/بنفسجي فاتح) — أبيض افتراضي غير مقروء عليها
        },
        // [0.45.6] = "frame-level-6.png" (كان مسجَّلاً خطأً باسم "frame-crystalline.png").
        'frame-level-6.png': {
            canvasW: 1536, canvasH: 1024, contentTop: 172, contentHeight: 604,
            avatarLeftPct: 6.64, avatarTopPct: 18.87, avatarWidthPct: 22.79, avatarHeightPct: 58.94,
            nameLeftPct: 29.43, nameTopPct: 27.32, nameWidthPct: 65.62, nameHeightPct: 46.85
        },
        // [0.45.6] = "frame-distinguished.png" (كان مسجَّلاً خطأً باسم "frame-frozen.png").
        'frame-distinguished.png': {
            canvasW: 1254, canvasH: 1254, contentTop: 335, contentHeight: 465,
            avatarLeftPct: 9.97, avatarTopPct: 16.13, avatarWidthPct: 24.64, avatarHeightPct: 66.88,
            nameLeftPct: 34.29, nameTopPct: 33.76, nameWidthPct: 61.40, nameHeightPct: 46.24,
            textColor: '#1c1c24' // لوحة الاسم فاتحة (جليدي أبيض/أزرق فاتح جداً) — أبيض افتراضي غير مقروء عليها
        },
        // [0.45.6] إطار "استريمر" — مقاس فعلياً بالبكسل لأول مرة من نسخة PNG
        // شفافة حقيقية حصلت عليها هذا الإصدار (النسخة السابقة كانت JPEG بدون
        // شفافية، رُفضت). لوحة الاسم داكنة (كحلي/بنفسجي) فالأبيض الافتراضي
        // مقروء بدون حاجة textColor.
        'frame-streamer.png': {
            canvasW: 1536, canvasH: 1024, contentTop: 152, contentHeight: 628,
            avatarLeftPct: 8.14, avatarTopPct: 21.97, avatarWidthPct: 25.07, avatarHeightPct: 60.67,
            nameLeftPct: 43.95, nameTopPct: 41.40, nameWidthPct: 41.86, nameHeightPct: 27.39
        },
        // [0.66.1] إطار نادي الهلال "التاج والوشاح" — أول إطار من مجموعة
        // إطارات الأندية الجديدة (متجر خارجي، منح يدوي من admin-grant-frame.html).
        // مقاس فعلياً بالبكسل من ملف PNG شفاف حقيقي (2172×724، تحقّقت من
        // قناة الألفا). لوحة الاسم خلفيتها صورة استاد داكنة عموماً — الأبيض
        // الافتراضي مقروء بدون حاجة textColor (بطلب صريح: كل إطارات الهلال
        // تستخدم الأبيض).
        // نافذة المحتوى (contentTop/contentHeight) لهذا الإطار و"أفق الرياض"
        // أُعيد قياسها من أعلى/أسفل بكسل فعلي غير شفاف (كانت تبدأ من حافة دائرة
        // الصورة فينقص التاج من فوق)، بنفس مواضع الصورة والاسم الفعلية.
        'frame-club-hilal-crown.png': {
            canvasW: 2172, canvasH: 724, contentTop: 11, contentHeight: 700,
            avatarLeftPct: 10.54, avatarTopPct: 26.00, avatarWidthPct: 18.46, avatarHeightPct: 56.57,
            nameLeftPct: 36.83, nameTopPct: 39.86, nameWidthPct: 55.71, nameHeightPct: 39.29
        },
        // [0.66.1] إطار نادي الهلال "أفق الرياض" (وشاح ونخلة وبرج المملكة) —
        // نفس مجموعة إطارات الأندية أعلاه، نفس منهجية القياس ولون النص
        // الأبيض الافتراضي.
        'frame-club-hilal-city.png': {
            canvasW: 2172, canvasH: 724, contentTop: 4, contentHeight: 718,
            avatarLeftPct: 11.00, avatarTopPct: 26.46, avatarWidthPct: 19.06, avatarHeightPct: 55.99,
            nameLeftPct: 34.30, nameTopPct: 48.19, nameWidthPct: 49.95, nameHeightPct: 32.73
        },
        // [0.66.2] إطار نادي الهلال "الكأس والملعب" — نفس مجموعة إطارات
        // الأندية، قياس من أعلى بكسل فعلي غير شفاف (مو حافة دائرة الصورة)
        // بعد تصحيح المنهجية. أبيض افتراضي (خلفية داكنة).
        'frame-club-hilal-trophy.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 595,
            avatarLeftPct: 11.14, avatarTopPct: 25.55, avatarWidthPct: 20.81, avatarHeightPct: 73.45,
            nameLeftPct: 33.15, nameTopPct: 44.54, nameWidthPct: 55.02, nameHeightPct: 54.29
        },
        // [0.66.2] إطار نادي الهلال "النجوم" — نفس المجموعة، أبيض افتراضي.
        'frame-club-hilal-stars.png': {
            canvasW: 2172, canvasH: 724, contentTop: 25, contentHeight: 575,
            avatarLeftPct: 10.04, avatarTopPct: 22.78, avatarWidthPct: 20.17, avatarHeightPct: 75.83,
            nameLeftPct: 37.06, nameTopPct: 38.26, nameWidthPct: 49.72, nameHeightPct: 60.87
        },
        // [0.66.2] إطار نادي النصر "التاج الملكي" — خلفية اللوح صفراء/ذهبية،
        // الاسم أزرق (مو أبيض) بطلب صريح — نفس كل إطارات النصر.
        // لوح الاسم بإطارات النصر الثلاثة أُعيد قياسه: الجزء الأصفر السادة من
        // اللوح فقط، بين الشعار والسهم/العلم وفوق رسمة الجمهور (كان يبدأ
        // ملاصق للشعار وينزل فوق الجمهور فيضيع الاسم).
        'frame-club-nassr-crown.png': {
            canvasW: 2172, canvasH: 724, contentTop: 6, contentHeight: 594,
            avatarLeftPct: 9.21, avatarTopPct: 33.50, avatarWidthPct: 18.55, avatarHeightPct: 65.15,
            nameLeftPct: 42.00, nameTopPct: 55.06, nameWidthPct: 42.00, nameHeightPct: 21.94,
            textColor: '#0a1a5c',
            fitFont: true
        },
        // [0.66.2] إطار نادي النصر "النسر الملكي" — نفس ملاحظة اللون أعلاه.
        'frame-club-nassr-eagle.png': {
            canvasW: 2172, canvasH: 724, contentTop: 5, contentHeight: 585,
            avatarLeftPct: 10.31, avatarTopPct: 34.53, avatarWidthPct: 17.86, avatarHeightPct: 64.10,
            nameLeftPct: 47.00, nameTopPct: 64.74, nameWidthPct: 39.00, nameHeightPct: 18.56,
            textColor: '#0a1a5c',
            fitFont: true
        },
        // [0.66.2] إطار نادي النصر "أفق الرياض" — ⚠️ مقاس الكانفاس مختلف
        // شوي (2156×729 بدل 2172×724) عن باقي دفعة النصر/الهلال، بيّنت
        // هذا لصاحب المشروع وقت القياس الأول. نفس ملاحظة اللون الأزرق.
        'frame-club-nassr-palm.png': {
            canvasW: 2156, canvasH: 729, contentTop: 12, contentHeight: 578,
            avatarLeftPct: 8.91, avatarTopPct: 29.41, avatarWidthPct: 18.55, avatarHeightPct: 66.27,
            nameLeftPct: 40.00, nameTopPct: 59.72, nameWidthPct: 46.00, nameHeightPct: 15.13,
            textColor: '#0a1a5c',
            fitFont: true
        },
        // [0.66.3] إطار نادي الاتحاد "التاج والنمر" — قياس من أعلى بكسل
        // فعلي غير شفاف. خلفية اللوح ذهبية/صفراء — الاسم أسود (هوية النادي
        // أسود+ذهبي) بطلب صريح، مو أبيض ولا أزرق.
        // تحديث: لوح الاسم أُعيد قياسه (بين الشعار والنمر، فوق رسمة الجمهور)،
        // والاسم صار أبيض لأن خلفية اللوح فعلياً داكنة (جمهور وأضواء) والأسود
        // ما كان يُقرأ عليها.
        'frame-club-ittihad-crown.png': {
            canvasW: 2157, canvasH: 729, contentTop: 12, contentHeight: 601,
            avatarLeftPct: 6.54, avatarTopPct: 32.11, avatarWidthPct: 19.75, avatarHeightPct: 65.72,
            nameLeftPct: 38.00, nameTopPct: 53.80, nameWidthPct: 46.00, nameHeightPct: 19.41,
            fitFont: true
        },
        // [0.66.3] إطار نادي الاتحاد "النمر" — ⚠️ اللوح فيه كلمة "ITTIHAD"
        // مرسومة ثابتة داخل نفس منطقة الاسم (مو زخرفة منفصلة) — بموافقة
        // صريحة من صاحب المشروع، اسم اللاعب يُكتب فوقها كما هي. أبيض
        // (بطلبه، مختلف عن إطار الاتحاد الأول اللي لونه أسود).
        'frame-club-ittihad-tiger.png': {
            canvasW: 2158, canvasH: 729, contentTop: 14, contentHeight: 589,
            avatarLeftPct: 7.41, avatarTopPct: 32.94, avatarWidthPct: 19.79, avatarHeightPct: 64.01,
            nameLeftPct: 39.16, nameTopPct: 44.31, nameWidthPct: 53.99, nameHeightPct: 54.84
        },
        // [0.66.4] إطار "بنات" — القطة الوردية. لوح فاضٍ تماماً من أي نص
        // (سليم). ⚠️ خلفية اللوح زهري فاتح — الأبيض ضعيف التباين عليها،
        // بس أُبقي أبيض بطلب صريح من صاحب المشروع رغم التنبيه.
        'frame-girls-kitty.png': {
            canvasW: 2103, canvasH: 748, contentTop: 14, contentHeight: 556,
            avatarLeftPct: 9.80, avatarTopPct: 22.66, avatarWidthPct: 20.21, avatarHeightPct: 74.46,
            nameLeftPct: 37.09, nameTopPct: 51.44, nameWidthPct: 45.17, nameHeightPct: 47.66
        },
        // [0.66.4] إطار "بنات" — الفراشة الوردية. لوح رخامي فاضٍ من أي نص.
        // ⚠️ خلفية فاتحة (نفس ملاحظة إطار القطة) — أبيض بطلب صريح رغم
        // ضعف التباين النسبي.
        // [0.66.5] إطار "دول خليجية والسعودية" — الصقر والهلال. لوح رخامي
        // فاضٍ من أي نص. خلفية فاتحة (كريمي) — أخضر غامق بطلب صريح (هوية
        // العلم السعودي)، مو أبيض.
        'frame-country-ksa-falcon.png': {
            canvasW: 2089, canvasH: 753, contentTop: 38, contentHeight: 550,
            avatarLeftPct: 10.77, avatarTopPct: 25.27, avatarWidthPct: 20.68, avatarHeightPct: 73.82,
            nameLeftPct: 39.01, nameTopPct: 60.36, nameWidthPct: 47.87, nameHeightPct: 31.82,
            textColor: '#0a3d1f'
        },
        // [0.66.5] إطار "دول خليجية والسعودية" — الدلة والتمر. لوح رخام
        // داكن فاضٍ من أي نص. خلفية داكنة — أبيض افتراضي مقروء بدون تعديل.
        // [0.66.6] إطار "عام" — الاستاد الذهبي (تولّده ChatGPT حسب السكربت
        // المعتمد). لوح فاضٍ من نص، خلفية متدرجة (سماء داكنة فوق/عشب فاتح
        // تحت) — أبيض افتراضي (لم يتأكد لون بديل).
        'frame-general-stadium.png': {
            canvasW: 2172, canvasH: 724, contentTop: 14, contentHeight: 571,
            avatarLeftPct: 10.45, avatarTopPct: 35.73, avatarWidthPct: 15.93, avatarHeightPct: 59.90,
            nameLeftPct: 38.21, nameTopPct: 40.98, nameWidthPct: 53.87, nameHeightPct: 58.15
        },
        // [0.66.6] إطار "نادرة" — تنين النار (ChatGPT). ⚠️ فتحة الصورة
        // أصغر من المعتاد (~310px بدل ~400px). لوح داكن فاضٍ من نص، أبيض
        // مقروء افتراضياً.
        'frame-rare-dragon.png': {
            canvasW: 2076, canvasH: 758, contentTop: 78, contentHeight: 476,
            avatarLeftPct: 6.98, avatarTopPct: 34.24, avatarWidthPct: 15.08, avatarHeightPct: 64.71,
            nameLeftPct: 36.61, nameTopPct: 38.24, nameWidthPct: 52.02, nameHeightPct: 54.62
        },
        // [0.66.6] إطار "بنات" — التاج والورد (ChatGPT). لوح وردي غامق
        // (مو فاتح) فاضٍ من نص — أبيض مقروء بدون تعديل.
        'frame-girls-crown-rose.png': {
            canvasW: 2112, canvasH: 744, contentTop: 0, contentHeight: 597,
            avatarLeftPct: 7.86, avatarTopPct: 36.68, avatarWidthPct: 17.80, avatarHeightPct: 62.48,
            nameLeftPct: 35.51, nameTopPct: 51.09, nameWidthPct: 53.50, nameHeightPct: 41.88
        },
        // [0.66.6] إطار نادي الهلال "العلم والمدينة" (ChatGPT) — ⚠️ التصميم
        // بدون حد معدني واضح يفصل اللوح عن العلم (بخلاف تصاميم الاستوديو
        // الاحترافية)، فحدود اللوح هنا مبنية على تقدير بصري لتفادي كلمة
        // ALHILAL المرسومة على العلم (تقريباً x1830-2000), تأكد بعد الرفع.
        // [0.66.6] إطار نادي الهلال "الذئب الملحمي" (ChatGPT). ⚠️ نفس
        // ملاحظة الإطار قبله — بدون حد معدني واضح، حدود اللوح بتقدير بصري.
        // كلمة ALHILAL موجودة مرتين (العلم يمين، ونسخة صغيرة يسار قرب حافة
        // دائرة الصورة) — برّا لوح الاسم، ما تتعارض مع اسم اللاعب.
        // [0.66.7] إطار نادي الأهلي "جوهرة جدة" — لوح داكن فيه شعار
        // نخلة+سيوف كزخرفة خلفية (مو نص)، فاضٍ من أي حروف. أبيض متمركز
        // افتراضياً بدون أي تعديل (نفس كل الإطارات).
        'frame-club-ahli-jawahara.png': {
            canvasW: 2172, canvasH: 724, contentTop: 12, contentHeight: 583,
            avatarLeftPct: 9.16, avatarTopPct: 24.53, avatarWidthPct: 19.94, avatarHeightPct: 71.70,
            nameLeftPct: 32.92, nameTopPct: 52.83, nameWidthPct: 50.41, nameHeightPct: 46.31
        },
        'frame-club-hilal-wolf.png': {
            canvasW: 2172, canvasH: 724, contentTop: 37, contentHeight: 555,
            avatarLeftPct: 4.88, avatarTopPct: 39.64, avatarWidthPct: 16.39, avatarHeightPct: 59.46,
            nameLeftPct: 32.23, nameTopPct: 49.19, nameWidthPct: 55.25, nameHeightPct: 47.75
        },
        'frame-club-hilal-flag.png': {
            canvasW: 2172, canvasH: 724, contentTop: 36, contentHeight: 549,
            avatarLeftPct: 7.04, avatarTopPct: 33.88, avatarWidthPct: 16.80, avatarHeightPct: 64.12,
            nameLeftPct: 32.23, nameTopPct: 42.62, nameWidthPct: 50.65, nameHeightPct: 56.47
        },
        'frame-country-ksa-dallah.png': {
            canvasW: 2103, canvasH: 748, contentTop: 2, contentHeight: 613,
            avatarLeftPct: 8.37, avatarTopPct: 28.55, avatarWidthPct: 20.78, avatarHeightPct: 70.64,
            nameLeftPct: 36.62, nameTopPct: 71.13, nameWidthPct: 54.21, nameHeightPct: 25.61
        },
        'frame-girls-butterfly.png': {
            canvasW: 2089, canvasH: 753, contentTop: 0, contentHeight: 580,
            avatarLeftPct: 12.59, avatarTopPct: 27.59, avatarWidthPct: 20.20, avatarHeightPct: 71.55,
            nameLeftPct: 38.30, nameTopPct: 56.55, nameWidthPct: 49.31, nameHeightPct: 33.45
        },
        // إطارات "بنات" — القطة والقلوب / الهلال الوردي / الملاك والقمر.
        // مقاسة بالبكسل: مربع الصورة = حدود الفتحة الشفافة نفسها، ولوح الاسم
        // = داخل اللوح الفاضي. لوحا "القلوب" و"الملاك" فاتحان — لون اسم
        // غامق بدل الأبيض؛ لوح "الهلال الوردي" سماء داكنة — أبيض افتراضي.
        'frame-girls-kitty-hearts.png': {
            canvasW: 2171, canvasH: 724, contentTop: 14, contentHeight: 569,
            avatarLeftPct: 9.17, avatarTopPct: 25.66, avatarWidthPct: 19.81, avatarHeightPct: 73.11,
            nameLeftPct: 36.39, nameTopPct: 48.51, nameWidthPct: 43.76, nameHeightPct: 34.62,
            textColor: '#8a1f4a'
        },
        'frame-girls-kitty-hilal.png': {
            canvasW: 1536, canvasH: 1024, contentTop: 296, contentHeight: 376,
            avatarLeftPct: 11.98, avatarTopPct: 18.62, avatarWidthPct: 19.86, avatarHeightPct: 79.52,
            nameLeftPct: 38.41, nameTopPct: 40.96, nameWidthPct: 45.57, nameHeightPct: 45.21
        },
        'frame-girls-angel-moon.png': {
            canvasW: 2172, canvasH: 724, contentTop: 7, contentHeight: 531,
            avatarLeftPct: 11.33, avatarTopPct: 25.99, avatarWidthPct: 18.00, avatarHeightPct: 72.69,
            nameLeftPct: 35.45, nameTopPct: 48.59, nameWidthPct: 47.19, nameHeightPct: 43.88,
            textColor: '#6b3a5a'
        },
        // إطار "الريس" (الياقوت الأزرق) وإطار بنات "الأرنب الأزرق" — مقاسان
        // بالبكسل بنفس المنهجية: مربع الصورة = حدود الفتحة الشفافة، ولوح
        // الاسم = داخل اللوح الفاضي. لوح "الأرنب" فاتح — لون اسم أزرق غامق.
        'frame-rais-sapphire.png': {
            canvasW: 2137, canvasH: 736, contentTop: 0, contentHeight: 575,
            avatarLeftPct: 11.46, avatarTopPct: 29.74, avatarWidthPct: 21.90, avatarHeightPct: 68.70,
            nameLeftPct: 44.92, nameTopPct: 50.43, nameWidthPct: 45.39, nameHeightPct: 34.43
        },
        // إطار "غامد الهيلا" (القراصنة) — مقاس بالبكسل بنفس المنهجية: مربع
        // الصورة = حدود الفتحة الشفافة (161→528 × 152→520)، ولوح الاسم = داخل
        // اللوح بين الحدود الذهبية (692→1742 × 265→492). اللوح غامق — اسم أبيض.
        'frame-ghamid-alhayla.png': {
            canvasW: 2172, canvasH: 724, contentTop: 0, contentHeight: 530,
            avatarLeftPct: 7.41, avatarTopPct: 28.68, avatarWidthPct: 16.94, avatarHeightPct: 69.62,
            nameLeftPct: 31.86, nameTopPct: 50.00, nameWidthPct: 48.34, nameHeightPct: 42.83
        },
        // إطار "ساكورا الوردي" — منح محدود (حصري لشخص واحد، خارج المتجر
        // وعرض الإطارات). مقاس بالبكسل: نافذة المحتوى = أعلى/أسفل بكسل غير
        // شفاف (9→705)، مربع الصورة = حدود الفتحة الشفافة (212→663 × 131→569)،
        // ولوح الاسم = داخل اللوح بين الحدود قبل الوردة (770→1820 × 270→490).
        // اللوح زهري فاتح — اسم وردي غامق.
        'frame-sakura-pink.png': {
            canvasW: 2172, canvasH: 724, contentTop: 9, contentHeight: 697,
            avatarLeftPct: 9.76, avatarTopPct: 17.50, avatarWidthPct: 20.81, avatarHeightPct: 62.98,
            nameLeftPct: 35.45, nameTopPct: 37.45, nameWidthPct: 48.34, nameHeightPct: 31.56,
            textColor: '#5a1e3a'
        },
        // إطار "البجعة الوردية" — منح محدود (حصري لشخص واحد، خارج المتجر
        // وعرض الإطارات). مقاس بالبكسل: نافذة المحتوى 6→706، مربع الصورة =
        // حدود الفتحة الشفافة (245→691 × 116→570)، ولوح الاسم = داخل الكبسولة
        // بعيداً عن أطرافها المدوّرة والوردة (820→1790 × 305→495). اللوح
        // زهري فاتح — اسم وردي غامق.
        'frame-pink-swan.png': {
            canvasW: 2172, canvasH: 724, contentTop: 6, contentHeight: 700,
            avatarLeftPct: 11.28, avatarTopPct: 15.71, avatarWidthPct: 20.58, avatarHeightPct: 65.00,
            nameLeftPct: 37.75, nameTopPct: 42.71, nameWidthPct: 44.66, nameHeightPct: 27.14,
            textColor: '#5a1e3a'
        },
        // إطار "عزوز" — منح محدود (حصري لشخص واحد). الاسم "عزوز" مطبوع بالصورة
        // نفسها مع توهج خفيف مدمج حوله، فـprintedName يخفي اسم تيك توك فوق
        // الإطار (يبقى كـtitle عند التمرير). اسم اللاعب يظهر عادي بباقي اللعبة
        // (البطاقات بدون إطار). مقاس بالبكسل: نافذة المحتوى 14→711، الفتحة
        // 185→663 × 142→572، ومربع الاسم = حدود الكلمة المطبوعة 940→1640 ×
        // 285→520 (يُستخدم فقط لتوسيط القص).
        'frame-azooz.png': {
            canvasW: 2172, canvasH: 724, contentTop: 14, contentHeight: 697,
            avatarLeftPct: 8.52, avatarTopPct: 18.36, avatarWidthPct: 22.05, avatarHeightPct: 61.84,
            nameLeftPct: 43.28, nameTopPct: 38.88, nameWidthPct: 32.23, nameHeightPct: 33.72,
            printedName: true
        },
        // إطار "الخفاش البرونزي" — منح محدود (خارج المتجر وعرض الإطارات).
        // مقاس بالبكسل على 2157×729: نافذة المحتوى = أعلى/أسفل بكسل غير شفاف
        // (20→711)، مربع الصورة = حدود الفتحة الدائرية الشفافة (392→846 ×
        // 127→566)، ولوح الاسم = داخل اللوح بعيداً عن الماستين بالنص (920→1915
        // × 250→475). اللوح بني غامق — اسم أبيض افتراضي.
        'frame-bronze-bat.png': {
            canvasW: 2157, canvasH: 729, contentTop: 20, contentHeight: 692,
            avatarLeftPct: 18.17, avatarTopPct: 15.46, avatarWidthPct: 21.09, avatarHeightPct: 63.58,
            nameLeftPct: 42.65, nameTopPct: 33.24, nameWidthPct: 46.18, nameHeightPct: 32.66
        },
        // إطار "القطة الزرقاء" — منح محدود (خارج المتجر وعرض الإطارات).
        // مقاس بالبكسل على 2089×753: نافذة المحتوى = أعلى/أسفل بكسل غير شفاف
        // (4→748)، مربع الصورة = حدود الفتحة الدائرية الشفافة (175→592 ×
        // 159→545)، ولوح الاسم = داخل اللوح بعيداً عن النجوم والمخالب
        // (840→1689 × 305→479). اللوح أزرق فاتح — اسم أزرق غامق.
        'frame-blue-kitty.png': {
            canvasW: 2089, canvasH: 753, contentTop: 4, contentHeight: 745,
            avatarLeftPct: 8.38, avatarTopPct: 20.81, avatarWidthPct: 20.01, avatarHeightPct: 51.95,
            nameLeftPct: 40.21, nameTopPct: 40.40, nameWidthPct: 40.69, nameHeightPct: 23.49,
            textColor: '#1e3f7a'
        },
        // إطار "الفرس المجنّح الأسود" — منح محدود (خارج المتجر وعرض الإطارات).
        // الأصل JPG بخلفية بيضاء 1080×405: فُرّغت الخلفية (والفتحة الدائرية)
        // لشفافية حقيقية، وكُبّر بنفس النسبة لارتفاع 704 ووُسِّط على المقاس
        // المعتمد 2172×724. مقاس بالبكسل على الملف النهائي: نافذة المحتوى
        // 10→714، الفتحة الدائرية 281→653 × 199→550، ولوح الاسم داخل اللوح
        // الأسود (744→1659 × 331→462). اللوح أسود — اسم أبيض افتراضي.
        'frame-black-pegasus.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 12.94, avatarTopPct: 26.85, avatarWidthPct: 17.13, avatarHeightPct: 49.86,
            nameLeftPct: 34.25, nameTopPct: 45.60, nameWidthPct: 42.13, nameHeightPct: 18.61
        },
        // إطاري "العنكبوت البنفسجي" (نسخة باسم "Essa" مطبوع + نسخة فاضية) —
        // منح محدود. الأصل JPG 2000×691: الأول خلفيته بيضاء، والثاني فيه مربعات
        // «شفافية» مرسومة. فُرّغت الخلفية والفتحة الدائرية والجيوب بين السلاسل
        // وأرجل العنكبوت لشفافية حقيقية، وكُبّر بنفس النسبة لارتفاع 704 ووُسِّط
        // على 2172×724. شعار Y يغطي أعلى الدائرة، فمربع الصورة = عرض الفتحة
        // الشفافة مع أعلى الدائرة المقدّر من مركزها. اللوح أسود — اسم أبيض.
        // [Essa] hole 188→624 × 193→600، الاسم مطبوع (الكلمة والتاج 1700→2030 ×
        // 370→600، للتوسيط فقط)، content 10→714
        'frame-essa.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 8.66, avatarTopPct: 25.99, avatarWidthPct: 20.07, avatarHeightPct: 57.81,
            nameLeftPct: 78.27, nameTopPct: 51.14, nameWidthPct: 15.19, nameHeightPct: 32.67,
            printedName: true
        },
        // [الفاضي] hole 226→658 × 212→613، name 1070→1940 × 370→550، content 10→714
        'frame-purple-spider.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 10.41, avatarTopPct: 28.69, avatarWidthPct: 19.89, avatarHeightPct: 56.96,
            nameLeftPct: 49.26, nameTopPct: 51.14, nameWidthPct: 40.06, nameHeightPct: 25.57
        },
        // إطارا "Roro" — منح محدود. أصلهما PNG شفاف حقيقي بمقاسات غير معتمدة
        // (2070×760 و1672×941): قُصّا على حدود المحتوى وكُبّرا بنفس النسبة
        // ووُسِّطا على 2172×724. الزينة (الفيونكة/الزهور/شعار تيك توك) تدخل
        // على حافة الدائرة، فمربع الصورة = الدائرة المقدّرة من جانبيها.
        // [الليلك] hole 231→678 × 135→581، name 821→1915 × 354→507، content 10→714.
        // «Roro» مطبوعة فوق اللوح، واللوح نفسه فاضي — اسم بنفسجي غامق (اللوح فاتح).
        'frame-roro-lilac.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 10.64, avatarTopPct: 17.76, avatarWidthPct: 20.53, avatarHeightPct: 63.35,
            nameLeftPct: 37.80, nameTopPct: 48.86, nameWidthPct: 50.37, nameHeightPct: 21.73,
            textColor: '#4a2470'
        },
        // [القمر] hole 134→603 × 148→617، الاسم مطبوع (1174→1819 × 288→471، للتوسيط
        // فقط)، content 20→703.
        'frame-roro-moon.png': {
            canvasW: 2172, canvasH: 724, contentTop: 20, contentHeight: 683,
            avatarLeftPct: 6.17, avatarTopPct: 18.74, avatarWidthPct: 21.59, avatarHeightPct: 68.67,
            nameLeftPct: 54.05, nameTopPct: 39.24, nameWidthPct: 29.70, nameHeightPct: 26.79,
            printedName: true
        },
        // إطار "الخفاش الذهبي" — منح محدود (باكج مع بطاقتي الإقصاء والفوز).
        // الأصل JPG 1079×359 بخلفية بيضاء وممطوط بالعرض ~13% (الدائرة بيضاوية):
        // صُحّحت النسبة، وفُرّغت الخلفية والفتحة الدائرية لشفافية حقيقية، وتعبّى
        // لوح الاسم بأسود متدرّج، وكُبّر لارتفاع 704 ووُسِّط على 2172×724.
        // hole 289→731 × 164→597، name 840→1870 × 370→530 (داخل اللوح 812→1899 ×
        // 349→552)، content 10→713. اللوح أسود — اسم أبيض افتراضي.
        'frame-gold-bat.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 703,
            avatarLeftPct: 13.31, avatarTopPct: 21.91, avatarWidthPct: 20.35, avatarHeightPct: 61.59,
            nameLeftPct: 38.67, nameTopPct: 51.21, nameWidthPct: 47.42, nameHeightPct: 22.76
        },
        // إطار "التاج المجنّح" — منح محدود (مع بطاقتي الإقصاء والفوز بنفس التصميم).
        // نسخة عريضة 2172×724 (طوّلت لوح الاسم بالعرض فصار بنفس عرض باقي الإطارات).
        // الأصل PNG بخلفية سوداء: فُرّغت الخلفية والفتحة الدائرية لشفافية حقيقية.
        // hole 282→599 × 219→530، name 650→1800 × 285→475 (داخل اللوح الكريمي
        // 610→1865 × 264→497)، content 13→697. لوح فاتح — نص بني ذهبي.
        'frame-winged-crown.png': {
            canvasW: 2172, canvasH: 724, contentTop: 13, contentHeight: 684,
            avatarLeftPct: 12.98, avatarTopPct: 30.12, avatarWidthPct: 14.59, avatarHeightPct: 45.47,
            nameLeftPct: 29.93, nameTopPct: 39.77, nameWidthPct: 52.95, nameHeightPct: 27.78,
            textColor: '#6b4208'
        },
        // إطار "الزنبق الأحمر" — منح محدود (مع بطاقتي الإقصاء والفوز بنفس التصميم).
        // الأصل JPG 2000×667 بخلفية بيضاء (من ChatGPT بطلب صاحب المنصة): فُرّغت
        // الخلفية والفتحة مع إبقاء الفراشات البيضاء، وقُصّ لوح الاسم ~25% (شريحتين
        // من الرخام جنب الجوهرة الوسطى)، ثم كُبّر لارتفاع 704 ووُسِّط على 2172×724.
        // shine/nameShimmer = لمعات الموقع الموجودة. butterflies = فراشة تلف حول
        // الصورة (js/agp-butterflies.js، أول 6 إطارات باللوبي بس).
        // إطار "القطة الوردية" — منح محدود (مع بطاقتي الإقصاء والفوز بنفس التصميم).
        // الأصل JPG 1500×483 بخلفية بيضاء: فُرّغت الخلفية (الأبيض الصافي بس، فأذان
        // القطة البيضاء تبقى) والفتحة، وانشالت بقع سوداء تحت الأشرطة. الرسمة 78% من
        // ارتفاع الكانفس (2172×724) = ارتفاع صف اللوبي (78 من 100)، فما تدخل على
        // الإطارات اللي فوقها وتحتها. لوح الاسم وردي فاتح — نص وردي غامق، ويقبل
        // الاسم المخصص. sparkles = لمعات خفيفة (أول 6 لاعبين باللوبي بس).
        'frame-pink-kitty.png': {
            canvasW: 2172, canvasH: 724, contentTop: 0, contentHeight: 724,
            avatarLeftPct: 17.43, avatarTopPct: 23.40, avatarWidthPct: 18.43, avatarHeightPct: 55.62,
            nameLeftPct: 40.95, nameTopPct: 44.15, nameWidthPct: 40.27, nameHeightPct: 27.57,
            textColor: '#a3245a',
            sparkles: [[49, 22, 2.6], [19.6, 20.6, 2.4], [81, 43, 2.2], [57.8, 83.6, 2.2]],
            sparkleRgb: '255,200,220'
        },
        // إطار "النمر الملكي" — منح محدود (إطار بس، يُمنح يدوياً أو بكود استرداد).
        // الأصل JPG 1079×561 بخلفية سوداء (الرسمة 1060×459، نسبة 2.3): فُرّغت الخلفية
        // والفتحة مع إبقاء لوح الاسم الأسود (نقشة نمر) صلب، وكُبّر لارتفاع 704 ووُسِّط
        // على 2172×724 (فراغ شفاف على الجانبين). الاسم تحت مخلب النمر (اللي نازل على
        // اللوح من فوق) وقبل آثار المخالب يمين، بالأبيض الافتراضي.
        'frame-royal-leopard.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 22.00, avatarTopPct: 28.88, avatarWidthPct: 16.35, avatarHeightPct: 47.84,
            nameLeftPct: 41.90, nameTopPct: 52.58, nameWidthPct: 28.29, nameHeightPct: 18.96
        },
        // إطار "حتحت" — منح محدود (مع بطاقة الفوز بنفس التصميم تحت البحر).
        // متحرك: WebP (652×260، 15 إطار/ثانية، 5.2 ثانية يتكرر بسلاسة — آخر
        // 0.8 ثانية تندمج بالبداية) من مقطع بخلفية سوداء 1440×608: فُرّغ الأسود
        // (التوهج شفاف ناعم، وشعر الفارس ودروعه الداكنة محمية) وانقص على الرسمة
        // (30→1440 × 30→592 = 1410×562). الموج والقناديل والدفة تتحرك، والفتحة
        // ثابتة بكل الإطارات (259→487 × 167→386 على 1410×562)، والصورة تدخل تحت
        // الدفة شوي. بدون صوت. frame-hathat.png = لقطة ثابتة بنفس المقاسات
        // (للمعاينات اللي تعرض الصورة مباشرة). الاسم بوسط اللوح المضيء.
        'frame-hathat.png': {
            canvasW: 1410, canvasH: 562, contentTop: 7, contentHeight: 547,
            avatarLeftPct: 17.94, avatarTopPct: 28.65, avatarWidthPct: 17.02, avatarHeightPct: 41.10,
            nameLeftPct: 45.39, nameTopPct: 44.48, nameWidthPct: 30.50, nameHeightPct: 14.23,
            anim: 'frame-hathat.webp',
            kickPos: [93, 12],                                // × باللوبي بنهاية الإطار فوق يمين راس الشخصية، مو على لوح الاسم
            edgeGlow: '90,225,255'                            // توهج أزرق خفيف على أطراف الإطار (معتمد)
        },
        // إطار "حتحت1" — منح محدود (باكج حتحت1 مع بطاقة الفوز بنفس التصميم): التصميم
        // الأصلي لإطار حتحت قبل تصميم تحت البحر، رجع كإطار مستقل بطلب صاحب المنصة.
        // الأصل JPG 1284×1500 بخلفية سوداء والرسمة بالنص (1269×441): أُصلح خط أسود
        // رفيع كان يقطع حلقة الدائرة من اليمين، وفُرّغت الخلفية والفتحة (مع إبقاء لوح
        // الاسم الأسود صلب)، وكُبّر لارتفاع 704 ووُسِّط على 2172×724 (الرسمة كاملة).
        // "حتحت" مطبوعة فوق اللوح، والاسم داخل اللوح الأسود بالأبيض الافتراضي.
        'frame-hathat1.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 22.70, avatarTopPct: 33.24, avatarWidthPct: 13.26, avatarHeightPct: 39.20,
            nameLeftPct: 41.28, nameTopPct: 37.89, nameWidthPct: 40.77, nameHeightPct: 23.09
        },
        'frame-red-lily.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 18.63, avatarTopPct: 22.05, avatarWidthPct: 16.16, avatarHeightPct: 50.3,
            nameLeftPct: 38.07, nameTopPct: 42.3, nameWidthPct: 41.47, nameHeightPct: 24.17,
            shine: true,
            shineTint: ['255,110,130', '255,228,218'],   // لمعة وردية دافية بدل الأزرق
            shineBlend: 'screen',
            nameShimmer: true,
            butterflies: 'red-lily',
            // لون الباكج (player.frame.color من backend SKIN_COLORS) — نفس الرسمة
            // بلون ثاني للزهور والجواهر ورخام اللوح (الذهبي والفراشات ثابتة).
            colors: {
                blue:   { image: 'assets/frames/frame-red-lily-blue.webp', shineTint: ['110,160,255', '225,235,255'] },
                purple: { image: 'assets/frames/frame-red-lily-purple.webp', shineTint: ['170,120,255', '235,225,255'] },
                pink:   { image: 'assets/frames/frame-red-lily-pink.webp', shineTint: ['255,120,190', '255,225,240'] },
                green:  { image: 'assets/frames/frame-red-lily-green.webp', shineTint: ['110,230,150', '225,255,235'] },
                gold:   { image: 'assets/frames/frame-red-lily-gold.webp', shineTint: ['255,200,110', '255,240,215'] }
            }
        },
        // [دفعة إطارات المتجر] 7 إطارات 2172×724 — مقاسة بالبكسل: مربع الصورة =
        // حدود الفتحة الشفافة، لوح الاسم = داخل اللوح بعيداً عن الزخارف والشخصيات
        // المتداخلة، نافذة المحتوى = أعلى/أسفل بكسل غير شفاف. ألواح فاتحة = نص
        // غامق بلون الإطار، لوح النار والماء داكن = أبيض افتراضي.
        // [الثلج الكريستالي] hole 230→666 × 139→542, name 860→1780 × 240→480, content 18→681
        'frame-ice-crystal.png': {
            canvasW: 2172, canvasH: 724, contentTop: 18, contentHeight: 663,
            avatarLeftPct: 10.59, avatarTopPct: 18.25, avatarWidthPct: 20.12, avatarHeightPct: 60.94,
            nameLeftPct: 39.59, nameTopPct: 33.48, nameWidthPct: 42.36, nameHeightPct: 36.20,
            textColor: '#1c3a5e'
        },
        // [غزال الشتاء] الأصل JPG 2000×667 بخلفية بيضاء، فُرّغت الخلفية والفتحة
        // والفراغات بين القرون، وكُبّر لـ2172×724 (نفس النسبة، بدون مط).
        // hole 275→727 × 128→580 (دائرة مركزها 501،354)، قرون الغزال ورأسه
        // يغطون طرف الصورة اليسار — مقصود. name 905→1935 × 255→485 (عرض
        // اللوح كامل بين الندفتين المعلّقتين 806→898 و1939→2000).
        // content 11→704. اللوح داكن = أبيض افتراضي.
        // shine: لمعة تمر فوق رسمة الإطار نفسها.
        'frame-winter-deer.png': {
            canvasW: 2172, canvasH: 724, contentTop: 11, contentHeight: 694,
            avatarLeftPct: 12.66, avatarTopPct: 16.86, avatarWidthPct: 20.81, avatarHeightPct: 65.13,
            nameLeftPct: 41.67, nameTopPct: 35.16, nameWidthPct: 47.42, nameHeightPct: 33.14,
            shine: true
        },
        // [دفعة الجليد — منح محدود] 3 إطارات PNG شفافة 2172×724، مقاسة بالبكسل
        // على الملف النهائي. الألواح داكنة = اسم أبيض افتراضي.
        // [القطة الثلجية] hole 187→639 × 136→586 (الكريستالة تغطي أعلى الدائرة،
        // فالمربع = الدائرة المقدّرة من عرض الفتحة)، name 990→1880 × 290→505،
        // content 16→706 (فراغ 40px يمين ويسار عشان طرف اللوح ما ينقص).
        'frame-ice-kitten.png': {
            canvasW: 2172, canvasH: 724, contentTop: 16, contentHeight: 690,
            avatarLeftPct: 8.61, avatarTopPct: 17.39, avatarWidthPct: 20.81, avatarHeightPct: 65.22,
            nameLeftPct: 45.58, nameTopPct: 39.71, nameWidthPct: 40.98, nameHeightPct: 31.16
        },
        // [سيدة الجليد] hole 113→536 × 144→554، name 830→1850 × 270→520، content 6→709.
        'frame-ice-dancer.png': {
            canvasW: 2172, canvasH: 724, contentTop: 6, contentHeight: 703,
            avatarLeftPct: 5.20, avatarTopPct: 19.63, avatarWidthPct: 19.48, avatarHeightPct: 58.32,
            nameLeftPct: 38.21, nameTopPct: 37.55, nameWidthPct: 46.96, nameHeightPct: 35.56
        },
        // [الحصان الجليدي] الأصل كان فيه 219px فاضية يسار: قُصّ على حدود المحتوى
        // وكُبّر بنفس النسبة لارتفاع 704 ووُسِّط. hole 193→553 × 125→470،
        // name 814→1972 × 289→465، content 10→714.
        'frame-ice-horse.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 704,
            avatarLeftPct: 8.87, avatarTopPct: 16.30, avatarWidthPct: 16.56, avatarHeightPct: 49.05,
            nameLeftPct: 37.48, nameTopPct: 39.65, nameWidthPct: 53.31, nameHeightPct: 24.96
        },
        // [الدبدوب] hole 189→672 × 156→619, name 800→1960 × 355→580, content 4→689
        'frame-cute-bear.png': {
            canvasW: 2172, canvasH: 724, contentTop: 4, contentHeight: 685,
            avatarLeftPct: 8.70, avatarTopPct: 22.19, avatarWidthPct: 22.28, avatarHeightPct: 67.74,
            nameLeftPct: 36.83, nameTopPct: 51.24, nameWidthPct: 53.41, nameHeightPct: 32.85,
            textColor: '#7a2d3a'
        },
        // [القط الخفاش] hole 138→621 × 106→577, name 1130→2070 × 285→545, content 34→657
        'frame-bat-cat.png': {
            canvasW: 2172, canvasH: 724, contentTop: 34, contentHeight: 623,
            avatarLeftPct: 6.35, avatarTopPct: 11.56, avatarWidthPct: 22.28, avatarHeightPct: 75.76,
            nameLeftPct: 52.03, nameTopPct: 40.29, nameWidthPct: 43.28, nameHeightPct: 41.73,
            textColor: '#2a1a12'
        },
        // [البطة الوردية] hole 178→674 × 162→619, name 820→1990 × 440→620, content 10→712
        'frame-pink-duck.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 702,
            avatarLeftPct: 8.20, avatarTopPct: 21.65, avatarWidthPct: 22.88, avatarHeightPct: 65.24,
            nameLeftPct: 37.75, nameTopPct: 61.25, nameWidthPct: 53.87, nameHeightPct: 25.64,
            textColor: '#8a1f4a'
        },
        // [الولد الكول] hole 179→615 × 149→574, name 1000→2000 × 225→515, content 7→690
        'frame-cool-boy.png': {
            canvasW: 2172, canvasH: 724, contentTop: 7, contentHeight: 683,
            avatarLeftPct: 8.24, avatarTopPct: 20.79, avatarWidthPct: 20.12, avatarHeightPct: 62.37,
            nameLeftPct: 46.04, nameTopPct: 31.92, nameWidthPct: 46.04, nameHeightPct: 42.46,
            textColor: '#2a2622'
        },
        // [الكاوبوي] hole 182→641 × 147→598, name 760→1900 × 280→525, content 10→712
        'frame-cowboy.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 702,
            avatarLeftPct: 8.38, avatarTopPct: 19.52, avatarWidthPct: 21.18, avatarHeightPct: 64.39,
            nameLeftPct: 34.99, nameTopPct: 38.46, nameWidthPct: 52.49, nameHeightPct: 34.90,
            textColor: '#3e2410'
        },
        // [النار والماء] hole 196→638 × 145→583, name 960→1960 × 280→550, content 10→705
        'frame-fire-water.png': {
            canvasW: 2172, canvasH: 724, contentTop: 10, contentHeight: 695,
            avatarLeftPct: 9.02, avatarTopPct: 19.42, avatarWidthPct: 20.40, avatarHeightPct: 63.17,
            nameLeftPct: 44.20, nameTopPct: 38.85, nameWidthPct: 46.04, nameHeightPct: 38.85
        },
        // [الفينيق الناري] ريش ونار ولوح اسم فحمي طويل. الأصل JPG بمربعات
        // شفافية مرسومة: فُرّغت الخلفية والدائرة، ومُدّ وسط اللوح (شرائح مكررة)
        // وضُغط الارتفاع 11% فصارت الفتحة دائرة كاملة. hole 194→577 × 148→531،
        // name 733→2173 × 242→469، content 18→665.
        // fire: نار متحركة باللوبي (fireHtml) — الصورة الأساسية تنبدل بـcore
        // (الإطار بدون أطراف النار) وفوقها flames (أطراف النار بس) تتراقص.
        'frame-phoenix-fire.png': {
            canvasW: 2360, canvasH: 684, contentTop: 18, contentHeight: 648,
            avatarLeftPct: 8.22, avatarTopPct: 20.06, avatarWidthPct: 16.23, avatarHeightPct: 59.10,
            nameLeftPct: 31.06, nameTopPct: 34.57, nameWidthPct: 61.02, nameHeightPct: 35.03,
            fire: { core: 'assets/frames/frame-phoenix-fire-core.webp', flames: 'assets/frames/frame-phoenix-fire-flames.webp' }
        },
        // [الثعبان الأسود] منح محدود — WebP متحرك (652×218، 15 إطار/ثانية، يتكرر)
        // من مقطع Grok بخلفية خضراء: فُرّغ الأخضر والمربعات الرمادية المرسومة،
        // والكريستالات تنبض والثعابين تتحرك. مقاس على النسخة الكبيرة 2172×724
        // (نفس النسب): content 30→717. الفتحة مقاسة على WebP نفسه (652×218) من
        // شفافية كل الإطارات: مركزها 107,113 وقطرها ≈113، والصورة دائرة 118
        // (48→166 × 54→172) تدخل تحت الحلقة شوي. والاسم داخل اللوح الأسود بعيد
        // عن لفّة الثعبان ورأسه. لوح أسود — اسم أبيض افتراضي.
        'frame-black-serpent.webp': {
            canvasW: 652, canvasH: 218, contentTop: 9, contentHeight: 207,
            avatarLeftPct: 7.36, avatarTopPct: 21.74, avatarWidthPct: 18.10, avatarHeightPct: 57.00,
            nameLeftPct: 34.99, nameTopPct: 34.30, nameWidthPct: 51.10, nameHeightPct: 26.16
        },
        // [الجوكر] إطار متحرك (SVG) على المقاس المعتمد 2172×724 — الرسم 4 طبقات
        // من صاحب المنصة، مصفوفة وشفافة (assets/frame-src/joker-circus/)،
        // والحركة نفس مقطعه: الحلقة تطلع → اللوح ينسحب من خلفها → الجواهر →
        // الزينة والجوكر الكبير ينفجرون مع نجوم ونفخات دخان كرتونية من زوايا
        // الحلقة الأربع (خطوط سرعة ثم ذيل نقاط) (~3.4ث)، بعدها لمبات ولمعة.
        // مقاس من الطبقات نفسها: hole = دائرة مركزها 517,368 ونصف قطرها 193
        // (324→710 × 175→561)، name = المخمل بين الجوهرتين والخالي من الزينة
        // (999→1717 × 317→420)، content 0→724. لوح كحلي — اسم أبيض افتراضي.
        'frame-joker-circus.svg': {
            canvasW: 2172, canvasH: 724, contentTop: 0, contentHeight: 724,
            avatarLeftPct: 14.92, avatarTopPct: 24.17, avatarWidthPct: 17.77, avatarHeightPct: 53.31,
            nameLeftPct: 45.99, nameTopPct: 43.78, nameWidthPct: 33.06, nameHeightPct: 14.23
        },
        // [سبايدر] حلقة حمراء عليها سبايدر مان + لوح مخمل أحمر بشباك عنكبوت —
        // 1792×576، الأصل JPG بخلفية سوداء: فُرّغت الخلفية ووسط الدائرة
        // (حواف ناعمة). الفتحة مقاسة من الشفافية: 197→539 × 199→533 (مركز
        // 368,366)، والصورة دائرة 350 (193→543 × 191→541) تدخل تحت الحلقة
        // شوي فتملى الفتحة كاملة بدون فراغ، ورجول سبايدر مان فوقها. الاسم
        // بوسط المخمل بين الشباك 760→1520 × 290→430، content 2→576.
        // الصورة مقصوصة على عرض الرسمة (1603) عشان تطلع بحجم الإطارات الثانية؛
        // alignBottom + overflowTop: الحلقة واللوح يملون البطاقة وسبايدر مان يطلع فوقها شوي.
        'frame-spider-hero.png': {
            canvasW: 1603, canvasH: 576, contentTop: 2, contentHeight: 574,
            avatarLeftPct: 6.11, avatarTopPct: 32.93, avatarWidthPct: 21.83, avatarHeightPct: 60.98,
            nameLeftPct: 41.48, nameTopPct: 50.17, nameWidthPct: 47.41, nameHeightPct: 24.39,
            alignBottom: true, overflowTop: true,
            edgeGlow: '255,70,90',                            // حدود حمراء مشعّة خفيفة تبيّن الإطار على خلفية اللوبي الغامقة
            fitFont: true
        },
        // [ذئاب الجحيم] منح محدود — WebP متحرك (848×384، 15 إطار/ثانية، 6 ثواني
        // يتكرر) من مقطع Grok بخلفية سوداء: ثلاث رؤوس ذئاب فوق حلقة شوك + لوح
        // حمم. فُرّغ الأسود ووسط الحلقة، والنار شفافة ناعمة، وطرف النار المقصوص
        // بحافة المقطع اليسار يتلاشى. الأصل 736 عرض وانضاف له 56px شفاف يمين
        // ويسار عشان يطلع بحجم الإطارات الثانية باللوبي. الحلقة مقاسة من كل
        // اللقطات: مركز 218,203 (بعد الإضافة) ونصف قطر ≈85، والصورة دائرة 176
        // (130→306 × 115→291) تدخل تحت الحافة شوي. الاسم بوسط لوح الحمم
        // (356→686 × 165→240) بعيد عن الجمجمة. content 20→350 يشمل الرؤوس.
        'frame-cerberus.webp': {
            canvasW: 848, canvasH: 384, contentTop: 20, contentHeight: 330,
            avatarLeftPct: 15.33, avatarTopPct: 28.79, avatarWidthPct: 20.75, avatarHeightPct: 53.33,
            nameLeftPct: 41.98, nameTopPct: 43.94, nameWidthPct: 38.92, nameHeightPct: 22.73,
            overflowTop: true,
            edgeGlow: '255,90,20',                            // حدود نارية تتنفس تبيّن الإطار على خلفية اللوبي الغامقة
            fitFont: true
        },
        // [أندروميدا] منح محدود — WebP متحرك (848×299، 15 إطار/ثانية، 6 ثواني
        // يتكرر) من مقطع صاحب المشروع بخلفية خضراء: سماء اللوح تتحرك بلقطات
        // المقطع نفسه، والباقي ثابت مثله. فُرّغ الأخضر وبقايا تصميم ثاني كانت
        // مقصوصة على الحافة اللي فوق. الفتحة مركزها 204,144 ونصف قطرها 88،
        // والصورة دائرة 184 تدخل تحت الحلقة شوي. content 7→294.
        'frame-andromeda.webp': {
            canvasW: 848, canvasH: 299, contentTop: 7, contentHeight: 287,
            avatarLeftPct: 13.21, avatarTopPct: 15.68, avatarWidthPct: 21.70, avatarHeightPct: 64.11,
            nameLeftPct: 42.45, nameTopPct: 37.98, nameWidthPct: 44.34, nameHeightPct: 33.10
        },
        // [سيلفر] منح محدود — باكج مع بطاقة الإقصاء «سيلفر». الأصل 1080×508
        // بخلفية غامقة قريبة من لون الأقمشة، فُرّغت وتكبّر مرتين (2160×1008).
        // الفتحة بيضاوية شوي (أعرض من طولها) مركزها 461,541، والصورة 556×546
        // تدخل تحت الحلقة. الاسم بين النجمتين المرسومتين باللوح (1398→1880).
        'frame-silver.png': {
            canvasW: 2160, canvasH: 1008, contentTop: 57, contentHeight: 943,
            avatarLeftPct: 8.47, avatarTopPct: 22.38, avatarWidthPct: 25.74, avatarHeightPct: 57.90,
            nameLeftPct: 64.72, nameTopPct: 40.67, nameWidthPct: 22.31, nameHeightPct: 22.80,
            textColor: '#3a2410', fitFont: true,
            overflowTop: true,     // الدفة والأعلام تطلع برا ارتفاع البطاقة بدل ما تنقص
            nameColor: 'brown',    // لون الاسم المخصص الافتراضي (اللوح فاتح)
            shrinkName: true,      // المساحة بين النجمتين ضيقة: الاسم الطويل يصغر بدل ما ينقص
            kickPos: [94.4, 26]    // × باللوبي على العلم فوق اللوح، فما ياخذ من مساحة الاسم
        },
        'frame-girls-bunny-blue.png': {
            canvasW: 2158, canvasH: 729, contentTop: 29, contentHeight: 511,
            avatarLeftPct: 12.23, avatarTopPct: 29.55, avatarWidthPct: 17.15, avatarHeightPct: 68.88,
            nameLeftPct: 36.89, nameTopPct: 57.34, nameWidthPct: 43.47, nameHeightPct: 36.59,
            textColor: '#2b4a86'
        },
        // [0.45.1] إطار "الأهلي" — مقاس فعلياً بالبكسل من الملف المرفوع (1536×1024،
        // فتحة صورة دائرية شفافة حقيقية يسار + بلاطة اسم بيضاء فاضية يمين، نفس
        // منهجية القياس المتبعة لكل الإطارات أعلاه — تحقّق بصري بصندوقين قبل الاعتماد).
        // [0.45.5] لون الاسم: أخضر نادي الأهلي (مسحوب فعلياً بالبكسل من شعار
        // النادي داخل الصورة نفسها = #046D38) بطلب صريح من صاحب المشروع —
        // القياسات الهندسية (المواقع/الأحجام) ما تغيّرت، كانت صحيحة أصلاً.
        // [0.45.7] إطار "من البداية" — إطار حصري (custom_frames، مو كتالوج
        // ثابت) يُمنح تلقائياً لكل حساب جديد يسجّل خلال فترة محدودة، راجع
        // backend/auth/auth-service.js (grantFoundersMonthFrameIfEligible)
        // وdocs/CHANGELOG.md. مقاس فعلياً بالبكسل من ملف PNG شفاف حقيقي
        // (تحقّقت بفحص قناة الألفا مباشرة أن الخلفية الخارجية وفتحة الصورة
        // كلتيهما شفافة فعلياً، لا لطخة بيضاء) — نفس منهجية كل الإطارات
        // أعلاه بالضبط. لوحة الاسم داكنة جداً (سطوع ~24)، الأبيض الافتراضي
        // مقروء بدون حاجة لـtextColor.
        'frame-founders-month.png': {
            canvasW: 1080, canvasH: 1080, contentTop: 364, contentHeight: 345,
            avatarLeftPct: 6.48, avatarTopPct: 17.39, avatarWidthPct: 19.81, avatarHeightPct: 61.45,
            nameLeftPct: 38.89, nameTopPct: 28.41, nameWidthPct: 33.33, nameHeightPct: 37.68
        },
        'frame-al-ahli.png': {
            canvasW: 1536, canvasH: 1024, contentTop: 257, contentHeight: 464,
            avatarLeftPct: 6.05, avatarTopPct: 15.52, avatarWidthPct: 20.64, avatarHeightPct: 65.95,
            nameLeftPct: 33.59, nameTopPct: 28.88, nameWidthPct: 38.35, nameHeightPct: 49.57,
            textColor: '#046D38'
        },
        // إطار «نايف» (أوراق سوداء وقماش) — 1792×576، الأصل بخلفية سوداء
        // وفُرّغت. «نايف» مطبوعة فوق اللوح وتبقى، واسم اللاعب ينكتب داخل
        // القماش. أول إطار يسمح بتخصيص الاسم (customName — شوف NAME_FONTS تحت).
        'frame-naif.png': {
            canvasW: 1792, canvasH: 576, contentTop: 36, contentHeight: 520,
            avatarLeftPct: 9.6, avatarTopPct: 9.62, avatarWidthPct: 21.21, avatarHeightPct: 71.92,
            nameLeftPct: 35.71, nameTopPct: 30.58, nameWidthPct: 49.11, nameHeightPct: 39.42,
            fitFont: true,
            // الإطار أسود والوبي أسود: توهج فضي يمشي مع حدود رسمته ويتنفس عشان
            // يبان، ولمعة ضوء خفيفة تمر على لوح الاسم.
            edgeGlow: '215,225,255',
            nameShimmer: true
        }
    };
    var DEFAULT_TEMPLATE_KEY = 'frame-founder.png'; // fallback for an unregistered frame filename

    // تخصيص الاسم على الإطار (player.frame.customName = {text, font, color, size})
    // — يوصل من السيرفر بس للإطارات اللي تسمح (NAME_STYLE_FRAME_FILES
    // بـbackend/collectibles/collectibles-service.js، بنفس هذي المفاتيح).
    // الخطوط من Google Fonts (تتحمّل وقت الحاجة بس)، والديواني من assets/fonts.
    var NAME_FONTS = {
        'cairo': { label: 'كايرو', family: 'Cairo', google: 'Cairo:wght@800' },
        'tajawal': { label: 'تجوال', family: 'Tajawal', google: 'Tajawal:wght@800' },
        'reem-kufi': { label: 'ريم كوفي', family: 'Reem Kufi', google: 'Reem+Kufi:wght@700' },
        'lalezar': { label: 'لاله‌زار', family: 'Lalezar', google: 'Lalezar' },
        'amiri': { label: 'أميري', family: 'Amiri', google: 'Amiri:wght@700' },
        'diwany': { label: 'ديواني', family: 'AGP Diwany', local: 'assets/fonts/diwany-thuluth.ttf' }
    };
    // لون واحد = color، وتدرّج (فضي/ذهبي) = نص بتدرّج.
    var NAME_COLORS = {
        'silver': { label: 'فضي', gradient: 'linear-gradient(180deg,#ffffff 0%,#d6d9de 45%,#8d939c 100%)', swatch: '#c9ced6' },
        'gold': { label: 'ذهبي', gradient: 'linear-gradient(180deg,#fff3c4 0%,#e9c77b 45%,#b8863b 100%)', swatch: '#e8b13c' },
        'white': { label: 'أبيض', color: '#ffffff' },
        'red': { label: 'أحمر', color: '#ff4d4d' },
        'pink': { label: 'وردي', color: '#ff6fb4' },
        'purple': { label: 'بنفسجي', color: '#b18cff' },
        'blue': { label: 'أزرق', color: '#4d97ff' },
        'sky': { label: 'سماوي', color: '#5ec2ff' },
        'green': { label: 'أخضر', color: '#2fd47a' },
        // plate: يطلع بالمحرر بس للإطار اللي لونه الافتراضي هو (nameColor بقالبه) — للوح الفاتح.
        'brown': { label: 'بني غامق', color: '#3a2410', swatch: '#5a3a1c', plate: true }
    };
    var NAME_SIZE_MIN = 80, NAME_SIZE_MAX = 220;

    // مجلد الموقع من رابط هذا الملف نفسه، عشان الخط المحلي يتحمّل من أي عمق.
    var SITE_BASE = (function () {
        var sc = document.currentScript, src = sc && sc.src;
        return src ? src.replace(/js\/agp-player-card\.js(\?.*)?$/, '') : '';
    }());
    // الفراشات (tpl.butterflies) من js/agp-butterflies.js — يُحمَّل تلقائياً.
    (function loadFx() {
        if (!SITE_BASE || (window.AymanGamesPlatform && window.AymanGamesPlatform.butterflies) || document.getElementById('agp-bf-script')) return;
        var s = document.createElement('script');
        s.id = 'agp-bf-script';
        s.src = SITE_BASE + 'js/agp-butterflies.js';
        (document.head || document.documentElement).appendChild(s);
    }());
    // الإطارات المرفوعة من صفحة التصاميم (js/agp-uploaded-designs.js) — يُحمَّل تلقائياً.
    (function loadUploaded() {
        if (!SITE_BASE || (window.AymanGamesPlatform && window.AymanGamesPlatform.uploadedDesigns) || document.getElementById('agp-ud-script')) return;
        var s = document.createElement('script');
        s.id = 'agp-ud-script';
        s.src = SITE_BASE + 'js/agp-uploaded-designs.js';
        (document.head || document.documentElement).appendChild(s);
    }());
    var _fontsLoaded = {};
    function loadNameFont(key) {
        var f = NAME_FONTS[key];
        if (!f || _fontsLoaded[key] || typeof document === 'undefined' || !document.head) return;
        _fontsLoaded[key] = true;
        if (f.google) {
            var link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?family=' + f.google + '&display=swap';
            document.head.appendChild(link);
        } else if (f.local) {
            var st = document.createElement('style');
            st.textContent = "@font-face{font-family:'" + f.family + "';src:url('" + SITE_BASE + f.local + "') format('truetype');font-display:swap}";
            document.head.appendChild(st);
        }
    }

    /** التخصيص الصالح من player.frame، أو null. */
    function customNameOf(player) {
        var c = player && player.frame && player.frame.customName;
        if (!c || !c.text) return null;
        var size = parseInt(c.size, 10);
        return {
            text: String(c.text),
            font: NAME_FONTS[c.font] ? c.font : 'cairo',
            color: NAME_COLORS[c.color] ? c.color : 'silver',
            size: size >= NAME_SIZE_MIN && size <= NAME_SIZE_MAX ? size : 100
        };
    }

    /** ستايل نص الاسم المخصص (الخط واللون والحجم) فوق لوح الاسم. */
    function customNameCss(cn, nameHeightPx, nameWidthPx, tight) {
        loadNameFont(cn.font);
        var f = NAME_FONTS[cn.font], c = NAME_COLORS[cn.color];
        var px = nameHeightPx * 0.62 * cn.size / 100;
        // اسم طويل يصغر لين يدخل اللوح (تقدير ~0.58 من حجم الخط لكل حرف) بدل ما ينقص بـ«…».
        var len = Array.from(cn.text).length;
        if (nameWidthPx && len) px = Math.min(px, nameWidthPx * 0.92 / (len * (tight ? 0.52 : 0.58)));
        // tight (shrinkName بالقالب): لوح ضيّق — يصغر تحت 9px بدل ما ينقص، وسطر أطول عشان ما تنقص ذيول الحروف.
        px = tight ? Math.max(4, Math.floor(px * 2) / 2) : Math.max(9, Math.round(px));
        var css = "font-family:'" + f.family + "',Cairo,sans-serif;font-size:" + px + 'px;line-height:' + (tight ? 1.7 : 1) + ';white-space:nowrap;';
        if (c.gradient) {
            css += 'background-image:' + c.gradient + ';-webkit-background-clip:text;background-clip:text;' +
                '-webkit-text-fill-color:transparent;color:transparent;text-shadow:none;' +
                'filter:drop-shadow(0 1px 1px rgba(0,0,0,.85));';
        } else {
            css += 'color:' + c.color + ';-webkit-text-fill-color:' + c.color + ';';
        }
        return css;
    }

    // shrinkName (اختياري بقالب الإطار): خط الاسم الطويل يصغر (لين 48%) عشان يدخل
    // لوح ضيّق. بـem فيمشي مع أي حجم خط تحطه اللعبة على اللوح.
    function shrinkNameCss(name, nameHeightPx, nameWidthPx) {
        var need = Array.from(String(name)).length * 0.56 * Math.max(9, Math.round(nameHeightPx * 0.65));
        return 'font-size:' + Math.round(Math.max(0.48, Math.min(1, nameWidthPx / need)) * 100) / 100 + 'em;line-height:1.5';
    }

    // frame (اختياري) = player.frame: إطار مرفوع من صفحة التصاميم قالبه يوصل
    // معه (frame.tpl) أو من قائمة التصاميم المرفوعة بنفس رابط الصورة.
    function getTemplate(imageFilename, frame) {
        if (FRAME_TEMPLATES[imageFilename]) return FRAME_TEMPLATES[imageFilename];
        var UD = window.AymanGamesPlatform && window.AymanGamesPlatform.uploadedDesigns;
        var up = UD && /^(https?:\/\/|blob:)/i.test(String(imageFilename)) ? UD.frame(imageFilename, frame && frame.tpl) : null;
        return up || FRAME_TEMPLATES[DEFAULT_TEMPLATE_KEY];
    }

    function el(id) { return document.getElementById(id); }

    function escapeHtml(text) {
        var div = document.createElement('div');
        div.textContent = text == null ? '' : String(text);
        return div.innerHTML;
    }

    function initials(name) {
        var clean = (name || '').trim();
        if (!clean) return '?';
        return clean.slice(0, 2).toUpperCase();
    }

    function injectStyles() {
        if (el(STYLE_ID)) return;
        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
            /* ---- البطاقة الأساسية (بدون إطار) — لوبي-قياسي-v2 (كبسولة
               واحدة موحّدة، design_handoff الجديد: حد أبيض 2px، بدون
               تراكب الصورة فوق اللوح، صورة شفافة بدون حلقة) ---- */
            '.agp-pcard{display:inline-flex;align-items:center;box-sizing:border-box;',
            'background:rgba(255,255,255,0.06);border:2px solid #ffffff;border-radius:999px;',
            'font-family:Cairo,sans-serif;direction:rtl;vertical-align:middle;}',
            '.agp-pcard--out{opacity:0.45;text-decoration:line-through;}',

            '.agp-pcard-avatar-basic{border-radius:50%;flex-shrink:0;',
            'object-fit:cover;background:rgba(255,255,255,0.15);}',
            '.agp-pcard-avatar-basic--fallback{display:flex;align-items:center;justify-content:center;',
            'color:#f3eefc;font-weight:800;}',

            '.agp-pcard-name-basic{display:flex;align-items:center;justify-content:center;flex-shrink:0;',
            'box-sizing:border-box;font-weight:800;color:#fef4f4;overflow:hidden;}',
            /* Names stay static: a name that overflows its fixed-width plate
             * is truncated with an ellipsis instead of sliding left/right. */
            '.agp-pcard-name-inner{display:inline-block;white-space:nowrap;max-width:100%;',
            'overflow:hidden;text-overflow:ellipsis;vertical-align:middle;}',

            /* Framed card: height is fixed (matches the frameless card's
             * height), width varies per frame's design — see
             * computeLayout/renderFramedHtml below. */
            '.agp-pcard-tpl{display:inline-block;position:relative;',
            'overflow:hidden;flex-shrink:0;vertical-align:middle;}',
            '.agp-pcard-tpl-avatar{position:absolute;border-radius:50%;',
            'object-fit:cover;background:#5a2585;z-index:1;}',
            '.agp-pcard-tpl-avatar--fallback{display:flex;align-items:center;justify-content:center;',
            'color:#f3eefc;font-weight:800;font-size:0.75em;}',
            '.agp-pcard-tpl-frame-img{position:absolute;left:0;',
            'background-repeat:no-repeat;background-position:0 0;',
            'z-index:2;pointer-events:none;}',
            // لمعة الإطار (shine:true بالقالب): شريط ضوء يمر فوق رسمة الإطار
            // بس — ممسوك بقناع من صورة الإطار نفسها، فما يلمع على الصورة أو
            // الفراغ الشفاف.
            // الشريط عنصر بعرض 300% يتحرك بـtransform (كرت الشاشة) بدل
            // تحريك background-position اللي يعيد الرسم كل فريم — نفس الشكل.
            '.agp-pcard-tpl-shine{position:absolute;left:0;z-index:2;pointer-events:none;overflow:hidden;',
            '-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:0 0;mask-position:0 0;}',
            '.agp-pcard-tpl-shine::before{content:"";position:absolute;top:0;bottom:0;left:-200%;width:300%;',
            // shineTint/shineBlend (اختياري بالقالب): لون اللمعة ودمجها — الافتراضي نفس القديم.
            'background:linear-gradient(110deg,transparent 42%,rgba(var(--agp-sh1,190,225,255),.18) 46%,rgba(var(--agp-sh2,255,255,255),.6) 50%,rgba(var(--agp-sh1,190,225,255),.18) 54%,transparent 58%);',
            'mix-blend-mode:var(--agp-shb,normal);will-change:transform;animation:agp-pcard-shine 4s linear infinite;}',
            '@keyframes agp-pcard-shine{0%{transform:translateX(0)}55%,100%{transform:translateX(66.667%)}}',
            /* نار الإطار المتحركة (tpl.fire) — شوف fireHtml */
            '.agp-pcard-fire{position:absolute;inset:0;pointer-events:none;}',
            '.agp-pcard-fire-glow,.agp-pcard-fire-flames{position:absolute;left:0;background-repeat:no-repeat;pointer-events:none;}',
            '.agp-pcard-fire-flames{filter:url(#agp-pcard-fire-heat);transform-origin:50% 60%;animation:agp-pcard-fire-lick 1.7s ease-in-out infinite;}',
            '.agp-pcard-fire-glow{filter:blur(3px) brightness(1.5) saturate(1.3);mix-blend-mode:screen;animation:agp-pcard-fire-flicker 2.3s steps(1,end) infinite;}',
            '@keyframes agp-pcard-fire-lick{0%,100%{transform:scaleY(1)}35%{transform:scaleY(1.035)}60%{transform:scaleY(.985)}80%{transform:scaleY(1.02)}}',
            '@keyframes agp-pcard-fire-flicker{0%{opacity:.45}9%{opacity:.7}17%{opacity:.5}26%{opacity:.82}34%{opacity:.55}45%{opacity:.68}57%{opacity:.42}66%{opacity:.75}78%{opacity:.5}88%{opacity:.66}}',
            '.agp-pcard-fire-ember{position:absolute;width:2.4px;height:2.4px;border-radius:50%;background:#ffd27a;box-shadow:0 0 4px 1.5px rgba(255,140,40,.9);opacity:0;animation:agp-pcard-fire-rise var(--d) linear var(--dl) infinite;}',
            '@keyframes agp-pcard-fire-rise{0%{opacity:0;transform:translate(0,0) scale(1)}12%{opacity:1}100%{opacity:0;transform:translate(var(--dx),-22px) scale(.4)}}',
            '@media (prefers-reduced-motion:reduce){.agp-pcard-tpl-shine{opacity:0}.agp-pcard-tpl-shine::before{animation:none}}',
            // edgeGlow: حدود مضيئة تتبع شكل الإطار (شفافيته) وتتنفس ببطء.
            '.agp-pcard-tpl-frame-img.agp-pcard-edgeglow{',
            'filter:drop-shadow(0 0 1px rgba(var(--agp-eg),.9)) drop-shadow(0 0 3px rgba(var(--agp-eg),.45));',
            'animation:agp-pcard-edgeglow 3.6s ease-in-out infinite;}',
            '@keyframes agp-pcard-edgeglow{0%,100%{filter:drop-shadow(0 0 1px rgba(var(--agp-eg),.85)) drop-shadow(0 0 3px rgba(var(--agp-eg),.35))}',
            '50%{filter:drop-shadow(0 0 1.5px rgba(var(--agp-eg),1)) drop-shadow(0 0 7px rgba(var(--agp-eg),.75))}}',
            // nameShimmer: لمعة ضوء مائلة تمر على لوح الاسم كل ~5 ثواني (فوق اللوح وتحت النص).
            '.agp-pcard-tpl-nameshine{position:absolute;z-index:2;pointer-events:none;overflow:hidden;border-radius:6px;}',
            '.agp-pcard-tpl-nameshine::before{content:"";position:absolute;top:-20%;bottom:-20%;left:-40%;width:22%;',
            'background:linear-gradient(100deg,transparent 0%,rgba(255,255,255,.1) 30%,rgba(255,255,255,.55) 50%,rgba(255,255,255,.1) 70%,transparent 100%);',
            // يتحرك بـtransform بدل left (بدون إعادة تخطيط كل فريم): 160% من
            // اللوح = 727% من عرض الشريط (22%).
            'transform:skewX(-20deg);mix-blend-mode:screen;will-change:transform;animation:agp-pcard-nameshine 5s ease-in-out infinite;}',
            '@keyframes agp-pcard-nameshine{0%{transform:translateX(0) skewX(-20deg)}45%,100%{transform:translateX(727.27%) skewX(-20deg)}}',
            '@media (prefers-reduced-motion:reduce){.agp-pcard-tpl-frame-img.agp-pcard-edgeglow{animation:none}.agp-pcard-tpl-nameshine::before{animation:none;opacity:0}}',
            '.agp-pcard-tpl-name{position:absolute;z-index:3;',
            'display:flex;align-items:center;justify-content:center;overflow:hidden;',
            'font-weight:800;color:#fff;text-align:center;line-height:1.1;',
            'text-shadow:0 1px 2px rgba(0,0,0,.6);box-sizing:border-box;}',

            /* Shared "winner/trophy" card — see AGP.playerCard.renderTrophyCard
             * below. Design: design_handoff_winner_card (Winner Card.dc.html,
             * gold/dark reference palette) — adopted as the fixed base for
             * every game's end-of-match card(s). Colors are CSS custom
             * properties on .agp-trophy-wrap so a game can retheme to its
             * own identity by scoping a rule at opts.cls, e.g.
             * ".fr-trophy-winner{--agp-trophy-accent:#ff8a3d;...}" —
             * without touching this shared file. No box/panel behind it by
             * design (transparent — the calling game supplies its own dim/
             * blurred backdrop); this is just the card + crown themselves. */
            '.agp-trophy-wrap{position:relative;width:200px;display:flex;flex-direction:column;',
            'align-items:center;',
            '--agp-trophy-accent:#F3C05E;--agp-trophy-accent-dark:#B9821F;',
            '--agp-trophy-border:rgba(243,192,94,.55);',
            '--agp-trophy-divider:rgba(243,192,94,.25);--agp-trophy-label:rgba(243,192,94,.75);',
            '--agp-trophy-bg1:rgba(28,22,14,.72);--agp-trophy-bg2:rgba(18,14,10,.82);',
            '--agp-trophy-text:#FBF6EC;}',

            '.agp-trophy-crown{position:absolute;top:4px;left:50%;transform:translateX(calc(-50% - 12px));',
            'z-index:3;animation:agpTrophyCrownDrop .6s cubic-bezier(.2,1.4,.4,1) .15s both;',
            'filter:drop-shadow(0 3px 4px rgba(0,0,0,.35));}',
            '.agp-trophy-crown svg{display:block;}',
            '@keyframes agpTrophyCrownDrop{0%{opacity:0;transform:translateX(calc(-50% - 12px)) translateY(-14px) rotate(-6deg);}',
            '60%{opacity:1;}100%{opacity:1;transform:translateX(calc(-50% - 12px)) translateY(0) rotate(0deg);}}',

            '.agp-trophy-card{position:relative;width:200px;height:300px;margin-top:36px;',
            'box-sizing:border-box;border-radius:22px;overflow:hidden;',
            'background:linear-gradient(165deg,var(--agp-trophy-bg1) 0%,var(--agp-trophy-bg2) 100%);',
            'border:1.5px solid var(--agp-trophy-border);',
            'box-shadow:0 10px 30px rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.04);',
            'backdrop-filter:blur(2px);animation:agpTrophyCardPop .45s cubic-bezier(.2,1,.3,1) both;}',
            '@keyframes agpTrophyCardPop{0%{opacity:0;transform:scale(.85) translateY(10px);}',
            '100%{opacity:1;transform:scale(1) translateY(0);}}',

            '.agp-trophy-shine{position:absolute;top:0;left:0;width:60%;height:100%;',
            'background:linear-gradient(75deg,transparent 40%,rgba(255,255,255,.12) 50%,transparent 60%);',
            'animation:agpTrophyShine 2.6s ease-in-out .6s infinite;pointer-events:none;}',
            '@keyframes agpTrophyShine{0%{transform:translateX(-140%) rotate(20deg);}',
            '100%{transform:translateX(240%) rotate(20deg);}}',

            '.agp-trophy-content{position:relative;z-index:2;display:flex;flex-direction:column;',
            'align-items:center;height:100%;padding:18px 14px 16px;box-sizing:border-box;}',

            '.agp-trophy-label{font-size:15px;letter-spacing:3px;color:var(--agp-trophy-accent);',
            'font-weight:800;margin-bottom:12px;font-family:"Bebas Neue",Cairo,sans-serif;}',

            '.agp-trophy-ring-wrap{width:84px;height:84px;border-radius:50%;overflow:hidden;',
            'border:2.5px solid var(--agp-trophy-accent);box-shadow:0 4px 10px rgba(0,0,0,.4);flex-shrink:0;}',
            '.agp-trophy-ring-avatar{width:100%;height:100%;border-radius:50%;object-fit:cover;',
            'background:#5a2585;display:block;}',
            '.agp-trophy-ring-avatar--fallback{display:flex;align-items:center;justify-content:center;',
            'color:#fff;font-weight:800;font-size:1.4em;}',

            '.agp-trophy-name{margin-top:12px;font-size:17px;font-weight:800;color:var(--agp-trophy-text);',
            'text-align:center;line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis;',
            'white-space:nowrap;}',
            '.agp-trophy-extra{color:var(--agp-trophy-label);font-size:0.8em;margin-top:4px;}',

            '.agp-trophy-points-wrap{margin-top:auto;width:100%;text-align:center;padding-top:10px;',
            'border-top:1px solid var(--agp-trophy-divider);}',
            '.agp-trophy-points{font-size:0.8em;line-height:1.4;text-align:center;color:var(--agp-trophy-label);}',
            '.agp-trophy-points.agp-points-earned{color:var(--agp-trophy-accent);font-weight:800;',
            'font-family:"Bebas Neue",Cairo,sans-serif;font-size:2em;letter-spacing:1px;',
            'text-shadow:0 2px 6px rgba(0,0,0,.4);}',
            '.agp-trophy-points .agp-points-sub{display:block;color:var(--agp-trophy-label);',
            'font-weight:500;font-size:0.4em;letter-spacing:0;margin-top:4px;font-family:Cairo,sans-serif;}',
            '.agp-trophy-points.agp-points-noaccount{color:var(--agp-trophy-label);font-size:0.75em;',
            'font-family:Cairo,sans-serif;}'
        ].join('');
        document.head.appendChild(style);

        if (!el('agp-pcard-fonts')) {
            var fontLink = document.createElement('link');
            fontLink.id = 'agp-pcard-fonts';
            fontLink.rel = 'stylesheet';
            fontLink.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap';
            document.head.appendChild(fontLink);
        }
    }

    /**
     * Computes pixel layout for a given frame template so every card ends
     * up the exact same width AND height (targetWidthPx/targetHeightPx)
     * regardless of the frame's own aspect ratio. Scales the frame image
     * by width, then crops a targetHeightPx-tall window out of the
     * (usually taller) natural result, centered on the avatar+name
     * region specifically — never on the avatar or name themselves, only
     * on the frame's excess decoration. Any new frame added to
     * FRAME_TEMPLATES needs to be checked that its avatar+name region
     * actually fits within targetHeightPx.
     * @param {Object} tpl - a FRAME_TEMPLATES entry
     * @returns {Object} pixel layout ready for inline styles
     */
    function computeLayout(tpl, targetWidthPx, targetHeightPx) {
        var scale = targetWidthPx / tpl.canvasW;
        var naturalContentHeightPx = tpl.contentHeight * scale;
        var frameImgWidthPx = targetWidthPx;
        var frameImgHeightPx = Math.round(tpl.canvasH * scale * 100) / 100;

        // Avatar+name extent (px) within the natural content window, pre-crop
        var avatarTopPx = tpl.avatarTopPct / 100 * naturalContentHeightPx;
        var avatarBottomPx = avatarTopPx + tpl.avatarHeightPct / 100 * naturalContentHeightPx;
        var nameTopPx = tpl.nameTopPct / 100 * naturalContentHeightPx;
        var nameBottomPx = nameTopPx + tpl.nameHeightPct / 100 * naturalContentHeightPx;
        var contentMinY = Math.min(avatarTopPx, nameTopPx);
        var contentMaxY = Math.max(avatarBottomPx, nameBottomPx);
        var contentCenterY = (contentMinY + contentMaxY) / 2;

        // Crop window centered on the avatar+name region, clamped to the
        // natural content window's bounds.
        var maxCropTop = Math.max(0, naturalContentHeightPx - targetHeightPx);
        var cropTop = contentCenterY - targetHeightPx / 2;
        if (cropTop < 0) cropTop = 0;
        if (cropTop > maxCropTop) cropTop = maxCropTop;
        // إطار أقصر من ارتفاع البطاقة: يتوسّط عمودياً بدل ما يلتصق بأعلاها،
        // فيصطف مع البطاقات اللي جنبه في نفس الصف.
        if (naturalContentHeightPx < targetHeightPx) cropTop = (naturalContentHeightPx - targetHeightPx) / 2;
        // alignBottom: أسفل الحلقة/اللوح على أسفل البطاقة، والزيادة فوق (شخصية فوق الحلقة) تطلع برا مع overflowTop
        else if (tpl.alignBottom) cropTop = Math.max(0, contentMaxY - targetHeightPx);

        var frameTopOffsetPx = Math.round((-(tpl.contentTop * scale) - cropTop) * 100) / 100;

        return {
            cardWidthPx: targetWidthPx,
            cardHeightPx: targetHeightPx,
            frameImgWidthPx: frameImgWidthPx,
            frameImgHeightPx: frameImgHeightPx,
            frameTopOffsetPx: frameTopOffsetPx,
            // Explicit px (not %) since % would be relative to the pre-crop
            // content window, which no longer matches the cropped wrapper.
            avatarTopPx: Math.round((avatarTopPx - cropTop) * 100) / 100,
            avatarHeightPx: Math.round((tpl.avatarHeightPct / 100 * naturalContentHeightPx) * 100) / 100,
            nameTopPx: Math.round((nameTopPx - cropTop) * 100) / 100,
            nameHeightPx: Math.round((tpl.nameHeightPct / 100 * naturalContentHeightPx) * 100) / 100,
            kickTopPx: tpl.kickPos ? Math.round((tpl.kickPos[1] / 100 * naturalContentHeightPx - cropTop) * 100) / 100 : null
        };
    }

    /** Frameless card (avatar + name) — used when showFrame is off or the
     * player has no equipped frame. */
    /**
     * @param {Object} [opts.width] - إجمالي عرض الكبسولة بالبكسل، يتجاوز
     *   الحساب النسبي المبني على opts.size كلياً لو مُرِّر.
     * @param {Object} [opts.height] - إجمالي ارتفاع الكبسولة، نفس فكرة width.
     */
    function renderBasicHtml(player, opts) {
        var name = (player && player.name) || (player && player.id) || '—';
        var avatarUrl = player && player.avatarUrl;
        var h = (opts && opts.size) || AVATAR_SIZE_PX;
        var gap = Math.round(h * GAP_RATIO);
        var padH = Math.round(h * PAD_H_RATIO);
        var padV = Math.round(h * PAD_V_RATIO);
        var fontSize = Math.max(11, Math.round(h * NAME_FONT_RATIO));

        var totalWidth = (opts && opts.width) || basicCardTotalWidth(h);
        // In lobby context (showFrame:true) بدون قياس صريح، نثبّت الارتفاع
        // ليطابق البطاقات المُطارة (نفس منطق النسخة القديمة)؛ opts.height
        // الصريح يتجاوز هذا دائماً.
        var totalHeight = (opts && opts.height) || ((opts && opts.showFrame) ? LOBBY_CARD_HEIGHT_PX : (h + padV * 2));
        var nameW = Math.max(0, totalWidth - h - gap - padH * 2);

        var avStyle = 'width:' + h + 'px;height:' + h + 'px;';
        var fbStyle = avStyle + 'font-size:' + Math.round(h * 0.32) + 'px;';
        var avatarHtml = avatarUrl
            ? '<img class="agp-pcard-avatar-basic" style="' + avStyle + '" src="' + escapeHtml(avatarUrl) + '" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<div class=&quot;agp-pcard-avatar-basic agp-pcard-avatar-basic--fallback&quot; style=&quot;' + fbStyle + '&quot;>' + escapeHtml(initials(name)) + '</div>\';">'
            : '<div class="agp-pcard-avatar-basic agp-pcard-avatar-basic--fallback" style="' + fbStyle + '">' + escapeHtml(initials(name)) + '</div>';
        // ارتفاع صريح للوح الاسم يطابق الصورة (كما في التصميم المرجعي: صورة
        // ولوح بنفس الارتفاع داخل الكبسولة) — ضروري لمنع اللوح من الانهيار
        // لارتفاع صفر حين تفرض لعبة flex-direction:column على غلاف البطاقة
        // (انهيار ناتج عن overflow:hidden على اللوح يجعل حده الأدنى التلقائي
        // في محور flex الرئيسي صفراً عند ضيق المساحة العمودية).
        var pillStyle = 'width:' + nameW + 'px;height:' + h + 'px;font-size:' + fontSize + 'px;';
        var outerStyle = 'padding:' + padV + 'px ' + padH + 'px;gap:' + gap + 'px;' +
            'width:' + totalWidth + 'px;height:' + totalHeight + 'px;';

        return '<span class="agp-pcard' + (opts && opts.outClass ? ' ' + opts.outClass : '') + '" style="' + outerStyle + '">' +
            avatarHtml +
            '<span class="agp-pcard-name-basic" style="' + pillStyle + '" data-agp-pcard-name="1">' +
            '<span class="agp-pcard-name-inner">' + escapeHtml(name) + '</span>' +
            '</span>' +
            '</span>';
    }

    /** Framed card — a cropped single canvas (frame image behind, name on
     * top), sized per FRAME_TEMPLATES. Used only when showFrame is true
     * and player.frame is set. */
    function renderFramedHtml(player, opts) {
        var name = (player && player.name) || (player && player.id) || '—';
        // اسم مخصص على الإطار (لو صاحبه كتب واحد) يطلع بدل اسم تيك توك.
        var customName = customNameOf(player);
        var avatarUrl = player && player.avatarUrl;
        var basePath = (opts && opts.basePath) || '';
        var imageFilename = player.frame.imageFilename;
        // رابط مطلق (صورة إطار مرفوعة من لوحة المتجر) ما يحتاج basePath.
        var frameSrc = /^(https?:\/\/|blob:)/i.test(imageFilename) ? imageFilename : basePath + imageFilename;

        var tpl = getTemplate(imageFilename, player.frame);
        // الإطار المرفوع: نسخة مضغوطة للعرض من Cloudinary لو موجودة (tpl.src).
        if (tpl.src && /^https:\/\/res\.cloudinary\.com\//i.test(tpl.src) && /^https?:\/\//i.test(imageFilename)) frameSrc = tpl.src;
        // لون الباكج (tpl.colors): صورة ملونة بنفس المقاسات ولمعة بنفس اللون.
        var theme = tpl.colors && player.frame.color ? tpl.colors[player.frame.color] : null;
        if (theme) {
            frameSrc = basePath + theme.image;
            if (theme.shineTint) tpl = Object.assign({}, tpl, { shineTint: theme.shineTint });
        }
        // نسخة متحركة (tpl.anim): نفس المقاسات، والملف الثابت يبقى للمعاينات.
        if (tpl.anim && !theme) frameSrc = basePath + tpl.anim;
        // نار متحركة (tpl.fire): الصورة الأساسية تصير core والنار طبقة فوقها.
        var fireOn = fireAllowed(tpl, player);
        if (fireOn) frameSrc = basePath + tpl.fire.core;
        var h = (opts && opts.size) || AVATAR_SIZE_PX;
        // Width matches the frameless card's width; height is fixed at
        // LOBBY_CARD_HEIGHT_PX regardless of h, so every card (framed or
        // not, any frame) ends up the same size — see computeLayout().
        var targetWidthPx = basicCardTotalWidth(h);
        var targetHeightPx = LOBBY_CARD_HEIGHT_PX;
        // fullFrame (الدخوليات): الإطار كامل بدون قص — البطاقة بطول صورة الإطار الطبيعي
        // بدل الارتفاع الثابت حق اللوبي، فما ينقص تاج أو أذن أو زخرفة من فوق أو تحت.
        if (opts && opts.fullFrame) targetHeightPx = Math.round(tpl.contentHeight * targetWidthPx / tpl.canvasW * 100) / 100;
        var layout = computeLayout(tpl, targetWidthPx, targetHeightPx);

        var wrapStyle = 'width:' + layout.cardWidthPx + 'px;height:' + layout.cardHeightPx + 'px' +
            (tpl.overflowTop || (opts && opts.fullFrame) ||
                // توهج الأطراف (edgeGlow) يطلع برا حدود البطاقة بدل ما ينقص بخط مستقيم،
                // لما الإطار كامل داخل ارتفاع البطاقة (ما فيه شي من الصورة يطلع برا).
                (tpl.edgeGlow && layout.frameTopOffsetPx >= 0 && layout.frameTopOffsetPx + layout.frameImgHeightPx <= layout.cardHeightPx)
                ? ';overflow:visible' : '') +
            // حجم العرض (zoom بقالب الإطار المرفوع): يكبر من الوسط بدون ما يغيّر مكانه بالصف.
            (tpl.zoom > 1 ? ';transform:scale(' + Math.min(1.5, tpl.zoom) + ');transform-origin:center;z-index:1' : '');
        // top/height are explicit px post-crop (see computeLayout);
        // left/width stay % since width is never cropped.
        var avatarStyle = 'left:' + tpl.avatarLeftPct + '%;top:' + layout.avatarTopPx + 'px;' +
            'width:' + tpl.avatarWidthPct + '%;height:' + layout.avatarHeightPx + 'px;';
        var frameImgStyle = 'top:' + layout.frameTopOffsetPx + 'px;' +
            'width:' + layout.frameImgWidthPx + 'px;height:' + layout.frameImgHeightPx + 'px;' +
            'background-size:' + layout.frameImgWidthPx + 'px ' + layout.frameImgHeightPx + 'px;' +
            'background-image:url(' + escapeHtml(frameSrc) + ')' +
            // edgeGlow (اختياري، "r,g,b"): حدود مضيئة حول شكل الإطار نفسه (تتبع
            // الشفافية) — لإطار غامق يختفي على خلفية اللوبي الغامقة.
            (tpl.edgeGlow ? ';--agp-eg:' + tpl.edgeGlow : '');
        var shineMask = 'url(' + escapeHtml(frameSrc) + ')';
        var shineSize = layout.frameImgWidthPx + 'px ' + layout.frameImgHeightPx + 'px';
        var shineStyle = (tpl.shineTint ? '--agp-sh1:' + tpl.shineTint[0] + ';--agp-sh2:' + tpl.shineTint[1] + ';' : '') +
            (tpl.shineBlend ? '--agp-shb:' + tpl.shineBlend + ';' : '') +
            'top:' + layout.frameTopOffsetPx + 'px;' +
            'width:' + layout.frameImgWidthPx + 'px;height:' + layout.frameImgHeightPx + 'px;' +
            '-webkit-mask-image:' + shineMask + ';mask-image:' + shineMask + ';' +
            '-webkit-mask-size:' + shineSize + ';mask-size:' + shineSize + ';';
        var nameStyle = 'left:' + tpl.nameLeftPct + '%;top:' + layout.nameTopPx + 'px;' +
            'width:' + tpl.nameWidthPct + '%;height:' + layout.nameHeightPx + 'px;' +
            (tpl.textColor ? 'color:' + tpl.textColor + ';' : '') +
            // fitFont: لوح اسم ضيّق (النصر/الاتحاد) — حجم الخط يتبع ارتفاع اللوح بدل الموروث
            (tpl.fitFont ? 'font-size:' + Math.max(9, Math.round(layout.nameHeightPx * 0.65)) + 'px;' : '') +
            // الاسم المخصص الكبير (لين 220%) يطلع فوق حدود صندوق الاسم بدل ما ينقص من فوق وتحت
            (customName ? 'overflow:visible;' : '');

        var avatarHtml = avatarUrl
            ? '<img class="agp-pcard-tpl-avatar" style="' + avatarStyle + '" src="' + escapeHtml(avatarUrl) + '" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<div class=&quot;agp-pcard-tpl-avatar agp-pcard-tpl-avatar--fallback&quot; style=&quot;' + avatarStyle + '&quot;>' + escapeHtml(initials(name)) + '</div>\';">'
            : '<div class="agp-pcard-tpl-avatar agp-pcard-tpl-avatar--fallback" style="' + avatarStyle + '">' + escapeHtml(initials(name)) + '</div>';

        // printedName: الاسم مطبوع بصورة الإطار نفسها — لا نكتب اسم اللاعب فوقه.
        var nameHtml = tpl.printedName ? '' :
            '<span class="agp-pcard-tpl-name" data-agp-pcard-name="1" style="' + nameStyle + '">' +
            '<span class="agp-pcard-name-inner"' +
            (!customName && tpl.shrinkName ? ' dir="auto" style="' + shrinkNameCss(name, layout.nameHeightPx, tpl.nameWidthPct / 100 * layout.cardWidthPx) + '"' : '') +
            (customName ? ' style="' + escapeHtml(customNameCss(customName, layout.nameHeightPx, tpl.nameWidthPct / 100 * layout.cardWidthPx, tpl.shrinkName)) + '"' : '') + '>' +
            escapeHtml(customName ? customName.text : name) + '</span>' +
            '</span>';

        // kickPos [x%, y%] (من الإطار نفسه): مكان زر الإقصاء × باللوبي بدل طرف لوح الاسم
        // (er-platform.js يقرأ العلامة هذي) — للوح اسم ضيّق ما يتحمل × داخله.
        var kickHtml = tpl.kickPos ? '<span data-agp-pcard-kick="1" style="position:absolute;width:0;height:0;left:' +
            tpl.kickPos[0] + '%;top:' + layout.kickTopPx + 'px"></span>' : '';
        return '<span class="agp-pcard-tpl' + (opts && opts.outClass ? ' ' + opts.outClass : '') + '" style="' + wrapStyle + '"' +
            (tpl.printedName ? ' title="' + escapeHtml(name) + '"' : '') + '>' +
            avatarHtml +
            '<span class="agp-pcard-tpl-frame-img' + (tpl.edgeGlow ? ' agp-pcard-edgeglow' : '') + '" style="' + frameImgStyle + '"></span>' +
            (tpl.nameShimmer ? '<span class="agp-pcard-tpl-nameshine" style="left:' + tpl.nameLeftPct + '%;top:' + layout.nameTopPx +
                'px;width:' + tpl.nameWidthPct + '%;height:' + layout.nameHeightPx + 'px;"></span>' : '') +
            (tpl.shine ? '<span class="agp-pcard-tpl-shine" style="' + shineStyle + '"></span>' : '') +
            (fireOn ? fireHtml(tpl, player, layout, basePath) : '') +
            butterfliesHtml(tpl, player, layout) +
            sparklesHtml(tpl, player) +
            nameHtml +
            kickHtml +
            '</span>';
    }

    // نار متحركة على الإطار (tpl.fire) — نفس حد اللوبي (أول 6 لاعبين بمؤثرات،
    // AGP.butterflies.frameAllowed)، وتنطفي مع prefers-reduced-motion فيرجع
    // الإطار صورته الكاملة الثابتة. ثلاث طبقات بنفس مقاس صورة الإطار:
    // توهج يرمش، أطراف النار بتشويه حراري (فلتر SVG مشترك #agp-pcard-fire-heat)،
    // وشرارات تطلع. كل لاعب يبدأ من نقطة مختلفة فما تتطابق البطاقات.
    function fireAllowed(tpl, player) {
        if (!tpl.fire) return false;
        try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) { /* ignore */ }
        var BF = window.AymanGamesPlatform && window.AymanGamesPlatform.butterflies;
        var id = player && (player.id || player.name);
        return !BF || !BF.frameAllowed || BF.frameAllowed(id);
    }

    function ensureFireDefs() {
        if (el('agp-pcard-fire-defs')) return;
        var add = function () {
            if (el('agp-pcard-fire-defs') || !document.body) return;
            var wrap = document.createElement('div');
            wrap.innerHTML = '<svg id="agp-pcard-fire-defs" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0">' +
                '<filter id="agp-pcard-fire-heat" x="-5%" y="-25%" width="110%" height="150%" color-interpolation-filters="sRGB">' +
                '<feTurbulence type="fractalNoise" baseFrequency="0.045 0.11" numOctaves="2" seed="7" result="n">' +
                '<animate attributeName="baseFrequency" dur="2.4s" repeatCount="indefinite" values="0.045 0.11;0.05 0.13;0.042 0.10;0.045 0.11"/>' +
                '<animate attributeName="seed" dur="0.9s" repeatCount="indefinite" values="7;12;3;9;7" calcMode="discrete"/>' +
                '</feTurbulence>' +
                '<feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/>' +
                '</filter></svg>';
            document.body.appendChild(wrap.firstChild);
        };
        if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
    }

    function fireHtml(tpl, player, layout, basePath) {
        ensureFireDefs();
        var id = String((player && (player.id || player.name)) || '');
        var seed = 0;
        for (var c = 0; c < id.length; c++) seed = (seed * 31 + id.charCodeAt(c)) % 9973;
        var rnd = function (k) { var x = Math.sin((seed + 1) * 97.1 + k * 13.7) * 43758.5453; return x - Math.floor(x); };
        var flames = 'url(' + escapeHtml(basePath + tpl.fire.flames) + ')';
        var geo = 'top:' + layout.frameTopOffsetPx + 'px;width:' + layout.frameImgWidthPx + 'px;height:' + layout.frameImgHeightPx + 'px;' +
            'background-image:' + flames + ';background-size:' + layout.frameImgWidthPx + 'px ' + layout.frameImgHeightPx + 'px;';
        var html = '<span class="agp-pcard-fire" data-bf-id="' + escapeHtml(id) + '">' +
            '<span class="agp-pcard-fire-glow" style="' + geo + 'animation-delay:-' + (rnd(1) * 2.3).toFixed(2) + 's"></span>' +
            '<span class="agp-pcard-fire-flames" style="' + geo + 'animation-delay:-' + (rnd(2) * 1.7).toFixed(2) + 's"></span>';
        // شرارات: 3 فوق الدائرة و6 فوق لوح الاسم، تبدأ من نص طبقة النار العلوية.
        var scale = layout.cardWidthPx / tpl.canvasW;
        var contentTopPx = layout.frameTopOffsetPx + tpl.contentTop * scale;
        var contentH = tpl.contentHeight * scale;
        for (var i = 0; i < 9; i++) {
            var onRing = i < 3;
            var x = onRing ? 4 + rnd(10 + i) * 22 : 28 + rnd(10 + i) * 66;
            var y = contentTopPx + contentH * (onRing ? 0.06 + rnd(20 + i) * 0.14 : 0.08 + rnd(20 + i) * 0.1);
            html += '<i class="agp-pcard-fire-ember" style="left:' + x.toFixed(1) + '%;top:' + y.toFixed(1) + 'px;' +
                '--d:' + (1.4 + rnd(30 + i) * 1.4).toFixed(2) + 's;--dl:-' + (rnd(40 + i) * 2.8).toFixed(2) + 's;' +
                '--dx:' + ((rnd(50 + i) - 0.5) * 12).toFixed(1) + 'px"></i>';
        }
        return html + '</span>';
    }

    // فراشة تلف حول صورة الإطار (tpl.butterflies) — أول 6 لاعبين باللوبي بس
    // (AGP.butterflies.frameAllowed) عشان ما يثقل اللوبي لو كثير لابسينه.
    function butterfliesHtml(tpl, player, layout) {
        var BF = window.AymanGamesPlatform && window.AymanGamesPlatform.butterflies;
        var id = player && (player.id || player.name);
        if (!tpl.butterflies || !BF || !BF.frameAllowed(id)) return '';
        return BF.html({
            preset: 'frame', skin: tpl.butterflies, id: id,
            aspect: layout.cardHeightPx / layout.cardWidthPx,
            cx: (tpl.avatarLeftPct + tpl.avatarWidthPct / 2) / 100,
            rx: tpl.avatarWidthPct / 100 * 0.72
        });
    }

    // لمعات خفيفة على الإطار (tpl.sparkles) — نفس حد اللوبي (أول 6 لاعبين بمؤثرات).
    function sparklesHtml(tpl, player) {
        var BF = window.AymanGamesPlatform && window.AymanGamesPlatform.butterflies;
        var id = player && (player.id || player.name);
        if (!tpl.sparkles || !BF || !BF.sparkles || !BF.frameAllowed(id)) return '';
        return BF.sparkles(tpl.sparkles, { rgb: tpl.sparkleRgb, opacity: 0.7 });
    }

    /** Plain circular avatar (no name) for inside a trophy card's photo
     * circle — deliberately independent of renderBasicHtml/renderFramedHtml
     * above. */
    function trophyRingAvatarHtml(player) {
        var name = (player && (player.name || player.id)) || '—';
        var avatarUrl = player && player.avatarUrl;
        var initialsText = (name || '').trim().slice(0, 2).toUpperCase() || '؟';
        return avatarUrl
            ? '<img class="agp-trophy-ring-avatar" src="' + escapeHtml(avatarUrl) + '" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<div class=&quot;agp-trophy-ring-avatar agp-trophy-ring-avatar--fallback&quot;>' + escapeHtml(initialsText) + '</div>\';">'
            : '<div class="agp-trophy-ring-avatar agp-trophy-ring-avatar--fallback">' + escapeHtml(initialsText) + '</div>';
    }

    // أسطر الكرت السفلي ببطاقة الفوز: [نقاط المنصة المكتسبة (السطر الأكبر،
    // بنفس نص البطاقة العادية من opts.pointsHtml)، الترتيب، اسم اللعبة].
    // opts.winCardLines = [الترتيب، سطر بديل لو ما فيه نقاط، اسم اللعبة].
    function trophyWinCardLines(opts) {
        var lines = (opts.winCardLines || ['الفائز']).slice();
        var pts = opts.pointsHtml ? AGP.winCard.pointsLineFromHtml(opts.pointsHtml) : '';
        if (!pts) return lines;
        return [pts, lines[0], lines[lines.length >= 3 ? 2 : 1]].filter(Boolean);
    }

    // Inline crown SVG for renderTrophyCard's opts.showCrown — fill/stroke
    // reference the CSS custom properties set on .agp-trophy-wrap, so a
    // game retheming --agp-trophy-accent (via opts.cls) recolors this too
    // without needing its own crown asset. Matches design_handoff_winner_card
    // (Winner Card.dc.html) pixel-for-pixel.
    var TROPHY_CROWN_SVG = '<svg width="60" height="40" viewBox="0 0 60 40" ' +
        'style="fill:var(--agp-trophy-accent);stroke:var(--agp-trophy-accent-dark);stroke-linejoin:round;">' +
        '<polygon points="6,36 4,15 15,25 30,5 45,25 56,15 54,36" stroke-width="1.5"></polygon>' +
        '<circle cx="6" cy="13" r="4" stroke-width="1.5"></circle>' +
        '<circle cx="30" cy="4" r="4.5" stroke-width="1.5"></circle>' +
        '<circle cx="54" cy="13" r="4" stroke-width="1.5"></circle>' +
        '<rect x="6" y="32" width="48" height="6" rx="1.5" stroke-width="1.5"></rect>' +
        '</svg>';

    AGP.playerCard = {

        /**
         * خيارات تخصيص الاسم على الإطار (لصفحة البروفايل): {fonts, colors, defaultColor, sizeMin, sizeMax}.
         * إطار لوحه فاتح (nameColor بقالبه): لونه الغامق يطلع أول الألوان وهو الافتراضي.
         */
        nameStyleOptions: function (imageFilename) {
            var tpl = imageFilename ? FRAME_TEMPLATES[imageFilename] : null, def = (tpl && tpl.nameColor) || null;
            var keys = Object.keys(NAME_COLORS).filter(function (k) { return k !== def && !NAME_COLORS[k].plate; });
            if (def) keys.unshift(def);
            return {
                fonts: Object.keys(NAME_FONTS).map(function (k) { return { key: k, label: NAME_FONTS[k].label, family: NAME_FONTS[k].family }; }),
                colors: keys.map(function (k) { var c = NAME_COLORS[k]; return { key: k, label: c.label, swatch: c.swatch || c.color }; }),
                defaultColor: def,
                sizeMin: NAME_SIZE_MIN,
                sizeMax: NAME_SIZE_MAX
            };
        },

        /** يحمّل خط الاسم مسبقاً (للمعاينة بالبروفايل). */
        loadNameFont: loadNameFont,

        /**
         * @param {Object} player - { id, name, avatarUrl?, frame? }
         * @param {Object} [opts]
         * @param {boolean} [opts.showFrame=false]
         * @param {string}  [opts.basePath=''] - relative prefix for the frame image path
         * @param {number}  [opts.size] - avatar diameter in px (basic card only; framed cards ignore it)
         * @param {number}  [opts.width] - total capsule width in px, overrides the size-based ratio (basic card only)
         * @param {number}  [opts.height] - total capsule height in px, overrides showFrame's fixed lobby height (basic card only)
         * @param {boolean} [opts.fullFrame=false] - framed card only: show the whole frame image uncropped (entrances)
         * @param {string}  [opts.outClass]
         * @returns {string} HTML for one card
         */
        renderHtml: function (player, opts) {
            injectStyles();
            opts = opts || {};
            if (opts.showFrame && player && player.frame && player.frame.imageFilename) {
                return renderFramedHtml(player, opts);
            }
            return renderBasicHtml(player, opts);
        },

        /**
         * Keeps every name static inside its fixed-width plate. Long names
         * are truncated with an ellipsis via CSS (.agp-pcard-name-inner);
         * this only sets a title tooltip with the full name. Kept as a
         * public no-op-ish hook because games still call it after render.
         * @param {HTMLElement} rootEl - container holding the cards
         */
        fitAllNames: function (rootEl) {
            if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
            var nodes = rootEl.querySelectorAll('[data-agp-pcard-name="1"]');
            for (var i = 0; i < nodes.length; i++) {
                var inner = nodes[i].querySelector('.agp-pcard-name-inner');
                if (!inner) continue;
                if (inner.scrollWidth - inner.clientWidth > 2) {
                    inner.setAttribute('title', inner.textContent);
                } else {
                    inner.removeAttribute('title');
                }
            }
        },

        /**
         * Shared "winner/trophy" card — design_handoff_winner_card (Winner
         * Card.dc.html): a 200x300 gold/dark glass card with a crown above
         * it, no panel/box of its own (the calling game supplies its own
         * dim/blurred full-screen backdrop — see renderWinnerScreen() in
         * games/elimination-roulette/agp-elimination-roulette.js for a real
         * usage example). Fixed top-to-bottom order inside the card: label
         * (WINNER by default) -> photo circle -> name -> extra -> divider ->
         * points, pinned to the card's bottom via margin-top:auto.
         *
         * Retheme per game by scoping a CSS rule at opts.cls that overrides
         * the custom properties set on .agp-trophy-wrap (--agp-trophy-accent,
         * --agp-trophy-accent-dark, --agp-trophy-border, --agp-trophy-divider,
         * --agp-trophy-label, --agp-trophy-bg1, --agp-trophy-bg2,
         * --agp-trophy-text) — the crown SVG and points styling pick up the
         * same accent automatically, no separate crown asset needed.
         *
         * @param {Object} player - { id, name, avatarUrl? }
         * @param {Object} [opts]
         * @param {string} [opts.kind='winner'] - 'winner' or 'most' (only affects the default label text below); any other value needs opts.label
         * @param {string} [opts.label] - overrides the default label text ('WINNER' for kind='winner', 'الأكثر إقصاءً' for kind='most')
         * @param {boolean} [opts.showCrown=false]
         * @param {string} [opts.extra] - extra HTML between name and points (use .agp-trophy-extra)
         * @param {string} [opts.pointsHtml] - game-built points HTML (use .agp-trophy-points/.agp-points-earned/.agp-points-sub/.agp-points-noaccount)
         * @param {string} [opts.cls] - extra class on the wrap element (crown + card), for per-game retheming/positioning
         * @param {string} [opts.cardId] - id on the card element (e.g. for confetti targeting)
         * @param {Array<string>} [opts.winCardLines] - detail lines (points/rank) for the owned
         *   win card (js/agp-win-card.js): when kind is 'winner' and the player owns an enabled
         *   win card, that card replaces this one in the same spot (240px wide).
         * @returns {string} HTML for one card (crown + card, wrapped together)
         */
        renderTrophyCard: function (player, opts) {
            injectStyles();
            opts = opts || {};
            var kind = opts.kind || 'winner';
            if (kind === 'winner' && AGP.winCard && AGP.winCard.canShow(player)) {
                return '<div class="agp-trophy-wrap agp-trophy-wincard' + (opts.cls ? ' ' + opts.cls : '') + '" style="width:240px;">' +
                    '<div' + (opts.cardId ? ' id="' + opts.cardId + '"' : '') + ' style="width:240px;">' +
                    AGP.winCard.renderHtml(player, trophyWinCardLines(opts)) +
                    '</div></div>';
            }
            var defaultLabel = kind === 'winner' ? 'WINNER' : (kind === 'most' ? 'الأكثر إقصاءً' : '');
            var label = opts.label != null ? opts.label : defaultLabel;
            var crownHtml = opts.showCrown ? '<div class="agp-trophy-crown">' + TROPHY_CROWN_SVG + '</div>' : '';
            var name = (player && (player.name || player.id)) || '—';
            return '<div class="agp-trophy-wrap' + (opts.cls ? ' ' + opts.cls : '') + '">' +
                crownHtml +
                '<div class="agp-trophy-card"' + (opts.cardId ? ' id="' + opts.cardId + '"' : '') + '>' +
                '<div class="agp-trophy-shine"></div>' +
                '<div class="agp-trophy-content">' +
                (label ? '<div class="agp-trophy-label">' + escapeHtml(label) + '</div>' : '') +
                '<div class="agp-trophy-ring-wrap">' + trophyRingAvatarHtml(player) + '</div>' +
                '<div class="agp-trophy-name">' + escapeHtml(name) + '</div>' +
                (opts.extra || '') +
                (opts.pointsHtml ? '<div class="agp-trophy-points-wrap">' + opts.pointsHtml + '</div>' : '') +
                '</div>' +
                '</div>' +
                '</div>';
        }
    };

    AGP.log('AGP Player Card loaded (shared avatar+name[+frame] card for all games).');

}(window.AymanGamesPlatform));
