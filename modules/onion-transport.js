// Chat between two over onion services, through kyanite-onion. Same interface as a trystero room.
// Frames are authenticated with the room key; the address they come from is checked by replying to it.
import { selfId } from './trystero-torrent.js';

const m = location.hash.match(/^#onion=([0-9a-f]{16,})$/);
if (m){ sessionStorage.setItem('kc-onion-token', m[1]); history.replaceState(null, '', location.pathname); }
const token = sessionStorage.getItem('kc-onion-token');
export const onionMode = !!token;

const ONION = /^[a-z2-7]{56}\.onion$/;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const api = (path, opt = {}) => fetch('/api/' + path, { ...opt, headers: { 'X-Token': token } });
let mine = null;
export async function myOnion(){
  if (!onionMode) return '';
  if (!mine){ const r = await api('self'); if (r.ok) mine = await r.text(); }
  return mine || '';
}

const rooms = new Map(), seen = new Set();
let polling = false;
async function poll(){
  if (polling) return; polling = true;
  while (rooms.size){
    try {
      const r = await api('inbox');
      if (r.status === 200){
        const { b, m } = await r.json(), f = JSON.parse(b);
        await rooms.get(f.r)?.receive(f, b, m);
      } else if (r.status !== 204) await new Promise(ok => setTimeout(ok, 3000));
    } catch { await new Promise(ok => setTimeout(ok, 3000)); }
  }
  polling = false;
}

export function joinOnion(cfg, name, peerAddress){
  const acts = {}, peers = new Map(); // id -> { onion, last, queue }
  let join = () => {}, leave = () => {}, tag = null, key = null, timer = null, closed = false;
  const ready = (async () => {
    key = await crypto.subtle.importKey('raw', enc.encode('kc-onion\0' + name + '\0' + cfg.password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    tag = hex(await crypto.subtle.sign('HMAC', key, enc.encode('room')));
    for (let i = 0; !await myOnion(); i++){ if (closed || i > 60) throw new Error('no onion address'); await new Promise(ok => setTimeout(ok, 2000)); }
  })();
  async function post(to, a, d){
    const b = JSON.stringify({ r: tag, f: selfId, o: mine, to, a, d, ts: Date.now(), n: crypto.randomUUID() });
    const body = JSON.stringify({ b, m: hex(await crypto.subtle.sign('HMAC', key, enc.encode(b))) });
    // Tor circuits fail now and then. A repeated frame is dropped by its id on the other side.
    for (let i = 0; i < 4; i++){
      if ((await api('send?to=' + to, { method: 'POST', body })).ok) return;
      if (a === 'ping' || a === 'hi' || a === 'bye') break;
      await new Promise(ok => setTimeout(ok, 3000));
    }
    throw new Error('onion peer unreachable');
  }
  // One at a time per peer, so messages keep their order.
  const queued = (p, a, d) => (p.queue = p.queue.catch(() => {}).then(() => post(p.onion, a, d)));
  const drop = id => { if (peers.delete(id)) leave(id); };
  function add(id, onion){
    for (const [old, p] of peers) if (p.onion === onion && old !== id) drop(old);
    const p = { onion, last: Date.now(), queue: Promise.resolve() };
    peers.set(id, p);
    return p;
  }
  async function receive(f, raw, mac){
    const sig = Uint8Array.from(String(mac).match(/../g) || [], x => parseInt(x, 16));
    if (!await crypto.subtle.verify('HMAC', key, sig, enc.encode(raw))) return;
    if (f.to !== mine || f.f === selfId || !ONION.test(f.o) || Math.abs(Date.now() - f.ts) > 600000 || seen.has(f.n)) return;
    seen.add(f.n);
    let p = peers.get(f.f);
    if (p && p.onion !== f.o) return;
    if (p) p.last = Date.now();
    if (f.a === 'bye') return drop(f.f);
    if (f.a === 'hi' || f.a === 'yo'){
      if (p) return;
      p = add(f.f, f.o);
      if (f.a === 'hi') queued(p, 'yo').catch(() => drop(f.f));
      return join(f.f);
    }
    if (p && f.a.startsWith('x:')) acts[f.a.slice(2)]?.(f.d, f.f);
  }
  async function tick(){
    for (const [id, p] of peers){
      if (Date.now() - p.last > 150000) drop(id);
      else queued(p, 'ping').catch(() => {});
    }
    if (!peers.size && ONION.test(peerAddress || '')) await post(peerAddress, 'hi').catch(() => {});
  }
  ready.then(() => {
    if (closed) return;
    rooms.set(tag, { receive }); poll(); tick();
    timer = setInterval(tick, 20000);
  }).catch(e => console.warn(e.message));
  // Stands in for the DTLS fingerprints: the verification code then covers both onion addresses.
  const link = id => ({ localDescription: { sdp: 'a=fingerprint:' + mine }, remoteDescription: { sdp: 'a=fingerprint:' + peers.get(id).onion } });
  return {
    makeAction: a => [
      (d, to) => Promise.all([...peers].filter(([id]) => !to || id === to).map(([, p]) => queued(p, 'x:' + a, d))),
      fn => acts[a] = fn
    ],
    onPeerJoin: fn => join = fn,
    onPeerLeave: fn => leave = fn,
    getPeers: () => Object.fromEntries([...peers.keys()].map(id => [id, link(id)])),
    leave(){
      closed = true; clearInterval(timer);
      for (const p of peers.values()) queued(p, 'bye').catch(() => {});
      rooms.delete(tag);
    }
  };
}
