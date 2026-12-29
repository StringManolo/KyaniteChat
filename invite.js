import { PRESETS } from './presets.js';
// Invitations: kchat://argon.kyanite/#v1.<room>.<256-bit secret>. The link IS the key.
const PREFIX = 'kchat://argon.kyanite/#v1.';
// room.secret.level.root, and the onion address for onion rooms.
const COMPLETE = /(?:#v1\.|^v1\.|^)([\w-]+\.[\w-]+\.(?:(?:fast|balanced|max)\.[0-9a-f]{20}(?:\.[a-z2-7]{56})?|onion\.[0-9a-f]{20}\.[a-z2-7]{56}))/;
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
  // Some clipboards type the text key by key, so act only on a complete invitation: a partial one
  // must stay as it is. The start of the link may be missing, or have text around it.
  const found = v.match(COMPLETE);
  const body = found ? found[1] : '';
  if (!body){ if (pending && v.toLowerCase() !== pending.room) pending = null; return; }
  pending = null;
  try {
    let [r, s, level = 'max', root = '', onion = ''] = body.split('.');
    if (level === 'max' && onion) level = 'onion'; // links made before the levels were split
    const room = unb64u(r), secret = unb64u(s), order = ['fast','balanced','max','onion'];
    let mine = onionMode ? 'onion' : 'max';
    try { mine = localStorage.getItem('kc-preset') || mine; } catch {}
    // A link must not silently lower protection.
    if (!order.includes(level) || (order.indexOf(level) < order.indexOf(mine) &&
        localStorage.getItem('kc-level-notice') !== '0' &&
        !confirm(tr('This room is set to a lower security level than yours. The room level is {level}: {does} Enter?', { level: PRESETS[level].name, does: tr(PRESETS[level].plain) })))) throw new Error('rejected');
    if (level === 'onion' && !onionMode){ alert(tr('This invitation needs KyaniteDesktop (onion level).')); throw new Error('rejected'); }
    field('level').value = level;
    if (room && secret){ field('room').value = room; field('password').value = secret; pending = { room: room.toLowerCase(), secret, root, onion }; }
  } catch { field('room').value = ''; }
}
addEventListener('submit', e => {
  if (e.target.id !== 'newChatForm') return;
  form = e.target;
  // What is left of a broken invitation must never become a room name.
  const raw = field('room').value.trim();
  if (raw.length > 64 || /kchat:|v1\.|\.(fast|balanced|max|onion)\./.test(raw)){
    e.preventDefault(); e.stopImmediatePropagation();
    return alert(tr('This invitation is incomplete or damaged. Copy the whole link and paste it again.'));
  }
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
// One handler for password and link, so that any failure is shown instead of leaving a bare password.
addEventListener('click', async e => {
  const button = e.target.closest('#newChatForm [data-genpw]');
  if (!button) return;
  form = button.closest('form');
  const box = form.querySelector('[data-invite]');
  const show = text => { box.value = text; box.hidden = false; box.focus(); box.select(); };
  try {
    if (!field('room').value.trim()) field('room').value = 'sala-' + Math.random().toString(36).slice(2, 8);
    const room = field('room').value.trim().toLowerCase();
    field('password').value = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
    const root = await createRoot(room), level = field('level').value;
    const onion = level === 'onion' ? (await myOnion()).replace('.onion', '') : '';
    if (level === 'onion' && !onion) throw new Error('no onion address yet, try again in a minute');
    const link = PREFIX + b64u(room) + '.' + b64u(field('password').value) + '.' + level + '.' + root + (onion && '.' + onion);
    localStorage.removeItem('kc-onion-' + room); // we are the one the others connect to
    show(link);
    navigator.clipboard?.writeText(link).then(() => button.textContent = t('invite_copied'), () => {});
  } catch (err) {
    console.error('invite', err);
    show(tr('The invitation could not be created: {error}', { error: err?.message || String(err) }));
  }
});
// A shown link no longer matches once the room, password or level change.
function clearLink(f){
  const box = f?.querySelector('[data-invite]'); if (!box) return;
  box.value = ''; box.hidden = true; f.querySelector('[data-genpw]').textContent = t('gen_invite');
}
for (const type of ['input', 'change']) addEventListener(type, e => {
  if (['room', 'password', 'level'].includes(e.target.name)) clearLink(e.target.closest('#newChatForm'));
});
addEventListener('reset', e => clearLink(e.target), true);
const hint = document.querySelector('[data-invite-hint]');
if (hint) hint.textContent = tr(hint.textContent);
