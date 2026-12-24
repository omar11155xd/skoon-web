// روبوت التنظيف — شرح تعليمي لأول مرة: يبرز كل خيار بالدور مع شرح مختصر، «التالي» ينقل للي بعده
// ما يرجع يطلع لو كمّل الشرح للآخر، أو لو أغلقه وهو حاط صح على «لا تعرض الشرح مرة ثانية»
export function runTour(key, steps, o = {}) {
  try { if (localStorage.getItem(key)) return false; } catch (e) { return false; }
  const find = (s) => { const e = typeof s.el === 'function' ? s.el() : document.querySelector(s.el); return e && e.getClientRects().length && !e.closest('[hidden]') ? e : null; };
  const list = steps.filter(find);
  if (!list.length) return false;
  const w = document.createElement('div'); w.className = 'rt'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'rtT');
  w.innerHTML = '<div class="rt-hole"></div><div class="rt-card"><small class="rt-n"></small><b class="rt-t" id="rtT"></b><p class="rt-p"></p><label class="rt-skip"><input type="checkbox">لا تعرض الشرح مرة ثانية</label><div class="rt-acts"><button type="button" class="rt-close">إغلاق</button><button type="button" class="rt-next">التالي</button></div></div>';
  document.body.appendChild(w);
  const q = (s) => w.querySelector(s), hole = q('.rt-hole'), card = q('.rt-card'), chk = q('.rt-skip input'), nextB = q('.rt-next');
  let i = 0, el = null;
  function place() {
    if (!el) return;
    const vw = innerWidth, vh = innerHeight, p = 6, r0 = el.getBoundingClientRect();
    const l = Math.max(4, r0.left - p), t = Math.max(4, r0.top - p), rr = Math.min(vw - 4, r0.right + p), b = Math.min(vh - 4, r0.bottom + p);
    Object.assign(hole.style, { left: l + 'px', top: t + 'px', width: Math.max(0, rr - l) + 'px', height: Math.max(0, b - t) + 'px' });
    const cw = card.offsetWidth, ch = card.offsetHeight, g = 10;
    const top = b + g + ch <= vh - 8 ? b + g : t - g - ch >= 8 ? t - g - ch : vh - ch - 8;
    card.style.left = Math.min(vw - cw - 8, Math.max(8, (l + rr) / 2 - cw / 2)) + 'px';
    card.style.top = Math.max(8, top) + 'px';
  }
  function show() {
    const s = list[i]; el = find(s);
    if (!el) return next();
    q('.rt-n').textContent = (i + 1) + ' / ' + list.length;
    q('.rt-t').textContent = s.title; q('.rt-p').textContent = typeof s.text === 'function' ? s.text() : s.text;
    nextB.textContent = i === list.length - 1 ? 'إنهاء' : 'التالي';
    try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
    place(); nextB.focus({ preventScroll: true });
  }
  function next() { i++; if (i >= list.length) end(true); else show(); }
  function end(all) {
    if (all || chk.checked) { try { localStorage.setItem(key, '1'); } catch (e) {} }
    w.remove(); removeEventListener('resize', place); removeEventListener('scroll', place, true); removeEventListener('keydown', keys, true);
    o.onEnd && o.onEnd(all);
  }
  // الكيبورد ما يوصل للعبة وقت الشرح، وEsc يغلقه
  function keys(e) { if (e.key === 'Tab') return; e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); end(false); } }
  nextB.onclick = next; q('.rt-close').onclick = () => end(false);
  addEventListener('resize', place); addEventListener('scroll', place, true); addEventListener('keydown', keys, true);
  o.onStart && o.onStart();
  show(); requestAnimationFrame(place);
  return true;
}
