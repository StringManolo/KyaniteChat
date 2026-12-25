// Per-peer layer over the room password: ML-KEM-1024 + X448. Authenticate it with the verification code.
import { ml_kem1024 as kem } from '@noble/post-quantum/ml-kem.js';
import { keys, seal, open } from './cascade.js';
import { createHQC256 } from './node_modules/@oqs/liboqs-js/src/algorithms/kem/hqc/hqc-256.js';
import { x448 } from '@noble/curves/ed448.js';
const b64 = u => btoa(Array.from(new Uint8Array(u), c => String.fromCharCode(c)).join(''));
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hqc = await createHQC256();
export function createSession(){
  const q = hqc.generateKeyPair();
  const m = kem.keygen(), xs = x448.utils.randomSecretKey(), xp = x448.getPublicKey(xs);
  let ct, mine, resolve, chain = Promise.resolve();
  const key = new Promise(r => resolve = r);
  let bound; const ready = new Promise(r => bound = r);
  return {
    ready,
    hello: { q: b64(q.publicKey), k: b64(m.publicKey), x: b64(xp) },
    onHello(h){
      if (ct) return null;
      const e = kem.encapsulate(un(h.k)); ct = b64(e.cipherText);
      const e2 = hqc.encapsulate(un(h.q)); const cq = b64(e2.ciphertext);
      mine = { cq, sq: b64(e2.sharedSecret), ss: b64(e.sharedSecret), ct, dh: b64(x448.getSharedSecret(xs, un(h.x))) };
      return { ct, cq: mine.cq };
    },
    async onCt(c){
      if (!mine) throw new Error('ct before hello');
      const theirs = b64(kem.decapsulate(un(c.ct), m.secretKey));
      const parts = [mine.dh, ...[[mine.ct, mine.ss, mine.cq, mine.sq], [c.ct, theirs, c.cq, b64(hqc.decapsulate(un(c.cq), q.secretKey))]].sort().flat()];
      const h = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(JSON.stringify(parts)));
      resolve(await keys(h));
      bound(b64(await crypto.subtle.digest('SHA-512', h)));
    },
    seal(obj, send){
      return chain = chain.then(async () => {
        const c = await seal(await key, new TextEncoder().encode(JSON.stringify(obj)));
        send({ iv: b64(c.iv), d: b64(c.data) });
      }).catch(e => console.warn('seal', e));
    },
    async open(b){
      const d = await open(await key, un(b.iv), un(b.d));
      return JSON.parse(new TextDecoder().decode(d));
    }
  };
}
