// GitHub API: simpan berbilang fail dalam satu commit
import { API, BRANCH } from './config.js';
import { bin64 } from './pack.js';
export class GH {
  constructor(token) { this.t = token; }
  async call(path, o = {}) {
    let r; try { r = await fetch(path.startsWith('http') ? path : API + path, { cache: 'no-store', ...o, headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + this.t, ...(o.body ? { 'Content-Type': 'application/json' } : {}), ...o.headers } }); } catch { throw Object.assign(new Error('Tiada sambungan ke GitHub. Semak internet anda dan cuba lagi.'), { code: 0 }); }
    if (r.ok) return o.raw ? r.text() : r.json(); throw this.err(r.status, await r.text().catch(() => ''));
  }
  err(c, b) { const m = c === 401 ? 'Token GitHub tidak sah atau sudah tamat tempoh. Cipta token baharu.' : c === 403 && /rate limit/i.test(b) ? 'GitHub mengehadkan permintaan buat sementara. Cuba lagi selepas beberapa minit.' : c === 403 || c === 404 ? 'Token tiada kebenaran menulis ke repo ini. Cipta token baharu dengan repo “slide” dan kebenaran Contents: Read and write.' : c === 413 || /too large/i.test(b) ? 'Fail terlalu besar untuk GitHub.' : `GitHub memulangkan ralat ${c}. Cuba lagi.`; return Object.assign(new Error(m), { code: c }); }
  async check() { await this.call(''); }
  async head() { return (await this.call(`/git/ref/heads/${BRANCH}`)).object.sha; }
  async file(path, ref) { try { return await this.call(`/contents/${path}?ref=${ref || BRANCH}`, { raw: true, headers: { Accept: 'application/vnd.github.raw+json' } }); } catch (e) { if (e.code === 404) return null; throw e; } }
  blob(bytes, on) {
    const go = () => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', API + '/git/blobs'); x.setRequestHeader('Accept', 'application/vnd.github+json'); x.setRequestHeader('Authorization', 'Bearer ' + this.t); x.setRequestHeader('Content-Type', 'application/json');
      x.upload.onprogress = e => on?.(e.loaded / e.total * bytes.length); x.onload = () => x.status < 300 ? (on?.(bytes.length), ok(JSON.parse(x.responseText).sha)) : no(this.err(x.status, x.responseText)); x.onerror = () => no(Object.assign(new Error('Sambungan terputus semasa memuat naik. Cuba lagi.'), { code: 0 })); x.send(`{"encoding":"base64","content":"${bin64(bytes)}"}`); });
    return (async () => { for (let t = 0; ; t++) try { return await go(); } catch (e) { if (t > 2 || e.code && e.code < 500 && e.code !== 403 || e.code === 403 && !/mengehadkan/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 1500 * 2 ** t)); } })();
  }
  // files: [{path, bytes|null}], late(ref) -> fail tambahan yang bergantung pada keadaan terkini (indeks)
  async commit(msg, files, late, on) {
    const tot = files.reduce((a, f) => a + (f.bytes?.length || 0), 0) || 1, got = files.map(() => 0), tree = []; let i = 0;
    const w = async () => { while (i < files.length) { const k = i++, f = files[k]; tree[k] = { path: f.path, mode: '100644', type: 'blob', sha: f.bytes ? await this.blob(f.bytes, n => { got[k] = n; on?.(got.reduce((a, b) => a + b, 0) / tot); }) : null }; } }; await Promise.all([w(), w()]);
    for (let t = 0; ; t++) {
      const h = await this.head(), base = (await this.call('/git/commits/' + h)).tree.sha, more = late ? await late(h) : [];
      const all = [...tree, ...more.map(f => ({ path: f.path, mode: '100644', type: 'blob', content: f.text }))];
      try { const tr = await this.call('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base, tree: all }) }), c = await this.call('/git/commits', { method: 'POST', body: JSON.stringify({ message: msg, tree: tr.sha, parents: [h] }) }); await this.call('/git/refs/heads/' + BRANCH, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) }); return; }
      catch (e) { if (t > 3 || ![409, 422].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 600 * (t + 1))); }
    }
  }
  async list(dir) { try { return (await this.call(`/contents/${dir}?ref=${BRANCH}`)).map(f => f); } catch (e) { if (e.code === 404) return []; throw e; } }
}
