// روبوت التنظيف — الإعدادات المشتركة بين شاشة الإعدادات (index.html) واللعبة (game.html).
// القوائم الافتراضية للهدايا، والتحميل والحفظ بالمتصفح (localStorage).

// ربط الهدايا: أولاً برقم الهدية بتيك توك (giftId — ما يتكرر)، وبعدها بالاسم العربي/الإنجليزي.
// ليش الرقم؟ تيك توك يسمّي «قلبي بين يديك» (5660) و«قلب وأيادي» (5924) بنفس الاسم الإنجليزي «Hand Heart».
// الأرقام والصور من قائمة هدايا تيك توك العامة (نفس مصدر كتالوج فيرو veyro-server/platforms/tiktok/gift-catalog.js).
// img: صورة الهدية الرسمية (gifts/*.webp).
export const DEF_SABOTAGE = [
  { id: 'tiktok', ids: [5269], label: 'تيك توك', amount: 1000, img: 'tiktok', names: ['TikTok', 'تيك توك'] },
  { id: 'hand-hearts', ids: [5924], label: 'قلب وأيادي', amount: 20000, img: 'hand-hearts', names: ['قلب وأيادي', 'قلب وايادي', 'Hand Hearts'] },
  { id: 'money-gun', ids: [7168], label: 'بندقية المال', amount: 50000, img: 'money-gun', names: ['Money Gun', 'بندقية المال', 'بندق المال'] },
  { id: 'jellyfish', ids: [8972], label: 'قنديل البحر', amount: 100000, img: 'glowing-jellyfish', names: ['Glowing Jellyfish', 'قنديل البحر المتألق', 'Jellyfish', 'قنديل البحر', 'بنديل البحر'] },
  { id: 'future-encounter', ids: [10668], label: 'لقاء المستقبل', amount: 150000, img: 'future-encounter', names: ['Future Encounter', 'لقاء المستقبل'] },
];
export const giftImg = (g) => !g ? '' : g.img ? new URL('./gifts/' + g.img + '.webp', import.meta.url).href : g.url ? 'https://p16-webcast.tiktokcdn.com/img/' + g.url : '';

// المساعدين: الكمية بنفس وحدات العدّاد. الأسد ينظف المحل كامل.
export const DEF_HELP = [
  { id: 'rose', ids: [5655], label: 'وردة', amount: 1000, img: 'rose', shape: 'bot', names: ['Rose', 'وردة'] },
  { id: 'heart-in-your-hands', ids: [5660], label: 'قلبي بين يديك', amount: 30000, img: 'heart-in-your-hands', shape: 'mop', names: ['قلبي بين يديك', 'Heart In Your Hands', 'heart-in-your-hands-a', 'heart-in-your-hands-b'] },
  { id: 'giraffe', ids: [11491], label: 'زرافة', amount: 100000, img: 'giraffe', shape: 'scrubber', names: ['Giraffe', 'زرافة'] },
  { id: 'galaxy', ids: [11046], label: 'مجرة', amount: 100000, img: 'galaxy', shape: 'purple', names: ['Galaxy', 'مجرة'] },
  { id: 'diving-with-whales', ids: [6820], label: 'الغوص مع الحيتان', amount: 210000, img: 'whale-diving', shape: 'blue', names: ['Whale Diving', 'Diving with Whales', 'الغوص مع الحيتان'] },
  { id: 'lion', ids: [6369], label: 'أسد', amount: 'all', img: 'lion', shape: 'gold', names: ['Lion', 'أسد'] },
];

// -------------------------------------------------------------- الإعدادات (شاشة الإعدادات robo-settings.js)
// كل شي قابل للتعديل: رقم الوساخة، حجمها، هدايا التخريب والمساعدة وكمياتها، المتابعة واللايكات والمشاركة.
// تنحفظ بالمتصفح وتتطبق على طول. القوائم الافتراضية فوق (DEF_SABOTAGE / DEF_HELP).
export const CFG_KEY = 'robo-cleaner-settings';
const giftCfg = (g, kind) => ({ gid: g.ids[0], label: g.label, amount: g.amount, kind, img: g.img, names: g.names, shape: g.shape });
export function defaultCfg() {
  return { v: 1, map: 'supermarket', startCount: 1000000, coverage: 100, winWait: 45,
    gifts: [...DEF_SABOTAGE.map(g => giftCfg(g, 'bad')), ...DEF_HELP.map(g => giftCfg(g, 'good'))],
    follow: { on: true, kind: 'bad', amount: 1000 },
    likes: { on: true, kind: 'good', per: 100, amount: 1000 },
    share: { on: false, kind: 'good', amount: 1000 },
    other: { on: true, perCoin: 100 } };
}
export function loadCfg() {
  const d = defaultCfg(); let s = null;
  try { s = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (e) {}
  if (!s || s.v !== 1) return d;
  const pos = (v, def) => (Number.isFinite(+v) && +v > 0 ? +v : def);
  const kind = (k, def) => (k === 'bad' || k === 'good' ? k : def);
  const inter = (o, def) => Object.assign({}, def, o && { on: !!o.on, kind: kind(o.kind, def.kind), amount: pos(o.amount, def.amount) }, o && def.per ? { per: pos(o.per, def.per) } : null);
  d.startCount = pos(s.startCount, d.startCount); d.coverage = Math.max(10, Math.min(100, pos(s.coverage, 100))); d.winWait = Math.max(5, Math.min(600, Math.round(pos(s.winWait, 45))));
  if (Array.isArray(s.gifts)) d.gifts = s.gifts.filter(g => g && Number(g.gid) && g.label).map(g => ({ gid: Number(g.gid), label: String(g.label),
    amount: g.amount === 'all' && g.kind === 'good' ? 'all' : pos(g.amount, 1000), kind: kind(g.kind, 'good'), img: g.img ? String(g.img) : '', url: g.url ? String(g.url) : '',
    coins: Number(g.coins) || 0, names: Array.isArray(g.names) ? g.names.map(String) : [String(g.label)], shape: g.shape ? String(g.shape) : '' }));
  d.follow = inter(s.follow, d.follow); d.likes = inter(s.likes, d.likes); d.share = inter(s.share, d.share);
  d.other = { on: !(s.other && s.other.on === false), perCoin: pos(s.other && s.other.perCoin, 100) };
  if (typeof s.map === 'string') d.map = s.map;
  return d;
}
export function saveCfg(cfg) { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {} }
// الخرائط: الحين ماب وحد (السوبر ماركت)، والباقي «قريباً» بشاشة الإعدادات
export const MAPS = [{ id: 'supermarket', name: 'السوبر ماركت', sub: 'محل كبير 72×48 م، 12 رف وثلاجات وكاشيرات', img: 'maps/supermarket.jpg' }];
