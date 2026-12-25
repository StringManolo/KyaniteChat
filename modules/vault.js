import { tr } from '../strings.js';
// Optional master password: saved rooms, contacts and messages are sealed with Argon2id and the cipher cascade.
const w = new Worker('./modules/crypto.worker.js'), jobs = new Map(); let n = 0, pass = null;
w.onmessage = ({ data: d }) => { const [ok, no] = jobs.get(d.id); jobs.delete(d.id); d.error ? no(new Error(d.error)) : ok(d.result); };
const call = (op, payload) => new Promise((ok, no) => { jobs.set(++n, [ok, no]); w.postMessage({ id: n, op, roomId: 'vault', payload }); });
const cfg = JSON.parse(localStorage.getItem('kc-vault') || 'null');
const enc = (data, salt = cfg.salt) => call('encrypt', { password: pass, salt, data });
const dec = box => call('decrypt', { password: pass, salt: cfg.salt, iv: box.iv, data: box.data });
function ask(title){
  return new Promise(ok => {
    const d = Object.assign(document.createElement('dialog'), { className: 'kc-dlg kc-ask' }), f = document.createElement('form'), i = document.createElement('input');
    i.type = 'password'; i.required = true; f.method = 'dialog'; f.append(tr(title), i, Object.assign(document.createElement('button'), { textContent: 'OK', className: 'kc-btn' }));
    d.append(f); document.body.append(d); d.oncancel = e => e.preventDefault(); d.onclose = () => { ok(i.value); d.remove(); }; d.showModal();
  });
}
while (cfg && pass === null){
  pass = await ask('Master password ');
  try { await dec(cfg.check); } catch { pass = null; }
}
export const protect = async v => {
  if (!pass) return v;
  const { id, key, roomId } = v;
  return JSON.parse(JSON.stringify({ id, key, roomId, box: await enc(v) }));
};
export const reveal = async v => v?.box ? dec(v.box) : v;
export async function setMasterPassword(){
  const a = await ask('New master password (12+ characters) ');
  if (a.length < 12 || a !== await ask('Repeat it ')) return alert(tr('Not saved: too short or the two entries differ.'));
  pass = a; const salt = 'vault:' + crypto.randomUUID();
  localStorage.setItem('kc-vault', JSON.stringify({ salt, check: await enc('ok', salt) }));
  sessionStorage.setItem('kc-migrate', '1'); location.reload();
}
