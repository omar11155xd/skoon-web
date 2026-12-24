/**
 * «المافيا» — ملامح الشخصيات (مشتركة بين شاشة البث والجوال).
 *
 * look = {skin, hair, hairC, shirt, pants, outfit} (+ اختيارية: bottom, shoes, shoeC, face, lipC, eyeC) أرقام داخل حدود اللوحات تحت —
 * outfit = نوع اللبس (OUTFITS)، وshirt لونه، وpants لون البنطلون أو التنورة، وaccs/accC = زينة الشعر (ACCS) وألوانها —
 * لازم تطابق LOOK_LIMITS في backend/mafia/mafia-server.js وbackend/collectibles/collectibles-service.js (شكل الشخصية بالبروفايل).
 * الألوان (skin, hairC, shirt, pants, وكل وحدة بـaccC) تقدر تكون رقم من اللوحة، أو لون مخصّص "#rrggbb" (اللاعب يختاره يدوي).
 * avatarSVG(look) يرسم نسخة ثنائية الأبعاد للجوال واللوبي (بدون Three.js).
 */
(function () {
    'use strict';

    var SKIN = ['#f8d7bc', '#f0c09a', '#dca277', '#bd7e55', '#8f5b3b', '#603c27'];
    var HAIR_STYLES = ['قصير', 'ضفاير', 'طويل', 'كعكتين', 'كيرلي', 'كاب', 'شماغ', 'تدريج', 'فرق جنب', 'سبايكي', 'مسحوب لورا', 'كاب مقلوب', 'غترة'];
    var CAPPED = [5, 6, 11, 12];   // تغطي الرأس: زينة الشعر ما تبان معها
    function isCapped(hair) { return CAPPED.indexOf(hair | 0) >= 0; }
    var HAIR_C = ['#1f1a17', '#4a2c1a', '#7b4a24', '#e2b65a', '#f07c2a', '#b3261e', '#3459c9', '#e26aa8'];
    var SHIRT = ['#e2483d', '#2f7de1', '#2fb36a', '#f2b632', '#f07c2a', '#8f55d6', '#e65fa3', '#18a8a0', '#f4f1ea', '#3b4250', '#7cc243', '#1aa6d6'];
    var PANTS = ['#2b3346', '#4a3b2c', '#1f2b4a', '#5a5f6b', '#6b4a2b', '#20242c'];
    var OUTFITS = ['بلوزة', 'ثوب', 'هودي', 'جاكيت', 'فستان قصير', 'تيشيرت', 'كنزة', 'قميص', 'عباية', 'فستان طويل', 'بشت', 'فنيلة كورة', 'بدلة رياضية', 'سديري', 'معطف محقق', 'بالطو طبيب', 'كاوبوي'];   // القطعة العلوية (look.outfit)
    // القطعة السفلية (look.bottom) والحذاء (look.shoes) ولونه (look.shoeC) — اختيارية: الشكل القديم بدونها ياخذ اللي كان (defaultBottom)
    var BOTTOMS = ['شورت', 'تنورة', 'بنطلون', 'تنورة طويلة', 'بنطلون واسع'];
    var SHOES = ['كوتشي', 'بوت', 'كلاسيك', 'صندل', 'كعب', 'باليرينا'];
    var SHOE_C = ['#18181f', '#f4f1ea', '#e2483d', '#2f7de1', '#8a5a3b', '#e65fa3', '#f2b632', '#2fb36a'];
    // «لبس كامل»: قطعة وحدة من فوق لين تحت (ما لها قطعة سفلية). الباقي قطع علوية تنلبس مع قطعة سفلية (الفستان القصير معه شورت أو بنطلون تحته)
    var FULL_TOPS = [1, 8, 9, 10, 13, 14, 15, 16];   // 16 كاوبوي: قميص كاروه وصديري وجينز وبوت وقبعة (لونه = لون القميص)
    // لبس المهن: لبس كامل بألوانه الثابتة (المعطف البيج والبالطو الأبيض)، وبالمافيا يلبسه اللي يصير محقق أو طبيب (roleLook)
    var ROLE_OUTFIT = { detective: 14, doctor: 15 }, PRO_OUTFITS = [14, 15];
    function isPro(o) { return PRO_OUTFITS.indexOf(o | 0) >= 0; }
    /** شكل اللاعب بلبس دوره (المحقق/الطبيب): اللبس بس يتغيّر، والشعر والزينة والوجه والحذاء نفسها. باقي الأدوار نفس الشكل */
    function roleLook(look, role) {
        var o = ROLE_OUTFIT[role]; if (o == null || !look) return look;
        var lk = {}; for (var k in look) lk[k] = look[k]; lk.outfit = o; return lk;
    }
    function isFull(o) { return FULL_TOPS.indexOf(o | 0) >= 0; }
    // زينة الشعر: كل وحدة تتفعّل لحالها (accs = bitmask، البت i = ACCS[i]) ولها لون من ACC_C (accC[i]).
    // النظارة تنلبس مع كل التسريحات، والباقي ما ينلبس مع الكاب والشماغ
    // الأولى زينة الشعر والوجه، وبعدها (من القلادة) زينة الجسم: تنلبس مع كل التسريحات
    var ACCS = ['طوق', 'فيونكة', 'وردة', 'تاج', 'بنسات', 'آذان قطة', 'نظارة', 'تاج ورد', 'حلق', 'قلادة', 'نظارة شمسية', 'شنطة ظهر', 'ساعة', 'سكارف'];
    var ACC_C = ['#ff8fb8', '#e2483d', '#f2c230', '#fbf7f0', '#2f7de1', '#8f55d6', '#2fb36a', '#1f1a17', '#f07c2a', '#18a8a0'];
    var ACC_DEF = [0, 1, 0, 2, 4, 7, 7, 0, 2, 2, 7, 4, 7, 1];   // اللون الافتراضي لكل زينة
    /** زينة تنلبس مع الكاب والشماغ (الباقي فوق الرأس): النظارة، الحلق، الشمسية، وزينة الجسم */
    var ACC_ANY = [6, 8, 9, 10, 11, 12, 13];
    // الوجه (look.face — bitmask اختياري على FACES) ولون أحمر الشفايف (lipC) وظل العيون (eyeC)
    var FACES = ['رموش كثيفة', 'أحمر شفايف', 'ظل عيون', 'خدود', 'نمش', 'شامة', 'شنب', 'لحية خفيفة', 'سكسوكة'];
    var LIP_C = ['#d6336c', '#e2483d', '#a51d3a', '#f28b9b', '#b5654a', '#8f55d6', '#e26aa8', '#7a2a2a'];
    var EYE_C = ['#c86dd7', '#e889b5', '#d9a066', '#6aa8e8', '#7cc29a', '#8a6a5a', '#f2c230', '#4a4a6a'];
    var ROLE = {
        mafia: { n: 'مافيا', icon: '🔪', c: '#e2483d', team: 'mafia', desc: 'كل ليلة تصوّت مع فريقك على عملية (قتل أو تجنيد) وكرت مساعد. لا تنكشف بالنهار!' },
        doctor: { n: 'طبيب', icon: '🩺', c: '#2fb36a', team: 'town', desc: 'كل ليلة تحمي شخص من هجوم المافيا. ما تكرر نفس الشخص ليلتين ورا بعض، وتحمي نفسك مرة وحدة بس.' },
        disguised: { n: 'متخفي', icon: '🎭', c: '#b3261e', team: 'mafia', desc: 'أنت من المافيا، وأول مرة يفحصك محقق بنجاح تطلع له «مواطن».' },
        detective: { n: 'محقق', icon: '🕵️', c: '#3e8ef0', team: 'town', desc: 'كل ليلة تفحص شخص: مافيا أو مواطن.' },
        citizen: { n: 'مواطن', icon: '🏠', c: '#f2b632', team: 'town', desc: 'ناقش وصوّت بذكاء عشان تطرد المافيا.' },
        // أدوار «نظام القرية» (النظام الجديد — الشرح الكامل بـvillage-roles.js)
        mayor: { n: 'العمدة', icon: '👑', c: '#d4a017', team: 'town', desc: 'معروف للكل، وصوتك بالتصويت بصوتين.' },
        bodyguard: { n: 'الحارس', icon: '🛡️', c: '#0f9f9a', team: 'town', desc: 'تحرس لاعب كل ليلة، ولو هجمت عليه المافيا يموت المهاجم.' },
        sniper: { n: 'القنّاص', icon: '🎯', c: '#2563eb', team: 'town', desc: 'عندك رصاصة وحدة بالمباراة.' },
        forger: { n: 'المزوّر', icon: '✒️', c: '#be123c', team: 'mafia', desc: 'من المافيا: تزوّر نتيجة المحقق.' },
        jester: { n: 'المهرّج', icon: '🃏', c: '#a855f7', team: 'neutral', desc: 'تفوز لو طردتك القرية بالتصويت.' }
    };

    // ولد أو بنت (look.girl): كل واحد له خياراته من التسريحات واللبس والزينة (أرقامها من HAIR_STYLES/OUTFITS/ACCS)
    var GENDER = {
        boy: { hair: [0, 7, 8, 5, 11, 6, 12], outfit: [1, 13, 10, 5, 11, 12, 2, 3, 6, 7, 16, 14, 15], bottom: [0, 2, 4], shoes: [0, 1, 2, 3], acc: [6, 10, 11, 12, 13], face: [6, 7, 8, 4, 5] },
        girl: { hair: [0, 1, 2, 3, 4], outfit: [8, 9, 0, 4, 2, 3, 5, 6, 7, 11, 12, 16, 14, 15], bottom: [0, 1, 3, 2, 4], shoes: [0, 1, 2, 3, 4, 5], acc: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], face: [0, 1, 2, 3, 4, 5] }
    };
    var GIRL_HAIR = [1, 2, 3];
    /** ولد ولا بنت: من look.girl، والشكل القديم (بدونه) من التسريحة */
    function isGirl(look) { look = look || {}; return look.girl != null ? !!(look.girl | 0) : GIRL_HAIR.indexOf(look.hair | 0) >= 0; }
    function optsFor(look) { return isGirl(look) ? GENDER.girl : GENDER.boy; }
    /**
     * يرتّب الشكل على خيارات الجنس: لو التسريحة أو اللبس مو من خياراته ياخذ أول خيار، والزينة اللي مو له تنشال.
     * يعدّل look نفسه ويرجعه (للمحرر لما يتغيّر ولد/بنت، وللرسم).
     */
    function fitGender(look) {
        var o = optsFor(look), m = 0;
        look.girl = isGirl(look) ? 1 : 0;
        if (o.hair.indexOf(look.hair | 0) < 0) look.hair = o.hair[0];
        if (o.outfit.indexOf(look.outfit | 0) < 0) look.outfit = o.outfit[0];
        if (look.bottom == null || o.bottom.indexOf(look.bottom) < 0) look.bottom = look.bottom == null ? defaultBottom(look) : 2;   // تنورة للولد ← بنطلون
        if ((look.outfit | 0) === 4 && look.bottom === 1) look.bottom = 0;   // تحت الفستان القصير: مو تنورة (شورت ما يبان، أو بنطلون)
        if (o.shoes.indexOf(look.shoes) < 0) look.shoes = 0;
        if (look.shoeC == null || !(isHex(look.shoeC) || (look.shoeC >= 0 && look.shoeC < SHOE_C.length))) look.shoeC = 0;
        o.acc.forEach(function (i) { m |= (look.accs | 0) & (1 << i); }); look.accs = m;
        if (look.face != null) { var f = 0; o.face.forEach(function (i) { f |= (look.face | 0) & (1 << i); }); look.face = f; }
        if (!Array.isArray(look.accC)) look.accC = ACC_DEF.slice();
        return look;
    }
    function randomLook() {
        function r(n) { return Math.floor(Math.random() * n); }
        function pick(a) { return a[r(a.length)]; }
        var girl = r(2), o = girl ? GENDER.girl : GENDER.boy, hair = pick(o.hair);
        var lk = { girl: girl, skin: r(SKIN.length), hair: hair, hairC: r(HAIR_C.length), shirt: r(SHIRT.length), pants: r(PANTS.length), outfit: fitOutfit(hair, girl), accs: fitAcc(hair, girl), accC: ACC_DEF.slice() };
        lk.bottom = defaultBottom(lk); lk.shoes = Math.random() < 0.7 ? 0 : 1 + r(2); lk.shoeC = Math.random() < 0.5 ? 0 : r(SHOE_C.length);
        return lk;
    }
    /** زينة عشوائية (bitmask): للبنت وحدة من زينة الشعر، وأحياناً نظارة لأي أحد (واللاعب يغيّرها) */
    function fitAcc(hair, girl) {
        var m = 0, hairOnes = [0, 1, 2, 3, 4, 5, 7];
        if (girl == null ? GIRL_HAIR.indexOf(hair) >= 0 : girl) m |= 1 << hairOnes[Math.floor(Math.random() * hairOnes.length)];
        if (Math.random() < 0.15) m |= 1 << 6;
        return m;
    }
    /** لبس عشوائي من خيارات الجنس: الشماغ غالباً مع الثوب (اللاعب يغيّره) */
    function fitOutfit(hair, girl) {
        if (girl == null) girl = GIRL_HAIR.indexOf(hair) >= 0;
        var pick = girl ? [0, 4, 4, 2, 3] : hair === 6 ? [1, 1, 1, 2, 3] : [1, 2, 3];
        return pick[Math.floor(Math.random() * pick.length)];
    }

    /** القطعة السفلية الافتراضية (للشكل القديم بدون bottom): الهودي والجاكيت بنطلون، والبلوزة تنورة للبنت وشورت للولد */
    function defaultBottom(look) { var w = look.outfit | 0; return w === 2 || w === 3 ? 2 : w === 4 ? 0 : isGirl(look) ? 1 : 0; }
    function hasBottom(look) { return !isFull(look.outfit); }
    /** القطع السفلية اللي تنلبس مع القطعة العلوية الحالية (الفستان القصير بدون تنورة) */
    function bottomsFor(look) { var b = optsFor(look).bottom; return (look.outfit | 0) === 4 ? b.filter(function (i) { return i !== 1; }) : b; }

    /**
     * اللبس الكامل (طقم جاهز): قيم القطع وألوانها. اختياره يكتبها بالشكل، وأي تغيير بعدها (قطعة أو لون) يشيله لحاله
     * لأن الطقم «مختار» بس لو الشكل مطابق له (outfitSetOf).
     */
    var OUTFIT_SETS = [
        { n: 'مدرسة', girl: 1, v: { outfit: 0, bottom: 1, shirt: 3, pants: 2, shoes: 2, shoeC: 0 } },
        { n: 'حفلة', girl: 1, v: { outfit: 9, shirt: 6, shoes: 4, shoeC: 5 } },
        { n: 'رياضي', girl: 1, v: { outfit: 2, bottom: 2, shirt: 7, pants: 3, shoes: 0, shoeC: 1 } },
        { n: 'شتوي', girl: 1, v: { outfit: 3, bottom: 1, shirt: 5, pants: 5, shoes: 1, shoeC: 4 } },
        { n: 'صيفي', girl: 1, v: { outfit: 0, bottom: 0, shirt: 11, pants: 0, shoes: 3, shoeC: 6 } },
        { n: 'عباية', girl: 1, v: { outfit: 8, shirt: 9, shoes: 5, shoeC: 0 } },
        { n: 'كاجوال', girl: 1, v: { outfit: 5, bottom: 4, shirt: 8, pants: 2, shoes: 0, shoeC: 1 } },
        { n: 'سهرة', girl: 1, v: { outfit: 7, bottom: 3, shirt: 6, pants: 5, shoes: 4, shoeC: 0 } },
        { n: 'ثوب', girl: 0, v: { outfit: 1, shirt: 8, shoes: 2, shoeC: 4 } },
        { n: 'مناسبة', girl: 0, v: { outfit: 10, shirt: 8, pants: 1, shoes: 2, shoeC: 0 } },
        { n: 'رياضي', girl: 0, v: { outfit: 12, bottom: 2, shirt: 0, pants: 5, shoes: 0, shoeC: 1 } },
        { n: 'كورة', girl: 0, v: { outfit: 11, bottom: 0, shirt: 7, pants: 5, shoes: 0, shoeC: 1 } },
        { n: 'سديري', girl: 0, v: { outfit: 13, shirt: 8, pants: 5, shoes: 3, shoeC: 4 } },
        { n: 'رسمي', girl: 0, v: { outfit: 3, bottom: 2, shirt: 9, pants: 5, shoes: 2, shoeC: 0 } },
        { n: 'صيفي', girl: 0, v: { outfit: 5, bottom: 0, shirt: 10, pants: 0, shoes: 3, shoeC: 4 } },
        { n: 'كاجوال', girl: 0, v: { outfit: 7, bottom: 2, shirt: 1, pants: 0, shoes: 0, shoeC: 1 } },
        { n: 'شتوي', girl: 0, v: { outfit: 6, bottom: 2, shirt: 5, pants: 1, shoes: 1, shoeC: 4 } }
    ];
    /**
     * الشخصيات الافتراضية: اللي ما عنده حساب أو ما خصّص شخصيته بالبروفايل ياخذ وحدة منها (كلها بنات بطلب صاحب المنصة).
     * الأساس شخصية البنت المعتمدة (إعلان «تخصيص الشخصيات»: assets/notices/characters-girl.webp): البشرة ولون الشعر والحلق الذهبي.
     * ومن البذرة يتنوّع كل شي ثاني، قطعة قطعة (مو أطقم جاهزة):
     *   القصة (من القصات المعتمدة DEFAULT_HAIRS: قصير، ضفاير، طويل، كعكتين)،
     *   القطعة العلوية (DEFAULT_OUTFITS: كل لبس البنات إلا لبس المهن والكاوبوي) ولونها،
     *   القطعة السفلية ولونها (لو اللبس مو كامل)، الحذاء ولونه، وزينة فوق الراس والشعر (DEFAULT_HEAD_ACCS) بلونها.
     * defaultLook(seed): نفس البذرة = نفس الشكل كل مرة. بدون بذرة: شكل عشوائي (أول دخول من الجوال).
     * (المعامل الثاني girl ينقبل بس ما يغيّر شي: الكل بنات.)
     */
    var DEFAULT_BASE = { girl: 1, skin: 0, hairC: 1 };
    var DEFAULT_HAIRS = [0, 1, 2, 3];
    var DEFAULT_OUTFITS = [0, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12];   // OUTFITS: بلوزة، هودي، جاكيت، فستان قصير، تيشيرت، كنزة، قميص، عباية، فستان طويل، فنيلة كورة، بدلة رياضية
    var DEFAULT_HEAD_ACCS = [0, 1, 2, 3, 4, 7];   // ACCS: طوق، فيونكة، وردة، تاج، بنسات، تاج ورد
    var DEFAULT_EARRINGS = 8;                     // ACCS: حلق
    function seedHash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function defaultLook(seed) {
        var x = seed == null ? (Math.floor(Math.random() * 4294967295) >>> 0) || 1 : seedHash(seed) || 1;
        var r = function (n) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x % n; };
        var pick = function (a) { return a[r(a.length)]; };
        r(7); r(7); r(7);   // تسخين: البذور المتقاربة (أسماء/أرقام متتالية) تطلع أشكال متقاربة بدونه
        var lk = { accC: ACC_DEF.slice() };
        for (var k in DEFAULT_BASE) lk[k] = DEFAULT_BASE[k];
        lk.hair = pick(DEFAULT_HAIRS);
        lk.outfit = pick(DEFAULT_OUTFITS);
        lk.shirt = r(SHIRT.length);
        lk.pants = r(PANTS.length);
        lk.bottom = hasBottom(lk) ? pick(bottomsFor(lk)) : defaultBottom(lk);
        lk.shoes = pick(GENDER.girl.shoes);
        lk.shoeC = r(SHOE_C.length);
        var a = pick(DEFAULT_HEAD_ACCS);
        lk.accs = (1 << a) | (1 << DEFAULT_EARRINGS);
        lk.accC[a] = r(ACC_C.length);
        return fitGender(lk);
    }
    function outfitSets(look) { var g = isGirl(look) ? 1 : 0; return OUTFIT_SETS.filter(function (s) { return s.girl === g; }); }
    /** يلبّس الطقم (يعدّل look ويرجعه) */
    function applyOutfitSet(look, set) { for (var k in set.v) look[k] = set.v[k]; if (!hasBottom(look)) look.bottom = defaultBottom(look); return fitGender(look); }
    /** الطقم اللابسه الحين (الشكل مطابق له بالقطع والألوان) أو null */
    function outfitSetOf(look) {
        var sets = outfitSets(look);
        for (var i = 0; i < sets.length; i++) {
            var v = sets[i].v, ok = true;
            for (var k in v) if (look[k] !== v[k]) { ok = false; break; }
            if (ok && v.bottom == null && hasBottom(look)) ok = false;
            if (ok) return sets[i];
        }
        return null;
    }

    /** الزينة المفعّلة بألوانها: [{k (1..ACCS.length), col}] — والشكل القديم (acc رقم وحدة، 1..6) ينقرأ بعد */
    // لون مخصّص: "#rrggbb" بدل رقم من اللوحة (CUSTOM_KEYS + accC). colorOf يرجع اللون نفسه أو لون اللوحة
    var HEX = /^#[0-9a-f]{6}$/i, CUSTOM_KEYS = ['skin', 'hairC', 'shirt', 'pants', 'shoeC', 'lipC', 'eyeC'];
    function isHex(v) { return typeof v === 'string' && HEX.test(v); }
    function colorOf(pal, v, def) { return isHex(v) ? v.toLowerCase() : pal[v] || pal[def || 0]; }
    function accList(look) {
        var m = look.accs != null ? look.accs | 0 : (look.acc > 0 && look.acc <= 6 ? 1 << (look.acc - 1) : 0), cs = Array.isArray(look.accC) ? look.accC : [], out = [];
        for (var i = 0; i < ACCS.length; i++) if (m & (1 << i)) { var ci = cs[i]; out.push({ k: i + 1, col: isHex(ci) ? ci.toLowerCase() : ACC_C[ci >= 0 && ci < ACC_C.length ? ci : ACC_DEF[i]] }); }
        return out;
    }

    function colors(look) {
        look = look || {};
        return {
            skin: colorOf(SKIN, look.skin), hair: colorOf(HAIR_C, look.hairC),
            shirt: colorOf(SHIRT, look.shirt), pants: colorOf(PANTS, look.pants), style: look.hair | 0,
            outfit: look.outfit >= 0 && look.outfit < OUTFITS.length ? look.outfit | 0 : 0,
            bottom: look.bottom >= 0 && look.bottom < BOTTOMS.length ? look.bottom | 0 : defaultBottom(look),
            shoes: look.shoes >= 0 && look.shoes < SHOES.length ? look.shoes | 0 : 0, shoe: colorOf(SHOE_C, look.shoeC),
            girl: isGirl(look),
            accs: accList(look),
            face: (look.face | 0) & 511, lip: colorOf(LIP_C, look.lipC), eyeSh: colorOf(EYE_C, look.eyeC)
        };
    }

    /** صورة SVG للوجه والجسم (للجوال والقوائم). */
    /** صورة SVG للرأس والكتوف (للجوال والقوائم) — نفس الشخصية ثلاثية الأبعاد: رأس مدوّر كبير،
     *  عيون سودا بيضاوية بلمعة، خدود وردية، فم صغير، غُرّة مستقيمة، صدر بلون القميص وزر أصفر وأكمام بيضاء. */
    /** الكتوف بالرسم الصغير حسب نوع اللبس (نفس الشخصية ثلاثية الأبعاد) */
    function shoulders(c) {
        var col = c.shirt, W = '#f3efe6', dark = 'rgba(0,0,0,.22)';
        var body = function (f) { return '<ellipse cx="25" cy="92" rx="9" ry="11" fill="' + f + '"/><ellipse cx="75" cy="92" rx="9" ry="11" fill="' + f + '"/><path d="M30 100 L31 82 Q50 77 69 82 L70 100Z" fill="' + f + '"/>'; };
        switch (c.outfit) {
            case 1: return body(col) + '<path d="M40 80 Q50 84 60 80" stroke="' + col + '" stroke-width="4" fill="none"/><rect x="48" y="84" width="4" height="16" rx="2" fill="' + dark + '"/><circle cx="50" cy="88" r="1.2" fill="#f2c230"/><circle cx="50" cy="94" r="1.2" fill="#f2c230"/>';   // ثوب
            case 2: return body(col) + '<path d="M34 81 Q50 90 66 81" stroke="' + col + '" stroke-width="6" fill="none"/><path d="M34 81 Q50 90 66 81" stroke="' + dark + '" stroke-width="1.5" fill="none"/><path d="M46 85 V95 M54 85 V95" stroke="' + W + '" stroke-width="1.6" stroke-linecap="round"/>';   // هودي
            case 3: return body(col) + '<path d="M42 80 L50 100 L58 80 Q50 83 42 80Z" fill="' + W + '"/><path d="M42 80 L48 92 M58 80 L52 92" stroke="' + dark + '" stroke-width="2.4"/>';   // جاكيت وقميص أبيض
            case 4: return body(col) + '<path d="M38 80 Q50 85 62 80" stroke="' + W + '" stroke-width="3.5" fill="none"/><path d="M44 87 L50 85 L44 83Z M56 87 L50 85 L56 83Z" fill="' + W + '"/>';   // فستان
            case 5: return body(col) + '<path d="M40 80 Q50 86 60 80" stroke="' + dark + '" stroke-width="2.5" fill="none"/><circle cx="50" cy="92" r="4" fill="' + W + '"/>';   // تيشيرت
            case 6: return body(col) + '<rect x="30" y="88" width="40" height="3" fill="' + W + '"/><rect x="30" y="95" width="40" height="3" fill="' + W + '"/><path d="M40 80 Q50 85 60 80" stroke="' + dark + '" stroke-width="4" fill="none"/>';   // كنزة
            case 7: return body(col) + '<path d="M41 79 L50 86 L46 89Z M59 79 L50 86 L54 89Z" fill="' + W + '"/><path d="M50 86 V100" stroke="' + dark + '" stroke-width="1.5"/>';   // قميص
            case 9: return body(col) + '<path d="M38 80 Q50 85 62 80" stroke="' + W + '" stroke-width="3.5" fill="none"/>';   // فستان طويل
            case 10: return body(c.pants) + '<path d="M38 80 L50 100 L62 80Z" fill="' + col + '"/><path d="M38 80 L48 100 M62 80 L52 100" stroke="#f2c230" stroke-width="2"/>';   // بشت فوق الثوب
            case 11: return body(col) + '<path d="M42 80 L50 90 L58 80" stroke="' + W + '" stroke-width="3" fill="none"/><text x="50" y="104" font-size="12" font-weight="900" text-anchor="middle" fill="' + W + '">10</text>';   // فنيلة كورة
            case 12: return body(col) + '<rect x="44" y="76" width="12" height="7" rx="3" fill="' + col + '" stroke="' + dark + '"/><path d="M50 83 V112" stroke="' + W + '" stroke-width="2"/><path d="M26 92 L22 112 M74 92 L78 112" stroke="' + W + '" stroke-width="2.5"/>';   // بدلة رياضية
            case 13: return body(col) + '<path d="M28 84 Q36 80 44 80 L48 112 L28 112Z M72 84 Q64 80 56 80 L52 112 L72 112Z" fill="' + c.pants + '"/><circle cx="46" cy="94" r="2" fill="#f2c230"/><circle cx="54" cy="94" r="2" fill="#f2c230"/>';   // سديري فوق الثوب
            case 14: return body('#b8965f') + '<path d="M42 80 L50 92 L58 80Z" fill="#f3efe6"/><path d="M49 84 L51 84 L52 96 L50 99 L48 96Z" fill="#7a1f2b"/><path d="M36 80 L46 96 M64 80 L54 96" stroke="#7d6440" stroke-width="3"/><circle cx="44" cy="100" r="1.6" fill="#5a4630"/><circle cx="56" cy="100" r="1.6" fill="#5a4630"/>';   // معطف محقق: ياقة عريضة وقميص وكرفتة
            case 15: return body('#f4f6f8') + '<path d="M40 80 L50 104 L60 80Z" fill="#2a9d8f"/><path d="M38 80 L48 104 M62 80 L52 104" stroke="#c3ccd6" stroke-width="2"/><path d="M37 82 Q34 96 44 98 M63 82 Q66 96 58 98" stroke="#2b2f36" stroke-width="1.8" fill="none"/><circle cx="58" cy="99" r="2.6" fill="#b8bec7"/><rect x="33" y="92" width="2" height="7" fill="#2563eb"/>';   // بالطو طبيب: سكراب أخضر وسماعة
            case 16: return body(col) + '<path d="M28 84 Q36 80 44 80 L47 112 L28 112Z M72 84 Q64 80 56 80 L53 112 L72 112Z" fill="#7a4a24"/><path d="M40 80 L50 92 L60 80Z" fill="#c0392b"/><path d="M62 92 l2 4 4 .5 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -.5Z" fill="#e8b93a"/>';   // كاوبوي: صديري جلد ومنديل ونجمة
            case 8: return body(col) + '<path d="M38 80 Q50 85 62 80" stroke="#f2c230" stroke-width="2" fill="none"/><path d="M50 84 V100" stroke="#f2c230" stroke-width="1.6"/>';   // عباية
            default:   // بلوزة بيضاء وأكمام منفوخة، وياقة وحزام وفيونكة بلون قميص اللاعب
                return body(W) + '<rect x="30" y="93" width="40" height="7" fill="' + col + '"/>' +
                    '<path d="M38 80 Q50 85 62 80" stroke="' + col + '" stroke-width="3.5" fill="none"/><path d="M44 87 L50 85 L44 83Z M56 87 L50 85 L56 83Z" fill="' + col + '"/>';
        }
    }

    /** زينة الشعر بالرسم الصغير */
    function accSVG(c) {
        var pk = '#ff8fb8', g = '#f2c230', capped = isCapped(c.style);
        return c.accs.map(function (a) {
            var col = a.col;
            if (capped && ACC_ANY.indexOf(a.k - 1) < 0) return '';   // مع الكاب والشماغ: النظارة وزينة الوجه والجسم بس
            switch (a.k) {
                case 1: return '<path d="M14 30 Q50 -6 86 30" stroke="' + col + '" stroke-width="7" fill="none" stroke-linecap="round"/>';
                case 2: return '<g transform="translate(74 12) rotate(20)"><ellipse cx="-10" cy="0" rx="10" ry="7" fill="' + col + '"/><ellipse cx="10" cy="0" rx="10" ry="7" fill="' + col + '"/><circle r="4.5" fill="' + col + '" stroke="rgba(0,0,0,.25)"/></g>';
                case 3: return '<g transform="translate(16 30)"><circle cx="0" cy="-6" r="5" fill="' + col + '"/><circle cx="6" cy="-1" r="5" fill="' + col + '"/><circle cx="3" cy="6" r="5" fill="' + col + '"/><circle cx="-4" cy="6" r="5" fill="' + col + '"/><circle cx="-6" cy="-1" r="5" fill="' + col + '"/><circle r="3.5" fill="' + g + '"/></g>';
                case 4: return '<path d="M36 8 L36 -4 L43 3 L50 -8 L57 3 L64 -4 L64 8Z" fill="' + col + '" transform="translate(0 4)"/><circle cx="50" cy="0" r="2.6" fill="' + pk + '"/>';
                case 5: return '<rect x="64" y="22" width="16" height="4" rx="2" fill="' + col + '" transform="rotate(-25 72 24)"/><rect x="68" y="29" width="16" height="4" rx="2" fill="#ffd84a" transform="rotate(-25 76 31)"/>';
                case 6: return '<path d="M18 22 L22 -2 L38 12Z" fill="' + col + '"/><path d="M23 15 L25 4 L32 11Z" fill="' + pk + '"/><path d="M82 22 L78 -2 L62 12Z" fill="' + col + '"/><path d="M77 15 L75 4 L68 11Z" fill="' + pk + '"/>';
                case 7: return '<g fill="rgba(220,240,255,.25)" stroke="' + col + '" stroke-width="2.6"><circle cx="38" cy="54" r="9"/><circle cx="62" cy="54" r="9"/></g><path d="M47 52 Q50 49 53 52 M29 52 L18 49 M71 52 L82 49" stroke="' + col + '" stroke-width="2.4" fill="none"/>';
                case 9: return '<circle cx="15" cy="66" r="3.2" fill="' + col + '"/><circle cx="85" cy="66" r="3.2" fill="' + col + '"/>';
                case 10: return '<path d="M38 84 Q50 94 62 84" stroke="' + col + '" stroke-width="1.6" fill="none"/><circle cx="50" cy="92" r="2.6" fill="' + col + '"/>';
                case 11: return '<g fill="#14121a" stroke="' + col + '" stroke-width="2"><rect x="28" y="47" width="19" height="13" rx="5"/><rect x="53" y="47" width="19" height="13" rx="5"/></g><path d="M47 51 H53 M28 51 L18 49 M72 51 L82 49" stroke="' + col + '" stroke-width="2.2"/>';
                case 14: return '<path d="M34 82 Q50 92 66 82 L66 87 Q50 97 34 87Z" fill="' + col + '"/>';
                case 8: var f = ''; [16, 28, 40, 50, 60, 72, 84].forEach(function (x, i) { var y = 18 - Math.sin((x - 16) / 68 * Math.PI) * 12; f += '<circle cx="' + x + '" cy="' + y + '" r="5.2" fill="' + (i % 2 ? '#fbf7f0' : col) + '"/><circle cx="' + x + '" cy="' + y + '" r="1.8" fill="' + g + '"/>'; }); return f;
            }
            return '';
        }).join('');
    }

    function avatarSVG(look, size) {
        var c = colors(look), s = size || 96, h = c.hair, back = '', front = '';
        // قبة مدوّرة أعرض من الرأس، وحافتها التحتية خط الغُرّة المستقيم
        var top = '<path d="M13 34 C13 8 30 3 50 3 C70 3 87 8 87 34 Z" fill="' + h + '"/>';
        var sides = function (len) { return '<rect x="11" y="22" width="13" height="' + (len + 6) + '" rx="6" fill="' + h + '"/><rect x="76" y="22" width="13" height="' + (len + 6) + '" rx="6" fill="' + h + '"/>'; };
        switch (c.style) {
            case 0: case 7: case 8: case 10: front = top + sides(c.style === 7 ? 14 : 26); break;
            case 9: front = '<path d="M13 34 L18 8 L28 20 L36 0 L44 16 L52 -2 L60 16 L68 2 L74 20 L84 8 L87 34Z" fill="' + h + '"/>' + sides(14); break;
            case 11: front = top + '<rect x="6" y="28" width="20" height="6" rx="3" fill="' + h + '"/>' + sides(16); break;
            case 1: back = '<path d="M14 26 Q2 22 4 40 Q6 62 10 74 L15 74 Q11 54 16 34Z" fill="' + h + '"/><path d="M86 26 Q98 22 96 40 Q94 62 90 74 L85 74 Q89 54 84 34Z" fill="' + h + '"/>';
                front = '<path d="M13 40 C13 9 30 3 50 3 C70 3 87 9 87 40 L82 40 L76 34 L69 40 L63 34 L56 40 L50 34 L44 40 L37 34 L31 40 L24 34 L18 40Z" fill="' + h + '"/>' + sides(22) +
                    '<circle cx="14" cy="27" r="5" fill="#f0646a"/><circle cx="86" cy="27" r="5" fill="#f0646a"/>'; break;
            case 2: back = '<rect x="15" y="40" width="70" height="56" rx="4" fill="' + h + '"/>'; front = top + sides(74); break;
            case 3: back = '<circle cx="31" cy="9" r="9" fill="' + h + '"/><circle cx="69" cy="9" r="9" fill="' + h + '"/>'; front = top + sides(26); break;
            case 4: front = '<g fill="' + h + '"><circle cx="22" cy="24" r="11"/><circle cx="36" cy="14" r="12"/><circle cx="50" cy="11" r="12"/><circle cx="64" cy="14" r="12"/><circle cx="78" cy="24" r="11"/><circle cx="16" cy="38" r="8"/><circle cx="84" cy="38" r="8"/></g>'; break;
            case 5: front = top + '<rect x="20" y="32" width="74" height="6" rx="3" fill="' + h + '"/>' + sides(20); break;
            case 6: case 12: back = '<rect x="11" y="16" width="78" height="80" rx="8" fill="#f4f1ea"/>';
                front = '<rect x="13" y="9" width="74" height="24" rx="11" fill="#f4f1ea"/>' + (c.style === 6 ? '<path d="M18 22 H82" stroke="#c4302b" stroke-width="4" stroke-dasharray="4 4"/>' : '') + '<rect x="16" y="10" width="68" height="6" rx="3" fill="#1f1a17"/>' +
                    '<rect x="11" y="24" width="8" height="66" rx="3" fill="#f4f1ea"/><rect x="81" y="24" width="8" height="66" rx="3" fill="#f4f1ea"/>'; break;
        }
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 100 108" width="' + s + '" height="' + s + '" aria-hidden="true">' + back +
            // الرقبة بين الكتوف والرأس، والكتوف نازلة شوي بطولها
            '<rect x="43" y="72" width="14" height="18" rx="4" fill="' + c.skin + '"/><rect x="43" y="80" width="14" height="4" fill="rgba(0,0,0,.08)"/>' +
            '<g transform="translate(0 5)">' + shoulders(c) + '</g>' +
            // الرأس المربع والوجه
            '<ellipse cx="50" cy="48" rx="33" ry="33" fill="' + c.skin + '"/>' +
            '<ellipse cx="38" cy="54" rx="5.6" ry="6.6" fill="#221a26"/><ellipse cx="62" cy="54" rx="5.6" ry="6.6" fill="#221a26"/><circle cx="40.2" cy="51.6" r="1.9" fill="#fff"/><circle cx="64.2" cy="51.6" r="1.9" fill="#fff"/>' +
            '<ellipse cx="26" cy="62" rx="4.6" ry="2.7" fill="#f19a93"/><ellipse cx="74" cy="62" rx="4.6" ry="2.7" fill="#f19a93"/>' +
            '<ellipse cx="50" cy="66" rx="3" ry="1.3" fill="#d8613f"/>' +
            front + accSVG(c) + '</svg>';
    }

    window.MafiaLooks = { SKIN: SKIN, HAIR_STYLES: HAIR_STYLES, HAIR_C: HAIR_C, SHIRT: SHIRT, PANTS: PANTS, OUTFITS: OUTFITS, ACCS: ACCS, GENDER: GENDER, isGirl: isGirl, optsFor: optsFor, fitGender: fitGender, ACC_C: ACC_C, ACC_DEF: ACC_DEF, accList: accList, ROLE: ROLE, randomLook: randomLook, fitOutfit: fitOutfit, fitAcc: fitAcc, colors: colors, avatarSVG: avatarSVG, isHex: isHex, colorOf: colorOf, CUSTOM_KEYS: CUSTOM_KEYS,
        isFull: isFull, isPro: isPro, PRO_OUTFITS: PRO_OUTFITS, ROLE_OUTFIT: ROLE_OUTFIT, roleLook: roleLook, isCapped: isCapped, FULL_TOPS: FULL_TOPS, bottomsFor: bottomsFor, ACC_ANY: ACC_ANY, FACES: FACES, LIP_C: LIP_C, EYE_C: EYE_C, BOTTOMS: BOTTOMS, SHOES: SHOES, SHOE_C: SHOE_C, hasBottom: hasBottom, defaultBottom: defaultBottom, OUTFIT_SETS: OUTFIT_SETS, outfitSets: outfitSets, applyOutfitSet: applyOutfitSet, outfitSetOf: outfitSetOf, DEFAULT_HAIRS: DEFAULT_HAIRS, DEFAULT_OUTFITS: DEFAULT_OUTFITS, DEFAULT_HEAD_ACCS: DEFAULT_HEAD_ACCS, defaultLook: defaultLook };
})();
