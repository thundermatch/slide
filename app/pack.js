// Bungkus & sulitkan fail; setiap slide ada kunci sendiri yang hanya wujud dalam link
import { deflateSync, inflateSync, unzipSync } from './fflate.js';
import { ROOT, RAW } from './config.js';
import { WEB_IMG, WEB_VID, WEB_AUD } from './pptx.js';
const te = new TextEncoder(), td = new TextDecoder(), C = crypto.subtle;
export const b64u = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const rnd = n => crypto.getRandomValues(new Uint8Array(n));
export const token = n => { const A = 'abcdefghijkmnpqrstuvwxyz23456789'; return [...rnd(n)].map(x => A[x % 32]).join(''); };
const imp = (raw, u) => C.importKey('raw', raw, 'AES-GCM', false, u);
async function seal(key, data) { const iv = rnd(12), ct = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv }, key, data)), o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12); return o; }
const unseal = async (key, b) => new Uint8Array(await C.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12)));
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg' };
const mime = p => MIME[p.split('.').pop().toLowerCase()] || 'application/octet-stream', isXml = p => /\.(xml|rels)$/i.test(p);

/* ---- fail tempatan ---- */
export class ZipStore {
  constructor(bytes) {
    if (bytes[0] === 0xD0 && bytes[1] === 0xCF) throw new Error('Fail ini dikunci dengan kata laluan atau dalam format .ppt lama. Buka dalam PowerPoint, kemudian simpan semula sebagai .pptx tanpa kata laluan.');
    try { this.z = unzipSync(bytes); } catch { throw new Error('Fail ini rosak atau bukan .pptx. Cuba simpan semula dari PowerPoint.'); } this.u = {};
  }
  xml(p) { return this.z[p] || null; }
  async url(p) { if (!this.z[p]) throw new Error('tiada ' + p); return this.u[p] || (this.u[p] = URL.createObjectURL(new Blob([this.z[p]], { type: mime(p) }))); }
  size(p) { return this.z[p]?.length || 0; }
  close() { Object.values(this.u).forEach(URL.revokeObjectURL); }
}
const CH = 5 * 1048576;
// hasil: [{path, bytes}] tersulit
export async function packDeck(deck, { id, key, ver, title }, onStep) {
  const z = deck.store.z, K = await imp(unb64u(key), ['encrypt']), files = {}, parts = []; let cur = [], len = 0;
  const flush = () => { if (!len) return; const b = new Uint8Array(len); let o = 0; for (const c of cur) { b.set(c, o); o += c.length; } parts.push({ b }); cur = []; len = 0; };
  const put = (p, max) => { if (files[p] || !z[p]) return; let b = z[p]; files[p] = []; do { const n = Math.min(b.length, max - len); if (n <= 0) { flush(); continue; } cur.push(b.subarray(0, n)); files[p].push([parts.length, len, n]); len += n; b = b.subarray(n); if (len >= max) flush(); } while (b.length); };
  for (const p of deck.xmlParts()) put(p, Infinity); flush(); parts[0].z = 1;
  deck.slides.forEach((_, i) => { const a = deck.assets(i); for (const p of a.img) if (WEB_IMG.test(p)) put(p, CH); if (!i) flush(); for (const p of a.av) if (WEB_VID.test(p) || WEB_AUD.test(p)) put(p, CH); if (!i) flush(); }); flush();
  const out = [], base = `d/${id}/`; let size = 0;
  for (let i = 0; i < parts.length; i++) { const b = parts[i].z ? deflateSync(parts[i].b, { level: 6 }) : parts[i].b, c = await seal(K, b); size += c.length; out.push({ path: `${base}${ver}/${i}`, bytes: c }); onStep?.(i / parts.length); }
  const man = { v: 1, title, ver, n: parts.length, z: [0], files }; out.push({ path: base + 'm', bytes: await sealJson(K, man) }); return { files: out, size, parts: parts.length };
}
const sealJson = (K, o) => seal(K, deflateSync(te.encode(JSON.stringify(o))));
export async function reTitle(id, key, title) { const m = await manifest(id, key); m.title = title; return { path: `d/${id}/m`, bytes: await sealJson(await imp(unb64u(key), ['encrypt']), m) }; }
async function get(path, fresh) {
  let bad = null; for (const b of [ROOT, RAW]) { try { const r = await fetch(b + path + (fresh ? '?t=' + Date.now() : ''), fresh ? { cache: 'no-store' } : {}); if (r.ok) return new Uint8Array(await r.arrayBuffer()); if (r.status !== 404) bad = bad || new Error('net'); } catch { bad = new Error('net'); } }
  const e = bad || new Error('404'); throw e;
}
export async function manifest(id, key) { const b = await get(`d/${id}/m`, true); let K; try { K = await imp(unb64u(key), ['decrypt']); return JSON.parse(td.decode(inflateSync(await unseal(K, b)))); } catch { throw new Error('key'); } }
export const parseLink = s => { const m = String(s).match(/([a-z2-9]{10})\.([A-Za-z0-9_-]{22})/); return m && { id: m[1], key: m[2] }; };
export const linkFor = d => `${ROOT}p/#${d.id}.${d.key}`;

/* ---- fail dalam talian: dimuat berperingkat ikut turutan slide ---- */
export class RemoteStore {
  constructor(id, key) { this.id = id; this.key = key; this.p = []; this.u = {}; this.x = {}; }
  async open() { this.m = await manifest(this.id, this.key); this.K = await imp(unb64u(this.key), ['decrypt']); const b = await this.part(0); for (const p in this.m.files) if (isXml(p)) { const [, o, n] = this.m.files[p][0] || [0, 0, 0]; this.x[p] = b.subarray(o, o + n); } return this; }
  part(i) { return this.p[i] || (this.p[i] = (async () => { let e; for (let t = 0; t < 3; t++) { try { const b = await unseal(this.K, await get(`d/${this.id}/${this.m.ver}/${i}`)); this.done = (this.done || 0) + 1; this.onpart?.(this.done / this.m.n); return this.m.z.includes(i) ? inflateSync(b) : b; } catch (q) { e = q; if (q.message === '404') break; await new Promise(r => setTimeout(r, 700 * (t + 1))); } } this.p[i] = null; throw e; })()); }
  xml(p) { return this.x[p] || null; }
  url(p) { return this.u[p] || (this.u[p] = (async () => { const f = this.m.files[p]; if (!f) throw new Error('tiada ' + p); const c = await Promise.all(f.map(async ([i, o, n]) => (await this.part(i)).subarray(o, o + n))); return URL.createObjectURL(new Blob(c, { type: mime(p) })); })().catch(e => { this.u[p] = null; throw e; })); }
  async rest() { let i = 1; const w = async () => { while (i < this.m.n) { const k = i++; try { await this.part(k); } catch {} } }; await Promise.all([w(), w()]); }
}

/* ---- simpanan panel: disulitkan dengan kata laluan ---- */
const ITER = 600000;
export async function pwKey(pw, salt, iter = ITER) { const k = await C.importKey('raw', te.encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']); return C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
export async function vaultSeal(K, salt, obj) { const c = await seal(K, deflateSync(te.encode(JSON.stringify(obj)))); return JSON.stringify({ v: 1, iter: ITER, salt: b64u(salt), ct: bin64(c) }); }
export const bin64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
export async function vaultOpen(pw, txt) { const v = JSON.parse(txt), salt = unb64u(v.salt), K = await pwKey(pw, salt, Math.min(v.iter, 5e6)); let d; try { d = await unseal(K, unb64u(v.ct)); } catch { throw new Error('pw'); } return { K, salt, data: JSON.parse(td.decode(inflateSync(d))) }; }
export const vaultRead = async (K, txt) => JSON.parse(td.decode(inflateSync(await unseal(K, unb64u(JSON.parse(txt).ct)))));
