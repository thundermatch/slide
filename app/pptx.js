// Pembaca + pelukis PPTX (DOM + SVG)
import { kid, kids, at, attr, num, bool, rid, parseXml } from './xml.js';
import { color, css, COLS } from './color.js';
import { shapeGeom, presetDef, customDef, loadPresets } from './geom.js';
import { fontStack, lineFactor } from './fonts.js';
import { drawChart } from './chart.js';
const PX = 1 / 9525, SVG = 'http://www.w3.org/2000/svg';
let uid = 0;
const S = (n, a = {}, ...k) => { const e = document.createElementNS(SVG, n); for (const i in a) if (a[i] != null) e.setAttribute(i, a[i]); e.append(...k); return e; };
const H = (c, st) => { const e = document.createElement('div'); if (c) e.className = c; if (st) Object.assign(e.style, st); return e; };
const px = n => +n.toFixed(2) + 'px';
const norm = p => { const o = []; for (const s of p.split('/')) if (s === '..') o.pop(); else if (s && s !== '.') o.push(s); return o.join('/'); };
export const WEB_IMG = /\.(png|jpe?g|gif|svg|webp|bmp|jfif)$/i, WEB_VID = /\.(mp4|m4v|mov|webm|ogv)$/i, WEB_AUD = /\.(mp3|m4a|wav|ogg|aac)$/i;

export class Deck {
  constructor(store) { this.store = store; this.cache = new Map(); this.warn = new Set(); }
  xml(p) {
    if (!this.cache.has(p)) { const b = this.store.xml(p); this.cache.set(p, b ? parseXml(b) : null); }
    return this.cache.get(p);
  }
  rels(p) {
    const k = 'rels:' + p; if (this.cache.has(k)) return this.cache.get(k);
    const i = p.lastIndexOf('/'), dir = p.slice(0, i), x = this.xml(dir + '/_rels/' + p.slice(i + 1) + '.rels'), m = {};
    for (const r of kids(x)) { const t = attr(r, 'Target', ''), ext = attr(r, 'TargetMode') === 'External';
      m[attr(r, 'Id')] = { type: attr(r, 'Type', '').split('/').pop(), ext, target: ext ? t : t[0] === '/' ? t.slice(1) : norm(dir + '/' + t) }; }
    this.cache.set(k, m); return m;
  }
  byType(p, t) { return Object.values(this.rels(p)).find(r => r.type === t)?.target; }
  async open() {
    await loadPresets();
    const main = Object.values(this.rootRels()).find(r => r.type === 'officeDocument')?.target || 'ppt/presentation.xml';
    const x = this.pres = this.xml(main); if (!x) throw new Error('Fail ini bukan PowerPoint .pptx yang sah.');
    const sz = kid(x, 'sldSz'); this.w = num(sz, 'cx', 12192000) * PX; this.h = num(sz, 'cy', 6858000) * PX;
    const rl = this.rels(main); this.defText = kid(x, 'defaultTextStyle');
    this.slides = kids(kid(x, 'sldIdLst')).map(s => rl[rid(s, 'id')]?.target).filter(Boolean)
      .filter(p => { const s = this.xml(p); return s && bool(s, 'show', true); });
    const ts = this.byType(main, 'tableStyles'); this.tblStyles = ts && this.xml(ts);
    const pp = this.byType(main, 'presProps'); this.loop = !!(pp && bool(at(this.xml(pp), 'showPr'), 'loop', false));
    return this;
  }
  rootRels() { const x = this.xml('_rels/.rels'), m = {}; for (const r of kids(x)) m[attr(r, 'Id')] = { type: attr(r, 'Type', '').split('/').pop(), target: attr(r, 'Target', '').replace(/^\//, '') }; return m; }
  theme(master) {
    const p = this.byType(master, 'theme'), k = 'theme:' + p; if (this.cache.has(k)) return this.cache.get(k);
    const el = kid(this.xml(p), 'themeElements'), scheme = {}, fs = kid(el, 'fontScheme');
    for (const c of kids(kid(el, 'clrScheme'))) scheme[c.localName] = color(c, { scheme: {} });
    const face = (n, k) => attr(at(fs, n + '/' + k), 'typeface', '');
    const t = { path: p, scheme, fmt: kid(el, 'fmtScheme'), fonts: { mj: face('majorFont', 'latin'), mn: face('minorFont', 'latin'), mjea: face('majorFont', 'ea'), mnea: face('minorFont', 'ea') } };
    this.cache.set(k, t); return t;
  }
  transition(i) { return kids(this.xml(this.slides[i]), 'transition').pop() || null; }
  scanFonts() {
    const s = new Set(), m = new Set(), add = p => { if (!p || m.has(p)) return; m.add(p); const x = this.xml(p); if (!x) return;
      for (const e of x.getElementsByTagName('*')) if (e.localName === 'latin') { const t = attr(e, 'typeface', ''); if (t && t[0] !== '+') s.add(t); } };
    for (const p of this.slides) { add(p); const l = this.byType(p, 'slideLayout'); add(l); const M = l && this.byType(l, 'slideMaster'); add(M); if (M) { const t = this.theme(M).fonts; s.add(t.mj); s.add(t.mn); } }
    s.delete(''); return [...s].filter(f => !/wingdings|webdings|^symbol$/i.test(f));
  }
  // senarai media yang diperlukan oleh satu slide
  assets(i) {
    const p = this.slides[i], out = { img: new Set(), av: new Set() }, seen = new Set();
    const go = q => { if (!q || seen.has(q)) return; seen.add(q);
      for (const r of Object.values(this.rels(q))) { if (r.ext) continue;
        if (r.type === 'image') out.img.add(r.target); else if (/^(video|audio|media)$/.test(r.type)) out.av.add(r.target);
        else if (/^(slideLayout|slideMaster|theme|diagramDrawing|diagramData|chart)$/.test(r.type) && !(r.type === 'slideLayout' && /slideMaster/.test(q))) go(r.target); } };
    go(p); out.xml = seen; return out;
  }
  // hanya XML yang diperlukan untuk paparan (tanpa nota penceramah, komen, slide tersembunyi, Excel terbenam)
  xmlParts() {
    const main = Object.values(this.rootRels()).find(r => r.type === 'officeDocument')?.target || 'ppt/presentation.xml', s = new Set(['_rels/.rels']);
    const add = p => { if (!p) return; const i = p.lastIndexOf('/'); s.add(p); s.add(p.slice(0, i) + '/_rels/' + p.slice(i + 1) + '.rels'); };
    add(main); add(this.byType(main, 'tableStyles')); add(this.byType(main, 'presProps')); this.slides.forEach((_, i) => this.assets(i).xml.forEach(add)); return [...s].filter(p => this.store.xml(p));
  }
  effects() { let n = 0, t = 0; for (const p of this.slides) { const x = this.xml(p); for (const e of x.getElementsByTagName('*')) if (e.localName === 'cTn' && /^(entr|exit|emph|path)$/.test(attr(e, 'presetClass', ''))) n++; if (kids(kids(x, 'transition').pop()).length) t++; } return { anim: n, trans: t }; }
  render(i) { return new SlideView(this, i); }
}

class SlideView {
  constructor(deck, i) {
    this.deck = deck; this.index = i; this.path = deck.slides[i]; this.map = new Map(); this.media = []; this.pending = [];
    const x = this.xml = deck.xml(this.path);
    const lp = deck.byType(this.path, 'slideLayout'), mp = lp && deck.byType(lp, 'slideMaster');
    const L = lp && deck.xml(lp), M = mp && deck.xml(mp);
    this.theme = mp ? deck.theme(mp) : { scheme: {}, fonts: {} };
    const mapOf = e => { const m = {}; if (e) for (const a of e.attributes) m[a.name] = a.value; return m; };
    const mm = mapOf(kid(M, 'clrMap')), ov = e => { const o = at(e, 'clrMapOvr/overrideClrMapping'); return o && mapOf(o); };
    const lm = ov(L) || mm, sm = ov(x) || lm;
    const ctx = (path, map) => ({ path, rels: deck.rels(path), scheme: this.theme.scheme, map });
    this.cs = ctx(this.path, sm); this.cl = lp && ctx(lp, sm); this.cm = mp && ctx(mp, sm);
    this.L = L; this.M = M; this.tx = kid(M, 'txStyles');
    this.w = deck.w; this.h = deck.h;
    const root = this.el = H('sl', { width: px(this.w), height: px(this.h) });
    const bg = H('bg'); root.append(bg); this.background(bg, [[x, this.cs], [L, this.cl], [M, this.cm]]);
    const ident = { ox: 0, oy: 0, sx: 1, sy: 1, bx: 0, by: 0 };
    const tree = e => at(e, 'cSld/spTree');
    const sl = bool(x, 'showMasterSp', true), ll = bool(L, 'showMasterSp', true);
    if (sl && ll && M) { const g = H('ms'); root.append(g); this.shapes(tree(M), this.cm, g, ident, 1); }
    if (sl && L) { const g = H('ms'); root.append(g); this.shapes(tree(L), this.cl, g, ident, 1); }
    this.shapes(tree(x), this.cs, root, ident, 0);
    this.ready = Promise.all(this.pending);
  }
  img(path, fn) {
    if (!WEB_IMG.test(path)) { this.deck.warn.add('img:' + path.split('.').pop().toUpperCase()); return; }
    this.pending.push(this.deck.store.url(path).then(async u => { fn(u); const im = new Image(); im.src = u; try { await im.decode(); } catch {} }).catch(() => {}));
  }
  background(el, chain) {
    for (const [s, c] of chain) {
      const bg = at(s, 'cSld/bg'); if (!bg) continue;
      const pr = kid(bg, 'bgPr'), ref = kid(bg, 'bgRef'); let f;
      if (pr) f = this.fill(pr, c); else if (ref) f = this.styleFill(num(ref, 'idx', 0), color(ref, c), c);
      if (f) { const svg = S('svg', { width: this.w, height: this.h }), d = S('defs'); svg.append(d);
        const p = this.paint(f, this.w, this.h, d, svg, `M0 0H${this.w}V${this.h}H0Z`); if (p) svg.append(S('path', { d: `M0 0H${this.w}V${this.h}H0Z`, fill: p })); el.append(svg); }
      return;
    }
    el.style.background = '#fff';
  }
  styleFill(idx, ph, c) {
    const f = this.theme.fmt; if (!idx || !f) return null;
    const l = idx > 1000 ? kids(kid(f, 'bgFillStyleLst'))[idx - 1001] : kids(kid(f, 'fillStyleLst'))[idx - 1];
    return l ? this.fillEl(l, { ...c, ph, rels: this.deck.rels(this.theme.path) }) : null;
  }
  fill(pr, c) { for (const e of kids(pr)) { const f = this.fillEl(e, c); if (f) return f; } return null; }
  fillEl(e, c) {
    switch (e.localName) {
      case 'noFill': return { t: 'none' };
      case 'solidFill': { const k = color(e, c); return k ? { t: 'solid', c: k } : null; }
      case 'gradFill': {
        const st = kids(kid(e, 'gsLst')).map(g => [num(g, 'pos', 0) / 1e5, color(g, c)]).filter(s => s[1]).sort((a, b) => a[0] - b[0]);
        if (!st.length) return null; const ln = kid(e, 'lin'), pt = kid(e, 'path'), fr = kid(pt, 'fillToRect');
        return { t: 'grad', st, ang: num(ln, 'ang', 0) / 60000, scaled: bool(ln, 'scaled', false), path: attr(pt, 'path'), fr: fr ? ['l', 't', 'r', 'b'].map(k => num(fr, k, 0) / 1e5) : [.5, .5, .5, .5] }; }
      case 'blipFill': { const b = kid(e, 'blip'), r = c.rels[rid(b, 'embed')]; if (!r) return null;
        const sr = kid(e, 'srcRect'), st = at(e, 'stretch/fillRect'), tl = kid(e, 'tile'), q = (x, n) => num(x, n, 0) / 1e5;
        const bw = kids(b), am = bw.find(x => x.localName === 'alphaModFix'), lu = bw.find(x => x.localName === 'lum');
        const flt = (bw.some(x => x.localName === 'grayscl') ? 'grayscale(1) ' : '') + (lu ? `brightness(${1 + q(lu, 'bright')}) contrast(${1 + q(lu, 'contrast')})` : '');
        return { t: 'img', src: r.target, crop: ['l', 't', 'r', 'b'].map(k => q(sr, k)), str: ['l', 't', 'r', 'b'].map(k => q(st, k)), tile: tl && { sx: num(tl, 'sx', 1e5) / 1e5, sy: num(tl, 'sy', 1e5) / 1e5, tx: num(tl, 'tx', 0) * PX, ty: num(tl, 'ty', 0) * PX }, op: am ? num(am, 'amt', 1e5) / 1e5 : 1, flt: flt.trim() }; }
      case 'pattFill': return { t: 'patt', p: attr(e, 'prst', 'pct50'), fg: color(kid(e, 'fgClr'), c) || { r: 0, g: 0, b: 0, a: 1 }, bg: color(kid(e, 'bgClr'), c) || { r: 255, g: 255, b: 255, a: 1 } };
      case 'grpFill': return c.grp || null;
    }
    return null;
  }
  // pulangkan nilai atribut fill/stroke; cipta definisi bila perlu
  paint(f, w, h, defs, svg, d) {
    if (!f || f.t === 'none') return null;
    if (f.t === 'solid') return css(f.c);
    const id = 'g' + (++uid);
    if (f.t === 'grad') {
      let g;
      if (f.path) { const cx = (f.fr[0] + 1 - f.fr[2]) / 2 * w, cy = (f.fr[1] + 1 - f.fr[3]) / 2 * h;
        const mx = Math.max(cx, w - cx), my = Math.max(cy, h - cy), R = f.path === 'circle' ? Math.hypot(mx, my) : Math.max(mx, my) * 1.05;
        g = S('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx, cy, r: R || 1 });
      } else { let a = f.ang * Math.PI / 180; if (f.scaled && w && h) a = Math.atan2(Math.sin(a) * h, Math.cos(a) * w);
        const dx = Math.cos(a), dy = Math.sin(a), l = (Math.abs(w * dx) + Math.abs(h * dy)) / 2 || 1;
        g = S('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: w / 2 - dx * l, y1: h / 2 - dy * l, x2: w / 2 + dx * l, y2: h / 2 + dy * l }); }
      for (const [p, c] of f.st) g.append(S('stop', { offset: p, 'stop-color': css({ ...c, a: 1 }), 'stop-opacity': c.a }));
      defs.append(g); return `url(#${id})`;
    }
    if (f.t === 'patt') {
      const p = f.p, pt = S('pattern', { id, width: 8, height: 8, patternUnits: 'userSpaceOnUse' }, S('rect', { width: 8, height: 8, fill: css(f.bg) })), fg = css(f.fg);
      const ln = (d, sw) => pt.append(S('path', { d, stroke: fg, 'stroke-width': sw, fill: 'none' })), W = /^(dk|wd)/.test(p) ? 2.4 : 1.2;
      if (/UpDiag/.test(p)) ln('M-2 2L2 -2M0 8L8 0M6 10L10 6', W); else if (/DnDiag/.test(p)) ln('M-2 6L2 10M0 0L8 8M6 -2L10 2', W);
      else if (/diagCross|openDmnd|trellis/i.test(p)) ln('M0 0L8 8M8 0L0 8', W); else if (/(cross|Grid)$/i.test(p)) ln('M0 4H8M4 0V8', W);
      else if (/Horz|^horz/.test(p)) ln('M0 2H8M0 6H8', W); else if (/Vert|^vert/.test(p)) ln('M2 0V8M6 0V8', W);
      else { const k = Math.min(.95, (parseInt(p.replace(/\D/g, '')) || 50) / 100), r = Math.sqrt(k) * 4; for (const [a, b] of [[0, 0], [4, 4]]) pt.append(S('rect', { x: a, y: b, width: r, height: r, fill: fg })); }
      defs.append(pt); return `url(#${id})`;
    }
    if (f.t === 'img') {
      const cp = S('clipPath', { id }, S('path', { d })); defs.append(cp);
      const g = S('g', { 'clip-path': `url(#${id})`, opacity: f.op < 1 ? f.op : null }); if (f.flt) g.style.filter = f.flt; svg.append(g);
      if (f.tile) { const pid = 'g' + (++uid), im = S('image', { preserveAspectRatio: 'none' }), pt = S('pattern', { id: pid, patternUnits: 'userSpaceOnUse', x: f.tile.tx, y: f.tile.ty, width: 64, height: 64 }, im); defs.append(pt);
        g.append(S('path', { d, fill: `url(#${pid})` }));
        this.img(f.src, u => { im.setAttribute('href', u); const q = new Image(); q.onload = () => { const a = q.naturalWidth * f.tile.sx, b = q.naturalHeight * f.tile.sy; for (const e of [im, pt]) { e.setAttribute('width', a); e.setAttribute('height', b); } }; q.src = u; });
        return null; }
      const [l, t, r, b] = f.str, bx = l * w, by = t * h, bw = w * (1 - l - r), bh = h * (1 - t - b), [cl, ct, cr, cb] = f.crop;
      const iw = bw / Math.max(.001, 1 - cl - cr), ih = bh / Math.max(.001, 1 - ct - cb);
      const im = S('image', { preserveAspectRatio: 'none', x: bx - cl * iw, y: by - ct * ih, width: iw, height: ih }); g.append(im);
      this.img(f.src, u => im.setAttribute('href', u)); return null;
    }
    return null;
  }
  line(sp, style, c) {
    const pr = kid(sp, 'ln'), ref = kid(style, 'lnRef'), idx = num(ref, 'idx', 0); let base = null, bc = c;
    if (idx) { base = kids(kid(this.theme.fmt, 'lnStyleLst'))[idx - 1]; bc = { ...c, ph: color(ref, c) }; }
    if (!pr && !base) return null;
    const f = pr && this.fill(pr, c) || base && this.fill(base, bc); if (!f || f.t === 'none' || f.t === 'img') return null;
    const g = (n) => kid(pr, n) || kid(base, n), w = num(pr, 'w', num(base, 'w', 9525)) * PX;
    const dash = attr(g('prstDash'), 'val', 'solid'), cust = kid(pr, 'custDash');
    const DS = { dot: [1, 3], sysDot: [1, 1], dash: [4, 3], sysDash: [3, 1], lgDash: [8, 3], dashDot: [4, 3, 1, 3], sysDashDot: [3, 1, 1, 1], lgDashDot: [8, 3, 1, 3], lgDashDotDot: [8, 3, 1, 3, 1, 3], sysDashDotDot: [3, 1, 1, 1, 1, 1] };
    const cap = attr(pr, 'cap', attr(base, 'cap', 'flat')), ds = cust ? kids(cust).flatMap(q => [num(q, 'd', 1e5) / 1e5, num(q, 'sp', 1e5) / 1e5]) : DS[dash];
    return { f, w: Math.max(w, .35), dash: ds && ds.map(q => q * Math.max(w, 1)).join(' '), cap: { rnd: 'round', sq: 'square' }[cap] || 'butt',
      join: g('round') ? 'round' : g('bevel') ? 'bevel' : 'miter', head: g('headEnd'), tail: g('tailEnd') };
  }
  marker(e, col, defs, start, lw) {
    const t = attr(e, 'type', 'none'); if (t === 'none') return null;
    const k = { sm: 2, med: 3, lg: 5 }, W = k[attr(e, 'w', 'med')], L = k[attr(e, 'len', 'med')], id = 'g' + (++uid), m = lw < 2.6 ? 2.6 / lw : 1;
    const d = { triangle: 'M0 0L10 5L0 10Z', stealth: 'M0 0L10 5L0 10L3.3 5Z', diamond: 'M0 5L5 0L10 5L5 10Z', oval: 'M0 5A5 5 0 1 1 10 5A5 5 0 1 1 0 5Z', arrow: 'M1 0L10 5L1 10' }[t]; if (!d) return null;
    const c = /oval|diamond/.test(t);
    defs.append(S('marker', { id, viewBox: '0 0 10 10', refX: c ? 5 : 9, refY: 5, markerWidth: L * m, markerHeight: W * m, preserveAspectRatio: 'none', orient: start ? 'auto-start-reverse' : 'auto', overflow: 'visible' },
      S('path', t === 'arrow' ? { d, fill: 'none', stroke: col, 'stroke-width': 10 / W / m } : { d, fill: col })));
    return `url(#${id})`;
  }
  effects(pr, style, c) {
    let l = kid(pr, 'effectLst'), cc = c; const ref = kid(style, 'effectRef'), i = num(ref, 'idx', 0);
    if (!l && i) { l = kid(kids(kid(this.theme.fmt, 'effectStyleLst'))[i - 1], 'effectLst'); cc = { ...c, ph: color(ref, c) }; }
    const o = { f: [], refl: null, soft: 0 }; if (!l) return o;
    for (const e of kids(l)) {
      const r = num(e, 'blurRad', num(e, 'rad', 0)) * PX;
      if (e.localName === 'outerShdw' || e.localName === 'prstShdw') { const a = num(e, 'dir', 0) / 60000 * Math.PI / 180, d = num(e, 'dist', 0) * PX, k = color(e, cc); if (k) o.f.push(`drop-shadow(${px(Math.cos(a) * d)} ${px(Math.sin(a) * d)} ${px(r / 2)} ${css(k)})`); }
      else if (e.localName === 'glow') { const k = color(e, cc); if (k) o.f.push(`drop-shadow(0 0 ${px(r / 2)} ${css(k)})`, `drop-shadow(0 0 ${px(r / 4)} ${css(k)})`); }
      else if (e.localName === 'softEdge') o.soft = r;
      else if (e.localName === 'blur') o.f.push(`blur(${px(r / 2)})`);
      else if (e.localName === 'reflection') o.refl = { a: num(e, 'stA', 1e5) / 1e5, e: num(e, 'endPos', 1e5) / 1e5, d: num(e, 'dist', 0) * PX };
    }
    return o;
  }
  applyFx(el, fx, defsHost) {
    const f = [...fx.f];
    if (fx.soft) { const id = 'g' + (++uid), r = fx.soft; defsHost.append(S('filter', { id, x: '-5%', y: '-5%', width: '110%', height: '110%' }, S('feMorphology', { in: 'SourceAlpha', operator: 'erode', radius: r * .55 }), S('feGaussianBlur', { stdDeviation: r * .35, result: 'b' }), S('feComposite', { in: 'SourceGraphic', in2: 'b', operator: 'in' }))); f.unshift(`url(#${id})`); }
    if (f.length) el.style.filter = f.join(' ');
    if (fx.refl) el.style.webkitBoxReflect = `below ${px(fx.refl.d)} linear-gradient(transparent ${Math.round((1 - fx.refl.e) * 100)}%, rgba(0,0,0,${fx.refl.a}))`;
  }
  // tr: petakan koordinat kumpulan -> px
  box(xf, tr) {
    const o = kid(xf, 'off'), e = kid(xf, 'ext'); if (!o || !e) return null;
    const x = num(o, 'x', 0) * PX, y = num(o, 'y', 0) * PX, w = num(e, 'cx', 0) * PX, h = num(e, 'cy', 0) * PX, rot = num(xf, 'rot', 0) / 60000;
    const q = Math.abs(((rot % 180) + 180) % 180 - 90) < 45, sx = q ? tr.sy : tr.sx, sy = q ? tr.sx : tr.sy;
    const cx = (x + w / 2 - tr.ox) * tr.sx, cy = (y + h / 2 - tr.oy) * tr.sy, W = w * sx, Hh = h * sy;
    return { x: cx - W / 2, y: cy - Hh / 2, w: W, h: Hh, rot, fh: bool(xf, 'flipH', false), fv: bool(xf, 'flipV', false) };
  }
  shapes(tree, c, host, tr, inherited) {
    for (const s of kids(tree)) {
      try {
        switch (s.localName) {
          case 'sp': case 'cxnSp': this.sp(s, c, host, tr, inherited); break;
          case 'pic': this.sp(s, c, host, tr, inherited); break;
          case 'grpSp': this.group(s, c, host, tr, inherited); break;
          case 'graphicFrame': this.frame(s, c, host, tr, inherited); break;
        }
      } catch (e) { console.warn('bentuk dilangkau', e); }
    }
  }
  wrap(s, b, host, tr, inherited) {
    const el = H('sh', { left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
    if (b.rot) el.style.transform = `rotate(${b.rot}deg)`;
    const nv = kids(s).find(k => /^nv/.test(k.localName)), cn = kid(nv, 'cNvPr');
    if (bool(cn, 'hidden', false)) el.style.display = 'none';
    const alt = attr(cn, 'descr'); if (alt) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', alt); }
    if (!inherited) { const id = attr(cn, 'id'), info = { el, x: b.x + tr.bx, y: b.y + tr.by, w: b.w, h: b.h, rot: b.rot || 0, name: attr(cn, 'name', ''), id, paras: [], top: host === this.el, kind: s.localName };
      if (id && !this.map.has(id)) this.map.set(id, info); el._i = info; }
    this.link(kid(cn, 'hlinkClick'), el, inherited === 1 ? this._lc : null);
    host.append(el); return el;
  }
  link(h, el, c) {
    if (!h) return; const a = attr(h, 'action', ''), r = (c || this._c || this.cs).rels[rid(h, 'id')];
    let nav; if (/hlinksldjump/.test(a) && r) { const i = this.deck.slides.indexOf(r.target); if (i >= 0) nav = 's' + i; }
    else if (/hlinkshowjump/.test(a)) nav = { nextslide: 'next', previousslide: 'prev', firstslide: 's0', lastslide: 's' + (this.deck.slides.length - 1), endshow: 'end' }[(a.split('jump=')[1] || '').toLowerCase()];
    else if (r && r.ext && /^(https?:|mailto:|tel:)/i.test(r.target)) nav = 'u' + r.target;
    if (nav) { el.dataset.nav = nav; el.classList.add('lk'); }
  }
  group(s, c, host, tr, inh) {
    const xf = at(s, 'grpSpPr/xfrm'), pr = kid(s, 'grpSpPr'), b = this.box(xf, tr);
    if (!b) return this.shapes(s, c, host, tr, inh);
    const co = kid(xf, 'chOff'), ce = kid(xf, 'chExt'), cw = num(ce, 'cx', 0) * PX || 1, chh = num(ce, 'cy', 0) * PX || 1;
    const el = this.wrap(s, b, host, tr, inh); let inner = el;
    if (b.fh || b.fv) { inner = H('fl', { transform: `scale(${b.fh ? -1 : 1},${b.fv ? -1 : 1})` }); el.append(inner); }
    this.shapes(s, { ...c, grp: this.fill(pr, c) || c.grp }, inner, { ox: num(co, 'x', 0) * PX, oy: num(co, 'y', 0) * PX, sx: b.w / cw || 1, sy: b.h / chh || 1, bx: b.x + tr.bx, by: b.y + tr.by }, inh);
    const fx = this.effects(pr, null, c); if (fx.f.length || fx.refl) this.applyFx(el, fx, el);
  }
  phChain(ph) {
    if (!ph) return []; const t = attr(ph, 'type', 'body'), ix = attr(ph, 'idx'), out = [];
    const list = (r) => kids(at(r, 'cSld/spTree')).map(e => { const n = kids(e).find(k => /^nv/.test(k.localName)), p = at(n, 'nvPr/ph'); return p && [e, attr(p, 'type', 'body'), attr(p, 'idx')]; }).filter(Boolean);
    const T = { ctrTitle: 'title', subTitle: 'body', obj: 'body', tbl: 'body', chart: 'body', dgm: 'body', media: 'body', clipArt: 'body', pic: 'body' }, k = x => T[x] || x;
    const ls = list(this.L), l = (ix != null && ls.find(q => q[2] === ix)) || ls.find(q => q[1] === t && (ix == null || q[2] == null)) || ls.find(q => k(q[1]) === k(t) && k(t) !== 'body');
    if (l) out.push([l[0], this.cl]);
    const mt = k(l ? l[1] : t), m = list(this.M).find(q => k(q[1]) === mt); if (m) out.push([m[0], this.cm]);
    return out;
  }
  sp(s, c, host, tr, inh) {
    this._c = c; this._lc = c;
    const nv = kids(s).find(k => /^nv/.test(k.localName)), ph = at(nv, 'nvPr/ph'), pic = s.localName === 'pic';
    if (inh === 1 && ph) return;
    const ch = this.phChain(ph), body = kid(s, 'txBody'), pr = kid(s, 'spPr'), style = kid(s, 'style');
    const hasText = body && kids(body, 'p').some(p => kids(p).some(r => /^(r|fld)$/.test(r.localName)));
    if (ph && !hasText && !pic && !kid(pr, 'blipFill') && !(this.fill(pr || s, c))) return;
    let b = this.box(kid(pr, 'xfrm'), tr); if (!b) for (const [e] of ch) if (b = this.box(at(e, 'spPr/xfrm'), tr)) break;
    if (!b) return;
    const el = this.wrap(s, b, host, tr, inh);
    // geometri
    const cg = kid(pr, 'custGeom'); let pg = kid(pr, 'prstGeom'); if (!cg && !pg) for (const [e] of ch) if (pg = at(e, 'spPr/prstGeom')) break;
    const adj = {}; for (const g of kids(kid(pg, 'avLst'))) adj[attr(g, 'name')] = attr(g, 'fmla');
    const prst = attr(pg, 'prst', 'rect'), geo = shapeGeom(cg ? customDef(cg) : presetDef(prst), cg ? null : adj, b.w, b.h);
    let f = null;
    if (pic) { f = this.fill(s, c); if (kid(pr, 'solidFill') || kid(pr, 'gradFill')) this._under = this.fill(pr, c); }
    else { f = this.fill(pr, c); if (!f) for (const [e, ec] of ch) if (f = this.fill(kid(e, 'spPr'), ec)) break;
      if (!f && style) { const r = kid(style, 'fillRef'); f = this.styleFill(num(r, 'idx', 0), color(r, c), c); } }
    if (s.localName === 'cxnSp') f = null;
    let ln = this.line(pr, style, c); if (!ln && !kid(pr, 'ln')) for (const [e, ec] of ch) if (ln = this.line(kid(e, 'spPr'), null, ec)) break;
    const has = f && f.t !== 'none' || ln, fx = this.effects(pr, style, c);
    if (has) {
      const svg = S('svg', { width: px(Math.max(1, b.w)), height: px(Math.max(1, b.h)), class: 'gm' }), defs = S('defs'); svg.append(defs);
      if (b.fh || b.fv) { svg.style.transform = `scale(${b.fh ? -1 : 1},${b.fv ? -1 : 1})`; svg.style.transformOrigin = `${px(b.w / 2)} ${px(b.h / 2)}`; }
      const col = ln && (ln.f.t === 'solid' ? css(ln.f.c) : ln.f.t === 'grad' ? css(ln.f.st[ln.f.st.length - 1][1]) : '#000');
      const under = this._under; this._under = null;
      if (f && f.t === 'img') { const d = geo.paths.filter(p => p.fill !== 'none').map(p => p.d).join(' '); if (under) { const u = this.paint(under, b.w, b.h, defs, svg, d); if (u) svg.append(S('path', { d, fill: u })); } this.paint(f, b.w, b.h, defs, svg, d); }
      const fp = f && f.t !== 'img' ? this.paint(f, b.w, b.h, defs, svg, '') : null, sp = ln && this.paint(ln.f, b.w, b.h, defs, svg, '');
      for (const p of geo.paths) {
        const a = { d: p.d, fill: 'none' };
        if (fp && p.fill !== 'none') a.fill = fp;
        if (sp && p.stroke) { a.stroke = sp; a['stroke-width'] = +ln.w.toFixed(2); a['stroke-linejoin'] = ln.join; if (ln.cap !== 'butt') a['stroke-linecap'] = ln.cap; if (ln.dash) a['stroke-dasharray'] = ln.dash;
          if (p.open) { if (ln.head) a['marker-start'] = this.marker(ln.head, col, defs, 1, ln.w); if (ln.tail) a['marker-end'] = this.marker(ln.tail, col, defs, 0, ln.w); } }
        // stroke gradien pada garis lurus: bbox kosong tidak jadi masalah kerana userSpaceOnUse
        if (a.fill === 'none' && !a.stroke) continue;
        svg.append(S('path', a));
        const sh = { darken: 'rgba(0,0,0,.4)', darkenLess: 'rgba(0,0,0,.2)', lighten: 'rgba(255,255,255,.4)', lightenLess: 'rgba(255,255,255,.2)' }[p.fill];
        if (sh && fp) svg.append(S('path', { d: p.d, fill: sh }));
      }
      this.applyFx(svg, fx, defs); el.append(svg); if (el._i) el._i.svg = svg;
    }
    this.mediaOf(s, nv, c, el, b, inh);
    if (body && hasText) {
      const chain = ch.map(q => kid(q[0], 'txBody')), t = this.text(body, chain, ph, style, c, geo.rect, b, inh);
      if (!has && (fx.f.length || fx.refl)) this.applyFx(t.box, fx, el);
      if (b.fv) t.box.style.transform = 'rotate(180deg) ' + (t.box.style.transform || '');
      el.append(t.box); if (el._i) { el._i.paras = t.paras; el._i.txt = t.box; }
    }
  }
  mediaOf(s, nv, c, el, b, inh) {
    const np = kid(nv, 'nvPr'), v = kid(np, 'videoFile') || kid(np, 'quickTimeFile'), a = kid(np, 'audioFile') || kid(np, 'wavAudioFile'); if (!v && !a || inh) return;
    let src = null, trim = null; const ex = [...np.getElementsByTagName('*')].find(e => e.localName === 'media');
    if (ex) { src = c.rels[rid(ex, 'embed')]; const t = kid(ex, 'trim'); if (t) trim = [num(t, 'st', 0) / 1000, num(t, 'end', 0) / 1000]; }
    if (!src) src = c.rels[rid(v || a, 'link') || rid(v || a, 'embed')];
    if (!src || src.ext) { this.deck.warn.add('media:luar'); return; }
    if (!(v ? WEB_VID : WEB_AUD).test(src.target)) { this.deck.warn.add('media:' + src.target.split('.').pop().toUpperCase()); return; }
    const m = document.createElement(v ? 'video' : 'audio'); m.playsInline = true; m.setAttribute('playsinline', ''); m.setAttribute('webkit-playsinline', ''); m.preload = 'auto'; m.disablePictureInPicture = true;
    m.setAttribute('controlslist', 'nodownload'); m.className = 'av'; m.oncontextmenu = () => false; if (v) el.append(m);
    const info = { m, el, path: src.target, video: !!v, trim, id: el._i?.id, loop: false, trig: false }; this.media.push(info); el.classList.add('mv'); if (el._i) el._i.media = info;
    m.addEventListener('timeupdate', () => { if (v && m.currentTime > 0) m.classList.add('on'); if (trim && trim[1] && m.duration && m.currentTime >= m.duration - trim[1]) info.loop ? m.currentTime = trim[0] : m.pause(); });
    info.load = () => info.p || (info.p = this.deck.store.url(src.target).then(u => { m.src = u; if (trim) m.currentTime = trim[0]; }));
  }
  /* ---------- teks ---------- */
  rpr(o, e, c) { // gabung sifat run
    if (!e) return;
    const g = (k, a, f) => { const v = attr(e, a); if (v != null) o[k] = f ? f(v) : v; }, B = v => v === '1' || v === 'true';
    g('sz', 'sz', v => +v / 75); g('b', 'b', B); g('i', 'i', B); g('u', 'u', v => v !== 'none'); g('st', 'strike', v => v !== 'noStrike'); g('cap', 'cap'); g('spc', 'spc', v => +v / 75); g('bl', 'baseline', v => +v / 1e5);
    const f = this.fill(e, c); if (f) o.f = f;
    const l = kid(e, 'ln'); if (l) { const q = this.fill(l, c); o.ln = q && q.t !== 'none' ? { w: num(l, 'w', 9525) * PX, c: q.t === 'solid' ? css(q.c) : q.st ? css(q.st[0][1]) : '#000' } : null; }
    for (const k of ['latin', 'ea', 'cs', 'sym']) { const t = attr(kid(e, k), 'typeface'); if (t) o[k] = t; }
    const ef = kid(e, 'effectLst'); if (ef) o.sh = this.effects(e, null, c).f.filter(x => /^drop/.test(x)).map(x => x.slice(12, -1)).join(',');
    const hl = kid(e, 'highlight'); if (hl) o.hl = css(color(hl, c));
  }
  ppr(o, e, c) {
    if (!e) return; const g = (k, a, f) => { const v = attr(e, a); if (v != null) o[k] = f ? f(v) : v; }, E = v => +v * PX;
    g('al', 'algn'); g('ml', 'marL', E); g('mr', 'marR', E); g('ind', 'indent', E); g('rtl', 'rtl', v => v === '1'); g('tab', 'defTabSz', E);
    const sp = n => { const q = kid(e, n); if (!q) return; const p = kid(q, 'spcPct'), t = kid(q, 'spcPts'); const pv = attr(p, 'val', ''); return p ? { p: /%$/.test(pv) ? parseFloat(pv) / 100 : +pv / 1e5 } : { t: num(t, 'val', 0) / 75 }; };
    o.ls = sp('lnSpc') || o.ls; o.sb = sp('spcBef') || o.sb; o.sa = sp('spcAft') || o.sa;
    for (const k of kids(e)) switch (k.localName) {
      case 'buNone': o.bu = null; break; case 'buChar': o.bu = { ch: attr(k, 'char', '•') }; break;
      case 'buAutoNum': o.bu = { nt: attr(k, 'type', 'arabicPeriod'), at: num(k, 'startAt', 1) }; break;
      case 'buBlip': { const r = c.rels[rid(kid(k, 'blip'), 'embed')]; o.bu = r ? { im: r.target } : { ch: '•' }; break; }
      case 'buClr': o.bc = color(k, c); break; case 'buClrTx': o.bc = null; break;
      case 'buSzPct': o.bs = { p: num(k, 'val', 1e5) / 1e5 }; break; case 'buSzPts': o.bs = { t: num(k, 'val', 1200) / 75 }; break; case 'buSzTx': o.bs = null; break;
      case 'buFont': o.bf = attr(k, 'typeface'); break; case 'buFontTx': o.bf = null; break;
    }
    this.rpr(o.r, kid(e, 'defRPr'), c);
  }
  face(o) { const F = this.theme.fonts, r = t => ({ '+mj-lt': F.mj, '+mn-lt': F.mn, '+mj-ea': F.mjea, '+mn-ea': F.mnea, '+mj-cs': '', '+mn-cs': '' })[t] ?? t; const l = r(o.latin || '+mn-lt') || 'Calibri', e = r(o.ea || ''); if (l) this.deck.fonts = (this.deck.fonts || new Set()).add(l); return [l, e].filter(Boolean); }
  runStyle(sp, o, k) {
    const st = sp.style, fc = this.face(o), sz = (o.sz || 24) * k; st.fontFamily = fontStack(fc); st.fontSize = px(sz * (o.bl ? .66 : 1));
    if (o.b) st.fontWeight = 700; if (o.i) st.fontStyle = 'italic';
    const td = (o.u ? 'underline ' : '') + (o.st ? 'line-through' : ''); if (td) st.textDecoration = td.trim();
    if (o.cap === 'all') st.textTransform = 'uppercase'; else if (o.cap === 'small') st.fontVariantCaps = 'small-caps';
    if (o.spc) st.letterSpacing = px(o.spc * k); if (o.bl) { st.verticalAlign = (o.bl * 100) + '%'; st.lineHeight = 0; }
    const f = o.f; if (f) { if (f.t === 'solid') st.color = css(f.c); else if (f.t === 'none') st.color = 'transparent';
      else if (f.t === 'grad') { st.backgroundImage = f.path ? `radial-gradient(${f.st.map(q => css(q[1]) + ' ' + q[0] * 100 + '%')})` : `linear-gradient(${f.ang + 90}deg,${f.st.map(q => css(q[1]) + ' ' + q[0] * 100 + '%')})`; st.webkitBackgroundClip = st.backgroundClip = 'text'; st.color = 'transparent'; }
      else if (f.t === 'img') this.img(f.src, u => { st.background = `url(${u}) center/cover`; st.webkitBackgroundClip = st.backgroundClip = 'text'; st.color = 'transparent'; }); }
    if (o.ln) { st.webkitTextStroke = `${px(o.ln.w)} ${o.ln.c}`; st.paintOrder = 'stroke fill'; } if (o.sh) st.textShadow = o.sh; if (o.hl) st.backgroundColor = o.hl;
    return sz * lineFactor(fc[0], o.b, o.i);
  }
  text(body, chain, ph, style, c, rect, b, inh, cell) {
    const bps = [kid(body, 'bodyPr'), ...chain.map(q => kid(q, 'bodyPr'))].filter(Boolean), A = (n, d) => { for (const p of bps) { const v = attr(p, n); if (v != null) return v; } return d; };
    const ins = cell ? cell.ins : [A('lIns', 91440), A('tIns', 45720), A('rIns', 91440), A('bIns', 45720)].map(v => +v * PX);
    const vert = cell ? cell.vert || 'horz' : A('vert', 'horz'), anc = cell ? cell.anchor : A('anchor', 't'), wrap = A('wrap', 'square'), cols = +A('numCol', 1), cr = +A('rot', 0) / 60000;
    let fit = null; for (const p of bps) { const q = kid(p, 'normAutofit') || kid(p, 'noAutofit') || kid(p, 'spAutoFit'); if (q) { fit = q; break; } }
    const k0 = fit && fit.localName === 'normAutofit' ? num(fit, 'fontScale', 1e5) / 1e5 : 1, lr = fit && fit.localName === 'normAutofit' ? num(fit, 'lnSpcReduction', 0) / 1e5 : 0;
    let [l, t, r, bt] = rect, w = r - l, h = bt - t; const box = H('tb'), rot = vert === 'vert' || vert === 'eaVert' && false ? 90 : vert === 'vert270' ? -90 : 0;
    if (rot) { const cx = l + w / 2, cy = t + h / 2;[w, h] = [h, w]; l = cx - w / 2; t = cy - h / 2; }
    Object.assign(box.style, { left: px(l), top: px(t), width: px(w), height: px(h), padding: ins.map((_, i) => px(ins[[1, 2, 3, 0][i]])).join(' '), justifyContent: { t: 'flex-start', ctr: 'center', b: 'flex-end' }[anc] || 'flex-start' });
    if (rot || cr) box.style.transform = `rotate(${rot + cr}deg)`; if (/eaVert|wordArt|mongolian/.test(vert)) { box.style.writingMode = 'vertical-rl'; if (/wordArt/.test(vert)) box.style.textOrientation = 'upright'; }
    const inner = H('ti'); if (wrap === 'none') { inner.classList.add('nw'); } if (cols > 1) { inner.style.columnCount = cols; inner.style.columnGap = px(+A('spcCol', 0) * PX); inner.style.columnFill = 'auto'; inner.style.height = '100%'; }
    if (A('anchorCtr') === '1') { inner.style.width = 'fit-content'; inner.style.alignSelf = 'center'; }
    box.append(inner);
    // gaya warisan: rendah -> tinggi
    const pt = ph && attr(ph, 'type', 'body'), isT = pt === 'title' || pt === 'ctrTitle', isB = ph && !/^(title|ctrTitle|dt|ftr|sldNum)$/.test(pt);
    const styles = [[kid(this.tx, isT ? 'titleStyle' : isB ? 'bodyStyle' : 'otherStyle'), this.cm || c]];
    if (!ph) styles.push([this.deck.defText, this.cm || c]);
    const own = [...chain].map((q, i) => [kid(q, 'lstStyle'), i === chain.length - 1 && chain.length > 1 ? this.cm : this.cl || c]).reverse(); own.push([kid(body, 'lstStyle'), c]);
    const fr = kid(style, 'fontRef'), fc = fr && color(fr, c), fidx = attr(fr, 'idx');
    const paras = [], ctr = {}; let first = true;
    for (const p of kids(body, 'p')) {
      const pp = kid(p, 'pPr'), lv = num(pp, 'lvl', 0), o = { r: {} }, L = 'lvl' + (lv + 1) + 'pPr';
      for (const [s, sc] of styles) { this.ppr(o, kid(s, 'defPPr'), sc); this.ppr(o, kid(s, L), sc); }
      if (fc) o.r.f = { t: 'solid', c: fc }; if (fidx === 'major') o.r.latin = '+mj-lt'; else if (fidx === 'minor') o.r.latin = '+mn-lt';
      if (cell && cell.r) Object.assign(o.r, cell.r);
      for (const [s, sc] of own) { this.ppr(o, kid(s, 'defPPr'), sc); this.ppr(o, kid(s, L), sc); }
      this.ppr(o, pp, c);
      const d = H('p'), st = d.style; paras.push(d); inner.append(d);
      st.textAlign = { ctr: 'center', r: 'right', just: 'justify', dist: 'justify', justLow: 'justify' }[o.al] || (o.rtl ? 'right' : 'left'); if (o.rtl) d.dir = 'rtl';
      const ml = o.ml || 0, ind = o.ind || 0; if (ml) st.paddingLeft = px(ml); if (o.mr) st.paddingRight = px(o.mr); if (ind) st.textIndent = px(ind); if (o.tab) st.tabSize = px(o.tab);
      const runs = kids(p).filter(q => /^(r|br|fld)$/.test(q.localName)); let mx = 0, fo = null, any = false; const lsp = o.ls && o.ls.p ? Math.max(.3, o.ls.p - lr) : 1 - lr;
      const lh = n => o.ls && o.ls.t != null ? px(o.ls.t) : px(n * lsp);
      for (const q of runs) {
        const ro = { ...o.r }; this.rpr(ro, kid(q, 'rPr'), c); 
        if (q.localName === 'br') { const bs = document.createElement('span'); bs.textContent = '\u200b'; const n = this.runStyle(bs, { ...ro, bl: 0 }, k0); bs.style.lineHeight = lh(n); mx = Math.max(mx, n); d.append(bs, document.createElement('br')); continue; }
        const lk = at(q, 'rPr/hlinkClick'), sp = document.createElement('span');
        if (lk && (rid(lk, 'id') || attr(lk, 'action'))) { this.link(lk, sp, c); if (sp.dataset.nav && ![...lk.getElementsByTagName('*')].some(e => e.localName === 'hlinkClr')) { ro.u = true; const hc = this.theme.scheme[c.map.hlink || 'hlink']; if (hc) ro.f = { t: 'solid', c: hc }; } }
        let tx = kid(q, 't')?.textContent || ''; if (q.localName === 'fld' && attr(q, 'type') === 'slidenum') tx = String(this.index + 1 + (num(this.deck.pres, 'firstSlideNum', 1) - 1));
        const sym = ro.sym && /wingdings|symbol|webdings/i.test(ro.sym) ? ro.sym : /wingdings|webdings|^symbol$/i.test(ro.latin || '') ? ro.latin : null; if (sym) { tx = symbol(tx); ro.latin = 'Arial'; }
        sp.textContent = tx.replace(/\v|_x000B_/g, '\n'); const n = this.runStyle(sp, ro, k0); if (!ro.bl) { sp.style.lineHeight = lh(n); mx = Math.max(mx, n); } if (!fo) fo = ro; any = any || tx.length; d.append(sp);
      }
      if (!any && !(runs.length && fo)) { const eo = { ...o.r }; this.rpr(eo, kid(p, 'endParaRPr'), c); const sp = document.createElement('span'); mx = this.runStyle(sp, eo, k0); sp.textContent = '\u200b'; sp.style.lineHeight = lh(mx); d.append(sp); fo = fo || eo; }
      st.lineHeight = '0'; st.fontSize = '1px';
      const sv = q => !q ? 0 : q.p != null ? q.p * (fo?.sz || 24) * k0 * 1.2 : q.t * (k0 < 1 ? k0 : 1);
      if (!first && o.sb) st.marginTop = px(sv(o.sb)); if (o.sa) st.marginBottom = px(sv(o.sa)); first = false;
      for (const n in ctr) if (+n > lv) delete ctr[n];
      if (o.bu && any) {
        const bu = document.createElement('span'); bu.className = 'bu'; const bo = { ...(fo || o.r), u: false, st: false, bl: 0, hl: null, cap: null };
        if (o.bs) bo.sz = o.bs.p ? bo.sz * o.bs.p : o.bs.t; if (o.bc) bo.f = { t: 'solid', c: o.bc };
        if (o.bu.nt) { const key = o.bu.nt + o.bu.at; if (!ctr[lv] || ctr[lv].key !== key) ctr[lv] = { key, n: o.bu.at }; else ctr[lv].n++; bu.textContent = autonum(o.bu.nt, ctr[lv].n); }
        else { delete ctr[lv]; if (o.bu.im) { const im = new Image(); im.style.height = '.8em'; this.img(o.bu.im, u => im.src = u); bu.append(im); } else { const sy = o.bf && /wingdings|symbol|webdings/i.test(o.bf); bu.textContent = sy ? symbol(o.bu.ch) : o.bu.ch; if (o.bf) bo.latin = sy ? 'Arial' : o.bf; } }
        this.runStyle(bu, bo, k0); bu.style.lineHeight = '1'; if (ind < 0) bu.style.minWidth = px(-ind); else bu.style.marginRight = '.35em'; d.prepend(bu);
      } else if (!o.bu) delete ctr[lv];
    }
    if (fit && fit.localName === 'normAutofit' && !cell) { box._fit = true; (this.fits = this.fits || []).push([box, inner]); }
    return { box, paras };
  }
  // dipanggil selepas elemen berada dalam dokumen
  layout() {
    for (const [box, inner] of this.fits || []) { const cs = getComputedStyle(box), av = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (av > 0 && inner.offsetHeight > av * 1.02) { const z = Math.max(.5, av / inner.offsetHeight); let s = Math.sqrt(z) * .99; for (let i = 0; i < 6; i++) { inner.style.zoom = s; if (inner.getBoundingClientRect().height / box.getBoundingClientRect().height * box.clientHeight <= av * 1.02) break; s *= .95; } } }
    this.fits = null;
  }
  /* ---------- jadual, carta, SmartArt ---------- */
  frame(s, c, host, tr, inh) {
    this._c = c; let b = this.box(kid(s, 'xfrm'), tr); const ph = at(s, 'nvGraphicFramePr/nvPr/ph');
    if (!b && ph) for (const [e] of this.phChain(ph)) if (b = this.box(at(e, 'spPr/xfrm'), tr)) break;
    if (!b) return; const gd = at(s, 'graphic/graphicData'), k = gd && gd.firstElementChild; if (!k) return;
    const el = this.wrap(s, b, host, tr, inh);
    if (k.localName === 'tbl') return this.table(k, c, el, b);
    if (k.localName === 'chart') { const r = c.rels[rid(k, 'id')], x = r && this.deck.xml(r.target);
      if (x && x.localName === 'chartSpace') { const cc = { ...c, rels: this.deck.rels(r.target) }; const g = drawChart(x, b.w, b.h, { color: e => color(e, cc), fill: e => e && this.fill(e, cc), css, scheme: this.theme.scheme, stack: fontStack([this.theme.fonts.mn || 'Calibri']) }); el.append(g); } else this.deck.warn.add('chart'); return; }
    if (k.localName === 'relIds') {
      const dm = c.rels[rid(k, 'dm')], x = dm && this.deck.xml(dm.target); let dr = null; if (x) { const e = [...x.getElementsByTagName('*')].find(q => q.localName === 'dataModelExt'); if (e) dr = c.rels[attr(e, 'relId')]; }
      if (!dr) dr = Object.values(c.rels).find(q => q.type === 'diagramDrawing'); const d = dr && this.deck.xml(dr.target);
      if (d) this.shapes(kid(d, 'spTree'), { ...c, rels: this.deck.rels(dr.target) }, el, { ox: 0, oy: 0, sx: 1, sy: 1, bx: b.x, by: b.y }, 2); else this.deck.warn.add('smartart'); return; }
    const pic = [...gd.getElementsByTagName('*')].find(e => e.localName === 'pic'); if (pic) this.sp(pic, c, el, { ox: b.x, oy: b.y, sx: 1, sy: 1, bx: 0, by: 0 }, 2);
  }
  table(t, c, el, b) {
    const cols = kids(kid(t, 'tblGrid')).map(g => num(g, 'w', 0) * PX), rows = kids(t, 'tr'), tp = kid(t, 'tblPr'), sum = cols.reduce((a, q) => a + q, 0) || 1, kx = b.w / sum;
    const sid = kid(tp, 'tableStyleId')?.textContent, ts = this.deck.tblStyles && kids(this.deck.tblStyles).find(q => attr(q, 'styleId') === sid) || medium2(sid);
    const F = n => bool(tp, n, false), nr = rows.length, nc = cols.length, tab = document.createElement('table'), cg = document.createElement('colgroup'); tab.className = 'tbl'; tab.style.width = px(b.w);
    for (const w of cols) { const e = document.createElement('col'); e.style.width = px(w * kx); cg.append(e); } tab.append(cg);
    const bdr = (e, n) => { const q = kid(e, n); if (!q) return; const lnE = kid(q, 'ln') || q; if (kid(lnE, 'noFill')) return 'none'; const cc = color(kid(lnE, 'solidFill'), c); if (cc) return `${px(Math.max(.5, num(lnE, 'w', 12700) * PX))} ${{ dash: 'dashed', sysDash: 'dashed', dot: 'dotted', sysDot: 'dotted' }[attr(kid(lnE, 'prstDash'), 'val')] || 'solid'} ${css(cc)}`; const rf = kid(q, 'lnRef'); if (rf) return `1px solid ${css(color(rf, c))}`; };
    rows.forEach((r, ri) => {
      const R = document.createElement('tr'); R.style.height = px(num(r, 'h', 0) * PX); tab.append(R);
      kids(r, 'tc').forEach((tc, ci) => {
        if (bool(tc, 'hMerge', false) || bool(tc, 'vMerge', false)) return; const td = document.createElement('td'), cs = num(tc, 'gridSpan', 1), rs = num(tc, 'rowSpan', 1); if (cs > 1) td.colSpan = cs; if (rs > 1) td.rowSpan = rs;
        const parts = ['wholeTbl']; const fr = F('firstRow'), fc = F('firstCol'); if (F('bandRow') && !(fr && !ri)) parts.push((ri - (fr ? 1 : 0)) % 2 ? 'band2H' : 'band1H'); if (F('bandCol') && !(fc && !ci)) parts.push((ci - (fc ? 1 : 0)) % 2 ? 'band2V' : 'band1V');
        if (F('lastCol') && ci + cs === nc) parts.push('lastCol'); if (fc && !ci) parts.push('firstCol'); if (F('lastRow') && ri === nr - 1) parts.push('lastRow'); if (fr && !ri) parts.push('firstRow');
        let f = null; const bd = {}, ro = {};
        for (const n of parts) { const p = kid(ts, n), st = kid(p, 'tcStyle'); if (!p) continue; const q = this.fill(kid(st, 'fill') || p, c), rf = kid(st, 'fillRef'); if (q) f = q; else if (rf) f = this.styleFill(num(rf, 'idx', 0), color(rf, c), c);
          const tb = kid(st, 'tcBdr'); if (tb) { for (const [a, z] of [['left', 'left'], ['right', 'right'], ['top', 'top'], ['bottom', 'bottom']]) { const v = bdr(tb, a); if (v) bd[z] = v; } const iH = bdr(tb, 'insideH'), iV = bdr(tb, 'insideV'); if (n === 'wholeTbl' || /band/.test(n)) { if (iH) { if (ri) bd.top = iH; if (ri + rs < nr) bd.bottom = iH; } if (iV) { if (ci) bd.left = iV; if (ci + cs < nc) bd.right = iV; } } }
          const tx = kid(p, 'tcTxStyle'); if (tx) { if (attr(tx, 'b') === 'on') ro.b = true; if (attr(tx, 'i') === 'on') ro.i = true; const cc = color(kids(tx).find(e => COLS.has(e.localName)), c); if (cc) ro.f = { t: 'solid', c: cc }; } }
        const pr = kid(tc, 'tcPr'), own = pr && this.fill(pr, c); if (own) f = own;
        if (f && f.t === 'solid') td.style.background = css(f.c); else if (f && f.t === 'grad') td.style.background = `linear-gradient(${f.ang + 90}deg,${f.st.map(q => css(q[1]) + ' ' + q[0] * 100 + '%')})`; else if (f && f.t === 'img') this.img(f.src, u => td.style.background = `url(${u}) center/100% 100%`);
        for (const [a, z] of [['lnL', 'left'], ['lnR', 'right'], ['lnT', 'top'], ['lnB', 'bottom']]) { const v = pr && bdr(pr, a); if (v) bd[z] = v; } for (const z in bd) td.style['border' + z[0].toUpperCase() + z.slice(1)] = bd[z];
        const ins = ['marL', 'marT', 'marR', 'marB'].map((n, i) => num(pr, n, i % 2 ? 45720 : 91440) * PX), body = kid(tc, 'txBody');
        if (body) { const T = this.text(body, [], null, null, c, [0, 0, 0, 0], b, 1, { ins, anchor: 't', r: ro, vert: attr(pr, 'vert') }); T.box.className = 'tc'; Object.assign(T.box.style, { left: '', top: '', width: '', height: '' }); td.append(T.box); }
        td.style.verticalAlign = { ctr: 'middle', b: 'bottom' }[attr(pr, 'anchor')] || 'top'; R.append(td);
      });
    });
    el.append(tab);
  }
}
// gaya jadual lalai PowerPoint (Medium Style 2) bila tiada dalam fail
const M2 = { '073A0DAA': 'dk1', '5C22544A': 'accent1', '21E4AEA4': 'accent2', 'F5AB1C69': 'accent3', '00A15C55': 'accent4', '7DF18680': 'accent5', '93296810': 'accent6' };
function medium2(id) {
  const k = M2[(id || '').slice(1, 9).toUpperCase()]; if (!k) return null; const f = t => `<fill><solidFill><schemeClr val="${k}">${t ? `<tint val="${t}"/>` : ''}</schemeClr></solidFill></fill>`, L = n => `<${n}><ln w="12700"><solidFill><schemeClr val="lt1"/></solidFill></ln></${n}>`, hd = '<tcTxStyle b="on"><schemeClr val="lt1"/></tcTxStyle>';
  return new DOMParser().parseFromString(`<s><wholeTbl><tcTxStyle><schemeClr val="dk1"/></tcTxStyle><tcStyle><tcBdr>${['left', 'right', 'top', 'bottom', 'insideH', 'insideV'].map(L).join('')}</tcBdr>${f(20000)}</tcStyle></wholeTbl><band1H><tcStyle>${f(40000)}</tcStyle></band1H><band1V><tcStyle>${f(40000)}</tcStyle></band1V>${['lastCol', 'firstCol', 'lastRow', 'firstRow'].map(n => `<${n}>${hd}<tcStyle>${f()}</tcStyle></${n}>`).join('')}</s>`, 'application/xml').documentElement;
}
const WD = { '§': '▪', 'Ø': '➢', 'ü': '✓', 'q': '❑', 'v': '❖', 'n': '■', 'l': '●', 'à': '→', 'o': '□', 'u': '◆', 'w': '◆', 'û': '✗', 'ý': '☒', 'þ': '☑', '·': '•', 'è': '➔', 'F': '☞', 'J': '☺', 'ð': '⇨', 'ß': '←', '¨': '◻', 'Ÿ': '•', '«': '★', 'Ü': '➲', '(': '☎', '*': '✉' };
const symbol = s => [...s].map(ch => { const n = ch.codePointAt(0); const q = n >= 0xF000 && n < 0xF100 ? String.fromCharCode(n - 0xF000) : ch; return WD[q] || (n >= 0xF000 && n < 0xF100 ? '•' : q); }).join('');
function autonum(t, n) {
  const ro = x => { let s = ''; for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (x >= v) { s += r; x -= v; } return s; };
  const al = x => { let s = ''; while (x > 0) { x--; s = String.fromCharCode(65 + x % 26) + s; x = Math.floor(x / 26); } return s; };
  let s = /^alphaLc/.test(t) ? al(n).toLowerCase() : /^alphaUc/.test(t) ? al(n) : /^romanLc/.test(t) ? ro(n).toLowerCase() : /^romanUc/.test(t) ? ro(n) : /^circle/.test(t) && n <= 20 ? String.fromCodePoint(0x245F + n) : String(n);
  return /ParenBoth$/.test(t) ? `(${s})` : /ParenR$/.test(t) ? s + ')' : /Period$/.test(t) ? s + '.' : s;
}
