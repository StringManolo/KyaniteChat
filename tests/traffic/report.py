#!/usr/bin/env python3
"""Turns the captures into a readable report, plus decoded and hexadecimal dumps of every packet."""
import collections, ipaddress, json, os, pathlib, subprocess, time

OUT = pathlib.Path(os.environ.get('OUT', '/out'))
meta = json.loads((OUT / 'meta.json').read_text())
relays, local = set(meta['relays']), set(meta['local'])

def tshark(pcap, *args):
    keys = pcap.parent / 'tls-keys.log'
    cmd = ['tshark', '-r', str(pcap), *[a for p in meta['socks'] for a in ('-d', f'tcp.port=={p},socks')]]
    if keys.exists(): cmd += ['-o', f'tls.keylog_file:{keys}']
    return subprocess.run(cmd + list(args), capture_output=True, text=True, errors='replace').stdout

def fields(pcap, names, flt=None):
    args = (['-Y', flt] if flt else []) + ['-T', 'fields', '-E', 'separator=\t', *[a for n in names for a in ('-e', n)]]
    return [l.split('\t') for l in tshark(pcap, *args).splitlines()]

def dump(folder, pcap, name, args):
    """Compressed on the fly: a full decode is many times the size of the capture."""
    keys = folder / 'tls-keys.log'
    cmd = ['tshark', '-r', str(pcap), *[a for p in meta['socks'] for a in ('-d', f'tcp.port=={p},socks')],
           *(['-o', f'tls.keylog_file:{keys}'] if keys.exists() else []), *args]
    with open(folder / (name + '.gz'), 'wb') as fh:
        t = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        subprocess.run(['gzip', '-6'], stdin=t.stdout, stdout=fh); t.wait()

def bundle(folder):
    """The heavy files go to a release asset: the branch cannot take files over 100 MB."""
    names = [n for n in ('traffic.pcap', 'tls-keys.log', 'packets-decoded.txt.gz', 'packets-hex.txt.gz') if (folder / n).exists()]
    (OUT / '_release').mkdir(exist_ok=True)
    asset = OUT / '_release' / f'{folder.name}.tar.gz'
    subprocess.run(['tar', '-czf', str(asset), '-C', str(folder), *names], check=True)
    for n in names: (folder / n).unlink()
    return asset

def connections(pcap):
    """The biggest TCP conversations, loopback included: shows where the volume comes from."""
    lines = [l for l in tshark(pcap, '-q', '-z', 'conv,tcp').splitlines() if '<->' in l]
    return 'Largest TCP conversations (loopback included):\n\n```\n' + '\n'.join(lines[:15]) + '\n```\n'

def public(ip):
    # Multicast (IGMP and the like) never leaves the local network.
    try: a = ipaddress.ip_address(ip); return a.is_global and not a.is_multicast
    except ValueError: return False

def analyse(folder):
    pcap = folder / 'traffic.pcap'
    dest = collections.Counter(); size = collections.Counter(); dns = collections.Counter()
    for r in fields(pcap, ['ip.src', 'ip.dst', 'ipv6.src', 'ipv6.dst', 'tcp.dstport', 'udp.dstport', 'frame.len']):
        r += [''] * (7 - len(r))
        src, dst = r[0] or r[2], r[1] or r[3]
        if src not in local or not public(dst): continue
        proto, port = ('TCP', r[4]) if r[4] else ('UDP', r[5]) if r[5] else ('other', '')
        dest[(dst, proto, port)] += 1; size[(dst, proto, port)] += int(r[6] or 0)
    for r in fields(pcap, ['ip.dst', 'ipv6.dst', 'dns.qry.name'], 'dns.flags.response == 0'):
        if len(r) == 3 and r[2]: dns[(r[2], r[0] or r[1])] += 1
    socks = collections.Counter(tuple(r) for r in fields(pcap, ['socks.remote_name', 'socks.dst', 'socks.port'], 'socks') if any(r[:2]) and '0.0.0.0' not in r)
    return dest, size, dns, socks

def table(head, rows):
    if not rows: return '_None._\n'
    return '| ' + ' | '.join(head) + ' |\n|' + '---|' * len(head) + '\n' + ''.join('| ' + ' | '.join(str(c) for c in r) + ' |\n' for r in rows)

def layers(folder, marker):
    """Follows the test message of device A down through the layers."""
    f = folder / 'layers-A.jsonl'
    if not marker or not f.exists(): return ''
    log = [json.loads(l) for l in f.read_text().splitlines()]
    start = next((i for i, e in enumerate(log) if marker in json.dumps(e)), None)
    if start is None: return ''
    text = ''.join(f"\n**{e['layer']}**, {e['direction']}:\n\n```\n{(e.get('json') or e.get('text') or e.get('hex') or '')[:600]}\n```\n" for e in log[start:start + 5])
    return '\n<details><summary>The test message, layer by layer (device A)</summary>\n' + text + '\n</details>\n'

report = ['# Kyanite Chat traffic report\n',
    f"Generated {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())} from commit `{os.environ.get('GITHUB_SHA', 'local')}`. "
    'Two devices in one disposable Debian container, using the Chromium flags of the Kyanite Desktop launcher:\n',
    '```\n' + ' '.join(meta['flags']) + '\n```\n',
    '## Limits\n\n- **Not decrypted:** Tor (TLS and onion layers) and WebRTC DTLS. Their keys are not exported. What goes *into* DTLS is in `layers-*.jsonl`.\n'
    '- **Decrypted:** browser TLS (trackers, HTTPS), with `tls-keys.log`. Loopback traffic (SOCKS, TURN inside it, onion API) is visible as sent.\n'
    '- This is one run, on a data-centre network, with headless Chromium. It is evidence, not a security audit.\n'
    '- "Tor relay" means the address appears in the consensus this run downloaded.\n']
# Only Tor runs during the bootstrap capture, so what it contacts there is Tor's own, even if the address
# is not in the consensus (built-in fallback directories, for one). Its retries show up in later captures.
boot = OUT / '00-tor-bootstrap'
tor_own = {k[0] for k in analyse(boot)[0]} if (boot / 'traffic.pcap').exists() else set()

summary = []
body = []
for folder in sorted(p for p in OUT.iterdir() if (p / 'traffic.pcap').exists()):
    name = folder.name
    res = json.loads((folder / 'result.json').read_text()) if (folder / 'result.json').exists() else dict(steps={}, desktop=True, error=None)
    dest, size, dns, socks = analyse(folder)
    outside = [k for k in dest if k[0] not in relays | tor_own]
    marker = res.get('marker')
    checks = {}
    # Each level is held to what it promises: only Max and onion promise Tor.
    if res.get('desktop') and res.get('level') in ('onion', 'max'):
        checks['every public destination is a Tor relay'] = not outside
        checks['no UDP to the internet'] = not any(k[1] == 'UDP' for k in dest)
        checks['no DNS queries'] = not dns
    if res.get('level') == 'balanced':
        checks['no STUN server is looked up'] = not any('stun' in k[0] for k in dns)
    if marker:
        checks['test message never appears in clear on the network'] = marker.encode() not in (folder / 'traffic.pcap').read_bytes()
    all_checks = {**res['steps'], **checks}
    if outside and res.get('desktop') and name != '00-tor-bootstrap':
        print(f'--- {name}: public destinations that are not Tor relays', flush=True)
        for k in sorted(outside, key=lambda k: -dest[k])[:15]: print(f'    {k[0]} {k[1]}/{k[2]} packets={dest[k]} bytes={size[k]}', flush=True)
    failed = [k for k, v in all_checks.items() if not v] + (['script error'] if res.get('error') else [])
    summary.append((f'[{name}](#{name})', 'PASS' if not failed else 'FAIL: ' + ', '.join(failed)))
    body.append(f'\n## {name}\n')
    if all_checks: body.append(table(['Check', 'Result'], [(k, 'yes' if v else '**NO**') for k, v in all_checks.items()]))
    if res.get('error'): body.append('\n```\n' + res['error'] + '\n```\n')
    body.append('\n### Public destinations\n\n' + table(['Address', 'Protocol', 'Port', 'Packets sent', 'Bytes', 'Tor relay'],
        [(k[0], k[1], k[2], n, size[k], 'yes' if k[0] in relays else 'Tor, at startup' if k[0] in tor_own else 'no') for k, n in dest.most_common()]))
    body.append('\n### Asked through the SOCKS proxy\n\n' + table(['Name', 'Address', 'Port', 'Packets'], [(*(list(k) + ['', '', ''])[:3], n) for k, n in socks.most_common(60)]))
    body.append('\n### DNS queries\n\n' + table(['Name', 'Server', 'Count'], [(k[0], k[1], n) for k, n in dns.most_common()]))
    body.append(layers(folder, marker))
    pcap = folder / 'traffic.pcap'
    body.append('\n' + connections(pcap))
    dump(folder, pcap, 'packets-decoded.txt', ['-V'])
    dump(folder, pcap, 'packets-hex.txt', ['-x'])
    asset = bundle(folder)
    body.append(f'\n### Files\n\n[{asset.name}](https://github.com/{os.environ.get('GITHUB_REPOSITORY', 'StringManolo/KyaniteChat')}/releases/download/traffic-captures/{asset.name}) '
                f'({asset.stat().st_size / 1e6:.1f} MB: pcap, TLS keys, decoded and hex packets) · '
                + ' · '.join(f'[{p.name}]({name}/{p.name})' for p in sorted(folder.iterdir()) if p.suffix != '.png') + '\n\n')
    body.append(' '.join(f'<a href="{name}/{p.name}"><img src="{name}/{p.name}" width="240" alt="{p.stem}"></a>' for p in sorted(folder.glob('*.png'))) + '\n')
(OUT / 'README.md').write_text('\n'.join(report) + '\n## Summary\n\n' + table(['Scenario', 'Result'], summary) + ''.join(body))
print(table(['Scenario', 'Result'], summary))
