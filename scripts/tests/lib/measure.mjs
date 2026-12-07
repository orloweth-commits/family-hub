// Measuring a page as drawn, for the advisory audit (a11y.mjs) and for any suite that reads words by their letters (holiday.mjs).
//
// Two halves:
//   * the in-page measuring (SETUP, MEASURE, RINGS, MOTION, SHIFTS, HIDE_TEXT, HOLD): each function is serialised into the page and runs
//     across every shadow root, so each must stand alone apart from the shared helpers SETUP leaves on window.__A;
//   * the Node side: a small PNG reader and WCAG contrast (png, contrastOf, strip), and the letters helper (lettersOf, pictureLeft) that reads
//     a text's contrast from the pixels its own letters change, never from a box or a declared colour.
// Units: getBoundingClientRect() is SCREEN px (after the card's CSS zoom); offsetWidth and computed lengths are the CARD's own px.
// Nothing here plays a sound, calls a service or names anyone: it reads the preview's sample family only.
import zlib from 'node:zlib';

/** Helpers left on window.__A (run once per page, before PRE). */
export function SETUP() {
  const A = (window.__A = { els: [], cls: window.__A?.cls ?? [] });
  A.deep = (sel, root = document) => { const out = []; const walk = (r) => { r.querySelectorAll(sel).forEach((e) => out.push(e)); r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(root); return out; };
  window.deep = A.deep; window.card = () => document.querySelector('family-hub-card');
  window.tap = (sel, n = 0) => { const e = typeof sel === 'string' ? A.deep(sel)[n] : sel; if (!e) throw new Error('nothing matches ' + sel + ' [' + n + ']'); e.click(); return e; };
  window.byText = (re, sel = 'button,[role=button],[role=tab],[data-act]') => { const e = A.deep(sel).find((x) => x.getBoundingClientRect().width > 0 && re.test(((x.getAttribute('aria-label') || '') + ' ' + x.textContent).trim())) ?? A.deep(sel).find((x) => re.test(x.textContent.trim())); if (!e) throw new Error('no control reads ' + re); return e; };
  /** inside one component's own shadow root: inside('fh-groceries', 'button.item') */
  window.inside = (tag, sel) => { const h = A.deep(tag)[0]; if (!h?.shadowRoot) throw new Error('no ' + tag + ' on the page'); return A.deep(sel, h.shadowRoot).filter((e) => e.getBoundingClientRect().width > 0); };
  window.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.setCfg = (o) => { const c = window.card(); c.setConfig({ ...c._config, ...o }); c.hass = { ...c.hass }; };
  window.setStates = (f) => { const c = window.card(), h = c.hass; for (const id of Object.keys(h.states)) h.states[id] = f(id, h.states[id]); c.hass = { ...h }; };
  A.upd = async () => { await Promise.race([Promise.all(A.deep('img').filter((i) => !i.complete).map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))), new Promise((r) => setTimeout(r, 800))]); for (let i = 0; i < 3; i++) { const all = A.deep('*').filter((e) => e.updateComplete); await Promise.race([Promise.all(all.map((e) => e.updateComplete.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]); } };
  A.parentOf = (e) => e.assignedSlot ?? e.parentElement ?? (e.parentNode instanceof ShadowRoot ? e.parentNode.host : null);
  const STATE = new Set(['glass', 'tap', 'fade', 'scrolly', 'on', 'off', 'done', 'now', 'today', 'hot', 'past', 'next', 'locked', 'shimmer', 'playing', 'sel', 'out', 'open', 'active', 'busy', 'in', 'show']);
  /** component + element + its lasting classes (+ data-act): no numbers, so one signature across screens and looks */
  A.nm = (e) => { if (!e || e.nodeType !== 1) return '?'; const host = e.getRootNode().host; const cls = String(e.className?.baseVal ?? e.className ?? '').trim().split(/\s+/).filter((c) => c && !STATE.has(c) && !/\d{3,}/.test(c)).slice(0, 3).join('.');
    return `${host ? host.localName.replace('family-hub-card', 'card') : 'page'} ${e.localName}${cls ? '.' + cls : ''}${e.dataset?.act ? `[${e.dataset.act}]` : ''}${e.dataset?.nav ? `[nav:${e.dataset.nav}]` : ''}${e.getAttribute?.('role') && !['button'].includes(e.getAttribute('role')) ? `(${e.getAttribute('role')})` : ''}`; };
  A.ref = (e) => { let i = A.els.indexOf(e); if (i < 0) { i = A.els.length; A.els.push(e); } return i; };
  A.label = (e) => ((e.getAttribute?.('aria-label') || '') || (e.textContent || '').trim() || e.getAttribute?.('title') || e.getAttribute?.('placeholder') || e.value || '').replace(/\s+/g, ' ').slice(0, 60);
  A.hit = (x, y) => { let e = document.elementFromPoint(x, y); while (e?.shadowRoot) { const d = e.shadowRoot.elementFromPoint(x, y); if (!d || d === e) break; e = d; } return e; };
  A.contains = (a, b) => { for (let x = b; x; x = A.parentOf(x)) if (x === a) return true; return false; };
  A.box = (el, on) => { document.getElementById('__audit_box')?.remove(); if (!on || !el) return null; const r = el.getBoundingClientRect(); const d = document.createElement('div'); d.id = '__audit_box';
    d.style.cssText = `position:fixed;left:${r.left - 3}px;top:${r.top - 3}px;width:${Math.max(4, r.width)}px;height:${Math.max(4, r.height)}px;border:3px solid #ff0033;box-shadow:0 0 0 1px #fff;z-index:2147483647;pointer-events:none;box-sizing:content-box`; document.body.appendChild(d);
    return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  return true;
}

/** Checks 1, 3, 4, 5, 6, 7, 9 and the list of texts and fields for the pixel work (check 8). */
export function MEASURE(opt) {
  const A = window.__A, { parentOf, nm, ref, label } = A, VW = innerWidth, VH = innerHeight, out = [];
  const card = document.querySelector('family-hub-card'), fh = card.shadowRoot.querySelector('.fh') ?? card;
  const csC = new Map(), rC = new Map(), shC = new Map(), chC = new Map();
  const css = (e) => { let s = csC.get(e); if (!s) csC.set(e, (s = getComputedStyle(e))); return s; };
  const rect = (e) => { let r = rC.get(e); if (!r) rC.set(e, (r = e.getBoundingClientRect())); return r; };
  const zoomOf = (e) => { const r = rect(e); return e.offsetWidth ? r.width / e.offsetWidth : (Number(css(fh).zoom) || 1); };
  const Z = Number(css(fh).zoom) || (fh.offsetWidth ? rect(fh).width / fh.offsetWidth : 1);
  const shown = (e) => { if (shC.has(e)) return shC.get(e); let v = true; const cs = css(e); if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) < 0.05 || e.hasAttribute?.('inert')) v = false; else { const p = parentOf(e); if (p) v = shown(p); } shC.set(e, v); return v; };
  const R = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
  const rd = (n) => Math.round(n * 10) / 10;
  const arr = (r) => [rd(r.l ?? r.left), rd(r.t ?? r.top), rd((r.r ?? r.right) - (r.l ?? r.left)), rd((r.b ?? r.bottom) - (r.t ?? r.top))];
  const padBox = (x) => { const r = rect(x), z = x.offsetWidth ? r.width / x.offsetWidth : Z; const l = r.left + x.clientLeft * z, t = r.top + x.clientTop * z; return x.clientWidth || x.clientHeight ? { l, t, r: l + x.clientWidth * z, b: t + x.clientHeight * z, z } : { ...R(r), z }; };
  /** the ancestors that clip this element, nearest first (an absolutely placed box is not clipped by a static ancestor between it and its containing block) */
  const chain = (e) => { if (chC.has(e)) return chC.get(e); const list = []; let pos = css(e).position;
    for (let x = parentOf(e); x; x = parentOf(x)) { const cs = css(x); if (cs.display === 'contents') continue;
      const cb = cs.transform !== 'none' || cs.filter !== 'none' || cs.perspective !== 'none' || /paint|layout|strict|content/.test(cs.contain) || (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none') || /transform|filter/.test(cs.willChange);
      if (pos === 'fixed' && !cb) continue;
      if (pos === 'absolute' && cs.position === 'static' && !cb) continue;
      const kx = /hidden|clip/.test(cs.overflowX) ? 'hard' : /auto|scroll/.test(cs.overflowX) ? 'scroll' : '', ky = /hidden|clip/.test(cs.overflowY) ? 'hard' : /auto|scroll/.test(cs.overflowY) ? 'scroll' : '';
      if (kx || ky) list.push({ el: x, kx, ky, b: padBox(x) });
      pos = cs.position; }
    chC.set(e, list); return list; };
  /** what can be seen of a box: cut by every clipping ancestor (not by the screen) */
  const seen = (e, r0) => { let r = r0 ?? R(rect(e)); for (const a of chain(e)) { if (a.kx) { r = { ...r, l: Math.max(r.l, a.b.l), r: Math.min(r.r, a.b.r) }; } if (a.ky) { r = { ...r, t: Math.max(r.t, a.b.t), b: Math.min(r.b, a.b.b) }; } if (r.r - r.l <= 0.5 || r.b - r.t <= 0.5) return null; } return r; };
  const onScreen = (r) => r && r.r > 1 && r.b > 1 && r.l < VW - 1 && r.t < VH - 1;
  const all = []; const walkAll = (root) => { for (const e of root.querySelectorAll('*')) { all.push(e); if (e.shadowRoot) walkAll(e.shadowRoot); } }; walkAll(document.body);
  const add = (check, kind, el, extra = {}) => { out.push({ check, kind, sig: `${check}|${kind}|${extra.sigOf ?? nm(el)}`, el: ref(el), text: extra.text ?? label(el), rect: arr(rect(el)), ...extra, sigOf: undefined }); };

  /** turned on purpose (a note pinned a little crooked): its outline is not its edge */
  const turned0 = (e) => { for (let x = e, d = 0; x && d < 4; x = parentOf(x), d++) { const cs = css(x); if ((cs.rotate && cs.rotate !== 'none') || /matrix\((?!1, 0, 0, 1,)/.test(cs.transform)) return true; } return false; };
  const se0 = document.scrollingElement, pageDown = se0 ? Math.max(0, se0.scrollHeight - VH - se0.scrollTop) : 0, pageUp = se0 ? se0.scrollTop : 0;
  /** how far a box can still be moved up (or down) the screen by scrolling: every scroller above it and the page itself */
  const room = (e, up) => { let n = up ? pageDown : pageUp; for (const a of chain(e)) if (a.ky === 'scroll') n += (up ? a.el.scrollHeight - a.el.clientHeight - a.el.scrollTop : a.el.scrollTop) * a.b.z; return n; };
  /* ---- the controls ---- */
  const CTRL = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=switch], [role=checkbox], [role=slider], [role=link], [role=option], [tabindex]:not([tabindex="-1"]), [data-act], [data-nav]';
  const controls = all.filter((e) => e.matches(CTRL) && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && shown(e) && rect(e).width > 1 && rect(e).height > 1 && css(e).pointerEvents !== 'none' && !e.closest('#fake-notch, #fake-home, #__audit_box'));
  const youngest = !!opt.kid2;
  const state = new Map(); // control -> { vis, status }
  for (const c of controls) {
    let r = R(rect(c)), status = 'in', worst = null;
    for (const a of chain(c)) {
      for (const ax of ['x', 'y']) { const k = ax === 'x' ? a.kx : a.ky; if (!k) continue;
        const lo = ax === 'x' ? a.b.l - r.l : a.b.t - r.t, hi = ax === 'x' ? r.r - a.b.r : r.b - a.b.b, size = ax === 'x' ? r.r - r.l : r.b - r.t;
        if (k === 'hard') { const over = Math.max(lo, hi); if (over > 1.5) { const whole = over >= size - 0.5; if (!worst || over > worst.over) worst = { over, whole, by: a.el, ax, how: 'overflow hidden' }; if (whole) status = 'gone'; } }
        else { const max = ax === 'x' ? a.el.scrollWidth - a.el.clientWidth : a.el.scrollHeight - a.el.clientHeight, cur = ax === 'x' ? a.el.scrollLeft : a.el.scrollTop;
          if (hi > 1.5 && hi / a.b.z > max - cur + 1.5) { const over = hi - (max - cur) * a.b.z; if (!worst || over > worst.over) worst = { over, whole: over >= size - 0.5, by: a.el, ax, how: 'a scroller that cannot scroll far enough' }; }
          if (lo > 1.5 && lo / a.b.z > cur + 1.5) { const over = lo - cur * a.b.z; if (!worst || over > worst.over) worst = { over, whole: over >= size - 0.5, by: a.el, ax, how: 'a scroller that cannot scroll back far enough' }; }
          if ((lo > 1.5 || hi > 1.5) && status === 'in') status = Math.max(lo, hi) >= size - 0.5 ? 'scrolled-out' : 'scrolled-part'; } }
      if (a.kx) { r.l = Math.max(r.l, a.b.l); r.r = Math.min(r.r, a.b.r); } if (a.ky) { r.t = Math.max(r.t, a.b.t); r.b = Math.min(r.b, a.b.b); }
      if (r.r - r.l <= 0.5 || r.b - r.t <= 0.5) { if (status === 'in') status = 'gone'; break; } }
    const vis = r.r - r.l > 0.5 && r.b - r.t > 0.5 ? r : null;
    state.set(c, { vis, status });
    // CHECK 1: clipped control (one wholly hidden behind a clip and marked hidden to assistive tech is closed on purpose, not clipped)
    if (worst && !(worst.whole && (c.closest('[aria-hidden="true"]') || c.tabIndex < 0)) && !(turned0(c) && worst.over < 8)) add('1-clipped-control', worst.whole ? 'wholly' : 'partly', c, { m: { overPx: rd(worst.over), axis: worst.ax, by: nm(worst.by), how: worst.how }, sigOf: `${nm(c)} < ${nm(worst.by)}` });
  }

  /* ---- CHECK 3: tiny scroller ---- */
  for (const e of all) { const cs = css(e); if (!/(auto|scroll)/.test(cs.overflowX + cs.overflowY) || !shown(e)) continue; const r = rect(e); if (r.width < 2 || r.height < 2) continue;
    const sy = e.scrollHeight - e.clientHeight, sx = e.scrollWidth - e.clientWidth;
    if (/(auto|scroll)/.test(cs.overflowY) && sy > 1 && r.height < 100) add('3-tiny-scroller', 'down', e, { m: { screenPx: rd(r.height), cardPx: e.clientHeight, more: sy } });
    if (/(auto|scroll)/.test(cs.overflowX) && sx > 1 && r.width < 100) add('3-tiny-scroller', 'sideways', e, { m: { screenPx: rd(r.width), cardPx: e.clientWidth, more: sx } }); }

  /* ---- CHECK 4: covered control ---- */
  const bigLayer = (h, c) => { for (let x = h; x && x !== card; x = parentOf(x)) { if (A.contains(x, c)) return null; const p = css(x).position; if (p === 'fixed' || p === 'absolute') { const r = rect(x); if (r.width * r.height >= VW * VH * 0.8) return x; } } return null; };
  let underModal = 0;
  for (const c of controls) { const s = state.get(c); if (!s.vis || s.status === 'gone' || s.status === 'scrolled-out') continue;
    const v = { l: Math.max(s.vis.l, 0), t: Math.max(s.vis.t, 0), r: Math.min(s.vis.r, VW), b: Math.min(s.vis.b, VH) }; if (v.r - v.l < 2 || v.b - v.t < 2) continue;
    const x = (v.l + v.r) / 2, y = (v.t + v.b) / 2, h = A.hit(x, y);
    if (!h || h === c || A.contains(c, h) || A.contains(h, c)) continue;
    // a label for the control, or the control inside a label
    if (h.closest?.('label')?.contains(c) || (c.id && h.closest?.(`label[for="${c.id}"]`))) continue;
    // a smaller control sitting on a bigger one on purpose (a tick box on a note that opens when tapped elsewhere)
    { let hc = null; for (let q = h; q && q !== card; q = parentOf(q)) if (controls.includes(q)) { hc = q; break; } if (hc) { const a2 = rect(hc), b2 = rect(c); if (a2.left >= b2.left - 2 && a2.right <= b2.right + 2 && a2.top >= b2.top - 2 && a2.bottom <= b2.bottom + 2 && a2.width * a2.height < b2.width * b2.height * 0.6) { s.onTop = true; continue; } } }
    if (bigLayer(h, c)) { underModal++; s.under = true; continue; }
    // under an open sheet, dialog, popover or the on-screen keys (whichever component owns it): what is beneath is meant to be out of reach
    { let over = null; for (let q = h; q && q !== card; q = parentOf(q)) { if (A.contains(q, c)) break; const p = css(q).position; const r2 = rect(q);
        if (q.matches?.('[role=dialog], [role=alertdialog], [aria-modal=true], .sheet, .scrim, .tray, .keys, .kb, .pop, .roompop, .month') || ((p === 'fixed' || p === 'absolute') && r2.width * r2.height >= VW * VH * 0.12)) { over = q; break; } }
      if (over) { underModal++; s.under = true; continue; } }
    // under a bar that stays put (the dock, a sticky heading) while the page or a list scrolls: fine if scrolling brings it clear
    let bar = null; for (let q = h; q && q !== card; q = parentOf(q)) { const p = css(q).position; if (p === 'fixed' || p === 'sticky') { bar = q; break; } }
    if (bar && !A.contains(bar, c)) { const br = rect(bar), low = br.top > VH / 2, need = low ? v.b - br.top : br.bottom - v.t, have = room(c, low); if (have >= need - 1) { s.underBar = true; continue; }
      add('4-covered-control', 'under a fixed bar and cannot be scrolled clear', c, { m: { by: nm(bar), needPx: rd(need), scrollLeftPx: rd(have), at: [rd(x), rd(y)] }, sigOf: `${nm(c)} under ${nm(bar)}` }); continue; }
    add('4-covered-control', 'centre covered', c, { m: { by: nm(h), byText: label(h).slice(0, 30), at: [rd(x), rd(y)] }, sigOf: `${nm(c)} under ${nm(h)}` }); }

  /* ---- CHECK 5: past the edge ---- */
  const past = new Set();
  const meaningful = (e) => e.matches('img, svg, canvas, video, input, button, textarea, select') || [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) || (() => { const cs = css(e); return cs.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) || parseFloat(cs.borderTopWidth) > 0; })();
  for (const e of all) { const r = rect(e); if (r.width < 2 || r.height < 2) continue; if (!(r.right > VW + 1.5 || r.bottom > VH + 1.5 || r.left < -1.5 || r.top < -1.5)) continue;
    if (!shown(e) || e.closest('fh-ambient, #fake-notch, #fake-home, #__audit_box') || e === card || e === fh || e.localName === 'fh-ambient') continue;
    const v = seen(e); if (!v) continue; const pageScrolls = se0 && se0.scrollHeight > VH + 1; const over = Math.max(v.r - VW, pageScrolls ? 0 : v.b - VH, -v.l, pageScrolls ? 0 : -v.t); if (over <= 1.5) continue;
    // wholly off the screen: parked there on purpose (a sheet waiting to slide in); partly off is the fault
    const whole = v.l >= VW - 1 || v.t >= VH - 1 || v.r <= 1 || v.b <= 1;
    past.add(e); if (past.has(parentOf(e))) continue; // the outermost box only
    const cs = css(e); const deco = cs.pointerEvents === 'none' && !e.textContent.trim();
    if (!meaningful(e) && !e.querySelector?.('button, input')) continue;
    add('5-past-the-edge', whole ? 'wholly off screen' : deco ? 'decoration past the edge' : 'past the edge', e, { m: { overPx: rd(over), side: v.r - VW === over ? 'right' : v.b - VH === over ? 'bottom' : -v.l === over ? 'left' : 'top', position: cs.position } }); }
  const se = document.scrollingElement; if (se && se.scrollWidth > VW + 1) out.push({ check: '5-past-the-edge', kind: 'document scrolls sideways', sig: '5-past-the-edge|document scrolls sideways|page', el: ref(card), text: '', rect: [0, 0, VW, VH], m: { scrollWidth: se.scrollWidth, viewport: VW } });
  if (se && se.scrollHeight > VH + 1 && VW >= 600) out.push({ check: '5-past-the-edge', kind: 'document scrolls down', sig: '5-past-the-edge|document scrolls down|page', el: ref(card), text: '', rect: [0, 0, VW, VH], m: { scrollHeight: se.scrollHeight, viewport: VH } });
  if (fh.scrollWidth > fh.clientWidth + 1) out.push({ check: '5-past-the-edge', kind: 'card wider than itself', sig: '5-past-the-edge|card wider than itself|card .fh', el: ref(fh), text: '', rect: arr(rect(fh)), m: { scrollWidth: fh.scrollWidth, clientWidth: fh.clientWidth } });

  /* ---- CHECK 7: touch targets (screen px) ---- */
  const tgt = controls.filter((c) => { const s = state.get(c); return s.vis && s.status !== 'gone'; });
  for (const c of tgt) { const r = rect(c), inKid = youngest && (c.getRootNode().host?.localName === 'fh-kid' || !!c.closest?.('fh-kid')); const T = inKid ? 72 : 44;
    if (r.width >= T - 0.5 && r.height >= T - 0.5) continue;
    const cs = css(c), inline = c.localName === 'a' && cs.display === 'inline';
    // WCAG 2.2 SC 2.5.8: 24 by 24, or a 24 px circle on its centre that touches no other target (nor another small target's circle)
    let meets = r.width >= 23.5 && r.height >= 23.5; let spacing = false;
    if (!meets && !inline) { const cx = r.left + r.width / 2, cy = r.top + r.height / 2; spacing = true;
      for (const o of tgt) { if (o === c || A.contains(o, c) || A.contains(c, o)) continue; const q = rect(o); const dx = Math.max(q.left - cx, 0, cx - q.right), dy = Math.max(q.top - cy, 0, cy - q.bottom); if (Math.hypot(dx, dy) < 12) { spacing = false; break; }
        if (q.width < 24 || q.height < 24) { if (Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy) < 24) { spacing = false; break; } } } }
    const ok258 = meets || spacing || inline;
    // a small control whose whole parent is itself a control of the right size is the parent's picture, not a second target
    const holder = (() => { for (let x = parentOf(c); x && x !== card; x = parentOf(x)) if (controls.includes(x)) return x; return null; })();
    add('7-touch-target', `${inKid ? 'below 72 (the youngest)' : 'below 44'}${ok258 ? (inKid ? '' : ', meets 2.5.8') : ', fails 2.5.8 too'}${inline ? ' (inline link)' : ''}`, c, { m: { screen: [rd(r.width), rd(r.height)], card: [c.offsetWidth, c.offsetHeight], zoom: rd(zoomOf(c) * 100) / 100, need: T, by258: meets ? 'size' : spacing ? 'spacing' : inline ? 'inline' : 'no', insideControl: holder ? nm(holder) : undefined, scrolledOut: state.get(c).status !== 'in' || undefined } }); }

  /* ---- the words: CHECK 6 (overflow / tight), CHECK 9 (type scale), and the list for CHECK 8 ---- */
  const texts = [], svgTexts = [];
  const walkT = (root) => { const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while ((n = tw.nextNode())) { if (n.nodeType === 1) { if (n.shadowRoot) walkT(n.shadowRoot); continue; } if (!n.nodeValue.trim().length || !n.parentElement) continue; const p = n.parentElement; if (p.closest('style, script, #fake-notch, #fake-home, title, desc')) continue; (p.closest('svg') ? svgTexts : texts).push(n); } };
  walkT(card.shadowRoot);
  const alpha = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c && c !== 'transparent' ? 1 : 0; const p = m[1].split(/[,/ ]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  const edge = (cs, s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none' && alpha(cs[`border${s}Color`]) > 0.1;
  const isBox = (e, cs) => !e.matches('h1, h2, h3') && (e.matches('.card, .sheet, input, button, textarea') || alpha(cs.backgroundColor) > 0.06 || cs.backgroundImage !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].every((s) => edge(cs, s)) || (cs.boxShadow !== 'none' && !/^rgba?\([^)]*\) 0px 0px 0px 0px$/.test(cs.boxShadow)));
  const turned = (e) => { for (let x = e, d = 0; x && d < 4; x = parentOf(x), d++) { const cs = css(x); if ((cs.rotate && cs.rotate !== 'none') || /matrix\((?!1, 0, 0, 1,)/.test(cs.transform)) return true; } return false; };
  const TOKENS = [13, 15, 17, 20, 26, 32, 44, 50, 64, 72, 88];
  const sizes = new Map(), svgSizes = new Map(), pix = [], seenK = new Set(); let fadedN = 0;
  let fsRatio = null;
  for (const t of texts) {
    const el = t.parentElement; if (!shown(el)) continue;
    const rg = document.createRange(); rg.selectNodeContents(t); const rects = [...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5); if (!rects.length) continue;
    const cs = css(el), fs = parseFloat(cs.fontSize) || 16, word = t.nodeValue.trim().replace(/\s+/g, ' ');
    const pict = /^[\p{Extended_Pictographic}\p{Emoji_Presentation}️‍\s]+$/u.test(word);
    // CHECK 9 (computed px is the card's own px)
    if (!TOKENS.some((k) => Math.abs(k - fs) <= 0.1)) { const k = String(rd(fs)); const s = sizes.get(k) ?? sizes.set(k, { n: 0, eg: [], el }).get(k); s.n++; const name = nm(el); if (s.eg.length < 4 && !s.eg.some((x) => x.where === name)) s.eg.push({ where: name, text: word.slice(0, 30), picture: pict || undefined }); }
    const ink = pict ? 0 : fs * Z * 0.12;
    const full = { l: Math.min(...rects.map((q) => q.left)), r: Math.max(...rects.map((q) => q.right)), t: Math.min(...rects.map((q) => q.top)), b: Math.max(...rects.map((q) => q.bottom)) };
    const tr = { l: full.l, r: full.r, t: full.t + ink, b: full.b - ink };
    // what clips it (itself included: its own overflow cuts its words)
    const ch = [...(/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY) ? [{ el, kx: /hidden|clip/.test(cs.overflowX) ? 'hard' : /auto|scroll/.test(cs.overflowX) ? 'scroll' : '', ky: /hidden|clip/.test(cs.overflowY) ? 'hard' : /auto|scroll/.test(cs.overflowY) ? 'scroll' : '', b: padBox(el) }] : []), ...chain(el)];
    let clip = { l: -1e5, t: -1e5, r: 1e5, b: 1e5 }; for (const a of ch) { if (a.kx) { clip.l = Math.max(clip.l, a.b.l); clip.r = Math.min(clip.r, a.b.r); } if (a.ky) { clip.t = Math.max(clip.t, a.b.t); clip.b = Math.min(clip.b, a.b.b); } }
    if (tr.r < clip.l + 1 || tr.l > clip.r - 1 || tr.b < clip.t + 1 || tr.t > clip.b - 1) continue; // out of sight inside a scroller or a closed panel
    if (tr.r < 0 || tr.l > VW || tr.b < 0 || tr.t > VH) continue;
    // CHECK 8's list: each line's visible part, with what is on top at its middle (words under a sheet's scrim are not judged)
    if (!pict) { const lines = rects.slice(0, 3).filter((q) => q.top >= Math.max(clip.t, 0) - 1 && q.bottom <= Math.min(clip.b, VH) + 1 /* a line cut by a fold is half a line */).map((q) => ({ l: Math.max(q.left, clip.l, 0), t: Math.max(q.top, clip.t, 0), r: Math.min(q.right, clip.r, VW), b: Math.min(q.bottom, clip.b, VH) })).filter((q) => q.r - q.l >= 3 && q.b - q.t >= 3);
      if (lines.length) { const q = lines[0], h = A.hit((q.l + q.r) / 2, (q.t + q.b) / 2); const top = !h || h === el || A.contains(el, h) || A.contains(h, el);
        const dis = !!el.closest('[disabled], [aria-disabled="true"]') || (() => { for (let x = el; x && x !== card; x = parentOf(x)) if (x.disabled || x.getAttribute?.('aria-disabled') === 'true') return true; return false; })();
        // words in a scroller's fade (the cue that there is more: a mask over its last 36 to 44 px) are fading on purpose
        let faded = false; for (let x = el; x && x !== card && !faded; x = parentOf(x)) { const mk = css(x).maskImage || css(x).webkitMaskImage; if (mk && mk !== 'none') { const b2 = rect(x); if (Math.min(q.t - b2.top, b2.bottom - q.b, q.l - b2.left, b2.right - q.r) < 48 * Z) faded = true; } }
        if (faded) fadedN++;
        if (top && !faded) pix.push({ el: ref(el), sig: nm(el), text: word.slice(0, 60), rects: lines.map((q2) => [Math.floor(q2.l), Math.floor(q2.t), Math.ceil(q2.r), Math.ceil(q2.b)]), fs: rd(fs), fsScreen: rd(fs * Z), weight: Number(cs.fontWeight) || 400, disabled: dis || undefined, css: cs.color, placeholder: undefined }); } }
    // CHECK 6
    const overX = Math.max(clip.l - full.l, full.r - clip.r), overY = Math.max(clip.t - tr.t, tr.b - clip.b);
    const dots = /…|\.\.\.$/.test(word);
    if (overX > 2 || overY > 3) { let said = dots, scrolls = false, by = null;
      for (let x = el; x; x = parentOf(x)) { const c2 = css(x); if (c2.textOverflow === 'ellipsis' || (c2.webkitLineClamp && c2.webkitLineClamp !== 'none')) said = true;
        if (/(auto|scroll|hidden|clip)/.test(c2.overflowX + c2.overflowY)) { const bb = padBox(x); if (full.r > bb.r + 2 || full.l < bb.l - 2 || tr.b > bb.b + 3 || tr.t < bb.t - 3) { by = x; scrolls = /(auto|scroll)/.test(c2.overflowX + c2.overflowY) || !!x.closest?.('.scrolly'); break; } } }
      if (by && !scrolls && !said) { const k = `cut|${nm(by)}`; if (!seenK.has(k + word)) { seenK.add(k + word); add('6-text', 'cut off with no "…"', el, { text: word.slice(0, 60), m: { overPx: rd(Math.max(overX, overY)), dir: overX > 2 ? 'sideways' : 'down', by: nm(by), fs }, sigOf: `${nm(el)} in ${nm(by)}` }); } }
      if (by) continue; }
    let box = null, bcs = null; for (let x = el; x && x !== card; x = parentOf(x)) { const c2 = css(x); if (c2.display === 'inline' && !x.matches('button, input')) continue; if (isBox(x, c2) && rect(x).width > 0) { box = x; bcs = c2; break; } }
    if (!box || turned(box)) continue;
    const b = rect(box); const c = { l: tr.l - b.left, r: b.right - tr.r, t: tr.t - b.top, b: b.bottom - tr.b };
    const scrollsY = /(auto|scroll)/.test(bcs.overflowY) && box.scrollHeight > box.clientHeight + 1, scrollsX = /(auto|scroll)/.test(bcs.overflowX) && box.scrollWidth > box.clientWidth + 1;
    if ((!scrollsX && Math.min(c.l, c.r) < -1) || (!scrollsY && Math.min(c.t, c.b) < -3)) { if (!dots) { const k = `out|${nm(box)}|${word}`; if (!seenK.has(k)) { seenK.add(k); add('6-text', 'reaches past its box', el, { text: word.slice(0, 60), m: { left: rd(c.l), right: rd(c.r), top: rd(c.t), bottom: rd(c.b), box: nm(box), fs }, sigOf: `${nm(el)} in ${nm(box)}` }); } } continue; }
    const visW = Math.min(tr.r, clip.r) - Math.max(tr.l, clip.l); if (visW < tr.r - tr.l - 1) continue; // partly behind a scroller's edge
    const one = rects.length === 1, small = b.height < 26;
    const MIN = 2, tightX = !scrollsX && (c.l < (word.length < 2 ? 1 : MIN) || (one && c.r < (word.length < 2 ? 1 : MIN))), tightY = !scrollsY && (c.t < (small ? 1 : MIN) || c.b < (small ? 1 : MIN));
    if (tightX || tightY) { const k = `tight|${nm(box)}|${word}`; if (!seenK.has(k)) { seenK.add(k); add('6-text', 'closer than 2 px to its box edge', el, { text: word.slice(0, 60), m: { left: rd(c.l), right: rd(c.r), top: rd(c.t), bottom: rd(c.b), box: nm(box), fs, side: tightX ? (c.l < c.r ? 'left' : 'right') : (c.t < c.b ? 'top' : 'bottom') }, sigOf: `${nm(el)} in ${nm(box)}` }); } }
  }
  for (const t of svgTexts) { const el = t.parentElement; if (!shown(el)) continue; const fs = parseFloat(css(el).fontSize) || 0; if (TOKENS.some((k) => Math.abs(k - fs) <= 0.1)) continue; const k = String(rd(fs)); const s = svgSizes.get(k) ?? svgSizes.set(k, { n: 0, eg: [] }).get(k); s.n++; if (s.eg.length < 2) s.eg.push({ where: nm(el), text: t.nodeValue.trim().slice(0, 20) }); }
  for (const [k, s] of sizes) out.push({ check: '9-font-size', kind: `${k} px is not a step of the scale`, sig: `9-font-size|${k}|${s.eg[0].where}`, el: ref(s.el), text: s.eg[0].text, rect: arr(rect(s.el)), m: { px: Number(k), count: s.n, examples: s.eg } });
  // typed words and placeholders are not text nodes: judged by the field's own box
  const fields = [];
  for (const c of controls) { const s = state.get(c); if (!s.vis || s.under || s.status !== 'in' || !onScreen(s.vis)) continue;
    const toggle = c.matches('[role=switch], [role=checkbox], input[type=checkbox], input[type=radio]');
    if (c.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]), textarea, select') || toggle) { const r = rect(c); if (r.width >= 12 && r.height >= 12 && !(toggle && r.width > 90 * Z) /* a whole row that acts as a tick box is not the box */) fields.push({ el: ref(c), sig: nm(c), text: label(c), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], value: (c.value || c.getAttribute('placeholder') || '').slice(0, 40), kind: toggle ? 'switch or tick box' : 'field' }); } }
  return { findings: out, pix, fields, meta: { zoom: Z, pageScrollsDown: se && se.scrollHeight > VH + 1 ? se.scrollHeight : undefined, controls: controls.length, texts: texts.length, underModal, fadedWords: fadedN, svgSizes: [...svgSizes].map(([k, s]) => ({ px: Number(k), n: s.n, eg: s.eg })), vw: VW, vh: VH } };
}

/** Check 2 (run last: focusing a field can bring the keys up). Expects a keyboard Tab to have been pressed, so :focus-visible applies. */
export function RINGS() {
  const A = window.__A, { parentOf, nm, ref, label } = A, VW = innerWidth, VH = innerHeight, out = [];
  const card = document.querySelector('family-hub-card'), fh = card.shadowRoot.querySelector('.fh') ?? card, Z = Number(getComputedStyle(fh).zoom) || 1;
  const rd = (n) => Math.round(n * 10) / 10;
  const all = []; const walkAll = (root) => { for (const e of root.querySelectorAll('*')) { all.push(e); if (e.shadowRoot) walkAll(e.shadowRoot); } }; walkAll(card.shadowRoot);
  const CTRL = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=switch], [role=checkbox], [role=slider], [role=link], [role=option], [tabindex]:not([tabindex="-1"]), [data-act], [data-nav]';
  const shown = (e) => { for (let x = e; x; x = parentOf(x)) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) < 0.05 || x.hasAttribute?.('inert')) return false; } return true; };
  const active = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a; };
  const chain = (e) => { const list = []; let pos = getComputedStyle(e).position;
    for (let x = parentOf(e); x; x = parentOf(x)) { const cs = getComputedStyle(x); if (cs.display === 'contents') continue;
      const cb = cs.transform !== 'none' || cs.filter !== 'none' || cs.perspective !== 'none' || /paint|layout|strict|content/.test(cs.contain) || (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none') || /transform|filter/.test(cs.willChange);
      if (pos === 'fixed' && !cb) continue; if (pos === 'absolute' && cs.position === 'static' && !cb) continue;
      const kx = /hidden|clip|auto|scroll/.test(cs.overflowX), ky = /hidden|clip|auto|scroll/.test(cs.overflowY);
      if (kx || ky) { const r = x.getBoundingClientRect(), z = x.offsetWidth ? r.width / x.offsetWidth : Z, l = r.left + x.clientLeft * z, t = r.top + x.clientTop * z; const sx = /auto|scroll/.test(cs.overflowX), sy = /auto|scroll/.test(cs.overflowY);
        // how far it can still scroll each way (screen px): a ring at a scroller's fold comes into view when the list scrolls
        list.push({ el: x, kx, ky, b: { l, t, r: l + x.clientWidth * z, b: t + x.clientHeight * z }, room: [sx ? x.scrollLeft * z : 0, sy ? x.scrollTop * z : 0, sx ? (x.scrollWidth - x.clientWidth - x.scrollLeft) * z : 0, sy ? (x.scrollHeight - x.clientHeight - x.scrollTop) * z : 0] }); }
      pos = cs.position; } return list; };
  const start = active(); let n = 0, noFocus = 0, assumedN = 0, noRing = 0; const seenSig = new Set();
  const was = active();
  for (const c of all) { if (!c.matches(CTRL) || c.disabled || c.closest('#fake-notch, #fake-home')) continue; const r = c.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > VH || r.right < 0 || r.left > VW) continue; if (!shown(c)) continue;
    const typing = c.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]), textarea, select, [contenteditable]');
    let ext = 5, assumed = true, style = '';
    if (!typing) { const before = getComputedStyle(c), b0 = { o: before.outlineStyle + before.outlineWidth + before.outlineColor, s: before.boxShadow, bc: before.borderTopColor, bg: before.backgroundColor };
      try { c.focus({ preventScroll: true }); } catch {}
      if (active() !== c) { noFocus++; continue; }
      const cs = getComputedStyle(c), ow = parseFloat(cs.outlineWidth) || 0, oo = parseFloat(cs.outlineOffset) || 0;
      if (cs.outlineStyle !== 'none' && ow > 0) { ext = Math.max(0, oo + ow); /* the ring's outer edge: a negative offset draws it inside the control */ assumed = false; style = `${cs.outlineStyle} ${ow}px ${cs.outlineColor}, offset ${oo}px`; }
      else if (cs.boxShadow !== b0.s && cs.boxShadow !== 'none') { // a ring drawn as a shadow: its spread
        const sp = [...cs.boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => Number(m[4]) + Number(m[3])); ext = Math.max(1, ...sp); assumed = false; style = 'box-shadow ' + cs.boxShadow.slice(0, 60); }
      else if (b0.o === cs.outlineStyle + cs.outlineWidth + cs.outlineColor && b0.bc === cs.borderTopColor && b0.bg === cs.backgroundColor) { noRing++; const sig = `2-focus-ring|no ring shown|${nm(c)}`; if (!seenSig.has(sig)) { seenSig.add(sig); out.push({ check: '2-focus-ring', kind: 'no ring shown when focused by keyboard', sig, el: ref(c), text: label(c), rect: [rd(r.left), rd(r.top), rd(r.width), rd(r.height)], m: { outline: cs.outlineStyle, note: 'outline, shadow, border and fill all unchanged by focus' } }); } }
    }
    if (assumed) assumedN++; n++;
    const e = ext * Z, ring = { l: r.left - e, t: r.top - e, r: r.right + e, b: r.bottom + e }; let cut = 0, by = null, side = '';
    const test = (lim, kx, ky, who, room = [0, 0, 0, 0]) => { const c2 = [kx && r.left >= lim.l - 0.5 ? lim.l - ring.l : 0, ky && r.top >= lim.t - 0.5 ? lim.t - ring.t : 0, kx && r.right <= lim.r + 0.5 ? ring.r - lim.r : 0, ky && r.bottom <= lim.b + 0.5 ? ring.b - lim.b : 0].map((v, i) => (v > 0 && room[i] >= v ? 0 : v)); const m = Math.max(...c2); if (m > cut) { cut = m; by = who; side = ['left', 'top', 'right', 'bottom'][c2.indexOf(m)]; } };
    for (const a of chain(c)) test(a.b, a.kx, a.ky, a.el, a.room);
    const se = document.scrollingElement; test({ l: 0, t: 0, r: VW, b: VH }, true, true, null, [0, se ? se.scrollTop : 0, 0, se ? Math.max(0, se.scrollHeight - VH - se.scrollTop) : 0]);
    let turned = false; for (let x = c, d = 0; x && d < 4; x = parentOf(x), d++) { const c3 = getComputedStyle(x); if ((c3.rotate && c3.rotate !== 'none') || /matrix\((?!1, 0, 0, 1,)/.test(c3.transform)) turned = true; }
    if (cut > (turned ? 3 : 0.75)) { const sig = `2-focus-ring|${by ? 'cut by an ancestor' : 'cut by the screen edge'}|${nm(c)}${by ? ' < ' + nm(by) : ''}`; if (!seenSig.has(sig)) { seenSig.add(sig); out.push({ check: '2-focus-ring', kind: by ? 'cut by an ancestor' : 'cut by the screen edge', sig, el: ref(c), text: label(c), rect: [rd(r.left), rd(r.top), rd(r.width), rd(r.height)], m: { cutPx: rd(cut), ringPx: rd(e), ringCardPx: rd(ext), side, lost: cut >= e - 0.5 ? 'the whole ring on that side' : 'part of it', by: by ? nm(by) : 'viewport', assumed: assumed || undefined, ring: style || '3 px ring + 2 px offset assumed' } }); } }
  }
  try { active()?.blur?.(); } catch {}
  return { findings: out, meta: { ringsTested: n, notFocusable: noFocus, ringAssumed: assumedN, noRing } };
}

/** Check 11: what is still moving. */
export function MOTION() {
  const A = window.__A, { nm, ref, label } = A; const seen = new Set(), list = [];
  const take = (a) => { if (seen.has(a)) return; seen.add(a); try { if (a.playState !== 'running') return; const ef = a.effect, t = ef?.getComputedTiming?.() ?? {}, el = ef?.target; if (!el) return; const cs = getComputedStyle(el); let vis = true; for (let x = el; x; x = A.parentOf(x)) { const c2 = getComputedStyle(x); if (c2.display === 'none') { vis = false; break; } }
    const props = [...new Set((ef.getKeyframes?.() ?? []).flatMap((k) => Object.keys(k)).filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)))];
    const r = el.getBoundingClientRect();
    list.push({ name: a.animationName || (a.transitionProperty ? 'transition:' + a.transitionProperty : a.id || 'script'), target: nm(el), pseudo: ef.pseudoElement || undefined, el: ref(el), text: label(el).slice(0, 40), infinite: t.iterations === Infinity, duration: Math.round(Number(t.duration) || 0), props, visible: vis && r.width > 0 && r.height > 0 && cs.visibility === 'visible', rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }); } catch {} };
  const walk = (r) => { try { r.getAnimations?.({ subtree: true }).forEach(take); } catch {} r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) { try { e.shadowRoot.getAnimations().forEach(take); } catch {} walk(e.shadowRoot); } }); };
  try { document.getAnimations().forEach(take); } catch {} walk(document);
  return list;
}

/** Check 12: the layout shifts seen so far (the observer is registered by an init script). The browser names no node inside a shadow root,
 *  so a shifted box is found again by its rectangle: the element at its middle whose own box is nearest in size. */
export function SHIFTS() {
  const A = window.__A, { nm, ref, parentOf } = A; const es = (window.__shifts ?? []).filter((e) => e.t > 600 && !e.input);
  const total = es.reduce((s, e) => s + e.v, 0); const nodes = new Map();
  const find = (s) => { if (s.n && s.n.nodeType === 1) return s.n; const cx = s.x + s.w / 2, cy = s.y + s.h / 2; if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return null; let best = null, err = Infinity;
    for (let e = A.hit(cx, cy), d = 0; e && d < 14; e = parentOf(e), d++) { const r = e.getBoundingClientRect(), k = Math.abs(r.width - s.w) + Math.abs(r.height - s.h) + Math.abs(r.left - s.x) + Math.abs(r.top - s.y); if (k < err) { err = k; best = e; } } return best; };
  for (const e of es) for (const s of e.src) { const el = find(s); if (!el) continue; const k = nm(el); const o = nodes.get(k) ?? nodes.set(k, { where: k, el, area: 0, n: 0, moved: 0, at: Math.round(e.t) }).get(k); o.n++; o.area = Math.max(o.area, s.w * s.h); o.moved = Math.max(o.moved, Math.round(Math.hypot(s.dx, s.dy))); }
  const top = [...nodes.values()].sort((a, b) => b.area - a.area).slice(0, 5);
  return { score: Math.round(total * 10000) / 10000, shifts: es.length, all: (window.__shifts ?? []).length, last: es.length ? Math.round(es[es.length - 1].t) : 0, nodes: top.map((o) => ({ where: o.where, el: ref(o.el), area: Math.round(o.area), moved: o.moved, times: o.n, at: o.at })) };
}

export const SHIFT_INIT = `(() => { window.__shifts = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__shifts.push({ t: e.startTime, v: e.value, input: e.hadRecentInput, src: (e.sources || []).slice(0, 6).map((s) => ({ n: s.node, x: s.currentRect.x, y: s.currentRect.y, w: s.currentRect.width, h: s.currentRect.height, dx: s.currentRect.x - s.previousRect.x, dy: s.currentRect.y - s.previousRect.y })) }); }).observe({ type: 'layout-shift', buffered: true }); } catch {} })();`;

/** Makes every word transparent, in the document and every shadow root (check 8's second picture). Returns how many sheets it adopted. */
export function HIDE_TEXT(on) {
  const A = window.__A; const roots = [document]; const walk = (r) => r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) { roots.push(e.shadowRoot); walk(e.shadowRoot); } }); walk(document);
  if (on) { const sh = (A.hide ??= (() => { const s = new CSSStyleSheet(); s.replaceSync('*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; text-decoration-color: transparent !important; transition: none !important; } ::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; }'); return s; })());
    for (const r of roots) if (!r.adoptedStyleSheets.includes(sh)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sh]; }
  else if (A.hide) for (const r of roots) r.adoptedStyleSheets = r.adoptedStyleSheets.filter((s) => s !== A.hide);
  return roots.length;
}

/** Holds every running animation still (and lets it go again), so two pictures taken one after the other differ only in the words. */
export function HOLD(on) {
  const A = window.__A; const seen = new Set(); const take = (a) => { if (seen.has(a)) return; seen.add(a); try { if (on && a.playState === 'running') { a.pause(); (A.held ??= []).push(a); } } catch {} };
  if (on) { A.held = []; const walk = (r) => { try { r.getAnimations?.().forEach(take); } catch {} r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; try { document.getAnimations().forEach(take); } catch {} walk(document);
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(A.held.length)))); }
  for (const a of A.held ?? []) { try { a.play(); } catch {} } A.held = []; return 0;
}

/* ---------------- pictures: a small PNG reader and WCAG contrast ---------------- */
export function png(buf) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) throw new Error('png: only 8-bit, not interlaced'); } else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break; p += 12 + len; }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!bpp) throw new Error('png: colour type ' + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.allocUnsafe(h * stride);
  for (let y = 0, ip = 0; y < h; y++) { const f = raw[ip++], o = y * stride, up = o - stride;
    if (f === 0) { raw.copy(out, o, ip, ip + stride); ip += stride; }
    else if (f === 1) { for (let x = 0; x < stride; x++, ip++) out[o + x] = (raw[ip] + (x >= bpp ? out[o + x - bpp] : 0)) & 255; }
    else if (f === 2) { for (let x = 0; x < stride; x++, ip++) out[o + x] = (raw[ip] + (y ? out[up + x] : 0)) & 255; }
    else if (f === 3) { for (let x = 0; x < stride; x++, ip++) out[o + x] = (raw[ip] + (((x >= bpp ? out[o + x - bpp] : 0) + (y ? out[up + x] : 0)) >> 1)) & 255; }
    else { for (let x = 0; x < stride; x++, ip++) { const a = x >= bpp ? out[o + x - bpp] : 0, b = y ? out[up + x] : 0, c = x >= bpp && y ? out[up + x - bpp] : 0, pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); out[o + x] = (raw[ip] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; } } }
  return { w, h, bpp, d: out };
}
export const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const cr = (a, b) => { const x = lum(...a), y = lum(...b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
export const median = (a) => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
/** one text: its colour as painted (the pixels that change most when the words are made transparent) against what is behind it */
export function contrastOf(A, B, rects) {
  const diffs = [], pa = [], pb = [], all = [[], [], []];
  for (const [l, t, r, b] of rects) for (let y = Math.max(0, t); y < Math.min(A.h, b); y++) for (let x = Math.max(0, l); x < Math.min(A.w, r); x++) { const i = (y * A.w + x) * A.bpp, j = (y * B.w + x) * B.bpp;
    all[0].push(B.d[j]); all[1].push(B.d[j + 1]); all[2].push(B.d[j + 2]);
    const d = Math.abs(A.d[i] - B.d[j]) + Math.abs(A.d[i + 1] - B.d[j + 1]) + Math.abs(A.d[i + 2] - B.d[j + 2]);
    if (d >= 18) { diffs.push(d); pa.push([A.d[i], A.d[i + 1], A.d[i + 2]]); pb.push([B.d[j], B.d[j + 1], B.d[j + 2]]); } }
  if (diffs.length < 6) return { unseen: true, maxDiff: diffs.length ? Math.max(...diffs) : 0, n: diffs.length };
  const sorted = Float64Array.from(diffs).sort(), max = sorted[sorted.length - 1], thr = Math.max(sorted[Math.floor(sorted.length * 0.9)], max * 0.85);
  const core = diffs.map((d, i) => (d >= thr ? i : -1)).filter((i) => i >= 0);
  const mean = (arr, k) => core.reduce((s, i) => s + arr[i][k], 0) / core.length;
  const text = [mean(pa, 0), mean(pa, 1), mean(pa, 2)], local = [mean(pb, 0), mean(pb, 1), mean(pb, 2)], med = [median(all[0]), median(all[1]), median(all[2])];
  const each = core.map((i) => cr(pa[i], pb[i])).sort((x, y) => x - y);
  return { text, bg: med, local, ratio: cr(text, med), ratioLocal: cr(text, local), ratioWorst: each[Math.floor(each.length * 0.1)], core: core.length, n: diffs.length };
}
export const strip = (P, x0, y0, x1, y1) => { const c = [[], [], []]; for (let y = Math.max(0, y0); y < Math.min(P.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(P.w, x1); x++) { const i = (y * P.w + x) * P.bpp; c[0].push(P.d[i]); c[1].push(P.d[i + 1]); c[2].push(P.d[i + 2]); } return c[0].length ? [median(c[0]), median(c[1]), median(c[2])] : null; };


/* ---------------- the letters helper: a text's contrast read from its own letters ---------------- */
// Each text is shot as drawn and again with its own words see-through and shadowless; the pixels that differ are its letters, and its
// contrast is its colour against the lightest tenth of the ground under those pixels (the darkest tenth for dark words), at set times of
// any endless animation (the lower kept). Moved here from holiday.mjs and made steady (backlog 185): until then its readings
// moved from run to run on the same page, because
//   * the geometry was read before the page had finished arriving (an entrance still under way put the line it measures from a few px off),
//   * and the page's own clock ran on between the two shots of a pair, so a tick or a redraw could fall between them.
//   * and the faint edges of the letters were counted as letters: where the text falls on the pixel grid moves them, and they read the ground
//     beside a letter as if it were under it.
// Now the page is held still first (its clock paused, every finite animation in every shadow root finished, every endless one held at the
// set time), then measured (two shots of a held page agreed 316 times in 316); and only the letters' solid core is read (the pixels whose change is
// at least the median change of its letters and at least 60% of the largest).
/** the card's luminance formula for the letters helper (sRGB, as WCAG 2.0 wrote it) */
const lumL = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
/** the two set times an endless animation is held at for a reading (the lower reading kept) */
export const TIMES = [3000, 11000];
/** hold the page still: its clock paused (no timer fires between two shots), every animation in the card's shadow roots finished or held at t */
export const holdStill = async (page, t) => {
  try { const now = await page.evaluate(() => Date.now()); await page.clock.pauseAt(now + 1); } catch { /* no clock installed: nothing to pause */ }
  await page.evaluate((t) => { const walk = (r) => { for (const a of r.getAnimations?.() ?? []) { const tm = a.effect?.getComputedTiming?.(); if (tm && tm.iterations !== Infinity) a.finish(); else { a.pause(); a.currentTime = t; } } for (const e of r.querySelectorAll('*')) if (e.shadowRoot) walk(e.shadowRoot); }; walk(document.querySelector('family-hub-card').shadowRoot); }, t);
  await page.waitForTimeout(50); }; // (from Node: with the page's clock paused its own frames never come)
/** let it go again: the held animations play and the clock runs */
export const letGo = async (page) => {
  await page.evaluate(() => { const walk = (r) => { for (const a of r.getAnimations?.() ?? []) if (a.playState === 'paused') a.play(); for (const e of r.querySelectorAll('*')) if (e.shadowRoot) walk(e.shadowRoot); }; walk(document.querySelector('family-hub-card').shadowRoot); });
  try { await page.clock.resume(); } catch { /* no clock installed */ } };
const decode = (page, shots) => page.evaluate(async (shots) => { const out = [];
  for (const s of shots) { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()); const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); out.push({ w: im.width, d: [...x.getImageData(0, 0, im.width, im.height).data] }); }
  return out; }, shots);
const clipOf = (page, b, pad = 3) => { const v = page.viewportSize(); const x0 = Math.max(0, Math.floor(b.x - pad)), y0 = Math.max(0, Math.floor(b.y - pad)), x1 = Math.min(v.width, Math.ceil(b.x + b.w + pad)), y1 = Math.min(v.height, Math.ceil(b.y + b.h + pad)); return x1 - x0 < 1 || y1 - y0 < 1 ? null : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }; };
/** the texts with words of their own inside a box (emoji alone are not words), as page source taking the box */
export const LEAVES = `(c) => { const out = []; if (!c) return out; const walk = (e) => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
  if ([...e.childNodes].some((x) => x.nodeType === 3 && /[\\p{L}\\p{N}]/u.test(x.textContent))) out.push(e); for (const k of e.children) if (!(k instanceof SVGElement)) walk(k); }; walk(c); return out; }`;
/** page source: every text inside each element the selector finds in the card's shadow root */
export const inside = (sel) => `(r) => [...r.querySelectorAll('${sel}')].flatMap((c) => (${LEAVES})(c))`;
/** each text's contrast, by its letters: `find` is page source run with the card's shadow root that gives the texts */
export const lettersOf = async (page, find, { times = TIMES } = {}) => {
  const n = await page.evaluate(`(() => { window.__lt = (${find})(document.querySelector('family-hub-card').shadowRoot) ?? []; return window.__lt.length; })()`); const out = [];
  for (let i = 0; i < n; i++) {
    const info = await page.evaluate((i) => { const e = window.__lt[i], cs = getComputedStyle(e), b = e.getBoundingClientRect(), hit = document.querySelector('family-hub-card').shadowRoot.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      if (b.top < 0 || b.left < 0 || b.bottom > innerHeight || b.right > innerWidth || !(hit && (hit === e || e.contains(hit)))) e.scrollIntoView({ block: 'center', inline: 'nearest' });
      return { name: typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : e.tagName.toLowerCase(), text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 32), px: parseFloat(cs.fontSize), weight: Number(cs.fontWeight) || 400, color: cs.color }; }, i);
    if (!(info.px > 0)) { out.push({ ...info, skipped: true }); continue; }
    let worst = null;
    for (const t of times) {
      await holdStill(page, t);
      const b = await page.evaluate((i) => { const r = window.__lt[i].getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, i), clip = clipOf(page, b);
      if (!clip) { worst = { ratio: 0, why: 'off screen' }; break; }
      const a = (await page.screenshot({ clip })).toString('base64');
      await page.evaluate((i) => { const e = window.__lt[i]; const kids = [...e.querySelectorAll('*')].map((k) => [k, k.getAttribute('style'), getComputedStyle(k).textShadow]); window.__ltKeep = [[e, e.getAttribute('style')], ...kids.map(([k, s]) => [k, s])];
        e.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important');
        for (const [k, , sh] of kids) { k.style.setProperty('-webkit-text-fill-color', 'currentcolor', 'important'); k.style.setProperty('text-shadow', sh, 'important'); } }, i);
      const bb = (await page.screenshot({ clip })).toString('base64');
      await page.evaluate(() => { for (const [k, s] of window.__ltKeep) { if (s === null) k.removeAttribute('style'); else k.setAttribute('style', s); } });
      const [A, B] = await decode(page, [a, bb]); const under = [], diff = [];
      for (let p = 0; p < A.d.length; p += 4) { const d = Math.abs(A.d[p] - B.d[p]) + Math.abs(A.d[p + 1] - B.d[p + 1]) + Math.abs(A.d[p + 2] - B.d[p + 2]); if (d > 24) { under.push(lumL([B.d[p], B.d[p + 1], B.d[p + 2]])); diff.push(d); } }
      if (!under.length) { worst = { ratio: 0, why: 'covered or not drawn' }; break; }
      // the letters' solid core only: their faint edges move with where the text falls on the pixel grid (a sub-pixel scroll), and read the
      // ground beside a letter as if it were under it (Fridge door's day number read 4.0 or 11.7 on the same page; now 11.7 each time)
      const ds = [...diff].sort((p, q) => p - q), thr = Math.max(ds[ds.length >> 1], ds[ds.length - 1] * 0.6), ground = under.filter((_, j) => diff[j] >= thr);
      const cn = info.color.match(/[\d.]+/g).map(Number), tl = lumL(/^color\(srgb/.test(info.color) ? cn.map((v) => v * 255) : cn); ground.sort((p, q) => p - q); const k = Math.max(1, Math.round(ground.length / 10));
      const g = (tl > 0.4 ? ground.slice(-k) : ground.slice(0, k)).reduce((s, v) => s + v, 0) / k, r = (Math.max(tl, g) + 0.05) / (Math.min(tl, g) + 0.05);
      if (!worst || r < worst.ratio) worst = { ratio: Math.round(r * 100) / 100 };
    }
    out.push({ ...info, ...worst, need: info.px >= 24 || (info.px >= 19 && info.weight >= 700) ? 3 : 4.5 });
  }
  await letGo(page); await page.evaluate(() => { delete window.__lt; });
  return out; };
/** the texts under their need, for a line's message */
export const short = (res) => res.filter((x) => !x.skipped && !(x.ratio >= x.need)).map((x) => `${x.name} "${x.text}" ${x.ratio}${x.why ? ` ${x.why}` : ''} (needs ${x.need})`);
/** every reading, for a line's message */
export const all = (res) => res.filter((x) => !x.skipped).map((x) => `${x.text}=${x.ratio}`).join(' ');

/** A picture left as drawn under a shade: the rows of `sel` above its words (below the dates line on the holiday sheet) shot with and without
 *  the shade; the largest difference of a pixel row's mean lightness, relative (a row within 5% reads 0.05 or less). The page is held still
 *  before the words' line is measured: an entrance still under way had put that line on the shade's own edge (backlog 185). */
export const pictureLeft = async (page, sel, sheet = false, { at = TIMES[0] } = {}) => {
  const shade = sheet ? ['.holsheet > .holfg', '.holsheet > .holfg > :not(.holplan):not(.holfoot)', '.holsheet > .holfg > :not(.holplan):not(.holfoot) *'] : [`${sel} > :not(.holbg)`, `${sel} > :not(.holbg) *`];
  const off = `${shade.flatMap((s) => [s, `${s}::before`, `${s}::after`]).join(', ')} { background: none !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }`;
  await page.evaluate((sel) => document.querySelector('family-hub-card').shadowRoot.querySelector(sel).scrollIntoView({ block: 'center' }), sel);
  await holdStill(page, at);
  const geo = await page.evaluate(({ sel, sheet }) => { const r = document.querySelector('family-hub-card').shadowRoot, el = r.querySelector(sel);
    const st = document.createElement('style'); st.id = 'lt-words'; st.textContent = `${sel}, ${sel} * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }`; r.append(st);
    const b = el.getBoundingClientRect(), z = b.width / el.offsetWidth;
    const words = [...el.querySelectorAll('.holfg *')].filter((e) => [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())).map((e) => e.getBoundingClientRect());
    const edge = sheet ? r.querySelector('.holsheet .holdates').getBoundingClientRect().bottom + 16 * z : Math.min(...words.map((w) => w.top)) - 16 * z;
    return { x: b.x, y: b.y, w: b.width, h: b.height, edge }; }, { sel, sheet });
  const clip = clipOf(page, geo, 0);
  const a = (await page.screenshot({ clip })).toString('base64');
  await page.evaluate((css) => { const st = document.createElement('style'); st.id = 'lt-off'; st.textContent = css; document.querySelector('family-hub-card').shadowRoot.append(st); }, off);
  const b = (await page.screenshot({ clip })).toString('base64');
  await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; r.getElementById('lt-off')?.remove(); r.getElementById('lt-words')?.remove(); }); await letGo(page);
  const [A, B] = await decode(page, [a, b]); let worst = 0, rows = 0;
  for (let y = 0; y < clip.height; y++) { const sy = clip.y + y; if (sheet ? sy < geo.edge : sy > geo.edge) continue; rows++; let sa = 0, sb = 0;
    for (let x = 0; x < A.w; x++) { const p = (y * A.w + x) * 4; sa += lumL([A.d[p], A.d[p + 1], A.d[p + 2]]); sb += lumL([B.d[p], B.d[p + 1], B.d[p + 2]]); }
    worst = Math.max(worst, Math.abs(sa - sb) / Math.max(sb, 1e-6)); }
  return { worst: Math.round(worst * 1000) / 1000, rows }; };
