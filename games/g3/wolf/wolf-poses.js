/**
 * وضعيات «أنا الذيب باكلكم»: حركات الذيب (POSES) وحركات الأطفال والأم على شخصيات المنصة (KID).
 * كل وضعية دالة (الوقت، P) تكتب دوران العظام بأدوات POSE_KIT من rig3d.js.
 */
import * as THREE from 'three';
import { POSE_KIT } from '../birthday-party/rig3d.js';
const { newPose, euler, arm, leg, bend, standLegs, HIPS_Y } = POSE_KIT;
const { abs, max, sin, cos, PI } = Math;
export { newPose, HIPS_Y };
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const smooth = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

const swing = a => [0, -cos(a), sin(a)];
// خطوة: A مدى الفخذ، K ثني الركبة وهي راجعة لقدام
function gait(P, ph, A, K, up = 0) {
    for (const s of [1, -1]) {
        const p = ph + (s > 0 ? 0 : PI), th = sin(p) * A + up, kn = .15 + K * max(0, cos(p)) ** 1.2 + max(0, -sin(p)) * K * .35, a = swing(th);
        leg(P, s, [.05, a[1], a[2]], swing(th - kn), [0, -.35 - .5 * max(0, -sin(p)), 1]);
    }
}
const hunch = (P, k = 1) => {
    euler(P, 'Spine', .14 * k, 0, 0); euler(P, 'Spine1', .14 * k, 0, 0); euler(P, 'Spine2', .12 * k, 0, 0);
    euler(P, 'Neck', .1 * k, 0, 0); euler(P, 'Head', -.42 * k, 0, 0);
};
const BPS = 104 / 60;
// ركضات الذيب: وحدة لكل جولة (تتغيّر مع لبسه). كلها رجول ركض كاملة، والفرق باليدين والجسم والراس
export const RUN = { i: 0 };
const legsRun = (P, ph, A = 1, K = 1.35, b = .06, low = .1) => { gait(P, ph, A, K, .1); P.hips.y = HIPS_Y - low + b * abs(cos(ph)); };
const face = (P, ph, jaw = .5) => { P.jaw = jaw + .25 * sin(ph); P.anger = 1; P.squint = .05; P.tail = .6; P.tailUp = .7; P.ears = -.7; };
// مشيات الذيب للبيت قبل ما يطق الباب: وحدة لكل جولة. نفس إيقاع الخطوة تقريباً (المسافة والوقت ثابتين) والفرق بالجسم واليدين
const WOLF_WALKS = [
    (t, P) => POSES.sneakToes(t, P), // ١ على أطراف أصابعه ويتلفت
    (t, P) => { const ph = t * 5.4; gait(P, ph, .7, .9, .05); P.hips.y = HIPS_Y - .02 + .05 * abs(cos(ph)); P.hips.x = .05 * sin(ph); /* ٢ مغرور: صدره لقدام ويتمايل ويدينه تتمرجح */
        euler(P, 'Spine', -.14, .22 * sin(ph), -.08 * sin(ph)); euler(P, 'Spine1', -.06, 0, 0); euler(P, 'Head', .12, -.15 * sin(ph), .1 * sin(ph));
        for (const s of [1, -1]) { const a = -sin(ph + (s > 0 ? 0 : PI)) * .75; arm(P, s, [.45, -cos(a), sin(a)], [.2, -cos(a + .5), sin(a + .5)]); } P.squint = .5; P.anger = .2; P.tail = .9; P.tailUp = .4; },
    (t, P) => { const ph = t * 5.6; hunch(P, 1); gait(P, ph, .6, 1, .12); P.hips.y = HIPS_Y - .07 + .03 * cos(ph * 2); /* ٣ يفرك يدينه: ناوي على شر */
        const r = sin(t * 9) * .06; arm(P, 1, [.25, -.3, .9], [-.75 + r, .15, .6]); arm(P, -1, [.25, -.3, .9], [-.75 - r, .1, .6]);
        euler(P, 'Head', -.35, .25 * sin(t * .9), .08); P.squint = .7; P.anger = .8; P.jaw = .12; P.tail = .7; },
    (t, P) => { const ph = t * 5.2; gait(P, ph, .55, .8, .04); P.hips.y = HIPS_Y - .02 + .03 * abs(cos(ph)); /* ٤ يتمشى ويدينه ورا ظهره، يصفّر */
        euler(P, 'Spine', .06, .08 * sin(ph), 0); euler(P, 'Head', .05 + .06 * sin(t * 2), .3 * sin(t * .8), .12 * sin(t * 1.6));
        for (const s of [1, -1]) arm(P, s, [.3, -.6, -.75], [-.6, -.1, -.6]); P.jaw = .08; P.squint = .55; P.anger = 0; P.tail = .5; P.ears = .2; },
    (t, P) => { const ph = t * 5.6; hunch(P, 1.6); gait(P, ph, .7, 1.2, .2); P.hips.y = HIPS_Y - .14 + .04 * cos(ph * 2); /* ٥ متربّص: منحني ومخالبه مرفوعة عند وجهه */
        for (const s of [1, -1]) arm(P, s, [.4, -.2, .9], [-.15, .8 + .1 * sin(t * 4 + s), .55]); euler(P, 'Head', -.7, .35 * sin(t * 1.1), 0);
        P.jaw = .3 + .1 * sin(t * 3); P.squint = .25; P.anger = 1; P.tail = .3; P.ears = -.5; },
    (t, P) => { const ph = t * 5.4; gait(P, ph, .62, .9, .06); P.hips.y = HIPS_Y - .03 + .04 * abs(cos(ph)); /* ٦ جنتل مان: يد على بطنه، والثانية تلوّح بهدوء */
        euler(P, 'Spine', -.05, .06 * sin(ph), 0); euler(P, 'Head', -.05, .12 * sin(t * .7), -.08);
        arm(P, 1, [.3, -.55, .55], [-.85, .15, .4]); arm(P, -1, [.6, -.55 + .08 * sin(t * 2.4), .45], [.3, .25 + .2 * sin(t * 2.4), .9]); P.squint = .4; P.anger = .1; P.jaw = .05; P.tail = .6; },
];
const WOLF_RUNS = [
    (t, P) => POSES.runClaws(t, P), // ١ يدينه ممدودة قدام يبي يمسك
    (t, P) => { const ph = t * 12; legsRun(P, ph, 1.1, 1.45, .07, .12); /* ٢ عدّاء: يدينه تضرب قدام وورا بقوة */
        euler(P, 'Spine', .38, .16 * sin(ph), 0); euler(P, 'Spine1', .18, 0, 0); euler(P, 'Head', -.55, -.1 * sin(ph), 0);
        for (const s of [1, -1]) { const a = -sin(ph + (s > 0 ? 0 : PI)) * 1.05; arm(P, s, [.2, -cos(a), sin(a)], [-.1, -cos(a + 1.6), sin(a + 1.6)]); } face(P, ph, .35); },
    (t, P) => { const ph = t * 10; legsRun(P, ph, 1.15, 1.6, .14, .24); /* ٣ وحش: منحني لتحت ويدينه تخبط قريب من الأرض */
        euler(P, 'Spine', .55, .08 * sin(ph), 0); euler(P, 'Spine1', .35, 0, 0); euler(P, 'Spine2', .2, 0, 0); euler(P, 'Head', -1, 0, .08 * sin(ph * .5));
        for (const s of [1, -1]) { const a = sin(ph + (s > 0 ? PI : 0)); arm(P, s, [.35, -.85, .45 + .45 * a], [.1, -.8, .7 + .3 * a]); } face(P, ph, .75); P.tailUp = .9; },
    (t, P) => { const ph = t * 11; legsRun(P, ph, 1, 1.35, .08); /* ٤ فاتح يدينه على الجنبين يبي يحضنهم */
        euler(P, 'Spine', .25, .14 * sin(ph * .5), .06 * sin(ph)); euler(P, 'Head', -.45, .2 * sin(ph * .5), .14 * sin(ph * .5));
        for (const s of [1, -1]) arm(P, s, [1, .12 + .18 * sin(ph + s), .5], [.55, .35 + .2 * sin(ph * 1.3 + s), 1]); face(P, ph, .7); },
    (t, P) => { const ph = t * 11.5; legsRun(P, ph); /* ٥ مخالب: يضرب بيد وحدة كل خطوتين، يمين ويسار */
        const sw = (t * 1.9) % 2, side = sw < 1 ? 1 : -1, k = Math.sin(clamp(sw % 1) * PI);
        euler(P, 'Spine', .3, -.35 * side * k, 0); euler(P, 'Head', -.6, .15 * side * k, 0);
        for (const s of [1, -1]) { if (s === side) arm(P, s, [.7 - .9 * k, .6 - .9 * k, .5 + .6 * k], [-.2, .2 - .6 * k, 1]); else arm(P, s, [.3, -.6, -.6], [0, -.3, .9]); } face(P, ph, .4 + .5 * k); },
    (t, P) => { const ph = t * 13; legsRun(P, ph, 1.05, 1.5, .05, .14); /* ٦ نينجا: منحني لقدام ويدينه ورا ظهره */
        euler(P, 'Spine', .6, .05 * sin(ph), 0); euler(P, 'Spine1', .2, 0, 0); euler(P, 'Head', -1.05, 0, 0);
        for (const s of [1, -1]) arm(P, s, [.3, -.35, -1], [.1, -.1 + .05 * sin(ph + s), -1]); face(P, ph, .45); P.tailUp = 1; },
];

export const POSES = {
    idle(t, P) {
        const b = sin(t * 2) * .02; hunch(P); bend(P, .28);
        for (const s of [1, -1]) arm(P, s, [.42, -1, .1 + b], [.05, -.8, .7 + b]);
    },
    sneak(t, P) { WOLF_WALKS[RUN.i % WOLF_WALKS.length](t, P); }, /* مشيته للبيت: مختلفة كل جولة مثل ركضته */
    sneakToes(t, P) { // على أطراف الأصابع
        const ph = t * 5.6; hunch(P, 1.35); gait(P, ph, .62, 1, .18);
        P.hips.y = HIPS_Y - .09 + .035 * cos(ph * 2); P.hips.x = .03 * sin(ph);
        for (const s of [1, -1]) arm(P, s, [.35, -.55, .75], [.02, .35 + .22 * sin(ph + s), .95]);
        euler(P, 'Head', -.57, sin(t * 1.4) * .4, 0); P.squint = .45; P.tail = .5;
    },
    knock(t, P) { // دقة مع كل ضربة، ثلاث دقات
        const beat = t * BPS, p = beat % 1, h = beat < 2.9 ? (p < .22 ? 1 - p / .22 : smooth(p, .3, .85)) : .5;
        hunch(P, .8); bend(P, .2);
        arm(P, -1, [.25, -.12, .8], [.05, .65 - .3 * h, 1.45 - .7 * h]); arm(P, 1, [.5, -.9, -.15], [-.35, -.6, -.4]);
        euler(P, 'Spine2', .16 - .06 * h, .15, 0); P.squint = .4;
    },
    speak(t, P) {
        const b = sin(t * 5.4); hunch(P, .7); bend(P, .22 + .06 * b);
        arm(P, -1, [.6, -.35, .55 + .1 * b], [.35, .5, .55 + .2 * b]); arm(P, 1, [.6, -.35, .5 - .1 * b], [.3, .4 - .2 * b, .65]);
        euler(P, 'Head', -.25 + .06 * b, .12 * sin(t * 2.7), .08 * b); P.anger = .9; P.squint = .12; P.tail = .8;
    },
    think(t, P) {
        hunch(P, .6); bend(P, .15, 1); arm(P, -1, [.1, -.5, .75], [-.35, .85, .35]); arm(P, 1, [.12, -.75, .5], [-.95, .1, .3]);
        euler(P, 'Head', -.32, .25 * sin(t * 1.5), .16 + .05 * sin(t * 3)); P.anger = -.25; P.squint = .1; P.tail = .5;
    },
    point(t, P) {
        hunch(P, .8); bend(P, .3, -1); arm(P, -1, [.12, .02, 1], [0, .06, 1]); arm(P, 1, [.75, -.6, -.1], [-.55, -.25, .5]);
        euler(P, 'Head', -.3, 0, 0); P.anger = 1; P.squint = .05; P.tail = 1; P.jaw = .25;
    },
    angry(t, P) {
        const b = abs(sin(t * 9)); hunch(P, .8); bend(P, .15 + .2 * b, sin(t * 9) > 0 ? 1 : -1);
        for (const s of [1, -1]) arm(P, s, [.55, -.75, .3], [-.05, .9, .5 + .2 * b]);
        euler(P, 'Head', -.2, sin(t * 16) * .22, 0); P.anger = 1.2; P.squint = .2; P.jaw = .3; P.ears = -.5; P.tail = 1;
    },
    laugh(t, P) {
        const b = abs(sin(t * 7)); bend(P, .18); euler(P, 'Spine', -.08, 0, 0); euler(P, 'Spine1', -.08 + .07 * b, 0, 0); euler(P, 'Head', -.42 + .1 * b, 0, 0);
        arm(P, 1, [.5, -.75, .3], [-.7, -.05, .65]); arm(P, -1, [.5, -.75, .3], [-.7, .05, .65]);
        P.jaw = .55 + .45 * b; P.squint = .55; P.anger = .7; P.tail = 1;
    },
    run(t, P) { WOLF_RUNS[RUN.i % WOLF_RUNS.length](t, P); }, /* ركض الذيب: وضعية مختلفة كل جولة (RUN.i من setOutfit) */
    runClaws(t, P) { // يدينه ممدودة وفمه مفتوح
        const ph = t * 11.5; gait(P, ph, 1, 1.35, .1); P.hips.y = HIPS_Y - .1 + .06 * abs(cos(ph));
        euler(P, 'Spine', .3, .1 * sin(ph), 0); euler(P, 'Spine1', .22, 0, 0); euler(P, 'Spine2', .15, 0, 0); euler(P, 'Head', -.68, 0, .06 * sin(ph));
        for (const s of [1, -1]) arm(P, s, [.3, -.1 + .12 * sin(ph + s), 1], [.05, .4 + .2 * sin(ph + s * 1.4), 1]);
        P.jaw = .5 + .25 * sin(ph); P.anger = 1; P.squint = .05; P.tail = .6; P.tailUp = .7; P.ears = -.7;
    },
    pounce(t, P) {
        const k = smooth(t, 0, .22); euler(P, 'Spine', .45 * k, 0, 0); euler(P, 'Spine1', .3 * k, 0, 0); euler(P, 'Head', -.75 * k, 0, 0);
        for (const s of [1, -1]) { arm(P, s, [.6 - .35 * k, .55, .8], [.1, .25, 1]); leg(P, s, [.12, -.6, -.75 * k], [0, -.35, -.95]); }
        P.hips.y = HIPS_Y + .25 * sin(clamp(t / .5) * PI); P.jaw = 1; P.anger = 1; P.squint = 0; P.tailUp = .8;
    },
    chew(t, P) {
        const b = abs(sin(t * 8)); hunch(P, .5); bend(P, .2); arm(P, -1, [.5, -.7, .4], [-.75, .1 + .15 * sin(t * 6), .6]); arm(P, 1, [.55, -.85, .2], [-.55, -.35, .7]);
        euler(P, 'Head', -.3, 0, .1 * sin(t * 4)); P.jaw = b * .45; P.squint = .75; P.anger = .1; P.tail = 1;
    },
    howl(t, P) {
        const k = smooth(t, 0, .7); bend(P, .12); euler(P, 'Spine', -.12 * k, 0, 0); euler(P, 'Spine2', -.18 * k, 0, 0); euler(P, 'Neck', -.3 * k, 0, 0); euler(P, 'Head', -.75 * k, 0, 0);
        for (const s of [1, -1]) arm(P, s, [.6, -.85, -.35], [.35, -.8, -.1]);
        P.jaw = .55 * k; P.squint = .95; P.ears = -.6 * k; P.anger = 0;
    },
    tired(t, P) {
        const b = sin(t * 7); hunch(P, 1.7); bend(P, .55); for (const s of [1, -1]) arm(P, s, [.35, -.8, .45], [-.05, -.85, .3]);
        euler(P, 'Head', -.35 + .1 * b, 0, 0); P.jaw = .5 + .2 * b; P.squint = .5; P.anger = -.5; P.tail = .05; P.ears = -.8;
    },
};

export const KID = {
    // sp: 0 = هرولة خفيفة (ما يكبّس)، 1 = ركض كامل. الخطوة والميلان والنطّة تكبر مع السرعة
    run(P, ph, fear, sp = 1) {
        gait(P, ph, .5 + .45 * sp, .75 + .7 * sp, .1 * sp); P.hips.y = HIPS_Y - .02 - .03 * sp + (.03 + .05 * sp) * abs(cos(ph));
        euler(P, 'Spine', .08 + .16 * sp, .12 * sin(ph), 0);
        if (fear > .5) euler(P, 'Head', -.05, .65, .08); // الذيب قريب: يلتفت ورا يشوفه
        else euler(P, 'Head', -.06 - .08 * sp, -.08 * sin(ph), .04 * sin(ph));
        for (const s of [1, -1]) { const a = -sin(ph + (s > 0 ? 0 : PI)) * (.5 + .45 * sp); arm(P, s, [.25, -cos(a), sin(a)], [-.12, -cos(a + 1.5), sin(a + 1.5)]); }
    },
    hide(P, t, i) {
        bend(P, .42 + .03 * sin(t * 9 + i)); euler(P, 'Spine', .22, 0, .04 * sin(t * 13 + i));
        for (const s of [1, -1]) arm(P, s, [.12, -.35, .8], [-.35, .8, .35]);
        euler(P, 'Head', -.12, .35 * sin(t * 1.1 + i * 2), 0);
    },
    shock(P, t) {
        bend(P, .12); for (const s of [1, -1]) arm(P, s, [.35, -.3, .7], [-.42, .95, -.1]);
        euler(P, 'Spine', -.08, 0, .03 * sin(t * 30)); euler(P, 'Head', -.1, .05 * sin(t * 26), 0);
    },
    ready(P) {
        bend(P, .5, 1); euler(P, 'Spine', .35, 0, 0); euler(P, 'Head', -.35, 0, 0);
        arm(P, 1, [.2, -.8, -.6], [0, -.2, .9]); arm(P, -1, [.2, -.6, .7], [-.1, .4, .9]);
    },
    // ---- الأم
    listen(P, t) {
        standLegs(P); bend(P, .08); euler(P, 'Spine', .12, 0, .08); arm(P, -1, [.45, -.5, .6], [-.25, .95, .2]); arm(P, 1, [.6, -.8, .1], [-.7, -.2, .45]);
        euler(P, 'Head', .05, .25, .2 + .02 * sin(t * 3));
    },
    brave(P, t) {
        const b = sin(t * 5.4); standLegs(P); bend(P, .06 + .04 * b); euler(P, 'Spine', -.06, 0, .03 * b);
        arm(P, 1, [.95, -.5, -.05], [-.75, -.15, .5]); arm(P, -1, [.6, .25, .55], [.2, .95, .25 + .15 * b]); euler(P, 'Head', -.06, .08 * b, .05 * b);
    },
    shield(P, t) {
        const b = sin(t * 5.4); standLegs(P); bend(P, .12); arm(P, 1, [1, .05 + .05 * b, .15], [1, .12, .25]); arm(P, -1, [1, .05 - .05 * b, .15], [1, .12, .25]);
        euler(P, 'Spine', .04, .06 * b, 0); euler(P, 'Head', 0, .1 * b, 0);
    },
    call(P, t) {
        const b = sin(t * 5.4); standLegs(P); bend(P, .1); arm(P, 1, [.5, .1, .75], [-.15, .35 + .2 * b, 1]); arm(P, -1, [.4, -.1, .75], [-.45, .85, .35]);
        euler(P, 'Spine', .1, 0, 0); euler(P, 'Head', -.05, .1 * b, 0);
    },
};

/** يطبّق وضعية على شخصية VRM بانتقال ناعم (k من 0 لـ 1). بعدها لازم rig.sync() */
export function applyPose(rig, P, k) {
    for (const b in P.q) if (rig.bones[b]) rig.bones[b].quaternion.slerp(P.q[b].normalize(), k);
    const h = rig.bones.Hips; if (!h) return;
    if (h.userData.y0 == null) h.userData.y0 = h.position.y;
    const s = h.userData.y0 / HIPS_Y; h.position.lerp(new THREE.Vector3(P.hips.x * s, P.hips.y * s, P.hips.z * s), k);
}
