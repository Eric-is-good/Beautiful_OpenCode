# macOS 安装指南

适用：OpenCode Desktop V2（2.2.7+；当前仓库在 Windows 上验证的版本为 2.4.2），macOS 12 及以上。

> **验证状态**：本页依据 macOS 端 Agent 调试产出的原始操作文档适配，安装器的 macOS 路径与命令**尚未在 Mac 实机上复验**；本仓库实际完成部署、截图与校验的平台是 Windows 11。macOS 上如遇路径或权限差异，请附日志提 Issue。

## 为什么这样装是安全的

macOS 版 `/Applications/OpenCode.app` 启用了 `ElectronAsarIntegrity` SHA256 校验。解包修改 `app.asar` 里的 CSS 会导致：

- 应用签名失效，提示「应用已损坏」；
- 自动更新失败。

本项目全部通过官方 GUI 插件接口注入，只写用户目录，**不需要 sudo，也不需要关闭 SIP**：

```text
~/.config/opencode/plugins/          # 本地插件（自动发现）
~/.config/opencode/wallpapers/       # 壁纸
~/.cache/opencode/context-studio/    # 掌控台快照缓存
```

## 环境要求

- macOS 12+
- OpenCode Desktop V2 已安装（CLI 在 App 包内）
- Node.js 18+（`node -v` 可检查）

## 安装

```bash
git clone https://github.com/Eric-is-good/Beautiful_OpenCode.git
cd Beautiful_OpenCode
node install.mjs
```

安装器会自动找到：

```text
/Applications/OpenCode.app/Contents/Resources/opencode-cli
```

如果 App 不在 `/Applications`（例如放在 `~/Applications`），安装器也会尝试该路径；仍找不到时手动指定：

```bash
OPENCODE_CLI="/你的路径/OpenCode.app/Contents/Resources/opencode-cli" node install.mjs
```

安装器会：

1. 复制两个本地插件到 `~/.config/opencode/plugins/`；
2. 复制壁纸到 `~/.config/opencode/wallpapers/`；
3. 安装 `opencode-backdrop` 并把壁纸目录写入 `opencode.json(c)`（修改前自动备份）。

> 如果系统提示无法打开 `opencode-cli`，到「系统设置 → 隐私与安全性」点「仍要打开」一次即可。它来自已签名的 App 包。

## 验证

```bash
node verify.mjs
```

预期输出三项全部 `active`：

```text
✓ wallpaper: active (server+gui)
✓ macos-frosted-ui: active (server+gui)
✓ context-studio: active (server+rpc+gui)
```

也可以直接跑原始命令：

```bash
/Applications/OpenCode.app/Contents/Resources/opencode-cli plugin list
/Applications/OpenCode.app/Contents/Resources/opencode-cli api plugin.list
```

## 安装后设置

完整说明见 **[配置与使用](configuration.md)**。最短清单：

- 设置 → 外观：深色 + **macOS Frosted Glass**
- 设置 → 偏好设置 → 常规：界面布局「侧边标签页」
- 设置 → 实验：开启「新版时间线」
- 设置 → Wallpapers：选图；画廊为空时点 **Change folder** 选 `~/.config/opencode/wallpapers`

快捷键：**⌘⇧K** 打开掌控台（或 `/studio`），`/wallpaper` 换壁纸。

## 壁纸

仓库自带 7 张：

- `02-sunset-duet.png`：作者提供并开源，可随本项目自由使用
- `01`、`03`–`07`：自制渐变 SVG

想用自己的照片，放进 `~/.config/opencode/wallpapers/` 即可（PNG / JPEG / WebP / SVG，≤ 8 MiB，支持子目录）。

## 热更新

改插件源码后无需重启 App：

```bash
touch ~/.config/opencode/plugins/macos-frosted-ui/index.ts
touch ~/.config/opencode/plugins/context-studio/index.ts
```

主题与样式由 OpenCode 监听并热加载。如果右侧面板没刷新，关闭再打开「掌控台」标签页。

## 常见问题

**主题列表里没有 macOS Frosted Glass**
设置 → 扩展 → 插件，确认 `macos-frosted-ui` 已启用；点一次 Reload。

**壁纸画廊是空的**
点 **Change folder**，选择 `/Users/<你>/.config/opencode/wallpapers`。

**掌控台显示「静态就绪」**
它需要先捕获一次真实请求：发一条消息后即变为「实时电报已同步」。

**想看日志**
`~/.local/share/opencode/log/opencode.log`，搜索 `context-studio` 或 `frosted`。

**`opencode: command not found`**
这是正常的，CLI 在 App 包内。用安装器或上面的完整路径即可。

## 更新

```bash
cd Beautiful_OpenCode
git pull
node install.mjs
```

## 卸载

```bash
rm -rf ~/.config/opencode/plugins/macos-frosted-ui
rm -rf ~/.config/opencode/plugins/context-studio
/Applications/OpenCode.app/Contents/Resources/opencode-cli plugin remove \
  'github:viralcodex/opencode-backdrop#v0.2.0'
```

再从 `~/.config/opencode/opencode.json(c)` 的 `plugins` 中删掉对应条目。
