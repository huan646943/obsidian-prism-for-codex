<div align="center">

# obsidian-prism-for-codex

**为 macOS 上的 Codex 桌面应用带来 Obsidian Prism 的主题、动效和用量可视化。**

macOS Universal · Apple Silicon / Intel · GPL-3.0-only · v0.2.11

[English](README.en.md) · [版本标签](https://github.com/huan646943/obsidian-prism-for-codex/tags) · [安装与排查](docs/codex-macos.md) · [设置兼容表](docs/codex-settings-parity.md)

<img src="assets/codex/showcase/showcase-v10.webp" width="100%" alt="主题、首页波纹、动态壁纸、双宠四宠和四宠加三蟹、打字光标和用量液面连成一条演示" />

[播放高清 MP4（30 fps）](assets/codex/showcase/showcase-v10.mp4)

</div>

一条演示走完这些效果：四套主题的首页，白昼冷晶、暖白画册和暖岩下的对话，首页点击波纹，两条动态壁纸，然后是双宠、四宠、四宠加三只蟹，四种打字光标，最后用量液面从蓝色升到黄色。

## 主题

深色两套、浅色两套，下面的图都没有动态壁纸。深色在 Codex 深色模式下切换 **Obsidian 深空** 和 **Alabaster 暖岩**。浅色在 Codex 浅色模式下切换 **白昼冷晶** 和 **暖白画册**。

新开的首页使用 Studio 版面，直接看到会话数、Token、常用模型和近期活跃度。输入框外壳、底部光晕和像素宠物跟随当前主题。

<p align="center">
  <img src="assets/codex/showcase/themes.jpg" width="100%" alt="四套主题下的 Codex 首页" />
</p>

浅色对话页是 **白昼冷晶** 和 **暖白画册**。消息落在浅色卡片上，正文和输入框跟着这套表面走。

<p align="center">
  <img src="assets/codex/showcase/conv-light-crystal.jpg" width="49%" alt="白昼冷晶下的对话页" />
  <img src="assets/codex/showcase/conv-light-alabaster.jpg" width="49%" alt="暖白画册下的对话页" />
</p>

正在回答时，输入框是彩虹描边，停止按钮收成圆环，像素宠物停在输入框上。

<p align="center">
  <img src="assets/codex/native/conversation-dark.png" width="48%" alt="深色主题下正在回答" />
  <img src="assets/codex/native/conversation-light.png" width="48%" alt="浅色主题下正在思考" />
</p>

在首页点一下背景，字符从落点铺开。这是首页波纹，和对话里的字符波纹分开。

<p align="center">
  <img src="assets/codex/showcase/home-ripple.jpg" width="100%" alt="首页点击后的字符波纹" />
</p>

## 动态壁纸

壁纸单独开关。在 **壁纸 → 自定义静态 / 动态背景壁纸** 选择本机图片、MP4 或 WebM。视频在首页和对话页静音循环，透明度、模糊、护眼遮罩、对话区蒙版和铺满方式可以当场调整。窗口失焦、系统减弱动效，或省电档下正在回答时，视频会暂停。

下面两段是两个主题下的录屏。首页是 **Alabaster 暖岩**。GitHub 页面播放的是动图，原始文件是 [wallpaper-home.mp4](assets/codex/showcase/wallpaper-home.mp4)。

<p align="center">
  <img src="assets/codex/showcase/wallpaper-home.gif" width="100%" alt="首页动态壁纸录屏" />
</p>

对话页的壁纸留在消息和输入框后面，侧栏也会铺上。下面这段是 **Obsidian 深空 / 极夜琉纱** 下正在播放的录屏。GitHub 页面播放的是动图，原始文件是 [wallpaper-conversation.mp4](assets/codex/showcase/wallpaper-conversation.mp4)。

<p align="center">
  <img src="assets/codex/showcase/wallpaper-conversation.gif" width="100%" alt="对话页动态壁纸录屏" />
</p>

## 打字动效

**交互 → 打字动效** 和对话页字符波纹是两套效果。打字时粒子从光标旁散开。下面四段是实机输入时录的：微光、彩虹、星光、烟花。

<p align="center">
  <img src="assets/codex/showcase/typing-glow.gif" width="48%" alt="微光：输入时在光标旁升起少量光点" />
  <img src="assets/codex/showcase/typing-rainbow.gif" width="48%" alt="彩虹：输入时在光标旁散开彩色粒子" />
</p>
<p align="center">
  <img src="assets/codex/showcase/typing-stars.gif" width="48%" alt="星光：输入时在光标旁散开星形粒子" />
  <img src="assets/codex/showcase/typing-fireworks.gif" width="48%" alt="烟花：输入时在光标旁爆开一圈粒子" />
</p>

## 用量

点开输入框旁的上下文圆环。下面是 Obsidian 深空下的同一张卡：刚开始水位是蓝色，快满时变成黄色，瓶子和进度条一起拉到顶。5 小时和每周配额、缓存命中也在这张卡上。宿主没有给出的数字显示为破折号。

<p align="center">
  <img src="assets/codex/showcase/context-low.png" width="48%" alt="上下文刚开始，水位是蓝色" />
  <img src="assets/codex/showcase/context-high.png" width="48%" alt="上下文快满，水位变成黄色" />
</p>

## macOS 安装

安装包支持 Apple Silicon 和 Intel，需要 macOS 13 或更新版本及 Codex 桌面应用。直接用 DMG 安装无需 Node.js 或 Xcode。

1. 打开 `Prism-for-Codex-macOS-universal.dmg`，双击 **Prism for Codex**。
2. 点击 **安装并启动**。安装器会复制到应用程序目录、启用后台服务并打开 Codex。如果 Codex 已在运行，请先保存草稿并退出。
3. 安装后可以弹出 DMG。以后从应用程序打开 **Prism for Codex**。在启动器选择 **卸载** 会移除 Prism 启动器、后台服务和更新缓存，可选择是否保留 Prism 设置和已导入壁纸。Codex 的会话和设置会保留。

### 从源码构建

构建需要 Node.js 22 或更新版本与 Xcode Command Line Tools。生成的通用 DMG 使用临时签名。

```sh
git clone https://github.com/huan646943/obsidian-prism-for-codex.git
cd obsidian-prism-for-codex
node scripts/build-codex-macos.mjs
open dist/codex-macos/Prism-for-Codex-macOS-universal.dmg
```

## 本地运行与版本

Prism 通过当前 macOS 用户的 LaunchAgent 和本机回环 CDP 连接加载界面。安装器使用当前 Codex 资料目录，原生模型选择、发送和权限提示仍由 Codex 处理。用量数据来自本机会话日志，渲染桥接无需向外部服务发送这些数据。Codex 更新后，界面锚点可能需要适配。

Codex 版从 **0.1.0** 独立计版本。构建和设置面板读取 [Codex 版本清单](installer/macos/Codex/codex-package.json)，Git 标签使用 `codex-v<版本>`。

## 上游和许可证

本项目是 RMvdesi 及贡献者的 Obsidian Prism 的独立 Codex 移植版，基于上游 `v1.0.9-beta.2`（`bf64fdc`）。移植修改于 2026-12-01，涵盖 Codex 适配、设置与动效、macOS 安装器及测试。本项目独立维护，与 OpenAI、Google 或上游维护者没有官方关系。 [上游源码基线](https://github.com/RMvdesi/obsidian-prism/tree/bf64fdc9ced2e485b60816e334601a565e1e144b) · [原版 Antigravity 文档](https://github.com/RMvdesi/obsidian-prism)

本移植以 **GPL-3.0-only** 发布。每份 DMG 内的 `Prism-for-Codex-source.zip` 提供与安装包对应的源码、构建脚本及许可文件。 [许可证](LICENSE) · [上游及移植署名](NOTICE) · [第三方许可](THIRD_PARTY_NOTICES.md)
