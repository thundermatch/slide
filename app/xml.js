export const kid = (e, n) => { if (e) for (const c of e.children) if (c.localName === n) return c; return null; };
export const kids = (e, n) => e ? [...e.children].filter(c => !n || c.localName === n) : [];
export const at = (e, p) => { for (const n of p.split('/')) { e = kid(e, n); if (!e) return null; } return e; };
export const attr = (e, n, d) => { const v = e && e.getAttribute(n); return v == null || v === '' ? d : v; };
export const num = (e, n, d) => { const v = e && e.getAttribute(n); if (v == null || v === '') return d; return parseFloat(v); };
export const bool = (e, n, d) => { const v = e && e.getAttribute(n); return v == null ? d : v === '1' || v === 'true' || v === 'on'; };
const RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export const rid = (e, n) => e ? e.getAttributeNS(RN, n) || e.getAttributeNS('http://purl.oclc.org/ooxml/officeDocument/relationships', n) || '' : '';
export function parseXml(bytes) {
  let s;
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) s = new TextDecoder('utf-16le').decode(bytes);
  else s = new TextDecoder().decode(bytes);
  const doc = new DOMParser().parseFromString(s, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('XML rosak');
  // mc:AlternateContent: Choice untuk transisi/animasi, Fallback untuk kandungan lain
  for (const a of [...doc.getElementsByTagName('*')].filter(e => e.localName === 'AlternateContent')) {
    if (!a.parentNode) continue;
    const ch = kids(a, 'Choice'), fb = kid(a, 'Fallback');
    const c0 = ch[0], f = c0 && c0.firstElementChild;
    const src = f && /^(transition|timing)$/.test(f.localName) ? c0 : fb && fb.firstElementChild ? fb : c0;
    if (src) while (src.firstChild) a.parentNode.insertBefore(src.firstChild, a);
    a.remove();
  }
  return doc.documentElement;
}
