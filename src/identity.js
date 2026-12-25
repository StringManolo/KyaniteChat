// Optional identity: Ed448 and ML-DSA-87 signatures bound to one encrypted session. Both must verify.
import { ed448 } from '@noble/curves/ed448.js';
import { ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
const b64 = u => btoa(Array.from(u, c => String.fromCharCode(c)).join(''));
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const te = new TextEncoder();
const fp = async (a, b) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(a + '|' + b))).slice(0, 10), x => x.toString(16).padStart(2, '0')).join('');
export const newSeeds = () => ({ e: b64(ed448.utils.randomSecretKey()), m: b64(crypto.getRandomValues(new Uint8Array(32))) });
export function sign(seeds, context){
  const e = un(seeds.e), m = ml_dsa87.keygen(un(seeds.m)), msg = te.encode(context);
  return { ed: b64(ed448.getPublicKey(e)), ml: b64(m.publicKey), s1: b64(ed448.sign(msg, e)), s2: b64(ml_dsa87.sign(msg, m.secretKey)) };
}
export async function verify(p, context){
  const msg = te.encode(context);
  if (!ed448.verify(un(p.s1), msg, un(p.ed)) || !ml_dsa87.verify(un(p.s2), msg, un(p.ml))) throw new Error('bad signature');
  return fp(p.ed, p.ml);
}
