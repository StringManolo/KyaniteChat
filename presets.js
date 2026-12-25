export const PRESETS = {
  max: { name:'Max Security', tor:true, relay:true, save:false,
    plain:'Hides your IP with Tor and never stores new passwords. If Tor is not working, it does not connect. Slowest.',
    tech:'Required Tor check · TURN relay only · AES-256-GCM + MYSX-256 v2 · ML-KEM-1024 + HQC-256 + X448 · Argon2id 64 MiB · Tor: X25519 ntor, AES (not post-quantum)' },
  balanced: { name:'Private', tor:false, relay:true, save:true,
    plain:'Other people do not see your IP and your rooms are remembered. Tor is not required, so the relay servers can see your IP.',
    tech:'TURN relay only · same message encryption as Max Security · passwords stored unencrypted on this device' },
  fast: { name:'Fast', tor:false, relay:false, save:true,
    plain:'Connects directly when possible. People in your rooms can see your IP address.',
    tech:'No Tor check · direct WebRTC or TURN · same message encryption as Max Security · passwords stored unencrypted' }
};
let id = 'max';
try { id = localStorage.getItem('kc-preset') || id; } catch {}
if (!Object.hasOwn(PRESETS, id)) id = 'max';
export const preset = { ...PRESETS[id], id };
const select = document.querySelector('#newChatForm [name=level]');
for (const [key, p] of Object.entries(PRESETS)) select.add(new Option(p.name, key, key === id, key === id));

// Succeeds only if this browser can reach an onion service. Every failure means "no Tor".
let tor = false;
export async function torReady(){
  if (tor) return true;
  try {
    await fetch('https://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion/favicon.ico',
      { mode:'no-cors', cache:'no-store', signal: AbortSignal.timeout(30000) });
    tor = true;
  } catch {}
  return tor;
}
const el = (tag, text, css) => Object.assign(document.createElement(tag), { textContent: text || '', style: css || '' });
export function warn(text){
  if (document.getElementById('torWarn')) return;
  const b = el('button', text + ' Tap to retry.', 'position:fixed;top:0;left:0;right:0;z-index:99;padding:10px;background:#a3261d;color:#fff;border:0');
  b.id = 'torWarn'; b.onclick = () => location.reload(); document.body.append(b);
}
const dlg = el('dialog', '', 'max-width:560px;border-radius:10px;padding:20px');
dlg.append(el('h3', 'Security level'));
for (const [key, p] of Object.entries(PRESETS)){
  const b = el('button', '', 'display:block;width:100%;text-align:left;margin:8px 0;padding:10px;border-radius:8px;cursor:pointer');
  b.append(el('strong', p.name + (key === id ? ' (selected)' : '')), el('div', p.plain), el('small', p.tech, 'display:block;color:gray'));
  b.onclick = () => { try { localStorage.setItem('kc-preset', key); } catch {} location.reload(); };
  dlg.append(b);
}
const section = (title, items) => {
  const d = el('details'), ul = el('ul');
  d.append(el('summary', title, 'cursor:pointer;margin:8px 0;font-weight:bold'), ul);
  for (const t of items) ul.append(el('li', t));
  dlg.append(d);
};
dlg.append(el('h3', 'Guide'));
section('Start safely', [
  'Create a room with “Generate password and invitation” and send the link over a private channel. Anyone with the link can join.',
  'Compare the verification code by voice or in person before sharing anything sensitive.',
  'The Kyanite and Support rooms are public. Never post secrets there.'
]);
section('Tor and your IP address', [
  'Max Security only connects if an onion address is reachable. The other levels work without Tor.',
  'The web page cannot start Tor or choose a proxy. The Kyanite Desktop launcher does it; elsewhere, set up Tor in your system or browser. Tor Browser blocks the WebRTC this chat needs.',
  'Without Tor, the signaling and relay servers can see your IP address. With or without it, they can see timing and traffic size.',
  'These are free public servers. They can fail or disappear.'
]);
section('Identity', [
  'Signing is optional. Without it you stay anonymous.',
  'A key symbol means signed but unknown to you. A check means you chose to trust that identity. Confirm the fingerprint over another channel first.',
  'A nickname proves nothing: anyone can copy it.',
  'Trusting an identity also remembers its nickname. Anyone else using that name is marked unverified.',
  'In a participant’s menu you can allow only trusted identities in a room. You then neither send to nor read from anyone else there. Each person sets this for themselves.',
  'Kyanite-Dev is genuine only with a ★. Look-alike letters can imitate any name, so trust the mark, not the name.',
  'Stopping signing, or losing this device’s data, deletes your identity for good. Create a new one and ask contacts to trust it again.'
]);
section('What is stored on this device', [
  'A master password (12+ characters) encrypts saved rooms, contacts and messages. There is no recovery.',
  'Set it before you turn on signing, or your signing keys stay unencrypted.',
  'Max Security does not save room keys unless you choose to remember them. After a restart, join again with your invitation.',
  '“Delete for everyone” asks others to delete your own message. It works while you have not restarted, and cannot stop copies.'
]);
section('Background (Kyanite Desktop)', [
  'Run: kyanite-chat --background on (or off). It starts when you close the chat.',
  'For Max Security rooms, also choose “Remember Max Security rooms”.',
  'It receives messages but shows no notifications, and does not work with a master password yet.'
]);
section('Limits', [
  'Nothing here protects a compromised device, or stops a member from copying what you write.',
  'The web version loads its code from GitHub Pages: whoever controls that account can change it.',
  'This app has not been independently audited.'
]);
const close = el('button', 'Close'); close.onclick = () => dlg.close();
const master = el('button', 'Set a master password'); master.id = 'kcMaster';
const mine = el('button', 'Show my fingerprint'); mine.id = 'kcMine';
const remember = el('button', localStorage.getItem('kc-remember') === '1' ? 'Forget Max Security room keys' : 'Remember Max Security rooms (for background)'); remember.id = 'kcRemember';
const signing = el('button', localStorage.getItem('kc-identity') ? 'Stop signing (deletes your identity)' : 'Sign my messages (optional identity)'); signing.id = 'kcSign';
dlg.append(master, signing, mine, remember, close);
const open = el('button', 'Security: ' + preset.name, 'position:fixed;right:12px;top:10px;z-index:20;padding:6px 10px;border-radius:6px;cursor:pointer');
open.onclick = () => dlg.showModal();
document.body.append(open, dlg);
