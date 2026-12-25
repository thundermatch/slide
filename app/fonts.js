// Fon: guna fon asal jika ada pada peranti, jika tidak fon gantian dengan lebar huruf yang sama
const B = new URL('fonts/', import.meta.url).href;
const SUB = { calibri: 'Carlito', 'calibri light': 'Carlito', cambria: 'Caladea', arial: 'LiberationSans', helvetica: 'LiberationSans', 'helvetica neue': 'LiberationSans', 'arial narrow': 'LiberationSans', 'times new roman': 'LiberationSerif', times: 'LiberationSerif', georgia: 'Gelasio', carlito: 'Carlito', caladea: 'Caladea' };
let done = false;
export function installFonts() {
  if (done) return; done = true; let s = '';
  for (const f of ['Carlito', 'Caladea', 'LiberationSans', 'LiberationSerif']) for (const [n, w, i] of [['Regular', 400, 'normal'], ['Bold', 700, 'normal'], ['Italic', 400, 'italic'], ['BoldItalic', 700, 'italic']]) s += `@font-face{font-family:"x${f}";src:url(${B}${f}-${n}.woff2) format("woff2");font-weight:${w};font-style:${i};font-display:block}`;
  s += `@font-face{font-family:xGelasio;src:url(${B}Gelasio.woff2) format("woff2");font-weight:400 700;font-display:block}@font-face{font-family:xGelasio;src:url(${B}Gelasio-Italic.woff2) format("woff2");font-weight:400 700;font-style:italic;font-display:block}`;
  const e = document.createElement('style'); e.textContent = s; document.head.append(e);
}
const q = s => `"${s.replace(/["\\]/g, '')}"`;
const serif = f => /serif|cambria|georgia|times|garamond|baskerville|bodoni|book|palatino|didot|playfair|merriweather|lora|slab|antiqua/i.test(f) && !/sans/i.test(f);
export function fontStack(list) {
  const o = []; for (const f of list) { o.push(q(f)); const s = SUB[f.toLowerCase()]; if (s) o.push(q('x' + s)); }
  o.push(serif(list[0]) ? 'xCaladea,serif' : 'xCarlito,system-ui,sans-serif'); return o.join(',');
}
const cx = document.createElement('canvas').getContext('2d'), cache = {};
export const resetMetrics = () => { for (const k in cache) delete cache[k]; };
export function lineFactor(f, b, i) {
  const k = f + (b ? 'b' : '') + (i ? 'i' : ''); if (cache[k]) return cache[k];
  cx.font = `${i ? 'italic ' : ''}${b ? 700 : 400} 100px ${fontStack([f])}`; const m = cx.measureText('Hg'); return cache[k] = ((m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 100) || 1.2;
}
export function isLocal(f) {
  for (const base of ['monospace', 'serif']) { cx.font = `72px ${base}`; const a = cx.measureText('mmMWliIg@#0159').width; cx.font = `72px ${q(f)},${base}`; if (cx.measureText('mmMWliIg@#0159').width !== a) return true; } return false;
}
const missing = new Set();
export const missingFonts = () => [...missing];
// muat fon yang digunakan dalam dek; fon tidak dikenali dicuba di Google Fonts
export async function loadFonts(names) {
  installFonts(); const jobs = [];
  for (const f of names) {
    const s = SUB[f.toLowerCase()];
    if (s) { if (!isLocal(f)) for (const w of ['400', '700']) jobs.push(document.fonts.load(`${w} 20px "x${s}"`)); continue; }
    if (isLocal(f)) continue;
    jobs.push((async () => {
      const base = f.replace(/ (Light|ExtraLight|Thin|Medium|SemiBold|ExtraBold|Black|Bold|Heavy)$/i, ''), W = { light: 300, extralight: 200, thin: 100, medium: 500, semibold: 600, extrabold: 800, black: 900, heavy: 900, bold: 700 }[(f.slice(base.length + 1) || '').toLowerCase()];
      for (const sp of W ? [`:wght@${W};700`, `:wght@${W}`, ''] : [':ital,wght@0,400;0,700;1,400;1,700', ':wght@400;700', '']) {
        try { const r = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(base).replace(/%20/g, '+')}${sp}&display=block`); if (!r.ok) continue;
          let t = await r.text(); if (W) t = t.replace(/font-family:\s*'[^']+'/g, `font-family:'${f}'`).replace(new RegExp(`font-weight:\\s*${W};`, 'g'), 'font-weight: 400;');
          const e = document.createElement('style'); e.textContent = t; document.head.append(e); await Promise.all([document.fonts.load(`400 20px ${q(f)}`), document.fonts.load(`700 20px ${q(f)}`)]); return; } catch { break; } }
      missing.add(f);
    })());
  }
  await Promise.race([Promise.allSettled(jobs), new Promise(r => setTimeout(r, 6000))]); resetMetrics();
}
