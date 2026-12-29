# Kyanite Chat

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [中文](README.zh.md) · [Русский](README.ru.md)

在浏览器中运行的端到端加密点对点聊天。它是静态网页应用：没有账号，也没有自己的后端。为 Kyanite Desktop 设计；其他浏览器以兼容模式运行。目前是测试版，未经独立审计。

## 使用方法
1. 打开 <https://stringmanolo.github.io/KyaniteChat/>。
2. 用 **+** 创建房间，然后点击**生成密码和邀请**。通过私密渠道发送链接：任何持有链接的人都能加入。
3. 打开某个成员的菜单，当面或用语音核对验证码。

公共房间（Kyanite、Support）只有在点击**加入**后才会连接。不要在那里发布秘密。

## 安全级别
| 级别 | 你的 IP | 保存房间密码 |
|---|---|---|
| Max Security (onion) | 通过 Tor 洋葱服务隐藏 | 否，除非你选择保存 |
| Max Security (with TURN) | 必须使用 Tor，仅经中继 | 否，除非你选择保存 |
| Private | 对成员隐藏，中继和信令服务器可见 | 是 |
| Fast | 成员可见 | 是 |

在 Kyanite Desktop 中默认级别为 Max Security (onion)：不使用中继和信令服务器，仅支持两人聊天。在其他浏览器中默认级别为 Max Security (with TURN)。

## 架构
![Kyanite Chat 架构图](docs/kyanite-architecture.zh.svg)

## 加密
- 所有房间：AES-256-GCM、ML-KEM-1024 和 X448，房间密码经 Argon2id 处理。
- Max Security 和洋葱房间另加 MYSX-256（实验性）、HQC-256 和 P-521。
- 级别由房间决定，房间内所有人使用同一级别。
- 可选身份：Ed448 + ML-DSA-87 签名。
- 主密码加密已保存的房间、联系人和消息，但不加密受信任的身份、设置和日志。

## 局限
信令（BitTorrent、Nostr、MQTT）和 TURN 中继是第三方公共服务器：它们能看到时间和流量大小，也可能随时消失。**诊断 → 测试中继**可检查中继。应用无法保护已被入侵的设备，也无法阻止成员复制消息。代码由 GitHub Pages 提供，控制该账号的人可以修改它。文件上限为 50 MB，洋葱房间除外。

## 运行或修改
通过 HTTPS 或 localhost 提供此文件夹：`python3 -m http.server 8080`。打包模块由 `src/` 生成（见 `src/BUILD.md`）。待办事项：[PENDING.md](PENDING.md)。

## 流量报告
[一次真实测试的全部数据包，附抓包文件和截图](https://github.com/stringmanolo/KyaniteChat/blob/traffic-report/README.md).
