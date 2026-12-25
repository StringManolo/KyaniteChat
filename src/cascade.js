// Inner MYSX-256 v2, outer AES-256-GCM, with independent keys: breaking the experimental layer alone reveals nothing.
import mysx from './mysx.prod.js';
const te = new TextEncoder();
export const hkdf = async (ikm, info) => new Uint8Array(await crypto.subtle.deriveBits(
  { name: 'HKDF', hash: 'SHA-512', salt: new Uint8Array(0), info: te.encode(info) },
  await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), 512));
export async function keys(master){
  return { aes: await crypto.subtle.importKey('raw', (await hkdf(master, 'aes')).slice(0, 32), 'AES-GCM', false, ['encrypt','decrypt']),
           mysx: await hkdf(master, 'mysx') };
}
export async function seal(k, bytes){
  const inner = await mysx.v2.seal(bytes, { secret: k.mysx });
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.aes, inner)) };
}
export async function open(k, iv, data){
  const inner = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k.aes, data));
  if (inner[1] !== 1) throw new Error('only the revision 2 calendar is accepted');
  return mysx.v2.open(inner, { secret: k.mysx });
}
