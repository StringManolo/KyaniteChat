// Test only: records what enters and leaves each layer of the app, and the hash of every file it rebuilds.
(() => {
  const log = window.__log = []; window.__blobs = [];
  const hex = b => Array.from(b.slice(0, 2048), x => x.toString(16).padStart(2, '0')).join('');
  const show = v => {
    if (typeof v === 'string') return { text: v.slice(0, 4000), length: v.length };
    if (v instanceof ArrayBuffer) return { hex: hex(new Uint8Array(v)), length: v.byteLength };
    if (ArrayBuffer.isView(v)) return { hex: hex(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)), length: v.byteLength };
    try { return { json: JSON.stringify(v, (k, x) => /password/i.test(k) ? '(test password)' : x instanceof ArrayBuffer || ArrayBuffer.isView(x) ? show(x) : x).slice(0, 4000) }; }
    catch { return { text: String(v) }; }
  };
  const add = (layer, direction, data) => { if (log.length < 6000) log.push({ t: Date.now(), layer, direction, ...show(data) }); };
  const W = window.Worker;
  window.Worker = class extends W {
    constructor(...a){ super(...a); this.addEventListener('message', e => add('crypto-worker (room layer)', 'out', e.data)); }
    postMessage(m, ...r){ add('crypto-worker (room layer)', 'in', m); return super.postMessage(m, ...r); }
  };
  const watch = ch => ch.addEventListener('message', e => add('webrtc-datachannel (inside DTLS)', 'receive', e.data));
  const P = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends P {
    constructor(...a){ super(...a); this.addEventListener('datachannel', e => watch(e.channel)); }
    createDataChannel(...a){ const c = super.createDataChannel(...a); watch(c); return c; }
  };
  const send = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function(d){ add('webrtc-datachannel (inside DTLS)', 'send', d); return send.call(this, d); };
  const WS = window.WebSocket;
  window.WebSocket = class extends WS {
    constructor(u, ...r){ super(u, ...r); this.addEventListener('message', e => add('signaling (inside TLS) ' + u, 'receive', e.data)); }
    send(d){ add('signaling (inside TLS) ' + this.url, 'send', d); return super.send(d); }
  };
  const f = window.fetch;
  window.fetch = async (u, o) => {
    const api = String(u).includes('api/');
    if (api && o?.body) add('onion API (loopback HTTP)', 'send ' + u, o.body);
    const r = await f(u, o);
    if (api && String(u).includes('inbox') && r.status === 200) r.clone().text().then(x => add('onion API (loopback HTTP)', 'receive', x));
    return r;
  };
  const url = URL.createObjectURL;
  URL.createObjectURL = b => {
    if (b instanceof Blob) b.arrayBuffer().then(a => crypto.subtle.digest('SHA-256', a)).then(d => window.__blobs.push(Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, '0')).join('')));
    return url.call(URL, b);
  };
})();
