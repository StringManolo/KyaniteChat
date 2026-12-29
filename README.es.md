# Kyanite Chat

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [中文](README.zh.md) · [Русский](README.ru.md)

Chat cifrado entre pares que funciona en el navegador. Es una web estática: sin cuentas ni backend propio. Pensado para Kyanite Desktop; en otros navegadores funciona en modo compatibilidad. Es una beta y no tiene auditoría independiente.

## Uso
1. Abre <https://stringmanolo.github.io/KyaniteChat/>.
2. Crea una sala con **+** y pulsa **Generate password and invitation**. Envía el enlace por un canal privado: quien lo tenga puede entrar.
3. Abre el menú de un participante y comparad el código de verificación de viva voz o en persona.

Las salas públicas (Kyanite, Support) solo conectan al pulsar **Join**. No publiques secretos en ellas.

## Niveles de seguridad
| Nivel | Tu IP | Guarda contraseñas de sala |
|---|---|---|
| Max Security (onion) | Oculta tras servicios onion de Tor | No, salvo que lo elijas |
| Max Security (with TURN) | Exige Tor, solo relay | No, salvo que lo elijas |
| Private | Oculta a los miembros, visible para relays y signaling | Sí |
| Fast | Visible para los miembros | Sí |

Max Security (onion) es el nivel por defecto en Kyanite Desktop: no usa relays ni servidores de signaling y funciona entre dos personas. En otros navegadores, el nivel por defecto es Max Security (with TURN).

## Arquitectura
![Arquitectura de Kyanite Chat](docs/kyanite-architecture.es.svg)

## Cifrado
- Contraseña de sala: Argon2id y después AES-256-GCM + MYSX-256 (experimental).
- Cada par de participantes añade una capa de sesión: ML-KEM-1024 + HQC-256 + X448.
- Identidad opcional: firmas Ed448 + ML-DSA-87.
- La contraseña maestra cifra salas, contactos y mensajes guardados, pero no las identidades de confianza, los ajustes ni los logs.

## Límites
El signaling (BitTorrent, Nostr, MQTT) y los relays TURN son servidores públicos de terceros: ven horarios y volumen de tráfico, y pueden desaparecer. **Diag → Probar relays** los comprueba. La app no protege un dispositivo comprometido ni impide que un miembro copie los mensajes. El código lo sirve GitHub Pages: quien controle esa cuenta puede cambiarlo. Los archivos tienen un límite de 50 MB, salvo en las salas onion.

## Ejecutar o modificar
Sirve la carpeta por HTTPS o localhost: `python3 -m http.server 8080`. Los módulos empaquetados se generan desde `src/` (ver `src/BUILD.md`). Lo pendiente: [PENDING.md](PENDING.md).

## Informe de tráfico
[Todos los paquetes de una prueba real, con capturas y pantallazos](https://github.com/stringmanolo/KyaniteChat/blob/traffic-report/README.md).
