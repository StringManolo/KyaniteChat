import { tr, localize } from './strings.js';
import { onionMode } from './modules/onion-transport.js';
export const PRESETS = {
  onion: { name:'Max Security (onion)', tor:true, relay:true, save:false,
    plain:'Connects through Tor onion services, with no relay or signaling servers. Never stores new passwords. Chat between two, for now.',
    tech:'Tor onion services · no TURN · same message encryption as Max Security' },
  max: { name:'Max Security (with TURN)', tor:true, relay:true, save:false,
    plain:'Hides your IP with Tor and never stores new passwords. If Tor is not working, it does not connect. Slowest.',
    tech:'Required Tor check · TURN relay only · AES-256-GCM + MYSX-256 v2 · ML-KEM-1024 + HQC-256 · X448 + P-521 · Argon2id 64 MiB · Tor: X25519 ntor, AES (not post-quantum)' },
  balanced: { name:'Private', tor:false, relay:true, save:true,
    plain:'Other people do not see your IP and your rooms are remembered. Tor is not required, so the relay servers can see your IP.',
    tech:'TURN relay only · AES-256-GCM · ML-KEM-1024 · X448 · Argon2id 64 MiB · passwords stored unencrypted on this device' },
  fast: { name:'Fast', tor:false, relay:false, save:true,
    plain:'Connects directly when possible. People in your rooms can see your IP address.',
    tech:'No Tor check · direct WebRTC or TURN · AES-256-GCM · ML-KEM-1024 · X448 · Argon2id 64 MiB · passwords stored unencrypted' }
};
// The onion level needs kyanite-onion beside the page.
export const usable = key => key !== 'onion' || onionMode;
export const best = onionMode ? 'onion' : 'max';
let id = best;
try {
  id = localStorage.getItem('kc-preset') || id;
  // Under kyanite-onion, "max" used to mean onion: keep that meaning once.
  if (onionMode && !localStorage.getItem('kc-levels')){ if (id === 'max') id = 'onion'; localStorage.setItem('kc-preset', id); localStorage.setItem('kc-levels', '2'); }
} catch {}
if (!Object.hasOwn(PRESETS, id) || !usable(id)) id = best;
export const preset = { ...PRESETS[id], id };
const select = document.querySelector('#newChatForm [name=level]');
for (const [key, p] of Object.entries(PRESETS)){
  const o = new Option(p.name, key, key === id, key === id);
  if (!usable(key)){ o.disabled = true; o.textContent = `${p.name} — ${tr('only in KyaniteDesktop')}`; }
  select.add(o);
}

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
  const bar = el('div'), row = el('div'); bar.id = 'torWarn'; bar.className = 'kc-warn';
  const button = (label, fn) => { const b = el('button', label); b.className = 'kc-btn'; b.onclick = fn; row.append(b); };
  button('Change level', () => { localize(dlg); dlg.showModal(); });
  button('Retry', () => location.reload());
  button('Dismiss', () => bar.remove());
  bar.append(el('div', text), row); localize(bar); document.body.append(bar);
}
export function askLevel(){
  return new Promise(done => {
    const d = el('dialog'); d.className = 'kc-dlg';
    d.append(el('h3', 'Join a public room'), el('p', 'Anyone can join this room. Choose how to connect.'));
    const option = (value, title, text) => {
      const b = el('button'); b.className = 'kc-card'; b.append(el('strong', title), el('div', text));
      b.onclick = () => d.close(value); d.append(b);
    };
    option('fast', 'Fast (most compatible)', 'Anyone in the room can see your IP address.');
    option('balanced', 'Private', 'Members do not see your IP. The signaling and relay servers do.');
    option('max', PRESETS.max.name, 'Hides your IP with Tor. Does not connect without it.');
    option('', 'Cancel', 'Stay disconnected.');
    d.onclose = () => { done(d.returnValue || null); d.remove(); };
    localize(d); document.body.append(d); d.showModal();
  });
}
const dlg = el('dialog'); dlg.className = 'kc-dlg';
dlg.append(el('h3', 'Security level'));
for (const [key, p] of Object.entries(PRESETS)){
  const b = el('button'); b.className = key === id ? 'kc-card on' : 'kc-card';
  b.append(el('strong', p.name), el('div', p.plain), el('small', p.tech));
  if (key === id) b.append(el('em', '(selected)'));
  b.onclick = () => { try { localStorage.setItem('kc-preset', key); } catch {} location.reload(); };
  if (!usable(key)){ b.disabled = true; b.style.opacity = '.5'; b.append(el('div', 'only in KyaniteDesktop')); }
  dlg.append(b);
}
const section = (title, items) => {
  const d = el('details'), ul = el('ul');
  d.append(el('summary', title), ul);
  for (const t of items) ul.append(el('li', t));
  dlg.append(d);
};
dlg.append(el('h3', 'Guide'));
section('Start safely', [
  'Tap the number of peers in the status bar to see who is in the room.',
  'Create a room with “Generate password and invitation” and send the link over a private channel. Anyone with the link can join.',
  'Compare the verification code by voice or in person before sharing anything sensitive.',
  'The Kyanite and Support rooms are public. They connect only when you tap Join and choose a level. Never post secrets there.'
]);
section('Onion rooms, step by step', [
  'Open the chat from its Kyanite Desktop icon or with kyanite-chat. If the onion level is greyed out, it was not opened that way.',
  'One person creates the room: choose Max Security (onion), tap “Generate password and invitation” and create it.',
  'The other person pastes the whole link in the room name field. The same name and password are not enough: only the link carries the onion address.',
  'Only the creator generates the link. Generating it on the other device erases the address it had.',
  'If the room is gone after a restart, paste the same link again.',
  'The first connection through Tor can take a few minutes. Both devices need the correct date and time.'
]);
section('If it does not connect', [
  'The bar below shows the route and the level of each room. A connected onion room says “onion”.',
  'To update the app, close every window and reinstall Kyanite Chat from the Store.',
  'Errors of the onion helper are saved in ~/.config/kyanite-chat.onion.log.'
]);
section("Max Security in a browser without Kyanite Desktop", [
  "Max Security needs the whole browser to go through Tor. Only Chromium on Debian with these options is tested automatically; the other cases are untested.",
  "Step 1: start Tor",
  "Windows: open Tor Browser and leave it open. It offers Tor at 127.0.0.1:9150.",
  "Linux: install Tor (sudo apt install tor, or your distribution’s package). It listens at 127.0.0.1:9050.",
  "Step 2: Chrome and Edge",
  "These commands open a separate profile that only uses Tor. On Linux:",
  "google-chrome --user-data-dir=\"$HOME/.kyanite-tor\" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules=\"MAP * ~NOTFOUND , EXCLUDE 127.0.0.1\" https://stringmanolo.github.io/KyaniteChat/",
  "microsoft-edge --user-data-dir=\"$HOME/.kyanite-tor\" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules=\"MAP * ~NOTFOUND , EXCLUDE 127.0.0.1\" https://stringmanolo.github.io/KyaniteChat/",
  "On Windows, save the line in a .bat file and run it:",
  "\"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe\" --user-data-dir=\"%LOCALAPPDATA%\\KyaniteTor\" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules=\"MAP * ~NOTFOUND , EXCLUDE 127.0.0.1\" https://stringmanolo.github.io/KyaniteChat/",
  "\"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe\" --user-data-dir=\"%LOCALAPPDATA%\\KyaniteTor\" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules=\"MAP * ~NOTFOUND , EXCLUDE 127.0.0.1\" https://stringmanolo.github.io/KyaniteChat/",
  "Step 2: Firefox",
  "Use a separate profile. In Settings, under network settings, choose manual proxy, SOCKS v5, 127.0.0.1, port 9050 (Linux) or 9150 (Windows), and tick “Proxy DNS when using SOCKS v5”.",
  "Then change these values in about:config:",
  "network.dns.blockDotOnion = false",
  "media.peerconnection.ice.proxy_only = true",
  "media.peerconnection.ice.default_address_only = true",
  "Step 2: Brave",
  "Brave only opens .onion addresses in a Private Window with Tor, so use that window; nothing to install. Whether the relay works there is untested.",
  "Android",
  "Chrome or Edge: install Orbot, turn on its VPN mode for the browser, and turn off Private DNS in Android and secure DNS in the browser.",
  "Firefox: the same with Orbot. blockDotOnion can only be changed in about:config, which needs Firefox Nightly or Beta.",
  "Brave on Android has no Tor windows and blocks .onion, so it probably cannot be used.",
  "Step 3: check before trusting it",
  "Open check.torproject.org, then in the app use Diag and test the relays. The udp address must fail and the tcp one must work. If udp works, your IP can leak: do not use that browser for Max Security.",
  "Tor Browser itself does not work: it disables WebRTC."
]);
section('Security levels', [
  'All levels encrypt messages the same way. They differ in the route and in what is saved.',
  'Max Security (onion): Tor onion services, without relay servers. Only in KyaniteDesktop, with a password, and between two people for now.',
  'Max Security (with TURN): through a relay, after a Tor check. The check does not prove that the chat itself goes through Tor: Kyanite Desktop forces it, an ordinary browser may not.',
  'Private: through a relay, so members do not see your IP address. The relay and signaling servers do.',
  'Fast: direct when possible. Members can see your IP address.'
]);
section('Tor and your IP address', [
  'Panel → Diag → Test relays shows which relay servers answer from this device. Each tested server sees your IP address.',
  'Max Security (with TURN) only connects if an onion address is reachable. Private and Fast work without Tor.',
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
  'The Contacts tab lists the identities you trust. You can stop trusting one there, even if that person is offline.',
  'Stopping signing, or losing this device’s data, deletes your identity for good. Create a new one and ask contacts to trust it again.'
]);
section('Admins', [
  'Whoever creates a room with “Generate password and invitation” is its first admin. Older rooms and the public rooms have none.',
  'In a participant’s menu an admin can make someone an admin, or expel them. Expelling changes the room key. Members who were offline need the new invitation.',
  'You can only expel people below you. If an admin with a modified app tries to leave a superior out, other members pass that superior the new key. This only works while the superior is connected, so appoint only people you trust.',
  'Do not expel from two devices at the same time, or the room can split in two.',
  'Admin keys live on this device. If you delete its data you stop being admin.'
]);
section('What is stored on this device', [
  'Files can be up to 50 MB. If saving files to history is off, download them before reloading.',
  'A master password (12+ characters) encrypts saved rooms, contacts and messages. There is no recovery.',
  'It also encrypts your signing identity.',
  'It does not cover your trusted identities and their nicknames, your settings, or saved logs. Saved logs leave out the connection entries that contain IP addresses.',
  'Files in the history are stored on this device, encrypted only with a master password.',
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
const actions = el('div'); actions.className = 'kc-actions';
for (const b of [master, signing, mine, remember, close]){ b.className = 'kc-btn'; actions.append(b); }
dlg.append(actions);
const open = el('button'); open.className = 'icon-btn'; open.id = 'securityBtn'; open.innerHTML = '<span class="ic ic-shield" aria-hidden="true"></span>'; open.title = open.ariaLabel = 'Security: ' + preset.name;
open.onclick = () => { localize(dlg); dlg.showModal(); };
document.querySelector('header').insertBefore(open, document.getElementById('newChatBtn'));
document.body.append(dlg);
export function localizePresets(){
  localize(dlg); localize(select.parentNode);
  const b = document.getElementById('securityBtn'); b.title = b.ariaLabel = tr('Security level') + ': ' + preset.name;
}
