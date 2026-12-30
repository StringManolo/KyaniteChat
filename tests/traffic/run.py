#!/usr/bin/env python3
"""Two real devices run Kyanite Chat while every packet is captured. Meant to run in a throwaway container."""
import hashlib, http.server, functools, json, os, pathlib, re, shlex, signal, socket, struct, subprocess, sys, threading, time, traceback
from playwright.sync_api import sync_playwright

SELFTEST = os.environ.get('SELFTEST') == '1'          # offline: fake Tor and tracker, to debug this script
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(os.environ.get('OUT', '/out')); OUT.mkdir(parents=True, exist_ok=True)
CHROMIUM = os.environ.get('CHROMIUM', '/usr/bin/chromium')
ONION_BIN = os.environ.get('ONION_BIN', '/tmp/kyanite-onion')
LAUNCHER = pathlib.Path(os.environ.get('LAUNCHER', str(ROOT / 'kd/assets/kyanite-home.sh')))
HOOKS = (pathlib.Path(__file__).parent / 'hooks.js').read_text()

# The very flags Kyanite Desktop uses, read from its launcher so the test cannot drift from it.
line = re.search(r'^run\(\)\{ chromium (.*?) "\$@"; \}', LAUNCHER.read_text(), re.M).group(1)
DESKTOP_FLAGS = [a for a in shlex.split(line) if not a.startswith('--user-data-dir')]

def wait(cond, seconds, every=2):
    end = time.time() + seconds
    while time.time() < end:
        try:
            v = cond()
            if v: return v
        except Exception:
            pass
        time.sleep(every)
    return None

class Devices:
    """One kyanite-onion (with its own Tor) per device, as Kyanite Desktop runs it."""
    def __init__(self):
        self.d = {}
        for n, (port, peer) in {'A': (8787, 8788), 'B': (8797, 8798)}.items():
            data = pathlib.Path(f'/tmp/dev{n}'); args = [ONION_BIN, '--app', str(ROOT), '--data', str(data), '--port', str(port), '--peer-port', str(peer)]
            if SELFTEST: args += ['--socks', '127.0.0.1:9055', '--onion', n.lower() * 56 + '.onion']
            p = subprocess.Popen(args, stdout=subprocess.PIPE, text=True)
            url = p.stdout.readline().strip()
            socks = '127.0.0.1:9055' if SELFTEST else re.search(r'SocksPort (\S+)', (data / 'torrc').read_text()).group(1)
            self.d[n] = dict(proc=p, url=url, socks=socks, data=data, peer=peer)
            # Start the next device only once this Tor owns its port: started together, both pick 9050.
            if not SELFTEST:
                host, sport = socks.rsplit(':', 1)
                if not wait(lambda: self.alive(n) and socket.create_connection((host, int(sport)), 2), 60, 1):
                    raise RuntimeError(f'Tor of device {n} did not open {socks}')
            print(f'device {n}: started, SOCKS {socks}', flush=True)
    def alive(self, n):
        """Stops the whole run as soon as a Tor dies, showing what it said."""
        d = self.d.get(n)
        if d and d['proc'].poll() is not None:
            try: why = subprocess.run(['tor', '-f', str(d['data'] / 'torrc')], capture_output=True, text=True, timeout=20).stdout
            except subprocess.TimeoutExpired as e: why = (e.stdout or b'').decode(errors='replace')
            print(why[-3000:], flush=True)
            sys.exit(f'Tor of device {n} stopped')
        return True
    def ready(self):
        if SELFTEST: return True
        for n, d in self.d.items():
            host = wait(lambda: (d['data'] / 'hs/hostname').read_text().strip(), 120)
            # Ready once the onion service answers through Tor (any HTTP status will do).
            print(f'device {n}: waiting for its onion service', flush=True)
            ok = wait(lambda: self.alive(n) and subprocess.run(['curl', '-s', '-o', '/dev/null', '--max-time', '40', '--socks5-hostname', d['socks'], f'http://{host}/']).returncode == 0, 600, 10)
            if not ok: raise RuntimeError(f'onion service of device {n} never became reachable')
            d['onion'] = host
            print(f'device {n}: onion service reachable', flush=True)
        return True
    def stop(self):
        for d in self.d.values(): d['proc'].terminate()

def capture(path):
    # 9222/9223 carry only the test driver's remote control, never the app.
    p = subprocess.Popen(['tcpdump', '-i', 'any', '-U', '-s', '0', '-Z', 'root', '-w', str(path), 'not port 9222 and not port 9223'], stderr=subprocess.DEVNULL)
    time.sleep(2); return p

class Browser:
    def __init__(self, pw, name, url, flags, keylog, cdp):
        self.name = name
        profile = f'/tmp/profile-{name}-{time.time_ns()}'
        extra = ['--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection'] if SELFTEST else []
        self.proc = subprocess.Popen([CHROMIUM, '--headless=new', '--no-sandbox', f'--remote-debugging-port={cdp}', f'--user-data-dir={profile}',
            f'--ssl-key-log-file={keylog}', *flags, *extra, 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.browser = wait(lambda: pw.chromium.connect_over_cdp(f'http://127.0.0.1:{cdp}'), 60, 1)
        if not self.browser: raise RuntimeError('Chromium did not start')
        ctx = self.browser.contexts[0]; ctx.add_init_script(HOOKS)
        if SELFTEST: ctx.route_web_socket(re.compile(r'wss://.*'), tracker)
        self.page = ctx.pages[0] if ctx.pages else ctx.new_page()
        self.console = []
        self.page.on('console', lambda m: self.console.append(f'{m.type}: {m.text}'))
        self.page.on('dialog', lambda d: (self.console.append(f'dialog: {d.message}'), d.accept()))
        self.page.goto(url); self.page.wait_for_timeout(4000)
    def shot(self, folder, label):
        self.page.screenshot(path=str(folder / f'{label}-{self.name}.png'))
    def status(self):
        return self.page.inner_text('#statusBar').replace('\n', ' | ')
    def close_dialogs(self):
        self.page.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
    def close(self):
        try: self.browser.close()
        except Exception: pass
        self.proc.terminate(); self.proc.wait(timeout=20)

rooms = {}
def tracker(ws):   # SELFTEST only
    def on(raw):
        m = json.loads(raw); peers = rooms.setdefault(m['info_hash'], {}); me = m['peer_id']; peers[me] = ws
        if 'answer' in m:
            to = peers.get(m['to_peer_id'])
            if to: to.send(json.dumps(dict(action='announce', info_hash=m['info_hash'], peer_id=me, offer_id=m['offer_id'], answer=m['answer'])))
            return
        for o, p in zip(m.get('offers', []), [p for p in peers if p != me]):
            peers[p].send(json.dumps(dict(action='announce', info_hash=m['info_hash'], peer_id=me, offer_id=o['offer_id'], offer=o['offer'])))
        ws.send(json.dumps(dict(action='announce', info_hash=m['info_hash'], interval=8)))
    ws.on_message(on)

def fake_tor():    # SELFTEST only: a SOCKS5 server that knows the two fake onion names
    def pipe(a, b):
        try:
            while (d := a.recv(4096)): b.sendall(d)
        except OSError: pass
    def client(c):
        c.recv(262); c.sendall(b'\x05\x00'); h = c.recv(4)
        host = c.recv(c.recv(1)[0]).decode() if h[3] == 3 else socket.inet_ntoa(c.recv(4))
        port = struct.unpack('>H', c.recv(2))[0]
        port = {'a': 8788, 'b': 8798}.get(host[0], port) if host.endswith('.onion') else port
        u = socket.create_connection(('127.0.0.1', port)); c.sendall(b'\x05\x00\x00\x01' + bytes(6))
        threading.Thread(target=pipe, args=(c, u), daemon=True).start(); pipe(u, c)
    s = socket.create_server(('127.0.0.1', 9055))
    threading.Thread(target=lambda: [threading.Thread(target=client, args=(s.accept()[0],), daemon=True).start() for _ in iter(int, 1)], daemon=True).start()

def explain(browsers):
    """Prints to the job log what the app itself said, so a failure can be read without the artifacts."""
    for x in browsers:
        print(f'--- {x.name}: {x.status()}', flush=True)
        for l in [l for l in x.console if re.search(r'\[(file|conn|ice|msg)\]|error|warn', l, re.I)][-25:]:
            print(f'    {x.name} {l[:220]}', flush=True)
        sizes = x.page.evaluate("""() => { const o = {}; for (const e of window.__log) if (e.layer.startsWith('webrtc')) {
            const k = e.direction; o[k] ??= { messages: 0, bytes: 0 }; o[k].messages++; o[k].bytes += e.length || 0; } return o; }""")
        print(f'    {x.name} data channel: {sizes}', flush=True)

def transfer(src, dst, digest, limit=900):
    """Waits for the file, printing how much has arrived: tells a slow transfer from a stuck one."""
    received = """() => window.__log.filter(e => e.layer.startsWith('webrtc') && e.direction === 'receive')
        .reduce((n, e) => n + (e.length || 0), 0)"""
    start, shown, before = time.time(), 0, dst.page.evaluate(received)
    while time.time() - start < limit:
        if digest in dst.page.evaluate('window.__blobs'):
            print(f'    {src.name} to {dst.name}: file complete after {time.time() - start:.0f} s', flush=True)
            return True
        if time.time() - start >= shown + 30:
            shown = time.time() - start
            print(f'    {src.name} to {dst.name}: {shown:.0f} s, {dst.page.evaluate(received) - before} bytes received', flush=True)
        time.sleep(2)
    return False

def scenario(pw, devices, name, level, desktop):
    folder = OUT / name; folder.mkdir(exist_ok=True)
    result = dict(name=name, level=level, desktop=desktop, steps={}, error=None)
    cap = capture(folder / 'traffic.pcap'); browsers = []
    step = result['steps']
    try:
        for n, cdp in (('A', 9222), ('B', 9223)):
            d = devices.d[n]
            flags = [f"--proxy-server=socks5://{d['socks']}" if f.startswith('--proxy-server') else f for f in DESKTOP_FLAGS] if desktop else []
            url = d['url'] if desktop else 'http://127.0.0.1:8000/'
            browsers.append(Browser(pw, n, url, flags, folder / 'tls-keys.log', cdp))
        A, B = browsers; f = '#newChatForm '
        A.page.click('#newChatBtn'); A.page.select_option(f + '[name=level]', level); A.page.click(f + '[data-genpw]')
        link = wait(lambda: A.page.input_value(f + '[data-invite]'), 90)
        step['invitation created'] = bool(link)
        A.shot(folder, '1-invitation'); A.page.click(f + 'button[type=submit]')
        if level == 'max' and not desktop:   # a plain browser without Tor must not connect at all
            step['refuses to connect without Tor'] = bool(wait(lambda: 'Tor is not available' in A.page.inner_text('body'), 60))
            A.shot(folder, '3-refused'); return result
        B.page.click('#newChatBtn'); B.page.fill(f + '[name=room]', link); B.shot(folder, '2-paste'); B.page.click(f + 'button[type=submit]')
        step['peers connected'] = bool(wait(lambda: all('1 peer' in x.status() for x in browsers), 420))
        for x in browsers: x.shot(folder, '3-connected')
        result['status'] = {x.name: x.status() for x in browsers}
        if not step['peers connected']: return result
        if level == 'balanced':
            step['both sides use a relay'] = bool(wait(lambda: all('relay' in x.status() for x in browsers), 60))
        time.sleep(10)
        marker = f'KYANITE-MARKER-{name}'; result['marker'] = marker
        A.page.fill('#input', marker); A.page.click('#send')
        step['message A to B'] = bool(wait(lambda: marker in B.page.inner_text('#chatArea'), 180))
        for src, dst in ((A, B), (B, A)):
            body = (f'{marker} file from {src.name}\n'.encode() * 4000)[:65536]
            digest = hashlib.sha256(body).hexdigest()
            src.page.set_input_files('#filePicker', {'name': f'{name}-from-{src.name}.txt', 'mimeType': 'text/plain', 'buffer': body})
            ok = step[f'file {src.name} to {dst.name} (same SHA-256)'] = transfer(src, dst, digest)
            if not ok: explain(browsers)
            src.close_dialogs()
        time.sleep(5)
        for x in browsers: x.close_dialogs(); x.shot(folder, '4-after')
    except Exception:
        result['error'] = traceback.format_exc()
    finally:
        for x in browsers:
            try:
                x.shot(folder, '9-end')
                with open(folder / f'layers-{x.name}.jsonl', 'w') as fh:
                    for e in x.page.evaluate('window.__log'): fh.write(json.dumps(e, ensure_ascii=False) + '\n')
                (folder / f'console-{x.name}.log').write_text('\n'.join(x.console))
            except Exception: pass
            x.close()
        time.sleep(2); cap.send_signal(signal.SIGINT); cap.wait()
        (folder / 'result.json').write_text(json.dumps(result, indent=1))
    return result

def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    web = http.server.ThreadingHTTPServer(('127.0.0.1', 8000), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=web.serve_forever, daemon=True).start()
    if SELFTEST: fake_tor()
    boot = OUT / '00-tor-bootstrap'; boot.mkdir(exist_ok=True)
    cap = capture(boot / 'traffic.pcap'); devices = Devices()
    try:
        devices.ready()
    finally:
        cap.send_signal(signal.SIGINT); cap.wait()
    plan = [('desktop-onion', 'onion', True), ('desktop-max', 'max', True), ('desktop-private', 'balanced', True),
            ('desktop-fast', 'fast', True), ('web-fast', 'fast', False),
            ('web-private', 'balanced', False), ('web-max', 'max', False)]
    if os.environ.get('ONLY'): plan = [p for p in plan if p[0] in os.environ['ONLY'].split(',')]
    results = []
    with sync_playwright() as pw:
        for p in plan:
            print('=== scenario', p[0], flush=True)
            r = scenario(pw, devices, *p); results.append(r)
            print(json.dumps(r['steps']), r['error'] or '', flush=True)
    # Relay addresses, to tell Tor traffic from anything else.
    relays = set()
    for d in devices.d.values():
        for c in d['data'].glob('tor/cached*consensus'):
            text = c.read_text(errors='ignore')
            relays.update(re.findall(r'^r \S+ \S+ (?:\S+ )?\d{4}-\d\d-\d\d \d\d:\d\d:\d\d (\d+\.\d+\.\d+\.\d+)', text, re.M))
            relays.update(re.findall(r'^a \[([0-9a-f:]+)\]', text, re.M))
    local = subprocess.run(['hostname', '-I'], capture_output=True, text=True).stdout.split()
    socks = sorted({int(d['socks'].split(':')[1]) for d in devices.d.values()})
    (OUT / 'meta.json').write_text(json.dumps(dict(relays=sorted(relays), local=local, socks=socks, flags=DESKTOP_FLAGS)))
    devices.stop()

if __name__ == '__main__':
    main()
