// Pemain slide: navigasi, animasi, media
import { Timeline } from './anim.js';
import { transition, parseTransition } from './trans.js';
import { loadFonts } from './fonts.js';
const I = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', grid: 'M4 5h6v5H4zM14 5h6v5h-6zM4 14h6v5H4zM14 14h6v5h-6z', redo: 'M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', x: 'M6 6l12 12M18 6L6 18' };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; };
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export class Player {
  constructor(host, deck, o = {}) {
    this.host = host; this.d = deck; this.o = o; this.i = -1; this.views = new Map(); host.classList.add('pl'); host.tabIndex = -1;
    this.stage = el('div', 'stage'); this.sc = el('div', 'sc'); this.sc.style.width = deck.w + 'px'; this.sc.style.height = deck.h + 'px'; this.stage.append(this.sc);
    this.bar = el('div', 'bar'); const b = (n, l, f) => { const e = el('button', 'b-' + n, ic(n)); e.type = 'button'; e.title = l; e.setAttribute('aria-label', l); e.onclick = v => { v.stopPropagation(); f(); }; this.bar.append(e); return e; };
    b('prev', 'Sebelumnya', () => this.prev()); this.cnt = el('button', 'cnt'); this.cnt.type = 'button'; this.cnt.title = 'Semua slide'; this.cnt.onclick = e => { e.stopPropagation(); this.grid(); }; this.bar.append(this.cnt); b('next', 'Seterusnya', () => this.next());
    b('grid', 'Semua slide', () => this.grid()); b('redo', 'Main semula animasi slide ini', () => this.go(this.i, { force: true })); if (o.onClose) b('x', 'Tutup', () => o.onClose()); if (document.fullscreenEnabled || document.webkitFullscreenEnabled) b('full', 'Skrin penuh', () => this.full());
    this.spin = el('div', 'spin'); this.spin.hidden = true; host.append(this.stage, this.spin, this.bar);
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(this.stage); this.fit();
    this.stage.addEventListener('click', e => this.click(e)); let sx = null, sy = 0; this.stage.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
    this.stage.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) { this.swiped = Date.now(); dx < 0 ? this.next() : this.prev(); } }, { passive: true });
    this.key = e => { if (this.off || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; if (e.target.closest && e.target.closest('button') && /^( |Enter)$/.test(k)) return;
      if (/^(ArrowRight|ArrowDown|PageDown| |Enter)$/.test(k)) this.next(); else if (/^(ArrowLeft|ArrowUp|PageUp|Backspace)$/.test(k)) this.prev(); else if (k === 'Home') this.go(0); else if (k === 'End') this.go(this.d.slides.length - 1); else if (/^f$/i.test(k)) this.full(); else if (k === 'Escape') { if (this.gr) this.grid(); else if (o.onClose) o.onClose(); else return; } else return; e.preventDefault(); };
    addEventListener('keydown', this.key); const wake = () => { host.classList.remove('idle'); clearTimeout(this.idle); this.idle = setTimeout(() => host.classList.add('idle'), 2600); }; host.addEventListener('pointermove', wake); host.addEventListener('pointerdown', wake); wake();
    this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
  }
  destroy() { cancelAnimationFrame(this.raf); this.dead = true; removeEventListener('keydown', this.key); this.ro.disconnect(); clearTimeout(this.idle); if (this.v) this.stop(this.v); this.host.replaceChildren(); this.host.classList.remove('pl', 'idle'); }
  fit() { const r = this.stage.getBoundingClientRect(); if (!r.width) return; const k = Math.min(r.width / this.d.w, r.height / this.d.h); this.k = k; this.sc.style.transform = `translate(${(r.width - this.d.w * k) / 2}px,${(r.height - this.d.h * k) / 2}px) scale(${k})`; }
  async view(i) { let v = this.views.get(i); if (!v) { v = this.d.render(i); v.tr = parseTransition(this.d.transition(i)); this.views.set(i, v); } return v; }
  async prepare(i) { const v = await this.view(i); if (!v.tl) v.tl = new Timeline(v); return v; }
  start() { return this.go(0, { first: true }); }
  async go(i, o = {}) {
    if (i < 0 || i >= this.d.slides.length || this.dead) return; if (i === this.i && !o.force) return; const tok = this.tok = {}; if (this.ab) this.ab.stop = true; this.end?.remove(); this.end = null;
    const old = this.v; this.busy = true; let v; if (this.views.has(i) && (o.force || this.views.get(i).el.isConnected)) this.views.delete(i);
    try { v = await this.prepare(i); } catch (e) { console.error(e); this.busy = false; return; }
    const w = setTimeout(() => { this.spin.hidden = false; }, 180); await Promise.race([v.ready, new Promise(r => setTimeout(r, 25000))]); clearTimeout(w); if (this.tok !== tok) return; this.spin.hidden = true;
    this.i = i; this.cnt.textContent = `${i + 1} / ${this.d.slides.length}`; this.o.onSlide?.(i);
    for (const s of [...this.sc.children]) if (!old || s !== old.el) s.remove(); if (old) this.stop(old, v);
    v.el.style.zIndex = ''; v.el.inert = false; this.sc.append(v.el); v.layout(); const tl = v.tl; tl.reset(o.end ? tl.steps.length - 1 : -1); tl.frame(0); for (const m of v.media) m.load(); for (const q of tl.inter) { const t = v.map.get(q.id); if (t) t.el.classList.add('lk'); }
    this.v = v; this.live = false; const t = v.tr;
    if (old && old !== v && !o.end && !o.force && t && t.type && t.type !== 'cut' && !still()) { const ab = this.ab = { stop: false }; try { await transition(this.sc, old, v, t, this.d.w, this.d.h, ab); } catch (e) { console.warn(e); } if (this.tok !== tok) return; }
    if (old && old !== v) old.el.remove(); this.busy = false; this.live = true; this.t0 = performance.now(); if (!o.end && tl.auto) { tl.k = 0; tl.t0[0] = this.t0; } else if (o.end) for (const c of tl.cmds) if (c.media && c.media.loop && /^play/.test(c.cmd)) this.cmd(c);
    this.moving = true; for (const k of [...this.views.keys()]) if (Math.abs(k - i) > 2) this.views.delete(k); if (i + 1 < this.d.slides.length) setTimeout(() => { if (this.i === i && !this.dead) this.prepare(i + 1).then(n => n.media.forEach(m => m.load())).catch(() => {}); }, 300);
  }
  stop(v, keep) { for (const m of v.media) { if (keep && m.span > 1 && !m.video) continue; m.m.pause(); } }
  tick(now) {
    if (this.dead) return; this.raf = requestAnimationFrame(this.tick); const v = this.v; if (!v || !this.live) return; const tl = v.tl; now = performance.now();
    if (this.moving) { this.moving = tl.frame(now); for (const c of tl.fire(now)) this.cmd(c); }
    const a = v.tr && v.tr.adv; if (a != null && now - this.t0 >= a && !this.running(now)) { if (tl.k < tl.steps.length - 1) this.next(); else if (this.i < this.d.slides.length - 1) this.next(); else if (this.d.loop) this.go(0); }
  }
  running(now) { const tl = this.v.tl; return tl.k >= 0 && tl.t0[tl.k] != null && now - tl.t0[tl.k] < tl.finite(); }
  cmd(c) { const i = c.media; if (!i) return; const m = i.m, s = c.cmd; const play = at => i.load().then(() => { if (at != null) try { m.currentTime = at + (i.trim ? i.trim[0] : 0); } catch {} const p = m.play(); p?.catch(() => { m.muted = true; m.play().catch(() => {}); }); }).catch(() => {});
    if (/^playFrom/.test(s)) play(parseFloat(s.slice(9)) || 0); else if (/^(play|resume)/.test(s)) play(null); else if (/^togglePause/.test(s)) m.paused ? play(null) : m.pause(); else if (/^pause/.test(s)) m.pause(); else if (/^stop/.test(s)) { m.pause(); m.classList.remove('on'); } }
  next() {
    if (this.gr) return; if (this.busy) { if (this.ab && !this.ab.stop) this.ab.stop = true; return; } const v = this.v; if (!v) return; const tl = v.tl, now = performance.now();
    if (tl.k < tl.steps.length - 1) { tl.k++; tl.t0[tl.k] = now; this.moving = true; return; }
    if (this.i < this.d.slides.length - 1) this.go(this.i + 1); else if (this.d.loop) this.go(0); else this.finish();
  }
  prev() {
    if (this.gr) return; if (this.end) { this.end.remove(); this.end = null; return; } if (this.busy && this.ab) this.ab.stop = true; const tl = this.v && this.v.tl; if (!tl) return; const f = tl.auto ? 0 : -1;
    if (tl.k > f) { tl.rearm(tl.steps[tl.k]); tl.k--; if (tl.k >= 0 && tl.t0[tl.k] != null) tl.t0[tl.k] = Math.min(tl.t0[tl.k], performance.now() - tl.finite() - 1); this.moving = true; return; } if (this.i > 0) this.go(this.i - 1, { end: true });
  }
  finish() { if (this.end || !this.o.end) return; const e = this.end = el('div', 'end'); const p = el('p'); p.textContent = 'Slide tamat'; const b = el('button', 'cta'); b.type = 'button'; b.textContent = 'Tonton semula'; b.onclick = x => { x.stopPropagation(); this.go(0); }; e.append(p, b); this.host.append(e); b.focus({ preventScroll: true }); }
  click(e) {
    if (Date.now() - (this.swiped || 0) < 400) return; const v = this.v; if (!v) return;
    const n = e.target.closest('[data-nav]'); if (n && !this.busy) { const a = n.dataset.nav; if (a[0] === 's') this.go(+a.slice(1)); else if (a[0] === 'u') window.open(a.slice(1), '_blank', 'noopener,noreferrer'); else if (a === 'next') this.i < this.d.slides.length - 1 ? this.go(this.i + 1) : this.finish(); else if (a === 'prev') this.go(this.i - 1); else if (a === 'end') this.finish(); return; }
    if (!this.busy) for (const s of v.tl.inter) { const t = v.map.get(s.id); if (t && t.el.contains(e.target)) { const now = performance.now(); if (t.media && t.media.loop && t.media.m.muted) break; if (s.k >= s.steps.length - 1) { s.k = -1; s.t0 = []; s.steps.forEach(q => v.tl.rearm(q)); } s.k++; if (!Array.isArray(s.t0)) s.t0 = []; s.t0[s.k] = now; this.moving = true; return; } }
    const md = e.target.closest('.mv'); if (md && md._i?.media && !this.busy) { const m = md._i.media; if (!(m.loop && m.m.muted)) { this.cmd({ media: m, cmd: 'togglePause' }); return; } }
    this.next();
  }
  full() { const h = this.host, d = document; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const p = (h.requestFullscreen || h.webkitRequestFullscreen)?.call(h); p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } }
  grid() {
    if (this.gr) { this.gr.remove(); this.gr = null; this.ob?.disconnect(); return; } if (this.busy && this.i < 0) return; const g = this.gr = el('div', 'grid'), x = el('button', 'gx', ic('x')); x.type = 'button'; x.setAttribute('aria-label', 'Tutup senarai slide'); x.onclick = () => this.grid(); g.append(x); const l = el('div', 'gl'); g.append(l);
    this.ob = new IntersectionObserver(es => { for (const q of es) if (q.isIntersecting) { this.ob.unobserve(q.target); const b = q.target, k = b.firstChild.clientWidth / this.d.w; const v = this.d.render(+b.dataset.i); v.el.style.transform = `scale(${k})`; b.firstChild.append(v.el); v.layout(); v.media.forEach(m => m.m.remove()); } }, { root: g, rootMargin: '200px' });
    this.d.slides.forEach((_, i) => { const b = el('button', 'gt' + (i === this.i ? ' on' : '')); b.type = 'button'; b.dataset.i = i; const t = el('span', 'th'); t.style.aspectRatio = this.d.w + '/' + this.d.h; const c = el('span', 'gn'); c.textContent = i + 1; b.setAttribute('aria-label', 'Slide ' + (i + 1)); b.append(t, c); b.onclick = () => { this.grid(); this.go(i); }; l.append(b); this.ob.observe(b); }); this.host.append(g); (l.children[this.i] || x).focus({ preventScroll: true }); l.children[this.i]?.scrollIntoView({ block: 'center' });
  }
}
export { loadFonts };
