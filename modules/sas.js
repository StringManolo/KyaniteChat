// Commit-reveal verification code: neither side shows its key before holding the other's commitment.
const C = { name: 'ECDH', namedCurve: 'P-256' };
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const sha = s => crypto.subtle.digest('SHA-256', enc.encode(s));
const dtls = pc => [pc?.localDescription, pc?.remoteDescription]
  .map(d => d?.sdp.match(/a=fingerprint:(.+)/)?.[1].trim().toUpperCase()).sort();

export async function createSas(){
  const k = await crypto.subtle.generateKey(C, false, ['deriveBits']);
  const pub = b64(await crypto.subtle.exportKey('raw', k.publicKey));
  const reveal = pub + '.' + b64(crypto.getRandomValues(new Uint8Array(32)));
  let theirs = null, used = false;
  return {
    commit: b64(await sha(reveal)),
    // Returns our reveal, only for the first commitment received.
    onCommit(c){ if (theirs !== null) return null; theirs = String(c); return reveal; },
    // binding: hash of the session secrets (ML-KEM-1024 + HQC-256 + X448), so the code vouches for them too.
    async onReveal(r, pc, binding){
      if (used || theirs === null) throw new Error('unexpected reveal');
      used = true;
      if (!binding) throw new Error('no session binding');
      if (b64(await sha(r)) !== theirs) throw new Error('commitment mismatch');
      const raw = Uint8Array.from(atob(r.split('.')[0]), c => c.charCodeAt(0));
      const key = await crypto.subtle.importKey('raw', raw, C, false, []);
      const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: key }, k.privateKey, 256);
      const ids = dtls(pc);
      if (pc && !ids.every(Boolean)) throw new Error('no DTLS fingerprint');
      const h = await sha(JSON.stringify([b64(bits), [reveal, r].sort(), ids, binding]));
      const n = String(new DataView(h).getUint32(0) % 1e6).padStart(6, '0');
      return { sas: n.slice(0, 3) + ' ' + n.slice(3), pub: r.split('.')[0] };
    }
  };
}
