/**
 * «صِدها» — سجل الرموز الثابت. المستوي الإسقاطي من الرتبة 7 فيه 57 نقطة، والسجل فيه رموز
 * أكثر: كل مباراة تختار 57 منها وتربطها بنقاط المستوي بترتيب عشوائي (ak-match.js).
 *
 * هوية الرمز هي id (رقمه بهذا السجل) — مو الصورة ولا اسم الملف ولا أي إيموجي.
 * التفاحة تبقى id 0 بكل الكروت مهما تغيّر حجمها أو زاويتها.
 *
 * كل رمز: { id, key, nameAr, nameEn, aliases, category, asset, assetType, style, license, emoji, appleAsset }
 *   aliases: أسماء عربية (وإنجليزية) بديلة مقبولة بالإجابة الكتابية. المطابقة بعد التطبيع
 *   (ak-arabic.js)، و«ال» التعريف تنشال تلقائياً فما يحتاج نكتب «التفاحة» و«تفاحة».
 *   ممنوع اسم بديل يشير لرمزين (اختبار tests/ak-symbols.test.js يتأكد).
 *
 * الأصول: صور Microsoft Fluent Emoji 3D (MIT) بـ assets/symbols/<key>.webp
 * (tools/akfash-symbols/fluent.py)، وثلاث رسومات SVG أصلية للرموز اللي ما لها إيموجي
 * (tools/akfash-symbols/art.js). مو صور أبل.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else { root.AKFASH = root.AKFASH || {}; root.AKFASH.Symbols = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var LICENSE = 'Original artwork created for Ayman Games (aymngames.online) — project-owned, no third-party assets';
    var ASSET_DIR = '/games/akfash/assets/symbols/';

    var CATEGORIES = {
        food: 'أطعمة وفواكه', animal: 'حيوانات', landmark: 'معالم عربية وسعودية', plant: 'نباتات',
        transport: 'مركبات', electronics: 'أدوات إلكترونية', tool: 'أدوات ومعدات', space: 'فضاء',
        sport: 'رياضة', shape: 'أشكال هندسية', sign: 'مرور وتحذير'
    };

    // [key, nameAr, nameEn, category, style, aliases]
    var RAW = [
        ['apple', 'تفاحة', 'Apple', 'food', '3d', ['تفاح', 'تفاحه']],
        ['banana', 'موزة', 'Banana', 'food', 'cartoon', ['موز', 'موزه', 'موزا']],
        ['watermelon', 'بطيخة', 'Watermelon', 'food', 'flat', ['بطيخ', 'حبحب', 'جح', 'رقي']],
        ['grapes', 'عنب', 'Grapes', 'food', '3d', ['عنبة', 'عناقيد عنب', 'عنقود عنب', 'عنقود']],
        ['strawberry', 'فراولة', 'Strawberry', 'food', 'cartoon', ['فراوله', 'فراولا', 'فريز', 'فرولة', 'فراولايه']],
        ['pizza', 'بيتزا', 'Pizza', 'food', 'cartoon', ['بيزا', 'بيتزه', 'قطعة بيتزا', 'شريحة بيتزا']],
        ['icecream', 'آيس كريم', 'Ice cream', 'food', 'cartoon', ['ايسكريم', 'ايس كريم', 'آيسكريم', 'بوظة', 'مثلجات', 'جيلاتي', 'دندرمة']],
        ['carrot', 'جزرة', 'Carrot', 'food', 'flat', ['جزر']],
        ['burger', 'برجر', 'Burger', 'food', 'cartoon', ['برقر', 'برغر', 'همبرجر', 'همبرقر', 'هامبرجر', 'هامبرغر', 'بيرجر']],
        ['donut', 'دونات', 'Donut', 'food', '3d', ['دونت', 'دونتس', 'دوناتس', 'كعكة دونات']],

        ['lion', 'أسد', 'Lion', 'animal', 'cartoon', ['سبع', 'ليث']],
        ['cat', 'قطة', 'Cat', 'animal', 'cartoon', ['قط', 'بسة', 'بسه', 'قطوة', 'قطو', 'هرة', 'هر', 'بسبس']],
        ['fish', 'سمكة', 'Fish', 'animal', '3d', ['سمك', 'سمچة']],
        ['turtle', 'سلحفاة', 'Turtle', 'animal', 'cartoon', ['سلحفاه', 'سلحفا', 'سلحفية', 'سلحفاية', 'سلاحف']],
        ['butterfly', 'فراشة', 'Butterfly', 'animal', 'flat', ['فراشه', 'فراش', 'فراشات']],
        ['penguin', 'بطريق', 'Penguin', 'animal', 'cartoon', ['بطريج', 'بنقوين', 'بنجوين', 'بطاريق']],
        ['bee', 'نحلة', 'Bee', 'animal', 'cartoon', ['نحل', 'نحله', 'دبور']],
        ['octopus', 'أخطبوط', 'Octopus', 'animal', '3d', ['اخطبوط', 'اخطابيط']],

        ['camel', 'جمل', 'Camel', 'landmark', 'flat', ['بعير', 'ناقة', 'ناقه', 'ابل', 'حاشي', 'قعود']],
        ['palm', 'نخلة', 'Palm tree', 'landmark', 'cartoon', ['نخله', 'نخل', 'نخيل', 'شجرة نخل', 'شجرة نخيل']],
        ['dallah', 'دلة', 'Dallah', 'landmark', '3d', ['دله', 'دلة قهوة', 'دلة القهوة', 'دلال', 'ابريق قهوة']],
        ['kingdomtower', 'برج المملكة', 'Kingdom Tower', 'landmark', '3d', ['برج', 'برج مملكة', 'المملكة سنتر', 'مملكة سنتر', 'ناطحة سحاب']],
        ['tent', 'خيمة', 'Tent', 'landmark', 'cartoon', ['خيمه', 'بيت شعر', 'بيت الشعر', 'خيام', 'مخيم']],

        ['cactus', 'صبار', 'Cactus', 'plant', 'cartoon', ['صبارة', 'صباره', 'صبير', 'كاكتوس']],
        ['rose', 'وردة', 'Rose', 'plant', '3d', ['ورده', 'ورد', 'زهرة', 'زهره', 'زهور', 'جورية', 'وردة حمراء']],
        ['mushroom', 'فطر', 'Mushroom', 'plant', 'cartoon', ['فطرة', 'مشروم', 'عيش الغراب']],

        ['car', 'سيارة', 'Car', 'transport', '3d', ['سياره', 'عربية', 'عربيه', 'موتر', 'سيارات']],
        ['bicycle', 'دراجة', 'Bicycle', 'transport', 'geometric', ['دراجه', 'سيكل', 'سيكل هوائي', 'دراجة هوائية', 'بسكليت', 'بايسكل']],
        ['airplane', 'طائرة', 'Airplane', 'transport', 'flat', ['طائره', 'طيارة', 'طياره', 'طيران', 'طيارات']],
        ['boat', 'قارب', 'Boat', 'transport', 'cartoon', ['قارب شراعي', 'سفينة', 'سفينه', 'مركب', 'شراع', 'لنش']],

        ['phone', 'جوال', 'Phone', 'electronics', '3d', ['هاتف', 'موبايل', 'تليفون', 'تلفون', 'جوال ذكي', 'آيفون', 'ايفون']],
        ['laptop', 'لابتوب', 'Laptop', 'electronics', 'flat', ['لاب توب', 'حاسوب', 'حاسب', 'كمبيوتر', 'كمبيوتر محمول', 'حاسب محمول', 'لابتوبات']],
        ['headphones', 'سماعة', 'Headphones', 'electronics', '3d', ['سماعه', 'سماعات', 'سماعة راس', 'هيدفون']],
        ['camera', 'كاميرا', 'Camera', 'electronics', '3d', ['كاميره', 'كميرا', 'آلة تصوير', 'كامرة']],
        ['bulb', 'لمبة', 'Light bulb', 'electronics', '3d', ['لمبه', 'مصباح', 'لمبات']],

        ['hammer', 'مطرقة', 'Hammer', 'tool', 'flat', ['مطرقه', 'شاكوش', 'جاكوش', 'مطراق']],
        ['scissors', 'مقص', 'Scissors', 'tool', 'cartoon', ['مقصات', 'مقص قص']],
        ['key', 'مفتاح', 'Key', 'tool', '3d', ['مفاتيح', 'مفتاح باب', 'مفتاح ذهبي']],
        ['magnet', 'مغناطيس', 'Magnet', 'tool', 'cartoon', ['مغناطيسية', 'مقناطيس', 'مغنطيس']],
        ['umbrella', 'مظلة', 'Umbrella', 'tool', 'flat', ['مظله', 'شمسية', 'شمسيه', 'برولي']],
        ['glasses', 'نظارة', 'Glasses', 'tool', 'cartoon', ['نظاره', 'نظارات', 'نضارة', 'نضاره']],
        ['clock', 'ساعة', 'Clock', 'tool', 'cartoon', ['ساعه', 'منبه', 'ساعة منبه', 'ساعة حائط', 'ساعات']],

        ['rocket', 'صاروخ', 'Rocket', 'space', 'cartoon', ['صواريخ', 'مركبة فضائية', 'مركبة فضاء']],
        ['planet', 'كوكب', 'Planet', 'space', '3d', ['زحل', 'كوكب زحل', 'كواكب', 'كوكب بحلقة']],
        ['satellite', 'قمر صناعي', 'Satellite', 'space', 'flat', ['قمر اصطناعي', 'ستالايت', 'ساتلايت']],
        ['sun', 'شمس', 'Sun', 'space', 'geometric', ['شموس']],

        ['football', 'كرة قدم', 'Football', 'sport', '3d', ['كورة قدم', 'كوره قدم', 'كرة القدم', 'فوتبول', 'سوكر']],
        ['basketball', 'كرة سلة', 'Basketball', 'sport', '3d', ['كورة سلة', 'كوره سله', 'كرة السلة', 'باسكت', 'باسكتبول', 'سلة']],
        ['trophy', 'كأس', 'Trophy', 'sport', '3d', ['كاس', 'كأس البطولة', 'كاس ذهبي', 'جائزة', 'بطولة']],

        ['heart', 'قلب', 'Heart', 'shape', '3d', ['قلوب', 'حب', 'قلب احمر']],
        ['star', 'نجمة', 'Star', 'shape', 'geometric', ['نجمه', 'نجم', 'نجوم', 'نجمة زرقاء']],
        ['lightning', 'برق', 'Lightning', 'shape', 'geometric', ['صاعقة', 'صاعقه', 'برقة', 'كهرباء', 'رعد']],
        ['diamond', 'ألماس', 'Diamond', 'shape', '3d', ['الماسة', 'ماس', 'ماسة', 'جوهرة', 'جوهره', 'دايموند', 'الماسه']],

        ['trafficlight', 'إشارة مرور', 'Traffic light', 'sign', 'sign', ['اشارة', 'اشاره', 'اشارة ضوئية', 'اشارة المرور', 'اشاره مرور', 'سيقنال', 'اشارة مرورية']],
        ['warning', 'علامة تحذير', 'Warning sign', 'sign', 'sign', ['تحذير', 'انتباه', 'خطر', 'علامة تعجب', 'تنبيه', 'علامة خطر', 'مثلث تحذير']],
        ['noentry', 'ممنوع الدخول', 'No entry', 'sign', 'sign', ['ممنوع', 'ممنوع دخول', 'لا دخول', 'عكس السير']],
        ['cone', 'قمع مرور', 'Traffic cone', 'sign', 'sign', ['قمع', 'كون مرور', 'مخروط', 'مخروط مرور', 'قمع برتقالي']],
        // رموز إضافية: كل مباراة تختار 57 رمز عشوائي من الكل، فالأشياء تتغير بين المباريات
        ['lemon', 'ليمونة', 'Lemon', 'food', '3d', ['ليمون', 'ليمونه', 'ليمه', 'لومي']],
        ['pineapple', 'أناناس', 'Pineapple', 'food', '3d', ['اناناسه', 'انناس']],
        ['cherries', 'كرز', 'Cherries', 'food', '3d', ['كرزة', 'كرزه', 'كرز احمر', 'شيري']],
        ['popcorn', 'فشار', 'Popcorn', 'food', '3d', ['بوب كورن', 'بوبكورن', 'نفيش', 'فشار سينما']],
        ['cake', 'كعكة', 'Cake', 'food', '3d', ['كيك', 'كيكة', 'كيكه', 'كعكه', 'كعكة عيد ميلاد', 'كيكة عيد ميلاد', 'تورتة', 'تورته', 'قاتو', 'جاتو']],
        ['egg', 'بيضة', 'Egg', 'food', '3d', ['بيض', 'بيضه']],
        ['elephant', 'فيل', 'Elephant', 'animal', '3d', ['فيلة', 'فيله', 'افيال']],
        ['giraffe', 'زرافة', 'Giraffe', 'animal', '3d', ['زرافه', 'زراف', 'زرافات']],
        ['monkey', 'قرد', 'Monkey', 'animal', '3d', ['قرده', 'قرود', 'سعدان', 'نسناس']],
        ['rabbit', 'أرنب', 'Rabbit', 'animal', '3d', ['ارانب', 'ارنوب', 'أرنوب']],
        ['dolphin', 'دولفين', 'Dolphin', 'animal', '3d', ['دلفين', 'دلافين']],
        ['horse', 'حصان', 'Horse', 'animal', '3d', ['خيل', 'فرس', 'خيول', 'حصان عربي']],
        ['owl', 'بومة', 'Owl', 'animal', '3d', ['بوم', 'بومه']],
        ['dinosaur', 'ديناصور', 'Dinosaur', 'animal', '3d', ['ديناصورات', 'تيركس', 'تي ركس', 'تيريكس']],
        ['crown', 'تاج', 'Crown', 'tool', '3d', ['تاج الملك', 'تيجان', 'تاج ذهبي']],
        ['gift', 'هدية', 'Gift', 'tool', '3d', ['هديه', 'هدايا', 'صندوق هدية', 'صندوق هديه']],
        ['balloon', 'بالون', 'Balloon', 'tool', '3d', ['بالونة', 'بالونه', 'بلونة', 'بلون', 'نفاخة', 'نفاخه', 'بالونات']],
        ['bell', 'جرس', 'Bell', 'tool', '3d', ['اجراس', 'جرس ذهبي', 'ناقوس']],
        ['lock', 'قفل', 'Lock', 'tool', '3d', ['اقفال', 'قفل مسكر', 'قفل الباب']],
        ['guitar', 'جيتار', 'Guitar', 'tool', '3d', ['قيتار', 'غيتار', 'جيتاره', 'قيتاره']],
        ['drum', 'طبل', 'Drum', 'tool', '3d', ['طبلة', 'طبله', 'طبول', 'درام']],
        ['book', 'كتاب', 'Book', 'tool', '3d', ['كتب', 'كتيب', 'كتاب احمر']],
        ['pencil', 'قلم', 'Pencil', 'tool', '3d', ['قلم رصاص', 'اقلام', 'قلم الرصاص']],
        ['train', 'قطار', 'Train', 'transport', '3d', ['قطار بخاري', 'ترين', 'قطارات']],
        ['helicopter', 'هليكوبتر', 'Helicopter', 'transport', '3d', ['هيليكوبتر', 'هلكوبتر', 'هلكبتر', 'مروحية', 'مروحيه']],
        ['bus', 'باص', 'Bus', 'transport', '3d', ['باس', 'حافلة', 'حافله', 'اتوبيس', 'اوتوبيس', 'باصات']],
        ['rainbow', 'قوس قزح', 'Rainbow', 'space', '3d', ['قوس المطر', 'رينبو', 'قوس قزح ملون']],
        ['cloud', 'سحابة', 'Cloud', 'space', '3d', ['سحابه', 'سحاب', 'غيمة', 'غيمه', 'غيم', 'غيوم']],
        ['snowman', 'رجل ثلج', 'Snowman', 'space', '3d', ['رجل الثلج', 'ثلج', 'سنو مان', 'سنومان']],
        ['fire', 'نار', 'Fire', 'space', '3d', ['حريق', 'نيران', 'شعلة', 'شعله', 'لهب']],
        ['tree', 'شجرة', 'Tree', 'plant', '3d', ['شجره', 'شجر', 'اشجار']],
        ['tennis', 'تنس', 'Tennis', 'sport', '3d', ['مضرب', 'مضرب تنس', 'كرة تنس', 'كوره تنس', 'كورة تنس', 'تنس ارضي']]
    ];

    // الرسومات: إيموجي أبل من نفس مصدر المنصة (js/agp-apple-emoji.js: emoji-datasource-apple عبر jsDelivr)
    // عشان الرموز تطابق إيموجي الموقع. الصور تنحمّل من الـCDN وما تنحفظ بالمشروع (appleAsset).
    // لو فشل تحميلها ترجع الشاشة لصورة 3D المحلية (asset: Microsoft Fluent Emoji، رخصة MIT).
    // الرموز اللي ما لها إيموجي (برج المملكة، الدلة، قمع المرور) رسوماتها أصلية SVG.
    // الهوية بـ id دايماً، والإيموجي هنا للصورة بس.
    var APPLE_CDN = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@16.0.0/img/apple/64/';
    var EMOJI = { apple: '🍎', banana: '🍌', watermelon: '🍉', grapes: '🍇', strawberry: '🍓', pizza: '🍕', icecream: '🍦', carrot: '🥕', burger: '🍔', donut: '🍩', lion: '🦁', cat: '🐱', fish: '🐠', turtle: '🐢', butterfly: '🦋', penguin: '🐧', bee: '🐝', octopus: '🐙', camel: '🐫', palm: '🌴', tent: '⛺', cactus: '🌵', rose: '🌹', mushroom: '🍄', car: '🚗', bicycle: '🚲', airplane: '✈️', boat: '⛵', phone: '📱', laptop: '💻', headphones: '🎧', camera: '📷', bulb: '💡', hammer: '🔨', scissors: '✂️', key: '🔑', magnet: '🧲', umbrella: '☂️', glasses: '👓', clock: '⏰', rocket: '🚀', planet: '🪐', satellite: '🛰️', sun: '☀️', football: '⚽', basketball: '🏀', trophy: '🏆', heart: '❤️', star: '⭐', lightning: '⚡', diamond: '💎', trafficlight: '🚦', warning: '⚠️', noentry: '⛔', lemon: '🍋', pineapple: '🍍', cherries: '🍒', popcorn: '🍿', cake: '🎂', egg: '🥚', elephant: '🐘', giraffe: '🦒', monkey: '🐵', rabbit: '🐰', dolphin: '🐬', horse: '🐴', owl: '🦉', dinosaur: '🦖', crown: '👑', gift: '🎁', balloon: '🎈', bell: '🔔', lock: '🔒', guitar: '🎸', drum: '🥁', book: '📕', pencil: '✏️', train: '🚂', helicopter: '🚁', bus: '🚌', rainbow: '🌈', cloud: '☁️', snowman: '☃️', fire: '🔥', tree: '🌳', tennis: '🎾' };
    // اسم الملف بنفس قاعدة emoji-datasource (مثل fileName بـjs/agp-apple-emoji.js): fe0f بعد الرمز اللي عرضه الافتراضي نص
    var TEXT_DEFAULT = { 0x2708: 1, 0x2702: 1, 0x2602: 1, 0x2600: 1, 0x2764: 1, 0x26A0: 1, 0x270F: 1, 0x2601: 1, 0x2603: 1, 0x1F6F0: 1 };
    function appleFile(ch) {
        var out = [];
        for (var i = 0; i < ch.length; i++) {
            var cp = ch.codePointAt(i);
            if (cp > 0xFFFF) i++;
            if (cp === 0xFE0F) continue;
            out.push(cp.toString(16));
            if (TEXT_DEFAULT[cp]) out.push('fe0f');
        }
        return out.map(function (h) { return h.length < 4 ? ('0000' + h).slice(-4) : h; }).join('-') + '.png';
    }
    var FLUENT_LICENSE = 'MIT — Microsoft Fluent Emoji 3D (github.com/microsoft/fluentui-emoji), © Microsoft Corporation';
    var ORIGINAL_SVG = { dallah: 1, kingdomtower: 1, cone: 1 };

    var SYMBOLS = RAW.map(function (r, i) {
        return Object.freeze({
            id: i, key: r[0], nameAr: r[1], nameEn: r[2], category: r[3],
            aliases: Object.freeze(r[5].slice()),
            asset: ASSET_DIR + r[0] + (ORIGINAL_SVG[r[0]] ? '.svg' : '.webp'),
            assetType: ORIGINAL_SVG[r[0]] ? 'svg' : 'raster-3d',
            style: ORIGINAL_SVG[r[0]] ? r[4] : '3d',
            license: ORIGINAL_SVG[r[0]] ? LICENSE : FLUENT_LICENSE,
            emoji: EMOJI[r[0]] || null,
            appleAsset: EMOJI[r[0]] ? APPLE_CDN + appleFile(EMOJI[r[0]]) : null
        });
    });
    Object.freeze(SYMBOLS);

    var BY_KEY = {};
    SYMBOLS.forEach(function (s) { BY_KEY[s.key] = s; });

    /** id والصورة بس (بدون الأسماء) */
    function publicTable() { return SYMBOLS.map(function (s) { return { id: s.id, key: s.key, asset: s.asset }; }); }

    return { SYMBOLS: SYMBOLS, BY_KEY: BY_KEY, CATEGORIES: CATEGORIES, LICENSE: LICENSE, APPLE_CDN: APPLE_CDN, publicTable: publicTable };
});
