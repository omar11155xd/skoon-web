/**
 * مخرج مشاهد «أنا الذيب باكلكم»: يجمع العالم والشخصيات والكاميرات والإضاءة. منطق اللعب بـ wolf-game.js.
 * createStage(host) ← { wolf, mom, kids, setKids, cut, glide, view, ... } — كل لقطة = {p: مكان الكاميرا، l: وين تطالع، f: زاوية}
 * أو دالة (t) ترجعها. view('ext'|'int'|'split', نسبة الذيب) يختار اللي ينعرض، و'split' يقسم الشاشة بين الذيب والأم.
 */
import * as THREE from 'three';
import { loadModels, makeVrmRig } from '../../js/agp-vrm-characters.js';
import { makeWolf } from './wolf-char.js';
import { KID, newPose, applyPose, smooth, clamp } from './wolf-poses.js';
import { buildExterior, buildInterior, COLORS, R, LAP, crayonX, crayonZ, tex, glowTex } from './wolf-world.js';
const T = THREE, V3 = T.Vector3, TAU = Math.PI * 2;
export { COLORS, R, LAP, clamp, smooth };
const KID_S = .47, MOM_S = .76, WOLF_S = 1.12;

// إضاءة كل مكان: نفس اللمبات تتغيّر قيمها (عشان ما يعاد تجهيز الخامات)
const MOOD = {
    ext: { bg: '#16244a', fog: [22, 78], hemi: ['#93acee', '#46583c', 1.9], key: ['#c6d6ff', 3, [-9, 15, 6]], rim: ['#ffa35c', 1.3, [6, 5, -9]], p: [['#ffab4a', 9, [1.9, 2.5, 5.4], 11], ['#ffb45c', 0, [0, 1.6, 4.6], 9], ['#ffca80', 9, [0, 3.6, R], 8]] },
    int: { bg: '#1c0f0c', fog: [40, 90], hemi: ['#ffdcb0', '#6a3a26', 1.25], key: ['#fff0d2', 1.9, [3, 9, 8]], rim: ['#7fa2ff', .9, [-7, 5, -3]], p: [['#ffbe6a', 22, [1.2, 3.1, .6], 13], ['#ff8a4a', 10, [-3.8, 2.6, 2.2], 8], ['#ffffff', 0, [0, 2.6, 1], 6]] },
};

// ---------------------------------------------------------------- جودة الرسومات
// 0 ضعيفة جداً، 1 ضعيفة، 2 متوازنة، 3 قوية. «تلقائي» يخمّن من الجهاز.
// ذكية بكل الدرجات (حتى لو المذيع اختار درجة): لو صار تعليق أو تقطيع تنزل الدقة أول، وبعدها درجة كاملة.
// ولو مشت سلسة فترة ترجع خطوة خطوة، بس ما تتعدّى الدرجة اللي اختارها المذيع (perf تحت).
// «ضعيفة جداً» للأجهزة اللي ما تتحمّل: دقة أقل، بدون فرو ولا ظلال، شجر وعشب أقل بكثير، و30 إطار بالثانية بس.
export const GFX = ['ضعيفة جداً', 'ضعيفة', 'متوازنة', 'قوية'];
export function guessGfx() {
    const n = navigator, ua = n.userAgent || '', mob = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (n.maxTouchPoints > 1 && /Mac/.test(ua));
    const cpu = n.hardwareConcurrency || 4, mem = n.deviceMemory || 8; let gpu = '';
    try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); gpu = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; g && g.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { }
    if (/swiftshader|llvmpipe|software|mali-[4t]|adreno.{0,6}[1-5]\d\d\b|powervr|intel.{0,12}hd graphics [2-5]\d{0,3}\b/i.test(gpu)) return cpu <= 2 || mem <= 2 ? 0 : 1;
    if (cpu <= 2 || mem <= 2) return 0;
    if (mob || cpu <= 4 || mem <= 4 || /intel|mali|adreno/i.test(gpu)) return 2;
    return 3;
}
const TIER = [ // دقة البكسل، الظلال، فرو الذيب (0 بدون، 1 نص، 2 كامل)، كثافة الشجر والعشب (0 عادي، 1 أقل، 2 أقل بكثير)، حد الإطارات
    { pr: .6, shadow: 0, fur: 0, lo: 2, fps: 30 },
    { pr: .85, shadow: 0, fur: 0, lo: 2 },
    { pr: 1, shadow: 512, fur: 1, lo: 1 },
    { pr: 1.35, shadow: 1024, fur: 2, lo: 0 }];

export async function createStage(host, opt = {}) {
    let auto = opt.gfx == null || opt.gfx === 'auto', tier = auto ? guessGfx() : clamp(+opt.gfx || 0, 0, 3), top = tier; // top: أعلى درجة ترجع لها (اختيار المذيع أو تخمين الجهاز)
    const r = new T.WebGLRenderer({ antialias: tier > 2, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.autoClear = false;
    host.appendChild(r.domElement);
    const scene = new T.Scene(); scene.fog = new T.Fog('#16244a', 20, 80);
    const ext = buildExterior(), int = buildInterior(); scene.add(ext.group, int.group);
    const hemi = new T.HemisphereLight(), key = new T.DirectionalLight(), rim = new T.DirectionalLight(), pts = [0, 1, 2].map(() => new T.PointLight('#fff', 0, 10, 1.6));
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 45 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; key.shadow.radius = 4;
    scene.add(hemi, key, key.target, rim, rim.target, ...pts);
    const cams = { ext: new T.PerspectiveCamera(40, 1, .1, 400), int: new T.PerspectiveCamera(40, 1, .1, 100) };
    const S = { t: 0, slow: 1, slowTo: 1, mode: 'ext', ratio: .5, ratioNow: .5, doorTo: 0, doorNow: 0, inDoorTo: 0, inDoorNow: 0, shake: 0, frame: null, scan: -1, danger: 0, focus: new V3(), running: true, momPose: 'listen', momTalk: 0 };

    // ---------------------------------------------------------------- الشخصيات
    const MODELS = await loadModels();
    const wolf = makeWolf(); wolf.root.scale.setScalar(WOLF_S); ext.group.add(wolf.root);
    /** شكل الأم: يتغيّر كل جولة (MOM_LOOKS)، والمريلة والشوبك فوقه دايماً */
    const MOM_LOOKS = [
        { girl: 1, skin: 1, hair: 2, hairC: 1, shirt: '#2f7f86', pants: 0, outfit: 9, shoes: 5, shoeC: 0, accs: 1 << 8, face: 1 | 8 },
        { girl: 1, skin: 1, hair: 1, hairC: 0, shirt: '#1f2a44', pants: 0, outfit: 8, shoes: 1, shoeC: 0, accs: 1 << 8, face: 1 | 2 | 8 },
        { girl: 1, skin: 1, hair: 3, hairC: 2, shirt: '#9b2d5a', pants: 0, outfit: 9, shoes: 5, shoeC: 2, accs: 1 << 1, face: 1 | 8 },
        { girl: 1, skin: 1, hair: 4, hairC: 3, shirt: '#f2c14e', pants: '#3b5ba5', bottom: 1, outfit: 0, shoes: 2, shoeC: 1, accs: 1 << 2, face: 8 | 16 },
        { girl: 1, skin: 1, hair: 0, hairC: 4, shirt: '#6a8e4e', pants: '#7b4a2a', bottom: 0, outfit: 5, shoes: 0, shoeC: 0, accs: 1 << 6, face: 1 | 8 },
        { girl: 1, skin: 1, hair: 2, hairC: 0, shirt: '#e07a5f', pants: 0, outfit: 9, shoes: 5, shoeC: 3, accs: 1 << 7, face: 1 | 2 | 8 }];
    const mom = {};
    function dressMom(i) {
        const old = mom.root, par = old && old.parent, pos = old && old.position.clone(), rot = old && old.rotation.clone();
        const r = makeVrmRig(MODELS.girl, { n: 1, look: MOM_LOOKS[i % MOM_LOOKS.length] });
        if (old) { old.removeFromParent(); mom.dispose && mom.dispose(); }
        Object.defineProperties(mom, Object.getOwnPropertyDescriptors(r)); mom.root.scale.setScalar(MOM_S); mom.lookI = i % MOM_LOOKS.length;
        if (old) { par.add(mom.root); mom.root.position.copy(pos); mom.root.rotation.copy(rot); } else { int.group.add(mom.root); mom.root.position.set(-3.75, 0, .25); mom.root.rotation.y = -.62; }
        { // مريلة وشوبك
            const cream = new T.MeshStandardMaterial({ color: '#fbf1dc', roughness: .95, side: T.DoubleSide }), red = new T.MeshStandardMaterial({ color: '#d8493f', roughness: .9, side: T.DoubleSide });
            const w = new T.CylinderGeometry(.36, .5, .78, 24, 1, true, -.95, 1.9), a = new T.Mesh(w, cream); a.position.set(0, -.13, .02); a.castShadow = true; mom.bones.Hips.add(a);
            const h = new T.Mesh(new T.CylinderGeometry(.502, .52, .07, 24, 1, true, -.95, 1.9), red); h.position.set(0, -.5, .025); mom.bones.Hips.add(h);
            const pocket = new T.Mesh(new T.CylinderGeometry(.445, .465, .2, 12, 1, true, -.34, .68), red); pocket.position.set(0, -.1, .035); mom.bones.Hips.add(pocket);
            const pin = new T.Group(), wd = new T.MeshStandardMaterial({ color: '#c98f55', roughness: .6 }), b = new T.Mesh(new T.CylinderGeometry(.075, .075, .55, 16), wd); b.castShadow = true; pin.add(b);
            for (const s of [-1, 1]) { const k = new T.Mesh(new T.CylinderGeometry(.03, .035, .18, 10), red); k.position.y = s * .35; pin.add(k); } pin.position.set(-.05, .3, .04); mom.bones.RightHand.add(pin); mom.pin = pin;
        }
        mom.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    }
    dressMom(0);

    const kids = new Map(), capeGeo = new T.PlaneGeometry(1, 1, 6, 7);
    function tagSprite(k) {
        const s = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); s.renderOrder = 20;
        s.userData.draw = () => {
            const t = tex(512, 128, g => {
                g.direction = 'rtl'; g.font = '700 58px "IBM Plex Sans Arabic"'; g.textAlign = 'center'; g.textBaseline = 'middle';
                const w = Math.min(470, g.measureText(k.name).width + 128), x = 256 - w / 2, hex = k.color == null ? '#3b4468' : COLORS[k.color].hex;
                g.fillStyle = 'rgba(14,16,34,.86)'; g.beginPath(); g.roundRect(x, 18, w, 92, 46); g.fill(); g.fillStyle = hex; g.beginPath(); g.arc(x + w - 46, 64, 38, 0, TAU); g.fill();
                g.fillStyle = [3, 7, 9].includes(k.color) ? '#17131f' : '#fff'; g.font = '700 46px "IBM Plex Sans Arabic"'; g.fillText(String(k.num), x + w - 46, 68); g.fillStyle = '#fff'; g.font = '700 52px "IBM Plex Sans Arabic"'; g.fillText(k.name, x + (w - 84) / 2, 68, w - 104);
            });
            if (s.material.map) s.material.map.dispose(); s.material.map = t; s.material.needsUpdate = true;
        };
        s.scale.set(1.5, .375, 1); return s;
    }
    function setKids(list) {
        for (const k of kids.values()) { k.rig.dispose(); k.g.removeFromParent(); } kids.clear();
        list.forEach((p, i) => makeKid(p, i, list.length > 10 || tier <= 1));
    }
    /** لاعب دخل بنص المباراة: شخصيته بس، بدون إعادة بناء الباقين */
    function addKid(p) { if (kids.has(p.id)) return kids.get(p.id); return makeKid(p, kids.size, kids.size >= 10 || tier <= 1); }
    /** اللاعب غيّر شكله بالبروفايل: تنبني شخصيته من جديد بنفس رقمها */
    function refreshKid(p) { const o = kids.get(p.id); if (!o) return addKid(p); o.rig.dispose(); o.g.removeFromParent(); kids.delete(p.id); const k = makeKid(p, o.i, kids.size >= 10 || tier <= 1); k.num = o.num; return k; }
    function makeKid(p, i, lite) {
            const rig = makeVrmRig(MODELS.girl, { n: p.seed || i + 3, look: p.look, lite }), g = new T.Group(); rig.root.scale.setScalar(KID_S); g.add(rig.root); rig.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
            const cape = new T.Mesh(capeGeo.clone(), new T.MeshStandardMaterial({ color: '#888', roughness: .8, side: T.DoubleSide })); cape.castShadow = true; cape.visible = false; cape.position.set(0, .42, -.3); rig.bones.Spine2.add(cape);
            const k = { id: p.id, name: p.name, num: p.num, i, rig, g, cape, color: null, mode: 'idle', t: Math.random() * 9, ph: Math.random() * 6, speed: 0, fear: 0, to: null, spin: 0, scale: 1, scaleTo: 1 };
            k.tag = tagSprite(k); k.tag.position.y = 1.52; g.add(k.tag); k.tag.userData.draw(); kids.set(p.id, k); int.group.add(g); return k;
    }
    function setColor(id, c) { const k = kids.get(id); if (!k) return; k.color = c; k.cape.visible = c != null; if (c != null) k.cape.material.color.set(COLORS[c].hex); k.tag.userData.draw(); }
    function put(k, par, x, z, ry) { (par === 'ext' ? ext : int).group.add(k.g); k.g.position.set(x, 0, z); k.g.rotation.set(0, ry, 0); k.to = null; k.tag.scale.set(1.5, .375, 1); }
    /** وقفة البداية بنص الغرفة */
    /** مكان اللاعب رقم i من n بوقفة البداية: لين 36 صفوف من 9، وأكثر (لين 100) الصفوف أعرض وأقرب لبعض */
    function lineSpot(i, n) {
        const per = n <= 36 ? Math.min(9, Math.ceil(n / Math.ceil(n / 9))) : Math.ceil(Math.sqrt(n * 2.2)), rows = Math.ceil(n / per), row = i / per | 0, m = Math.min(per, n - row * per), c = i % per;
        const big = n > 36, dx = Math.min(.92, (big ? 8.4 : 9.4) / per), dz = rows > 1 ? Math.min(.95, 2.95 / (rows - 1)) : 0;
        return { x: (big ? 1.45 : 1.75) + (c - (m - 1) / 2) * dx + (row % 2) * dx * .22, z: 2.35 - row * dz, f: big ? .62 : 1 };
    }
    function lineUp(list) { list.forEach((k, i) => { const s = lineSpot(i, list.length); put(k, 'int', s.x, s.z, 0); k.tag.scale.set(1.5 * s.f, .375 * s.f, 1); k.mode = 'idle'; k.scale = k.scaleTo = 1; k.spin = 0; k.g.visible = true; k.tag.visible = true; k.rig.mood('smile'); k.rig.play([0, 3, 8, 0, 6][k.i % 5]); }); }
    /** يمشي ويتخبّى ورا قلمه */
    function goHide(id, c) {
        const k = kids.get(id); if (!k) return; setColor(id, c); const same = [...kids.values()].filter(o => o !== k && o.color === c && (o.mode === 'walk' || o.mode === 'hide')).length;
        const sx = same % 3 === 0 ? .3 : same % 3 === 1 ? -.3 : 0; k.to = { x: crayonX(c) + sx, z: crayonZ(c) - .42 - (same / 3 | 0) * .4 - (same % 3 === 2 ? .25 : 0) }; k.mode = 'walk'; k.rig.play(1); k.rig.setSpeed(2.4);
    }
    const P0 = newPose();
    function kidTick(k, dt) {
        if (!k.g.visible) return; k.t += dt; const rig = k.rig; rig.update(dt);
        for (const b in P0.q) P0.q[b].identity(); P0.hips.set(0, .92, 0);
        if (k.mode === 'walk' && k.to) {
            const dx = k.to.x - k.g.position.x, dz = k.to.z - k.g.position.z, d = Math.hypot(dx, dz), sp = 3.1;
            if (d < .06) { k.mode = 'hide'; k.g.rotation.y = 0; rig.mood('scared'); k.tag.visible = false; } else { k.g.position.x += dx / d * Math.min(d, sp * dt); k.g.position.z += dz / d * Math.min(d, sp * dt); k.g.rotation.y = Math.atan2(dx, dz); }
        } else if (k.mode === 'hide') { KID.hide(P0, k.t, k.i); applyPose(rig, P0, 1); }
        else if (k.mode === 'shock') { KID.shock(P0, k.t); applyPose(rig, P0, 1); }
        else if (k.mode === 'ready') { KID.ready(P0, k.t); applyPose(rig, P0, 1); }
        else if (k.mode === 'run') { /* الخطوة تكبر مع السرعة. اللي يكبّس (push) رجوله تبقى بإيقاع ركض كامل حتى لو هدت سرعته شوي بين دفعات التكبيس */
            const pu = k.push || 0, av = Math.max(k.speed, 4.6 * pu); k.av = (k.av ?? av) + (av - (k.av ?? av)) * (1 - Math.exp(-dt * 2.5));
            k.ph += dt * 6.283 * (1.15 + .25 * k.av); KID.run(P0, k.ph, k.fear, Math.max(clamp((k.av - 1) / 5.5), .75 * pu)); applyPose(rig, P0, 1);
            const st = Math.floor(k.ph / Math.PI); if (st !== k.step) { k.step = st; if (pu > .15) stepPuff(k, pu); } /* غبرة تطلع من تحت رجوله مع كل خطوة وهو يكبّس */
        }
        k.scale += (k.scaleTo - k.scale) * (1 - Math.exp(-dt * 9)); k.g.scale.setScalar(Math.max(.001, k.scale)); if (k.spin) k.g.rotation.y += k.spin * dt; if (k.scale < .03) k.g.visible = false;
        tapNumTick(k, dt);
        if (k.cape.visible) { // وشاح بلون اللاعب، يطير مع السرعة
            const p = k.cape.geometry.attributes.position, fly = k.mode === 'run' ? Math.max(clamp(k.speed / 5), .8 * (k.push || 0)) : 0;
            for (let i = 0; i < p.count; i++) { const c = i % 7, row = i / 7 | 0, u = row / 7, x = c / 6 - .5; p.setXYZ(i, x * (.62 + u * .45), -u * 1.12 * (1 - fly * .45), -u * (.16 + fly * .95) - (x * x) * -.5 + Math.sin(k.t * 13 - u * 6 + x * 3) * .1 * u * (.15 + fly)); }
            p.needsUpdate = true; k.cape.geometry.computeVertexNormals();
        }
    }
    function onTrack(o, s, lane = 0) { const a = s / R; o.position.set(Math.sin(a) * (R + lane), 0, Math.cos(a) * (R + lane)); o.rotation.y = Math.PI / 2 + a; }

    // ---------------------------------------------------------------- جزيئات: دخان كرتوني ونجوم وقصاصات
    const starT = tex(64, 64, g => { g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 10; k++) { const q = k % 2 ? 12 : 30, a = k / 10 * TAU - Math.PI / 2; g.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); } g.fill(); });
    const puffT = tex(64, 64, g => { const q = g.createRadialGradient(28, 24, 4, 32, 32, 31); q.addColorStop(0, '#fff'); q.addColorStop(.75, 'rgba(226,224,236,1)'); q.addColorStop(1, 'rgba(200,200,220,0)'); g.fillStyle = q; g.beginPath(); g.arc(32, 32, 31, 0, TAU); g.fill(); });
    const bits = Array.from({ length: 220 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false })); s.visible = false; s.userData = { life: 0 }; scene.add(s); return s; }); let bi = 0;
    function burst(pos, n, o) { for (let i = 0; i < n; i++) { const s = bits[bi++ % bits.length], u = s.userData, a = Math.random() * TAU, e = Math.random(); s.material.map = o.map; s.material.color.set(o.cols[i % o.cols.length]); s.position.copy(pos); s.position.y += (o.y || .6) + Math.random() * .4; u.v = new V3(Math.cos(a) * (o.sp || 2) * (.4 + e), (o.up || 1.4) * (.3 + Math.random()), Math.sin(a) * (o.sp || 2) * (.4 + e)); u.life = u.max = (o.life || .9) * (.7 + Math.random() * .6); u.s0 = (o.size || .6) * (.6 + Math.random() * .8); u.g = o.g || 0; u.grow = o.grow ?? 1.2; u.rot = (Math.random() - .5) * 8; s.visible = true; } }
    const wpos = (o, y = 0) => { const v = new V3(); o.getWorldPosition(v); v.y += y; return v; };
    const poof = (o, cols = ['#ffffff', '#e6e2f2', '#cfcbe4']) => { const p = wpos(o); burst(p, 20, { map: puffT, cols, size: .85, sp: 2.4 }); burst(p, 9, { map: starT, cols: ['#ffd84d', '#ff9f3d', '#fff3b0'], size: .4, sp: 3.6, up: 4, g: -8, grow: .2, life: 1 }); };
    const confetti = (p, n = 46) => burst(p, n, { map: starT, cols: COLORS.map(c => c.hex), size: .26, sp: 2.6, up: 6, g: -7, grow: 0, life: 1.9 });
    const dust = p => burst(p, 1, { map: glowTex, cols: ['#c9a272'], size: .55, sp: .4, up: .4, y: .02, life: .6 });
    // غبرة الخطوة: نفخة دخان كرتوني من تحت رجول اللي يكبّس مع كل خطوة، تكبر مع التكبيس
    const _tb = new V3();
    function stepPuff(k, pu) { k.g.getWorldPosition(_tb); _tb.x -= Math.sin(k.g.rotation.y) * .2; _tb.z -= Math.cos(k.g.rotation.y) * .2; burst(_tb, 2, { map: puffT, cols: ['#ffffff', '#eee4d2'], size: .22 + .18 * pu, sp: .7, up: .7, y: .04, life: .42, grow: 1.4 }); }
    // رقم التكبيس فوق راس اللاعب: «+N» يطلع مع كل دفعة توصل له، ويرتفع ويختفي (الدفعات القريبة تنجمع بنفس الرقم)
    function tapNum(k, n) {
        let m = k.tn; if (!m) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
            m = k.tn = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false })); m.renderOrder = 21; m.scale.set(1.4, .7, 1); m.visible = false; m.userData = { c, t, life: 0, n: 0, at: 0 }; k.g.add(m); }
        const u = m.userData, now = performance.now(); u.n = m.visible && now - u.at < 350 ? u.n + n : n; u.at = now; u.life = .95;
        const g = u.c.getContext('2d'), hex = k.color == null ? '#fde68a' : COLORS[k.color].hex; g.clearRect(0, 0, 256, 128); g.font = '400 96px Lalezar, "IBM Plex Sans Arabic"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
        g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#14101f'; g.strokeText('+' + u.n, 128, 70); g.lineWidth = 6; g.strokeStyle = hex; g.strokeText('+' + u.n, 128, 70); g.fillStyle = '#fff'; g.fillText('+' + u.n, 128, 70); u.t.needsUpdate = true; m.visible = true;
    }
    function tapNumTick(k, dt) { const m = k.tn; if (!m || !m.visible) return; const u = m.userData; u.life -= dt; if (u.life <= 0 || !k.g.visible) { m.visible = false; return; } const a = 1 - u.life / .95, pop = a < .12 ? .7 + a / .12 * .4 : 1.1 - Math.min(.1, (a - .12)); m.position.set(0, .95 + a * .5, 0); /* على جسمه لا فوق راسه: فوق راسه يتغطى بأشرطة اللاعبين فوق */ m.scale.set(1.4 * pop, .7 * pop, 1); m.material.opacity = Math.min(1, u.life / .35); }

    // ظل مخالب يمر على الجدار (إقصاء اللي ما اختار)
    const claw = new T.Mesh(new T.PlaneGeometry(4.2, 4.2), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, color: '#0a0509', map: tex(256, 256, g => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(128, 190, 62, 60, 0, 0, TAU); g.fill(); for (const [x, y, a] of [[60, 105, -.45], [103, 78, -.14], [153, 78, .14], [196, 105, .45]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-17, 78); g.quadraticCurveTo(-24, 0, 0, -68); g.quadraticCurveTo(24, 0, 17, 78); g.fill(); g.restore(); } }) })); claw.position.set(1.8, 2.3, -3.22); int.group.add(claw);

    // ---------------------------------------------------------------- الكاميرا
    const C = { ext: { p: new V3(0, 6, 24), l: new V3(0, 2, 0), f: 40, t: 0, rate: 0, shot: null }, int: { p: new V3(1, 2, 7), l: new V3(1, 1, 0), f: 40, t: 0, rate: 0, shot: null } };
    const cut = (w, shot) => { const s = typeof shot === 'function' ? shot(0) : shot, c = Object.assign(C[w], { shot, t: 0, rate: 0, f: s.f || 40 }); c.p.fromArray(s.p); c.l.fromArray(s.l); }, glide = (w, shot, rate = 2.5) => Object.assign(C[w], { shot, t: 0, rate });
    function camTick(w, dt, asp) {
        const c = C[w], cam = cams[w]; c.t += dt; const s = typeof c.shot === 'function' ? c.shot(c.t) : c.shot; if (!s) return;
        const k = c.rate ? 1 - Math.exp(-dt * c.rate) : 1; c.p.lerp(_v.fromArray(s.p), k); c.l.lerp(_v.fromArray(s.l), k); c.f += ((s.f || 40) - c.f) * k;
        cam.position.copy(c.p); const q = S.shake; if (q > .001) cam.position.add(_v.set(Math.sin(S.t * 61) * q, Math.sin(S.t * 73) * q, Math.sin(S.t * 53) * q)); cam.lookAt(c.l); if (s.roll) cam.rotateZ(s.roll);
        cam.aspect = asp; const wide = clamp(1.5 / asp, 1, 1.9); cam.fov = 2 * Math.atan(Math.tan(c.f * Math.PI / 360) * wide) * 180 / Math.PI; cam.updateProjectionMatrix();
    }
    const _v = new V3();
    function light(w) {
        const m = MOOD[w]; ext.group.visible = w === 'ext'; int.group.visible = w === 'int'; scene.fog.color.set(m.bg); [scene.fog.near, scene.fog.far] = m.fog; r.setClearColor(m.bg);
        const d = w === 'int' ? S.danger : 0; hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2] * (1 - d * .75); key.color.set(m.key[0]).lerp(_c.set('#ff2a1a'), d); key.intensity = m.key[1] * (1 - d * .55); rim.color.set(m.rim[0]); rim.intensity = m.rim[1];
        const f = w === 'ext' ? S.focus : _v.set(.6, 0, 0); key.target.position.copy(f); key.position.copy(f).add(_v2.fromArray(m.key[2])); rim.target.position.copy(f); rim.position.copy(f).add(_v2.fromArray(m.rim[2])); key.target.updateMatrixWorld(); rim.target.updateMatrixWorld();
        m.p.forEach(([c, i, p, dist], j) => { pts[j].color.set(c); pts[j].intensity = i * (1 - d); pts[j].position.fromArray(p); pts[j].distance = dist; });
        if (w === 'ext') { pts[1].intensity = S.doorNow * 34; pts[0].intensity *= .93 + .07 * Math.sin(S.t * 9); }
        else if (S.scan >= 0) { const i = S.scan, a = Math.floor(i), b = Math.min(9, a + 1), u = i - a; pts[2].position.set(crayonX(a) * (1 - u) + crayonX(b) * u, 1.9, .5); pts[2].color.set(COLORS[Math.round(i)].hex).lerp(_c.set('#fff'), .4); pts[2].intensity = 16; hemi.intensity *= .45; key.intensity *= .35; pts[0].intensity *= .4; }
    }
    const _c = new T.Color(), _v2 = new V3();

    let W = 1, H = 1; const q = { drop: 0, n: 0, sum: 0, hitch: 0, wait: 2, good: 0 }; // drop: تخفيف إضافي للدقة داخل الدرجة
    const fit = () => { W = host.clientWidth || 1; H = host.clientHeight || 1; r.setPixelRatio(Math.min(devicePixelRatio, TIER[tier].pr) * [1, .85, .7][q.drop]); r.setSize(W, H, false); }; const ro = new ResizeObserver(fit); ro.observe(host);
    function setQuality(v) {
        auto = v == null || v === 'auto'; const t = auto ? guessGfx() : clamp(+v || 0, 0, 3); top = t; q.drop = q.n = q.sum = q.hitch = q.good = 0; q.wait = 2; apply(t);
    }
    function apply(t) {
        const o = TIER[tier = t], sh = o.shadow > 0, ty = t === 3 ? T.PCFSoftShadowMap : T.PCFShadowMap;
        if (sh !== key.castShadow || ty !== r.shadowMap.type || (sh && key.shadow.mapSize.x !== o.shadow)) {
            key.castShadow = sh; r.shadowMap.type = ty; if (sh) { key.shadow.mapSize.set(o.shadow, o.shadow); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
            scene.traverse(m => { if (m.material) [].concat(m.material).forEach(x => { x.needsUpdate = true; }); }); // الخامات تتجهز من جديد بالظل أو بدونه
        }
        wolf.light(2 - o.fur); ext.detail(o.lo); fit(); host.dataset.gfx = t;
    }
    apply(tier);
    const clock = new T.Clock(); let raf = 0;
    const draw = (w, x, wd) => { light(w); camTick(w, S.dt, wd / H); r.setViewport(x, 0, wd, H); r.setScissor(x, 0, wd, H); r.setScissorTest(wd < W); r.clear(); r.render(scene, cams[w]); };
    let lastF = 0;
    function tick() {
        raf = requestAnimationFrame(tick); const nowF = performance.now(), cap = TIER[tier].fps; if (cap && nowF - lastF < 1000 / cap - 2) return; lastF = nowF; const raw = clock.getDelta(), real = S.paused ? 0 : Math.min(raw, .05); /* التوقف المؤقت: كل شي يتجمّد */ S.slow += (S.slowTo - S.slow) * (1 - Math.exp(-real * 12)); const dt = real * S.slow; S.dt = real; S.t += dt; perf(raw);
        if (S.frame) S.frame(dt, real);
        S.shake *= Math.exp(-real * 5); S.doorNow += (S.doorTo - S.doorNow) * (1 - Math.exp(-real * 5)); S.inDoorNow += (S.inDoorTo - S.inDoorNow) * (1 - Math.exp(-real * 5));
        ext.door.rotation.y = S.doorNow * 1.75; int.door.rotation.y = -S.inDoorNow * 1.6;
        const showE = S.mode !== 'int', showI = S.mode !== 'ext';
        if (showE) { ext.update(S.t, dt); wolf.update(dt); } if (showI || mom.root.parent === ext.group) momTick(dt); if (showI) int.update(S.t, dt);
        for (const k of kids.values()) if (k.g.parent === ext.group ? showE : showI) kidTick(k, dt);
        for (const s of bits) if (s.visible) { const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; } const a = u.life / u.max; u.v.y += u.g * dt; u.v.multiplyScalar(1 - dt * 1.6); s.position.addScaledVector(u.v, dt); s.scale.setScalar(u.s0 * (1 + (1 - a) * u.grow)); s.material.opacity = Math.min(1, a * 1.8); s.material.rotation += u.rot * dt; }
        S.ratioNow += (S.ratio - S.ratioNow) * (1 - Math.exp(-real * 7));
        if (S.mode === 'split') { const x = Math.round(W * S.ratioNow); draw('ext', 0, x); draw('int', x, W - x); if (S.onSplit) S.onSplit(x); } else draw(S.mode, 0, W);
    }
    /** الرسومات الذكية (بكل الدرجات): كل ثانية ونص نشوف متوسط الإطارات والتقطيعات (إطار أطول من 70ms).
     *  بطيء (أقل من ~34 إطار بالثانية، أو أقل من حد الدرجة) أو 3 تقطيعات ← نخفّف خطوة: الدقة أول، وبعدها درجة كاملة.
     *  سلسة (~55 إطار وأكثر بدون تقطيع) 20 ثانية ← نرجع خطوة، بس ما نتعدّى «top». */
    function perf(raw) {
        if (raw > .5) return; if (q.wait > 0) { q.wait -= raw; return; } // إطارات الصفحة المخفية والتحميل ما تنحسب، وبعد كل تغيير نستنى ثانيتين
        q.sum += raw; if (raw > .07) q.hitch++; q.n++; if (q.sum < 1.5) return;
        const avg = q.sum / q.n, cap = TIER[tier].fps, slow = avg > (cap ? 1.25 / cap : .029) || q.hitch >= 3, smooth = avg < (cap ? 1.08 / cap : .0185) && !q.hitch;
        if (slow) { q.good = 0; if (q.drop < 2) { q.drop++; fit(); } else if (tier > 0) { q.drop = 0; apply(tier - 1); } q.wait = 2; }
        else if (smooth && (q.drop || tier < top) && (q.good += q.sum) > 20) { q.good = 0; if (q.drop) { q.drop--; fit(); } else { q.drop = 2; apply(tier + 1); } q.wait = 2; }
        else if (!smooth) q.good = 0;
        q.n = q.sum = q.hitch = 0;
    }
    function momTick(dt) {
        mom.update(dt); const f = KID[S.momPose]; if (f) { const P = newPose(); f(P, S.t); applyPose(mom, P, 1); }
        mom.mood(S.momTalk ? (Math.sin(S.t * 24) * Math.sin(S.t * 9.7) > -.1 ? 'laugh' : 'focus') : S.momMood || 'focus');
    }
    // يوقف الرسم لما الصفحة تنخفي
    document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) { clock.getDelta(); tick(); } });
    tick();

    /** كل جولة: لبس الأم وشكلها ولبس الذيب يتغيّرون (الجولة 1 = الشكل الأصلي) */
    function restyle(round) { const i = Math.max(0, round - 1); if (mom.lookI !== i % MOM_LOOKS.length) dressMom(i); wolf.setOutfit(i); }
    return { S, wolf, mom, restyle, kids, tapNum, setKids, addKid, refreshKid, lineSpot, setQuality, get quality() { return { tier, top, auto, name: GFX[tier], lowered: tier < top || q.drop > 0 }; }, setColor, put, lineUp, goHide, onTrack, poof, confetti, dust, wpos, ext, int, claw, cut, glide, renderer: r, scene, cams,
        view(m, ratio) { if (m !== S.mode && m === 'split') S.ratioNow = ratio ?? .5; S.mode = m; if (ratio != null) S.ratio = ratio; host.dataset.view = m; } };
}
