# Kyanite Chat

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [中文](README.zh.md) · [Русский](README.ru.md)

Peer-to-peer encrypted chat that runs in the browser. It is a static web app: no accounts and no backend of its own. Made for Kyanite Desktop; other browsers work in compatibility mode. It is beta software and has not been independently audited.

## Use it
1. Open <https://stringmanolo.github.io/KyaniteChat/>.
2. Create a room with **+**, then **Generate password and invitation**. Send the link over a private channel: anyone who has it can join.
3. Open a participant's menu and compare the verification code by voice or in person.

The public rooms (Kyanite, Support) connect only after you tap **Join**. Never post secrets there.

## Security levels
| Level | Your IP | Stores room passwords |
|---|---|---|
| Max Security (onion) | Hidden behind Tor onion services | No, unless you choose to |
| Max Security (with TURN) | Requires Tor, relay only | No, unless you choose to |
| Private | Hidden from members, visible to relay and signaling servers | Yes |
| Fast | Visible to members | Yes |

Max Security (onion) is the default in Kyanite Desktop: it uses no relay or signaling servers, and works between two people. Elsewhere the default is Max Security (with TURN).

## Security levels compared
![Security levels compared](docs/kyanite-levels.svg)

## Encryption
- All rooms: AES-256-GCM, ML-KEM-1024 and X448, with the room password through Argon2id.
- Max Security and onion rooms add MYSX-256 (experimental), HQC-256 and P-521.
- The room sets the level, and everyone in it must use it.
- Optional identity: Ed448 + ML-DSA-87 signatures.
- A master password encrypts saved rooms, contacts and messages, but not trusted identities, settings or logs.

## Limits
Signaling (BitTorrent, Nostr, MQTT) and TURN relays are public third-party servers that can see timing and traffic size, and can disappear. **Diag → Test relays** checks them. A compromised device or a member copying messages is outside what the app can protect. The code is served by GitHub Pages, so whoever controls that account can change it. Files are limited to 50 MB, except in onion rooms.

## Run or modify
Serve the folder over HTTPS or localhost: `python3 -m http.server 8080`. Bundled modules are built from `src/` (see `src/BUILD.md`). Pending work: [PENDING.md](PENDING.md).

## Traffic report
[Every packet of a real test run, with captures and screenshots](https://github.com/stringmanolo/KyaniteChat/blob/traffic-report/README.md).

## Max Security in a browser without Kyanite Desktop

Max Security needs the whole browser to go through Tor. Only Chromium on Debian with these options is tested automatically; the other cases are untested.

### Step 1: start Tor

Windows: open Tor Browser and leave it open. It offers Tor at 127.0.0.1:9150.

Linux: install Tor (sudo apt install tor, or your distribution’s package). It listens at 127.0.0.1:9050.

### Step 2: Chrome and Edge

These commands open a separate profile that only uses Tor. On Linux:

```
google-chrome --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
microsoft-edge --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

On Windows, save the line in a .bat file and run it:

```
"%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

### Step 2: Firefox

Use a separate profile. In Settings, under network settings, choose manual proxy, SOCKS v5, 127.0.0.1, port 9050 (Linux) or 9150 (Windows), and tick “Proxy DNS when using SOCKS v5”.

Then change these values in about:config:

```
network.dns.blockDotOnion = false
```

```
media.peerconnection.ice.proxy_only = true
```

```
media.peerconnection.ice.default_address_only = true
```

### Step 2: Brave

Brave only opens .onion addresses in a Private Window with Tor, so use that window; nothing to install. Whether the relay works there is untested.

### Android

Chrome or Edge: install Orbot, turn on its VPN mode for the browser, and turn off Private DNS in Android and secure DNS in the browser.

Firefox: the same with Orbot. blockDotOnion can only be changed in about:config, which needs Firefox Nightly or Beta.

Brave on Android has no Tor windows and blocks .onion, so it probably cannot be used.

### Step 3: check before trusting it

Open check.torproject.org, then in the app use Diag and test the relays. The udp address must fail and the tcp one must work. If udp works, your IP can leak: do not use that browser for Max Security.

Tor Browser itself does not work: it disables WebRTC.
