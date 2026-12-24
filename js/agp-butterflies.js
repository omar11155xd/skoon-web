/**
 * AGP BUTTERFLIES — فراشات متحركة لبطاقات الإقصاء والفوز وإطارات اللوبي.
 *
 * الشكل من رسمة التصميم نفسه: صورة جناح واحد (assets/butterflies/
 * butterfly-wing-<skin>.webp، التوهج مطبوع فيها) تنعكس للجناح الثاني، وكل
 * جناح يرفرف بدوران ثلاثي الأبعاد حول الجسم (rotateY)، مع انزلاق بين
 * الرفرفات، والرأس دايم باتجاه الطيران.
 *
 * الأداء: كل الحركة CSS keyframes تحرّك transform وopacity بس (كرت الشاشة،
 * بدون جافاسكربت بكل فريم وبدون فلاتر). الـkeyframes تتولد مرة وحدة لكل
 * مسار وتتخزن. «تقليل الحركة» بالجهاز = بدون فراشات.
 *
 * ما يُحمَّل يدوياً: agp-elim-card.js وagp-win-card.js وagp-player-card.js
 * يضيفونه بأنفسهم (loadFx) عشان ما نعدّل صفحات الألعاب.
 *
 * الاستخدام (HTML نصي يندمج داخل البطاقة):
 *   AGP.butterflies.html({ preset: 'elim', skin: 'red-lily', aspect: h / w, totalMs, leaveMs })
 *   AGP.butterflies.html({ preset: 'win',  skin: 'red-lily', aspect: h / w, elapsedMs })
 *   AGP.butterflies.html({ preset: 'frame', skin: 'red-lily', aspect: h / w, cx, id })
 * الطبقة تملأ البطاقة (position:absolute; inset:0) وتكون container للفراشات،
 * فكل المقاسات بـcqw = نسبة من عرض البطاقة.
 */

window.AymanGamesPlatform = window.AymanGamesPlatform || {};

(function (AGP) {
    'use strict';
    if (AGP.butterflies) return;

    var STYLE_ID = 'agp-bf-styles';
    var ASSETS = (function () {
        var s = document.currentScript, src = s && s.src;
        return src ? src.replace(/js\/agp-butterflies\.js(\?.*)?$/, 'assets/butterflies/') : '../../assets/butterflies/';
    }());

    // إطارات اللوبي: أقصى عدد إطارات فيها فراشة بنفس الوقت (الباقي لمعة بس).
    var FRAME_CAP = 6;
    var _frameGranted = {};

    var _made = {};
    var _sheet = null;

    function reducedMotion() {
        try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    }

    function injectBase() {
        if (document.getElementById(STYLE_ID)) return;
        var st = document.createElement('style');
        st.id = STYLE_ID;
        // حجم الفراشة = font-size (عرض الجناح)، وكل شي داخلها بـem.
        st.textContent = [
            // overflow:clip + هامش: الفراشات تطلع شوي برا البطاقة بس ما تكبّر الصفحة (بدون سكرول).
            '.agp-bf-layer{position:absolute;inset:0;pointer-events:none;container-type:inline-size;z-index:6;direction:ltr;overflow:clip;overflow-clip-margin:14cqw;}',
            '.agp-bf{position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity;opacity:0;}',
            // الميلان (منظور من فوق) ثابت وثنائي الأبعاد؛ المنظور الثلاثي داخل تحويل كل جناح.
            '.agp-bf-tilt{position:absolute;left:0;top:0;transform:translateY(-.72em) scaleY(.8);}',
            '.agp-bf-w{position:absolute;top:-.093em;width:1em;height:1.48em;display:block;backface-visibility:visible;',
            'background-size:100% 100%;background-repeat:no-repeat;will-change:transform;}',
            // الجناحين بنفس المكان والمحور (x=0 = الجسم)؛ الأيسر ينقلب بـscaleX(-1) للجهة الثانية.
            '.agp-bf-wl{left:0;transform-origin:0 46.5%;transform:scaleX(-1) perspective(8.4em) rotateY(-16deg);animation:agp-bf-flapL 2s infinite;animation-duration:inherit;animation-delay:inherit;}',
            '.agp-bf-wr{left:0;transform-origin:0 46.5%;transform:perspective(8.4em) rotateY(-16deg);animation:agp-bf-flapR 2s infinite;animation-duration:inherit;animation-delay:inherit;}',
            '.agp-bf-body{position:absolute;left:-.24em;top:-.28em;width:.48em;height:1.92em;overflow:visible;}',
            flapKeyframes('agp-bf-flapR', 'perspective(8.4em) '),
            flapKeyframes('agp-bf-flapL', 'scaleX(-1) perspective(8.4em) '),
            // لمعات (sparkles): نجمة صغيرة بأربع رؤوس + هالة، تلمع لحظة وتختفي —
            // opacity/transform بس، وكل وحدة بوقتها.
            '.agp-spk-layer{position:absolute;inset:0;pointer-events:none;z-index:6;overflow:visible;}',
            '.agp-spk{position:absolute;width:var(--s,3%);aspect-ratio:1;margin:calc(var(--s,3%) / -2) 0 0 calc(var(--s,3%) / -2);opacity:0;will-change:transform,opacity;',
            'animation:agp-spk var(--t,4s) ease-in-out var(--d,0s) infinite;}',
            '.agp-spk::before{content:"";position:absolute;inset:-60%;border-radius:50%;background:radial-gradient(circle,rgba(var(--c,255,235,245),.55) 0%,rgba(var(--c,255,235,245),0) 65%);}',
            '.agp-spk svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;}',
            '@keyframes agp-spk{0%,100%{opacity:0;transform:scale(.25) rotate(0deg)}9%{opacity:var(--o,.8);transform:scale(1) rotate(22deg)}20%{opacity:0;transform:scale(.35) rotate(45deg)}}',
            '@media (prefers-reduced-motion:reduce){.agp-bf-layer,.agp-spk-layer{display:none}}'
        ].join('');
        document.head.appendChild(st);
        _sheet = st;
    }

    // دورة رفرفة: 4 ضربات ثم انزلاق هادي. الزاوية: 16° مفتوح، 78° مرفوع.
    // الجناح الأيسر = نفس الصورة معكوسة (scaleX(-1)) فنفس الدوران يرفعه.
    var FLAP = (function () {
        var k = [], i, base = 0, step = 14.5;
        for (i = 0; i < 4; i++) {
            k.push([base + i * step, 16, 'ease-in']);
            k.push([base + i * step + step * 0.42, 78, 'ease-out']);
        }
        k.push([58, 16, 'ease-in-out'], [70, 32, 'ease-in-out'], [85, 24, 'ease-in-out'], [100, 16, 'ease-in']);
        return k;
    }());
    function flapKeyframes(name, pre) {
        return '@keyframes ' + name + '{' + FLAP.map(function (f) {
            return f[0].toFixed(2) + '%{transform:' + pre + 'rotateY(' + (-f[1]) + 'deg);animation-timing-function:' + f[2] + '}';
        }).join('') + '}';
    }
    function addRule(css) {
        injectBase();
        _sheet.appendChild(document.createTextNode(css));
    }

    function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
    function seg(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
    function rnd(i) { var s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

    /**
     * يولّد keyframes من دالة موضع pos(t) (ثواني ← [x,y] بـcqw) بين t0 وt1،
     * والرأس من اتجاه الحركة. op(t) (اختياري) للشفافية.
     */
    function pathKeyframes(name, pos, t0, t1, op) {
        if (_made[name]) return;
        _made[name] = true;
        var n = Math.max(24, Math.round((t1 - t0) * 14)), out = [], prevA = null, i;
        for (i = 0; i <= n; i++) {
            var t = t0 + (t1 - t0) * i / n, p = pos(t), a = pos(t - 0.1), b = pos(t + 0.1);
            var ang = Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI;
            if (prevA !== null) { while (ang - prevA > 180) ang -= 360; while (ang - prevA < -180) ang += 360; }
            prevA = ang;
            out.push((i / n * 100).toFixed(3) + '%{transform:translate(' + p[0].toFixed(2) + 'cqw,' + p[1].toFixed(2) + 'cqw) rotate(' + ang.toFixed(1) + 'deg)' +
                (op ? ';opacity:' + op(t).toFixed(3) : '') + '}');
        }
        addRule('@keyframes ' + name + '{' + out.join('') + '}');
    }

    var BODY = '<svg class="agp-bf-body" viewBox="-12 -14 24 96" aria-hidden="true">' +
        '<path d="M-1,4 C-6,-6 -9,-10 -11,-13 M1,4 C6,-6 9,-10 11,-13" stroke="#7a1a22" stroke-width="1" fill="none"/>' +
        '<circle cx="-11" cy="-13" r="1.6" fill="#7a1a22"/><circle cx="11" cy="-13" r="1.6" fill="#7a1a22"/>' +
        '<ellipse cx="0" cy="8" rx="3.6" ry="4" fill="#f3e2d8" stroke="#8a2a30" stroke-width=".8"/>' +
        '<ellipse cx="0" cy="24" rx="4.4" ry="11" fill="#f6e8df" stroke="#8a2a30" stroke-width=".8"/>' +
        '<path d="M0,35 C4,40 3.4,62 0,72 C-3.4,62 -4,40 0,35 Z" fill="#f1ddd2" stroke="#8a2a30" stroke-width=".8"/>' +
        '<path d="M-2.6,44 h5.2 M-2.8,51 h5.6 M-2.4,58 h4.8 M-1.8,65 h3.6" stroke="#b56a70" stroke-width=".6"/></svg>';

    function bfHtml(skin, size, anim, flapSec, flapDelay) {
        var wing = 'background-image:url(' + ASSETS + 'butterfly-wing-' + skin + '.webp);';
        return '<div class="agp-bf" style="font-size:' + size.toFixed(2) + 'cqw;animation:' + anim + ';">' +
            '<div class="agp-bf-tilt" style="animation-duration:' + flapSec.toFixed(2) + 's;animation-delay:' + flapDelay.toFixed(2) + 's;">' +
            '<i class="agp-bf-w agp-bf-wl" style="' + wing + '"></i><i class="agp-bf-w agp-bf-wr" style="' + wing + '"></i>' + BODY +
            '</div></div>';
    }

    // ---- بطاقة الإقصاء: تدخل من الجانبين، تحوم حول البطاقة، وتطير لفوق مع نهاية الصوت.
    var ELIM_ANCHORS = [[0.12, 0.06], [0.87, 0.05], [0.03, 0.55], [0.97, 0.5], [0.22, 0.97], [0.78, 0.98], [0.5, 0.03]];
    var ELIM_SIZES = [4.2, 4.6, 3.9, 6.0, 4.3, 6.2, 3.8];
    function elimLayer(o) {
        var asp = o.aspect, T = (o.totalMs || 4300) / 1000, L = (o.leaveMs || 3600) / 1000, items = [];
        ELIM_ANCHORS.forEach(function (an, i) {
            var hx = an[0] * 100, hy = an[1] * asp * 100, left = an[0] < 0.5;
            var sx = left ? -9 : 109, sy = hy + (rnd(i + 3) - 0.5) * 40 * asp;
            var ex = hx + (left ? -1 : 1) * (6 + rnd(i + 11) * 6), ey = -14 * asp - rnd(i + 13) * 6;
            var a1 = 3 + rnd(i + 15) * 2.4, a2 = 1.8 + rnd(i + 16) * 1.6, f1 = 0.16 + rnd(i + 17) * 0.1, f2 = 0.27 + rnd(i + 18) * 0.12, ph = rnd(i + 21) * 6.28;
            var d = 0.04 + rnd(i + 25) * 0.3, ls = L - 0.1 + d * 0.4;
            var pos = function (t) {
                var wx = hx + a1 * Math.sin(t * f1 * 6.283 + ph) + a2 * Math.sin(t * f2 * 6.283 + ph * 1.7);
                var wy = hy + a1 * 0.6 * Math.cos(t * f1 * 8.17 + ph) + a2 * 0.5 * Math.sin(t * f2 * 5.03 + ph);
                var tin = smooth(seg(t, d, d + 1.4)), tout = seg(t, ls, T); tout *= tout;
                var x = sx + (wx - sx) * tin, y = sy + (wy - sy) * tin;
                return [x + (ex - x) * tout, y + (ey - y) * tout];
            };
            var op = function (t) { return smooth(seg(t, d, d + 0.35)) * (1 - smooth(seg(t, T - 0.4, T))); };
            var name = 'agp-bf-e' + i + '-' + Math.round(asp * 1000) + '-' + Math.round(T * 100) + '-' + Math.round(L * 100);
            pathKeyframes(name, pos, 0, T, op);
            items.push(bfHtml(o.skin, ELIM_SIZES[i], name + ' ' + T.toFixed(2) + 's linear 0s 1 both', 1.8 + rnd(i + 23) * 0.5, -rnd(i + 27) * 2));
        });
        return items.join('');
    }

    // ---- بطاقة الفوز: تدخل وتلف حول البطاقة بلا نهاية (حلقة ناعمة).
    var WIN_ORB = [[0.0, 6.6, 1], [2.1, 7.4, -1], [4.2, 6.2, 1], [1.0, 8.6, -1], [3.1, 6.0, 1], [5.2, 8.2, -1]];
    function winLayer(o) {
        var asp = o.aspect, P = 9, items = [], el = Math.max(0, (o.elapsedMs || 0) / 1000);
        WIN_ORB.forEach(function (ob, i) {
            var cx = 50, cy = 42 * asp, rx = 56 + rnd(i + 5) * 6, ry = (40 + rnd(i + 6) * 8) * asp, w = ob[2] * 2 * Math.PI / P;
            var d = 0.3 + i * 0.12, side = Math.cos(ob[0]) > 0 ? 1 : -1, sy = cy + (rnd(i + 9) - 0.5) * 90 * asp;
            var loop = function (t) {
                return [cx + rx * Math.cos(ob[0] + w * t) + 4 * Math.sin(t * 2 * Math.PI / 4.5 + i),
                        cy + ry * Math.sin(ob[0] + w * t) + 3 * Math.cos(t * 2 * Math.PI / 3 + i)];
            };
            var T0 = d + 1.6;
            var intro = function (t) { var p = loop(t), k = smooth(seg(t, d, T0)), s = cx + side * 160; return [s + (p[0] - s) * k, sy + (p[1] - sy) * k]; };
            var base = 'agp-bf-w' + i + '-' + Math.round(asp * 1000);
            pathKeyframes(base + 'i', intro, 0, T0, function (t) { return smooth(seg(t, d, d + 0.4)); });
            pathKeyframes(base + 'l', loop, T0, T0 + P);
            var anim = base + 'i ' + T0.toFixed(2) + 's linear ' + (-el).toFixed(2) + 's 1 both,' +
                base + 'l ' + P + 's linear ' + (T0 - el).toFixed(2) + 's infinite';
            items.push(bfHtml(o.skin, ob[1], anim, 1.8 + rnd(i + 23) * 0.5, -rnd(i + 27) * 2));
        });
        return items.join('');
    }

    // ---- إطار اللوبي: فراشة وحدة تلف حول دائرة الصورة داخل حدود البطاقة.
    function frameLayer(o) {
        var asp = o.aspect, cx = (o.cx || 0.27) * 100, cy = 50 * asp, P = 6;
        var rx = (o.rx || 0.14) * 100, ry = 30 * asp, size = Math.min(6.2, 30 * asp);
        var pos = function (t) {
            var a = 2 * Math.PI * t / P;
            return [cx + rx * Math.cos(a) + 1.4 * Math.sin(3 * a), cy + ry * Math.sin(a) + 1.2 * Math.cos(2 * a)];
        };
        var name = 'agp-bf-f-' + Math.round(asp * 1000) + '-' + Math.round(cx * 10) + '-' + Math.round(rx * 10);
        pathKeyframes(name, pos, 0, P, function () { return 1; });
        var h = 0; String(o.id || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 997; });
        return bfHtml(o.skin, size, name + ' ' + P + 's linear ' + (-(h % 60) / 10).toFixed(1) + 's infinite', 1.7, -(h % 17) / 10);
    }

    var SPARK = '<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0,-10 C.9,-2.2 2.2,-.9 10,0 C2.2,.9 .9,2.2 0,10 C-.9,2.2 -2.2,.9 -10,0 C-2.2,-.9 -.9,-2.2 0,-10Z" fill="#fff"/></svg>';

    AGP.butterflies = {
        /**
         * لمعات خفيفة بنقاط ثابتة: points = [[x%, y%, حجم% من العرض], ...] نسبة من
         * البطاقة. opts.rgb لون الهالة، opts.opacity أقصى لمعان (افتراضي .75).
         * كل لمعة تاخذ وقت ومدة مختلفة (ثابتة لنفس النقاط) فما تلمع كلها مع بعض.
         */
        sparkles: function (points, opts) {
            if (!points || !points.length || reducedMotion()) return '';
            injectBase();
            opts = opts || {};
            var html = points.map(function (p, i) {
                var t = 3.6 + rnd(i + 7) * 2.4, d = -rnd(i + 31) * t;
                return '<i class="agp-spk" style="left:' + p[0] + '%;top:' + p[1] + '%;--s:' + (p[2] || 3) + '%;--t:' + t.toFixed(2) + 's;--d:' + d.toFixed(2) + 's;' +
                    '--o:' + (opts.opacity || 0.75) + ';' + (opts.rgb ? '--c:' + opts.rgb + ';' : '') + '">' + SPARK + '</i>';
            }).join('');
            return '<div class="agp-spk-layer">' + html + '</div>';
        },

        /** HTML طبقة الفراشات، أو '' لو «تقليل الحركة» مفعّل. */
        html: function (o) {
            if (!o || !o.skin || reducedMotion()) return '';
            injectBase();
            var inner = o.preset === 'elim' ? elimLayer(o) : o.preset === 'win' ? winLayer(o) : frameLayer(o);
            return '<div class="agp-bf-layer" data-bf-preset="' + o.preset + '"' + (o.id ? ' data-bf-id="' + String(o.id).replace(/"/g, '') + '"' : '') + '>' + inner + '</div>';
        },

        /**
         * إطارات اللوبي: هل هذا اللاعب ياخذ فراشة؟ أول FRAME_CAP لاعبين فقط،
         * وثابت للاعب نفسه بين الرسمات (ما يتبدل كل ما انرسم اللوبي).
         */
        frameAllowed: function (id) {
            if (!id) return false;
            if (_frameGranted[id]) return true;
            var live = 0;
            Object.keys(_frameGranted).forEach(function (k) {
                var sel = '[data-bf-id="' + String(k).replace(/"/g, '') + '"]';
                if (document.querySelector(sel)) live++; else if (Date.now() - _frameGranted[k] > 3000) delete _frameGranted[k];
            });
            if (live >= FRAME_CAP) return false;
            _frameGranted[id] = Date.now();
            return true;
        }
    };
}(window.AymanGamesPlatform));
