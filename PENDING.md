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
- [ ] Probar en dispositivos reales: firmas, lista de permitidos, salas públicas, admins y expulsión (solo se ha comprobado la sintaxis; los admins se dan por buenos hasta que fallen)
- [ ] Verificar los TURN de `TURN_SERVERS` (credenciales fijas, alguna parece de ejemplo)
- [ ] Borrar `old/`, `demo/` e `indexNoCache3.html` (mismo origen que el chat)
- [x] Retirar la confianza a una identidad (desde el menú del participante)
- [ ] Retirar la confianza a alguien que no está conectado

## Acabado
- [x] Nombre «Kyanite Chat» en título, manifiesto y cabeceras
- [ ] Actualizar los README
- [ ] Traducir guía y botones nuevos (es, en, de, zh, ru)
- [ ] Icono propio
- [ ] Lista de miembros

## Modo onion (nivel «Max Security», sin TURN)
- [x] Comprobado: en Kyanite un Tor propio publica un servicio onion accesible
- [ ] `kyanite-onion` (Rust, en KyaniteDesktop): Tor propio, solo transporta bytes cifrados, sirve la app en 127.0.0.1. Usa 9050 si está libre. No tocar KyaniteAndroid para esto
- [ ] Chat entre dos; después grupos en malla
- [ ] Direcciones por sala que sobrevivan a reinicios; invitación con varios miembros
- [ ] Al existir, el nivel actual sigue como «Max Security (with TURN)»

## Notificaciones y segundo plano
- [ ] Notificaciones (requiere un cambio pequeño en KyaniteAndroid)
- [ ] Segundo plano con contraseña maestra (mantener la sesión desbloqueada)

## Más adelante
- [ ] Copia instalable con actualizaciones; falta decidir la firma sin claves que custodiar
- [ ] Perfiles que combinen Tor, relay y guardado; Tor o proxy propio en otros sistemas
- [ ] Entregar la clave nueva a desconectados tras una expulsión
- [ ] Que dos expulsiones simultáneas no partan la sala
- [ ] Hacer cumplir la jerarquía de admins en el protocolo, no solo en la interfaz
- [ ] Auditoría independiente (MYSX es experimental; va dentro de AES-GCM)
