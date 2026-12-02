<div align="center">

# obsidian-prism-for-codex

**为 macOS 上的 Codex 桌面应用带来 Obsidian Prism 的主题、动效和用量可视化。**

macOS Universal · Apple Silicon / Intel · GPL-3.0-only · v0.2.1

[English](README.en.md) · [版本标签](https://github.com/huan646943/obsidian-prism-for-codex/tags) · [安装与排查](docs/codex-macos.md) · [设置兼容表](docs/codex-settings-parity.md)

</div>

## 功能

### 首页 Studio

在首页查看本机会话、常用模型、近期活跃度和可用配额。新建对话前即可看到字符波纹和像素宠物。

| Obsidian 深空 | 白昼冷晶 |
| :---: | :---: |
| [![Obsidian 深空首页，显示使用概览与活跃度热力图](assets/codex/native/home-obsidian.png)](assets/codex/native/home-obsidian.png) | [![白昼冷晶首页，显示使用概览与活跃度热力图](assets/codex/native/home-light.png)](assets/codex/native/home-light.png) |

<details>
<summary>暖色深色首页</summary>

[![暖色极光与字符波纹下的首页使用概览](assets/codex/native/home-warm.png)](assets/codex/native/home-warm.png)

</details>

### 深浅主题与输入框

对话页支持深浅主题、底部极光、随鼠标变化的输入框边缘和主题光标。像素宠物会随输入框与统计卡状态变化。在 Retina 屏上保持相同的显示尺寸。

| 深色 · 回答中 | 浅色 · 回答中 |
| :---: | :---: |
| [![深色对话中的彩色输入框边缘、停止圆环和像素宠物](assets/codex/native/conversation-dark.png)](assets/codex/native/conversation-dark.png) | [![浅色对话中的底部极光、停止圆环和像素宠物](assets/codex/native/conversation-light.png)](assets/codex/native/conversation-light.png) |

### 用量统计与推理强度

模型左边保留缓存百分比与上下文圆环，点击任一入口可查看同一张统计卡。卡内显示水位、模型、5 小时及每周配额、缓存和可用的速度数据。宿主未提供的数值显示为破折号。推理强度滑块的动画随选中档位变化。

[![展开的用量统计卡，显示上下文水位、当前模型、周配额和缓存](assets/codex/native/usage-popover.png)](assets/codex/native/usage-popover.png)

### Prism 设置

点侧栏额度图标上方的棱镜按钮，打开设置。配色、光效强度、性能模式和宠物可分别调整，设置保存在本机。

**交互 → 打字动效** 默认使用微光，也可选彩虹、星光、烟花或关闭。已保存的动效选择会保留。

| 深色设置 | 浅色设置 |
| :---: | :---: |
| [![深色 Prism 设置中的场景预设、主题与氛围光选项](assets/codex/native/settings-dark.png)](assets/codex/native/settings-dark.png) | [![浅色 Prism 设置中的场景预设、主题与氛围光选项](assets/codex/native/settings-light.png)](assets/codex/native/settings-light.png) |

### 自定义壁纸

在 **壁纸 → 自定义静态 / 动态背景壁纸** 选择本机图片、MP4 或 WebM，再点 **应用**。透明度、模糊、护眼罩、对话区蒙版和铺满方式可即时调整。视频在首页和对话页静音循环，启用系统减少动态效果时暂停，也可设置失焦暂停。壁纸文件保存在当前 Codex 配置目录对应的本机浏览器存储中。

**从壁纸图片取色** 会将图片里的主色用到界面强调色，并适配深浅主题。**Prism 设置 → 外观 → 覆盖全窗** 可把当前主题扩展到侧栏和窗口背景。使用图片或视频时，壁纸也会延伸到侧栏。

[![应用本地壁纸后，背景位于消息与输入框下方的实际对话界面](assets/codex/native/wallpaper-conversation.png)](assets/codex/native/wallpaper-conversation.png)

## macOS 安装

安装包支持 Apple Silicon 和 Intel，需要 macOS 13 或更新版本及 Codex 桌面应用。直接用 DMG 安装无需 Node.js 或 Xcode。

1. 打开 `Prism-for-Codex-macOS-universal.dmg`，双击 **Prism for Codex**。
2. 点击 **安装并启动**。安装器会复制到应用程序目录、启用后台服务并打开 Codex。如果 Codex 已在运行，请先保存草稿并退出。
3. 安装后可以弹出 DMG。以后从应用程序里的 **Prism for Codex** 打开，或在同一安装器里选择 **卸载** 来停用 Prism。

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
