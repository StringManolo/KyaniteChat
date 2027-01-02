import { createSession } from './modules/session.js';
import { protect, reveal, setMasterPassword } from './modules/vault.js';
import { sign, verify, newSeeds } from './modules/identity.js';
import { preset, PRESETS, torReady, warn, askLevel, localizePresets } from './presets.js';
import { tr } from './strings.js';
import { announce, handle as adminHandle, adminMenu } from './admin.js';
import { createSas } from './modules/sas.js';
import { t, setLang, getLang, LANG_NAMES } from './i18n.js';
import { joinRoom, selfId } from './modules/trystero-torrent.js';
import { joinRoom as joinRoomNostr } from './modules/trystero-nostr.js';
import { joinRoom as joinRoomMqtt } from './modules/trystero-mqtt.js';
import { onionMode, joinOnion } from './modules/onion-transport.js';

/* ============ CONSTANTES ============ */
const APP_ID = 'p2p-chat-v3';
const DB_NAME = 'p2p-chat';
const DB_VERSION = 3;
const MAX_LOGS = 800;
const CHUNK_SIZE = 15 * 1024; // with its headers and both layers it still fits one data channel message
const RATE_LIMIT = { max: 30, window: 10000 };
const MAX_FILE = 50 * 1024 * 1024;
const MAX_TEXT = 100000;
const SAFE_IMAGE = /^image\/(png|jpe?g|gif|webp)$/;
const isStr = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
const PEER_WARN_MS = 30000;
const INACTIVITY_LOCK_MS = 5 * 60 * 1000;
const PIN_HASH_KEY = 'pin-hash-v1';

const TURN_SERVERS = [
  { urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302','stun:global.stun.twilio.com:3478'] },
  // Public on purpose: the site is static. Use a free account made only for this.
  { urls:['turn:free.expressturn.com:3478?transport=udp','turn:free.expressturn.com:3478?transport=tcp'],
    username:'000000002113760588', credential:'Xd3N6sqpwWz7cxswt6vW1ypvRXA=' }
];

// Levels that require Tor: TURN over TCP only, which a SOCKS proxy can carry, and no STUN.
const TOR_SERVERS = TURN_SERVERS.filter(s => s.username).map(s => ({ ...s, urls: s.urls.filter(u => u.endsWith('transport=tcp')) }));

// Relay-only levels get no STUN either: the browser would still contact it and show it the IP.
const RELAY_SERVERS = TURN_SERVERS.filter(s => s.username);

// A relay passes only if data really crosses it: two relay-only connections through that one URL.
function testRelay(url, { username, credential }){
  return new Promise(done => {
    let a, b, timer;
    const end = ok => { clearTimeout(timer); a?.close(); b?.close(); done(ok); };
    try {
      const config = { iceServers:[{ urls:url, username, credential }], iceTransportPolicy:'relay' };
      a = new RTCPeerConnection(config);
      b = new RTCPeerConnection(config);
      timer = setTimeout(() => end(false), 15000);
      // Candidates wait until the other side has its remote description.
      let ready; const described = new Promise(r => ready = r);
      a.onicecandidate = e => e.candidate && described.then(() => b.addIceCandidate(e.candidate)).catch(() => {});
      b.onicecandidate = e => e.candidate && described.then(() => a.addIceCandidate(e.candidate)).catch(() => {});
      const channel = a.createDataChannel('probe');
      channel.onopen = () => channel.send('ping');
      channel.onmessage = () => end(true);
      b.ondatachannel = e => e.channel.onmessage = () => e.channel.send('pong');
      (async () => {
        await a.setLocalDescription(await a.createOffer());
        await b.setRemoteDescription(a.localDescription);
        await b.setLocalDescription(await b.createAnswer());
        await a.setRemoteDescription(b.localDescription);
        ready();
      })().catch(() => end(false));
    } catch { end(false); }
  });
}

/* ============ DB ============ */
class DB {
  constructor(){ this.db = null; }
  async open(){
    if (this.db) return this.db;
    this.db = await new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('messages'))
          db.createObjectStore('messages', { keyPath:'key' }).createIndex('room','roomId');
        if (!db.objectStoreNames.contains('contacts'))
          db.createObjectStore('contacts', { keyPath:'id' });
        if (!db.objectStoreNames.contains('settings'))
          db.createObjectStore('settings', { keyPath:'key' });
        if (!db.objectStoreNames.contains('logs'))
          db.createObjectStore('logs', { keyPath:'id', autoIncrement:true });
        if (!db.objectStoreNames.contains('rooms'))
          db.createObjectStore('rooms', { keyPath:'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return this.db;
  }
  async tx(store, mode, fn){
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, mode);
      const s = tx.objectStore(store);
      const out = fn(s);
      tx.oncomplete = () => res(out?.result ?? out);
      tx.onerror = () => rej(tx.error);
    });
  }
  async get(s, k){ return reveal(await this.tx(s, 'readonly', o => o.get(k))); }
  async put(s, v){ if (['rooms','contacts','messages'].includes(s)) v = await protect(v); return this.tx(s, 'readwrite', o => o.put(v)); }
  del(s, k){ return this.tx(s, 'readwrite', o => o.delete(k)); }
  async all(s){ return Promise.all((await this.tx(s, 'readonly', o => o.getAll())).map(reveal)); }
  async byIndex(s, i, v){ return Promise.all((await this.tx(s, 'readonly', o => o.index(i).getAll(v))).map(reveal)); }
  clear(s){ return this.tx(s, 'readwrite', o => o.clear()); }
}
const db = new DB();

// Merge, so saving or verifying never drops a private chat's secret.
const saveContact = async c => db.put('contacts', { ...await db.get('contacts', c.id), ...c });

/* ============ CRYPTO CLIENT (worker) ============ */
class CryptoClient {
  constructor(){
    this.worker = new Worker('./modules/crypto.worker.js', { type:'module' });
    this.pending = new Map();
    this.nextId = 0;
    this.strong = new Set(); // rooms whose level adds the second set of algorithms
    this.worker.onmessage = e => {
      const { id, result, error } = e.data;
      const p = this.pending.get(id);
      if (!p) return;
      this.pending.delete(id);
      if (error) p.reject(new Error(error)); else p.resolve(result);
    };
  }
  call(op, roomId, payload){
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, op, roomId, payload });
    });
  }
  setKey(roomId, password, salt){ return this.call('setKey', roomId, { password, salt }); }
  encrypt(roomId, password, salt, data){ return this.call('encrypt', roomId, { password, salt, data, strong: this.strong.has(roomId) }); }
  decrypt(roomId, password, salt, box){ return this.call('decrypt', roomId, { password, salt, box, strong: this.strong.has(roomId) }); }
  signal(roomId, password, salt){ return this.call('signal', roomId, { password, salt }); }
  drop(roomId){ return this.call('drop', roomId, {}); }
}
const cryptoClient = new CryptoClient();

/* ============ UTIL ============ */
const b64e = buf => { const b=new Uint8Array(buf); let s=''; for(let i=0;i<b.length;i++) s+=String.fromCharCode(b[i]); return btoa(s); };
const b64d = s => { const bin=atob(s); const out=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i); return out; };
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function linkify(text){
  return text.split(/(https?:\/\/[^\s<]+)/g).map(p =>
    /^https?:\/\//.test(p)
      ? `<a href="${escapeHtml(p)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(p)}</a>`
      : escapeHtml(p)
  ).join('');
}
function fmtBytes(n){
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n/1024).toFixed(1) + ' KB';
  if (n < 1073741824) return (n/1048576).toFixed(1) + ' MB';
  return (n/1073741824).toFixed(2) + ' GB';
}
async function sha256hex(str){
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2,'0')).join('');
}
async function genECDH(){ return crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'}, true, ['deriveBits']); }
async function exportPub(k){
  const raw = await crypto.subtle.exportKey('raw', k);
  const hash = await crypto.subtle.digest('SHA-256', raw);
  return { raw: b64e(raw), fp: b64e(hash).slice(0,16) };
}
async function deriveSAS(privKey, theirRawB64){
  const raw = b64d(theirRawB64);
  const theirKey = await crypto.subtle.importKey('raw', raw, {name:'ECDH',namedCurve:'P-256'}, false, []);
  const bits = await crypto.subtle.deriveBits({name:'ECDH',public:theirKey}, privKey, 256);
  const hash = await crypto.subtle.digest('SHA-256', bits);
  const n = new DataView(hash).getUint32(0) % 1000000;
  return String(n).padStart(6,'0').replace(/(\d{3})(\d{3})/,'$1 $2');
}

/* ============ LOGGER ============ */
const Logger = {
  entries: [], filter: 'all',
  add(level, category, message, data){
    const e = { t: Date.now(), level, category, message, data };
    this.entries.push(e);
    if (this.entries.length > MAX_LOGS) this.entries.shift();
    this.render();
    const fn = level==='err' ? console.error : level==='warn' ? console.warn : console.log;
    fn(`[${category}] ${message}`, data || '');
    if (state?.settings?.persistLogs && category !== 'ice') db.put('logs', e).catch(()=>{});
  },
  info(c,m,d){ this.add('info',c,m,d); },
  ok(c,m,d){ this.add('ok',c,m,d); },
  warn(c,m,d){ this.add('warn',c,m,d); },
  err(c,m,d){ this.add('err',c,m,d); },
  render(){
    const el = document.getElementById('logs'); if (!el) return;
    const list = this.entries.filter(e => this.filter==='all' || e.category.startsWith(this.filter)).slice(-300);
    el.innerHTML = list.map(e => {
      const time = new Date(e.t).toLocaleTimeString();
      const d = e.data ? ' ' + JSON.stringify(e.data) : '';
      return `<div class="log-line ${e.level}"><span class="t">${time}</span> <span class="m">[${e.category}] ${escapeHtml(e.message)}${escapeHtml(d)}</span></div>`;
    }).join('');
    el.scrollTop = el.scrollHeight;
  }
};

/* ============ STATE ============ */
const state = {
  settings: {
    nickname:'', notifications:false, sound:true, persistLogs:false,
    strategy:'auto', savePasswords:true, saveFiles:true,
    theme:'system', fontSize:'normal', lang:'en',
    pinEnabled:false, pinHash:null,
    fileWarnShown:false
  },
  contacts: [],
  rooms: new Map(),
  activeRoomId: null,
  locked: false,
  lastActivity: Date.now()
};

/* ============ RATE LIMITER ============ */
class RateLimiter {
  constructor(max, windowMs){ this.max=max; this.windowMs=windowMs; this.buckets=new Map(); }
  check(peerId){
    const now = Date.now();
    let b = this.buckets.get(peerId);
    if (!b){ b=[]; this.buckets.set(peerId,b); }
    while (b.length && now-b[0] > this.windowMs) b.shift();
    if (b.length >= this.max) return false;
    b.push(now); return true;
  }
}

/* ============ FILE RECEIVER ============ */
class FileReceiver {
  // Onion rooms have no size or rate limits: no third-party relay to protect.
  constructor(unlimited){ this.transfers = new Map(); this.unlimited = unlimited; }
  // Everything here comes from the other side: check it, and tie each transfer to its sender.
  start(id, meta, peerId){
    if (!isStr(id, 64) || this.transfers.has(id) || !isStr(meta?.name, 255) || typeof meta.mime !== 'string') return false;
    if (!Number.isSafeInteger(meta.size) || meta.size < 0 || (!this.unlimited() && meta.size > MAX_FILE)) return false;
    if (!this.unlimited() && [...this.transfers.values()].filter(t => t.peerId === peerId).length >= 3) return false;
    this.transfers.set(id, { name: meta.name, mime: meta.mime, size: meta.size, peerId,
      total: Math.ceil(meta.size / CHUNK_SIZE), chunks:[], received:0 });
    return true;
  }
  // True only for a new, valid chunk: those skip the rate limit, and their number is bounded by the file size.
  chunk(id, index, bytes, peerId){
    const t = this.transfers.get(id);
    if (!t || t.peerId !== peerId || !Number.isInteger(index) || index < 0 || index >= t.total || t.chunks[index]) return false;
    if (!(bytes instanceof Uint8Array) || bytes.length > CHUNK_SIZE) return false;
    t.chunks[index] = bytes; t.received++;
    return true;
  }
  end(id, peerId){
    const t = this.transfers.get(id); if (!t || t.peerId !== peerId) return null;
    this.transfers.delete(id);
    if (t.received !== t.total) return null;
    const mime = SAFE_IMAGE.test(t.mime) || t.mime.startsWith('video/') ? t.mime : 'application/octet-stream';
    const blob = new Blob(t.chunks, { type: mime });
    return { blob, name: t.name, mime, size: blob.size };
  }
  forget(peerId){ for (const [id, t] of this.transfers) if (t.peerId === peerId) this.transfers.delete(id); }
}

/* ============ ROOM ============ */
const safeMime = m => SAFE_IMAGE.test(m) || m.startsWith('video/') ? m : 'application/octet-stream';
const toBase64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
// Stored history keeps the file's bytes: blob: URLs die on reload.
function restoreFile(msg){
  const f = msg.file; if (!f) return msg;
  delete f.url;
  if (typeof f.data === 'string'){
    f.blob = new Blob([b64d(f.data)], { type: safeMime(f.mime) }); delete f.data;
    f.url = URL.createObjectURL(f.blob);
  }
  return msg;
}
const trusted = () => JSON.parse(localStorage.getItem('kc-trusted') || '[]');
// Fingerprint(s) of the official Kyanite-Dev identity. Public value: replace it if the identity is lost.
const OFFICIAL = ['ad1365e2ca23c9608804'];
const cleanName = s => String(s || '').replace(/[✓✔✅☑🔑★⭐⚠]/gu, '').slice(0,32);
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const pins = () => JSON.parse(localStorage.getItem('kc-pins') || '{}');
function nameMark(name, fp){
  const n = norm(name), p = pins();
  if (n === 'kyanitedev') return OFFICIAL.includes(fp) ? '★ ' : '⚠️ unverified ';
  return Object.hasOwn(p, n) && !p[n].includes(fp) ? '⚠️ unverified ' : '';
}
function untrust(fp){
  localStorage.setItem('kc-trusted', JSON.stringify(trusted().filter(f => f !== fp)));
  const all = Object.entries(pins()).map(([n, fps]) => [n, fps.filter(f => f !== fp)]).filter(([, fps]) => fps.length);
  localStorage.setItem('kc-pins', JSON.stringify(Object.fromEntries(all)));
}
const allowed = (room, peer) => !room.only || !!peer?.signed && trusted().includes(peer.signed);
async function identity(){
  const v = JSON.parse(localStorage.getItem('kc-identity') || 'null');
  return v && reveal(v);
}
addEventListener('click', async e => {
  if (e.target.id === 'kcMaster') await setMasterPassword();
  if (e.target.id === 'kcRemember'){
    const on = localStorage.getItem('kc-remember') === '1';
    if (!on && !confirm(tr('Room keys will stay on this device, unencrypted unless you set a master password. Continue?'))) return;
    if (on) localStorage.removeItem('kc-remember'); else localStorage.setItem('kc-remember', '1');
    for (const r of state.rooms.values()) await r.persistRoom();
    e.target.textContent = on ? 'Remember Max Security rooms (for background)' : 'Forget Max Security room keys';
  }
  if (e.target.id === 'kcMine'){
    const s = await identity();
    if (!s) alert(tr('Turn on signing first.'));
    else prompt(tr('Your identity fingerprint'), await verify(sign(s, 'fp'), 'fp'));
  }
  if (e.target.id === 'kcSign'){
    if (localStorage.getItem('kc-identity')) localStorage.removeItem('kc-identity');
    else localStorage.setItem('kc-identity', JSON.stringify(await protect(newSeeds())));
    location.reload();
  }
});
class Room {
  constructor(id, name, password, nickname, opts={}){
    this.id = id; this.name = name; this.password = password || '';
    this.nickname = nickname || state.settings.nickname || 'Anónimo';
    this.trysteroRoom = null;
    this.sendRaw = null; this.sendCtrl = null;
    this.level = Object.hasOwn(PRESETS, opts.level) ? opts.level : preset.id;
    this.only = !!opts.only;
    this.peers = new Map();
    this.messages = [];
    this.unread = 0;
    this.status = 'disconnected';
    this.ecdh = null;
    this.rateLimiter = new RateLimiter(RATE_LIMIT.max, RATE_LIMIT.window);
    this.typingLimiter = new RateLimiter(10, RATE_LIMIT.window);
    this.lastTyping = 0;
    this.fileReceiver = new FileReceiver(() => this.strategy === 'onion');
    this.typingTimeout = null;
    this.strategy = opts.strategy || null;
    this.icePollTimer = null;
    this.peerWarnTimer = null;
    this.statsPollTimer = null;
    this.createdAt = opts.createdAt || Date.now();
    this.myFingerprint = null;
    this.myPubRaw = null;
    this.netStats = new Map();
    this.connectedOnce = false;
  }

  async init(){
    if (this.password) await cryptoClient.setKey(this.id, this.password, 'p2p-chat-v1:'+this.name);
    const ecdh = await genECDH();
    const pub = await exportPub(ecdh.publicKey);
    this.ecdh = { priv: ecdh.privateKey, pub };
    this.myFingerprint = pub.fp;
    this.myPubRaw = pub.raw;
    await this.loadMessages();
  }

  async loadMessages(){
    try {
      const stored = await db.byIndex('messages','room', this.id);
      this.messages = stored.map(m => restoreFile(m.msg)).sort((a,b)=>a.ts-b.ts);
      Logger.info('db', `Cargados ${this.messages.length} mensajes de "${this.name}"`);
    } catch(e){ Logger.warn('db', 'Error cargando mensajes', e.message); }
  }
  async persistMessage(msg){
    try {
      let stored = msg;
      if (msg.file){
        const { blob, url, ...file } = msg.file;
        if (blob && state.settings.saveFiles) file.data = await toBase64(blob);
        stored = { ...msg, file };
        if (!this.messages.includes(msg)) return; // deleted while reading the file
      }
      await db.put('messages', { key: this.id+':'+msg.id, roomId: this.id, msg: stored });
    }
    catch(e){ Logger.warn('db', 'Error persistiendo', e.message); }
  }
  async persistRoom(){
    try {
      const keep = state.settings.savePasswords && (PRESETS[this.level].save || localStorage.getItem('kc-remember') === '1');
      await db.put('rooms', {
        id: this.id, name: this.name,
        level: this.level, lv: 2, only: this.only,
        password: keep ? this.password : '', locked: !!this.password && !keep,
        nickname: this.nickname, strategy: this.strategy, createdAt: this.createdAt
      });
    } catch(e){ Logger.warn('db', 'Error persistiendo sala', e.message); }
  }
  async removeRoom(){ try { await db.del('rooms', this.id); } catch{} }

  async deleteMessage(msgId, remote=false){
    this.messages = this.messages.filter(m => m.id !== msgId);
    try { await db.del('messages', this.id+':'+msgId); } catch{}
    if (remote && this.sendCtrl){
      try { this.sendCtrl({ t:'delete', id: msgId }); } catch{}
    }
    UI.renderMessages();
  }
  async clearMessages(){
    const stored = await db.byIndex('messages','room', this.id).catch(()=>[]);
    for (const s of stored) await db.del('messages', s.key).catch(()=>{});
    this.messages = [];
    UI.renderMessages();
  }

  isPublic(){ return DEFAULT_ROOMS.some(([n, p]) => n.toLowerCase() === this.id && p === this.password); }

  async connect(){
    await this.leaving; // the library hands back the old room until it has fully left
    if (this.trysteroRoom) return;
    // Public rooms wait until the user picks a level, so opening the app exposes nothing there.
    if (this.isPublic() && !this.joined) return;
    // Served by kyanite-onion, Max Security rooms use onion services: no TURN, no signaling servers.
    const onion = this.level === 'onion' && onionMode && !this.isPublic();
    // Never fall back to TURN on its own.
    if (this.level === 'onion' && !onion) return warn('The onion level needs KyaniteDesktop and a room with a password, so the chat did not connect.');
    if (!onion && PRESETS[this.level].tor && !(await torReady())) return warn('Tor is not available, so the chat did not connect.');
    if (this.trysteroRoom) return;
    this.status = 'connecting';
    // The room's level decides the encryption; everyone in it must match.
    const strong = this.level === 'max' || this.level === 'onion';
    if (strong) cryptoClient.strong.add(this.id); else cryptoClient.strong.delete(this.id);
    UI.updateRoomStatus(this);
    Logger.info('conn', `Conectando a "${this.name}" (${this.strategy || state.settings.strategy})`);

    const { tor, relay } = PRESETS[this.level];
    const cfg = {
      appId: APP_ID,
      password: await cryptoClient.signal(this.id, this.password || '', 'p2p-chat-v1:'+this.name),
      turnConfig: tor ? TOR_SERVERS : TURN_SERVERS,
      rtcConfig: { iceTransportPolicy: relay ? 'relay' : 'all', ...(relay && { iceServers: tor ? TOR_SERVERS : RELAY_SERVERS }) }
    };

    const strategy = onion ? 'onion' : (this.strategy !== 'onion' && this.strategy) || state.settings.strategy;
    const strategies = strategy === 'auto' ? ['torrent','nostr','mqtt'] : [strategy];
    let lastErr = null;
    for (const strat of strategies){
      try {
        const fn = strat === 'onion' ? (c, n) => joinOnion(c, n, localStorage.getItem('kc-onion-' + n.toLowerCase())) : strat === 'torrent' ? joinRoom : strat === 'nostr' ? joinRoomNostr : joinRoomMqtt;
        this.trysteroRoom = fn(cfg, this.name);
        this.strategy = strat;
        Logger.ok('conn', `Signaling OK via ${strat}`);
        break;
      } catch(e){
        lastErr = e;
        Logger.warn('conn', `Fallo signaling ${strat}`, e.message);
      }
    }
    if (!this.trysteroRoom){
      this.status = 'error';
      Logger.err('conn', 'No se pudo inicializar signaling', lastErr?.message);
      UI.updateRoomStatus(this); return;
    }

    const [sendMsg, getMsg] = this.trysteroRoom.makeAction('msg');
    const [sendCtrl, getCtrl] = this.trysteroRoom.makeAction('ctrl');
    this.sendRaw = p => Promise.all([...this.peers].filter(([,v]) => v.kem && allowed(this, v)).map(([id,v]) => {
      // seal() does not wait for delivery, so keep what the transport returns.
      let delivered;
      return v.kem.seal(p, box => { delivered = sendMsg(box, id); delivered?.catch(() => {}); }).then(() => delivered);
    }));
    // Every control message gets the room cascade; after the handshake, the session cascade too.
    const early = ['hello','ct','commit','reveal'];
    let order = Promise.resolve();
    this.sendCtrl = (p, to) => to === undefined
      ? Promise.all([...this.peers.keys()].map(id => this.sendCtrl(p, id)))
      : ((session) => order = order.then(async () => {
      const box = await cryptoClient.encrypt(this.id, this.password || '', 'p2p-chat-v1:'+this.name, p);
      // The peer left and came back meanwhile: this message belongs to the old session.
      if (this.peers.get(to) !== session) return;
      const kem = session?.kem;
        if (!early.includes(p.t) && !['id','nick'].includes(p.t) && !allowed(this, this.peers.get(to))) return;
      // First byte: 1 if the session layer wraps the room layer, 0 for the handshake.
      const frame = (sealed, b) => { const out = new Uint8Array(1 + b.length); out[0] = sealed; out.set(b, 1); return out; };
      if (early.includes(p.t) || !kem) return early.includes(p.t) && sendCtrl(frame(0, box), to);
      const sent = kem.seal(box, b => sendCtrl(frame(1, b), to));
      if (p.t === 'rekey' || p.t === 'relay') await sent;
    }).catch(e => Logger.warn('ctrl', e.message)))(this.peers.get(to));

    let inbox = Promise.resolve();
    getMsg((payload, peerId) => {
      // In order, so a file's start is always handled before its chunks.
      inbox = inbox.then(async () => {
        if (!allowed(this, this.peers.get(peerId))) return;
        await this.handleIncoming(await this.peers.get(peerId).kem.open(new Uint8Array(payload)), peerId);
      }).catch(e => Logger.warn('msg', `Session decrypt failed: ${e.message}`));
    });
    getCtrl(async (payload, peerId) => {
      // Older versions send JSON here.
      if (payload?.iv) return warn('Someone here uses another encryption level or an older version, so you cannot talk. Update both devices and join with the invitation of whoever created the room.');
      let sealed;
      try {
        const frame = new Uint8Array(payload);
        sealed = frame[0] === 1;
        let box = frame.subarray(1);
        if (sealed) box = await this.peers.get(peerId).kem.open(box);
        payload = await cryptoClient.decrypt(this.id, this.password || '', 'p2p-chat-v1:'+this.name, box);
      } catch(e){ return Logger.warn('ctrl', `Rejected control message: ${e.message}`); }
      // Only the handshake may arrive without the session layer.
      if (!sealed && !['hello','ct','commit','reveal'].includes(payload.t)) return Logger.warn('ctrl', 'Rejected unsealed control message');
      if (this.strategy !== 'onion' && !(payload.t === 'typing' ? this.typingLimiter : this.rateLimiter).check(peerId)) return;
      await this.handleControl(payload, peerId);
    });

    this.trysteroRoom.onPeerJoin(async peerId => {
      Logger.ok('conn', `Peer conectado: ${peerId.slice(0,8)}`);
      this.peers.set(peerId, { nickname: null, sas: null, verified: false });
      const peer = this.peers.get(peerId);
      peer.kem = createSession(strong);
      this.sendCtrl({ t:'hello', h: peer.kem.hello }, peerId);
      peer.kem.ready.then(async binding => {
        await announce(this, peerId, binding);
        const seeds = await identity();
        if (seeds) this.sendCtrl({ t:'id', ...sign(seeds, binding + '|' + selfId) }, peerId);
      }).catch(e => Logger.warn('id', e.message));
      peer.hs = createSas();
      peer.hs.then(h => this.sendCtrl({ t:'commit', c: h.commit }, peerId)).catch(e => Logger.warn('sas', e.message));
      try { this.sendCtrl({ t:'nick', nickname: this.nickname }, peerId); } catch(e){ Logger.warn('conn','sendCtrl nick fallo', e.message); }
      this.flushPending();
      this.startIcePoll();
      this.startStatsPoll();
      this.clearPeerWarn();
      this.connectedOnce = true;
      UI.updateRoomStatus(this);
      UI.renderMessages();
    });

    this.trysteroRoom.onPeerLeave(peerId => {
      Logger.warn('conn', `Peer desconectado: ${peerId.slice(0,8)}`);
      this.peers.delete(peerId);
      this.netStats.delete(peerId);
      this.fileReceiver.forget(peerId);
      UI.updateRoomStatus(this);
      UI.renderMessages();
      if (state.settings.notifications && document.hidden && Notification.permission === 'granted'){
        new Notification(t('app_name'), { body: t('peer_left') });
      }
    });

    this.status = 'connected';
    UI.updateRoomStatus(this);
    this.flushPending();
    this.armPeerWarn();
  }

  armPeerWarn(){
    this.clearPeerWarn();
    this.peerWarnTimer = setTimeout(() => {
      if (this.peers.size === 0){
        Logger.warn('conn', `Sin peers tras ${PEER_WARN_MS/1000}s. ¿VPN bloqueando WebRTC?`);
        this.showNoPeerHint = true;
        UI.updateRoomStatus(this);
      }
    }, PEER_WARN_MS);
  }
  clearPeerWarn(){ clearTimeout(this.peerWarnTimer); this.peerWarnTimer = null; this.showNoPeerHint = false; }

  hasRecipient(){ return [...this.peers.values()].some(p => !p.mismatch && allowed(this, p)); }
  async flushPending(){
    if (!this.hasRecipient()) return;
    const pending = this.messages.filter(m => m.status === 'pending' && m.self);
    for (const m of pending){
      try { await this.resendMessage(m); Logger.info('msg', `Reenviado ${m.id.slice(0,8)}`); }
      catch(e){ Logger.warn('msg', 'Error reenviando', e.message); }
    }
  }
  async resendMessage(m){
    const payload = await cryptoClient.encrypt(
      this.id, this.password || '', 'p2p-chat-v1:'+this.name,
      { t:'text', id: m.id, text: m.text, ts: m.ts, nickname: this.nickname }
    );
    this.sendRaw(payload);
    m.status = 'sent';
    await this.persistMessage(m);
  }

  async handleControl(payload, peerId){
    const peer = this.peers.get(peerId) || {};
    if (!['hello','ct','commit','reveal','id','nick'].includes(payload.t) && !allowed(this, peer)) return;
    if (['iam','askAdmin','myAdmin','grant','rekey','relay'].includes(payload.t)){
      await adminHandle(this, payload, peerId, peer).catch(e => Logger.warn('admin', e.message));
    } else if (payload.t === 'id' && peer.kem){
      try {
        const known = peer.signed;
        peer.signed = await verify(payload, await peer.kem.ready + '|' + peerId); UI.updateRoomStatus(this); UI.renderMessages(); this.flushPending();
        // Everyone reconnects after a key change, which has its own sound.
        if (!allowed(this, peer)) playSound('alert');
        else if (!known && Date.now() - keyChangedAt > 10000) playSound('connected');
      }
      catch(e){ Logger.warn('id', `Signature rejected: ${e.message}`); playSound('alert'); }
    } else if (payload.t === 'dm'){
      const who = peer.nickname || peerId.slice(0,6);
      const rank = ['fast','balanced','max','onion'], level = payload.level;
      if (!state.locked && /^dm-[a-z0-9]+$/.test(payload.room) && isStr(payload.secret, 128) && payload.secret.length >= 32 && Object.hasOwn(PRESETS, level) &&
          confirm(tr('{who} invites you to a private chat ({level}). Accept?', { who, level: PRESETS[level].name })) &&
          (rank.indexOf(level) >= rank.indexOf(preset.id) || localStorage.getItem('kc-level-notice') === '0' ||
           confirm(tr('This room is set to a lower security level than yours. The room level is {level}: {does} Enter?', { level: PRESETS[level].name, does: tr(PRESETS[level].plain) }))))
        await openPrivate(payload, who, this.nickname);
    } else if (payload.t === 'hello' && peer.kem && payload.h?.s !== (cryptoClient.strong.has(this.id) ? 1 : 0)){
      peer.kem = null; peer.hs = null; peer.mismatch = true;
      warn('Someone here uses another encryption level or an older version, so you cannot talk. Update both devices and join with the invitation of whoever created the room.');
    } else if (payload.t === 'hello' && peer.kem){
      const c = peer.kem.onHello(payload.h);
      if (c) this.sendCtrl({ t:'ct', c }, peerId);
    } else if (payload.t === 'ct' && peer.kem){
      await peer.kem.onCt(payload.c);
    } else if (payload.t === 'commit' && peer.hs){
      const r = (await peer.hs).onCommit(payload.c);
      // Sent only once our session keys are fixed: nobody can choose theirs after seeing it.
      if (r){ await peer.kem.ready; this.sendCtrl({ t:'reveal', r }, peerId); }
    } else if (payload.t === 'reveal' && peer.hs){
      try {
        const out = await (await peer.hs).onReveal(payload.r, this.trysteroRoom.getPeers()[peerId], await peer.kem.ready);
        peer.sas = out.sas; peer.pubRaw = out.pub;
      } catch(e){ Logger.warn('sas', `Verification failed: ${e.message}`); playSound('alert'); }
      this.peers.set(peerId, peer);
      UI.updateRoomStatus(this);
    } else if (payload.t === 'nick'){
      peer.nickname = cleanName(payload.nickname) || peerId.slice(0,6);
      this.peers.set(peerId, peer);
      UI.updateRoomStatus(this);
      UI.renderMessages();
    } else if (payload.t === 'ack'){
      const msg = this.messages.find(m => m.id === payload.id);
      if (msg && msg.status !== 'delivered'){
        msg.status = 'delivered';
        await this.persistMessage(msg);
        UI.renderMessages();
      }
    } else if (payload.t === 'typing'){
      const el = document.getElementById('typing');
      if (el){
        const nick = peer.nickname || peerId.slice(0,6);
        el.textContent = t('is_typing', { name: nick });
        clearTimeout(this.typingTimeout);
        this.typingTimeout = setTimeout(() => { el.textContent=''; }, 3000);
      }
    } else if (payload.t === 'delete'){
      if (!this.messages.some(m => m.id === payload.id && !m.self && m.peerId === peerId)) return;
      await this.deleteMessage(payload.id, false);
      Logger.info('msg', `Borrado remoto de ${payload.id.slice(0,8)}`);
    }
  }

  async handleIncoming(payload, peerId){
    let env;
    try {
      env = await cryptoClient.decrypt(this.id, this.password || '', 'p2p-chat-v1:'+this.name, payload);
    } catch(e){
      Logger.warn('msg', `No se pudo descifrar de ${peerId.slice(0,6)}: ${e.message}`);
      return;
    }
    const chunk = env.t === 'file-chunk' && this.fileReceiver.chunk(env.id, env.index, env.bin, peerId);
    if (chunk) return;
    if (this.strategy !== 'onion' && !this.rateLimiter.check(peerId)){ Logger.warn('msg', `Rate limit para ${peerId.slice(0,6)}`); return; }
    // A repeated id would overwrite a stored message.
    if (['text','file-start','file-end'].includes(env.t) && (!isStr(env.id, 64) || this.messages.some(m => m.id === env.id))) return;
    const ts = Number.isFinite(env.ts) ? env.ts : Date.now();
    const peer = this.peers.get(peerId) || {};
    const nickname = peer.nickname || cleanName(env.nickname) || peerId.slice(0,6);
    // Guardar el nickname en el peer si aún no lo teníamos (fix del "typing")
    if (!peer.nickname && env.nickname){
      peer.nickname = cleanName(env.nickname) || peerId.slice(0,6);
      this.peers.set(peerId, peer);
    }

    if (env.t === 'text'){
      if (!isStr(env.text, MAX_TEXT)) return;
      const msg = { id: env.id, peerId, nickname, signed: peer.signed, text: env.text, type:'text', ts,
        status:'delivered', encrypted: !!this.password, self:false };
      this.messages.push(msg);
      await this.persistMessage(msg);
      try { this.sendCtrl({ t:'ack', id: env.id }, peerId); } catch{}
      UI.renderMessages();
      this.notify(nickname, env.text);
    } else if (env.t === 'file-start'){
      if (!this.fileReceiver.start(env.id, env.meta, peerId)) return Logger.warn('file', 'Archivo rechazado');
      Logger.info('file', `Recibiendo ${env.meta.name} (${fmtBytes(env.meta.size)})`);
    } else if (env.t === 'file-end'){
      const result = this.fileReceiver.end(env.id, peerId);
      if (result){
        // With saving off the file stays usable until reload.
        const fileMeta = { name: result.name, size: result.size, mime: result.mime, blob: result.blob,
          url: URL.createObjectURL(result.blob),
          isImage: SAFE_IMAGE.test(result.mime), isVideo: result.mime.startsWith('video/') };
        const msg = { id: env.id, peerId, nickname, signed: peer.signed, type:'file', ts,
          status:'delivered', encrypted: !!this.password, self:false, file: fileMeta };
        this.messages.push(msg);
        await this.persistMessage(msg);
        try { this.sendCtrl({ t:'ack', id: env.id }, peerId); } catch{}
        UI.renderMessages();
        this.notify(nickname, `Archivo: ${result.name}`);
      }
    }
  }

  async sendMessage(text){
    const msg = { id: crypto.randomUUID(), self:true, type:'text', text,
      ts: Date.now(), status: this.hasRecipient() ? 'sent' : 'pending',
      encrypted: !!this.password, nickname: this.nickname };
    this.messages.push(msg);
    playSound('sent');
    await this.persistMessage(msg);
    UI.renderMessages();
    if (!this.hasRecipient()) return msg;
    const payload = await cryptoClient.encrypt(
      this.id, this.password || '', 'p2p-chat-v1:'+this.name,
      { t:'text', id: msg.id, text: msg.text, ts: msg.ts, nickname: this.nickname }
    );
    this.sendRaw(payload);
    return msg;
  }

  async sendFile(file){
    if (!this.hasRecipient()){ Logger.warn('file','Sin peers'); return; }
    const onion = this.strategy === 'onion';
    if (!onion && file.size > MAX_FILE){ alert(tr('Files up to {size} can be sent.', { size: fmtBytes(MAX_FILE) })); return; }
    const id = crypto.randomUUID();
    const meta = { name: file.name, size: file.size, mime: file.type || 'application/octet-stream' };
    Logger.info('file', `Enviando ${meta.name} (${fmtBytes(meta.size)})`);

    let fileMeta = { ...meta };
    if (state.settings.saveFiles){
      fileMeta.blob = file.slice(0, file.size, safeMime(meta.mime));
      fileMeta.url = URL.createObjectURL(fileMeta.blob);
      fileMeta.isImage = SAFE_IMAGE.test(meta.mime);
      fileMeta.isVideo = meta.mime.startsWith('video/');
    } else {
      fileMeta.omitted = true;
    }
    const msg = { id, self:true, type:'file', ts: Date.now(), status:'sent',
      encrypted: !!this.password, file: fileMeta, nickname: this.nickname };
    this.messages.push(msg);
    playSound('sent');
    await this.persistMessage(msg);
    UI.renderMessages();

    const start = await cryptoClient.encrypt(this.id, this.password||'', 'p2p-chat-v1:'+this.name,
      { t:'file-start', id, meta, ts: msg.ts });
    // Over onion keep 32 parts in flight: they travel in batches without queuing the whole file in memory.
    const flying = [];
    const put = async p => {
      const sent = this.sendRaw(p);
      if (!onion) return;
      sent.catch(() => {}); flying.push(sent);
      if (flying.length >= 32) await flying.shift();
    };
    try {
      await put(start);
      const chunks = Math.ceil(file.size / CHUNK_SIZE);
      for (let i = 0; i < chunks; i++){
        const slice = await file.slice(i*CHUNK_SIZE, (i+1)*CHUNK_SIZE).arrayBuffer();
        await put(await cryptoClient.encrypt(this.id, this.password||'', 'p2p-chat-v1:'+this.name,
          { t:'file-chunk', id, index:i, bin: new Uint8Array(slice) }));
        if (!onion) await new Promise(r => setTimeout(r, 5));
      }
      await put(await cryptoClient.encrypt(this.id, this.password||'', 'p2p-chat-v1:'+this.name,
        { t:'file-end', id, ts: Date.now() }));
      await Promise.all(flying);
    } catch(e){
      Logger.err('file', `Envío interrumpido: ${meta.name}`, e.message);
      alert(tr('The file could not be sent: {name}', { name: meta.name }));
    }
  }

  notify(title, body){
    playSound('message');
    if (!state.settings.notifications || !document.hidden) return;
    // Android Chrome throws on this constructor.
    try { if (Notification.permission === 'granted') new Notification(state.locked ? t('app_name') : `${title}`, { body: state.locked ? '' : body.slice(0,120), tag: this.id }); } catch{}
  }

  startIcePoll(){
    if (this.icePollTimer) return;
    this.icePollTimer = setInterval(() => this.pollIce(), 6000);
    setTimeout(() => this.pollIce(), 1500);
  }
  async pollIce(){
    if (!this.trysteroRoom) return;
    try {
      const pcs = this.trysteroRoom.getPeers?.() || {};
      const entries = pcs instanceof Map ? [...pcs.entries()] : Object.entries(pcs);
      for (const [peerId, pc] of entries){
        if (!pc || typeof pc.getStats !== 'function') continue;
        try {
          const stats = await pc.getStats();
          let local='', remote='', proto='', relay=false, type='', pairState='';
          stats.forEach(r => {
            if (r.type === 'candidate-pair' && (r.state === 'succeeded' || r.nominated)){
              pairState = r.state;
              stats.forEach(x => {
                if (x.id === r.localCandidateId){ local = x.address||x.ip||''; proto = x.protocol||''; relay = x.candidateType==='relay'; type = x.candidateType||''; }
                if (x.id === r.remoteCandidateId){ remote = x.address||x.ip||''; }
              });
            }
          });
          const peer = this.peers.get(peerId) || {};
          const changed = peer.localIp !== local || peer.remoteIp !== remote ||
                          peer.relay !== relay || peer.connState !== pc.connectionState;
          Object.assign(peer, { localIp: local, remoteIp: remote, proto, relay, connType: type, connState: pc.connectionState });
          this.peers.set(peerId, peer);
          if (changed){
            Logger.info('ice', `Peer ${peerId.slice(0,6)} · conn=${pc.connectionState} · tipo=${type}${relay?' (relay)':''} · local=${local||'?'} · remoto=${remote||'?'}`);
            UI.updateRoomStatus(this);
          }
        } catch(e){ Logger.warn('ice', `getStats fallo: ${e.message}`); }
      }
    } catch(e){ Logger.warn('ice', `pollIce: ${e.message}`); }
  }

  startStatsPoll(){
    if (this.statsPollTimer) return;
    this.statsPollTimer = setInterval(() => this.pollStats(), 5000);
    setTimeout(() => this.pollStats(), 2000);
  }
  async pollStats(){
    if (!this.trysteroRoom) return;
    try {
      const pcs = this.trysteroRoom.getPeers?.() || {};
      const entries = pcs instanceof Map ? [...pcs.entries()] : Object.entries(pcs);
      for (const [peerId, pc] of entries){
        if (!pc || typeof pc.getStats !== 'function') continue;
        try {
          const stats = await pc.getStats();
          let sent = 0, recv = 0, rtt = null;
          stats.forEach(r => {
            // Sumar data-channels (uso principal)
            if (r.type === 'data-channel'){
              sent += r.bytesSent || 0;
              recv += r.bytesReceived || 0;
            }
            // Preferir transport si reporta más (agregado global)
            if (r.type === 'transport'){
              sent = Math.max(sent, r.bytesSent || 0);
              recv = Math.max(recv, r.bytesReceived || 0);
            }
            if (r.type === 'candidate-pair' && (r.state === 'succeeded' || r.nominated)){
              if (r.currentRoundTripTime != null) rtt = r.currentRoundTripTime * 1000;
            }
          });
          this.netStats.set(peerId, { sent, recv, rtt });
        } catch(e){ /* silencioso */ }
      }
      UI.renderStats();
    } catch{}
  }

  disconnect(){
    clearInterval(this.icePollTimer); this.icePollTimer = null;
    clearInterval(this.statsPollTimer); this.statsPollTimer = null;
    this.clearPeerWarn();
    try { this.leaving = Promise.resolve(this.trysteroRoom?.leave?.()).catch(() => {}); } catch{}
    this.trysteroRoom = null;
    this.peers.clear();
    this.netStats.clear();
    this.status = 'disconnected';
    UI.updateRoomStatus(this);
  }
}

/* ============ VIRTUAL LIST ============ */
// Browsers only allow audio after a tap or a key press, so the first one unlocks it.
const SOUNDS = ['message','connected','alert','key','sent'];
let audio, keyChangedAt = 0;
const loaded = new Map();
function unlockSound(){
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    for (const name of SOUNDS){
      if (loaded.has(name)) continue;
      loaded.set(name, fetch(`./${name}.wav`).then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)).catch(() => { loaded.delete(name); }));
    }
  } catch{}
}
for (const type of ['pointerdown','keydown']) document.addEventListener(type, unlockSound, { capture:true });
function playSound(name){
  if (!state.settings.sound) return;
  loaded.get(name)?.then(buffer => {
    if (!buffer) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start();
  });
}
window.addEventListener('kc-rekey', () => { keyChangedAt = Date.now(); playSound('key'); });

class VirtualList {
  constructor(el, renderFn){
    this.el = el;
    this.renderFn = renderFn;
    this.items = [];
    this.heights = new Map();
    this.DEFAULT = 68;
    this.scrollHost = el;
    this.spacer = document.createElement('div');
    this.spacer.style.cssText = 'position:relative;width:100%';
    this.el.innerHTML = '';
    this.el.appendChild(this.spacer);
    this.scrollHost.addEventListener('scroll', () => this.onScroll(), { passive:true });
    this.raf = null;
    this.spacer.addEventListener('loadedmetadata', () => this.onScroll(), true);
    this.spacer.addEventListener('load', () => this.onScroll(), true);
  }
  setItems(items){
    const wasAtBottom = this.isAtBottom();
    this.items = items;
    this.render();
    if (wasAtBottom) this.scrollBottom();
  }
  isAtBottom(){
    const h = this.scrollHost.scrollHeight - this.scrollHost.scrollTop - this.scrollHost.clientHeight;
    return h < 60;
  }
  scrollBottom(){ this.scrollHost.scrollTop = this.scrollHost.scrollHeight; }
  getH(i){ return this.heights.get(this.items[i]?.id) || this.DEFAULT; }
  totalH(){ let h=0; for (let i=0;i<this.items.length;i++) h += this.getH(i); return h; }
  offsetOf(idx){ let h=0; for (let i=0;i<idx;i++) h += this.getH(i); return h; }
  indexAt(y){ let h=0; for (let i=0;i<this.items.length;i++){ const hh=this.getH(i); if (y < h+hh) return i; h += hh; } return this.items.length; }
  onScroll(){ if (this.raf) return; this.raf = requestAnimationFrame(() => { this.raf=null; this.render(); }); }
  render(){
    if (!this.items.length){ this.spacer.innerHTML=''; this.wrapper = null; return; }
    const scrollTop = this.scrollHost.scrollTop;
    const viewH = this.scrollHost.clientHeight;
    const start = Math.max(0, this.indexAt(scrollTop) - 8);
    const end = Math.min(this.items.length, this.indexAt(scrollTop + viewH) + 8);
    const totalH = this.totalH();
    this.spacer.style.height = totalH + 'px';
    if (this.wrapper?.parentNode !== this.spacer){
      this.wrapper = document.createElement('div');
      this.spacer.replaceChildren(this.wrapper);
    }
    const wrapper = this.wrapper;
    wrapper.style.transform = `translateY(${this.offsetOf(start)}px)`;
    // Replacing an unchanged node would reload its video, so only changed ones are swapped.
    const old = new Map([...wrapper.children].map(n => [n.dataset.id, n]));
    const next = [];
    for (let i = start; i < end; i++){
      const node = this.renderFn(this.items[i], i);
      if (!node) continue;
      node.kcHtml = node.outerHTML;
      const kept = old.get(node.dataset.id);
      next.push(kept?.kcHtml === node.kcHtml ? kept : node);
    }
    for (const n of [...wrapper.children]) if (!next.includes(n)) n.remove();
    next.forEach((n, i) => { if (wrapper.children[i] !== n) wrapper.insertBefore(n, wrapper.children[i] || null); });
    requestAnimationFrame(() => {
      const kids = wrapper.children;
      for (let i = 0; i < kids.length; i++){
        const node = kids[i];
        const id = node.dataset.id;
        const h = node.offsetHeight + 6;
        if (id && this.heights.get(id) !== h){
          this.heights.set(id, h);
        }
      }
    });
  }
}

/* ============ UI ============ */
const UI = {
  vlist: null,
  activeRoom(){ return state.rooms.get(state.activeRoomId); },

  renderTabs(){
    const el = document.getElementById('tabs');
    el.innerHTML = '';
    for (const r of state.rooms.values()){
      const btn = document.createElement('button');
      btn.className = 'tab' + (r.id === state.activeRoomId ? ' active' : '');
      const badge = r.unread > 0 ? `<span class="badge">${r.unread}</span>` : '';
      btn.innerHTML = `<span class="dot ${r.status==='connected'?'on':''}"></span>
        <span style="overflow:hidden;text-overflow:ellipsis">${escapeHtml(r.name)}</span>
        ${badge}<span class="close" data-close="${r.id}">✕</span>`;
      btn.dataset.initial = (r.name || '?').charAt(0).toUpperCase();
      btn.onclick = e => {
        if (e.target.dataset.close){ UI.closeRoom(r.id); return; }
        UI.setActive(r.id);
      };
      el.appendChild(btn);
    }
  },

  async setActive(id){
    state.activeRoomId = id || null;
    const r = this.activeRoom();
    if (r) r.unread = 0;
    this.renderTabs();
    this.renderMessages();
    this.updateRoomStatus(r);
    document.getElementById('empty').hidden = !!r;
    document.getElementById('messages').hidden = !r;
    document.getElementById('composer').hidden = !r;
    this.joinBar(r);
  },

  joinBar(r){
    document.getElementById('joinBar')?.remove();
    if (!r || !r.isPublic() || r.joined) return;
    const bar = Object.assign(document.createElement('div'), { id: 'joinBar', className: 'kc-warn' });
    const join = Object.assign(document.createElement('button'), { className: 'kc-btn', textContent: t('join') });
    join.onclick = async () => {
      const level = await askLevel();
      if (!level) return;
      r.level = level; r.joined = true;
      await r.persistRoom();
      this.joinBar(this.activeRoom());
      await r.connect();
    };
    bar.append(t('public_room', { name: r.name }), document.createElement('br'), join);
    document.body.append(bar);
  },

  async closeRoom(id){
    const r = state.rooms.get(id);
    if (r){ r.disconnect(); await r.removeRoom(); state.rooms.delete(id); }
    if (state.activeRoomId === id){
      const next = state.rooms.keys().next().value;
      state.activeRoomId = next || null;
    }
    this.setActive(state.activeRoomId);
  },

  renderMessages(){
    const r = this.activeRoom();
    const host = document.getElementById('messages');
    if (!r){ host.innerHTML = ''; this.vlist = null; return; }
    if (!this.vlist || this.vlist.scrollHost !== host){
      host.innerHTML = '';
      host.style.cssText = 'flex:1;overflow-y:auto;padding:16px 20px;position:relative';
      this.vlist = new VirtualList(host, m => this.buildMsgNode(m, r));
    }
    this.vlist.setItems(r.messages);
  },


    buildMsgNode(m, r){
    const d = document.createElement('div');
    d.dataset.id = m.id;
    d.className = 'msg ' + (m.self ? 'self' : 'other');
    const time = new Date(m.ts).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    const lock = m.encrypted ? '<span class="lock ic ic-lock" title="E2EE"></span>' : '<span class="lock ic ic-shield" title="DTLS"></span>';
    const status = m.self && m.status ? `<span class="status">${m.status==='delivered'?'✓✓':m.status==='sent'?'✓':'<span class="ic ic-clock" aria-hidden="true"></span>'}</span>` : '';

    let whoHtml;
    if (m.self){
      whoHtml = escapeHtml(m.nickname || t('your_name'));
    } else {
      const nick = m.nickname || (m.peerId||'').slice(0,6);
      whoHtml = nameMark(nick, m.signed || r.peers.get(m.peerId)?.signed) + `<span class="peer-name" data-peer="${escapeHtml(m.peerId||'')}">${escapeHtml(nick)}</span>`;
    }
    d.dataset.initial = (m.nickname || m.peerId || '?').charAt(0).toUpperCase();
    const meta = `<span class="meta">${lock}<span>${whoHtml}</span><span>·</span><span>${time}</span>${status}</span>`;

    if (m.type === 'text'){
      d.innerHTML = meta + `<span>${linkify(m.text)}</span>`;
    } else if (m.type === 'file'){
      if (m.file?.omitted){
        d.innerHTML = meta + `<span class="file-omitted"><span class="ic ic-clip" aria-hidden="true"></span> ${escapeHtml(m.file.name)}</span>`;
      } else {
        let media = '';
        if (m.file.isImage && m.file.url) media = `<img src="${m.file.url}" alt="${escapeHtml(m.file.name)}">`;
        else if (m.file.isVideo && m.file.url) media = `<video controls preload="metadata" src="${m.file.url}"></video>`;
        const dl = m.file.url ? `<a href="${m.file.url}" download="${escapeHtml(m.file.name)}"><button>↓</button></a>` : '';
        d.innerHTML = meta + `<div class="file"><span><span class="ic ic-clip" aria-hidden="true"></span></span><span style="flex:1">${escapeHtml(m.file.name)}<br><small>${fmtBytes(m.file.size)}</small></span>${dl}</div>` + media;
      }
    } else if (m.type === 'system'){
      d.className = 'msg system';
      d.textContent = m.text;
    }

    // Acciones de borrado (ocultas hasta que el mensaje esté seleccionado)
    const actions = document.createElement('div');
    actions.className = 'msg-actions';
    let actionsHtml = `<button data-del-local="1" title="${t('delete_local')}"><span class="ic ic-trash" aria-hidden="true"></span></button>`;
    if (m.self){
      actionsHtml += `<button data-del-remote="1" title="${t('delete_both')}"><span class="ic ic-trash-all" aria-hidden="true"></span></button>`;
    }
    actions.innerHTML = actionsHtml;
    const localBtn = actions.querySelector('[data-del-local]');
    if (localBtn) localBtn.onclick = ev => { ev.stopPropagation(); r.deleteMessage(m.id, false); };
    const remoteBtn = actions.querySelector('[data-del-remote]');
    if (remoteBtn) remoteBtn.onclick = ev => { ev.stopPropagation(); r.deleteMessage(m.id, true); };
    d.appendChild(actions);

    // Click en nombre remoto → menú de peer
    if (!m.self){
      const nameEl = d.querySelector('.peer-name');
      if (nameEl){
        nameEl.style.cursor = 'pointer';
        nameEl.onclick = async ev => {
          ev.stopPropagation();
          const peerId = m.peerId;
          if (peerId && r.peers.has(peerId)){
            const rect = nameEl.getBoundingClientRect();
            UI.showPeerMenu({ clientX: rect.left, clientY: rect.bottom + 4 }, peerId);
          } else {
            const nick = m.nickname || (peerId||'').slice(0,6);
            await saveContact({ id: r.id, nickname: nick, fp: null, verified: false, at: Date.now() });
            state.contacts = await db.all('contacts');
            Logger.ok('contacts', `Contacto guardado: ${r.name} (${nick})`);
            UI.renderContacts();
            const orig = nameEl.textContent;
            nameEl.textContent = '✓ ' + orig;
            setTimeout(() => { nameEl.textContent = orig; }, 1200);
          }
        };
      }
    }

    // Selección en dos pasos: primer click → selecciona, segundo click → deselecciona
    if (m.type !== 'system'){
      d.onclick = ev => {
        if (ev.target.closest('.msg-actions')) return;
        if (ev.target.closest('a') || ev.target.closest('button') || ev.target.closest('.peer-name')) return;
        const wasSelected = d.classList.contains('selected');
        document.querySelectorAll('.msg.selected').forEach(x => x.classList.remove('selected'));
        if (!wasSelected) d.classList.add('selected');
      };
    }

    return d;
  },




  updateRoomStatus(r){
    const el = document.getElementById('statusBar');
    if (!r){ el.innerHTML = ''; return; }
    const peers = [...r.peers.entries()];
    const pills = [];
    pills.push(`<span class="pill static ${r.status==='connected'?'ok':'warn'}">${r.strategy || '—'} · ${t(r.status) || r.status}</span>`);
    pills.push(`<span class="pill static">${PRESETS[r.level].name}</span>`);
    pills.push(`<span class="pill" data-members role="button" tabindex="0">${peers.length} ${peers.length===1?t('peer'):t('peers')}</span>`);
    for (const [id, p] of peers){
      const ip = p.remoteIp ? ` · ${p.remoteIp}` : '';
      const relay = p.relay ? ' · relay' : '';
      const ver = ' ' + nameMark(p.nickname, p.signed) + (p.verified ? ' ✓' : '') + (p.signed
        ? ` <b title="${tr(trusted().includes(p.signed) ? 'Identity you trust' : 'Signed, not yet trusted by you')}">${trusted().includes(p.signed) ? '✅' : '🔑'} ${p.signed.slice(0,8)}</b>` : '');
      pills.push(`<span class="pill" data-peer="${id}">${escapeHtml(p.nickname || id.slice(0,6))}${ver}${ip}${relay}</span>`);
    }
    if (r.showNoPeerHint && peers.length === 0){
      pills.push(`<span class="pill warn static">${r.strategy === 'onion' ? tr('No one yet. In an onion room, the other person has to join with your invitation link.') : t('without_peers')}</span>`);
    }
    el.innerHTML = pills.join(' ');
    const count = el.querySelector('[data-members]');
    count.onclick = () => UI.showMembers();
    count.onkeydown = e => { if (e.key === 'Enter') UI.showMembers(); };
    el.querySelectorAll('[data-peer]').forEach(pill => {
      pill.onclick = e => UI.showPeerMenu(e, pill.dataset.peer);
    });
  },

  renderStats(){
    const el = document.getElementById('netStats');
    if (!el) return;
    const r = this.activeRoom();
    if (!r){ el.innerHTML = ''; return; }
    if (!r.peers.size){ el.innerHTML = `<p class="hint">${t('without_peers')}</p>`; return; }
    const rows = [];
    for (const [peerId, p] of r.peers){
      const s = r.netStats.get(peerId) || {};
      rows.push(`<div class="stat-row">
        <span>${escapeHtml(p.nickname||peerId.slice(0,6))}</span>
        <span>↓ ${fmtBytes(s.recv||0)}</span>
        <span>↑ ${fmtBytes(s.sent||0)}</span>
        <span>${s.rtt != null ? s.rtt.toFixed(0)+' ms' : '—'}</span>
        <span>${p.connType||'?'}${p.relay?' · relay':''}</span>
      </div>`);
    }
    el.innerHTML = rows.join('');
  },

  showMembers(){
    const r = this.activeRoom(); if (!r) return;
    const d = Object.assign(document.createElement('dialog'), { className: 'kc-dlg' });
    const rows = [...r.peers].map(([id, p]) => `<button class="kc-card" data-member="${escapeHtml(id)}">
      <strong>${escapeHtml(p.nickname || id.slice(0,6))} ${nameMark(p.nickname, p.signed)}${p.verified ? ' ✓' : ''}</strong>
      ${p.signed ? `<small>${trusted().includes(p.signed) ? '✅' : '🔑'} ${escapeHtml(p.signed.slice(0,8))}</small>` : ''}</button>`);
    d.innerHTML = `<h3>${t('members')} (${rows.length})</h3>${rows.join('') || `<p class="hint">${t('without_peers')}</p>`}<button class="kc-btn" data-x>✕</button>`;
    d.onclose = () => d.remove();
    d.onclick = e => {
      const row = e.target.closest('[data-member]');
      if (row){ e.stopPropagation(); d.close(); UI.showPeerMenu(e, row.dataset.member); }
      else if (e.target.closest('[data-x]')) d.close();
    };
    document.body.append(d); d.showModal();
  },

  showPeerMenu(evt, peerId){
    document.getElementById('peerMenu')?.remove();
    const r = this.activeRoom(); if (!r) return;
    const p = r.peers.get(peerId); if (!p) return;
    const menu = document.createElement('div');
    menu.id = 'peerMenu';
    menu.style.left = Math.min(evt.clientX, window.innerWidth-200) + 'px';
    menu.style.top = Math.min(evt.clientY, window.innerHeight-180) + 'px';
    menu.innerHTML = `
      <button id="pmSas">${t('view_sas')}</button>
      <button id="pmSave">${t('save_contact')}</button>
      <button id="pmCopyId">${t('copy_peer_id')}</button>`;
    document.body.appendChild(menu);
    // Buttons are added after this, some of them later, so place it again whenever it grows.
    new ResizeObserver(() => { menu.style.top = Math.max(8, Math.min(evt.clientY, window.innerHeight - menu.offsetHeight - 8)) + 'px'; }).observe(menu);
    const close = () => menu.remove();
    document.getElementById('pmSas').onclick = () => { close(); UI.renderSAS(peerId); document.getElementById('sasDialog').showModal(); };
    document.getElementById('pmSave').onclick = async () => {
      close();
      await saveContact({ id: r.id, nickname: p.nickname||peerId.slice(0,6),
        fp: p.pubRaw?.slice(0,16), verified: !!p.verified, at: Date.now() });
      state.contacts = await db.all('contacts');
      Logger.ok('contacts', `Contacto guardado: ${r.name}`);
      UI.renderContacts();
    };
    const dm = Object.assign(document.createElement('button'), { id: 'pmDm', textContent: t('private_chat') });
    menu.appendChild(dm);
    dm.onclick = async () => {
      close();
      const rand = n => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[^a-z0-9]/gi,'');
      const invite = { t:'dm', room: 'dm-' + rand(12).toLowerCase(), secret: rand(32), level: r.level };
      await r.sendCtrl(invite, peerId);
      await openPrivate(invite, p.nickname, r.nickname);
    };
    if (p.signed && !trusted().includes(p.signed)){
      const b = Object.assign(document.createElement('button'), { textContent: t('trust_id') });
      menu.appendChild(b);
      b.onclick = () => { close(); if (confirm(tr('Only continue if {fp} matches what they told you over another channel.', { fp: p.signed }))){
        localStorage.setItem('kc-trusted', JSON.stringify([...trusted(), p.signed]));
        const all = pins(), n = norm(p.nickname);
        if (n) localStorage.setItem('kc-pins', JSON.stringify({ ...all, [n]: [...(Object.hasOwn(all, n) ? all[n] : []), p.signed] }));
        UI.updateRoomStatus(r); UI.renderMessages(); r.flushPending(); } };
    }
    const only = Object.assign(document.createElement('button'), { textContent: t(r.only ? 'allow_all' : 'only_trusted') });
    menu.appendChild(only);
    only.onclick = async () => { close(); r.only = !r.only; await r.persistRoom(); r.flushPending(); };
    if (p.signed && trusted().includes(p.signed)){
      const b = Object.assign(document.createElement('button'), { textContent: t('untrust') });
      menu.appendChild(b);
      b.onclick = () => { close(); untrust(p.signed); UI.updateRoomStatus(r); UI.renderMessages(); UI.renderContacts(); };
    }
    adminMenu(r, peerId, menu, close);
    document.getElementById('pmCopyId').onclick = () => { navigator.clipboard.writeText(peerId); close(); };
    setTimeout(() => document.addEventListener('click', close, { once:true }), 50);
  },

  renderTrusted(){
    const el = document.getElementById('trustedList');
    const names = fp => Object.entries(pins()).filter(([, fps]) => fps.includes(fp)).map(([n]) => n).join(', ');
    el.innerHTML = trusted().map(fp => `<div class="list-item"><div class="info"><div class="name">${escapeHtml(names(fp) || fp.slice(0,8))}</div>
      <div class="sub">${escapeHtml(fp)}</div></div><button class="btn sec sm" data-untrust="${escapeHtml(fp)}">${t('untrust')}</button></div>`).join('')
      || `<p class="hint">${t('no_trusted')}</p>`;
    el.querySelectorAll('[data-untrust]').forEach(b => b.onclick = () => {
      if (!confirm(t('untrust') + ': ' + b.dataset.untrust + '?')) return;
      untrust(b.dataset.untrust);
      UI.renderTrusted(); UI.updateRoomStatus(UI.activeRoom()); UI.renderMessages();
    });
  },

  renderContacts(){
    this.renderTrusted();
    const el = document.getElementById('contactsList');
    if (!state.contacts.length){ el.innerHTML = ''; return; }
    el.innerHTML = state.contacts.map(c => `
      <div class="list-item">
        <div class="info">
          <div class="name">${escapeHtml(c.nickname || c.id)} ${c.verified?'✅':''}</div>
          <div class="sub">${escapeHtml(c.id)}${c.fp?' · '+escapeHtml(c.fp):''}</div>
        </div>
        <div class="actions">
          <button class="btn sec sm" data-open="${escapeHtml(c.id)}">${t('open')}</button>
          <button class="btn sec sm" data-del="${escapeHtml(c.id)}">✕</button>
        </div>
      </div>`).join('');
    el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
      const c = state.contacts.find(x => x.id === b.dataset.open);
      if (c.secret) return createChat({ name: c.id, password: c.secret, nickname: state.settings.nickname, level: c.level });
      const f = document.getElementById('newChatForm');
      f.room.value = c.id;
      f.nickname.value = c.nickname || '';
      document.getElementById('newChatDialog').showModal();
    });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      await db.del('contacts', b.dataset.del);
      state.contacts = state.contacts.filter(c => c.id !== b.dataset.del);
      UI.renderContacts();
    });
  },

  renderSAS(peerId){
    const r = this.activeRoom(); if (!r) return;
    const p = r.peers.get(peerId); if (!p) return;
    document.getElementById('sasCode').textContent = p.sas || t('sas_waiting');
    document.getElementById('sasPeer').textContent = `${p.nickname||peerId.slice(0,8)} — fp: ${p.pubRaw ? p.pubRaw.slice(0,16) : '—'}`;
    document.getElementById('sasVerify').onclick = async () => {
      p.verified = true;
      r.peers.set(peerId, p);
      await saveContact({ id: r.id, nickname: p.nickname||peerId.slice(0,6),
        fp: p.pubRaw?.slice(0,16), verified: true, at: Date.now() });
      state.contacts = await db.all('contacts');
      Logger.ok('sas', `Verificado: ${peerId.slice(0,6)}`);
      document.getElementById('sasDialog').close();
      UI.renderContacts();
      UI.updateRoomStatus(r);
      UI.renderMessages();
    };
  },

  renderDiag(){
    const el = document.getElementById('diag');
    const info = {
      selfId,
      fingerprint: state.ecdh?.pub?.fp || '—',
      strategy: state.settings.strategy,
      online: navigator.onLine,
      hidden: document.hidden,
      locked: state.locked,
      lang: getLang(),
      theme: state.settings.theme,
      fontSize: state.settings.fontSize,
      rooms: [...state.rooms.values()].map(r => ({
        id: r.id, name: r.name, status: r.status, strategy: r.strategy,
        messages: r.messages.length,
        peers: [...r.peers.entries()].map(([pid, p]) => ({
          id: pid.slice(0,8), nickname: p.nickname, sas: p.sas, verified: !!p.verified,
          connState: p.connState, connType: p.connType, relay: !!p.relay,
          local: p.localIp, remote: p.remoteIp, proto: p.proto
        }))
      }))
    };
    el.textContent = JSON.stringify(info, null, 2);
  },

  async renderStorage(){
    const el = document.getElementById('storageInfo');
    if (!el) return;
    try {
      const est = await navigator.storage.estimate();
      const pct = est.quota ? (est.usage / est.quota * 100).toFixed(1) : '?';
      el.textContent = `${t('storage_usage')}: ${fmtBytes(est.usage||0)} / ${fmtBytes(est.quota||0)} (${pct}%)`;
    } catch {
      el.textContent = `${t('storage_usage')}: —`;
    }
  }
};

/* ============ CONFIRM ============ */
function confirmDialog(title, msg){
  return new Promise(resolve => {
    const dlg = document.getElementById('confirmDialog');
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMsg').textContent = msg;
    const yes = document.getElementById('confirmYes');
    const no = document.getElementById('confirmNo');
    const done = v => { yes.onclick=null; no.onclick=null; dlg.close(); resolve(v); };
    yes.onclick = () => done(true);
    no.onclick = () => done(false);
    dlg.addEventListener('cancel', e => { e.preventDefault(); done(false); }, { once:true });
    dlg.showModal();
  });
}

/* ============ THEME / FONT / LANG ============ */
const THEMES = ['dark','light','classic','mist','ink'];
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){
  let theme = state.settings.theme;
  if (!THEMES.includes(theme)) theme = systemDark.matches ? 'dark' : 'light';
  const dark = theme === 'dark' || theme === 'ink';
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('theme-dark', dark);
  root.classList.toggle('theme-light', !dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--panel').trim();
}
systemDark.addEventListener('change', applyTheme);
function applyFontSize(){
  const s = state.settings.fontSize;
  document.documentElement.classList.remove('font-small','font-normal','font-large');
  document.documentElement.classList.add('font-' + s);
}
function applyLang(){
  setLang(state.settings.lang);
  applyTranslations();
}
/*function applyTranslations(){
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    el.textContent = t(k);
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPh);
  });
  document.title = t('app_name');
}*/

function applyTranslations(){
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    el.textContent = t(k);
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPh);
  });
  document.title = t('app_name');
  // Sidebar labels are drawn by CSS, which reads this attribute.
  for (const [id, k] of [['newChatBtn','new_room'],['securityBtn','security'],['menuBtn','settings_contacts']])
    document.getElementById(id)?.setAttribute('data-label', t(k));
  localizePresets();
  const noticeText = document.querySelector('[data-level-notice]');
  if (noticeText) noticeText.textContent = tr('Warn me when a room has a lower security level than mine');
  for (const [sel, k] of [['#menuBtn','settings_contacts'],['#newChatBtn','new_room'],['#send','send'],['#attach','attach']]){
    const el = document.querySelector(sel); if (el && t(k) !== k){ el.title = t(k); el.ariaLabel = t(k); }
  }
  // Re-renderizar componentes dinámicos para reflejar el nuevo idioma
  if (typeof UI !== 'undefined' && UI.renderTabs){
    try {
      UI.renderTabs();
      UI.renderContacts();
      UI.updateRoomStatus(UI.activeRoom());
      UI.renderMessages();
      UI.renderStats();
      UI.renderStorage();
      UI.joinBar(UI.activeRoom());
      const pinStatus = document.getElementById('pinStatus');
      if (pinStatus) {
        pinStatus.textContent = state.settings.pinEnabled ? '✓ ' + t('pin_lock') : '—';
      }
    } catch(e){ /* UI aún no lista, se aplicará al inicializar */ }
  }
}

/* ============ PIN ============ */
async function checkPinExists(){
  const stored = await db.get('settings', PIN_HASH_KEY);
  return stored?.val || null;
}
async function pinHashOf(pin, salt){
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', hash:'SHA-256', salt: b64d(salt), iterations: 600000 }, key, 256);
  return salt + ':' + b64e(bits);
}
async function setPin(pin){
  const hash = await pinHashOf(pin, b64e(crypto.getRandomValues(new Uint8Array(16))));
  await db.put('settings', { key: PIN_HASH_KEY, val: hash });
  state.settings.pinEnabled = true;
  state.settings.pinHash = hash;
  await db.put('settings', { key:'main', val: state.settings });
}
async function clearPin(){
  await db.del('settings', PIN_HASH_KEY);
  state.settings.pinEnabled = false;
  state.settings.pinHash = null;
  await db.put('settings', { key:'main', val: state.settings });
}
function showLock(){
  state.locked = true;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  for (const id of ['app','drawer','joinBar']){ const el = document.getElementById(id); if (el) el.inert = true; }
  document.getElementById('lockScreen').hidden = false;
  document.getElementById('lockInput').value = '';
  document.getElementById('lockInput').focus();
}
function hideLock(){
  state.locked = false;
  for (const id of ['app','drawer','joinBar']){ const el = document.getElementById(id); if (el) el.inert = false; }
  document.getElementById('lockScreen').hidden = true;
}
let unlocking = false;
async function tryUnlock(){
  if (unlocking || Date.now() < Number(localStorage.getItem('kc-pin-wait') || 0)) return;
  unlocking = true;
  try { await checkPin(); } finally { unlocking = false; }
}
async function checkPin(){
  const pin = document.getElementById('lockInput').value;
  const stored = state.settings.pinHash || '';
  const old = !stored.includes(':'); // unsalted SHA-256 from earlier versions
  const hash = old ? await sha256hex('pin-salt-v1:' + pin) : await pinHashOf(pin, stored.split(':')[0]);
  if (hash === stored){
    if (old) await setPin(pin);
    localStorage.removeItem('kc-pin-fails'); localStorage.removeItem('kc-pin-wait');
    hideLock();
    state.lastActivity = Date.now();
  } else {
    // After five failures the wait doubles each time, up to five minutes.
    const fails = Number(localStorage.getItem('kc-pin-fails') || 0) + 1;
    localStorage.setItem('kc-pin-fails', fails);
    if (fails >= 5) localStorage.setItem('kc-pin-wait', Date.now() + Math.min(300000, 1000 * 2 ** (fails - 5)));
    document.getElementById('lockError').hidden = false;
    setTimeout(() => { document.getElementById('lockError').hidden = true; }, 2000);
  }
}
function armInactivityWatch(){
  setInterval(() => {
    if (!state.settings.pinEnabled) return;
    if (state.locked) return;
    if (Date.now() - state.lastActivity > INACTIVITY_LOCK_MS){
      showLock();
    }
  }, 30000);
  const bump = () => { state.lastActivity = Date.now(); };
  ['click','keydown','touchstart','mousemove'].forEach(ev => document.addEventListener(ev, bump, { passive:true }));
}

/* ============ FILE WARNING ============ */
/*async function maybeShowFileWarning(){
  if (state.settings.fileWarnShown) return true;
  return new Promise(resolve => {
    const dlg = document.getElementById('fileWarnDialog');
    const dont = document.getElementById('fileWarnDont');
    document.getElementById('fileWarnOk').onclick = async () => {
      if (dont.checked){
        state.settings.fileWarnShown = true;
        await db.put('settings', { key:'main', val: state.settings });
      }
      dlg.close();
      resolve(true);
    };
    dlg.addEventListener('cancel', e => { e.preventDefault(); resolve(false); }, { once:true });
    dlg.showModal();
  });
}
*/

function showFileWarningDialog(fileName){
  const dlg = document.getElementById('fileWarnDialog');
  const body = document.getElementById('fileWarnBody');
  const key = state.settings.saveFiles ? 'file_warn_saved_body' : 'file_warn_omitted_body';
  body.textContent = t(key, { name: fileName });
  document.getElementById('fileWarnDont').checked = false;
  dlg.showModal();
}


/* ============ CREATE / RESTORE ROOMS ============ */
async function createChat({ name, password, nickname, level }, focus = true){
  const roomId = name.toLowerCase().trim();
  if (state.rooms.has(roomId)){
    await UI.setActive(roomId);
    const existing = state.rooms.get(roomId);
    const newPassword = !!password && password !== existing.password;
    const newLevel = Object.hasOwn(PRESETS, level) && level !== existing.level &&
      confirm(tr('The room “{name}” already exists with level {a}. Change it to {b}?', { name, a: PRESETS[existing.level].name, b: PRESETS[level].name }));
    if (newPassword || newLevel){
      if (newPassword) existing.password = password;
      if (newLevel) existing.level = level;
      existing.disconnect(); await existing.persistRoom();
      await new Promise(done => setTimeout(done, 800));
    }
    if (existing.status !== 'connected') await existing.connect();
    return existing;
  }
  // The name feeds the room keys, and phone keyboards capitalise it: one spelling for everyone.
  const known = DEFAULT_ROOMS.find(([n]) => n.toLowerCase() === roomId);
  const r = new Room(roomId, known ? known[0] : roomId, password||'', nickname, { level });
  await r.init();
  await r.persistRoom();
  state.rooms.set(roomId, r);
  UI.renderTabs();
  if (focus || !state.activeRoomId) await UI.setActive(roomId);
  await r.connect();
  Logger.info('app', `Chat "${name}" creado`);
  return r;
}

// A private chat is a room with a random 256-bit secret; the contact keeps it if the level allows saving.
async function openPrivate({ room, secret, level }, peerName, myName){
  if (!Object.hasOwn(PRESETS, level)) return;
  if (PRESETS[level].save){
    await db.put('contacts', { id: room, nickname: peerName || 'private', secret, level, verified: false, at: Date.now() });
    state.contacts = await db.all('contacts');
    UI.renderContacts();
  }
  await createChat({ name: room, password: secret, nickname: myName, level });
}

async function restoreSavedRooms(){
  const saved = await db.all('rooms').catch(()=>[]) || [];
  if (!saved.length) return;
  Logger.info('app', `Restaurando ${saved.length} sala(s)`);
  for (const s of saved){
    // Without its key this would silently join the public room of the same name.
    if (s.locked || (s.locked === undefined && !s.password && !PRESETS[s.level]?.save)) continue;
    try {
      const r = new Room(s.id, s.name, s.password || '', s.nickname, { strategy: s.strategy, createdAt: s.createdAt, level: onionMode && s.level === 'max' && !s.lv ? 'onion' : s.level, only: s.only });
      await r.init();
      state.rooms.set(s.id, r);
    } catch(e){ Logger.warn('app', `Fallo restaurando "${s.name}"`, e.message); }
  }
  UI.renderTabs();
  if (state.rooms.size && !state.activeRoomId) UI.setActive(state.rooms.keys().next().value);
  for (const r of state.rooms.values()){
    try { await r.connect(); } catch(e){ Logger.warn('app','Reconnect fallo', e.message); }
    await new Promise(res => setTimeout(res, 800));
  }
}

// Public by design: these passwords are in the source, so anyone can join.
const DEFAULT_ROOMS = [['Kyanite', 'KyaniteGeneral'], ['Support', 'KyaniteSupport']];
async function restoreRooms(){
  await restoreSavedRooms();
  const nick = 'user-' + selfId.slice(0, 4);
  for (const [name, password] of DEFAULT_ROOMS){
    if (!state.rooms.has(name.toLowerCase())) await createChat({ name, password, nickname: nick }, false);
  }
}

/* ============ ACTIONS ============ */
async function restartConnections(){
  Logger.info('app', t('restarting'));
  for (const r of state.rooms.values()) r.disconnect();
  await new Promise(res => setTimeout(res, 500));
  for (const r of state.rooms.values()){
    try { await r.connect(); } catch(e){ Logger.warn('app','Restart fallo', e.message); }
    await new Promise(res => setTimeout(res, 400));
  }
  Logger.ok('app', t('restored'));
}
async function clearSignalingCache(){
  Logger.info('app', t('clearing'));
  for (const r of state.rooms.values()) r.disconnect();
  try { sessionStorage.clear(); } catch{}
  try {
    const keys = await caches.keys();
    for (const k of keys) if (k.includes('trystero')) await caches.delete(k);
  } catch{}
  await new Promise(res => setTimeout(res, 500));
  await restartConnections();
}
async function hardReset(){
  const ok = await confirmDialog(t('hard_reset'), t('confirm_hard_reset'));
  if (!ok) return;
  Logger.warn('app', t('resetting'));
  for (const r of state.rooms.values()) r.disconnect();
  for (const s of ['messages','contacts','logs','settings','rooms']) await db.clear(s).catch(()=>{});
  try { localStorage.clear(); sessionStorage.clear(); } catch{}
  try {
    if ('serviceWorker' in navigator){
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) await reg.unregister();
    }
  } catch{}
  location.reload();
}

/* ============ INIT ============ */
async function init(){
  try {
    const s = await db.get('settings', 'main');
    if (s?.val) Object.assign(state.settings, s.val);
  } catch{}
  state.contacts = await db.all('contacts').catch(()=>[]) || [];

  const existingPin = await checkPinExists();
  if (existingPin){
    state.settings.pinEnabled = true;
    state.settings.pinHash = existingPin;
  }

  applyTheme();
  applyFontSize();
  applyLang();

  const ecdh = await genECDH();
  const pub = await exportPub(ecdh.publicKey);
  state.ecdh = { priv: ecdh.privateKey, pub };

  document.getElementById('setNickname').value = state.settings.nickname || '';
  document.getElementById('setSelfId').value = selfId;
  document.getElementById('setFingerprint').value = pub.fp;
  document.getElementById('optNotif').checked = state.settings.notifications;
  document.getElementById('optSound').checked = state.settings.sound;
  document.getElementById('optLogs').checked = state.settings.persistLogs;
  document.getElementById('optStrategy').value = state.settings.strategy;
  document.getElementById('optSavePw').checked = state.settings.savePasswords;
  document.getElementById('optSaveFiles').checked = state.settings.saveFiles;
  const notice = document.getElementById('optLevelNotice');
  notice.checked = localStorage.getItem('kc-level-notice') !== '0';
  notice.onchange = () => localStorage.setItem('kc-level-notice', notice.checked ? '1' : '0');
  document.getElementById('optTheme').value = state.settings.theme;
  document.getElementById('optFont').value = state.settings.fontSize;
  document.getElementById('optLang').value = state.settings.lang;

  await UI.renderStorage();

  document.getElementById('menuBtn').onclick = async () => {
    document.getElementById('drawer').classList.add('on');
    document.getElementById('backdrop').classList.add('on');
    Logger.render();
    UI.renderContacts();
    UI.renderDiag();
    UI.renderStats();
    await UI.renderStorage();
  };
  const closeDrawer = () => {
    document.getElementById('drawer').classList.remove('on');
    document.getElementById('backdrop').classList.remove('on');
  };
  document.getElementById('closeDrawer').onclick = closeDrawer;
  document.getElementById('backdrop').onclick = closeDrawer;

  document.querySelectorAll('.drawer-tabs button').forEach(b => {
    b.onclick = async () => {
      document.querySelectorAll('.drawer-tabs button').forEach(x => x.classList.remove('on'));
      document.querySelectorAll('.panel').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      document.querySelector(`.panel[data-panel="${b.dataset.tab}"]`).classList.add('on');
      if (b.dataset.tab === 'logs') Logger.render();
      if (b.dataset.tab === 'diag') UI.renderDiag();
      if (b.dataset.tab === 'contacts') UI.renderContacts();
      if (b.dataset.tab === 'stats') UI.renderStats();
      if (b.dataset.tab === 'settings') await UI.renderStorage();
    };
  });

  document.getElementById('setNickname').onchange = async e => {
    state.settings.nickname = e.target.value.slice(0,32);
    await db.put('settings', { key:'main', val: state.settings });
  };
  document.getElementById('optNotif').onchange = async e => {
    if (e.target.checked){
      const p = await Notification.requestPermission();
      if (p !== 'granted'){ e.target.checked = false; return; }
    }
    state.settings.notifications = e.target.checked;
    await db.put('settings', { key:'main', val: state.settings });
  };
  document.getElementById('optSound').onchange = async e => {
    state.settings.sound = e.target.checked;
    await db.put('settings', { key:'main', val: state.settings });
  };
  document.getElementById('optLogs').onchange = async e => {
    state.settings.persistLogs = e.target.checked;
    await db.put('settings', { key:'main', val: state.settings });
  };
  document.getElementById('optSavePw').onchange = async e => {
    state.settings.savePasswords = e.target.checked;
    await db.put('settings', { key:'main', val: state.settings });
    for (const r of state.rooms.values()) await r.persistRoom();
  };
  document.getElementById('optSaveFiles').onchange = async e => {
    state.settings.saveFiles = e.target.checked;
    await db.put('settings', { key:'main', val: state.settings });
  };
  document.getElementById('optStrategy').onchange = async e => {
    state.settings.strategy = e.target.value;
    await db.put('settings', { key:'main', val: state.settings });
  };
  document.getElementById('optTheme').onchange = async e => {
    state.settings.theme = e.target.value;
    await db.put('settings', { key:'main', val: state.settings });
    applyTheme();
  };
  document.getElementById('optFont').onchange = async e => {
    state.settings.fontSize = e.target.value;
    await db.put('settings', { key:'main', val: state.settings });
    applyFontSize();
  };
  document.getElementById('optLang').onchange = async e => {
    state.settings.lang = e.target.value;
    await db.put('settings', { key:'main', val: state.settings });
    applyLang();
  };

  const refreshPinUI = () => {
    const el = document.getElementById('pinStatus');
    el.textContent = state.settings.pinEnabled ? '✓ ' + t('pin_lock') : '—';
    document.getElementById('btnPinSet').hidden = state.settings.pinEnabled;
    document.getElementById('btnPinChange').hidden = !state.settings.pinEnabled;
    document.getElementById('btnPinDisable').hidden = !state.settings.pinEnabled;
  };
  document.getElementById('btnPinSet').onclick = async () => {
    const pin = prompt(t('set_pin') + ':');
    if (!pin || pin.length < 4) return;
    await setPin(pin);
    refreshPinUI();
    Logger.ok('pin','PIN activado');
  };
  document.getElementById('btnPinChange').onclick = async () => {
    const pin = prompt(t('change_pin') + ':');
    if (!pin || pin.length < 4) return;
    await setPin(pin);
    Logger.ok('pin','PIN cambiado');
  };
  document.getElementById('btnPinDisable').onclick = async () => {
    if (!confirm(t('disable_pin') + '?')) return;
    await clearPin();
    refreshPinUI();
    Logger.ok('pin','PIN desactivado');
  };
  refreshPinUI();

  document.getElementById('logFilterAll').onclick = () => { Logger.filter='all'; Logger.render(); };
  document.getElementById('logFilterConn').onclick = () => { Logger.filter='conn'; Logger.render(); };
  document.getElementById('logFilterIce').onclick = () => { Logger.filter='ice'; Logger.render(); };
  document.getElementById('logFilterMsg').onclick = () => { Logger.filter='msg'; Logger.render(); };
  document.getElementById('logClear').onclick = async () => { Logger.entries=[]; await db.clear('logs').catch(()=>{}); Logger.render(); };

  document.getElementById('diagRefresh').onclick = () => UI.renderDiag();
  document.getElementById('diagCopy').onclick = () => navigator.clipboard.writeText(document.getElementById('diag').textContent);

  document.getElementById('diagRelays').onclick = async e => {
    if (!confirm(t('test_relays') + '? IP → TURN')) return;
    const el = document.getElementById('diag'); e.target.disabled = true; el.textContent = '…\n';
    const jobs = TURN_SERVERS.filter(s => s.username).flatMap(s => s.urls.map(async url => {
      const ok = await testRelay(url, s); el.textContent += `${ok ? 'OK  ' : 'FAIL'} ${url}\n`;
    }));
    await Promise.all(jobs); e.target.disabled = false;
  };
  document.getElementById('btnRestart').onclick = restartConnections;
  document.getElementById('btnClearSig').onclick = clearSignalingCache;
  document.getElementById('btnHardReset').onclick = hardReset;
  document.getElementById('btnClearHistory').onclick = async () => {
    const r = UI.activeRoom(); if (!r) return;
    const ok = await confirmDialog(t('clear_history'), t('confirm_clear_history'));
    if (!ok) return;
    await r.clearMessages();
    Logger.warn('app', `Historial borrado de "${r.name}"`);
  };

  document.getElementById('contactAdd').onclick = async () => {
    const room = document.getElementById('contactRoom').value.trim().toLowerCase();
    const nick = document.getElementById('contactNick').value.trim();
    if (!room) return;
    await saveContact({ id: room, nickname: nick || room, at: Date.now() });
    state.contacts = await db.all('contacts');
    document.getElementById('contactRoom').value = '';
    document.getElementById('contactNick').value = '';
    UI.renderContacts();
  };

  const dlg = document.getElementById('newChatDialog');
  const form = document.getElementById('newChatForm');
  const openNew = () => {
    if (state.locked) return;
    form.reset();
    form.nickname.value = state.settings.nickname || '';
    form.room.value = 'sala-' + Math.random().toString(36).slice(2,8);
    dlg.showModal();
  };
  document.getElementById('newChatBtn').onclick = openNew;
  document.getElementById('emptyNew').onclick = openNew;
  form.addEventListener('cancel', e => { e.preventDefault(); dlg.close(); });
  form.querySelector('button[value="cancel"]').onclick = () => dlg.close();
  form.onsubmit = async e => {
    e.preventDefault();
    const data = new FormData(form);
    const pw = data.get('password');
    if (pw && pw.length < 12 && !confirm(tr('This password is short, so someone could guess it by trying many. Use it anyway?'))) return;
    dlg.close();
    await createChat({ name: data.get('room'), password: data.get('password'), nickname: data.get('nickname'), level: data.get('level') });
  };

  const composer = document.getElementById('composer');
  const input = document.getElementById('input');
  composer.onsubmit = async e => {
    e.preventDefault();
    const r = UI.activeRoom(); if (!r) return;
    const text = input.value.trim(); if (!text) return;
    input.value = ''; input.style.height = 'auto';
    await r.sendMessage(text);
  };
  input.oninput = () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    const r = UI.activeRoom(); if (!r) return;
    // FIX: enviar nickname en el typing
    if (Date.now() - r.lastTyping < 2000) return;
    r.lastTyping = Date.now();
    r.sendCtrl({ t:'typing' });
  };
  input.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); composer.requestSubmit(); }
  };


  /*
  document.getElementById('attach').onclick = async () => {
    const ok = await maybeShowFileWarning();
    if (!ok) return;
    document.getElementById('filePicker').click();
  };
  document.getElementById('filePicker').onchange = async e => {
    const r = UI.activeRoom(); if (!r) return;
    for (const f of e.target.files) await r.sendFile(f);
    e.target.value = '';
  };
  */


    document.getElementById('attach').onclick = () => {
    document.getElementById('filePicker').click();
  };
  document.getElementById('fileWarnOk').onclick = async () => {
    if (document.getElementById('fileWarnDont').checked){
      state.settings.fileWarnShown = true;
      await db.put('settings', { key:'main', val: state.settings });
    }
    document.getElementById('fileWarnDialog').close();
  };

    document.getElementById('filePicker').onchange = async e => {
    const r = UI.activeRoom(); if (!r) return;
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    for (const f of files) await r.sendFile(f);
    if (!state.settings.fileWarnShown){
      showFileWarningDialog(files[0].name);
    }
  };


  const area = document.getElementById('chatArea');
  const overlay = document.getElementById('dropOverlay');
  area.addEventListener('dragover', e => { e.preventDefault(); overlay.classList.add('on'); });
  area.addEventListener('dragleave', e => { if (e.target === area) overlay.classList.remove('on'); });
  /*area.addEventListener('drop', async e => {
    e.preventDefault(); overlay.classList.remove('on');
    const r = UI.activeRoom(); if (!r) return;
    const ok = await maybeShowFileWarning();
    if (!ok) return;
    for (const f of e.dataTransfer.files) await r.sendFile(f);
  });

    area.addEventListener('drop', async e => {
    e.preventDefault(); overlay.classList.remove('on');
    const r = UI.activeRoom(); if (!r) return;
    if (!state.settings.fileWarnShown){
      document.getElementById('fileWarnDialog').showModal();
      return;
    }
    for (const f of e.dataTransfer.files) await r.sendFile(f);
  });

  */

    area.addEventListener('drop', async e => {
    e.preventDefault(); overlay.classList.remove('on');
    const r = UI.activeRoom(); if (!r) return;
    const files = [...e.dataTransfer.files];
    if (!files.length) return;
    for (const f of files) await r.sendFile(f);
    if (!state.settings.fileWarnShown){
      showFileWarningDialog(files[0].name);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape'){
      document.getElementById('drawer').classList.remove('on');
      document.getElementById('backdrop').classList.remove('on');
    }
    if ((e.ctrlKey||e.metaKey) && e.key === 'k'){ e.preventDefault(); openNew(); }
  });

  window.addEventListener('online', () => {
    Logger.info('net', 'Conexión de red restaurada');
    for (const r of state.rooms.values()) r.flushPending();
  });
  // Phones freeze hidden tabs and the connections die. Rejoin the rooms left without a live peer.
  let hiddenAt = 0;
  const revive = () => {
    for (const r of state.rooms.values()){
      const live = r.trysteroRoom?.getPeers?.();
      if (!live || r.strategy === 'onion' || Object.values(live).some(pc => pc.connectionState === 'connected')) continue;
      r.disconnect();
      r.connect().catch(e => Logger.warn('conn', 'Reconnect failed', e.message));
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden){ hiddenAt = Date.now(); return; }
    if (!hiddenAt || Date.now() - hiddenAt < 10000) return;
    revive();
    setTimeout(revive, 35000); // a dead connection can still look alive right after waking
  });
  window.addEventListener('offline', () => Logger.warn('net', 'Sin conexión de red'));
  window.addEventListener('beforeunload', () => {
    for (const r of state.rooms.values()){ try { r.trysteroRoom?.leave?.(); } catch{} }
  });

    // Deseleccionar al tocar fuera de un mensaje
  document.addEventListener('click', e => {
    if (!e.target.closest('.msg')) {
      document.querySelectorAll('.msg.selected').forEach(x => x.classList.remove('selected'));
    }
  });

    document.getElementById('sasCancel').onclick = () => document.getElementById('sasDialog').close();
  document.getElementById('lockUnlock').onclick = tryUnlock;
  document.getElementById('lockInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') tryUnlock();
  });

  if ('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').then(
      () => Logger.info('pwa', 'Service worker registrado'),
      e => Logger.warn('pwa', 'Fallo SW', e.message)
    );
  }

  Logger.info('app', 'App iniciada', { selfId });

  if (state.settings.pinEnabled) showLock();

  armInactivityWatch();

  if (sessionStorage.getItem('kc-migrate')){
    for (const s of ['rooms','contacts','messages']) for (const v of await db.all(s)) await db.put(s, v);
    sessionStorage.removeItem('kc-migrate');
  }
  const seeds = JSON.parse(localStorage.getItem('kc-identity') || 'null');
  if (seeds && !seeds.box) localStorage.setItem('kc-identity', JSON.stringify(await protect(seeds)));
  for (const k of Object.keys(localStorage).filter(k => k.startsWith('kc-adm:'))){
    const v = JSON.parse(localStorage.getItem(k));
    if (v?.seeds && !v.seeds.box) localStorage.setItem(k, JSON.stringify({ ...v, seeds: await protect(v.seeds) }));
  }
  await restoreRooms();
}

init();
