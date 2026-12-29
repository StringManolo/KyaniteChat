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

## Architektur
![Architektur von Kyanite Chat](docs/kyanite-architecture.de.svg)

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
