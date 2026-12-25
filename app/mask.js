// Bentuk pendedahan untuk kesan animasi & transisi: (p 0..1, w, h, arah) -> path clip
const f = n => +n.toFixed(1), R = (x, y, w, h) => w > 0 && h > 0 ? `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z` : '';
const poly = p => 'M' + p.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pie = (cx, cy, r, a, b) => { const o = [[cx, cy]]; const n = Math.max(2, Math.ceil((b - a) / .1)); for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; o.push([cx + r * Math.sin(t), cy - r * Math.cos(t)]); } return poly(o); };
export function reveal(name, p, w, h, d = '') {
  const cx = w / 2, cy = h / 2, D = Math.hypot(cx, cy), out = /out/i.test(d), inn = /in/i.test(d) && !out, full = R(0, 0, w, h);
  switch (name) {
    case 'wipe': return { left: R(0, 0, w * p, h), right: R(w * (1 - p), 0, w * p, h), up: R(0, 0, w, h * p), down: R(0, h * (1 - p), w, h * p) }[d] || R(0, 0, w * p, h);
    case 'blinds': { let s = ''; const n = 6; for (let i = 0; i < n; i++) s += /vert/.test(d) ? R(i * w / n, 0, w / n * p, h) : R(0, i * h / n, w, h / n * p); return s; }
    case 'checkerboard': { let s = ''; const m = 8, n = 6, dn = /down/.test(d); for (let i = -1; i < m; i++) for (let j = -1; j < n; j++) { const cw = w / m, c = h / n; if (dn) { const o = (i & 1) * c; s += R(i * cw, j * c + o, cw, c * p); } else { const o = (j & 1) * cw; s += R(i * cw + o, j * c, cw * p, c); } } return s; }
    case 'barn': return /vert/i.test(d) ? inn ? R(0, 0, cx * p, h) + R(w - cx * p, 0, cx * p, h) : R(cx - cx * p, 0, w * p, h) : inn ? R(0, 0, w, cy * p) + R(0, h - cy * p, w, cy * p) : R(0, cy - cy * p, w, h * p);
    case 'box': return inn ? full + hole(R(cx * p, cy * p, w * (1 - p), h * (1 - p))) : R(cx - cx * p, cy - cy * p, w * p, h * p);
    case 'circle': { const r = D * (inn ? 1 - p : p), c = `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`; return inn ? full + c : r ? c : ''; }
    case 'diamond': { const q = inn ? 1 - p : p, v = [[cx, cy - h * q], [cx + w * q, cy], [cx, cy + h * q], [cx - w * q, cy]], c = poly(inn ? v.reverse() : v); return inn ? full + c : c; }
    case 'plus': return inn ? R(0, 0, cx * p, cy * p) + R(w - cx * p, 0, cx * p, cy * p) + R(0, h - cy * p, cx * p, cy * p) + R(w - cx * p, h - cy * p, cx * p, cy * p) : R(cx - cx * p, 0, w * p, h) + R(0, cy - cy * p, cx - cx * p, h * p) + R(cx + cx * p, cy - cy * p, cx - cx * p, h * p);
    case 'wheel': { const n = parseInt(d.replace(/\D/g, '')) || 1; let s = ''; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; s += /rev/i.test(d) ? pie(cx, cy, D, a + (1 - p) * 2 * Math.PI / n, a + 2 * Math.PI / n) : pie(cx, cy, D, a, a + p * 2 * Math.PI / n); } return s; }
    case 'wedge': return pie(cx, cy, D, -Math.PI * p, Math.PI * p);
    case 'strips': { const u = /up/i.test(d), l = /left/i.test(d), n = 12; let s = ''; for (let j = 0; j < n; j++) { const k = u ? n - 1 - j : j, x = Math.max(0, Math.min(1, p * 2 - k / n)) * w; s += l ? R(w - x, j * h / n, x, h / n) : R(0, j * h / n, x, h / n); } return s; }
    case 'dissolve': { let s = ''; const m = 32, n = 18; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (rnd(i * 57 + j) < p) s += R(i * w / m, j * h / n, w / m + .5, h / n + .5); return s; }
    case 'randombar': { let s = ''; const n = 60, v = /vert/.test(d); for (let i = 0; i < n; i++) if (rnd(i) < p) s += v ? R(i * w / n, 0, w / n + .5, h) : R(0, i * h / n, w, h / n + .5); return s; }
  }
  return null;
}
const hole = s => { // lawan arah supaya jadi lubang
  const m = s.match(/M(\S+) (\S+)h(\S+)v(\S+)/); if (!m) return ''; const [, x, y, w, h] = m; return `M${x} ${y}v${h}h${w}v${-h}Z`; };
