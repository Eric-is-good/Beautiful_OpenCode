# Windows 安装指南

适用：OpenCode Desktop V2（2.2.7+，实测 2.4.2），Windows 10/11。

> **验证状态**：本页流程已在 Windows 11 实机完整跑通（OpenCode Desktop 2.4.2），截图也来自该环境。

## 环境要求

- OpenCode Desktop V2 已安装
- Node.js 18+（`node -v` 可检查）
- Git（用于克隆仓库）

## 安装

```powershell
git clone https://github.com/Eric-is-good/Beautiful_OpenCode.git
cd Beautiful_OpenCode
node install.mjs
```

也可以直接双击 `install.cmd`。

安装器会自动定位：

```text
%LOCALAPPDATA%\Programs\ai.opencode.desktop\resources\opencode-cli.exe
```

如果安装在其它位置，手动指定：

```powershell
$env:OPENCODE_CLI="D:\Apps\OpenCode\resources\opencode-cli.exe"; node install.mjs
```

安装器会：

1. 复制两个本地插件到 `%USERPROFILE%\.config\opencode\plugins\`；
2. 复制壁纸到 `%USERPROFILE%\.config\opencode\wallpapers\`；
3. 安装 `opencode-backdrop` 并把壁纸目录写入 `opencode.json(c)`（修改前自动备份）。

> 配置里的路径使用正斜杠，例如 `C:/Users/你/.config/opencode/wallpapers`。

## 验证

```powershell
node verify.mjs
```

预期：

```text
✓ wallpaper: active (server+gui)
✓ macos-frosted-ui: active (server+gui)
✓ context-studio: active (server+rpc+gui)
```

或直接运行：

```powershell
& "$env:LOCALAPPDATA\Programs\ai.opencode.desktop\resources\opencode-cli.exe" plugin list
& "$env:LOCALAPPDATA\Programs\ai.opencode.desktop\resources\opencode-cli.exe" api plugin.list
```

## 安装后设置

完整说明见 **[配置与使用](configuration.md)**。最短清单：

- 设置 → 外观：深色 + **macOS Frosted Glass**
- 设置 → 偏好设置 → 常规：界面布局「侧边标签页」
- 设置 → 实验：开启「新版时间线」
- 设置 → Wallpapers：选图；画廊为空时点 **Change folder** 选 `C:\Users\<你>\.config\opencode\wallpapers`

快捷键：**Ctrl+Shift+K** 打开掌控台（或 `/studio`），`/wallpaper` 换壁纸。

## 壁纸

仓库自带 7 张，其中 `02-sunset-duet.png` 由作者开源提供。自己的图片放进：

```text
C:\Users\<你>\.config\opencode\wallpapers\
```

支持 PNG / JPEG / WebP / SVG，单张 ≤ 8 MiB，支持子目录。

## 常见问题

**主题列表里没有 macOS Frosted Glass**
设置 → 扩展 → 插件，确认 `macos-frosted-ui` 已启用并点 Reload。

**壁纸画廊是空的**
点 **Change folder**，选上面的壁纸目录。

**改样式后没生效**
关闭再打开右侧「掌控台」标签页；或在 PowerShell 里 `touch` 对应文件（Windows 可用 `(Get-Item file).LastWriteTime = Get-Date`）。

**日志**
`%USERPROFILE%\.local\share\opencode\log\opencode.log`。

**`opencode` 不是内部或外部命令**
正常，CLI 在 App 目录里。用安装器或完整路径即可。

## 更新

```powershell
cd Beautiful_OpenCode
git pull
node install.mjs
```

## 卸载

```powershell
Remove-Item -Recurse -Force "$env:USERPROFILE\.config\opencode\plugins\macos-frosted-ui"
Remove-Item -Recurse -Force "$env:USERPROFILE\.config\opencode\plugins\context-studio"
& "$env:LOCALAPPDATA\Programs\ai.opencode.desktop\resources\opencode-cli.exe" plugin remove 'github:viralcodex/opencode-backdrop#v0.2.0'
```

再从 `opencode.json(c)` 的 `plugins` 中删除对应条目。
