// Room admins. The invitation carries the creator's admin fingerprint; every other admin holds a signed chain from it.
import { myOnion } from './modules/onion-transport.js';
import { sign, verify, newSeeds } from './modules/identity.js';
import { protect, reveal } from './modules/vault.js';
import { t } from './i18n.js';
import { tr } from './strings.js';
import { selfId } from './modules/trystero-torrent.js';
const load = id => JSON.parse(localStorage.getItem('kc-adm:' + id) || 'null');
const save = (id, v) => localStorage.setItem('kc-adm:' + id, JSON.stringify(v));
const fpOf = seeds => verify(sign(seeds, 'fp'), 'fp');
const link = (id, root, fp) => `admin|${id}|${root}|${fp}`;
const b64u = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

export async function createRoot(id){
  const old = load(id);
  if (old) return old.root;
  const seeds = newSeeds(), root = await fpOf(seeds);
  save(id, { root, chain: [], seeds: await protect(seeds), epoch: 0 });
  return root;
}
export function joinRoot(id, root){
  if (/^[0-9a-f]{20}$/.test(root) && load(id)?.root !== root) save(id, { root, chain: [], epoch: 0 });
}
// Fingerprints from the creator down to the last admin; throws if any signature does not fit.
async function path(id, root, chain){
  const fps = [root];
  for (const l of chain.slice(0, 8)){
    if (await verify(l.sig, link(id, root, l.fp)) !== fps.at(-1)) throw new Error('broken admin chain');
    fps.push(l.fp);
  }
  return fps;
}
// What a superior can check without sharing a session with the signer.
const relayed = (id, epoch, secret) => `relay|${id}|${epoch}|${secret}`;
const below = (path, boss) => path.length > boss.length && boss.every((f, i) => path[i] === f);
const fresh = (p, st) => Number.isSafeInteger(p.epoch) && p.epoch > st.epoch && typeof p.secret === 'string' && p.secret.length >= 32;
async function me(id){
  const st = load(id);
  if (!st?.seeds) return null;
  const seeds = await reveal(st.seeds), fps = await path(id, st.root, st.chain);
  return fps.at(-1) === await fpOf(seeds) ? { st, seeds, fps } : null;
}
export async function announce(room, peerId, binding){
  const a = await me(room.id);
  if (a) room.sendCtrl({ t:'iam', chain: a.st.chain, sig: sign(a.seeds, `${binding}|${selfId}|iam`) }, peerId);
}
async function move(room, st, secret, epoch, before){
  save(room.id, { ...st, epoch });
  await before?.(); // still under the old room key
  room.password = secret;
  await room.persistRoom();
  globalThis.dispatchEvent?.(new Event('kc-rekey'));
  room.disconnect();
  setTimeout(() => room.connect(), 1000);
}
export async function handle(room, p, peerId, peer){
  const st = load(room.id);
  if (!st || !peer.kem) return;
  const binding = await peer.kem.ready, context = `${binding}|${peerId}|`;
  // Returns the sender's admin path, or throws.
  const admin = async (chain, sig, what) => {
    const fps = await path(room.id, st.root, chain);
    if (await verify(sig, context + what) !== fps.at(-1)) throw new Error('not an admin');
    return fps;
  };
  if (p.t === 'iam') peer.admin = await admin(p.chain, p.sig, 'iam');
  else if (p.t === 'askAdmin' && peer.admin){
    const seeds = st.seeds ? await reveal(st.seeds) : newSeeds();
    save(room.id, { ...st, seeds: await protect(seeds) });
    room.sendCtrl({ t:'myAdmin', fp: await fpOf(seeds) }, peerId);
  } else if (p.t === 'myAdmin' && peer.asked){
    peer.asked = false;
    const a = await me(room.id), fp = String(p.fp);
    if (a) room.sendCtrl({ t:'grant', chain: [...a.st.chain, { fp, sig: sign(a.seeds, link(room.id, st.root, fp)) }] }, peerId);
  } else if (p.t === 'grant' && peer.admin && st.seeds){
    // A grant never lowers the rank I already hold.
    if (await me(room.id) && !(p.chain.length < st.chain.length)) return;
    const fps = await path(room.id, st.root, p.chain);
    if (fps.at(-1) !== await fpOf(await reveal(st.seeds))) return;
    save(room.id, { ...st, chain: p.chain });
    for (const [id, other] of room.peers) if (other.kem) await announce(room, id, await other.kem.ready);
    alert(tr('You are now an admin of {room}.', { room: room.name }));
  } else if (p.t === 'rekey'){
    const fps = await admin(p.chain, p.sig, `rekey|${p.epoch}|${p.secret}`);
    if (await verify(p.tsig, relayed(room.id, p.epoch, p.secret)) !== fps.at(-1)) throw new Error('rekey cannot be relayed');
    if (!fresh(p, st)) return;
    // Pass the key to every admin the signer does not outrank, so none can be left behind.
    const { chain, tsig, secret, epoch } = p;
    await move(room, st, secret, epoch, async () => {
      for (const [id, other] of room.peers)
        if (other.admin && other.admin.at(-1) !== fps.at(-1) && !below(other.admin, fps))
          await room.sendCtrl({ t:'relay', chain, tsig, secret, epoch }, id);
    });
  } else if (p.t === 'relay'){
    const fps = await path(room.id, st.root, p.chain);
    if (await verify(p.tsig, relayed(room.id, p.epoch, p.secret)) !== fps.at(-1)) throw new Error('not an admin');
    const a = await me(room.id);
    // Only for admins the signer could not have expelled.
    if (!a || a.fps.at(-1) === fps.at(-1) || below(a.fps, fps) || !fresh(p, a.st)) return;
    await move(room, a.st, p.secret, p.epoch);
  }
}
async function expel(room, target){
  const a = await me(room.id);
  if (!a) return;
  const secret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))), epoch = a.st.epoch + 1;
  for (const [id, peer] of room.peers){
    if (id === target || !peer.kem) continue;
    const binding = await peer.kem.ready;
    await room.sendCtrl({ t:'rekey', secret, epoch, chain: a.st.chain, tsig: sign(a.seeds, relayed(room.id, epoch, secret)), sig: sign(a.seeds, `${binding}|${selfId}|rekey|${epoch}|${secret}`) }, id);
  }
  const invite = `kchat://argon.kyanite/#v1.${b64u(room.id)}.${b64u(secret)}.${room.level}.${a.st.root}`
    + (room.level === 'onion' && (await myOnion()) ? '.' + (await myOnion()).replace('.onion', '') : '');
  await move(room, a.st, secret, epoch);
  prompt(tr('Send this new invitation to members who were offline'), invite);
}
export async function adminMenu(room, peerId, menu, close){
  const a = await me(room.id), peer = room.peers.get(peerId);
  if (!a || !peer) return;
  // Only people below you: ordinary members and admins whose chain goes through yours.
  if (peer.admin && !below(peer.admin, a.fps)) return;
  const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { close(); fn(); }; menu.appendChild(b); };
  if (!peer.admin) add(t('make_admin'), () => { peer.asked = true; room.sendCtrl({ t:'askAdmin' }, peerId); });
  add(t('expel'), () => { if (confirm(t('expel_confirm'))) expel(room, peerId); });
}
