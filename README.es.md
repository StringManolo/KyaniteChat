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

## Comparativa de niveles de seguridad
![Comparativa de niveles de seguridad](docs/kyanite-levels.es.svg)

## Cifrado
- Todas las salas: AES-256-GCM, ML-KEM-1024 y X448, con la contraseña de sala a través de Argon2id.
- Las salas Max Security y onion añaden MYSX-256 (experimental), HQC-256 y P-521.
- El nivel lo fija la sala y todos los que entran usan el mismo.
- Identidad opcional: firmas Ed448 + ML-DSA-87.
- La contraseña maestra cifra salas, contactos y mensajes guardados, pero no las identidades de confianza, los ajustes ni los logs.

## Límites
El signaling (BitTorrent, Nostr, MQTT) y los relays TURN son servidores públicos de terceros: ven horarios y volumen de tráfico, y pueden desaparecer. **Diag → Probar relays** los comprueba. La app no protege un dispositivo comprometido ni impide que un miembro copie los mensajes. El código lo sirve GitHub Pages: quien controle esa cuenta puede cambiarlo. Los archivos tienen un límite de 50 MB, salvo en las salas onion.

## Ejecutar o modificar
Sirve la carpeta por HTTPS o localhost: `python3 -m http.server 8080`. Los módulos empaquetados se generan desde `src/` (ver `src/BUILD.md`). Lo pendiente: [PENDING.md](PENDING.md).

## Informe de tráfico
[Todos los paquetes de una prueba real, con capturas y pantallazos](https://github.com/stringmanolo/KyaniteChat/blob/traffic-report/README.md).

## Max Security en un navegador sin Kyanite Desktop

Max Security exige que todo el navegador vaya por Tor. Solo se prueba automáticamente Chromium en Debian con estas opciones; los demás casos están sin probar.

### Paso 1: arrancar Tor

Windows: abre Tor Browser y déjalo abierto. Ofrece Tor en 127.0.0.1:9150.

Linux: instala Tor (sudo apt install tor, o el paquete de tu distribución). Escucha en 127.0.0.1:9050.

### Paso 2: Chrome y Edge

Estos comandos abren un perfil aparte que solo usa Tor. En Linux:

```
google-chrome --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
microsoft-edge --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

En Windows, guarda la línea en un archivo .bat y ejecútalo:

```
"%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

### Paso 2: Firefox

Usa un perfil aparte. En Ajustes, en la configuración de red, elige proxy manual, SOCKS v5, 127.0.0.1, puerto 9050 (Linux) o 9150 (Windows), y marca «Proxy DNS cuando se usa SOCKS v5».

Después cambia estos valores en about:config:

```
network.dns.blockDotOnion = false
```

```
media.peerconnection.ice.proxy_only = true
```

```
media.peerconnection.ice.default_address_only = true
```

### Paso 2: Brave

Brave solo abre direcciones .onion en una ventana privada con Tor, así que usa esa ventana; no hay que instalar nada. No está probado que el relay funcione allí.

### Android

Chrome o Edge: instala Orbot, activa su modo VPN para el navegador y desactiva el DNS privado de Android y el DNS seguro del navegador.

Firefox: igual, con Orbot. blockDotOnion solo se cambia en about:config, que requiere Firefox Nightly o Beta.

Brave en Android no tiene ventanas con Tor y bloquea .onion, así que probablemente no se pueda usar.

### Paso 3: comprobar antes de fiarte

Abre check.torproject.org y después, en la app, ve a Diag y prueba los relays. La dirección udp debe fallar y la tcp funcionar. Si udp funciona, tu IP puede filtrarse: no uses ese navegador para Max Security.

Tor Browser no sirve: desactiva WebRTC.
