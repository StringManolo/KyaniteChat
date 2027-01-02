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

const BATCH = 700000; // kyanite-onion accepts up to 1 MiB
// The loopback API carries JSON, so bytes are base64 there, once.
const toWire = d => d instanceof Uint8Array ? { $b: btoa(Array.from(d, c => String.fromCharCode(c)).join('')) } : d;
const fromWire = d => typeof d?.$b === 'string' ? Uint8Array.from(atob(d.$b), c => c.charCodeAt(0)) : d;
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
  // s names the sender's session with this peer and e echoes the receiver's: frames of a forgotten one are ignored.
  async function post(to, list, p){
    const b = JSON.stringify({ r: tag, f: selfId, o: mine, to, l: list, s: p?.sid, e: p?.theirs, ts: Date.now(), n: crypto.randomUUID() });
    const body = JSON.stringify({ b, m: hex(await crypto.subtle.sign('HMAC', key, enc.encode(b))) });
    // Tor circuits fail now and then. A repeated frame is dropped by its id on the other side.
    for (let i = 0; i < 4 && !p?.gone; i++){
      if ((await api('send?to=' + to, { method: 'POST', body })).ok) return;
      if (['ping','hi','bye'].includes(list[0][0])) break;
      await new Promise(ok => setTimeout(ok, 3000));
    }
    throw new Error('onion peer unreachable');
  }
  // One request at a time per peer keeps the order; whatever piles up meanwhile travels together.
  async function pump(p){
    if (p.busy) return; p.busy = true;
    while (p.pending.length){
      let size = 0, n = 0;
      while (n < p.pending.length && (!n || size + p.pending[n].size < BATCH)) size += p.pending[n++].size;
      const batch = p.pending.splice(0, n);
      try { await post(p.onion, batch.map(x => [x.a, x.d]), p); batch.forEach(x => x.ok()); }
      catch (e){ batch.forEach(x => x.fail(e)); }
    }
    p.busy = false;
  }
  const queued = (p, a, data) => new Promise((ok, fail) => {
    const d = toWire(data);
    p.pending.push({ a, d, ok, fail, size: d === undefined ? 0 : JSON.stringify(d).length });
    pump(p);
  });
  // What was still queued belongs to a session that no longer exists: it must never be sent.
  const drop = id => {
    const p = peers.get(id);
    if (!p) return;
    p.gone = true; peers.delete(id);
    for (const x of p.pending.splice(0)) x.fail(new Error('onion peer gone'));
    leave(id);
  };
  function add(id, onion){
    for (const [old, p] of peers) if (p.onion === onion && old !== id) drop(old);
    const p = { onion, sid: crypto.randomUUID(), theirs: undefined, since: Date.now(), last: Date.now(), pending: [], busy: false };
    peers.set(id, p);
    return p;
  }
  async function receive(f, raw, mac){
    const sig = Uint8Array.from(String(mac).match(/../g) || [], x => parseInt(x, 16));
    if (!await crypto.subtle.verify('HMAC', key, sig, enc.encode(raw))) return;
    if (f.to !== mine || f.f === selfId || !ONION.test(f.o) || seen.has(f.n)) return;
    if (Math.abs(Date.now() - f.ts) > 600000) return console.warn('onion: message dropped, check the date and time of both devices');
    seen.add(f.n);
    for (const [a, d] of f.l || []) handle(f, a, d);
  }
  function handle(f, a, d){
    let p = peers.get(f.f);
    if (p && p.onion !== f.o) return;
    // A late "hi" means the other side lost us: start over, or neither side ever reconnects.
    if (p && a === 'hi' && Date.now() - p.since > 60000){ drop(f.f); p = undefined; }
    if (p && a === 'yo' && p.theirs && f.s && f.s !== p.theirs){ drop(f.f); p = undefined; }
    // Older versions send neither s nor e.
    if (p && a !== 'hi' && a !== 'yo'){
      if ((f.e && f.e !== p.sid) || (f.s && p.theirs && f.s !== p.theirs)) return;
      p.theirs ||= f.s;
    }
    if (p) p.last = Date.now();
    if (a === 'bye') return drop(f.f);
    if (a === 'hi' || a === 'yo'){
      if (p) return;
      p = add(f.f, f.o);
      if (a === 'yo') p.theirs = f.s;
      if (a === 'hi') queued(p, 'yo').catch(() => drop(f.f));
      return join(f.f);
    }
    if (p && a.startsWith('x:')) acts[a.slice(2)]?.(fromWire(d), f.f);
  }
  async function tick(){
    for (const [id, p] of peers){
      if (Date.now() - p.last > 150000) drop(id);
      else queued(p, 'ping').catch(() => {});
    }
    if (!peers.size && ONION.test(peerAddress || '')) await post(peerAddress, [['hi']]).catch(() => {});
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
