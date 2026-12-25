import { kid, kids, attr, num } from './xml.js';
const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
const gam = c => 255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function toHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function fromHsl(h, s, l) {
  h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = l - c / 2;
  const q = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: (q[0] + m) * 255, g: (q[1] + m) * 255, b: (q[2] + m) * 255 };
}
export const hex = s => ({ r: parseInt(s.slice(0, 2), 16) || 0, g: parseInt(s.slice(2, 4), 16) || 0, b: parseInt(s.slice(4, 6), 16) || 0, a: 1 });
export const css = c => c ? `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${+(c.a ?? 1).toFixed(3)})` : 'transparent';
const NAMES = {}; let cv;
function named(n) {
  n = n.replace(/^dk/, 'dark').replace(/^lt/, 'light').replace(/^med/, 'medium').replace('Gray', 'Grey');
  if (NAMES[n]) return NAMES[n];
  cv = cv || document.createElement('canvas').getContext('2d'); cv.fillStyle = '#000'; cv.fillStyle = n;
  return NAMES[n] = hex(cv.fillStyle.slice(1));
}
export const COLS = new Set(['srgbClr', 'schemeClr', 'sysClr', 'prstClr', 'scrgbClr', 'hslClr']);
// ctx: {scheme, map, ph}
export function color(el, ctx) {
  if (!el) return null;
  if (!COLS.has(el.localName)) { el = kids(el).find(c => COLS.has(c.localName)); if (!el) return null; }
  let c; const v = attr(el, 'val', '');
  switch (el.localName) {
    case 'srgbClr': c = hex(v); break;
    case 'sysClr': c = hex(attr(el, 'lastClr', /window$/i.test(v) ? 'FFFFFF' : '000000')); break;
    case 'prstClr': c = { ...named(v) }; break;
    case 'scrgbClr': c = { r: gam(num(el, 'r', 0) / 1e5), g: gam(num(el, 'g', 0) / 1e5), b: gam(num(el, 'b', 0) / 1e5), a: 1 }; break;
    case 'hslClr': c = { ...fromHsl(num(el, 'hue', 0) / 60000, num(el, 'sat', 0) / 1e5, num(el, 'lum', 0) / 1e5), a: 1 }; break;
    default: if (v === 'phClr') c = ctx.ph ? { ...ctx.ph } : { r: 0, g: 0, b: 0, a: 1 }; else {
      const k = ctx.map && ctx.map[v] || v; c = { ...(ctx.scheme[k] || { r: 0, g: 0, b: 0 }), a: 1 }; }
  }
  for (const m of el.children) {
    const x = num(m, 'val', 0) / 1e5; let h;
    switch (m.localName) {
      case 'alpha': c.a = x; break; case 'alphaMod': c.a = cl(c.a * x); break; case 'alphaOff': c.a = cl(c.a + x); break;
      case 'lumMod': h = toHsl(c); Object.assign(c, fromHsl(h[0], h[1], cl(h[2] * x))); break;
      case 'lumOff': h = toHsl(c); Object.assign(c, fromHsl(h[0], h[1], cl(h[2] + x))); break;
      case 'lum': h = toHsl(c); Object.assign(c, fromHsl(h[0], h[1], cl(x))); break;
      case 'satMod': h = toHsl(c); Object.assign(c, fromHsl(h[0], cl(h[1] * x), h[2])); break;
      case 'satOff': h = toHsl(c); Object.assign(c, fromHsl(h[0], cl(h[1] + x), h[2])); break;
      case 'hueMod': h = toHsl(c); Object.assign(c, fromHsl(h[0] * x, h[1], h[2])); break;
      case 'hueOff': h = toHsl(c); Object.assign(c, fromHsl(h[0] + x * 1e5 / 60000, h[1], h[2])); break;
      case 'shade': for (const k of 'rgb') c[k] = gam(lin(c[k]) * x); break;
      case 'tint': for (const k of 'rgb') c[k] = gam(lin(c[k]) * x + 1 - x); break;
      case 'gray': c.r = c.g = c.b = .299 * c.r + .587 * c.g + .114 * c.b; break;
      case 'comp': h = toHsl(c); Object.assign(c, fromHsl(h[0] + 180, h[1], h[2])); break;
      case 'inv': for (const k of 'rgb') c[k] = 255 - c[k]; break;
    }
  }
  return c;
}
