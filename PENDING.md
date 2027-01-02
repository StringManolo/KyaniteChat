# Pendiente de Kyanite Chat

**Regla:** todo cambio actualiza este archivo en el mismo commit (marcar lo hecho, añadir lo nuevo).

## Contexto para agentes
- Web estática (GitHub Pages), sin backend propio ni nada que administrar. Objetivo: máxima seguridad y privacidad, con niveles más compatibles a elección del usuario.
- Destino principal: KyaniteAndroid + KyaniteDesktop (repos aparte). En otros navegadores, modo compatibilidad.
- La identidad nunca es obligatoria. El mantenedor no quiere custodiar claves.
- `app.js` (salas y UI), `presets.js` (niveles y guía), `admin.js`, `invite.js`, `modules/vault.js`, `modules/sas.js` se editan a mano. Los demás `modules/` se generan desde `src/` (ver `src/BUILD.md`).
- Al cambiar archivos: subir la versión de caché en `sw.js` y añadir los nuevos a `ASSETS`. Los scripts inline de `index.html` van por hash en la CSP.
- Huella oficial de Kyanite-Dev: `OFFICIAL` en `app.js`.
- La guía de la app (`presets.js`) debe reflejar cada cambio de comportamiento.

## Imprescindible para la primera versión (beta)
- [ ] Probar en dispositivos reales: firmas, lista de permitidos, salas públicas, admins y expulsión (los admins se dan por buenos hasta que fallen). Probado en Chromium con signaling simulado: texto, archivo de 2 MB y escritura; sin probar en red real
- [x] TURN: `evan-brass.net` asigna relay pero no pasa datos (quitado). `free.expressturn.com` responde y pasa datos (cuenta gratuita, credenciales visibles en el código)
- [x] «Probar relays» comprueba que pasan datos, no solo que se asigna un relay
- [ ] Segundo proveedor TURN: hoy, si cae ExpressTURN, «Max Security» y «Private» no conectan
- [x] Borrar `old/`, `demo/` e `indexNoCache3.html` (mismo origen que el chat)
- [x] Retirar la confianza a una identidad (desde el menú del participante)
- [x] Retirar la confianza a alguien que no está conectado (pestaña Contactos)
- [x] Revisar el diseño de todo (seguridad) e identificar problemas. Corregido: límite de ritmo que rompía archivos (>~400 KB) y mensajes tras escribir; ids repetidos que sobrescribían historial; datos remotos sin validar; PIN saltable con teclado; estado expuesto en `window.__debug`
- [ ] Probar en móvil archivos grandes con contraseña maestra (puede ir lento)
- [x] Restaurar salas ya no cambia la sala que se está usando
- [x] Botón «Probar relays» (Diag) para comprobar cada TURN desde el dispositivo; falta ejecutarlo. En Kyanite Desktop solo sirven los TURN por TCP
- [x] Guardar de verdad los archivos en el historial (bytes en IndexedDB)
- [x] Documentar en la guía lo que la contraseña maestra no cubre (`kc-trusted`, `kc-pins`, ajustes, logs); los logs con IPs ya no se guardan
- [x] PIN con PBKDF2 y sal aleatoria; el hash antiguo se migra al desbloquear (sigue siendo solo un bloqueo de interfaz)
- [x] Corregir la interfaz nueva en cada tema (botón sin estilo, pestañas del panel, botón de seguridad sin nombre); falta que el mantenedor lo revise en su dispositivo
- [x] Eliminar los iconos feos que puso la IA en la GUI (iconos de línea en `desktop.css`; quedan ★ ✅ 🔑 ⚠️ porque son marcas de identidad)

## Acabado
- [x] Nombre «Kyanite Chat» en título, manifiesto y cabeceras
- [x] Actualizar los README (es, en, de, zh, ru)
- [x] README en cinco idiomas: cuatro niveles y diagrama de arquitectura traducido (`docs/kyanite-architecture*.svg`)
- [x] Traducir guía y botones nuevos (es, en, de, zh, ru; textos largos en `strings.js`)
- [ ] Revisión de las traducciones de, zh, ru por hablantes nativos
- [x] Crear y añadir icono propio a la app (logo del mantenedor en PNG; también en la Kyanite Store)
- [x] Icono propio en el lanzador `kyanite-chat.desktop` (KyaniteDesktop; falta comprobarlo en el dispositivo)
- [x] Añadir / actualizar las guías dentro de la app (miembros, probar relays, límite de archivos)
- [x] Actualizar la documentación y el nombre de la app (READMEs, TODO.md). Los identificadores `p2p-chat-*` se conservan: cambiarlos rompe salas y datos guardados
- [x] Soporte de idiomas en la app (los logs y diagnósticos quedan en inglés/español, son para depurar)
- [x] Lista de miembros (se abre al pulsar el número de peers)

## Modo onion (nivel «Max Security», sin TURN)
- [x] Comprobado: en Kyanite un Tor propio publica un servicio onion accesible
- [ ] `kyanite-onion` (Rust, en KyaniteDesktop): Tor propio, solo transporta bytes cifrados, sirve la app en 127.0.0.1. Usa 9050 si está libre. No tocar KyaniteAndroid para esto
  - [x] Primer paso: `src/bin/kyanite-onion.rs` (Tor propio, API local con token, entrega de bytes entre dos onion). Probado con SOCKS simulado; Tor arranca y crea la dirección. Sin probar a través de la red Tor
  - [x] Transporte en la app (`modules/onion-transport.js`): chat entre dos, tramas con HMAC de la sala, el código de verificación cubre las dos direcciones onion, la invitación lleva la dirección. Probado con dos instancias y SOCKS simulado; falta la red Tor real
  - [x] Salas onion sin límite de tamaño ni de ritmo (el resto mantiene 50 MB). Los archivos pasan por memoria: uno muy grande puede cerrar la app
  - [x] Envío onion más rápido: conexión reutilizada y varios trozos por viaje (actualizar app y `kyanite-onion` en los dos móviles)
  - [ ] Archivos grandes sin cargarlos en memoria
  - [x] Compilado en CI (release `store-onion`), instalado con Kyanite Chat desde la Store y lanzado por `kyanite-chat`. Falta probarlo en el móvil
- [ ] Chat entre dos; después grupos en malla
- [ ] Direcciones por sala que sobrevivan a reinicios; invitación con varios miembros
- [ ] Al existir, el nivel actual sigue como «Max Security (with TURN)»

## Segundo plano
- [ ] Segundo plano con contraseña maestra (mantener la sesión desbloqueada)

## Más adelante
- [ ] Eliminar límite de 50MB cuando no se use TURN (conexión directa real). Nobtiene sentido en este caso. No añadir a la BD del navegador archivos grandes.
- [ ] Evaliar si portar todo a webassembler para acelerar app en KyaniteBrowser (aladir a KyaniteBrowser modo nativo para correr fiera de proot para mejor rendimiento)
- [ ] Copia instalable con actualizaciones; falta decidir la firma sin claves que custodiar
- [ ] Perfiles que combinen Tor, relay y guardado; Tor o proxy propio en otros sistemas
- [ ] Entregar la clave nueva a desconectados tras una expulsión
- [ ] Que dos expulsiones simultáneas no partan la sala
- [x] Hacer cumplir la jerarquía de admins en el protocolo: los miembros reenvían la clave nueva a los admins que quien expulsa no supera, y un `grant` no puede bajar de rango. Probado en Node; falta en dispositivos. No cubre a un superior desconectado. Las expulsiones desde versiones anteriores se rechazan
- [ ] Integrar en Kyanite Browser cuando esté lo bastante desarrollado para ejecutar la web y todos sus componentes
- [ ] Con todo acabado: auditoría de seguridad completa, por IA y manual, independiente (MYSX es experimental; va dentro de AES-GCM)
- [ ] Autodetectar lenguaje del usuario para que la app se nuestre en su idioma por defecto (a menos que el usuario toque el idioma en los ajustes. Si no se conoce el lenguaje, se usa inglés por defecto)
## Fallos vistos en móvil (arreglados, falta confirmar en dispositivos)

- [ ] Tras minimizar, la sala no reconectaba hasta recargar la web
- [ ] Los vídeos parpadeaban y cambiaban de tamaño
- [ ] «Hacer admin» quedaba fuera de la pantalla al tocar el nombre abajo
- [ ] TURN con error 486 (cuota): cada ronda de señalización dejaba ofertas sin cerrar. Ahora se cierran y son 3 en vez de 10
- [ ] Sonidos (mensaje, conectado, alerta, clave cambiada, enviado): falta probarlos en móvil, también en segundo plano

## Estado de la beta (27-12-2026)

- Confirmado en dispositivos: chat en «Private» por ExpressTURN, admins y expulsión.
- Modo onion: probado con la red Tor real y funciona (la foto no se probó; se da por buena). Entra en la beta.
- Aplazado: archivos grandes con contraseña maestra y segundo proveedor TURN.
- Siguiente: seguridad. El código de verificación ya incluye las claves de sesión post-cuánticas (falta probarlo en móviles).

- [ ] Cuatro niveles (onion y «with TURN» separados): probar en KyaniteDesktop y en la web; las salas antiguas de Desktop deben seguir en onion

- [x] Guía actualizada con los cuatro niveles y aviso al escribir una contraseña de menos de 12 caracteres. Los cuatro niveles se dan por buenos para la beta sin haber comunicado el resultado de las pruebas

## Baja prioridad (muy a futuro)
- [ ] Notificaciones (requiere un cambio pequeño en KyaniteAndroid)
- [ ] Max Security: TURN solo por TCP y sin STUN; Nostr y MQTT ya no comparten ofertas entre salas. Falta probarlo en dispositivos
- [ ] Guía de salas onion, nivel visible en cada sala, cambio de nivel en salas existentes y reconexión onion. Falta probarlo en dispositivos
- [ ] Invitación: botón al final, pista para pegarla, enlace o error visibles. No se reprodujo el fallo de que solo salga la contraseña
- [ ] Invitación pegada sin su principio o con texto delante, y nombres de sala sin distinguir mayúsculas. Falta probarlo en dispositivos
- [ ] Invitación que llega tecla a tecla desde el portapapeles: se interpreta solo cuando está completa. Falta probarlo en KyaniteAndroid
- [ ] Workflow manual "Traffic report": pruebas reales con captura de tráfico. Falta ejecutarlo en Actions
- [ ] Private: sin STUN. Informe de tráfico: comprobaciones según el nivel. Falta probarlo en Actions
- [ ] Max, Private y Fast en Desktop: los archivos no llegan en el informe de tráfico
- [ ] Criptografía según el nivel de la sala y aviso de nivel inferior. Rompe la compatibilidad: actualizar todos los dispositivos. Falta probarlo en dispositivos
- [ ] Envío en binario de extremo a extremo. Rompe la compatibilidad. Falta medirlo sobre Tor
- [ ] Guía de Max Security en la web (README y app, cinco idiomas). Sin probar en Windows, Android, Firefox, Edge ni Brave
- [x] Informe de tráfico: lo que Tor contacta al arrancar no cuenta como fuga
- [x] README: la matriz de niveles (`docs/kyanite-levels*.svg`) sustituye al diagrama de arquitectura
