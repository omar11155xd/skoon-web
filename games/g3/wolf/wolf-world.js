/**
 * عالم «أنا الذيب باكلكم»: الغابة بالليل والبيت وحلقة الركض (ext)، وغرفة الأم وأقلام الألوان (int).
 * مجسمات بس، بدون منطق لعب. المشهد والكاميرات بـ wolf-scene.js.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const T = THREE, TAU = Math.PI * 2;

export const R = 11.5;                    // نصف قطر حلقة الركض
export const LAP = TAU * R;
export const COLORS = [
    { k: 'red', n: 'الأحمر', hex: '#e5383b' }, { k: 'blue', n: 'الأزرق', hex: '#2b6be4' }, { k: 'green', n: 'الأخضر', hex: '#2eae55' },
    { k: 'yellow', n: 'الأصفر', hex: '#f9c823' }, { k: 'orange', n: 'البرتقالي', hex: '#f77f2a' }, { k: 'purple', n: 'البنفسجي', hex: '#8a48d8' },
    { k: 'pink', n: 'الوردي', hex: '#f268ab' }, { k: 'sky', n: 'السماوي', hex: '#48c5ef' }, { k: 'brown', n: 'البنّي', hex: '#8f5a33' }, { k: 'white', n: 'الأبيض', hex: '#f4f0e6' },
];

let seed = 5; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b == null ? r * a : a + r * (b - a); };
const std = (color, roughness = .9, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o });
export function tex(w, h, fn, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t;
}
export const glowTex = tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export function glow(color, size, opacity = .8) { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; }
const tint = (g, hex, dark = 0) => { // لون لكل نقطة (مع تغميق لتحت)
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(hex); g.computeBoundingBox(); const { min, max } = g.boundingBox;
    for (let i = 0; i < n; i++) { const u = (g.attributes.position.getY(i) - min.y) / (max.y - min.y || 1), k = 1 - dark * (1 - u); a.set([c.r * k, c.g * k, c.b * k], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
};
const merge = list => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
const planks = (base, line, n) => (g, w, h) => {
    for (let i = 0; i < n; i++) { const x = i * w / n; g.fillStyle = base; g.fillRect(x, 0, w / n + 1, h); g.fillStyle = `rgba(${rnd() > .5 ? '255,220,170' : '0,0,0'},${rnd(.03, .13)})`; g.fillRect(x, 0, w / n, h); for (let j = 0; j < 9; j++) { g.strokeStyle = `rgba(0,0,0,${rnd(.04, .14)})`; g.beginPath(); const u = x + rnd(w / n); g.moveTo(u, 0); g.bezierCurveTo(u + rnd(-7, 7), h * .3, u + rnd(-7, 7), h * .6, u, h); g.stroke(); } g.fillStyle = line; g.fillRect(x - 1.5, 0, 3, h); }
};

/** باب خشب بقوس: المفصلة عند x=0 والباب يمتد لـ +X، ووجهه +Z */
function makeDoor(w = 1.5, h = 2.75) {
    const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h - w / 2); s.absarc(w / 2, h - w / 2, w / 2, 0, Math.PI); s.lineTo(0, 0);
    const g = new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 20 }), map = tex(256, 512, planks('#7a4526', '#351a0d', 5)); map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(1 / w, 1 / h);
    const p = new T.Group(), d = new T.Mesh(g, std('#fff', .85, { map })); d.castShadow = d.receiveShadow = true; p.add(d);
    const iron = std('#26262c', .45, { metalness: .7 });
    for (const y of [.55, 1.75]) { const m = new T.Mesh(new T.BoxGeometry(w * .72, .085, .15), iron); m.position.set(w * .38, y, .05); p.add(m); }
    for (const z of [-.05, .15]) { const k = new T.Mesh(new T.TorusGeometry(.085, .02, 8, 20), std('#d0a24c', .3, { metalness: .8 })); k.position.set(w - .22, 1.22, z); p.add(k); }
    return p;
}
function doorFrame(w = 1.5, h = 2.75) {
    const t = .17, o = new T.Shape(); o.moveTo(-t, 0); o.lineTo(-t, h - w / 2); o.absarc(w / 2, h - w / 2, w / 2 + t, Math.PI, 0, true); o.lineTo(w + t, 0); o.lineTo(w, 0); o.lineTo(w, h - w / 2); o.absarc(w / 2, h - w / 2, w / 2, 0, Math.PI); o.lineTo(0, 0);
    const m = new T.Mesh(new T.ExtrudeGeometry(o, { depth: .42, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 20 }), std('#8d8a86', .95)); m.castShadow = true; return m;
}

// ================================================================ الخارج
export function buildExterior() {
    const G = new T.Group(), A = [], add = (geo, mat, x = 0, y = 0, z = 0, sh = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; G.add(m); return m; };
    // السماء: تدرّج ونجوم وقمر
    const sky = new T.Mesh(new T.SphereGeometry(150, 32, 20), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 v; float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
            void main(){ float y=clamp(v.y,0.,1.); vec3 c=mix(vec3(.13,.17,.36),vec3(.022,.035,.12),pow(y,.55)); c+=vec3(.32,.17,.24)*exp(-y*11.)*.55;
            float m=max(0.,dot(v,normalize(vec3(-.42,.36,-.83)))); c+=vec3(.42,.5,.75)*pow(m,28.)*.55;
            vec3 q=v*95.; float s=h(floor(q)); if(s>.988&&y>.04) c+=vec3(1.)*smoothstep(.42,.0,length(fract(q)-.5))*(s-.988)*80.; gl_FragColor=vec4(c,1.); }`,
    })); G.add(sky);
    const moonT = tex(256, 256, g => { const r = g.createRadialGradient(108, 100, 20, 128, 128, 124); r.addColorStop(0, '#fffbe9'); r.addColorStop(.8, '#f3e4b8'); r.addColorStop(1, '#dcc78f'); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 122, 0, TAU); g.fill(); for (const [x, y, a] of [[90, 88, 20], [160, 72, 13], [150, 150, 28], [84, 164, 15], [186, 122, 11], [120, 205, 12]]) { g.fillStyle = 'rgba(178,156,104,.32)'; g.beginPath(); g.arc(x, y, a, 0, TAU); g.fill(); } });
    const moon = new T.Sprite(new T.SpriteMaterial({ map: moonT, fog: false, toneMapped: false })); moon.scale.setScalar(19); moon.position.set(-52, 44, -103); G.add(moon);
    const halo = glow('#a9bcf5', 74, .5); halo.position.copy(moon.position).multiplyScalar(1.02); G.add(halo);

    // الأرض
    const ground = tex(1024, 1024, (g, w) => {
        g.fillStyle = '#3d6b45'; g.fillRect(0, 0, w, w);
        for (let i = 0; i < 9000; i++) { g.fillStyle = ['rgba(120,176,96,.16)', 'rgba(20,48,34,.18)', 'rgba(196,205,110,.09)'][i % 3]; const s = rnd(2, 11); g.fillRect(rnd(w), rnd(w), s * .5, s); }
    }, [16, 16]);
    add(new T.CircleGeometry(75, 64).rotateX(-Math.PI / 2), std('#ffffff', 1, { map: ground }), 0, 0, 0, false);
    const dirt = tex(512, 256, (g, w, h) => {
        g.fillStyle = '#b58a5c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { g.fillStyle = ['rgba(84,52,28,.2)', 'rgba(236,205,152,.2)'][i % 2]; g.beginPath(); g.ellipse(rnd(w), rnd(h), rnd(2, 9), rnd(1, 4), 0, 0, TAU); g.fill(); }
        g.strokeStyle = 'rgba(255,246,220,.5)'; g.lineWidth = 5; g.setLineDash([42, 30]); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    }, [12, 1]);
    const ringG = new T.RingGeometry(R - 1.75, R + 1.75, 128, 1), uv = ringG.attributes.uv, rp = ringG.attributes.position;
    for (let i = 0; i < uv.count; i++) { const k = i % 129; uv.setXY(i, k / 128, i < 129 ? 0 : 1); } rp.needsUpdate = true;
    add(ringG.rotateX(-Math.PI / 2), std('#ffffff', 1, { map: dirt }), 0, .015, 0, false);
    add(new T.PlaneGeometry(1.9, R - 4.6).rotateX(-Math.PI / 2), std('#a57c50', 1), 0, .012, 3.4 + (R - 4.6) / 2, false);
    // خط البداية والنهاية وبوابته
    const chk = tex(256, 32, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#15151c' : '#fbf6e8'; g.fillRect(i * 16, j * 16, 16, 16); } });
    const line = add(new T.PlaneGeometry(3.5, .5).rotateX(-Math.PI / 2), std('#fff', .9, { map: chk }), 0, .03, R, false); line.rotation.y = Math.PI / 2;
    const g0 = G.children.length, wood = std('#6b4024', .95), post = new T.CylinderGeometry(.11, .15, 3.7, 9);
    for (const s of [-1, 1]) { add(post, wood, 0, 1.85, R + s * 2.05); const l = glow('#ffbf66', 1.5, .8); l.position.set(0, 3.8, R + s * 2.05); G.add(l); add(new T.SphereGeometry(.17, 14, 10), new T.MeshBasicMaterial({ color: '#ffe2a6' }), 0, 3.8, R + s * 2.05, false); }
    const sign = tex(1024, 200, (g, w, h) => { planks('#94592f', '#4b2814', 7)(g, w, h); g.fillStyle = '#fff3d6'; g.strokeStyle = '#3a1c0c'; g.lineWidth = 16; g.font = '118px Lalezar, "IBM Plex Sans Arabic"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.strokeText('الأمان هنا', w / 2, h / 2 + 4); g.fillText('الأمان هنا', w / 2, h / 2 + 4); });
    for (const s of [1, -1]) { const m = add(new T.PlaneGeometry(4, .78), std('#fff', .9, { map: sign }), s * .09, 3.15, R); m.rotation.y = s * Math.PI / 2; }
    add(new T.BoxGeometry(.16, .84, 4.05), wood, 0, 3.15, R); const gate = new T.Group(); gate.add(...G.children.slice(g0)); G.add(gate); // تختفي بلقطات الناجين والفايز عشان ما تغطيهم

    // البيت: كوخ دائري بسقف قش ملفوف
    const plaster = tex(1024, 256, (g, w, h) => { g.fillStyle = '#ecd9b4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = ['rgba(150,110,60,.09)', 'rgba(255,250,230,.14)'][i % 2]; g.beginPath(); g.arc(rnd(w), rnd(h), rnd(3, 20), 0, TAU); g.fill(); } g.fillStyle = '#5b3520'; for (let i = 0; i < 12; i++) g.fillRect(i * w / 12 - 9, 0, 18, h); g.fillRect(0, 0, w, 20); g.fillRect(0, h * .55, w, 13); for (let i = 0; i < 1024; i += 34) { g.fillStyle = ['#8d8a86', '#77747a', '#9c9890'][(i / 34) % 3 | 0]; g.beginPath(); g.ellipse(i + 17, h - 14, 19, 18, 0, 0, TAU); g.fill(); } });
    add(new T.CylinderGeometry(3.3, 3.45, 2.9, 48, 1, true), std('#fff', .95, { map: plaster }), 0, 1.45, 0);
    const straw = tex(1024, 512, (g, w, h) => { g.fillStyle = '#a8753a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 15000; i++) { g.strokeStyle = ['rgba(236,186,98,.4)', 'rgba(84,48,20,.38)', 'rgba(204,146,70,.4)'][i % 3]; const x = rnd(w), y = rnd(h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-4, 4), y + rnd(12, 40)); g.stroke(); } for (let i = 1; i < 6; i++) { g.fillStyle = 'rgba(50,26,10,.4)'; g.fillRect(0, i * h / 6, w, 7); } });
    const prof = [[4.55, 2.35], [4.62, 2.52], [4.35, 2.85], [3.5, 3.5], [2.5, 4.35], [1.55, 5.3], [.85, 6.2], [.4, 6.95], [.12, 7.5], [0, 7.62]].map(([x, y]) => new T.Vector2(x, y));
    const roofG = new T.LatheGeometry(new T.SplineCurve(prof).getPoints(34), 56), rv = roofG.attributes.position;
    for (let i = 0; i < rv.count; i++) { const y = rv.getY(i), k = Math.max(0, (y - 4.6) / 3); rv.setX(i, rv.getX(i) + Math.sin(k * 1.7) * k * .75); const a = Math.atan2(rv.getZ(i), rv.getX(i)); if (y < 3) rv.setY(i, y + Math.sin(a * 9) * .05 + Math.sin(a * 23) * .025); } roofG.computeVertexNormals();
    add(roofG, std('#fff', 1, { map: straw, side: T.DoubleSide }));
    const ch = add(new T.CylinderGeometry(.32, .4, 1.9, 8), std('#83797a', 1, { flatShading: true }), -1.75, 5.1, -.6); ch.rotation.z = .07;
    const door = new T.Group(), leaf = makeDoor(); door.position.set(-.75, 0, 3.3); door.add(doorFrame(), leaf); leaf.position.z = .12; G.add(door);
    const inside = new T.Mesh(new T.PlaneGeometry(1.46, 2.6), new T.MeshBasicMaterial({ color: '#ffb860' })); inside.position.set(0, 1.3, 3.36); G.add(inside);
    add(new T.CylinderGeometry(1.25, 1.4, .13, 24, 1, false, -Math.PI / 2, Math.PI), std('#98938d', .95), 0, .06, 3.45);
    for (const a of [-.95, .95, 2.1, -2.1, Math.PI]) { // شبابيك مضيئة
        const w = new T.Group(); w.position.set(Math.sin(a) * 3.36, 1.72, Math.cos(a) * 3.36); w.rotation.y = a; G.add(w);
        w.add(new T.Mesh(new T.CircleGeometry(.5, 28), new T.MeshBasicMaterial({ color: '#ffc26b' }))); const f = new T.Mesh(new T.TorusGeometry(.52, .085, 10, 32), wood); f.castShadow = true; w.add(f);
        for (const r of [0, Math.PI / 2]) { const b = new T.Mesh(new T.BoxGeometry(1, .055, .05), wood); b.rotation.z = r; w.add(b); } const s = glow('#ffad4d', 2.6, .42); s.position.z = .3; w.add(s);
        const box = new T.Mesh(new T.BoxGeometry(1.1, .2, .26), wood); box.position.set(0, -.68, .14); w.add(box); for (let i = 0; i < 6; i++) { const fl = new T.Mesh(new T.IcosahedronGeometry(.085, 0), std(['#f45b69', '#ffd166', '#f7f1e3'][i % 3], .8, { flatShading: true })); fl.position.set(-.44 + i * .176, -.52 + (i % 2) * .05, .18); w.add(fl); }
    }
    const lamp = new T.Group(); lamp.position.set(1.32, 2.42, 3.75); lamp.add(new T.Mesh(new T.CylinderGeometry(.1, .13, .27, 8), new T.MeshBasicMaterial({ color: '#ffdf9c' })), glow('#ffb24a', 2.2, .75)); const cap = new T.Mesh(new T.ConeGeometry(.2, .16, 8), std('#26262c', .5)); cap.position.y = .21; lamp.add(cap); G.add(lamp);

    // أشجار وعشب وسور (نسخ مكررة = أمر رسم لكل نوع)
    const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), vc = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const inst = (geo, list, mat = vc, sh = true) => { const m = new T.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, ry, s, sy], i) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(s, sy || s, s)))); m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; G.add(m); return m; };
    const cone = (r, h, y, c) => tint(new T.ConeGeometry(r, h, 9, 1).translate(0, y, 0), c, .45), trunk = (r0, r1, h, c) => tint(new T.CylinderGeometry(r0, r1, h, 7).translate(0, h / 2, 0), c, .3);
    const pine = merge([trunk(.16, .24, 1.2, '#4d3323'), cone(1.55, 2.1, 1.95, '#1f5247'), cone(1.22, 1.9, 3.1, '#286652'), cone(.85, 1.6, 4.2, '#327a5c'), cone(.45, 1.1, 5.15, '#409066')]);
    const puff = merge([trunk(.2, .34, 2.1, '#553a28'), ...[[0, 2.9, 0, 1.25], [.85, 2.5, .2, .85], [-.8, 2.6, -.2, .9], [.1, 3.7, -.1, .85], [-.2, 2.5, .8, .7]].map(([x, y, z, r]) => tint(new T.IcosahedronGeometry(r, 1).translate(x, y, z), '#2f7a4c', .4))]);
    const ring = (n, r0, r1, s0, s1) => Array.from({ length: n }, () => { const a = rnd(TAU), r = Math.sqrt(rnd(r0 * r0, r1 * r1)), s = rnd(s0, s1); return [Math.sin(a) * r, 0, Math.cos(a) * r, rnd(TAU), s, s * rnd(.9, 1.35)]; });
    const clear = l => l.filter(([x, , z]) => !(z > 8 && x > -11 && x < 8 && z < 33)); // ممر وصول الذيب
    const dense = [[inst(pine, clear(ring(135, 19.5, 47, .8, 1.7)), vc, false), .55], [inst(puff, clear(ring(40, 19.5, 35, .75, 1.3)), vc, false), .6]]; // [نسخ، نسبتها بالجودة الضعيفة]
    const blade = merge([0, 1, 2, 3].map(i => tint(new T.ConeGeometry(.035, .34, 3).rotateX(.35).rotateY(i * 1.7).translate(Math.cos(i * 1.7) * .06, .15, Math.sin(i * 1.7) * .06), ['#58935a', '#6fae62', '#4a8252', '#86bd6a'][i], .55)));
    dense.push([inst(blade, [...ring(1000, R + 1.9, 26, .7, 1.7), ...ring(420, 4.4, R - 1.9, .6, 1.2)].filter(([x, , z]) => !(Math.abs(x) < 1.2 && z > 0 && z < R)).sort(() => rnd(1) - .5), vc, false), .35]);
    const shroom = merge([trunk(.05, .07, .2, '#f3e9d2'), tint(new T.SphereGeometry(.15, 10, 6, 0, TAU, 0, Math.PI / 2).translate(0, .17, 0), '#d6413b')]); inst(shroom, clear(ring(60, R + 2.2, 24, .7, 1.8)));
    inst(tint(new T.DodecahedronGeometry(.4, 0), '#7f8593', .4), clear(ring(46, R + 2.5, 30, .5, 1.9)));
    const pump = merge([...Array.from({ length: 7 }, (_, i) => tint(new T.SphereGeometry(.2, 8, 7).scale(.75, .95, 1).translate(0, .2, .13).rotateY(i / 7 * TAU), '#ee7a22', .35)), tint(new T.CylinderGeometry(.03, .045, .16, 5).translate(0, .44, 0), '#5c7a35')]);
    inst(pump, [[2.1, 0, 4.2, 0, 1.2], [2.6, 0, 3.7, 1, .85], [-2, 0, 4.3, 2, 1], [-4.5, 0, 6, 0, 1.1], [5.2, 0, 5.5, .4, .9], [-5.6, 0, -3.8, 1, 1.2], [5.3, 0, -4, 2, 1]]);
    const N = 58, fp = []; for (let i = 0; i < N; i++) { const a = i / N * TAU; if (Math.abs(Math.sin(a)) * (R + 2.4) < 1.9 && Math.cos(a) > 0) continue; fp.push([Math.sin(a) * (R + 2.4), 0, Math.cos(a) * (R + 2.4), a, 1]); }
    const rail = TAU * (R + 2.4) / N; inst(merge([trunk(.07, .085, .95, '#93653c'), ...[.38, .7].map(y => tint(new T.BoxGeometry(rail, .085, .05).translate(rail / 2, y, 0), '#a87546'))]), fp);
    // فوانيس على الحلقة
    const lp = []; for (let i = 1; i < 12; i++) { const a = i / 12 * TAU, x = Math.sin(a) * (R - 2.2), z = Math.cos(a) * (R - 2.2); lp.push([x, 0, z, a, 1]); const s = glow('#ffb757', 1.7, .7); s.position.set(x, 1.72, z); G.add(s); }
    inst(merge([trunk(.045, .06, 1.6, '#3c2a1e'), tint(new T.SphereGeometry(.03, 6, 5).translate(0, 1.6, 0), '#3c2a1e')]), lp); inst(new T.OctahedronGeometry(.15, 1).translate(0, 1.72, 0), lp, new T.MeshBasicMaterial({ color: '#ffe0a0' }), false);
    // تلال بعيدة
    for (let j = 0; j < 3; j++) { const pts = []; const n = 120; for (let i = 0; i <= n; i++) { const a = i / n * TAU; pts.push(4 + j * 3.4 + Math.sin(a * 5 + j) * 2 + Math.sin(a * 11 + j * 2) * 1.2); } const g = new T.CylinderGeometry(60 + j * 16, 60 + j * 16, 1, n, 1, true), q = g.attributes.position; for (let i = 0; i <= n; i++) { q.setY(i, pts[i % n]); q.setY(i + n + 1, -1); } const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: ['#16294a', '#1b3059', '#243b6b'][j], side: T.BackSide, fog: false })); G.add(m); }

    // دخان المدخنة، ويراعات، وضباب أرضي
    const smoke = Array.from({ length: 9 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#aebbe0', transparent: true, opacity: 0, depthWrite: false })); s.userData.t = i / 9; G.add(s); return s; });
    A.push((t, dt) => smoke.forEach(s => { const u = (s.userData.t += dt * .13) % 1; s.position.set(-1.85 + u * 1.9 + Math.sin(u * 6 + s.id) * .2, 6.1 + u * 4, -.6); s.scale.setScalar(.7 + u * 2.6); s.material.opacity = Math.sin(u * Math.PI) * .26; }));
    const fn = 90, fo = Array.from({ length: fn }, () => [rnd(TAU), rnd(5, 21), rnd(.4, 2.6), rnd(TAU)]), fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(new Float32Array(fn * 3), 3));
    const flies = new T.Points(fg, new T.PointsMaterial({ map: glowTex, color: '#e9ff8a', size: .24, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); flies.frustumCulled = false; G.add(flies);
    A.push(t => { const p = fg.attributes.position; fo.forEach(([a, r, y, h], i) => p.setXYZ(i, Math.sin(a + Math.sin(t * .2 + h) * .15) * r, y + Math.sin(t * .9 + h) * .35, Math.cos(a + Math.sin(t * .17 + h) * .15) * r)); p.needsUpdate = true; flies.material.opacity = .65 + .3 * Math.sin(t * 2); });
    const mist = Array.from({ length: 22 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#93a9dd', transparent: true, opacity: .085, depthWrite: false })); const a = rnd(TAU), r = rnd(13.5, 27); s.position.set(Math.sin(a) * r, .7, Math.cos(a) * r); s.scale.set(rnd(9, 15), rnd(2, 3.4), 1); s.userData.x = s.position.x; G.add(s); return s; });
    A.push(t => mist.forEach((s, i) => { s.position.x = s.userData.x + Math.sin(t * .12 + i) * 2.2; }));
    A.push(t => { lamp.rotation.z = Math.sin(t * 1.4) * .06; });
    // جودة الرسومات: الضعيفة تخفف الشجر والعشب والضباب (النسخ عشوائية التوزيع، فأولها يغطي نفس المساحة)
    const full = dense.map(([m]) => m.count), detail = lo => { dense.forEach(([m, k], i) => { m.count = lo ? Math.round(full[i] * k * (lo > 1 ? .4 : 1)) : full[i]; }); mist.forEach((s, i) => { s.visible = !lo || (lo === 1 && i % 2 === 0); }); flies.visible = !lo; }; // lo: 0 عادي، 1 أقل، 2 أقل بكثير
    return { group: G, door: leaf, inside, gate, detail, update: (t, dt) => A.forEach(f => f(t, dt)) };
}

// ================================================================ الداخل
export const crayonX = i => -1.35 + i * .74, crayonZ = i => -1.35 - Math.sin(i / 9 * Math.PI) * .55;
export function buildInterior() {
    const G = new T.Group(), A = [], add = (geo, mat, x = 0, y = 0, z = 0, par = G) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
    const floor = tex(1024, 1024, planks('#94603a', '#4a2a16', 10), [1.5, 1]);
    add(new T.PlaneGeometry(13, 10).rotateX(-Math.PI / 2), std('#fff', .75, { map: floor }), 1, 0, .8);
    const wallT = tex(1024, 512, (g, w, h) => { g.fillStyle = '#c4604a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 22; i++) { g.fillStyle = i % 2 ? 'rgba(255,214,160,.16)' : 'rgba(90,20,24,.1)'; g.fillRect(i * w / 22, 0, w / 22, h); } for (let i = 0; i < 22; i += 2) for (let j = 0; j < 9; j++) { g.fillStyle = 'rgba(255,226,170,.5)'; g.beginPath(); const x = (i + .5) * w / 22, y = 22 + j * 40; for (let k = 0; k < 4; k++) { g.ellipse(x + Math.cos(k * TAU / 4) * 5, y + Math.sin(k * TAU / 4) * 5, 4, 4, 0, 0, TAU); } g.fill(); } g.fillStyle = '#6b3d22'; g.fillRect(0, h * .72, w, h * .28); g.fillStyle = '#84502e'; for (let i = 0; i < 16; i++) g.fillRect(i * w / 16 + 5, h * .75, w / 16 - 10, h * .22); g.fillStyle = '#a56a3e'; g.fillRect(0, h * .71, w, 9); });
    const back = add(new T.PlaneGeometry(13, 4.6), std('#fff', .95, { map: wallT }), 1, 2.3, -3.3); back.castShadow = false;
    const left = new T.Group(); left.position.set(-5, 0, 0); left.rotation.y = Math.PI / 2; G.add(left); // الجدار اللي فيه الباب
    add(new T.PlaneGeometry(9, 4.6), std('#fff', .95, { map: wallT }), 0, 2.3, 0, left);
    const door = makeDoor(1.6, 2.95), fr = doorFrame(1.6, 2.95); fr.position.set(-.8, 0, -.2); door.position.set(-.8, 0, .03); left.add(fr, door);
    const right = add(new T.PlaneGeometry(9, 4.6), std('#fff', .95, { map: wallT }), 7.3, 2.3, 0); right.rotation.y = -Math.PI / 2;
    const beam = std('#54301b', .95); for (let i = 0; i < 5; i++) add(new T.BoxGeometry(.24, .28, 9), beam, -4.2 + i * 2.7, 4.35, 0);
    add(new T.PlaneGeometry(13, 9).rotateX(Math.PI / 2), std('#3f2415', 1), 1, 4.55, 0);
    // الدريشة: شباك بستارة يطلع منه القمر
    const win = new T.Group(); win.position.set(-2.95, 2.25, -3.27); G.add(win);
    const night = tex(256, 256, g => { const r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, '#0f1b45'); r.addColorStop(1, '#3a4d8a'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect(rnd(256), rnd(170), 2, 2); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(180, 74, 32, 0, TAU); g.fill(); g.fillStyle = '#122a2c'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 34 - 22, 256); g.lineTo(i * 34 + 4, 150 + (i % 3) * 22); g.lineTo(i * 34 + 30, 256); g.fill(); } });
    win.add(new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: night })));
    const fw = std('#6b3d22', .9); for (const [w, h, x, y] of [[1.75, .13, 0, .8], [1.75, .13, 0, -.8], [.13, 1.7, .8, 0], [.13, 1.7, -.8, 0]]) add(new T.BoxGeometry(w, h, .16), fw, x, y, .03, win); add(new T.BoxGeometry(1.95, .09, .42), fw, 0, -.88, .18, win);
    const sash = [-1, 1].map(s => { const p = new T.Group(); p.position.set(s * .74, 0, .06); for (const [w, h, x, y] of [[.74, .07, -s * .37, .71], [.74, .07, -s * .37, -.71], [.07, 1.46, -s * .04, 0], [.07, 1.46, -s * .7, 0], [.7, .045, -s * .37, 0]]) add(new T.BoxGeometry(w, h, .05), fw, x, y, 0, p); win.add(p); return p; });
    const cur = [-1, 1].map(s => { const g = new T.PlaneGeometry(.85, 1.95, 12, 14), m = new T.Mesh(g, std('#f3e3b8', .95, { side: T.DoubleSide })); m.position.set(s * .82, -.02, .26); m.userData.base = g.attributes.position.array.slice(); win.add(m); return m; });
    add(new T.CylinderGeometry(.03, .03, 2.7, 8).rotateZ(Math.PI / 2), std('#d0a24c', .4, { metalness: .6 }), 0, .98, .26, win);
    const winS = { open: 0, wind: 0 };
    A.push(t => { sash.forEach((p, i) => { p.rotation.y = (i ? 1 : -1) * winS.open * 1.9; }); cur.forEach((m, i) => { const p = m.geometry.attributes.position, b = m.userData.base; for (let k = 0; k < p.count; k++) { const x = b[k * 3], y = b[k * 3 + 1], u = (.975 - y) / 1.95; p.setXYZ(k, x * (1 - .25 * Math.sin(u * 3)) + (i ? 1 : -1) * winS.wind * u * .25, y, Math.sin(x * 24) * .045 + u * u * winS.wind * (.75 + .3 * Math.sin(t * 7 + x * 4 + i))); } p.needsUpdate = true; m.geometry.computeVertexNormals(); }); });
    // أثاث
    add(new T.CircleGeometry(2.5, 48).rotateX(-Math.PI / 2), std('#fff', 1, { map: tex(512, 512, g => { ['#7b2d3b', '#e9c46a', '#2a6f6b', '#f1e3c2', '#c4513d', '#e9c46a', '#7b2d3b'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(256, 256, 256 - i * 36, 0, TAU); g.fill(); }); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.fillStyle = '#f1e3c2'; g.beginPath(); g.arc(256 + Math.cos(a) * 202, 256 + Math.sin(a) * 202, 9, 0, TAU); g.fill(); } }) }), 1.6, .012, 1.4);
    const shelf = (x, y, w) => { add(new T.BoxGeometry(w, .08, .36), fw, x, y, -3.1); let u = x - w / 2 + .14; while (u < x + w / 2 - .12) { const k = rnd(); if (k < .6) { const h = rnd(.24, .4); add(new T.BoxGeometry(.075, h, .24), std(['#2a6f6b', '#e9c46a', '#7b2d3b', '#3d5a98', '#efe2c4'][rnd(5) | 0], .85), u, y + .04 + h / 2, -3.12); u += .09; } else { add(new T.SphereGeometry(.11, 12, 9), std(['#d98c5f', '#7fb0a4'][rnd(2) | 0], .4), u + .08, y + .14, -3.1); u += .27; } } };
    shelf(1.7, 3.05, 2.5); shelf(4.9, 3.05, 2.1);
    const pend = new T.Group(); pend.position.set(1.2, 4.4, .4); G.add(pend); add(new T.CylinderGeometry(.013, .013, 1, 5), beam, 0, -.5, 0, pend); add(new T.ConeGeometry(.45, .32, 24, 1, true), std('#e9b44c', .6, { side: T.DoubleSide, emissive: '#7a4a10', emissiveIntensity: .6 }), 0, -1.05, 0, pend); add(new T.SphereGeometry(.12, 14, 10), new T.MeshBasicMaterial({ color: '#fff0c2' }), 0, -1.17, 0, pend); const pg = glow('#ffbf66', 1.9, .5); pg.position.y = -1.17; pend.add(pg); A.push(t => { pend.rotation.z = Math.sin(t * .9) * .035; });

    // علبة الألوان: أقلام كبيرة يتخبّون وراها
    const crayons = COLORS.map((c, i) => {
        const g = new T.Group(), body = std(c.hex, .5), dark = new T.Color(c.hex).multiplyScalar(.5); g.position.set(crayonX(i), 0, crayonZ(i)); g.rotation.y = -(i - 4.5) * .035; G.add(g);
        const label = tex(512, 256, (x, w, h) => { x.fillStyle = c.hex; x.fillRect(0, 0, w, h); x.fillStyle = '#' + dark.getHexString(); x.fillRect(0, 0, w, 20); x.fillRect(0, h - 20, w, 20); x.lineWidth = 7; x.strokeStyle = '#' + dark.getHexString(); x.beginPath(); for (let k = 0; k <= 64; k++) x.lineTo(k * 8, 42 + Math.sin(k * .8) * 7); x.stroke(); x.beginPath(); for (let k = 0; k <= 64; k++) x.lineTo(k * 8, h - 42 + Math.sin(k * .8) * 7); x.stroke(); x.fillStyle = '#fffaf0'; x.beginPath(); x.ellipse(w / 2, h / 2, 74, 70, 0, 0, TAU); x.fill(); x.fillStyle = '#1b1622'; x.font = '700 104px "IBM Plex Sans Arabic"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), w / 2, h / 2 + 8); });
        add(new T.CylinderGeometry(.29, .29, 1.05, 32, 1, true, Math.PI), std('#fff', .55, { map: label }), 0, .62, 0, g); add(new T.CylinderGeometry(.27, .27, .1, 32), body, 0, .05, 0, g); add(new T.CylinderGeometry(.27, .27, .14, 32), body, 0, 1.21, 0, g); add(new T.CylinderGeometry(.075, .215, .34, 32), body, 0, 1.45, 0, g); add(new T.SphereGeometry(.075, 16, 8, 0, TAU, 0, Math.PI / 2), body, 0, 1.62, 0, g);
        const gl = glow(c.hex, 3, 0); gl.position.set(0, .9, .1); g.add(gl);
        return { g, gl, body, drop: 0, dropTo: 0, lit: 0, litTo: 0 };
    });
    A.push((t, dt) => crayons.forEach((c, i) => { c.drop += (c.dropTo - c.drop) * (1 - Math.exp(-dt * 6)); c.lit += (c.litTo - c.lit) * (1 - Math.exp(-dt * 14)); c.g.position.y = -c.drop * 1.85 + c.lit * .12 + Math.sin(t * 2 + i) * .006; c.gl.material.opacity = c.lit * .8 * (1 - c.drop); c.body.emissive.set(COLORS[i].hex); c.body.emissiveIntensity = c.lit * .5; }));
    return { group: G, door, win: winS, crayons, update: (t, dt) => A.forEach(f => f(t, dt)) };
}
