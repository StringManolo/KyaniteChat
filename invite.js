// Invitations: kchat://argon.kyanite/#v1.<room>.<256-bit secret>. The link IS the key.
const PREFIX = 'kchat://argon.kyanite/#v1.';
const b64u = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0)));
import { t } from './i18n.js';
import { tr } from './strings.js';
import { myOnion } from './modules/onion-transport.js';
import { createRoot, joinRoot } from './admin.js';
// The form is created on demand, so everything is delegated from the document.
let form;
const field = n => form.querySelector(`[name=${n}]`);
function readInvite(){
  const v = field('room').value.trim();
  if (!v.startsWith(PREFIX)) return;
  try {
    const [r, s, level = 'max', root = '', onion = ''] = v.slice(PREFIX.length).split('.');
    const room = unb64u(r), secret = unb64u(s), order = ['fast','balanced','max'];
    let mine = 'max';
    try { mine = localStorage.getItem('kc-preset') || mine; } catch {}
    // A link must not silently lower protection.
    if (!order.includes(level) || (order.indexOf(level) < order.indexOf(mine) &&
        !confirm(tr('This invitation uses a weaker level ({level}) that may expose your IP. Use it?', { level })))) throw new Error('rejected');
    field('level').value = level;
    if (room && secret){ field('room').value = room; field('password').value = secret; joinRoot(room.toLowerCase(), root);
      if (/^[a-z2-7]{56}$/.test(onion)) localStorage.setItem('kc-onion-' + room.toLowerCase(), onion + '.onion'); }
  } catch { field('room').value = ''; }
}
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
    + ((await myOnion()) ? '.' + (await myOnion()).replace('.onion', '') : '');
  localStorage.removeItem('kc-onion-' + room); // we are the one the others connect to
  navigator.clipboard.writeText(link).then(() => button.textContent = t('invite_copied'),
    () => prompt(tr('Copy this invitation'), link));
});
