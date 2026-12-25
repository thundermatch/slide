// Transisi slide
import { attr, num, bool, kids } from './xml.js';
import { reveal } from './mask.js';
const io = p => p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2, eo = p => 1 - (1 - p) ** 3;
export function parseTransition(el) {
  if (!el) return null; const k = kids(el).find(e => !/sndAc|extLst/.test(e.localName)); const d = [...el.attributes].find(a => a.localName === 'dur' && a.name !== 'dur');
  const o = { adv: num(el, 'advTm', null), click: bool(el, 'advClick', true), dur: d ? +d.value : { fast: 500, med: 750, slow: 1000 }[attr(el, 'spd', 'fast')], type: k ? k.localName : null, dir: attr(k, 'dir', ''), or: attr(k, 'orient', ''), thru: bool(k, 'thruBlk', false), sp: attr(k, 'spokes', '4'), prst: attr(k, 'prst', ''), invX: bool(k, 'invX', false), content: bool(k, 'isContent', false), inv: bool(k, 'isInverted', false) };
  if (o.type === 'prstTrans') o.type = o.prst; return o;
}
const raf = (dur, fn, ease, ab) => new Promise(r => { let t0 = null; const f = t => { if (ab.stop) return r(); if (t0 == null) t0 = t; const p = Math.min(1, (t - t0) / dur); fn(ease ? ease(p) : p, p); p < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
const V = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1], lu: [-1, -1], ru: [1, -1], ld: [-1, 1], rd: [1, 1] };
const div = (c, st) => { const e = document.createElement('div'); e.className = c; Object.assign(e.style, st); return e; };
// host mengandungi old & neu (elemen .sl); neu di atas
export async function transition(host, ov, nv, t, W, H, ab) {
  const o = ov.el, n = nv.el, O = o.style, N = n.style, D = t.dur, go = (f, e = io) => raf(D, f, e, ab), over = () => { O.zIndex = 2; };
  const clean = () => { for (const s of [O, N]) s.cssText = s.cssText.replace(/(^|;)\s*(transform|opacity|clip-path|z-index|filter|transform-origin|backface-visibility|visibility)[^;]*/g, '$1'); host.style.perspective = ''; host.style.transformStyle = ''; host.style.background = ''; host.querySelectorAll('.tx').forEach(e => e.remove()); };
  const mask = (name, d, inv) => go(p => { const s = reveal(name, inv ? 1 - p : p, W, H, d); (inv ? O : N).clipPath = s ? `path("${s}")` : 'inset(50%)'; });
  const d = V[t.dir] || V.l; let ty = t.type || 'cut'; if (ty === 'random') ty = 'fade';
  try {
    switch (ty) {
      case 'cut': break;
      case 'fade': if (t.thru) { host.style.background = '#000'; await go(p => { O.opacity = Math.max(0, 1 - 2 * p); N.opacity = Math.max(0, 2 * p - 1); }, null); } else { N.opacity = 0; await go(p => { N.opacity = p; }, null); } break;
      case 'wipe': { const m = { l: 'left', r: 'right', u: 'top', d: 'bottom' }[t.dir || 'l'], f = p => { const q = p * 112; N.webkitMaskImage = N.maskImage = `linear-gradient(to ${m},#000 ${q - 12}%,transparent ${q}%)`; }; f(0); await go(f); N.webkitMaskImage = N.maskImage = ''; break; }
      case 'push': case 'pan': case 'gallery': case 'conveyor': case 'ferris': { const g = /gallery|conveyor/.test(ty) ? 1.06 : 1, tilt = ty === 'ferris' ? 12 : 0; await go(p => { O.transform = `translate(${d[0] * p * W * g}px,${d[1] * p * H * g}px) rotate(${d[0] * p * tilt}deg)`; N.transform = `translate(${-d[0] * (1 - p) * W * g}px,${-d[1] * (1 - p) * H * g}px) rotate(${-d[0] * (1 - p) * tilt}deg)`; }); break; }
      case 'cover': await go(p => { N.transform = `translate(${-d[0] * (1 - p) * W}px,${-d[1] * (1 - p) * H}px)`; }, eo); break;
      case 'pull': over(); await go(p => { O.transform = `translate(${d[0] * p * W}px,${d[1] * p * H}px)`; }); break;
      case 'split': await mask('barn', (t.or === 'vert' ? 'vert' : 'horz') + (t.dir === 'in' ? 'in' : 'out')); break;
      case 'blinds': await mask('blinds', t.dir === 'vert' ? 'vertical' : 'horizontal'); break;
      case 'checker': await mask('checkerboard', t.dir === 'vert' ? 'down' : 'across'); break;
      case 'comb': case 'shred': await mask('blinds', t.dir === 'vert' ? 'vertical' : 'horizontal'); break;
      case 'circle': case 'diamond': case 'plus': await mask(ty, 'out'); break;
      case 'ripple': N.opacity = 0; await go(p => { N.opacity = Math.min(1, p * 2); const s = reveal('circle', p, W, H, 'out'); N.clipPath = s ? `path("${s}")` : 'inset(50%)'; }); break;
      case 'wedge': await mask('wedge', ''); break;
      case 'wheel': await mask('wheel', t.sp); break; case 'wheelReverse': await mask('wheel', t.sp + 'rev'); break;
      case 'zoom': t.dir === 'in' ? await mask('box', 'in') : await mask('box', 'out'); break;
      case 'strips': await mask('strips', ({ lu: 'upLeft', ru: 'upRight', ld: 'downLeft', rd: 'downRight' })[t.dir] || 'downLeft'); break;
      case 'dissolve': case 'glitter': case 'vortex': await mask('dissolve', ''); break;
      case 'randomBar': await mask('randombar', t.dir === 'vert' ? 'vertical' : 'horizontal'); break;
      case 'newsflash': await go(p => { N.transform = `scale(${Math.max(.01, p)}) rotate(${(1 - p) * 720}deg)`; }); break;
      case 'flash': host.style.background = '#fff'; await go(p => { O.opacity = p < .3 ? 1 - p / .3 : 0; N.opacity = p < .3 ? 0 : (p - .3) / .7; }, null); break;
      case 'warp': case 'flythrough': { const out = t.dir === 'out'; await go(p => { O.transform = `scale(${out ? 1 - .5 * p : 1 + p})`; O.opacity = 1 - p; N.transform = `scale(${out ? 1.6 - .6 * p : .5 + .5 * p})`; N.opacity = p; }); break; }
      case 'reveal': host.style.background = '#000'; await go(p => { O.opacity = Math.max(0, 1 - 2 * p); O.transform = `translateX(${d[0] * 60 * p}px)`; N.opacity = Math.max(0, 2 * p - 1); N.transform = `translateX(${-d[0] * 60 * (1 - p)}px)`; }); break;
      case 'doors': case 'window': { over(); host.style.perspective = W * 1.6 + 'px'; const L = div('tx hf'), R = div('tx hf'); half(L, o, 0, W, H); half(R, o, 1, W, H); host.append(L, R); O.visibility = 'hidden'; await go(p => { L.style.transformOrigin = '0 50%'; R.style.transformOrigin = '100% 50%'; L.style.transform = `rotateY(${(ty === 'window' ? 1 : -1) * 100 * p}deg)`; R.style.transform = `rotateY(${(ty === 'window' ? -1 : 1) * 100 * p}deg)`; N.transform = `scale(${.75 + .25 * p})`; N.opacity = Math.min(1, p * 2); }); break; }
      case 'curtains': { over(); const L = div('tx hf'), R = div('tx hf'); half(L, o, 0, W, H); half(R, o, 1, W, H); host.append(L, R); O.visibility = 'hidden'; await go(p => { L.style.transformOrigin = '0 0'; R.style.transformOrigin = '100% 0'; L.style.transform = `scaleX(${1 - p})`; R.style.transform = `scaleX(${1 - p})`; }); break; }
      case 'flip': case 'switch': { host.style.perspective = W * 2 + 'px'; const s = t.dir === 'l' ? -1 : 1; await go(p => { const a = 180 * p; O.zIndex = p < .5 ? 2 : 0; O.transform = `translateZ(${-W * .35 * Math.sin(Math.PI * p)}px) rotateY(${s * a}deg)`; N.transform = `translateZ(${-W * .35 * Math.sin(Math.PI * p)}px) rotateY(${s * (a - 180)}deg)`; O.visibility = p < .5 ? '' : 'hidden'; N.visibility = p < .5 ? 'hidden' : ''; }); break; }
      case 'prism': { host.style.perspective = W * 1.8 + 'px'; const v = d[1] !== 0, z = (v ? H : W) / 2, s = v ? -d[1] : d[0], ax = v ? 'X' : 'Y', k = t.inv ? -1 : 1; O.transformOrigin = N.transformOrigin = `50% 50% ${-z * k}px`; await go(p => { const b = -z * .5 * Math.sin(Math.PI * p); O.zIndex = p < .5 ? 2 : 0; O.transform = `translateZ(${b}px) rotate${ax}(${s * 90 * p * k}deg)`; N.transform = `translateZ(${b}px) rotate${ax}(${s * 90 * (p - 1) * k}deg)`; }); break; }
      case 'fallOver': over(); host.style.perspective = W * 1.4 + 'px'; O.transformOrigin = `${t.invX ? 0 : 100}% 100%`; await go(p => { O.transform = `rotate(${(t.invX ? -1 : 1) * 95 * p * p}deg)`; }, null); break;
      case 'pageCurlDouble': await curl(host, o, n, W, H, W / 2, t.invX, D, ab); break;
      case 'pageCurlSingle': case 'peelOff': case 'airplane': case 'origami': await curl(host, o, n, W, H, 0, t.invX, D, ab); break;
      case 'morph': await morph(ov, nv, D, ab, W, H); break;
      default: N.opacity = 0; await go(p => { N.opacity = p; N.transform = `scale(${1.05 - .05 * p})`; O.transform = `scale(${1 - .04 * p})`; }); // drape, wind, prestige, fracture, crush, honeycomb
    }
  } finally { clean(); }
}
function clone(el, W, H, x) { const c = el.cloneNode(true); c.querySelectorAll('video,audio').forEach((v, i) => { const s = el.querySelectorAll('video,audio')[i]; if (v.localName === 'video' && s && s.readyState > 1 && s.classList.contains('on')) { try { const k = document.createElement('canvas'); k.width = Math.min(960, s.videoWidth); k.height = k.width * s.videoHeight / s.videoWidth; k.getContext('2d').drawImage(s, 0, 0, k.width, k.height); k.className = 'av on'; v.replaceWith(k); return; } catch {} } v.remove(); }); c.style.cssText = `width:${W}px;height:${H}px;left:${-x}px;top:0;clip-path:none;visibility:visible`; c.setAttribute('aria-hidden', 'true'); return c; }
function half(host, el, r, W, H) { Object.assign(host.style, { left: r ? W / 2 + 'px' : 0, width: W / 2 + 'px', height: H + 'px' }); host.append(clone(el, W, H, r ? W / 2 : 0)); }
// halaman buku: bahagian kanan slide lama melengkung melepasi tulang buku, mendedahkan slide baharu
async function curl(host, o, n, W, H, spine, mir, D, ab) {
  const cores = navigator.hardwareConcurrency || 4, K = matchMedia('(pointer:coarse)').matches || cores < 4 ? 5 : 8, PW = W - spine, s = PW / K, dbl = spine > 0, X = mir ? -1 : 1;
  const wrap = div('tx cw', { width: W + 'px', height: H + 'px', perspective: W * 2 + 'px', transform: mir ? 'scaleX(-1)' : '' }), segs = [];
  let par = wrap, left = spine;
  for (let i = 0; i < K; i++) {
    const g = div('cs', { left: left + 'px', width: s + .6 + 'px', height: H + 'px' }), f = div('cf', { width: s + .6 + 'px' }), b = div('cf cb', { width: s + .6 + 'px' });
    const x0 = spine + i * s, fx = mir ? W - x0 - s : x0, bx = mir ? W - (spine - (i + 1) * s) - s : spine - (i + 1) * s; const cf = clone(o, W, H, fx); if (mir) f.classList.add('mx'); f.append(cf);
    if (dbl) { if (mir) b.classList.add('mx'); b.append(clone(n, W, H, bx)); } else b.style.background = 'linear-gradient(90deg,#e9ecef,#fbfcfd)';
    const sf = div('sd'), sb = div('sd'); f.append(sf); b.append(sb); g.append(f, b); par.append(g); par = g; left = s; segs.push([g, sf, sb]);
  }
  const shN = div('tx sd', { width: W + 'px', height: H + 'px', zIndex: 1 }), a = mir ? 'left' : 'right';
  o.style.zIndex = 1; if (dbl) o.style.clipPath = mir ? `inset(0 0 0 ${W / 2}px)` : `inset(0 ${W / 2}px 0 0)`; else o.style.visibility = 'hidden';
  n.style.zIndex = 0; shN.style.zIndex = 0; host.append(shN, wrap); wrap.style.zIndex = 3;
  const pose = p => { // sudut kumulatif: tepi luar mendahului
    const e = io(p), end = dbl ? 180 : 170, bend = 95 * Math.sin(Math.PI * Math.min(1, p * 1.02)), base = Math.max(0, end * e - bend * .55); let cum = 0;
    const F = [], B = []; segs.forEach(([g], i) => { let an = i ? bend / K : base; if (cum + an > end) an = end - cum; cum += an; g.style.transform = `rotateY(${-an}deg)`; const q = Math.max(0, Math.sin(cum * Math.PI / 180)); F.push(cum < 95 ? .42 * q : 0); B.push(.38 * q); });
    const c = v => `rgba(4,12,24,${v.toFixed(3)})`, gr = (A, i, to) => `linear-gradient(to ${to},${c(i ? (A[i - 1] + A[i]) / 2 : A[i])},${c(i < K - 1 ? (A[i] + A[i + 1]) / 2 : A[i])})`;
    segs.forEach(([, f, b], i) => { f.style.background = gr(F, i, 'right'); b.style.background = gr(B, i, 'left'); });
    const r = Math.sin(Math.PI * p); shN.style.background = `linear-gradient(to ${a},transparent ${spine / W * 100}%,rgba(4,12,24,${(.5 * (1 - e)).toFixed(3)}) ${spine / W * 100}%,rgba(4,12,24,${(.12 * r).toFixed(3)}) 100%)`; if (!dbl) wrap.style.opacity = p > .85 ? (1 - p) / .15 : 1; };
  pose(0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); await raf(D, (_, p) => pose(p), null, ab);
}
// Morph: padankan objek ikut nama
async function morph(ov, nv, D, ab, W, H) {
  const key = i => (i.name.startsWith('!!') ? i.name : i.name + '|' + i.kind), A = new Map(); for (const i of ov.map.values()) if (i.top && !A.has(key(i))) A.set(key(i), i);
  const pair = [], fin = []; for (const i of nv.map.values()) if (i.top) { const a = A.get(key(i)); if (a) { A.delete(key(i)); pair.push([a, i, i.el.style.transform]); } else fin.push(i); }
  const N = nv.el, bg = N.querySelector('.bg'); N.style.background = 'transparent'; const lay = [...N.children].filter(e => !e._i);
  for (const [a, i] of pair) { i._same = i.svg && a.svg && i.el.textContent === a.el.textContent; }
  await raf(D, p => { for (const e of lay) e.style.opacity = p; for (const i of fin) i.el.style.opacity = p < .4 ? 0 : (p - .4) / .6;
    for (const [a, i, t] of pair) { const q = 1 - p, dx = (a.x + a.w / 2 - i.x - i.w / 2) * q, dy = (a.y + a.h / 2 - i.y - i.h / 2) * q, dr = (((a.rot - i.rot + 540) % 360) - 180) * q, sx = 1 + ((a.w || 1) / (i.w || 1) - 1) * q, sy = 1 + ((a.h || 1) / (i.h || 1) - 1) * q; i.el.style.transform = `translate(${dx}px,${dy}px) ${t} rotate(${dr}deg) scale(${sx},${sy})`; i.el.style.opacity = Math.min(1, p * 2.5);
      const u = p; a.el.style.transform = `translate(${(i.x + i.w / 2 - a.x - a.w / 2) * u}px,${(i.y + i.h / 2 - a.y - a.h / 2) * u}px) rotate(${a.rot + (((i.rot - a.rot + 540) % 360) - 180) * u}deg) scale(${1 + ((i.w || 1) / (a.w || 1) - 1) * u},${1 + ((i.h || 1) / (a.h || 1) - 1) * u})`; a.el.style.opacity = p < .4 ? 1 : Math.max(0, 1 - (p - .4) * 3); }
    for (const a of A.values()) a.el.style.opacity = Math.max(0, 1 - p * 2.5); }, io, ab);
  for (const e of lay) e.style.opacity = ''; for (const i of fin) i.el.style.opacity = ''; for (const [, i, t] of pair) { i.el.style.transform = t; i.el.style.opacity = ''; } N.style.background = ''; void bg;
}
