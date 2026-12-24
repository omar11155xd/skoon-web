/**
 * الذيب — شخصية «أنا الذيب باكلكم». منحوت بالكود: معادلات حجم (SDF) ← مجسم أملس ← هيكل عظمي ← فرو بطبقات.
 * الهيكل بنفس أسماء rig3d.js فأدوات POSE_KIT تشتغل عليه. الوجه +Z، اليسار +X، والوحدات بالمتر.
 * makeWolf() ← { root, bones, st, play(pose, rate), update(dt), snap() } والوضعيات بـ wolf-poses.js
 */
import * as THREE from 'three';
import { POSES, RUN, newPose, HIPS_Y, clamp, smooth } from './wolf-poses.js';
const T = THREE, V3 = T.Vector3, { abs, min, max, sin, cos, sqrt, PI } = Math, TAU = PI * 2;

// ================================================================ النحت
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const ell = (x, y, z, cx, cy, cz, a, b, c) => {
    x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c;
    const k0 = sqrt(x * x + y * y + z * z), k1 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2);
    return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1;
};
const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => {
    const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
    return sqrt((px - dx * h) ** 2 + (py - dy * h) ** 2 + (pz - dz * h) ** 2) - (r1 + (r2 - r1) * h);
};
function torso(X, y, z) {
    let d = ell(X, y, z, 0, 1.43, -.01, .215, .2, .165);
    d = smin(d, ell(X, y, z, 0, 1.2, .025, .175, .2, .155), .1);
    return smin(d, ell(X, y, z, 0, 1.01, 0, .165, .13, .14), .08);
}
const legs = (X, y, z) => smin(cap(X, y, z, .1, .97, 0, .125, .54, .015, .115, .07), cap(X, y, z, .125, .54, .015, .125, .12, -.01, .07, .045), .05);
function head(X, y, z) {
    let d = ell(X, y, z, 0, 1.85, .03, .155, .145, .16);
    d = smin(d, ell(X, y, z, .1, 1.79, .03, .085, .08, .09), .06);               // خدود
    d = smin(d, cap(X, y, z, 0, 1.815, .13, 0, 1.79, .42, .09, .052), .06);      // الخطم
    d = smin(d, ell(X, y, z, .045, 1.775, .37, .036, .034, .05), .03);           // الشفة
    d = smin(d, ell(X, y, z, .065, 1.915, .14, .06, .028, .045), .035);          // الحاجب
    let e = cap(X, y, z * 1.7, .1, 1.95, 0, .15, 2.13, -.03, .07, .014);       // الأذن
    e = max(e, -cap(X, y, z, .108, 1.97, .062, .15, 2.09, .03, .038, .008));
    return smin(d, e, .035);
}
function body(x, y, z) {
    const X = abs(x);
    let d = smin(torso(X, y, z), cap(X, y, z, 0, 1.52, -.01, 0, 1.75, .02, .14, .115), .1);
    d = smin(d, ell(X, y, z, 0, 1.6, 0, .19, .12, .165), .06);                   // لبدة الرقبة
    d = smin(d, head(X, y, z), .06);
    let a = smin(cap(X, y, z, .16, 1.5, 0, .52, 1.5, 0, .088, .056), cap(X, y, z, .52, 1.5, 0, .84, 1.5, 0, .058, .046), .04);
    a = smin(a, ell(X, y, z, .7, 1.495, 0, .13, .068, .064), .04);
    a = smin(a, ell(X, y, z, .91, 1.5, 0, .078, .034, .066), .035);              // الكف والأصابع
    for (const s of [-.048, 0, .048]) a = smin(a, cap(X, y, z, .96, 1.5, s, 1.08, 1.485, s * 1.35, .023, .017), .012);
    a = smin(a, cap(X, y, z, .88, 1.495, .05, .97, 1.48, .125, .024, .017), .018);
    d = smin(d, a, .06);
    let l = smin(legs(X, y, z), ell(X, y, z, .125, .055, .06, .07, .052, .14), .05);
    for (const s of [-.04, 0, .04]) l = smin(l, ell(X, y, z, .125 + s, .04, .19, .025, .035, .04), .015);
    d = smin(d, l, .05);
    let t = smin(cap(x, y, z, 0, 1, -.1, 0, .95, -.32, .05, .07), cap(x, y, z, 0, .95, -.32, 0, .86, -.58, .075, .1), .05);
    return smin(d, smin(t, cap(x, y, z, 0, .86, -.58, 0, .8, -.85, .1, .015), .05), .04);
}
const jaw = (x, y, z) => {
    const X = abs(x), d = smin(cap(X, y, z, 0, 1.735, .11, 0, 1.722, .345, .058, .036), ell(X, y, z, 0, 1.73, .06, .075, .04, .06), .03);
    return max(d, -cap(X, y, z, 0, 1.775, .1, 0, 1.765, .35, .042, .03));
};
const wob = (x, z) => { const a = Math.atan2(z, abs(x) - .12); return .025 * sin(a * 5) + .018 * sin(a * 9 + 1); }; // طرف البنطلون الممزق
const pants = (x, y, z) => { const X = abs(x); return max(smin(torso(X, y, z), legs(X, y, z), .07) - .02, y - 1.12, .33 + wob(x, z) - y); };
const straps = (x, y, z) => {
    const X = abs(x), t = torso(X, y, z), b = smin(t, cap(X, y, z, .1, 1.5, 0, .3, 1.5, 0, .09, .08), .06);
    return max(b - .021, abs(X - .105 - (y - 1.1) * .03) - .021, 1.06 - y, -(t + .005));
};

// من المعادلة للمجسم (surface nets) مع تخطي الفراغ
function carve(f, [x0, y0, z0], [x1, y1, z1], h) {
    const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1;
    const G = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), S = 6, R = S * h * 1.2 + h;
    for (let k0 = 0; k0 < nz; k0 += S) for (let j0 = 0; j0 < ny; j0 += S) for (let i0 = 0; i0 < nx; i0 += S) {
        const c = f(x0 + (i0 + S / 2) * h, y0 + (j0 + S / 2) * h, z0 + (k0 + S / 2) * h), far = abs(c) > R;
        for (let k = k0; k < min(nz, k0 + S); k++) for (let j = j0; j < min(ny, j0 + S); j++) for (let i = i0; i < min(nx, i0 + S); i++) G[id(i, j, k)] = far ? c : f(x0 + i * h, y0 + j * h, z0 + k * h);
    }
    const P = [], I = [], vi = new Int32Array(G.length).fill(-1), O = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const b = id(i, j, k); let m = 0; for (let o = 0; o < 8; o++) if (G[b + O[o]] < 0) m |= 1 << o; if (!m || m === 255) continue;
        let n = 0, sx = 0, sy = 0, sz = 0;
        for (let o = 0; o < 8; o++) for (const a of [1, 2, 4]) if (!(o & a)) {
            const u = G[b + O[o]], v = G[b + O[o | a]]; if ((u < 0) === (v < 0)) continue;
            const t = u / (u - v); n++; sx += (o & 1) + (a === 1 ? t : 0); sy += (o >> 1 & 1) + (a === 2 ? t : 0); sz += (o >> 2) + (a === 4 ? t : 0);
        }
        vi[b] = P.length / 3; P.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
    }
    const A = [1, nx, nx * ny];
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const b = id(i, j, k), s = G[b] < 0;
        for (let a = 0; a < 3; a++) if (s !== (G[b + A[a]] < 0)) {
            const u = A[(a + 1) % 3], v = A[(a + 2) % 3], q = [vi[b], vi[b - u], vi[b - u - v], vi[b - v]]; if (q.some(e => e < 0)) continue;
            s ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[0], q[2], q[1], q[0], q[3], q[2]);
        }
    }
    const N = new Float32Array(P.length), e = h * .6;
    for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1;
        N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l;
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setIndex(I); return geo;
}

// ================================================================ الهيكل والربط
const DEF = [['Hips', null, 0, 1, 0], ['Spine', 'Hips', 0, 1.12, 0], ['Spine1', 'Spine', 0, 1.26, 0], ['Spine2', 'Spine1', 0, 1.4, 0], ['Neck', 'Spine2', 0, 1.58, 0], ['Head', 'Neck', 0, 1.72, 0],
    ['Jaw', 'Head', 0, 1.77, .07], ['Tail0', 'Hips', 0, 1, -.12], ['Tail1', 'Tail0', 0, .95, -.32], ['Tail2', 'Tail1', 0, .86, -.58]];
for (const [S, s] of [['Left', 1], ['Right', -1]]) DEF.push([S + 'Ear', 'Head', s * .1, 1.96, 0], [S + 'Shoulder', 'Spine2', s * .06, 1.5, 0], [S + 'Arm', S + 'Shoulder', s * .18, 1.5, 0],
    [S + 'ForeArm', S + 'Arm', s * .52, 1.5, 0], [S + 'Hand', S + 'ForeArm', s * .84, 1.5, 0], [S + 'UpLeg', 'Hips', s * .11, .96, 0], [S + 'Leg', S + 'UpLeg', s * .11, .53, 0],
    [S + 'Foot', S + 'Leg', s * .11, .1, 0], [S + 'ToeBase', S + 'Foot', s * .11, .06, .11]);
const REST = Object.fromEntries(DEF.map(d => [d[0], new V3(d[2], d[3], d[4])])), IDX = Object.fromEntries(DEF.map((d, i) => [d[0], i]));
const segD = (p, a, b) => cap(p.x, p.y, p.z, a.x, a.y, a.z, b.x, b.y, b.z, 0, 0);
function weightsAt(p) {
    const w = {}, S = p.x >= 0 ? 'Left' : 'Right', X = abs(p.x);
    if (p.z < -.17 && p.y < 1.12) { const t = -p.z; return { Tail0: 1 - smooth(t, .22, .42), Tail1: smooth(t, .2, .36) * (1 - smooth(t, .5, .7)), Tail2: smooth(t, .5, .66) }; }
    if (p.y > 1.64 && X < .24) { const h = max(smooth(p.y, 1.64, 1.76), smooth(p.z, .1, .16)), e = smooth(p.y, 1.95, 2.05); return { Head: h * (1 - e), [S + 'Ear']: h * e, Neck: 1 - h }; }
    const L = [['Hips', 'Spine'], ['Spine', 'Spine1'], ['Spine1', 'Spine2'], ['Spine2', 'Neck'], ['Neck', 'Head'], [S + 'Arm', S + 'ForeArm'], [S + 'ForeArm', S + 'Hand'], [S + 'UpLeg', S + 'Leg'], [S + 'Leg', S + 'Foot'], [S + 'Foot', S + 'ToeBase']];
    const core = new Set(['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck']), arms = X > .3 && p.y > 1.3;
    for (const [a, b] of L) { if (arms && core.has(a)) continue; const d = segD(p, REST[a], REST[b]) * (core.has(a) && a !== 'Neck' ? .62 : 1); w[a] = 1 / (d + .012) ** 5; }
    if (X > .84) w[S + 'Hand'] = w[S + 'ForeArm'] * 60 * smooth(X, .84, .9);
    return w;
}
function skin(geo, fixed) {
    const P = geo.attributes.position, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), p = new V3();
    for (let i = 0; i < n; i++) {
        const w = fixed ? { [fixed]: 1 } : weightsAt(p.fromBufferAttribute(P, i)), top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, e) => a + e[1], 0) || 1;
        top.forEach(([k, v], j) => { si[i * 4 + j] = IDX[k]; sw[i * 4 + j] = v / s; });
    }
    geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); return geo;
}

// ================================================================ الفرو: لون وطول واتجاه تمشيط لكل نقطة
const C = h => new T.Color(h), DARK = C('#2b3346'), MID = C('#4a566e'), LIGHT = C('#aeb4bd'), CREAM = C('#d9d3c6'), INNER = C('#7d5262');
function paint(geo) {
    const P = geo.attributes.position, Nn = geo.attributes.normal, n = P.count, col = new Float32Array(n * 3), comb = new Float32Array(n * 3), fur = new Float32Array(n), c = new T.Color(), cb = new V3();
    for (let i = 0; i < n; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), X = abs(x), sx = Math.sign(x), nz = Nn.getZ(i), ny = Nn.getY(i), nn = sin(x * 31 + y * 17) * sin(y * 23 - z * 29) * .5 + .5;
        c.copy(MID).lerp(DARK, clamp(.25 + .25 * nn + (nz < 0 ? .35 : 0)));
        let len = .04; cb.set(0, -.8, -.25);
        if (X < .2 && y > 1.1 && y < 1.7) c.lerp(LIGHT, smooth(nz, .2, .75) * (1 - smooth(X, .07, .17)));     // البطن
        if (y > 1.64 && X < .24) {                                                                            // الراس
            len = .024; cb.set(0, -.15, -.8); c.lerp(DARK, smooth(y, 1.86, 1.96) * .6);
            const muz = smooth(z, .13, .24); c.lerp(CREAM, max((1 - smooth(ny, -.4, .1)) * .9, muz * (1 - smooth(ny, .25, .75)) * .85)); c.lerp(DARK, muz * smooth(ny, .7, .95) * .5); len *= 1 - muz * .72;
            if (X > .07 && z < .1 && y < 1.86) { len = .07; cb.set(sx * .5, -.7, -.3); c.lerp(LIGHT, .35); }
            if (y > 1.97) { len = .02; cb.set(0, .8, 0); if (nz > .35 && X > .085 && X < .175) { c.copy(INNER); len = .008; } }
            if (z > .1 && z < .19 && X < .11 && X > .02 && y > 1.83 && y < 1.92) { len = .004; c.lerp(DARK, .8); } // محجر العين
        }
        if (y > 1.48 && y < 1.7 && X < .24 && z < .3) { len = .085; cb.set(sx * .25, -.9, .1); }              // اللبدة
        if (X > .24 && y > 1.3) { cb.set(sx * .9, -.35, 0); len = X > .82 ? .012 : X > .6 ? .06 : .04; c.lerp(DARK, smooth(X, .72, .92) * .75); }
        if (y < .3) { len = y < .13 ? .012 : .035; c.lerp(DARK, .6); }
        if (z < -.2 && y < 1.12) { len = .06 * smooth(-z, .2, .4) + .025; cb.set(0, -.25, -.9); c.lerp(CREAM, smooth(-z, .68, .8)); }
        else if (y < 1.13 && y > .36 && X < .3) len = 0;                                                      // تحت البنطلون
        if (y > 1.05 && y < 1.62 && X < .16 && abs(X - .105 - (y - 1.1) * .03) < .035) len *= .15;
        c.toArray(col, i * 3); cb.multiplyScalar(len * .75).toArray(comb, i * 3); fur[i] = len;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('comb', new T.BufferAttribute(comb, 3)); geo.setAttribute('furL', new T.BufferAttribute(fur, 1)); return geo;
}
function furMat(u) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, alphaToCoverage: u > 0 });
    m.onBeforeCompile = s => {
        s.uniforms.uS = { value: u };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 comb; attribute float furL; uniform float uS; varying vec3 vR; varying float vL;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position; vL=furL; transformed += normalize(objectNormal)*furL*uS + comb*uS*uS;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uS; varying vec3 vR; varying float vL; float vA; float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}')
            .replace('#include <color_fragment>', `#include <color_fragment>
                vec3 q=vR*125.; float rn=h31(floor(q)), d=length(fract(q)-.5), ln=.35+.65*rn;
                vA=1.; if(uS>0.){ if(vL<.003) discard; vA=clamp((.78*(1.-uS/ln)-d)/max(fwidth(d),.02)+.5,0.,1.); if(vA<.06) discard; }
                diffuseColor.rgb *= mix(1., mix(.5,1.22,uS)*(.82+.36*rn), smoothstep(.004,.03,vL));`).replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, vA);');
    };
    m.customProgramCacheKey = () => 'wolf-fur'; return m;
}

const SHELLS = 11;
let proto = null; // ينبني مرة وحدة بالصفحة
function build() {
    if (proto) return proto;
    const c = new T.Color(), fur = paint(skin(carve(body, [-1.13, -.03, -.92], [1.13, 2.2, .54], .016)));
    const jawG = paint(skin(carve(jaw, [-.12, 1.62, -.03], [.12, 1.82, .42], .0085), 'Jaw')); jawG.attributes.furL.array.fill(.006);
    for (let i = 0, k = jawG.attributes.color; i < k.count; i++) (jawG.attributes.normal.getY(i) > .3 ? c.setRGB(.22, .03, .04) : c.copy(CREAM).multiplyScalar(.8)).toArray(k.array, i * 3);
    const pantsG = skin(carve(pants, [-.36, .24, -.26], [.36, 1.16, .26], .0135)), strapG = skin(carve(straps, [-.26, 1.03, -.26], [.26, 1.7, .26], .0095));
    pantsG.setAttribute('color', new T.BufferAttribute(new Float32Array(pantsG.attributes.position.count * 3), 3)); paintPants(pantsG, OUTFITS[0]);
    return (proto = { fur, jawG, pantsG, strapG });
}
function eyeTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff3c4'; g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 42); gr.addColorStop(0, '#fff06a'); gr.addColorStop(.6, '#ffb51f'); gr.addColorStop(1, '#a24a05');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 36, 0, TAU); g.fill(); g.fillStyle = '#130703'; g.beginPath(); g.ellipse(64, 64, 8, 24, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(74, 50, 6, 0, TAU); g.fill();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

/** لبس الذيب: يتغيّر كل جولة (setOutfit). [البنطلون، الخطوط، تحت، الحزام، الحمّالات، الرقعة، الزينة] */
const OUTFITS = [
    { base: '#8a3f2a', line: '#6d2c20', low: '#3c1a16', band: '#4a2415', strap: '#5a2c18', patch: true, acc: null },
    { base: '#3a5a8c', line: '#2c4670', low: '#1d2d4a', band: '#20304d', strap: '#b8862b', patch: true, acc: ['bow', '#d62828'] },
    { base: '#3f6b3a', line: '#2f5229', low: '#1e3319', band: '#22381d', strap: '#6b3d1e', patch: false, acc: ['scarf', '#f2c14e'] },
    { base: '#5a3a7a', line: '#47295f', low: '#2a1838', band: '#2e1a3e', strap: '#d8b25a', patch: false, acc: ['hat', '#26222e'] },
    { base: '#9b2c2c', line: '#6e1d1d', low: '#3e1010', band: '#451414', strap: '#1c1c1c', patch: true, acc: ['bow', '#f4ead2'] },
    { base: '#5b5f66', line: '#44474d', low: '#26282c', band: '#2c2e33', strap: '#8a3f2a', patch: true, acc: ['scarf', '#c2475a'] }];
function paintPants(g, o) {
    const P = g.attributes.position, pc = g.attributes.color.array, c = new T.Color(), C = h => new T.Color(h);
    for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i); c.set(o.base).lerp(C(o.line), sin(x * 70) > .64 ? .7 : .1); if (y < .42) c.lerp(C(o.low), .5);
        if (o.patch && x > .06 && x < .19 && y > .58 && y < .72 && z > 0) c.set(x < .072 || x > .178 || y < .592 || y > .708 ? '#5d3f1c' : '#c79a4b'); // رقعة
        if (y > 1.075) c.set(o.band); c.toArray(pc, i * 3);
    }
    g.attributes.color.needsUpdate = true;
}
export function makeWolf() {
    const G = build(), root = new T.Group(), bones = {}, inner = new T.Group();
    const list = DEF.map(([n]) => { const b = new T.Bone(); b.name = n; return (bones[n] = b); });
    for (const [n, p] of DEF) { bones[n].position.copy(REST[n]); if (p) { bones[n].position.sub(REST[p]); bones[p].add(bones[n]); } }
    root.add(inner); inner.add(bones.Hips); inner.scale.setScalar(1.06); root.updateMatrixWorld(true);
    const sk = new T.Skeleton(list, DEF.map(([n]) => new T.Matrix4().makeTranslation(-REST[n].x, -REST[n].y, -REST[n].z)));
    const mesh = (g, m, sh = true) => { const o = new T.SkinnedMesh(g, m); o.bind(sk, new T.Matrix4()); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = true; root.add(o); return o; };
    mesh(G.fur, furMat(0)); mesh(G.jawG, furMat(0));
    const shells = []; for (let i = 1; i <= SHELLS; i++) shells[i] = mesh(G.fur, furMat(i / SHELLS), false);
    mesh(G.pantsG, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); const strapM = new T.MeshStandardMaterial({ color: '#5a2c18', roughness: .8 }); mesh(G.strapG, strapM);

    // قطع صلبة على العظام: عيون، أنف، أسنان، مخالب، لسان، أزرار
    const put = (bone, geo, mat, x, y, z) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z).sub(REST[bone]); bones[bone].add(o); return o; };
    const std = (color, roughness = .5) => new T.MeshStandardMaterial({ color, roughness });
    const ivory = std('#f4ead2', .35), black = std('#0c0b10', .22), tex = eyeTex(), lids = [], brows = [];
    const eyeMat = new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: .55, roughness: .2 });
    for (const s of [1, -1]) {
        const piv = new T.Group(); piv.position.set(s * .07, 1.885, .163).sub(REST.Head); piv.rotation.y = s * .22; bones.Head.add(piv);
        piv.add(new T.Mesh(new T.SphereGeometry(.056, 24, 18, 0, PI), eyeMat));
        const lid = new T.Mesh(new T.SphereGeometry(.0605, 20, 12, 0, TAU, 0, PI / 2), std('#262d3e', .9)); piv.add(lid); lids.push([lid, s]);
        const br = new T.Mesh(new T.CapsuleGeometry(.0155, .085, 4, 10).rotateZ(PI / 2), std('#171c29', 1)); br.position.set(0, .066, .03); piv.add(br); brows.push([br, s]);
    }
    put('Head', new T.SphereGeometry(.034, 18, 14).scale(1.15, .85, .9), black, 0, 1.825, .462);
    const cone = (r, h) => new T.ConeGeometry(r, h, 7);
    for (const s of [1, -1]) {
        [[.03, .43, .034], [.045, .37, .024], [.052, .32, .022], [.058, .27, .02]].forEach(([x, z, h], i) => put('Head', cone(i ? .009 : .011, h).rotateX(PI), ivory, s * x, 1.752 - h * .3, z));
        [[.024, .345, .03], [.034, .3, .02], [.04, .25, .018]].forEach(([x, z, h]) => put('Jaw', cone(.008, h), ivory, s * x, 1.762 + h * .3, z));
        const S = s > 0 ? 'Left' : 'Right';
        for (const f of [-.048, 0, .048]) put(S + 'Hand', cone(.014, .055).rotateZ(-s * (PI / 2 + .25)), black, s * 1.108, 1.476, f * 1.38);
        put(S + 'Hand', cone(.013, .045).rotateX(PI / 2).rotateY(s * .8), black, s * .99, 1.475, .148);
        for (const f of [-.04, 0, .04]) put(S + 'Foot', cone(.012, .05).rotateX(PI / 2 + .35), black, s * .125 + f, .032, .238);
        put('Spine', new T.CylinderGeometry(.021, .021, .012, 14).rotateX(PI / 2), std('#d8b25a', .3), s * .108, 1.115, .178);
    }
    const tongue = put('Jaw', new T.SphereGeometry(.03, 14, 10).scale(1, .35, 3), std('#c2475a', .5), 0, 1.752, .23);

    const st = { pose: 'idle', t: 0, rate: 10, jaw: 0, look: 0, lookY: 0, talk: 0 }, q = new T.Quaternion(), e = new T.Euler(), hp = new V3();
    function update(dt) {
        st.t += dt; const P = newPose(), k = 1 - Math.exp(-dt * st.rate); (POSES[st.pose] || POSES.idle)(st.t, P);
        P.q.Head.multiply(q.setFromEuler(e.set(st.lookY, st.look, 0)));
        for (const b in P.q) if (bones[b]) bones[b].quaternion.slerp(P.q[b].normalize(), k);
        hp.copy(P.hips); hp.y += 1 - HIPS_Y; bones.Hips.position.lerp(hp, k);
        const w = P.tail ?? .25; for (let i = 0; i < 3; i++) bones['Tail' + i].rotation.set((P.tailUp || 0) * .5 + .08 * sin(st.t * 2 - i), sin(st.t * (2.2 + w * 6) - i * .8) * w * .55, 0);
        for (const [S, s] of [['Left', 1], ['Right', -1]]) bones[S + 'Ear'].rotation.set((P.ears || 0) - .1 + max(0, sin(st.t * 1.3 + s)) ** 12 * .3, 0, s * -(P.ears || 0) * .6);
        const jt = max(P.jaw || 0, st.talk * (.25 + .75 * abs(sin(st.t * 11) * sin(st.t * 5.3)))); st.jaw += (jt - st.jaw) * (1 - Math.exp(-dt * 22));
        bones.Jaw.rotation.x = st.jaw * .62; tongue.rotation.x = -.1 - st.jaw * .2;
        const an = P.anger ?? .6, sq = P.squint ?? .25, bl = st.t % 3.7 > 3.57 ? 1 : 0;
        for (const [l, s] of lids) l.rotation.set(-.25 + max(sq, bl) * 1.25, 0, s * an * .45, 'ZXY');
        for (const [b, s] of brows) { b.rotation.z = s * an * .5; b.position.y = .068 - sq * .014; }
    }
    function snap() { const r = st.rate; st.rate = 1e6; update(.001); st.rate = r; }
    snap();
    // الزينة: فيونكة أو سكارف على الرقبة، أو قبعة على الراس
    const accs = {}, accM = new T.MeshStandardMaterial({ roughness: .7 }), bandM = new T.MeshStandardMaterial({ color: '#d8b25a', roughness: .4 });
    { const g = new T.Group(), w = new T.SphereGeometry(.05, 14, 10).scale(1.25, .8, .45); for (const s of [1, -1]) { const m = new T.Mesh(w, accM); m.position.x = s * .055; m.rotation.z = s * .25; g.add(m); } g.add(new T.Mesh(new T.SphereGeometry(.024, 12, 10), accM)); g.scale.setScalar(1.9); g.position.set(0, 1.55, .25).sub(REST.Neck); bones.Neck.add(g); accs.bow = g; }
    { const g = new T.Group(), ring = new T.Mesh(new T.TorusGeometry(.19, .06, 10, 28).rotateX(PI / 2).scale(1, 1, 1.1), accM); g.add(ring); const tail = new T.Mesh(new T.BoxGeometry(.07, .2, .03), accM); tail.scale.set(1.5, 1.4, 1.5); tail.position.set(.07, -.15, .22); tail.rotation.z = .25; g.add(tail); g.position.set(0, 1.58, .05).sub(REST.Neck); bones.Neck.add(g); accs.scarf = g; }
    { const g = new T.Group(), brim = new T.Mesh(new T.CylinderGeometry(.13, .13, .018, 26), accM), top = new T.Mesh(new T.CylinderGeometry(.085, .09, .16, 24), accM), band = new T.Mesh(new T.CylinderGeometry(.0915, .0915, .035, 24), bandM); top.position.y = .088; band.position.y = .03; g.add(brim, top, band); g.scale.setScalar(1.3); g.position.set(0, 2.03, .04).sub(REST.Head); g.rotation.set(-.18, 0, .12); bones.Head.add(g); accs.hat = g; }
    for (const k in accs) { accs[k].visible = false; accs[k].traverse(o => { if (o.isMesh) o.castShadow = true; }); }
    function setOutfit(i) { RUN.i = i; /* ركضته ومشيته تتغيّر مع لبسه كل جولة */ const o = OUTFITS[i % OUTFITS.length]; paintPants(G.pantsG, o); strapM.color.set(o.strap); for (const k in accs) accs[k].visible = !!o.acc && o.acc[0] === k; if (o.acc) accM.color.set(o.acc[1]); }
    return { root, bones, st, update, snap, setOutfit, light(lv) { shells.forEach((s, i) => { s.visible = !lv || (lv === 1 && i % 2 === 1); }); } /* 0 فرو كامل، 1 نص الطبقات، 2 بدون طبقات */, play(p, rate = 10) { if (st.pose !== p) { st.pose = p; st.t = 0; } st.rate = rate; } };
}
