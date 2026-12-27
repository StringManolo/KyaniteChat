// Invitations: kchat://argon.kyanite/#v1.<room>.<256-bit secret>. The link IS the key.
const PREFIX = 'kchat://argon.kyanite/#v1.';
const b64u = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0)));
import { t } from './i18n.js';
import { tr } from './strings.js';
import { myOnion, onionMode } from './modules/onion-transport.js';
import { createRoot, joinRoot, rootOf } from './admin.js';
// The form is created on demand, so everything is delegated from the document.
let form, pending = null; // admin root and onion address, applied only when the form is sent
const field = n => form.querySelector(`[name=${n}]`);
function readInvite(){
  const v = field('room').value.trim();
  if (!v.startsWith(PREFIX)){ if (pending && v.toLowerCase() !== pending.room) pending = null; return; }
  pending = null;
  try {
    let [r, s, level = 'max', root = '', onion = ''] = v.slice(PREFIX.length).split('.');
    if (level === 'max' && onion) level = 'onion'; // links made before the levels were split
    const room = unb64u(r), secret = unb64u(s), order = ['fast','balanced','max','onion'];
    let mine = onionMode ? 'onion' : 'max';
    try { mine = localStorage.getItem('kc-preset') || mine; } catch {}
    // A link must not silently lower protection.
    if (!order.includes(level) || (order.indexOf(level) < order.indexOf(mine) &&
        !confirm(tr('This invitation uses a weaker level ({level}) that may expose your IP. Use it?', { level })))) throw new Error('rejected');
    if (level === 'onion' && !onionMode){ alert(tr('This invitation needs KyaniteDesktop (onion level).')); throw new Error('rejected'); }
    field('level').value = level;
    if (room && secret){ field('room').value = room; field('password').value = secret; pending = { room: room.toLowerCase(), secret, root, onion }; }
  } catch { field('room').value = ''; }
}
addEventListener('submit', e => {
  if (e.target.id !== 'newChatForm') return;
  form = e.target;
  const p = pending; pending = null;
  if (!p || field('room').value.trim().toLowerCase() !== p.room || field('password').value !== p.secret) return;
  const old = rootOf(p.room);
  if (old && p.root && old !== p.root &&
      !confirm(tr('This invitation replaces the admins of a room you already know. Your admin rights there would be lost. Only accept if you trust the sender. Replace them?'))) return;
  joinRoot(p.room, p.root);
  if (/^[a-z2-7]{56}$/.test(p.onion)) localStorage.setItem('kc-onion-' + p.room, p.onion + '.onion');
}, true);
addEventListener('focusin', e => {
  const f = e.target.closest?.('#newChatForm'); if (!f) return;
  const n = f.querySelector('[name=room]'); n.removeAttribute('maxlength'); n.placeholder = 'Room name or kchat:// invitation';
});
addEventListener('input', e => { form = e.target.closest?.('#newChatForm'); if (form && e.target.name === 'room') readInvite(); });
addEventListener('click', async e => {
  const button = e.target.closest('[data-genpw]');
  form = button?.closest('#newChatForm');
  const room = form && field('room').value.trim().toLowerCase();
  if (!room) return;
  const link = PREFIX + b64u(room) + '.' + b64u(field('password').value) + '.' + field('level').value + '.' + await createRoot(room)
    + (field('level').value === 'onion' && (await myOnion()) ? '.' + (await myOnion()).replace('.onion', '') : '');
  localStorage.removeItem('kc-onion-' + room); // we are the one the others connect to
  navigator.clipboard.writeText(link).then(() => button.textContent = t('invite_copied'),
    () => prompt(tr('Copy this invitation'), link));
});
