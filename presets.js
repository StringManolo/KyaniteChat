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
dlg.append(el('h3', 'Using the chat safely'));
const list = el('ul');
for (const t of [
  'Open Kyanite Chat from its Kyanite launcher. It sends the traffic through Tor.',
  'Create rooms with “Generate password and invitation” and send the link over a private channel.',
  'Compare the verification code by voice or in person before sharing anything sensitive.',
  'The Kyanite and Support rooms are public. Never post secrets there.',
  'The chat cannot protect a compromised device, or stop a member from copying what you write.'
]) list.append(el('li', t));
const close = el('button', 'Close'); close.onclick = () => dlg.close();
const master = el('button', 'Set a master password'); master.id = 'kcMaster';
const signing = el('button', localStorage.getItem('kc-identity') ? 'Stop signing (deletes your identity)' : 'Sign my messages (optional identity)'); signing.id = 'kcSign';
dlg.append(list, master, signing, close);
const open = el('button', 'Security: ' + preset.name, 'position:fixed;right:12px;top:10px;z-index:20;padding:6px 10px;border-radius:6px;cursor:pointer');
open.onclick = () => dlg.showModal();
document.body.append(open, dlg);
