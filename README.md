# 歌词舞台 · Kinetic Lyrics 网页版

把网易云音乐里的歌搬进逐字跳动的歌词动画。基于 Wallpaper Engine 项目 **Kinetic Lyrics**（作者 Il-Kikkinu）的网页改编版。

- 线上地址：<https://music.shiorko.dpdns.org/>
- 演示：`https://music.shiorko.dpdns.org/?url=https://music.163.com/song?id=1901371647`

## 用法

打开首页粘贴网易云链接，或直接访问：

```
https://music.shiorko.dpdns.org/?url=<网易云音乐链接>
```

支持：

- 单曲：`https://music.163.com/song?id=…`、`https://y.music.163.com/m/song?id=…`、`https://music.163.com/#/song?id=…`
- 歌单：`https://music.163.com/playlist?id=…`、`https://y.music.163.com/m/playlist?id=…`

> `?url=` 后面的链接保持原样、不需要 URL 编码（和 biliplayer 的格式一致）。

## 结构

```
public/index.html        页面（原版歌词引擎 + 网页播放器）
functions/api/song.js    GET /api/song?id=     歌曲信息 + 网易云官方歌词（优先 yrc 逐字）
functions/api/playlist.js GET /api/playlist?id= 歌单列表（经 biliplayer 解析）
functions/api/stream.js  GET /api/stream?id=   音频同源代理（经 biliplayer 解析后转发，支持 Range）
dev.js                   本地预览服务器（Bun，复用同一套接口代码）
```

- 音频：`https://biliplayer.91vrchat.com/player/?url=<网易云链接>` 解析得到音频地址；线上通过 `/api/stream` 同源代理播放（避免 https 页面的混合内容，并让 Web Audio 频谱可用）。
- 歌词：网易云音乐官方接口（`music.163.com/api/v3/song/detail` + `/api/song/lyric`），有逐字数据时使用 yrc 时间轴，否则退回 LRC 行时间轴。
- 播放器：播放/暂停、上一首/下一首、进度拖动、音量、播放列表、舞台设置（预设/镜头/版式/背景/歌词偏移/音乐反应）、全屏、分享链接、键盘快捷键（空格、←/→、↑/↓、N/P、M、L、F）。

## 本地开发

```bash
bun dev.js
# http://localhost:8788/
```

## 部署

Cloudflare Pages（Git 关联 GitHub 仓库 `Dank1n9/lyric-stage`，生产分支 `main`）：

- 构建命令：留空
- 构建输出目录：`public`
- 根目录：留空
- 自定义域名：`music.shiorko.dpdns.org`（CNAME → `lyric-stage.pages.dev`）

## 版权与致谢

- 原版 Kinetic Lyrics：Il-Kikkinu
- 网页改编与部署：Shiorko | 希科（<https://copyright.shiorko.dpdns.org>）
- 音乐与歌词版权归各原作者及网易云音乐所有；本站不存储任何音频文件，仅用于个人非商业的歌词可视化展示。
- 联系：shiorko@qq.com

© 2026 Shiorko. All rights reserved.
