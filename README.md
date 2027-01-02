# Kyanite Chat traffic report

Generated 2027-01-02 05:42 UTC from commit `892a31d7a13b68eb45534b2c19ec47847b3bd315`. Two devices in one disposable Debian container, using the Chromium flags of the Kyanite Desktop launcher:

```
--no-sandbox --disable-gpu --proxy-server=socks5://127.0.0.1:9050 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --webrtc-ip-handling-policy=disable_non_proxied_udp --host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 --disable-background-networking --disable-component-update --disable-sync --disable-default-apps --disable-extensions --disable-component-extensions-with-background-pages --disable-domain-reliability --disable-client-side-phishing-detection --no-pings --no-first-run --no-default-browser-check --disable-features=OptimizationHints,Translate,AutofillServerCommunication,MediaRouter
```

## Limits

- **Not decrypted:** Tor (TLS and onion layers) and WebRTC DTLS. Their keys are not exported. What goes *into* DTLS is in `layers-*.jsonl`.
- **Decrypted:** browser TLS (trackers, HTTPS), with `tls-keys.log`. Loopback traffic (SOCKS, TURN inside it, onion API) is visible as sent.
- This is one run, on a data-centre network, with headless Chromium. It is evidence, not a security audit.
- "Tor relay" means the address appears in the consensus this run downloaded.

## Summary

| Scenario | Result |
|---|---|
| [00-tor-bootstrap](#00-tor-bootstrap) | PASS |
| [desktop-fast](#desktop-fast) | PASS |
| [desktop-max](#desktop-max) | PASS |
| [desktop-onion](#desktop-onion) | PASS |
| [desktop-private](#desktop-private) | PASS |
| [web-fast](#web-fast) | PASS |
| [web-max](#web-max) | PASS |
| [web-private](#web-private) | PASS |

## 00-tor-bootstrap

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 136.243.3.226 | TCP | 9001 | 471 | 555686 | yes |
| 45.158.77.9 | TCP | 9300 | 366 | 497770 | yes |
| 51.81.93.109 | TCP | 443 | 354 | 431066 | yes |
| 141.94.36.111 | TCP | 443 | 350 | 393230 | yes |
| 108.61.189.136 | TCP | 443 | 313 | 52742 | yes |
| 188.68.50.76 | TCP | 9001 | 240 | 47423 | yes |
| 23.126.9.217 | TCP | 9001 | 11 | 5079 | yes |

### Asked through the SOCKS proxy

| Name | Address | Port | Packets |
|---|---|---|---|
| pnusoxjbgsibpndop2aa6ll5gt3umk2xxa466bzigvhuf63zvc7sp7ad.onion |  | 80 | 1 |
| qkhdadkledfja7cb6apmpvzdcq2ix4wnutzvyz4fvmzrsjfvwvnpvkid.onion |  | 80 | 1 |

### DNS queries

_None._

Largest TCP conversations (loopback included):

```
172.17.0.2:54528           <-> 136.243.3.226:9001             484 877 kB        471 555 kB        955 1433 kB       4.303696000        17.8384
172.17.0.2:36182           <-> 45.158.77.9:9300               403 710 kB        366 497 kB        769 1208 kB       4.674481000        18.3055
172.17.0.2:52302           <-> 51.81.93.109:443               369 738 kB        354 431 kB        723 1169 kB       4.674423000        16.1667
172.17.0.2:48854           <-> 141.94.36.111:443              357 590 kB        350 393 kB        707 983 kB        4.303745000        16.8836
172.17.0.2:36906           <-> 108.61.189.136:443             343 886 kB        313 52 kB         656 939 kB        2.016959000         2.5891
172.17.0.2:55688           <-> 188.68.50.76:9001              288 881 kB        240 47 kB         528 929 kB        1.015073000         3.2608
127.0.0.1:34036            <-> 127.0.0.1:8788                  12 1020 bytes      12 998 bytes      24 2018 bytes    15.943901000         0.4327
172.17.0.2:54626           <-> 23.126.9.217:9001                9 5642 bytes      11 5079 bytes      20 10 kB         2.014871000         0.8890
127.0.0.1:53908            <-> 127.0.0.1:9050                   9 816 bytes       7 711 bytes      16 1527 bytes     2.007477000        14.5827
127.0.0.1:39474            <-> 127.0.0.1:36953                  6 452 bytes       6 639 bytes      12 1091 bytes    16.596061000         6.2226
127.0.0.1:53894            <-> 127.0.0.1:9050                   2 152 bytes       4 296 bytes       6 448 bytes     1.000328000         0.0003
127.0.0.1:44706            <-> 127.0.0.1:36953                  2 152 bytes       4 296 bytes       6 448 bytes     2.002354000         0.0002
127.0.0.1:54370            <-> 127.0.0.1:8798                   1 80 bytes        2 152 bytes       3 232 bytes    22.467932000         0.0000
127.0.0.1:53892            <-> 127.0.0.1:9050                   1 60 bytes        1 80 bytes        2 140 bytes     0.000000000         0.0000
127.0.0.1:44702            <-> 127.0.0.1:36953                  1 60 bytes        1 80 bytes        2 140 bytes     1.002030000         0.0000
```

### Files

[00-tor-bootstrap.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/00-tor-bootstrap.tar.gz) (28.1 MB: pcap, TLS keys, decoded and hex packets) · 



## desktop-fast
| Check | Result |
|---|---|
| invitation created | yes |
| peers connected | yes |
| message A to B | yes |
| file A to B (same SHA-256) | yes |
| file B to A (same SHA-256) | yes |
| test message never appears in clear on the network | yes |

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 51.81.93.109 | TCP | 443 | 308 | 332814 | yes |
| 45.158.77.9 | TCP | 9300 | 281 | 32036 | yes |
| 141.94.36.111 | TCP | 443 | 267 | 314090 | yes |
| 136.243.3.226 | TCP | 9001 | 221 | 26096 | yes |
| 188.68.50.76 | TCP | 9001 | 3 | 192 | yes |

### Asked through the SOCKS proxy

| Name | Address | Port | Packets |
|---|---|---|---|
| free.expressturn.com |  | 3478 | 28 |
| tracker.btorrent.xyz |  | 443 | 8 |
| accounts.google.com |  | 443 | 6 |
| update.googleapis.com |  | 443 | 4 |
| clients2.google.com |  | 80 | 2 |
| dl.google.com |  | 443 | 2 |
| tracker.webtorrent.dev |  | 443 | 2 |
| tracker.openwebtorrent.com |  | 443 | 2 |

### DNS queries

_None._

<details><summary>The test message, layer by layer (device A)</summary>

**crypto-worker (room layer)**, in:

```
{"id":17,"op":"encrypt","roomId":"sala-221rgo","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-221rgo","data":{"t":"text","id":"1969f381-a3a7-44dc-98f1-8931f25ddc51","text":"KYANITE-MARKER-desktop-fast","ts":1798868411692,"nickname":"Anónimo"},"strong":false}}
```

**crypto-worker (room layer)**, out:

```
{"id":17,"result":{"hex":"f5ddc788d6262e10a7912e30f968deefacc8c99cfc7ed80fcf303c0e90cbf68a6f94d9e25dfb0d255739ab9bfe1dfc9ece0bea413ff920afe7ce4a11c17cce31342e28ccd45fd0e68c81d884cfa544f26e87d680ee2a3def7de119a3d86a5eca7f36744328d9db2052d6ade96f900d759960b72c8a96c6f457f7d6b67486aec7d69491237b0cadfcbfad877bd06acc480678742239f659981d19d1a45fe400b998448bf8aa84","length":166}}
```

**webrtc-datachannel (inside DTLS)**, send:

```
6d7367000000000000000000000dff0321d8c45d5d253e5474278a7523a40d902706543c477db0cd85ee9147d5355e1dff796c97b1d276a4c9810571db308f1bee92a7d0a01f4ee8fdc68503bbf88ee40cb3bf0f178036cca3ec24a4e2b3b90fcc04360fd5b5afb2cce368233f8224ad726046e19d8a3b030cbff0428c280c51e444be250afd3bf886050ce8f8da6e63fdb15fa11dac8e76246136a3d809c0031abc0496e4bee1c2517b0f5be4895365994bad7b96d4a7c5b1882efa970059c0bdedf44cb9fc5e9b9d355af3aaafabbe46
```

**webrtc-datachannel (inside DTLS)**, receive:

```
6374726c0000000000000000050dff0195ea3d99bd59f2b41c29c0bda229d4941264c514b87eb81411b673feca21f4330e57f5b64755ed49dc0452bc6d9190dab33231b9c5eb5ab1b4f8d6dd2ec02d1f5bbf77daebbe89d5aac18b21d8d7f27be219c75efeb9361fa2d6d6f3b7814082681bd22ee44a06853dd7b9498ca43191adafe2
```

**crypto-worker (room layer)**, in:

```
{"id":18,"op":"decrypt","roomId":"sala-221rgo","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-221rgo","box":{"hex":"b5f932e3a0a34b2c97987b3eb19bd7a1c533fd1f9d9840bce1f31630a2c358ba41ef554d6bbde5410f69f1403917e9a51b6ec7c1aa1155637919fed6626da0b01459f1049b9ca6c6862ca57a18b4643cb133dc048e4650","length":87},"strong":false}}
```

</details>

Largest TCP conversations (loopback included):

```
172.17.0.2:52302           <-> 51.81.93.109:443               295 32 kB         308 332 kB        603 365 kB        0.000000000        49.3300
45.158.77.9:9300           <-> 172.17.0.2:36182               281 32 kB         288 355 kB        569 387 kB        5.290847000        42.2247
172.17.0.2:48854           <-> 141.94.36.111:443              232 26 kB         267 314 kB        499 340 kB        1.008439000        48.3981
127.0.0.1:42440            <-> 127.0.0.1:36953                245 42 kB         240 109 kB        485 151 kB       14.886335000        34.2948
136.243.3.226:9001         <-> 172.17.0.2:54528               221 26 kB         262 323 kB        483 350 kB        1.218994000        46.0772
127.0.0.1:55240            <-> 127.0.0.1:9050                 233 34 kB         231 96 kB         464 130 kB       13.011362000        36.0871
127.0.0.1:55226            <-> 127.0.0.1:9050                 194 91 kB         183 37 kB         377 129 kB       13.011280000        36.0873
127.0.0.1:42432            <-> 127.0.0.1:36953                157 95 kB         146 15 kB         303 111 kB       14.886254000        34.2947
127.0.0.1:42446            <-> 127.0.0.1:36953                 69 9568 bytes      62 10 kB         131 20 kB        15.058089000         4.5887
127.0.0.1:55302            <-> 127.0.0.1:9050                  55 8184 bytes      53 8910 bytes     108 17 kB        13.183118000         6.0456
127.0.0.1:42458            <-> 127.0.0.1:36953                 38 4172 bytes      36 4998 bytes      74 9170 bytes    15.058165000         4.5886
127.0.0.1:55290            <-> 127.0.0.1:9050                  36 4244 bytes      35 4650 bytes      71 8894 bytes    13.183050000         6.0457
127.0.0.1:60616            <-> 127.0.0.1:9050                  23 13 kB          22 6938 bytes      45 20 kB         1.609788000        47.4931
127.0.0.1:39052            <-> 127.0.0.1:8787                  23 481 kB         21 2028 bytes      44 483 kB        1.910209000         0.0057
127.0.0.1:35550            <-> 127.0.0.1:8797                  23 481 kB         21 1931 bytes      44 483 kB        7.166122000         0.0013
```

### Files

[desktop-fast.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/desktop-fast.tar.gz) (35.2 MB: pcap, TLS keys, decoded and hex packets) · [console-A.log](desktop-fast/console-A.log) · [console-B.log](desktop-fast/console-B.log) · [layers-A.jsonl](desktop-fast/layers-A.jsonl) · [layers-B.jsonl](desktop-fast/layers-B.jsonl) · [result.json](desktop-fast/result.json)

<a href="desktop-fast/1-invitation-A.png"><img src="desktop-fast/1-invitation-A.png" width="240" alt="1-invitation-A"></a> <a href="desktop-fast/2-paste-B.png"><img src="desktop-fast/2-paste-B.png" width="240" alt="2-paste-B"></a> <a href="desktop-fast/3-connected-A.png"><img src="desktop-fast/3-connected-A.png" width="240" alt="3-connected-A"></a> <a href="desktop-fast/3-connected-B.png"><img src="desktop-fast/3-connected-B.png" width="240" alt="3-connected-B"></a> <a href="desktop-fast/4-after-A.png"><img src="desktop-fast/4-after-A.png" width="240" alt="4-after-A"></a> <a href="desktop-fast/4-after-B.png"><img src="desktop-fast/4-after-B.png" width="240" alt="4-after-B"></a> <a href="desktop-fast/9-end-A.png"><img src="desktop-fast/9-end-A.png" width="240" alt="9-end-A"></a> <a href="desktop-fast/9-end-B.png"><img src="desktop-fast/9-end-B.png" width="240" alt="9-end-B"></a>

## desktop-max
| Check | Result |
|---|---|
| invitation created | yes |
| peers connected | yes |
| message A to B | yes |
| file A to B (same SHA-256) | yes |
| file B to A (same SHA-256) | yes |
| every public destination is a Tor relay | yes |
| no UDP to the internet | yes |
| no DNS queries | yes |
| test message never appears in clear on the network | yes |

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 51.81.93.109 | TCP | 443 | 682 | 646770 | yes |
| 141.94.36.111 | TCP | 443 | 617 | 683144 | yes |
| 45.158.77.9 | TCP | 9300 | 454 | 97802 | yes |
| 136.243.3.226 | TCP | 9001 | 331 | 60530 | yes |
| 23.126.9.217 | TCP | 9001 | 1 | 72 | yes |

### Asked through the SOCKS proxy

| Name | Address | Port | Packets |
|---|---|---|---|
| free.expressturn.com |  | 3478 | 56 |
| tracker.btorrent.xyz |  | 443 | 12 |
| accounts.google.com |  | 443 | 5 |
| update.googleapis.com |  | 443 | 4 |
| clients2.google.com |  | 80 | 2 |
| dl.google.com |  | 443 | 2 |
| duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion |  | 443 | 2 |
| tracker.webtorrent.dev |  | 443 | 2 |
| tracker.openwebtorrent.com |  | 443 | 2 |
| passwordsleakcheck-pa.googleapis.com |  | 443 | 2 |

### DNS queries

_None._

<details><summary>The test message, layer by layer (device A)</summary>

**crypto-worker (room layer)**, in:

```
{"id":8,"op":"encrypt","roomId":"sala-ymce9f","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-ymce9f","data":{"t":"text","id":"403931f9-1d34-4d37-a961-cc285e40c9ce","text":"KYANITE-MARKER-desktop-max","ts":1798868196717,"nickname":"Anónimo"},"strong":true}}
```

**crypto-worker (room layer)**, in:

```
{"id":9,"op":"encrypt","roomId":"sala-ymce9f","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-ymce9f","data":{"t":"hello","h":{"s":1,"k":"6fsrhEsMkIF5NWxDwIg5T2gDrPo6h+opk9hLVYk3ayZX/EC/pXSIbos3AIi0Q1Mtb9tuoHAFL3VXP6xgcgW7yWzDsVPJNpprPMOGHeZ9f9y1uTiW8XxOUzg93YFiEIalellJNwNiZyhdMeE1DPZGGbiihQqIeDGjh/nC8NNQKXpua7EI2FsFCNm3k+l1dvZNaIheNaq1eTqOYBLAyYm+f9a1/4WiIjqsOoa0c2DK8Rc5+xxG2OmGP0chI9Aid0S+wQuFi0YPfneYS8AEXqtH1tE1jzbPbAcIY8lMeEZbePyDlfhdKyq4fxCwovOBAjCmBHm4WlDKsuasCcUZtlmCFfEBI+pcoBggoomGZDKQz2UM32YzKixlV0lJYCGr6wkFyUyXcmoeiJZI1HV019tADsmcbLEo2uglPCdRs4R4szCVuDwDmwdtl/tuv4mgo
```

**crypto-worker (room layer)**, out:

```
{"id":8,"result":{"hex":"47842ec8bfa55faf17c4849307bc409745619700cae02e24f70bde4a0431663c153489571606c4ff693934e4ac4866b370796e131eec8cd0889b77251ca991ec7289999ad1d62ec36953eacfdb50cb07a33e6bdef7fd4be617208818a4cbacaf79a93616d9b93ba8e0feddaf3f7082f2353d1e90673c7eb281a31f3065ac763338c872e012679123a9c5715cb2f15ae276b24bc01c61614486aa448a9a0694354df7f5af270c7f82a786d4a4849bd4c2064e94bab66c71d570b39a7600e049f579979ef7603806981cc8ebbd68020750eb0eecdae658f4ed350a5e28166624d2436a0eae9e1c14614c2111ee33981742ebc480b37010a2682365fe2d1b0a6d924076ce66c3bd24fbdc492169c965b32b82ad1887074b4794","length":280}
```

**crypto-worker (room layer)**, out:

```
{"id":9,"result":{"hex":"af0be2f51f77f05fa6cf0330ff02e391671a5a1798f8486234b2e594d7adc144a2d903bc2c2db01a90648af8d0f7d554485d2d678ab7e6e951d6780225284aa6bc4a737d550b29f077e60abd91ec0aa510f45e1faa9b17035df839ff44631126cf77827f8dfbac57b277eb96c9fdfd30d5702a2c5b845a521bc85da002bfecca03b082e9d1a08a6a6dbad8818e8b7781e2ad38ec8e5071c1afd7ae80d7c015c5140a1bec0bb2df56d67876e2e2f706169cb1800ed61945b697f783591e7a2e6f9d14c77f53f4b771066816a4bd9aab393db8211171c9782a700ddea56d4d118d8035f9f3873106cacb61cca5165e8b8bd7659458ebc8885e968c4742ea87e18d336224970431e0c56f909c0835c2ebe919e5313b9d7e7ec2fff159366dbd9fc
```

**webrtc-datachannel (inside DTLS)**, send:

```
6374726c0000000000000000020dff00af0be2f51f77f05fa6cf0330ff02e391671a5a1798f8486234b2e594d7adc144a2d903bc2c2db01a90648af8d0f7d554485d2d678ab7e6e951d6780225284aa6bc4a737d550b29f077e60abd91ec0aa510f45e1faa9b17035df839ff44631126cf77827f8dfbac57b277eb96c9fdfd30d5702a2c5b845a521bc85da002bfecca03b082e9d1a08a6a6dbad8818e8b7781e2ad38ec8e5071c1afd7ae80d7c015c5140a1bec0bb2df56d67876e2e2f706169cb1800ed61945b697f783591e7a2e6f9d14c77f53f4b771066816a4bd9aab393db8211171c9782a700ddea56d4d118d8035f9f3873106cacb61cca5165e8b8bd7659458ebc8885e968c4742ea87e18d336224970431e0c56f909c0835c2ebe919e5313b9d7e7ec2fff15936
```

</details>

Largest TCP conversations (loopback included):

```
172.17.0.2:52302           <-> 51.81.93.109:443               708 137 kB        682 646 kB       1390 784 kB        3.579379000       158.9486
172.17.0.2:48854           <-> 141.94.36.111:443              552 196 kB        617 683 kB       1169 879 kB        1.858605000       160.6441
172.17.0.2:36182           <-> 45.158.77.9:9300               478 544 kB        454 97 kB         932 642 kB        4.245576000       157.8947
136.243.3.226:9001         <-> 172.17.0.2:54528               331 60 kB         374 440 kB        705 501 kB        1.173169000       160.7474
127.0.0.1:36772            <-> 127.0.0.1:36953                279 168 kB        253 98 kB         532 266 kB      136.255860000        26.0208
127.0.0.1:36324            <-> 127.0.0.1:9050                 261 76 kB         254 111 kB        515 188 kB      134.881117000        27.3139
127.0.0.1:58260            <-> 127.0.0.1:9050                 202 19 kB         204 54 kB         406 74 kB        18.599457000       143.5949
127.0.0.1:36340            <-> 127.0.0.1:9050                 189 91 kB         194 64 kB         383 155 kB      134.881230000        27.3137
127.0.0.1:36786            <-> 127.0.0.1:36953                172 15 kB         184 66 kB         356 82 kB       136.255951000        26.0208
127.0.0.1:54160            <-> 127.0.0.1:36953                170 17 kB         166 29 kB         336 47 kB        19.880478000       142.3957
127.0.0.1:58256            <-> 127.0.0.1:9050                 156 12 kB         154 28 kB         310 41 kB        18.599386000       143.5949
127.0.0.1:54174            <-> 127.0.0.1:36953                140 11 kB         137 25 kB         277 37 kB        19.880546000       142.3961
127.0.0.1:38424            <-> 127.0.0.1:9050                  66 9872 bytes      65 10 kB         131 20 kB       138.240526000         4.4932
127.0.0.1:54180            <-> 127.0.0.1:36953                 63 6636 bytes      56 9882 bytes     119 16 kB        19.927410000         4.6975
127.0.0.1:36794            <-> 127.0.0.1:36953                 61 6664 bytes      55 9458 bytes     116 16 kB       136.771511000         5.5715
```

### Files

[desktop-max.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/desktop-max.tar.gz) (43.3 MB: pcap, TLS keys, decoded and hex packets) · [console-A.log](desktop-max/console-A.log) · [console-B.log](desktop-max/console-B.log) · [layers-A.jsonl](desktop-max/layers-A.jsonl) · [layers-B.jsonl](desktop-max/layers-B.jsonl) · [result.json](desktop-max/result.json)

<a href="desktop-max/1-invitation-A.png"><img src="desktop-max/1-invitation-A.png" width="240" alt="1-invitation-A"></a> <a href="desktop-max/2-paste-B.png"><img src="desktop-max/2-paste-B.png" width="240" alt="2-paste-B"></a> <a href="desktop-max/3-connected-A.png"><img src="desktop-max/3-connected-A.png" width="240" alt="3-connected-A"></a> <a href="desktop-max/3-connected-B.png"><img src="desktop-max/3-connected-B.png" width="240" alt="3-connected-B"></a> <a href="desktop-max/4-after-A.png"><img src="desktop-max/4-after-A.png" width="240" alt="4-after-A"></a> <a href="desktop-max/4-after-B.png"><img src="desktop-max/4-after-B.png" width="240" alt="4-after-B"></a> <a href="desktop-max/9-end-A.png"><img src="desktop-max/9-end-A.png" width="240" alt="9-end-A"></a> <a href="desktop-max/9-end-B.png"><img src="desktop-max/9-end-B.png" width="240" alt="9-end-B"></a>

## desktop-onion
| Check | Result |
|---|---|
| invitation created | yes |
| peers connected | yes |
| message A to B | yes |
| file A to B (same SHA-256) | yes |
| file B to A (same SHA-256) | yes |
| every public destination is a Tor relay | yes |
| no UDP to the internet | yes |
| no DNS queries | yes |
| test message never appears in clear on the network | yes |

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 51.81.93.109 | TCP | 443 | 290 | 248842 | yes |
| 136.243.3.226 | TCP | 9001 | 194 | 228978 | yes |
| 141.94.36.111 | TCP | 443 | 149 | 63580 | yes |
| 45.158.77.9 | TCP | 9300 | 60 | 29248 | yes |
| 108.61.189.136 | TCP | 443 | 1 | 72 | yes |
| 188.68.50.76 | TCP | 9001 | 1 | 72 | yes |

### Asked through the SOCKS proxy

| Name | Address | Port | Packets |
|---|---|---|---|
| update.googleapis.com |  | 443 | 4 |
| accounts.google.com |  | 443 | 4 |
| clients2.google.com |  | 80 | 2 |
| edgedl.me.gvt1.com |  | 80 | 2 |
| edgedl.me.gvt1.com |  | 443 | 2 |
| dl.google.com |  | 443 | 2 |
| passwordsleakcheck-pa.googleapis.com |  | 443 | 2 |
| pnusoxjbgsibpndop2aa6ll5gt3umk2xxa466bzigvhuf63zvc7sp7ad.onion |  | 80 | 1 |
| qkhdadkledfja7cb6apmpvzdcq2ix4wnutzvyz4fvmzrsjfvwvnpvkid.onion |  | 80 | 1 |

### DNS queries

_None._

<details><summary>The test message, layer by layer (device A)</summary>

**crypto-worker (room layer)**, in:

```
{"id":17,"op":"encrypt","roomId":"sala-1tq5qi","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-1tq5qi","data":{"t":"text","id":"f01946a3-dee1-4257-9888-783dde65a873","text":"KYANITE-MARKER-desktop-onion","ts":1798868148319,"nickname":"Anónimo"},"strong":true}}
```

**crypto-worker (room layer)**, out:

```
{"id":17,"result":{"hex":"a640036ba327ed1e4ab066887b452b691cc352a1b9b6055b51c5c07d2198c141c4d703caf5803e931a04e03bfe4b01f063155410be13c3f8218dc82afd96e67653d40054c7a6bb46e717751f8772d837f1430ccd2c8418729b7bb31cc92f7ca97c03d18be07dafdeb3f3c75462531119ef938d43e7083493e35b9ac7364ef1df38c53aff2dda333abbc9944e411688d5711686dc1abbb8c4da08d1ca0e39a3a123da8031bf2602857710006fa35c9b0f51e82030c2998b8e66aa8da48fb7d0e2dd16e5f45d9cd551cc90c7a3060c703589393d4587bd57e4ec27a8a96b9945a41e7e10d112fb9d9786c62e65e1a124d0d765415db00a82908736cf305297a2e3c4dd0663c7fb7464430b5536b4c09d22d623d0f21a98da3d9170","length"
```

**onion API (loopback HTTP)**, send /api/send?to=qkhdadkledfja7cb6apmpvzdcq2ix4wnutzvyz4fvmzrsjfvwvnpvkid.onion:

```
{"b":"{\"r\":\"faad08ffb0f440f0ccdd59a19f3d6a3b3e9fc9efc065b2423408aa21417e9926\",\"f\":\"7OLF75k5arJ34CyPY16Y\",\"o\":\"pnusoxjbgsibpndop2aa6ll5gt3umk2xxa466bzigvhuf63zvc7sp7ad.onion\",\"to\":\"qkhdadkledfja7cb6apmpvzdcq2ix4wnutzvyz4fvmzrsjfvwvnpvkid.onion\",\"l\":[[\"x:msg\",{\"$b\":\"nbj7VI5WE512kdl5SVi7+iww6QscUfYMGQy85o4WHWus0tK9uA/iiKTsZiIYRez/9v949eNXdqtctvnQ6GHZFUx3SbAmCmEchJU6t6EVjqC3Wg4aPRmNWUJWRZ9RqbcrcLGtMNdEBuhvLxsDE8NUGzJevqfZoep1KJn+oyMNkdboxXpUlbWlsFJKYnhgyTn1j7NFEVVwcDRxdZHF3+L/g9X/hK4zCeEhtz8fOpPtgO06PwcrEoP7CoLoQK+tou+fmZJk9rFGNajEHTuuWjPWExudcEDKTIoSOjDum615CMWs8aBrYzNBSmiz
```

**crypto-worker (room layer)**, in:

```
{"id":18,"op":"decrypt","roomId":"sala-1tq5qi","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-1tq5qi","box":{"hex":"7698d50910f1552ff3186605c285e19f5b90f7bb14dab6959e31f7eadc82df9bffc2139fef6d35c562cb18d94891c1233478f3953faf1af083f1b201041071a425038d6cbd03205fad78eae1a031dfc605c9eec79aff964173b7140e876878f44877fec8ae4d2f182363376a661927ee7801ca735e209a0fab2436f78063c64a5b8e24a838aea32171e3bb6b90c0f8fc7cb849864010c5d7f1bd8e223ffa1b83814d5e6255bcf870ab61d9c457617939d00139b271034050b6c9dcfccfce8f3557cdd2c267b813f6678e","length":202},"strong":true}}
```

**onion API (loopback HTTP)**, receive:

```
{"b":"{\"r\":\"faad08ffb0f440f0ccdd59a19f3d6a3b3e9fc9efc065b2423408aa21417e9926\",\"f\":\"C3kbJoWUgti420mwMmiq\",\"o\":\"qkhdadkledfja7cb6apmpvzdcq2ix4wnutzvyz4fvmzrsjfvwvnpvkid.onion\",\"to\":\"pnusoxjbgsibpndop2aa6ll5gt3umk2xxa466bzigvhuf63zvc7sp7ad.onion\",\"l\":[[\"x:ctrl\",{\"$b\":\"ASIK9JOuuifZonF0fQBYJrDJzlRyKOQ6DcWXfVrHDVZg6T+3DpE0pV4dH0v5Y92NemGxLI8P1PByDWzQNqKPG92OZy0pjAs14bg/UWOsoLBTq/+v+j1CX0dgeZVhU4jpcxksGPJ4MWdI5HLzLS+y3zdWsaEygmuB8cdaAiMdFgxlH5wR26mf2YvPtTrt9TfpOr+Bj4387GPMEPxsazQBrBsNxxlq1gTctfGKvDWJygJcLjshi4StC4OP00ZnTV23MDcHIRNyOepmBHApxiyBUclU5lw1maahlBerZ83t8vmOOxvuMBtAZkT
```

</details>

Largest TCP conversations (loopback included):

```
172.17.0.2:52302           <-> 51.81.93.109:443               343 312 kB        290 248 kB        633 561 kB        2.845878000        40.5999
172.17.0.2:54528           <-> 136.243.3.226:9001             200 89 kB         194 228 kB        394 318 kB        0.000000000        44.5274
172.17.0.2:48854           <-> 141.94.36.111:443              185 254 kB        149 63 kB         334 317 kB        0.319473000        44.7818
127.0.0.1:51100            <-> 127.0.0.1:9050                  82 6522 bytes      77 166 kB        159 173 kB       16.202438000        23.3876
127.0.0.1:43862            <-> 127.0.0.1:36953                 72 5710 bytes      72 150 kB        144 156 kB       11.728319000        27.5335
127.0.0.1:57020            <-> 127.0.0.1:8798                  67 5430 bytes      75 166 kB        142 171 kB       21.430743000        17.8803
45.158.77.9:9300           <-> 172.17.0.2:36182                60 29 kB          66 48 kB         126 77 kB         4.552648000        40.7965
127.0.0.1:60618            <-> 127.0.0.1:8788                  52 4258 bytes      60 149 kB        112 154 kB       15.715427000        23.3194
127.0.0.1:46918            <-> 127.0.0.1:9050                  27 30 kB          26 4821 bytes      53 35 kB         4.575979000        40.3710
127.0.0.1:43850            <-> 127.0.0.1:36953                 27 30 kB          26 4821 bytes      53 35 kB         9.614729000        35.4125
127.0.0.1:43812            <-> 127.0.0.1:36953                 24 13 kB          23 9588 bytes      47 23 kB         6.631630000        38.3956
127.0.0.1:46604            <-> 127.0.0.1:9050                  22 13 kB          22 9451 bytes      44 22 kB         1.513631000        43.4333
127.0.0.1:52794            <-> 127.0.0.1:8787                  23 481 kB         21 2028 bytes      44 483 kB        1.763184000         0.0030
127.0.0.1:53106            <-> 127.0.0.1:8787                  23 481 kB         21 1931 bytes      44 483 kB        2.400530000         0.0014
127.0.0.1:40928            <-> 127.0.0.1:8797                  23 481 kB         21 1931 bytes      44 483 kB        7.035173000         0.0016
```

### Files

[desktop-onion.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/desktop-onion.tar.gz) (40.5 MB: pcap, TLS keys, decoded and hex packets) · [console-A.log](desktop-onion/console-A.log) · [console-B.log](desktop-onion/console-B.log) · [layers-A.jsonl](desktop-onion/layers-A.jsonl) · [layers-B.jsonl](desktop-onion/layers-B.jsonl) · [result.json](desktop-onion/result.json)

<a href="desktop-onion/1-invitation-A.png"><img src="desktop-onion/1-invitation-A.png" width="240" alt="1-invitation-A"></a> <a href="desktop-onion/2-paste-B.png"><img src="desktop-onion/2-paste-B.png" width="240" alt="2-paste-B"></a> <a href="desktop-onion/3-connected-A.png"><img src="desktop-onion/3-connected-A.png" width="240" alt="3-connected-A"></a> <a href="desktop-onion/3-connected-B.png"><img src="desktop-onion/3-connected-B.png" width="240" alt="3-connected-B"></a> <a href="desktop-onion/4-after-A.png"><img src="desktop-onion/4-after-A.png" width="240" alt="4-after-A"></a> <a href="desktop-onion/4-after-B.png"><img src="desktop-onion/4-after-B.png" width="240" alt="4-after-B"></a> <a href="desktop-onion/9-end-A.png"><img src="desktop-onion/9-end-A.png" width="240" alt="9-end-A"></a> <a href="desktop-onion/9-end-B.png"><img src="desktop-onion/9-end-B.png" width="240" alt="9-end-B"></a>

## desktop-private
| Check | Result |
|---|---|
| invitation created | yes |
| peers connected | yes |
| both sides use a relay | yes |
| message A to B | yes |
| file A to B (same SHA-256) | yes |
| file B to A (same SHA-256) | yes |
| no STUN server is looked up | yes |
| test message never appears in clear on the network | yes |

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 141.94.36.111 | TCP | 443 | 301 | 351702 | yes |
| 45.158.77.9 | TCP | 9300 | 299 | 54092 | yes |
| 51.81.93.109 | TCP | 443 | 273 | 291136 | yes |
| 136.243.3.226 | TCP | 9001 | 252 | 32594 | yes |
| 23.126.9.217 | TCP | 9001 | 3 | 192 | yes |
| 108.61.189.136 | TCP | 443 | 2 | 144 | yes |

### Asked through the SOCKS proxy

| Name | Address | Port | Packets |
|---|---|---|---|
| free.expressturn.com |  | 3478 | 28 |
| tracker.btorrent.xyz |  | 443 | 8 |
| accounts.google.com |  | 443 | 6 |
| update.googleapis.com |  | 443 | 4 |
| clients2.google.com |  | 80 | 2 |
| dl.google.com |  | 443 | 2 |
| tracker.webtorrent.dev |  | 443 | 2 |
| tracker.openwebtorrent.com |  | 443 | 2 |

### DNS queries

_None._

<details><summary>The test message, layer by layer (device A)</summary>

**crypto-worker (room layer)**, in:

```
{"id":17,"op":"encrypt","roomId":"sala-l6wwkz","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-l6wwkz","data":{"t":"text","id":"fa8eb5ae-9ed7-4156-b843-78cd8db3e103","text":"KYANITE-MARKER-desktop-private","ts":1798868359327,"nickname":"Anónimo"},"strong":false}}
```

**crypto-worker (room layer)**, out:

```
{"id":17,"result":{"hex":"82618e93ac4f4271ffa0ce7a18ed42260acb04832e9ee34cad6ccabc7ecb95040a9f3521668e2f261d5f42e8e81d290b9626b20260d5f0172ac44682addd08d1fa19f2fb9f972b8517d93df48739eca217eed02702ad731eea095ae085ec1a1093adfc1a17b9b973a7bff2eafb4f696226a23c623d2e35781f75c922b70696aea9c824fe256f24e8b5f050ffa55e09286bc7976a24510984a386c679e222c7f19059df63f09c95490d","length":169}}
```

**webrtc-datachannel (inside DTLS)**, send:

```
6d7367000000000000000000000dff88274f05de56b6a71aa0b7b31b39eef0e22bd6b45430f394c6a8e179087d4c031f4c7ac59bc43ab3f10bacb1dde017eceadfcd24d8e38e2edc60ba8e534eb41bb62925158f45771c725ea1c4e0bbb81b4f0ea63530b4563d27abfb30f6296cef7c361e2a267a9ff52a371d8c69d007a3768d22e218162ba45fbdae7f71e23bc30cb6e5bf7c8bb6b59f3e123b409803d3704a99dfa2cc48509ba4fb36817cde529085551f5f05d009440405332ec4dc604f3ee2517be026700517a75e2bf3590b1754f16479
```

**webrtc-datachannel (inside DTLS)**, receive:

```
6374726c0000000000000000050dff01345b4b8b560e6fa9832b8e3b0340f1b4775d2586a4f01d54f6497b530c2b59957e0d07b453694e557d516659271fc2b40cb709fa2aa19e8b4472e6acff264899cd1c43862b2668d9de8dd8db060a64cf2f37b88eab7b775ef28688268e84a7a163c58355b3df6fc2240965b4e0386098ddd157
```

**crypto-worker (room layer)**, in:

```
{"id":18,"op":"decrypt","roomId":"sala-l6wwkz","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-l6wwkz","box":{"hex":"6a54628398301f816e0681980d36b8f402761b79c5e8b595416f6da45acfc0af46733c60c8f0f2c081f71c6e6f68371989919ae0950b2c1d346481d6e9ce8f5cccd2e711d1e166e8e1de556f10c4d30e62bea643f10e19","length":87},"strong":false}}
```

</details>

Largest TCP conversations (loopback included):

```
172.17.0.2:36182           <-> 45.158.77.9:9300               309 345 kB        299 54 kB         608 399 kB        1.234239000        51.0998
172.17.0.2:48854           <-> 141.94.36.111:443              275 34 kB         301 351 kB        576 385 kB        1.775646000        50.4886
127.0.0.1:39202            <-> 127.0.0.1:36953                294 56 kB         265 108 kB        559 165 kB       14.012697000        38.0300
172.17.0.2:52302           <-> 51.81.93.109:443               271 31 kB         273 291 kB        544 322 kB        3.337888000        48.8532
136.243.3.226:9001         <-> 172.17.0.2:54528               252 32 kB         289 342 kB        541 375 kB        0.000000000        51.6871
127.0.0.1:60732            <-> 127.0.0.1:9050                 256 110 kB        215 52 kB         471 162 kB       15.590806000        36.3652
127.0.0.1:60722            <-> 127.0.0.1:9050                 155 13 kB         153 83 kB         308 97 kB        15.590740000        36.3649
127.0.0.1:39192            <-> 127.0.0.1:36953                106 81 kB         104 10 kB         210 92 kB        14.012614000        38.0301
127.0.0.1:39258            <-> 127.0.0.1:36953                 61 8832 bytes      55 8926 bytes     116 17 kB        14.388144000         5.5048
127.0.0.1:60758            <-> 127.0.0.1:9050                  56 5792 bytes      56 9566 bytes     112 15 kB        15.762567000         4.5278
127.0.0.1:60748            <-> 127.0.0.1:9050                  49 8152 bytes      47 6222 bytes      96 14 kB        15.762502000         4.5278
127.0.0.1:39250            <-> 127.0.0.1:36953                 36 4244 bytes      36 4722 bytes      72 8966 bytes    14.388052000         5.5049
127.0.0.1:37276            <-> 127.0.0.1:9050                  25 13 kB          25 7187 bytes      50 20 kB         2.359796000        49.5994
127.0.0.1:48238            <-> 127.0.0.1:8787                  23 481 kB         21 2028 bytes      44 483 kB        2.671788000         0.0049
127.0.0.1:51048            <-> 127.0.0.1:8797                  23 481 kB         21 2028 bytes      44 483 kB        7.803046000         0.0077
```

### Files

[desktop-private.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/desktop-private.tar.gz) (35.3 MB: pcap, TLS keys, decoded and hex packets) · [console-A.log](desktop-private/console-A.log) · [console-B.log](desktop-private/console-B.log) · [layers-A.jsonl](desktop-private/layers-A.jsonl) · [layers-B.jsonl](desktop-private/layers-B.jsonl) · [result.json](desktop-private/result.json)

<a href="desktop-private/1-invitation-A.png"><img src="desktop-private/1-invitation-A.png" width="240" alt="1-invitation-A"></a> <a href="desktop-private/2-paste-B.png"><img src="desktop-private/2-paste-B.png" width="240" alt="2-paste-B"></a> <a href="desktop-private/3-connected-A.png"><img src="desktop-private/3-connected-A.png" width="240" alt="3-connected-A"></a> <a href="desktop-private/3-connected-B.png"><img src="desktop-private/3-connected-B.png" width="240" alt="3-connected-B"></a> <a href="desktop-private/4-after-A.png"><img src="desktop-private/4-after-A.png" width="240" alt="4-after-A"></a> <a href="desktop-private/4-after-B.png"><img src="desktop-private/4-after-B.png" width="240" alt="4-after-B"></a> <a href="desktop-private/9-end-A.png"><img src="desktop-private/9-end-A.png" width="240" alt="9-end-A"></a> <a href="desktop-private/9-end-B.png"><img src="desktop-private/9-end-B.png" width="240" alt="9-end-B"></a>

## web-fast
| Check | Result |
|---|---|
| invitation created | yes |
| peers connected | yes |
| message A to B | yes |
| file A to B (same SHA-256) | yes |
| file B to A (same SHA-256) | yes |
| test message never appears in clear on the network | yes |

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 51.158.147.206 | TCP | 3478 | 168 | 15840 | no |
| 172.217.134.198 | UDP | 443 | 87 | 11173 | no |
| 74.125.166.104 | UDP | 443 | 86 | 11100 | no |
| 62.210.205.50 | UDP | 3478 | 63 | 5484 | no |
| 192.178.163.84 | TCP | 443 | 50 | 12742 | no |
| 49.13.90.136 | TCP | 443 | 39 | 20608 | no |
| 74.125.250.129 | UDP | 19302 | 39 | 2652 | no |
| 162.159.207.0 | UDP | 3478 | 39 | 2652 | no |
| 54.244.51.245 | UDP | 3478 | 39 | 2652 | no |
| 74.125.20.100 | TCP | 443 | 34 | 8868 | no |
| 172.217.114.4 | TCP | 443 | 34 | 9293 | no |
| 74.125.20.102 | TCP | 443 | 33 | 8816 | no |
| 142.250.73.138 | TCP | 443 | 29 | 7212 | no |
| 172.253.117.138 | TCP | 443 | 24 | 7084 | no |
| 172.253.117.113 | TCP | 443 | 22 | 6943 | no |
| 34.104.35.123 | TCP | 80 | 22 | 2284 | no |
| 172.217.115.4 | TCP | 443 | 21 | 5016 | no |
| 45.158.77.9 | TCP | 9300 | 20 | 12028 | yes |
| 51.81.93.109 | TCP | 443 | 20 | 13548 | yes |
| 172.217.112.4 | TCP | 443 | 16 | 4589 | no |
| 104.21.31.24 | TCP | 443 | 16 | 9344 | no |
| 141.94.36.111 | TCP | 443 | 15 | 10104 | yes |
| 136.243.3.226 | TCP | 9001 | 14 | 9496 | yes |
| 172.67.174.171 | TCP | 443 | 14 | 8380 | no |
| 172.217.115.4 | UDP | 443 | 10 | 4591 | no |
| 142.251.155.14 | TCP | 80 | 9 | 1076 | no |
| 142.251.153.14 | TCP | 80 | 9 | 1076 | no |
| 172.217.134.198 | TCP | 443 | 9 | 2718 | no |
| 172.253.117.138 | UDP | 443 | 9 | 4502 | no |
| 74.125.166.104 | TCP | 443 | 8 | 2582 | no |
| 172.217.114.4 | UDP | 443 | 8 | 4405 | no |
| 172.253.117.113 | UDP | 443 | 8 | 4407 | no |
| 3.42.157.47 | UDP | 23692 | 6 | 864 | no |
| 3.42.157.47 | UDP | 48511 | 6 | 864 | no |
| 3.42.157.47 | UDP | 51289 | 6 | 864 | no |
| 3.42.157.47 | UDP | 32691 | 6 | 864 | no |
| 62.210.205.50 | UDP | 28555 | 6 | 864 | no |
| 51.158.147.206 | UDP | 45431 | 6 | 864 | no |
| 51.158.147.206 | UDP | 58607 | 5 | 720 | no |

### Asked through the SOCKS proxy

_None._

### DNS queries

| Name | Server | Count |
|---|---|---|
| free.expressturn.com | 10.0.0.2 | 13 |
| global.stun.twilio.com | 10.0.0.2 | 7 |
| stun.cloudflare.com | 10.0.0.2 | 7 |
| stun.l.google.com | 10.0.0.2 | 7 |
| stun1.l.google.com | 10.0.0.2 | 7 |
| stun2.l.google.com | 10.0.0.2 | 7 |
| clients2.google.com | 10.0.0.2 | 4 |
| redirector.gvt1.com | 10.0.0.2 | 4 |
| accounts.google.com | 10.0.0.2 | 4 |
| update.googleapis.com | 10.0.0.2 | 4 |
| edgedl.me.gvt1.com | 10.0.0.2 | 4 |
| content-autofill.googleapis.com | 10.0.0.2 | 4 |
| translate.googleapis.com | 10.0.0.2 | 4 |
| optimizationguide-pa.googleapis.com | 10.0.0.2 | 4 |
| tracker.webtorrent.dev | 10.0.0.2 | 4 |
| tracker.openwebtorrent.com | 10.0.0.2 | 4 |
| tracker.btorrent.xyz | 10.0.0.2 | 4 |
| rr3---sn-o097znss.gvt1.com | 10.0.0.2 | 2 |
| rr1---sn-n4v7snls.gvt1.com | 10.0.0.2 | 2 |
| 9b93cc11-454f-4cb5-b81c-806ddf1833f7.local | 224.0.0.251 | 1 |
| 06dd4747-238b-451c-8896-f57ecc18f54d.local | 224.0.0.251 | 1 |

<details><summary>The test message, layer by layer (device A)</summary>

**crypto-worker (room layer)**, in:

```
{"id":17,"op":"encrypt","roomId":"sala-vopa0q","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-vopa0q","data":{"t":"text","id":"b35ac777-df57-4833-8886-a3f5e2795848","text":"KYANITE-MARKER-web-fast","ts":1798868457990,"nickname":"Anónimo"},"strong":false}}
```

**crypto-worker (room layer)**, out:

```
{"id":17,"result":{"hex":"029964f963961cb72a29720f4403f5d1d719f1f69160b7cba0ac1ceba2c9623dad6514edafff44470d88701b63b3970794ecd7f47cd23dbc6790a7d85c062a2438b48eefdec91620245d652b963c758667e8f04d79ec0a9b08024ef653e1477b3ec9128454973bce4661632532a20ca71b499cb591eb234eac40e855cc811d205c2e898b24097e08b808be647b997f92ccfa71a20c2326202e309cc2fc0b573230be","length":162}}
```

**webrtc-datachannel (inside DTLS)**, send:

```
6d7367000000000000000000000dffb558ce8dec97034cfef98718cd36511c8c27338d2dd146068ce43f029c2b9a4dafa8516a6c9aa1a4c5c6e897c9ef4b7e983ed9f9718793d427bdba319d1aaba3302e3bd55b0766c0dcfabc0a905e9cd5fb081118ef7da07d2aea13a21e2a441b5b798de02fb752f5f38bbeba5d7db6e5107e57eeb09ba60c0baa847ab66817fc62669674b2fa3ac2398627d9da3c5837801cca41bcdd208635927decce3c63e43ac53812cea7c425895c0b57d93db4972a33ce18e644af11b2faa2645e80
```

**webrtc-datachannel (inside DTLS)**, receive:

```
6374726c0000000000000000050dff01eb9ddb6a31b1ed1ac0d7fb94f9be1e7275d6a7a035c5f35cbe1e63fc078b3ea92cbf0a38fbfa591abd28273379d4289a2a10cc466258107380e8685e0789d49f47b6a97dab0e6122e402a8e03a2ac4efa85b8f9d1c0b03059e348935764885d4da7355121f35cb26e4e05ee16f28649c0b159f
```

**crypto-worker (room layer)**, in:

```
{"id":18,"op":"decrypt","roomId":"sala-vopa0q","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-vopa0q","box":{"hex":"aeacc2dd96a56bb4f7eb7d34f97a7d4dc7b7a0e68166d60c72ea94dc7b9212a9976646e5f48d596b40e2f0df633473afc40a0ad4f8376e5a529c3a2e97168b04ceb95f325479e3993348fb7395b2fbf3678301823f85dc","length":87},"strong":false}}
```

</details>

Largest TCP conversations (loopback included):

```
172.17.0.2:53636           <-> 172.253.117.113:443             26 13 kB          22 6943 bytes      48 20 kB         0.066289000        33.9720
172.17.0.2:42588           <-> 172.253.117.138:443             25 13 kB          22 6944 bytes      47 20 kB         5.192988000        28.9261
51.81.93.109:443           <-> 172.17.0.2:52302                20 13 kB          23 10 kB          43 23 kB         4.215925000        27.4040
45.158.77.9:9300           <-> 172.17.0.2:36182                20 12 kB          22 9066 bytes      42 21 kB         0.400439000        30.4795
172.17.0.2:35190           <-> 172.217.115.4:443               21 9593 bytes      21 5016 bytes      42 14 kB         6.107489000        28.0084
172.17.0.2:59564           <-> 172.217.114.4:443               19 9247 bytes      20 4848 bytes      39 14 kB         0.976435000        33.0589
172.17.0.2:54332           <-> 49.13.90.136:443                14 9327 bytes      20 10 kB          34 19 kB        10.707221000        23.4880
172.17.0.2:54336           <-> 49.13.90.136:443                15 7212 bytes      19 10 kB          34 17 kB        10.862909000        23.4133
172.17.0.2:50320           <-> 74.125.20.102:443               17 9698 bytes      16 3718 bytes      33 13 kB         5.192879000        28.9277
172.17.0.2:42040           <-> 74.125.20.100:443               15 9618 bytes      17 3694 bytes      32 13 kB         0.065297000        33.9765
172.17.0.2:48418           <-> 192.178.163.84:443              15 8918 bytes      16 3760 bytes      31 12 kB         5.192838000        28.9291
172.17.0.2:48854           <-> 141.94.36.111:443               15 5882 bytes      15 10 kB          30 15 kB         2.287300000        33.2361
127.0.0.1:60228            <-> 127.0.0.1:8000                  16 481 kB         14 1524 bytes      30 482 kB        6.040408000         0.0091
172.17.0.2:59930           <-> 142.250.73.138:443              15 10 kB          15 3658 bytes      30 13 kB         6.114046000        27.9997
172.17.0.2:48734           <-> 172.217.112.4:443               14 8530 bytes      16 4589 bytes      30 13 kB         9.931059000        24.1013
```

### Files

[web-fast.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/web-fast.tar.gz) (25.7 MB: pcap, TLS keys, decoded and hex packets) · [console-A.log](web-fast/console-A.log) · [console-B.log](web-fast/console-B.log) · [layers-A.jsonl](web-fast/layers-A.jsonl) · [layers-B.jsonl](web-fast/layers-B.jsonl) · [result.json](web-fast/result.json)

<a href="web-fast/1-invitation-A.png"><img src="web-fast/1-invitation-A.png" width="240" alt="1-invitation-A"></a> <a href="web-fast/2-paste-B.png"><img src="web-fast/2-paste-B.png" width="240" alt="2-paste-B"></a> <a href="web-fast/3-connected-A.png"><img src="web-fast/3-connected-A.png" width="240" alt="3-connected-A"></a> <a href="web-fast/3-connected-B.png"><img src="web-fast/3-connected-B.png" width="240" alt="3-connected-B"></a> <a href="web-fast/4-after-A.png"><img src="web-fast/4-after-A.png" width="240" alt="4-after-A"></a> <a href="web-fast/4-after-B.png"><img src="web-fast/4-after-B.png" width="240" alt="4-after-B"></a> <a href="web-fast/9-end-A.png"><img src="web-fast/9-end-A.png" width="240" alt="9-end-A"></a> <a href="web-fast/9-end-B.png"><img src="web-fast/9-end-B.png" width="240" alt="9-end-B"></a>

## web-max
| Check | Result |
|---|---|
| invitation created | yes |
| refuses to connect without Tor | yes |

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 74.125.166.104 | UDP | 443 | 87 | 11194 | no |
| 172.217.134.198 | UDP | 443 | 87 | 11181 | no |
| 192.178.163.84 | TCP | 443 | 48 | 12598 | no |
| 192.179.26.139 | TCP | 443 | 34 | 8824 | no |
| 142.250.69.170 | TCP | 443 | 31 | 7260 | no |
| 192.179.26.138 | TCP | 443 | 25 | 6249 | no |
| 172.253.117.102 | TCP | 443 | 23 | 7017 | no |
| 172.253.117.101 | TCP | 443 | 23 | 7013 | no |
| 34.104.35.123 | TCP | 80 | 22 | 2284 | no |
| 172.217.116.4 | TCP | 443 | 21 | 4984 | no |
| 172.217.118.4 | TCP | 443 | 21 | 5016 | no |
| 172.217.115.4 | TCP | 443 | 14 | 4509 | no |
| 51.81.93.109 | TCP | 443 | 12 | 5152 | yes |
| 172.217.118.4 | UDP | 443 | 10 | 4591 | no |
| 142.251.150.14 | TCP | 80 | 9 | 1076 | no |
| 172.217.116.4 | UDP | 443 | 9 | 4505 | no |
| 172.253.117.102 | UDP | 443 | 9 | 4504 | no |
| 142.251.152.14 | TCP | 80 | 9 | 1076 | no |
| 172.253.117.101 | UDP | 443 | 9 | 4505 | no |
| 136.243.3.226 | TCP | 9001 | 8 | 4284 | yes |
| 172.217.134.198 | TCP | 443 | 8 | 2646 | no |
| 74.125.166.104 | TCP | 443 | 7 | 2542 | no |
| 141.94.36.111 | TCP | 443 | 4 | 1360 | yes |
| 45.158.77.9 | TCP | 9300 | 3 | 752 | yes |

### Asked through the SOCKS proxy

_None._

### DNS queries

| Name | Server | Count |
|---|---|---|
| duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion | 10.0.0.2 | 6 |
| duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion.us-west-2.compute.internal | 10.0.0.2 | 6 |
| clients2.google.com | 10.0.0.2 | 4 |
| redirector.gvt1.com | 10.0.0.2 | 4 |
| accounts.google.com | 10.0.0.2 | 4 |
| update.googleapis.com | 10.0.0.2 | 4 |
| edgedl.me.gvt1.com | 10.0.0.2 | 4 |
| content-autofill.googleapis.com | 10.0.0.2 | 4 |
| translate.googleapis.com | 10.0.0.2 | 4 |
| rr3---sn-o097znss.gvt1.com | 10.0.0.2 | 2 |
| rr1---sn-n4v7snls.gvt1.com | 10.0.0.2 | 2 |
| optimizationguide-pa.googleapis.com | 10.0.0.2 | 2 |

Largest TCP conversations (loopback included):

```
172.17.0.2:38666           <-> 172.253.117.102:443             23 13 kB          23 7017 bytes      46 20 kB         1.846470000        12.5382
172.17.0.2:47456           <-> 172.253.117.101:443             24 13 kB          21 6873 bytes      45 20 kB         6.986809000         7.4844
172.17.0.2:53366           <-> 172.217.118.4:443               21 9488 bytes      21 5016 bytes      42 14 kB         7.895629000         6.5727
172.17.0.2:47818           <-> 172.217.116.4:443               19 9275 bytes      21 4984 bytes      40 14 kB         2.764123000        11.6191
172.17.0.2:47896           <-> 142.250.69.170:443              18 10 kB          16 3698 bytes      34 14 kB         2.771985000        11.6064
172.17.0.2:40406           <-> 192.179.26.139:443              14 9546 bytes      17 3758 bytes      31 13 kB         1.845001000        12.5433
172.17.0.2:50544           <-> 192.178.163.84:443              14 8847 bytes      16 3696 bytes      30 12 kB         6.986673000         7.4880
172.17.0.2:43476           <-> 142.250.69.170:443              15 10 kB          15 3562 bytes      30 13 kB         7.905521000         6.5601
127.0.0.1:42852            <-> 127.0.0.1:8000                  16 481 kB         13 1452 bytes      29 482 kB        2.700143000         0.0078
172.17.0.2:58750           <-> 192.179.26.138:443              14 9481 bytes      15 3550 bytes      29 13 kB         6.986714000         7.4877
127.0.0.1:44186            <-> 127.0.0.1:8000                  16 481 kB         13 1452 bytes      29 482 kB        7.829790000         0.0077
172.17.0.2:51852           <-> 172.217.115.4:443               14 8474 bytes      14 4509 bytes      28 12 kB        11.720571000         2.6583
172.17.0.2:38470           <-> 192.178.163.84:443              12 8705 bytes      15 3688 bytes      27 12 kB         1.844960000        12.5433
172.17.0.2:52302           <-> 51.81.93.109:443                14 4224 bytes      12 5152 bytes      26 9376 bytes     0.000000000        11.5393
172.17.0.2:55100           <-> 34.104.35.123:80                 9 15 kB          11 1142 bytes      20 16 kB         1.891617000        12.5051
```

### Files

[web-max.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/web-max.tar.gz) (24.0 MB: pcap, TLS keys, decoded and hex packets) · [console-A.log](web-max/console-A.log) · [console-B.log](web-max/console-B.log) · [layers-A.jsonl](web-max/layers-A.jsonl) · [layers-B.jsonl](web-max/layers-B.jsonl) · [result.json](web-max/result.json)

<a href="web-max/1-invitation-A.png"><img src="web-max/1-invitation-A.png" width="240" alt="1-invitation-A"></a> <a href="web-max/3-refused-A.png"><img src="web-max/3-refused-A.png" width="240" alt="3-refused-A"></a> <a href="web-max/9-end-A.png"><img src="web-max/9-end-A.png" width="240" alt="9-end-A"></a> <a href="web-max/9-end-B.png"><img src="web-max/9-end-B.png" width="240" alt="9-end-B"></a>

## web-private
| Check | Result |
|---|---|
| invitation created | yes |
| peers connected | yes |
| both sides use a relay | yes |
| message A to B | yes |
| file A to B (same SHA-256) | yes |
| file B to A (same SHA-256) | yes |
| no STUN server is looked up | yes |
| test message never appears in clear on the network | yes |

### Public destinations

| Address | Protocol | Port | Packets sent | Bytes | Tor relay |
|---|---|---|---|---|---|
| 62.210.205.50 | UDP | 3478 | 484 | 212156 | no |
| 51.158.147.206 | TCP | 3478 | 305 | 37824 | no |
| 172.217.134.198 | UDP | 443 | 170 | 21986 | no |
| 192.178.163.84 | TCP | 443 | 48 | 12566 | no |
| 49.13.90.136 | TCP | 443 | 40 | 16994 | no |
| 74.125.20.100 | TCP | 443 | 34 | 8952 | no |
| 74.125.20.113 | TCP | 443 | 32 | 8724 | no |
| 142.250.73.138 | TCP | 443 | 29 | 7148 | no |
| 141.94.36.111 | TCP | 443 | 23 | 11752 | yes |
| 34.104.35.123 | TCP | 80 | 22 | 2284 | no |
| 45.158.77.9 | TCP | 9300 | 22 | 9066 | yes |
| 172.253.117.113 | TCP | 443 | 21 | 6840 | no |
| 172.253.117.100 | TCP | 443 | 21 | 6934 | no |
| 172.217.116.4 | TCP | 443 | 20 | 4880 | no |
| 172.217.113.4 | TCP | 443 | 20 | 4848 | no |
| 136.243.3.226 | TCP | 9001 | 18 | 9248 | yes |
| 172.217.134.198 | TCP | 443 | 18 | 5372 | no |
| 172.217.112.4 | TCP | 443 | 14 | 4509 | no |
| 104.21.31.24 | TCP | 443 | 14 | 7519 | no |
| 172.217.119.4 | TCP | 443 | 14 | 4541 | no |
| 51.81.93.109 | TCP | 443 | 13 | 7302 | yes |
| 172.67.174.171 | TCP | 443 | 13 | 6439 | no |
| 142.251.155.14 | TCP | 80 | 9 | 1076 | no |
| 172.217.116.4 | UDP | 443 | 9 | 4492 | no |
| 172.253.117.113 | UDP | 443 | 8 | 4408 | no |
| 142.251.154.14 | TCP | 80 | 8 | 1004 | no |
| 172.217.113.4 | UDP | 443 | 8 | 4406 | no |
| 172.253.117.100 | UDP | 443 | 8 | 4409 | no |

### Asked through the SOCKS proxy

_None._

### DNS queries

| Name | Server | Count |
|---|---|---|
| free.expressturn.com | 10.0.0.2 | 16 |
| clients2.google.com | 10.0.0.2 | 4 |
| redirector.gvt1.com | 10.0.0.2 | 4 |
| accounts.google.com | 10.0.0.2 | 4 |
| update.googleapis.com | 10.0.0.2 | 4 |
| rr1---sn-n4v7snls.gvt1.com | 10.0.0.2 | 4 |
| edgedl.me.gvt1.com | 10.0.0.2 | 4 |
| content-autofill.googleapis.com | 10.0.0.2 | 4 |
| translate.googleapis.com | 10.0.0.2 | 4 |
| optimizationguide-pa.googleapis.com | 10.0.0.2 | 4 |
| tracker.webtorrent.dev | 10.0.0.2 | 4 |
| tracker.openwebtorrent.com | 10.0.0.2 | 4 |
| tracker.btorrent.xyz | 10.0.0.2 | 4 |

<details><summary>The test message, layer by layer (device A)</summary>

**crypto-worker (room layer)**, in:

```
{"id":17,"op":"encrypt","roomId":"sala-cdctv4","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-cdctv4","data":{"t":"text","id":"66b5b0bb-abb6-45c8-9d3c-dcd5bc46d7e2","text":"KYANITE-MARKER-web-private","ts":1798868500321,"nickname":"Anónimo"},"strong":false}}
```

**crypto-worker (room layer)**, out:

```
{"id":17,"result":{"hex":"b801553babff2109dfb32cf889ed76d2754542ebfe845716b7006756cc14db2eaef3c11af5cdcb6658b83781ead12fc6741389f6c8b8a81ea0538569beffaefcaad6e612496988b1e5363089cb81796725533517135c74d5319f84962e847a3192fb917ee6904c2323ea766d6dd379673ab0404f5a0bfc6cc91e983deef41f5450350e7749ccc66e3eeb544cf0a0f90a30ccae69a58f3005d17aa1a4887609e46f49017fc6","length":165}}
```

**webrtc-datachannel (inside DTLS)**, send:

```
6d7367000000000000000000000dffe3f1a594366b10ef801cf4783f3db0f587c4015e201082ce83513d940861dd15e5d13201cbc6a4029940cfdd6b8f0a149528af03b12bbedd29c8d475d8baffcb761782b639518141206fc42091a06f801f7df0ecd0e51e4fd44e9d7b13afc682c93fb59231a877f4c6523a5ebad671c4d751f5a072800a49e2ba688b24047d9a0fa0578f6ec7b40599ea2361ed2a725d545bbc92565c01aee37e579b0e7ab4d340d6c489492b9c2c21fbbc49786c043836499d256506a65cf95cabfad32eca1bce
```

**webrtc-datachannel (inside DTLS)**, receive:

```
6374726c0000000000000000050dff01f35d7ef897a5755c172e94c8121a095c47cfe54b1aa28ed1b7a9bfcfe75e6908b0518bd7dc7343294548d40ac8dbcc746fcac705cdf29888260d2fb7cf907d8c70c431bd1310ceadf03cb1cffb239ac2f9f2fd9e6f35d3eeb2232139c45ad9ee7b0b5c4c0c96787d7aaee7159ed5641c8de5dd
```

**crypto-worker (room layer)**, in:

```
{"id":18,"op":"decrypt","roomId":"sala-cdctv4","payload":{"password":"(test password)","salt":"p2p-chat-v1:sala-cdctv4","box":{"hex":"d6e00331edc6de4964be51b59431af8ed770480f7921499c6c58bde6bd67bc4f2afde8cc87a302ae78a5e517b777638e49050cd366bae2bfb6a01f2cdb6f50185f219d5bf7c81acf9728bfb01a585f0ca80539197628eb","length":87},"strong":false}}
```

</details>

Largest TCP conversations (loopback included):

```
172.17.0.2:33444           <-> 51.158.147.206:3478             23 2648 bytes      27 5240 bytes      50 7888 bytes    13.614929000         2.0028
172.17.0.2:33430           <-> 51.158.147.206:3478             23 2596 bytes      26 5060 bytes      49 7656 bytes    13.131337000        28.2280
45.158.77.9:9300           <-> 172.17.0.2:36182                22 9066 bytes      25 9304 bytes      47 18 kB         1.605574000        36.9385
172.17.0.2:40842           <-> 172.253.117.100:443             25 13 kB          21 6934 bytes      46 20 kB         6.315557000        34.9881
172.17.0.2:48854           <-> 141.94.36.111:443               23 9674 bytes      23 11 kB          46 21 kB         7.330304000        32.7600
172.17.0.2:60684           <-> 172.253.117.113:443             21 13 kB          21 6840 bytes      42 20 kB         1.195915000        40.0235
172.17.0.2:34444           <-> 172.217.116.4:443               19 9431 bytes      20 4880 bytes      39 14 kB         2.094078000        39.1230
172.17.0.2:32778           <-> 172.217.113.4:443               19 9186 bytes      20 4848 bytes      39 14 kB         7.213516000        34.0884
172.17.0.2:33358           <-> 51.158.147.206:3478             18 3668 bytes      21 2584 bytes      39 6252 bytes    12.912020000         2.5576
172.17.0.2:54528           <-> 136.243.3.226:9001              20 7872 bytes      18 9248 bytes      38 17 kB         0.000000000        40.1257
172.17.0.2:34402           <-> 49.13.90.136:443                16 8750 bytes      21 9242 bytes      37 17 kB        11.776639000        29.6011
172.17.0.2:33418           <-> 51.158.147.206:3478             19 2228 bytes      18 2552 bytes      37 4780 bytes    13.130584000        28.2285
172.17.0.2:33228           <-> 51.158.147.206:3478             16 3604 bytes      20 2504 bytes      36 6108 bytes    12.427573000        29.0178
172.17.0.2:33450           <-> 51.158.147.206:3478             15 1892 bytes      20 2672 bytes      35 4564 bytes    13.615374000         2.0017
172.17.0.2:34418           <-> 49.13.90.136:443                15 8558 bytes      19 7752 bytes      34 16 kB        11.968004000        29.4936
```

### Files

[web-private.tar.gz](https://github.com/StringManolo/KyaniteChat/releases/download/traffic-captures/web-private.tar.gz) (27.1 MB: pcap, TLS keys, decoded and hex packets) · [console-A.log](web-private/console-A.log) · [console-B.log](web-private/console-B.log) · [layers-A.jsonl](web-private/layers-A.jsonl) · [layers-B.jsonl](web-private/layers-B.jsonl) · [result.json](web-private/result.json)

<a href="web-private/1-invitation-A.png"><img src="web-private/1-invitation-A.png" width="240" alt="1-invitation-A"></a> <a href="web-private/2-paste-B.png"><img src="web-private/2-paste-B.png" width="240" alt="2-paste-B"></a> <a href="web-private/3-connected-A.png"><img src="web-private/3-connected-A.png" width="240" alt="3-connected-A"></a> <a href="web-private/3-connected-B.png"><img src="web-private/3-connected-B.png" width="240" alt="3-connected-B"></a> <a href="web-private/4-after-A.png"><img src="web-private/4-after-A.png" width="240" alt="4-after-A"></a> <a href="web-private/4-after-B.png"><img src="web-private/4-after-B.png" width="240" alt="4-after-B"></a> <a href="web-private/9-end-A.png"><img src="web-private/9-end-A.png" width="240" alt="9-end-A"></a> <a href="web-private/9-end-B.png"><img src="web-private/9-end-B.png" width="240" alt="9-end-B"></a>
