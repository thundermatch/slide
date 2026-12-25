// Enjin garis masa animasi PowerPoint (p:timing)
import { kid, kids, at, attr, num } from './xml.js';
import { color } from './color.js';
import { reveal } from './mask.js';
const T = v => v === 'indefinite' ? Infinity : v == null ? null : +v;
/* ---- ungkapan seperti "#ppt_x+(cos(-2*pi*(1-$))*#ppt_w)" ---- */
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, log: Math.log10, asin: Math.asin, acos: Math.acos, atan: Math.atan, ceil: Math.ceil, floor: Math.floor, max: Math.max, min: Math.min, rand: x => Math.random() * x };
const memo = new Map();
function compile(src) {
  if (memo.has(src)) return memo.get(src);
  const tk = src.replace(/\s+/g, '').match(/#?ppt_[a-z]|\d*\.?\d+(?:e[-+]?\d+)?|[a-z]+|[-+*/^(),$]/gi) || []; let i = 0;
  const E = () => { let a = M(); while (tk[i] === '+' || tk[i] === '-') { const o = tk[i++], b = M(), x = a; a = o === '+' ? v => x(v) + b(v) : v => x(v) - b(v); } return a; };
  const M = () => { let a = P(); while (tk[i] === '*' || tk[i] === '/') { const o = tk[i++], b = P(), x = a; a = o === '*' ? v => x(v) * b(v) : v => x(v) / b(v); } return a; };
  const P = () => { const a = U(); if (tk[i] === '^') { i++; const b = P(); return v => a(v) ** b(v); } return a; };
  const U = () => { const t = tk[i++]; if (t === '-') { const a = U(); return v => -a(v); } if (t === '+') return U(); if (t === '(') { const a = E(); i++; return a; }
    if (t === '$') return v => v.$; if (t === undefined) return () => 0; if (/^#?ppt_/.test(t)) { const k = t.replace('#', ''); return v => v[k] ?? 0; }
    if (/^[\d.]/.test(t)) { const n = parseFloat(t); return () => n; } const n = t.toLowerCase(); if (n === 'pi') return () => Math.PI; if (n === 'e' && tk[i] !== '(') return () => Math.E;
    if (tk[i] === '(') { i++; const g = [E()]; while (tk[i] === ',') { i++; g.push(E()); } i++; const f = FN[n] || (x => x); return v => f(...g.map(q => q(v))); } return () => 0; };
  const f = E(); memo.set(src, f); return f;
}
/* ---- laluan gerakan ---- */
function motion(d) {
  const tk = d.match(/[a-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || [], pts = [[0, 0]]; let i = 0, x = 0, y = 0, sx = 0, sy = 0, c = '', first = true; const n = () => parseFloat(tk[i++]);
  while (i < tk.length) {
    if (/[a-z]/i.test(tk[i]) && !/^-?\d/.test(tk[i])) c = tk[i++]; const r = c === c.toLowerCase(), C = c.toUpperCase();
    if (C === 'E') break; if (C === 'Z') { x = sx; y = sy; pts.push([x, y]); continue; }
    if (i >= tk.length) break;
    if (C === 'M' || C === 'L') { const a = n(), b = n(); x = r ? x + a : a; y = r ? y + b : b; if (C === 'M') { if (first) pts[0] = [x, y]; else pts.push([x, y]); sx = x; sy = y; first = false; c = r ? 'l' : 'L'; } else pts.push([x, y]); }
    else if (C === 'C') { const q = [n(), n(), n(), n(), n(), n()].map((v, k) => r ? v + (k % 2 ? y : x) : v), x0 = x, y0 = y; for (let k = 1; k <= 24; k++) { const t = k / 24, u = 1 - t; pts.push([u ** 3 * x0 + 3 * u * u * t * q[0] + 3 * u * t * t * q[2] + t ** 3 * q[4], u ** 3 * y0 + 3 * u * u * t * q[1] + 3 * u * t * t * q[3] + t ** 3 * q[5]]); } x = q[4]; y = q[5]; }
    else i++;
  }
  const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const L = len[len.length - 1];
  return p => { if (!L) return pts[pts.length - 1]; const s = p * L; let k = 1; while (k < len.length - 1 && len[k] < s) k++; const f = (s - len[k - 1]) / (len[k] - len[k - 1] || 1), a = pts[k - 1], b = pts[k]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
}
const EASE = (p, a, d) => { if (!a && !d) return p; if (a + d > 1) { const s = a + d; a /= s; d /= s; } const v = 1 / (1 - a / 2 - d / 2); if (p < a) return v * p * p / (2 * a); if (p <= 1 - d) return v * (p - a / 2); const q = 1 - p; return 1 - v * q * q / (2 * d); };

export class Timeline {
  constructor(view) {
    this.v = view; this.cx = view.cs; this.W = view.w; this.H = view.h; this.steps = []; this.inter = []; this.targets = new Map(); this.cmds = [];
    const root = at(view.xml, 'timing/tnLst/par/cTn');
    for (const s of kids(kid(root, 'childTnLst'))) {
      if (s.localName === 'seq') { const c = kid(s, 'cTn'), ty = attr(c, 'nodeType'), steps = kids(kid(c, 'childTnLst')).map(p => this.step(p)).filter(Boolean);
        if (ty === 'mainSeq') this.steps = steps; else if (ty === 'interactiveSeq') { const cd = at(c, 'stCondLst/cond') || at(s, 'nextCondLst/cond'), id = attr(at(cd, 'tgtEl/spTgt'), 'spid'); if (id && steps.length) this.inter.push({ id, steps, k: -1, t0: 0 }); } }
      else if (s.localName === 'video' || s.localName === 'audio') { const m = kid(s, 'cMediaNode'), id = attr(at(m, 'tgtEl/spTgt'), 'spid'), info = view.map.get(id)?.media; if (info) { const c = kid(m, 'cTn'); info.loop = attr(c, 'repeatCount') === 'indefinite'; info.m.loop = info.loop && !info.trim; info.m.muted = attr(m, 'mute') === '1'; info.m.volume = Math.min(1, num(m, 'vol', 50000) / 50000); info.span = num(m, 'numSld', 1); info.hideStop = attr(m, 'showWhenStopped') === '0'; } }
    }
    // langkah pertama bermula sendiri jika bukan "On Click"
    this.auto = !!this.steps[0] && this.steps[0].auto;
    // keadaan awal: objek dengan kesan masuk disembunyikan
    const seen = new Set(); const scan = n => { if (n.leaf) { if (n.kind === 'set' && n.attr === 'style.visibility') for (const t of n.tg) if (!seen.has(t.key)) { seen.add(t.key); if (n.to === 'visible') t.hid = true; } } else n.ch.forEach(scan); };
    const ent = n => { if (!n.leaf) { if (n.cls === 'entr' || n.cls === 'exit') scan(n); n.ch.forEach(ent); } };
    this.steps.forEach(ent); this.inter.forEach(s => s.steps.forEach(ent)); this.steps.forEach(scan); this.inter.forEach(s => s.steps.forEach(scan));
  }
  target(tg) {
    const sp = kid(tg, 'spTgt'); if (!sp) return []; const id = attr(sp, 'spid'), i = this.v.map.get(id); if (!i) return [];
    const mk = (key, el, x) => { if (!this.targets.has(key)) this.targets.set(key, { key, el, i, base: el.style.transform || '', last: {}, ...x }); return this.targets.get(key); };
    const tx = kid(sp, 'txEl');
    if (tx) { const r = kid(tx, 'pRg'); if (r && i.paras.length) { const o = []; for (let k = num(r, 'st', 0); k <= num(r, 'end', 0); k++) if (i.paras[k]) o.push(mk(id + ':p' + k, i.paras[k], { para: true })); return o; } const c = kid(tx, 'charRg'); if (c && i.txt) return [mk(id + ':t', i.txt, { para: true })]; return []; }
    if (kid(sp, 'bg') && i.svg) return [mk(id + ':bg', i.svg, { bg: true })];
    return [mk(id, i.el, {})];
  }
  step(par) {
    const c = kid(par, 'cTn'); if (!c) return null; const n = this.node(c); n.delay = 0;
    const conds = kids(kid(c, 'stCondLst')); const f = c.getElementsByTagName('*'); let ty; for (const e of f) if (e.localName === 'cTn' && attr(e, 'nodeType')) { ty = attr(e, 'nodeType'); break; }
    n.auto = conds.some(q => attr(q, 'evt') === 'onBegin') || conds.length > 0 && conds.every(q => attr(q, 'delay') !== 'indefinite' && !attr(q, 'evt')) || /^(after|with)/.test(ty || ''); this.measure(n); return n;
  }
  common(c) {
    const cs = kids(kid(c, 'stCondLst')); let d = 0; for (const q of cs) { const v = T(attr(q, 'delay', '0')); if (isFinite(v)) d = Math.max(d, v); }
    const rc = attr(c, 'repeatCount'), rd = attr(c, 'repeatDur'); return { delay: d, dur: T(attr(c, 'dur')), rep: rc === 'indefinite' ? Infinity : rc ? +rc / 1000 : 1, rdur: rd ? T(rd) : null, rev: attr(c, 'autoRev') === '1', acc: num(c, 'accel', 0) / 1e5, dec: num(c, 'decel', 0) / 1e5, spd: Math.abs(num(c, 'spd', 1e5)) / 1e5 || 1, fill: attr(c, 'fill') };
  }
  node(c) {
    const n = { ...this.common(c), cls: attr(c, 'presetClass'), ch: [], sub: [] }, it = kid(c, 'iterate');
    for (const e of kids(kid(c, 'childTnLst'))) { if (/^(par|seq|excl)$/.test(e.localName)) { const k = kid(e, 'cTn'); if (k) n.ch.push(this.node(k)); } else { const l = this.leaf(e); if (l) n.ch.push(l); } }
    if (it && attr(it, 'type') !== 'el') this.iterate(n, it);
    for (const e of kids(kid(c, 'subTnLst'))) { const l = this.leaf(e); if (l) { const cd = [...e.getElementsByTagName('*')].find(q => q.localName === 'cTn'); l.when = attr(cd, 'masterRel') === 'nextClick' ? 'next' : 'end'; n.sub.push(l); } }
    return n;
  }
  iterate(n, it) { // teks huruf demi huruf / perkataan demi perkataan
    const word = attr(it, 'type') === 'wd', ab = kid(it, 'tmAbs'), pc = kid(it, 'tmPct'), out = [], unit = new Map();
    const split = t => { if (unit.has(t.key)) return unit.get(t.key); const os = [], host = t.para ? t.el : t.i.txt; if (!host) return null;
      const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT), ns = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('.bu')) ns.push(w.currentNode);
      for (const q of ns) { const fr = document.createDocumentFragment(); for (const wd of q.data.split(/(\s+)/)) { if (!wd) continue; if (/^\s+$/.test(wd)) { fr.append(wd); continue; } const W = document.createElement('span'); W.className = 'iw'; if (word) { W.textContent = wd; os.push(W); } else for (const g of wd) { const s = document.createElement('span'); s.className = 'il'; s.textContent = g; W.append(s); os.push(s); } fr.append(W); } q.replaceWith(fr); }
      const r = os.map((el, k) => { const key = t.key + ':i' + k; if (!this.targets.has(key)) this.targets.set(key, { key, el, i: t.i, base: '', last: {}, para: true, letter: true }); return this.targets.get(key); }); unit.set(t.key, r); return r; };
    for (const l of n.ch) { if (!l.leaf || !l.tg) { out.push(l); continue; } const d = l.kind === 'set' ? 0 : 0; let any = false; for (const t of l.tg) { const u = split(t); if (!u) continue; any = true; if (l.kind === 'set' && l.attr === 'style.visibility') out.push({ ...l, tg: [t] });
        const D = Math.max(...n.ch.map(q => (q.delay || 0) + (q.dur || 0))) || 500, g = ab ? num(ab, 'val', 0) : num(pc, 'val', 10000) / 1e5 * D; u.forEach((x, k) => out.push({ ...l, tg: [x], delay: l.delay + g * k + d })); } if (!any) out.push(l); }
    n.ch = out;
  }
  leaf(e) {
    const b = kid(e, 'cBhvr') || at(e, 'cMediaNode'); if (!b) return null; const k = e.localName, c = kid(b, 'cTn'); if (!c) return null;
    const n = { leaf: true, kind: k, ...this.common(c), tg: this.target(kid(b, 'tgtEl')), attrs: kids(kid(b, 'attrNameLst')).map(a => a.textContent) }; n.attr = n.attrs[0]; n.add = attr(b, 'additive');
    if (n.dur == null) n.dur = 0;
    if (k === 'cmd') { n.cmd = attr(e, 'cmd', ''); const id = attr(at(b, 'tgtEl/spTgt'), 'spid'); n.media = this.v.map.get(id)?.media; if (n.media) n.media.trig = true; this.cmds.push(n); return n; }
    if (!n.tg.length) return null; const val = x => { const q = x && x.firstElementChild; return q ? q.localName === 'clrVal' ? color(q, this.cx) : attr(q, 'val') : null; };
    switch (k) {
      case 'set': n.to = val(kid(e, 'to')); return n;
      case 'animEffect': { const f = attr(e, 'filter', 'fade').split(';')[0].match(/(\w+)(?:\((.*)\))?/) || [, 'fade']; n.fx = f[1].toLowerCase(); n.dir = f[2] || ''; n.out = attr(e, 'transition') === 'out'; const pr = attr(e, 'prLst', ''); if (n.fx === 'image' || attr(e, 'transition') === 'none') { const o = pr.match(/opacity:\s*([\d.]+)/); n.op = o ? +o[1] : null; } return n; }
      case 'animMotion': { const p = attr(e, 'path'), by = kid(e, 'by'), to = kid(e, 'to'), q = by || to; n.path = p ? motion(p) : motion(`M 0 0 L ${num(q, 'x', 0) / 1e5} ${num(q, 'y', 0) / 1e5}`); return n; }
      case 'animRot': n.by = num(e, 'by', num(e, 'to', 0)) / 60000; n.from = num(e, 'from', 0) / 60000; return n;
      case 'animScale': { const g = (q, d) => { const x = kid(e, q); return x ? [num(x, 'x', 1e5) / 1e5, num(x, 'y', 1e5) / 1e5] : d; }; n.from = g('from', [1, 1]); n.to = g('to') || g('by', [1, 1]); return n; }
      case 'animClr': n.from = kid(e, 'from') && color(kid(e, 'from'), this.cx); n.to = kid(e, 'to') && color(kid(e, 'to'), this.cx); return n.to ? n : null;
      case 'anim': { const tl = kids(kid(e, 'tavLst')).map(q => ({ t: num(q, 'tm', 0) / 1e5, v: val(kid(q, 'val')), f: attr(q, 'fmla') })); n.disc = attr(e, 'calcmode') === 'discrete';
        if (!tl.length) { const f = attr(e, 'from'), t = attr(e, 'to'), y = attr(e, 'by'); const b0 = '#' + ({ 'style.rotation': 'ppt_r', r: 'ppt_r' }[n.attr] || n.attr); tl.push({ t: 0, v: f ?? (/ppt_/.test(b0) ? b0 : '0') }, { t: 1, v: t ?? (y != null ? `${f ?? (/ppt_/.test(b0) ? b0 : '0')}+(${y})` : '0') }); }
        n.tav = tl.map(q => ({ t: q.t, c: typeof q.v === 'string' ? compile(q.v) : null, raw: q.v, f: q.f && compile(q.f) })); return n; }
    }
    return null;
  }
  measure(n) { // D = tempoh satu kitaran, tot = jumlah masa; fin = masa terhingga untuk "selesai"
    if (n.leaf) { n.D = n.kind === 'cmd' ? 0 : n.dur || 0; if (!isFinite(n.D)) n.D = 0; } else { let d = 0, f = 0; for (const c of n.ch) { this.measure(c); d = Math.max(d, c.delay + (isFinite(c.tot) ? c.tot : c.fin)); f = Math.max(f, c.delay + c.fin); } n.D = n.dur != null && isFinite(n.dur) ? n.dur : d; n.chf = f; n.sub.forEach(s => this.measure(s)); if (n.ch.some(c => !isFinite(c.tot))) n.inf = true; }
    n.D /= n.spd; const one = n.D * (n.rev ? 2 : 1); n.tot = n.rdur != null ? n.rdur : one * n.rep; if (!n.leaf && n.inf && n.dur == null) n.tot = Infinity; if (isNaN(n.tot)) n.tot = 0; n.fin = isFinite(n.tot) ? n.tot : n.inf ? n.chf : 0;
  }
  // nilai nod pada masa t (relatif kepada induk)
  run(n, t, st, last) {
    t -= n.delay; if (t < 0) return;
    let p, ended = false; const one = n.D * (n.rev ? 2 : 1);
    if (t >= n.tot && isFinite(n.tot)) { ended = true; const r = n.rep % 1; p = n.rev ? (n.rep === 0.5 ? 1 : 0) : r && isFinite(r) ? r : 1; } else if (!n.D || n.inf && !isFinite(n.tot) && n.dur == null && n.rep === 1) { p = null; } else { let u = t % one; if (n.rev && u > n.D) u = one - u; p = u / n.D; }
    if (ended && n.fill === 'remove' && n.cls) return;
    if (p != null) p = EASE(p, n.acc, n.dec);
    if (n.leaf) return this.apply(n, p ?? 1, st, ended);
    if (ended && n.cls && n.fill == null && n.cls !== 'entr' && n.cls !== 'exit' && n.cls !== 'mediacall') return;
    const lt = p == null ? t : ended && p === 1 ? 1e12 : p * n.D * n.spd; for (const c of n.ch) this.run(c, lt, st);
    for (const s of n.sub) if (s.when === 'end' ? ended : last) this.apply(s, 1, st, true);
  }
  apply(n, p, st, ended) {
    if (n.kind === 'cmd') return;
    for (const t of n.tg) {
      let s = st.get(t); if (!s) { s = { vis: !t.hid, op: 1, x: 0, y: 0, mx: 0, my: 0, sx: 1, sy: 1, r: 0, clip: null }; st.set(t, s); }
      switch (n.kind) {
        case 'set': case 'anim': {
          const i = t.i, B = { ppt_x: (i.x + i.w / 2) / this.W, ppt_y: (i.y + i.h / 2) / this.H, ppt_w: i.w / this.W, ppt_h: i.h / this.H, ppt_r: 0 }; let v;
          if (n.kind === 'set') v = n.to; else { const T = n.tav; let k = 0; while (k < T.length - 1 && T[k + 1].t <= p) k++; const a = T[k], b = T[Math.min(k + 1, T.length - 1)], f = a === b ? 0 : (p - a.t) / (b.t - a.t || 1);
            if (!a.c) v = a.raw; else { const va = a.c(B), vb = b.c ? b.c(B) : va; v = n.disc ? va : va + (vb - va) * f; const fm = a.f || (a === b && T[k - 1] && T[k - 1].f && p < 1 ? T[k - 1].f : null); if (fm) v = fm({ ...B, $: v }); } if (typeof a.raw === 'string' && /^(visible|hidden)$/.test(a.raw)) v = a.raw; }
          const nm = typeof v === 'string' && !isNaN(parseFloat(v)) ? parseFloat(v) : v;
          switch (n.attr) {
            case 'style.visibility': s.vis = v !== 'hidden'; if (s.vis && n.kind === 'set' && s.done) { s.op = 1; s.clip = null; s.done = false; } break;
            case 'ppt_x': s.x = (nm - B.ppt_x) * this.W; break; case 'ppt_y': s.y = (nm - B.ppt_y) * this.H; break;
            case 'ppt_w': s.sx = B.ppt_w ? nm / B.ppt_w : 1; break; case 'ppt_h': s.sy = B.ppt_h ? nm / B.ppt_h : 1; break;
            case 'ppt_r': case 'r': case 'style.rotation': s.r = nm; break; case 'style.opacity': s.op = nm; break;
            case 'style.color': if (v && v.r != null) s.tc = v; break; case 'fillcolor': if (v && v.r != null) s.fc = v; break; case 'stroke.color': if (v && v.r != null) s.lc = v; break;
            case 'style.fontWeight': s.fw = v; break; case 'style.textDecorationUnderline': s.ul = v === 'true' || v === '1'; break; case 'style.fontStyle': s.fst = v; break;
            case 'style.fontSize': if (typeof nm === 'number' && nm > 0 && nm < 20) { s.sx = s.sy = nm; } break;
          } break; }
        case 'animEffect': if (n.op !== undefined) { if (n.op != null) s.op = ended && n.fill !== 'hold' && n.rep !== 1 ? 1 : 1 + (n.op - 1) * Math.min(1, p * 4); break; }
          { const q = n.out ? 1 - p : p; if (n.fx === 'fade' || n.fx === 'image') { s.op = q; } else if (n.fx === 'slide') { const d = /top/i.test(n.dir) ? [0, -1] : /left/i.test(n.dir) ? [-1, 0] : /right/i.test(n.dir) ? [1, 0] : [0, 1]; s.slide = q < 1 ? [d[0] * (1 - q), d[1] * (1 - q)] : null; } else s.clip = q >= 1 ? null : { n: n.fx, d: n.dir, p: q }; if (ended && n.out) s.done = true; } break;
        case 'animMotion': { const [x, y] = n.path(p); s.mx = x * this.W; s.my = y * this.H; break; }
        case 'animRot': s.r = (s.r0 || 0) + n.from + n.by * p; if (ended) s.r0 = s.r; break;
        case 'animScale': s.sx = n.from[0] + (n.to[0] - n.from[0]) * p; s.sy = n.from[1] + (n.to[1] - n.from[1]) * p; break;
        case 'animClr': { const f = n.from; const c = f ? { r: f.r + (n.to.r - f.r) * p, g: f.g + (n.to.g - f.g) * p, b: f.b + (n.to.b - f.b) * p, a: 1 } : { ...n.to, mix: p }; if (/fill/.test(n.attr)) s.fc = c; else if (/stroke/.test(n.attr)) s.lc = c; else s.tc = c; break; }
      }
    }
  }
  /* ---- main balik ---- */
  reset(k = -1) { this.k = k; this.t0 = []; for (const s of this.inter) { s.k = -1; } for (const c of this.cmds) c.fired = false; }
  // now: ms; langkah 0..k aktif
  frame(now) {
    const st = new Map(); let busy = false; for (const t of this.targets.values()) st.set(t, { vis: !t.hid, op: 1, x: 0, y: 0, mx: 0, my: 0, sx: 1, sy: 1, r: 0, clip: null });
    const go = (steps, k, t0) => { for (let i = 0; i <= k && i < steps.length; i++) { const n = steps[i]; let t = t0[i] == null ? 1e12 : now - t0[i]; if (i < k) t = Math.max(t, n.fin + .01); if (t < n.tot || t < n.fin) busy = true; this.run(n, t, st, i < k); } };
    go(this.steps, this.k, this.t0); for (const s of this.inter) if (s.k >= 0) go(s.steps, s.k, s.t0);
    for (const [t, s] of st) this.paint(t, s); return busy;
  }
  fire(now) { // arahan media yang cukup masa
    const out = []; const w = (n, t, key) => { t -= n.delay; if (t < 0) return; if (n.leaf) { if (n.kind === 'cmd' && !n.fired) { n.fired = true; out.push(n); } return; } for (const c of n.ch) w(c, t); };
    for (let i = 0; i <= this.k && i < this.steps.length; i++) if (this.t0[i] != null) w(this.steps[i], now - this.t0[i]); for (const s of this.inter) for (let i = 0; i <= s.k; i++) if (s.t0[i] != null) w(s.steps[i], now - s.t0[i]); return out;
  }
  rearm(n) { if (n.leaf) n.fired = false; else n.ch.forEach(c => this.rearm(c)); }
  finite(k = this.k) { return this.steps[k] ? this.steps[k].fin : 0; }
  paint(t, s) {
    const e = t.el.style, L = t.last, set = (k, v) => { if (L[k] !== v) { L[k] = v; e[k] = v; } }, i = t.i; let x = s.x + s.mx, y = s.y + s.my; if (s.slide) { x += s.slide[0] * i.w; y += s.slide[1] * i.h; }
    let tr = ''; if (Math.abs(x) > .01 || Math.abs(y) > .01) tr += `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) `; if (t.base) tr += t.base + ' '; if (s.r) tr += `rotate(${s.r.toFixed(2)}deg) `; if (s.sx !== 1 || s.sy !== 1) tr += `scale(${s.sx.toFixed(4)},${s.sy.toFixed(4)})`;
    set('transform', tr.trim()); set('opacity', s.op >= .999 ? '' : String(+Math.max(0, s.op).toFixed(3))); set('visibility', s.vis ? '' : 'hidden');
    let cp = '', mk = ''; if (s.clip) { const w = t.para ? t.el.offsetWidth : i.w, h = t.para ? t.el.offsetHeight : i.h, { n, d, p } = s.clip;
      if (n === 'wipe') { const a = { left: 'right', right: 'left', up: 'bottom', down: 'top' }[d] || 'right', q = p * 115; mk = `linear-gradient(to ${a},#000 ${(q - 15).toFixed(1)}%,transparent ${q.toFixed(1)}%)`; cp = 'inset(-40px)'; }
      else { const m = 30, c = reveal(n, p, w + 2 * m, h + 2 * m, d); if (c != null) cp = c ? `path("${shift(c, -m)}")` : 'inset(50%)'; else set('opacity', String(+(s.op * p).toFixed(3))); } }
    set('clipPath', cp); if (L.mk !== mk) { L.mk = mk; e.webkitMaskImage = e.maskImage = mk; if (mk) { e.maskClip = 'no-clip'; e.maskOrigin = 'border-box'; e.webkitMaskRepeat = e.maskRepeat = 'no-repeat'; e.webkitMaskPosition = e.maskPosition = '-40px -40px'; e.webkitMaskSize = e.maskSize = 'calc(100% + 80px) calc(100% + 80px)'; } }
    const col = c => c && `rgb(${c.r | 0},${c.g | 0},${c.b | 0})`;
    const fc = col(s.fc) || ''; if ((L.fc || '') !== fc && i.svg) { L.fc = fc; for (const p of i.svg.querySelectorAll(':scope>path')) if (p.getAttribute('fill') !== 'none') p.style.fill = fc; }
    const lc = col(s.lc) || ''; if ((L.lc || '') !== lc && i.svg) { L.lc = lc; for (const p of i.svg.querySelectorAll(':scope>path')) if (p.getAttribute('stroke')) p.style.stroke = lc; }
    const tc = col(s.tc) || ''; if ((L.tc || '') !== tc) { L.tc = tc; const h = t.para ? t.el : i.txt; if (h) for (const p of h.querySelectorAll('span')) { if (p._c == null) p._c = p.style.color; p.style.color = tc || p._c; } }
    const xf = (s.fw || '') + (s.ul || '') + (s.fst || ''); if ((L.xf || '') !== xf) { L.xf = xf; const h = t.para ? t.el : i.txt; if (h) { for (const p of h.querySelectorAll('span')) { if (s.fw) p.style.fontWeight = s.fw; if (s.fst) p.style.fontStyle = s.fst; p.style.textDecoration = s.ul ? 'underline' : p.style.textDecoration; } } }
  }
}
const shift = (d, o) => d.replace(/M(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `M${(+x + o).toFixed(1)} ${(+y + o).toFixed(1)}`).replace(/L(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `L${(+x + o).toFixed(1)} ${(+y + o).toFixed(1)}`);
