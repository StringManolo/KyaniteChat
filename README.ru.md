# Kyanite Chat

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [中文](README.zh.md) · [Русский](README.ru.md)

Зашифрованный одноранговый чат в браузере. Это статическое веб-приложение без учётных записей и без собственного сервера. Сделан для Kyanite Desktop; в других браузерах работает в режиме совместимости. Это бета-версия без независимого аудита.

## Использование
1. Откройте <https://stringmanolo.github.io/KyaniteChat/>.
2. Создайте комнату кнопкой **+** и нажмите **Создать пароль и приглашение**. Отправьте ссылку по закрытому каналу: войти может любой, у кого она есть.
3. Откройте меню участника и сравните проверочный код голосом или лично.

Публичные комнаты (Kyanite, Support) подключаются только после нажатия **Войти**. Не публикуйте там секреты.

## Уровни безопасности
| Уровень | Ваш IP | Сохраняет пароли комнат |
|---|---|---|
| Max Security (onion) | Скрыт за onion-сервисами Tor | Нет, если вы этого не выберете |
| Max Security (with TURN) | Нужен Tor, только реле | Нет, если вы этого не выберете |
| Private | Скрыт от участников, виден серверам реле и сигналинга | Да |
| Fast | Виден участникам | Да |

В Kyanite Desktop по умолчанию используется Max Security (onion): без реле и серверов сигналинга, для двух человек. В других браузерах по умолчанию — Max Security (with TURN).

## Сравнение уровней защиты
![Сравнение уровней защиты](docs/kyanite-levels.ru.svg)

## Шифрование
- Все комнаты: AES-256-GCM, ML-KEM-1024 и X448, пароль комнаты проходит через Argon2id.
- Комнаты Max Security и onion добавляют MYSX-256 (экспериментальный), HQC-256 и P-521.
- Уровень задаёт комната, и все в ней используют его.
- Необязательная личность: подписи Ed448 + ML-DSA-87.
- Мастер-пароль шифрует сохранённые комнаты, контакты и сообщения, но не доверенные личности, настройки и логи.

## Ограничения
Сигналинг (BitTorrent, Nostr, MQTT) и реле TURN — это публичные сторонние серверы: они видят время и объём трафика и могут исчезнуть. **Диаг → Проверить реле** проверяет реле. Приложение не защищает взломанное устройство и не мешает участнику копировать сообщения. Код отдаётся с GitHub Pages: тот, кто управляет этой учётной записью, может его изменить. Файлы ограничены 50 МБ, кроме onion-комнат.

## Запуск и изменение
Раздайте папку по HTTPS или localhost: `python3 -m http.server 8080`. Сборные модули создаются из `src/` (см. `src/BUILD.md`). Что осталось сделать: [PENDING.md](PENDING.md).

## Отчёт о трафике
[Все пакеты реального тестового запуска, с дампами и снимками экрана](https://github.com/stringmanolo/KyaniteChat/blob/traffic-report/README.md).

## Max Security в браузере без Kyanite Desktop

Max Security требует, чтобы весь браузер работал через Tor. Автоматически проверяется только Chromium в Debian с этими параметрами; остальное не проверено.

### Шаг 1: запустить Tor

Windows: откройте Tor Browser и не закрывайте. Он предоставляет Tor на 127.0.0.1:9150.

Linux: установите Tor (sudo apt install tor или пакет вашего дистрибутива). Он слушает 127.0.0.1:9050.

### Шаг 2: Chrome и Edge

Эти команды открывают отдельный профиль, работающий только через Tor. В Linux:

```
google-chrome --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
microsoft-edge --user-data-dir="$HOME/.kyanite-tor" --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

В Windows сохраните строку в файл .bat и запустите:

```
"%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

```
"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --user-data-dir="%LOCALAPPDATA%\KyaniteTor" --proxy-server=socks5://127.0.0.1:9150 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" https://stringmanolo.github.io/KyaniteChat/
```

### Шаг 2: Firefox

Используйте отдельный профиль. В настройках сети выберите ручной прокси, SOCKS v5, 127.0.0.1, порт 9050 (Linux) или 9150 (Windows) и отметьте «Отправлять DNS-запросы через прокси при использовании SOCKS v5».

Затем измените эти значения в about:config:

```
network.dns.blockDotOnion = false
```

```
media.peerconnection.ice.proxy_only = true
```

```
media.peerconnection.ice.default_address_only = true
```

### Шаг 2: Brave

Brave открывает адреса .onion только в приватном окне с Tor, используйте его; устанавливать ничего не нужно. Работает ли там реле, не проверено.

### Android

Chrome или Edge: установите Orbot, включите режим VPN для браузера и отключите частный DNS в Android и защищённый DNS в браузере.

Firefox: так же с Orbot. blockDotOnion меняется только в about:config, нужен Firefox Nightly или Beta.

В Brave для Android нет окон с Tor и .onion блокируется, поэтому, вероятно, он не подойдёт.

### Шаг 3: проверьте, прежде чем доверять

Откройте check.torproject.org, затем в приложении в Diag проверьте реле. Адрес udp должен не сработать, а tcp — сработать. Если udp работает, ваш IP может утечь: не используйте этот браузер для Max Security.

Сам Tor Browser не подходит: в нём отключён WebRTC.
