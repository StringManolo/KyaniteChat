// Per-peer layer over the room password: ML-KEM-1024 + X448. Max and onion rooms add HQC-256 + P-521.
// Authenticate it with the verification code.
import { ml_kem1024 as kem } from '@noble/post-quantum/ml-kem.js';
import { keys, seal, open } from './cascade.js';
import { createHQC256 } from './node_modules/@oqs/liboqs-js/src/algorithms/kem/hqc/hqc-256.js';
import { x448 } from '@noble/curves/ed448.js';
import { p521 } from '@noble/curves/nist.js';
const b64 = u => btoa(Array.from(new Uint8Array(u), c => String.fromCharCode(c)).join(''));
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hqc = await createHQC256();
export function createSession(strong){
  const level = strong ? 1 : 0;
  const q = strong && hqc.generateKeyPair(), ps = strong && p521.utils.randomSecretKey();
  const m = kem.keygen(), xs = x448.utils.randomSecretKey(), xp = x448.getPublicKey(xs);
  let ct, mine, resolve, chain = Promise.resolve();
  const key = new Promise(r => resolve = r);
  let bound; const ready = new Promise(r => bound = r);
  return {
    ready,
    hello: { s: level, k: b64(m.publicKey), x: b64(xp), ...(strong && { q: b64(q.publicKey), p: b64(p521.getPublicKey(ps)) }) },
    onHello(h){
      if (h.s !== level) throw new Error('level mismatch');
      if (ct) return null;
      const e = kem.encapsulate(un(h.k)); ct = b64(e.cipherText);
      const e2 = strong && hqc.encapsulate(un(h.q));
      const cq = strong ? b64(e2.ciphertext) : '';
      mine = { cq, sq: strong ? b64(e2.sharedSecret) : '', ss: b64(e.sharedSecret), ct, dh: b64(x448.getSharedSecret(xs, un(h.x))),
               dp: strong ? b64(p521.getSharedSecret(ps, un(h.p))) : '' };
      return { ct, ...(strong && { cq }) };
    },
    async onCt(c){
      if (!mine) throw new Error('ct before hello');
      const theirs = b64(kem.decapsulate(un(c.ct), m.secretKey));
      const other = [c.ct, theirs, strong ? c.cq : '', strong ? b64(hqc.decapsulate(un(c.cq), q.secretKey)) : ''];
      const parts = [level, mine.dh, mine.dp, ...[[mine.ct, mine.ss, mine.cq, mine.sq], other].sort().flat()];
      const h = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(JSON.stringify(parts)));
      resolve(await keys(h, strong));
      bound(b64(await crypto.subtle.digest('SHA-512', h)));
    },
    // Bytes in, bytes out: 12-byte IV followed by the ciphertext.
    seal(bytes, send){
      return chain = chain.then(async () => {
        const c = await seal(await key, bytes), out = new Uint8Array(12 + c.data.length);
        out.set(c.iv); out.set(c.data, 12); send(out);
      }).catch(e => console.warn('seal', e));
    },
    async open(box){ return open(await key, box.subarray(0, 12), box.subarray(12)); }
  };
}
