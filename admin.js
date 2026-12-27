// Room admins. The invitation carries the creator's admin fingerprint; every other admin holds a signed chain from it.
import { myOnion } from './modules/onion-transport.js';
import { sign, verify, newSeeds } from './modules/identity.js';
import { protect, reveal } from './modules/vault.js';
import { t } from './i18n.js';
import { tr } from './strings.js';
import { selfId } from './modules/trystero-torrent.js';
const load = id => JSON.parse(localStorage.getItem('kc-adm:' + id) || 'null');
const save = (id, v) => localStorage.setItem('kc-adm:' + id, JSON.stringify(v));
const trustedFps = () => JSON.parse(localStorage.getItem('kc-trusted') || '[]');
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
export const rootOf = id => load(id)?.root;
export function joinRoot(id, root){
  if (/^[0-9a-f]{20}$/.test(root) && load(id)?.root !== root) save(id, { root, chain: [], epoch: 0 });
}
// Fingerprints from the creator down to the last admin; throws if any signature does not fit.
async function path(id, root, chain, revoked = []){
  const fps = [root];
  for (const l of chain.slice(0, 8)){
    if (await verify(l.sig, link(id, root, l.fp)) !== fps.at(-1)) throw new Error('broken admin chain');
    fps.push(l.fp);
  }
  if (revoked.some(r => fps.includes(r.chain.at(-1).fp))) throw new Error('revoked admin');
  return fps;
}
// A revocation is signed by a superior of the revoked admin. It also covers everyone that admin appointed.
const revocation = (id, root, fp) => `revoke|${id}|${root}|${fp}`;
async function absorb(id, list){
  if (!Array.isArray(list)) return;
  for (const r of list.slice(0, 64)){
    const st = load(id);
    try {
      const target = await path(id, st.root, r.chain), boss = await path(id, st.root, r.by);
      const fp = target.at(-1);
      if (!below(target, boss) || (st.revoked || []).some(x => x.chain.at(-1).fp === fp)) continue;
      if (await verify(r.sig, revocation(id, st.root, fp)) !== boss.at(-1)) continue;
      const now = load(id);
      save(id, { ...now, revoked: [...(now.revoked || []), { chain: r.chain, by: r.by, sig: r.sig }] });
    } catch {}
  }
}
// What a superior can check without sharing a session with the signer.
const relayed = (id, epoch, secret) => `relay|${id}|${epoch}|${secret}`;
const below = (path, boss) => path.length > boss.length && boss.every((f, i) => path[i] === f);
// A bounded jump: no admin can push the counter so high that later key changes are refused.
const MAX_JUMP = 1000;
const fresh = (p, st) => Number.isSafeInteger(p.epoch) && p.epoch > st.epoch && p.epoch - st.epoch <= MAX_JUMP && typeof p.secret === 'string' && p.secret.length >= 32;
async function me(id){
  const st = load(id);
  if (!st?.seeds) return null;
  const seeds = await reveal(st.seeds), fps = await path(id, st.root, st.chain, st.revoked).catch(() => null);
  if (!fps) return null;
  return fps.at(-1) === await fpOf(seeds) ? { st, seeds, fps } : null;
}
export async function announce(room, peerId, binding){
  const a = await me(room.id);
  if (a) room.sendCtrl({ t:'iam', chain: a.st.chain, revoked: a.st.revoked, sig: sign(a.seeds, `${binding}|${selfId}|iam`) }, peerId);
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
  if (!load(room.id) || !peer.kem) return;
  if (['iam','rekey','relay'].includes(p.t)) await absorb(room.id, p.revoked);
  const st = load(room.id);
  const binding = await peer.kem.ready, context = `${binding}|${peerId}|`;
  // Returns the sender's admin path, or throws.
  const admin = async (chain, sig, what) => {
    const fps = await path(room.id, st.root, chain, st.revoked);
    if (await verify(sig, context + what) !== fps.at(-1)) throw new Error('not an admin');
    return fps;
  };
  if (p.t === 'iam'){ peer.admin = undefined; peer.admin = await admin(p.chain, p.sig, 'iam'); peer.chainProof = p.chain; }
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
    const fps = await path(room.id, st.root, p.chain, st.revoked);
    if (fps.at(-1) !== await fpOf(await reveal(st.seeds))) return;
    save(room.id, { ...st, chain: p.chain });
    for (const [id, other] of room.peers) if (other.kem) await announce(room, id, await other.kem.ready);
    alert(tr('You are now an admin of {room}.', { room: room.name }));
  } else if (p.t === 'rekey'){
    const fps = await admin(p.chain, p.sig, `rekey|${p.epoch}|${p.secret}`);
    if (await verify(p.tsig, relayed(room.id, p.epoch, p.secret)) !== fps.at(-1)) throw new Error('rekey cannot be relayed');
    if (!fresh(p, st)) return;
    // Pass the key to every admin the signer does not outrank, so none can be left behind.
    const { chain, tsig, secret, epoch } = p, revoked = st.revoked;
    await move(room, st, secret, epoch, async () => {
      for (const [id, other] of room.peers)
        if (other.admin && other.admin.at(-1) !== fps.at(-1) && !below(other.admin, fps))
          await room.sendCtrl({ t:'relay', chain, tsig, secret, epoch, revoked }, id);
    });
  } else if (p.t === 'relay'){
    const fps = await path(room.id, st.root, p.chain, st.revoked);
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
  const gone = room.peers.get(target);
  if (gone?.admin){
    const sig = sign(a.seeds, revocation(room.id, a.st.root, gone.admin.at(-1)));
    await absorb(room.id, [{ chain: gone.chainProof, by: a.st.chain, sig }]);
    a.st = load(room.id);
  }
  // One person can hold several connections, so unknown ones get the new key only after a yes.
  const keep = [];
  for (const [id, peer] of [...room.peers]){
    if (id === target || !peer.kem) continue;
    if (gone?.signed && peer.signed === gone.signed) continue;
    if (gone?.admin && peer.admin?.includes(gone.admin.at(-1))) continue;
    const known = peer.admin || (peer.signed && trustedFps().includes(peer.signed));
    if (!known && !confirm(tr('Send the new room key to {who}? Refuse if this could be the expelled person.', { who: `${peer.nickname || '?'} [${id.slice(0,6)}]` }))) continue;
    keep.push([id, peer]);
  }
  for (const [id, peer] of keep){
    const binding = await peer.kem.ready;
    await room.sendCtrl({ t:'rekey', secret, epoch, chain: a.st.chain, revoked: a.st.revoked, tsig: sign(a.seeds, relayed(room.id, epoch, secret)), sig: sign(a.seeds, `${binding}|${selfId}|rekey|${epoch}|${secret}`) }, id);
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
