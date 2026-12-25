import { Deck } from '../app/pptx.js';
import { Player, loadFonts } from '../app/player.js';
import { RemoteStore, parseLink } from '../app/pack.js';
const $ = i => document.getElementById(i), say = s => { $('m').textContent = s; };
addEventListener('hashchange', () => location.reload());
addEventListener('contextmenu', e => { if (e.target.closest('#pl')) e.preventDefault(); });
addEventListener('dragstart', e => e.preventDefault());
(async () => {
  const l = parseLink(location.hash);
  if (!l) return say('Link ini tidak lengkap. Buka semula link penuh yang dihantar kepada anda.');
  try {
    const st = new RemoteStore(l.id, l.key); await st.open(); $('t').textContent = st.m.title; document.title = st.m.title;
    const deck = await new Deck(st).open(); await loadFonts(deck.scanFonts());
    const pl = new Player($('pl'), deck, { end: true }); pl.off = true;
    const v = await pl.prepare(0); await Promise.race([v.ready, new Promise(r => setTimeout(r, 20000))]);
    pl.sc.append(v.el); v.layout(); // latar di belakang tajuk
    say(deck.slides.length + ' slide'); const b = $('go'); b.hidden = false; b.focus({ preventScroll: true });
    const touch = matchMedia('(pointer:coarse)').matches; $('hint').textContent = touch ? 'Pusingkan telefon untuk paparan lebih besar. Tekan skrin untuk terus, leret untuk undur.' : 'Klik atau tekan kekunci anak panah untuk slide seterusnya.'; $('hint').hidden = false;
    b.onclick = () => { $('cover').classList.add('off'); setTimeout(() => { $('cover').hidden = true; $('cover').remove(); }, 300); pl.off = false; pl.host.focus({ preventScroll: true }); if (touch) pl.full(); pl.start(); st.rest(); };
  } catch (e) {
    console.error(e); const k = e && e.message;
    say(k === '404' ? 'Slide ini tidak lagi tersedia. Minta link baharu daripada pereka slide anda.' : k === 'key' ? 'Link ini tidak lengkap atau salah. Buka semula link penuh yang dihantar kepada anda.' : 'Slide tidak dapat dimuatkan. Semak sambungan internet anda, kemudian muat semula halaman ini.');
  }
})();
