# macOS 安装指南

适用：macOS 12+，OpenCode Desktop V2（2.2.7+）。已在 macOS 27.2 + OpenCode Desktop 2.4.2 实机完整跑通安装、校验与卸载。

## 准备

| 依赖 | 检查 | 安装 |
| --- | --- | --- |
| OpenCode Desktop | `ls /Applications/OpenCode.app` | [opencode.ai](https://opencode.ai/download) |
| Node.js 18+ | `node -v` | `brew install node` |
| Git | `git --version` | `xcode-select --install` |

`opencode` 命令不需要在 PATH 里，安装器会直接使用 App 包内的 CLI。

## 安装

```bash
git clone https://github.com/Eric-is-good/Beautiful_OpenCode.git
cd Beautiful_OpenCode
./install.sh
```

`./install.sh` 会先运行 `node install.mjs`，再运行 `node verify.mjs`。只想安装不校验，直接 `node install.mjs`。

安装器分五步，每一步都可以重复执行：

| 步骤 | 做什么 |
| --- | --- |
| 1. Preflight | 检查 Node.js 版本；定位 CLI 并运行 `--version` 确认它能启动 |
| 2. Local plugins | 用仓库版本**整体替换** `~/.config/opencode/plugins/{macos-frosted-ui,context-studio}` |
| 3. Wallpapers | 把 7 张自带壁纸复制到 `~/.config/opencode/wallpapers/`，不动你自己的图片 |
| 4. Wallpaper plugin | `opencode-cli plugin add` 安装 `opencode-backdrop`，再给它写入壁纸目录；改配置前自动备份 |
| 5. Reload | `opencode-cli reload`，让正在运行的 App 直接加载，无需重启 |

CLI 的查找顺序：

1. 环境变量 `OPENCODE_CLI`
2. `/Applications/OpenCode.app/Contents/Resources/opencode-cli`
3. `~/Applications/OpenCode.app/Contents/Resources/opencode-cli`
4. Spotlight 搜索 bundle id `ai.opencode.desktop`（App 放在别处时）
5. PATH 里的 `opencode` / `opencode-cli`

都找不到时手动指定：

```bash
OPENCODE_CLI="/path/to/OpenCode.app/Contents/Resources/opencode-cli" ./install.sh
```

> **为什么不直接改 App？** `OpenCode.app` 开启了 `ElectronAsarIntegrity` 校验，改 `app.asar` 会导致「应用已损坏」且无法自动更新。本项目只走官方 GUI 插件接口，所有文件都在用户目录，不需要 sudo，也不需要关闭 SIP。

## 验证

```bash
node verify.mjs
```

正常输出：

```text
2/3 Plugins
  ✓ wallpaper: active (server+gui)
  ✓ macos-frosted-ui: active (server+gui)
  ✓ context-studio: active (server+rpc+gui)

3/3 Files
  ✓ ~/.config/opencode/plugins/macos-frosted-ui/index.ts
  ✓ ~/.config/opencode/plugins/context-studio/index.ts
  ✓ 7 wallpaper(s) in ~/.config/opencode/wallpapers
  ✓ wallpaper plugin configured in ~/.config/opencode/opencode.jsonc

Result: OK — all three plugins are active.
```

它还会检查 `opencode-backdrop` 是否同时出现在 `opencode.json` 和 `opencode.jsonc` 里（会导致重复加载）。

## 在 App 里完成设置

| 位置 | 设置 |
| --- | --- |
| 设置 → 外观 | 深色 + **macOS Frosted Glass** |
| 设置 → 偏好设置 → 常规 | 界面布局「侧边标签页」 |
| 设置 → 实验 | 开启「新版时间线」 |
| 设置 → Wallpapers | 选一张图（画廊为空时点 **Change folder** 选 `~/.config/opencode/wallpapers`） |

**⌘⇧K** 或 `/studio` 打开掌控台，`/wallpaper` 切换壁纸。完整说明见 [配置与使用](configuration.md)。

## 写入的位置

```text
~/.config/opencode/plugins/macos-frosted-ui/    主题与毛玻璃样式
~/.config/opencode/plugins/context-studio/      掌控台
~/.config/opencode/wallpapers/                  壁纸
~/.config/opencode/opencode.json(c)             opencode-backdrop 条目（改前备份为 .bak-<时间戳>）
~/.cache/opencode/context-studio/               掌控台快照缓存
```

## 更新

```bash
cd Beautiful_OpenCode
git pull
./install.sh
```

## 卸载

```bash
./install.sh --uninstall           # 或 node uninstall.mjs
./install.sh --uninstall --purge   # 同时删除掌控台缓存
```

卸载会删除两个本地插件、移除 `opencode-backdrop` 条目、删除自带的 7 张壁纸；壁纸目录里你自己的图片会保留。之后在 设置 → 外观 换回内置主题即可。

## 常见问题

**`opencode-cli failed to start` / 系统提示无法打开**
从 Finder 打开一次 OpenCode.app，让 Gatekeeper 放行；或在「系统设置 → 隐私与安全性」点「仍要打开」，然后重新运行安装器。

**`Node.js 18+ is required`**
`brew install node`，或从 [nodejs.org](https://nodejs.org) 安装。

**主题列表里没有 macOS Frosted Glass**
先跑 `node verify.mjs`；若插件都是 active，到 设置 → 扩展 → 插件 点一次 Reload，或重启 App。

**掌控台显示「静态就绪」**
它需要先捕获一次真实请求，发一条消息后即变为「实时电报已同步」。

**`reload` 报 `DirectoryNotFoundError`**
OpenCode 的项目列表里有已删除的目录。在 App 里移除该项目，或执行 `opencode-cli service restart`。安装本身不受影响，重启 App 即可生效。

**看日志**
`~/.local/share/opencode/log/opencode.log`，搜索 `context-studio` 或 `frosted`。

**改了插件源码想热更新**

```bash
touch ~/.config/opencode/plugins/macos-frosted-ui/index.ts
touch ~/.config/opencode/plugins/context-studio/index.ts
```

注意：`./install.sh` 会用仓库版本覆盖这两个目录，长期修改请改仓库里的 `plugins/` 再重新安装。
