import { argon2id } from 'hash-wasm';
import { keys, seal, open, hkdf } from './cascade.js';
const rooms = new Map(), te = new TextEncoder(), td = new TextDecoder();
const b64 = u => btoa(Array.from(u, c => String.fromCharCode(c)).join(''));
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function room(id, password, salt){
  const tag = JSON.stringify([password, salt]);
  if (rooms.get(id)?.tag !== tag) rooms.set(id, { tag, v: (async () => {
    const master = await argon2id({ password: password || 'public-room', salt: 'kyanite-v3:' + salt,
      iterations: 3, memorySize: 65536, parallelism: 1, hashLength: 64, outputType: 'binary' });
    return { k: await keys(master), signal: b64(await hkdf(master, 'signal')) };
  })() });
  return rooms.get(id).v;
}
let queue = Promise.resolve();
self.onmessage = e => { queue = queue.then(async () => {
  const { id, op, roomId, payload: p } = e.data;
  try {
    let result = true;
    if (op === 'drop') rooms.delete(roomId);
    else {
      const r = await room(roomId, p.password, p.salt);
      if (op === 'signal') result = r.signal;
      if (op === 'encrypt'){ const c = await seal(r.k, te.encode(JSON.stringify(p.data))); result = { enc: 2, iv: Array.from(c.iv), data: b64(c.data) }; }
      if (op === 'decrypt') result = JSON.parse(td.decode(await open(r.k, new Uint8Array(p.iv), un(p.data))));
    }
    self.postMessage({ id, result });
  } catch (err){ self.postMessage({ id, error: String(err?.message || err) }); }
}); };
