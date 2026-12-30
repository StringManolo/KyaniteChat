import { argon2id } from 'hash-wasm';
import { keys, seal, open, hkdf } from './cascade.js';
const rooms = new Map(), te = new TextEncoder(), td = new TextDecoder();
const b64 = u => btoa(Array.from(u, c => String.fromCharCode(c)).join(''));
function room(id, password, salt){
  const tag = JSON.stringify([password, salt]);
  if (rooms.get(id)?.tag !== tag) rooms.set(id, { tag, v: (async () => {
    const master = await argon2id({ password: password || 'public-room', salt: 'kyanite-v3:' + salt,
      iterations: 3, memorySize: 65536, parallelism: 1, hashLength: 64, outputType: 'binary' });
    return { std: await keys(master, false), max: await keys(master, true), signal: b64(await hkdf(master, 'signal')) };
  })() });
  return rooms.get(id).v;
}
// Plaintext: 4-byte length, the object as JSON, then any raw bytes (file chunks) untouched.
function pack({ bin, ...head }){
  const h = te.encode(JSON.stringify(head)), tail = bin || new Uint8Array(0), out = new Uint8Array(4 + h.length + tail.length);
  new DataView(out.buffer).setUint32(0, h.length); out.set(h, 4); out.set(tail, 4 + h.length);
  return out;
}
function unpack(u){
  const n = new DataView(u.buffer, u.byteOffset).getUint32(0), head = JSON.parse(td.decode(u.subarray(4, 4 + n)));
  if (u.length > 4 + n) head.bin = u.slice(4 + n);
  return head;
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
      if (op === 'encrypt'){
        const c = await seal(p.strong ? r.max : r.std, pack(p.data));
        result = new Uint8Array(12 + c.data.length); result.set(c.iv); result.set(c.data, 12);
      }
      if (op === 'decrypt'){
        const read = async k => unpack(await open(k, p.box.subarray(0, 12), p.box.subarray(12)));
        try { result = await read(p.strong ? r.max : r.std); }
        catch (err){
          // Only the greeting is read across levels, to tell the person why they cannot talk.
          result = await read(p.strong ? r.std : r.max);
          if (result.t !== 'hello') throw err;
        }
      }
    }
    self.postMessage({ id, result });
  } catch (err){ self.postMessage({ id, error: String(err?.message || err) }); }
}); };
