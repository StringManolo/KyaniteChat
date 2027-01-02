// Two onion transports over a fake network whose first deliveries fail, as a fresh onion service does.
// Nothing queued for a forgotten session may reach the other side.   node tests/onion/run.mjs
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const realTimeout = setTimeout, realInterval = setInterval;
globalThis.setTimeout = (f, ms) => realTimeout(f, ms / 100);
globalThis.setInterval = (f, ms) => realInterval(f, ms / 100);
const sleep = ms => new Promise(ok => realTimeout(ok, ms));

const onion = { A: 'a'.repeat(56) + '.onion', B: 'b'.repeat(56) + '.onion' };
const inbox = { A: [], B: [] };
let failures = 4, slowed = false;   // every retry of A's first answer
const fetchAs = me => async (url, opt = {}) => {
  const res = (status, body) => ({ status, ok: status < 300, text: async () => body, json: async () => JSON.parse(body) });
  if (url === '/api/self') return res(200, onion[me]);
  if (url === '/api/inbox'){
    if (!inbox[me].length) await sleep(5);
    return inbox[me].length ? res(200, inbox[me].shift()) : res(204);
  }
  await sleep(20);
  if (me === 'A' && failures > 0){ failures--; return res(502); }
  // The delivery after them is slow: it arrives once the two have found each other again.
  if (me === 'A' && !slowed){ slowed = true; await sleep(600); }
  inbox[me === 'A' ? 'B' : 'A'].push(opt.body);
  return res(204);
};

async function device(me){
  const dir = mkdtempSync(join(tmpdir(), 'onion-'));
  mkdirSync(join(dir, 'modules'));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  writeFileSync(join(dir, 'modules/trystero-torrent.js'), `export const selfId = 'peer-${me}';`);
  // Each copy keeps its own fetch and token.
  const src = join(dir, 'modules/onion-transport.js');
  copyFileSync(join(root, 'modules/onion-transport.js'), src);
  const code = (await import('node:fs')).readFileSync(src, 'utf8');
  writeFileSync(src, `const fetch = globalThis.__fetch_${me};\n` + code);
  globalThis['__fetch_' + me] = fetchAs(me);
  globalThis.location = { hash: '#onion=' + '0'.repeat(48), pathname: '/' };
  globalThis.history = { replaceState(){} };
  globalThis.sessionStorage = { setItem(){}, getItem: () => '0'.repeat(48) };
  return import(pathToFileURL(src));
}

const A = await device('A'), B = await device('B');
const got = { A: [], B: [] };
let session = 0;
// What app.js does: every join starts a new session and greets with it.
function use(me, room){
  const [send, receive] = room.makeAction('ctrl');
  const mine = {};
  room.onPeerJoin(id => { mine[id] = ++session; send({ hello: session }, id)?.catch(() => {}); });
  room.onPeerLeave(id => delete mine[id]);
  receive(d => got[me].push(d.hello));
  return mine;
}
const a = A.joinOnion({ password: 'p' }, 'room'), b = B.joinOnion({ password: 'p' }, 'room', onion.A);
const sa = use('A', a), sb = use('B', b);
await sleep(1500);
a.leave(); b.leave();

let bad = 0;
const check = (name, ok) => { console.log(ok ? 'ok  ' : 'FAIL', name); if (!ok) bad++; };
check('the first answer was lost', failures === 0);
check('both ended up connected', sa['peer-B'] && sb['peer-A']);
check(`B heard only A's current session (${got.B})`, got.B.length === 1 && got.B[0] === sa['peer-B']);
check(`A heard only B's current session (${got.A})`, got.A.length === 1 && got.A[0] === sb['peer-A']);
process.exit(bad ? 1 : 0);
