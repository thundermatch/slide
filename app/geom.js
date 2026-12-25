// Penilai formula bentuk DrawingML (preset + custom) -> laluan SVG
const D = Math.PI / 180 / 60000;
let presets = null;
export async function loadPresets() {
  if (!presets) presets = await (await fetch(new URL('presets.json', import.meta.url))).json();
  return presets;
}
export function evalGuides(lists, w, h) {
  const ss = Math.min(w, h), ls = Math.max(w, h);
  const v = { w, h, l: 0, t: 0, r: w, b: h, hc: w / 2, vc: h / 2, ss, ls,
    cd2: 10800000, cd4: 5400000, cd8: 2700000, '3cd4': 16200000, '3cd8': 8100000, '5cd8': 13500000, '7cd8': 18900000 };
  for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 16, 32]) { v['wd' + n] = w / n; v['hd' + n] = h / n; v['ssd' + n] = ss / n; }
  const g = x => { if (x in v) return v[x]; const n = parseFloat(x); return isNaN(n) ? 0 : n; };
  for (const list of lists) for (const [n, f] of list || []) {
    const [op, a, b, c] = f.trim().split(/\s+/); const x = g(a), y = g(b), z = g(c); let r = 0;
    switch (op) {
      case 'val': r = x; break; case '*/': r = z ? x * y / z : 0; break;
      case '+-': r = x + y - z; break; case '+/': r = z ? (x + y) / z : 0; break;
      case '?:': r = x > 0 ? y : z; break; case 'abs': r = Math.abs(x); break;
      case 'at2': r = Math.atan2(y, x) / D; break;
      case 'cat2': r = x * Math.cos(Math.atan2(z, y)); break; case 'sat2': r = x * Math.sin(Math.atan2(z, y)); break;
      case 'cos': r = x * Math.cos(y * D); break; case 'sin': r = x * Math.sin(y * D); break; case 'tan': r = x * Math.tan(y * D); break;
      case 'max': r = Math.max(x, y); break; case 'min': r = Math.min(x, y); break;
      case 'mod': r = Math.sqrt(x * x + y * y + z * z); break; case 'pin': r = y < x ? x : y > z ? z : y; break;
      case 'sqrt': r = Math.sqrt(Math.max(0, x)); break;
    }
    v[n] = r;
  }
  return g;
}
const F = n => +n.toFixed(2);
function buildPath(cmds, g, sx, sy) {
  let d = '', x = 0, y = 0, open = true;
  for (const c of cmds.split('|')) {
    const p = c.split(' '), k = p[0];
    if (k === 'Z') { d += 'Z'; open = false; continue; }
    if (k === 'A') {
      const wr = Math.abs(g(p[1])), hr = Math.abs(g(p[2])), st = g(p[3]) * D; let sw = g(p[4]) * D;
      if (!wr || !hr) { continue; }
      const par = a => { const q = Math.atan2(wr * Math.sin(a), hr * Math.cos(a)); return q + Math.round((a - q) / (2 * Math.PI)) * 2 * Math.PI; };
      const full = Math.abs(sw) >= 2 * Math.PI - 1e-6; if (full) sw = Math.sign(sw) * 2 * Math.PI;
      const a0 = par(st), a1 = full ? a0 + sw : par(st + sw), cx = x - wr * Math.cos(a0), cy = y - hr * Math.sin(a0);
      const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI * .999)));
      for (let i = 1; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n; x = cx + wr * Math.cos(a); y = cy + hr * Math.sin(a);
        d += `A${F(wr * sx)} ${F(hr * sy)} 0 0 ${sw > 0 ? 1 : 0} ${F(x * sx)} ${F(y * sy)}`;
      }
      continue;
    }
    const n = []; for (let i = 1; i < p.length; i += 2) { x = g(p[i]); y = g(p[i + 1]); n.push(F(x * sx) + ' ' + F(y * sy)); }
    d += k + n.join(' '); if (k === 'M') open = true;
  }
  return { d, open };
}
// def: {a,g,r,p}; adj: {nama: formula}
export function shapeGeom(def, adj, w, h) {
  const E = 12700; // guna unit EMU supaya pemalar preset betul
  const W = w * 9525, H = h * 9525;
  const a = (def.a || []).map(([n, f]) => [n, adj && adj[n] || f]);
  if (adj) for (const n in adj) if (!a.some(q => q[0] === n)) a.push([n, adj[n]]);
  const g = evalGuides([a, def.g], W, H), s = 1 / 9525;
  const paths = (def.p || []).map(([pw, ph, fill, stroke, cmds]) =>
    ({ ...buildPath(cmds, g, pw ? w / pw : s, ph ? h / ph : s), fill, stroke: !!stroke }));
  const r = def.r ? def.r.map(q => g(q) * s) : [0, 0, w, h];
  return { paths, rect: r };
}
export const presetDef = n => presets[n] || presets.rect;
export function customDef(el) {
  const kids = n => { const k = [...el.children].find(c => c.localName === n); return k ? [...k.children] : []; };
  const gd = n => kids(n).filter(c => c.localName === 'gd').map(c => [c.getAttribute('name'), c.getAttribute('fmla')]);
  const rc = [...el.children].find(c => c.localName === 'rect');
  const K = { moveTo: 'M', lnTo: 'L', cubicBezTo: 'C', quadBezTo: 'Q' };
  return { a: gd('avLst'), g: gd('gdLst'), r: rc ? ['l', 't', 'r', 'b'].map(k => rc.getAttribute(k)) : null,
    p: kids('pathLst').map(p => [+(p.getAttribute('w') || 0), +(p.getAttribute('h') || 0), p.getAttribute('fill') || 'norm',
      /^(0|false)$/.test(p.getAttribute('stroke') || '') ? 0 : 1,
      [...p.children].map(m => m.localName === 'close' ? 'Z' : m.localName === 'arcTo'
        ? 'A ' + ['wR', 'hR', 'stAng', 'swAng'].map(k => m.getAttribute(k)).join(' ')
        : K[m.localName] + ' ' + [...m.children].map(q => q.getAttribute('x') + ' ' + q.getAttribute('y')).join(' ')).join('|')]) };
}
