# Kyanite Chat

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [中文](README.zh.md) · [Русский](README.ru.md)

Verschlüsselter Peer-to-Peer-Chat im Browser. Eine statische Web-App ohne Konten und ohne eigenes Backend. Gemacht für Kyanite Desktop; andere Browser laufen im Kompatibilitätsmodus. Beta-Software ohne unabhängiges Audit.

## Benutzung
1. Öffne <https://stringmanolo.github.io/KyaniteChat/>.
2. Erstelle mit **+** einen Raum und drücke **Passwort und Einladung erzeugen**. Sende den Link über einen privaten Kanal: Wer ihn hat, kann beitreten.
3. Öffne das Menü eines Teilnehmers und vergleicht den Prüfcode mündlich oder persönlich.

Die öffentlichen Räume (Kyanite, Support) verbinden erst nach **Beitreten**. Poste dort keine Geheimnisse.

## Sicherheitsstufen
| Stufe | Deine IP | Speichert Raumpasswörter |
|---|---|---|
| Max Security (onion) | Durch Tor-Onion-Dienste verborgen | Nein, außer du willst es |
| Max Security (with TURN) | Tor erforderlich, nur Relay | Nein, außer du willst es |
| Private | Vor Mitgliedern verborgen, für Relay- und Signaling-Server sichtbar | Ja |
| Fast | Für Mitglieder sichtbar | Ja |

Max Security (onion) ist in Kyanite Desktop der Standard: ohne Relay- und Signaling-Server, für zwei Personen. Sonst ist Max Security (with TURN) der Standard.

## Sicherheitsstufen im Vergleich
![Sicherheitsstufen im Vergleich](docs/kyanite-levels.de.svg)

## Verschlüsselung
- Alle Räume: AES-256-GCM, ML-KEM-1024 und X448, das Raumpasswort über Argon2id.
- Max-Security- und Onion-Räume ergänzen MYSX-256 (experimentell), HQC-256 und P-521.
- Der Raum legt die Stufe fest, und alle darin verwenden sie.
- Optionale Identität: Signaturen mit Ed448 + ML-DSA-87.
- Ein Master-Passwort verschlüsselt gespeicherte Räume, Kontakte und Nachrichten, aber nicht vertraute Identitäten, Einstellungen oder Logs.

## Grenzen
Signaling (BitTorrent, Nostr, MQTT) und TURN-Relays sind öffentliche Server Dritter: Sie sehen Zeitpunkte und Datenmengen und können verschwinden. **Diag → Relays testen** prüft die Relays. Ein kompromittiertes Gerät oder ein Mitglied, das Nachrichten kopiert, kann die App nicht verhindern. Der Code kommt von GitHub Pages: Wer dieses Konto kontrolliert, kann ihn ändern. Dateien sind auf 50 MB begrenzt, außer in Onion-Räumen.

## Ausführen oder ändern
Den Ordner über HTTPS oder localhost ausliefern: `python3 -m http.server 8080`. Die gebündelten Module werden aus `src/` gebaut (siehe `src/BUILD.md`). Offene Aufgaben: [PENDING.md](PENDING.md).

## Traffic-Bericht
[Alle Pakete eines echten Testlaufs, mit Mitschnitten und Screenshots](https://github.com/stringmanolo/KyaniteChat/blob/traffic-report/README.md).

## Max Security im Browser ohne Kyanite Desktop

Max Security verlangt, dass der ganze Browser über Tor läuft. Automatisch getestet ist nur Chromium unter Debian mit diesen Optionen; alles andere ist ungetestet.

### Schritt 1: Tor starten

Windows: Tor Browser öffnen und offen lassen. Er stellt Tor unter 127.0.0.1:9150 bereit.

Linux: Tor installieren (sudo apt install tor oder das Paket deiner Distribution). Es lauscht auf 127.0.0.1:9050.

### Schritt 2: Chrome und Edge

Diese Befehle öffnen ein eigenes Profil, das nur Tor nutzt. Unter Linux:

```
google-chrome --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
microsoft-edge --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

Unter Windows die Zeile in einer .bat-Datei speichern und ausführen:

```
"%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

### Schritt 2: Firefox

Ein eigenes Profil verwenden. In den Netzwerk-Einstellungen manuellen Proxy, SOCKS v5, 127.0.0.1, Port 9050 (Linux) oder 9150 (Windows) wählen und „DNS über SOCKS v5 nutzen“ aktivieren.

Dann diese Werte in about:config ändern:

```
network.dns.blockDotOnion = false
```

```
media.peerconnection.ice.proxy_only = true
```

```
media.peerconnection.ice.default_address_only = true
```

### Schritt 2: Brave

Brave öffnet .onion-Adressen nur im privaten Fenster mit Tor, also dieses Fenster nutzen; nichts zu installieren. Ob das Relay dort funktioniert, ist ungetestet.

### Android

Chrome oder Edge: Orbot installieren, den VPN-Modus für den Browser einschalten und Privates DNS in Android sowie sicheres DNS im Browser ausschalten.

Firefox: ebenso mit Orbot. blockDotOnion lässt sich nur in about:config ändern, dafür braucht es Firefox Nightly oder Beta.

Brave unter Android hat keine Tor-Fenster und blockiert .onion, lässt sich also wahrscheinlich nicht nutzen.

### Schritt 3: vor dem Vertrauen prüfen

check.torproject.org öffnen, dann in der App unter Diag die Relays testen. Die udp-Adresse muss scheitern, die tcp-Adresse funktionieren. Funktioniert udp, kann deine IP durchsickern: diesen Browser nicht für Max Security nutzen.

Tor Browser selbst funktioniert nicht: er deaktiviert WebRTC.
