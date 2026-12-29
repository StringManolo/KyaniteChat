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

## Architecture
![Kyanite Chat architecture](docs/kyanite-architecture.svg)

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
