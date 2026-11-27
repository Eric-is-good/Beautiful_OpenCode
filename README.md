# Beautiful_OpenCode

给 **OpenCode Desktop V2** 的一套「水晶毛玻璃 + 全窗口壁纸 + AI 上下文掌控台」美化与可观测性插件。

不改 `app.asar`、不破坏应用签名、不影响自动更新，全部通过官方 GUI 插件接口热注入。

> 实测环境：OpenCode Desktop **2.4.2** · Windows 11 / macOS（Apple Silicon & Intel 通用）

---

## 支持平台

| 平台 | 安装方式 | 详细文档 |
| --- | --- | --- |
| macOS | `node install.mjs`（自动定位 App 内 CLI） | [docs/install-macos.md](docs/install-macos.md) |
| Windows | `node install.mjs` 或双击 `install.cmd` | [docs/install-windows.md](docs/install-windows.md) |
| Linux | `./install.sh`（理论可用，未实测） | 参考 macOS 步骤 |

macOS 端按原始操作文档适配，CLI 位于：

```text
/Applications/OpenCode.app/Contents/Resources/opencode-cli
```

Windows 端 CLI 位于：

```text
%LOCALAPPDATA%\Programs\ai.opencode.desktop\resources\opencode-cli.exe
```

---

## 效果一览

- **三栏一体穿透**：壁纸贯穿左侧会话栏、中间对话区、右侧面板，不再是一块块黑色孤岛。
- **轻透水晶质感**：16% 暗纱 + 毛玻璃卡片，壁纸保持明亮通透，而不是被 80% 黑罩压暗。
- **全屏黄金比例**：对话容器 `clamp(820px, 68vw, 1180px)`，并提供 focused / wide 宽度档位。
- **中文排版优化**：1.74 行高、标题与行内代码的淡紫高亮。
- **✦ 上下文掌控台**：把每次请求真实发给模型的 System Prompt、Tools Schema、隐藏注入块、工具 I/O 全部展开，可开关工具、注入会话级规则、一键压缩。
- **窄面板自适应**：窗口模式下面板变窄时徽章自动换行、页签横向滚动，不溢出（≤840px 触发，宽屏全屏不变）。

---

## 组成

| 模块 | 作用 |
| --- | --- |
| `plugins/macos-frosted-ui` | 主题 + 全窗口毛玻璃 CSS + 壁纸同步 |
| `plugins/context-studio` | 服务端上下文钩子 + RPC + 右侧「掌控台」面板 |
| `wallpapers/` | 7 张壁纸：1 张开源动漫图 + 6 张渐变 SVG |
| `opencode-backdrop`（第三方） | 壁纸底座，由安装脚本自动安装 |

---

## 快速开始

前置：OpenCode Desktop V2 已安装，本机有 Node.js 18+。

```bash
git clone https://github.com/Eric-is-good/Beautiful_OpenCode.git
cd Beautiful_OpenCode
node install.mjs
node verify.mjs
```

- **macOS**：安装器自动使用 `/Applications/OpenCode.app/Contents/Resources/opencode-cli`。
- **Windows**：也可以直接双击 `install.cmd`。
- **自定义路径**：

  ```bash
  # macOS / Linux
  OPENCODE_CLI="/path/to/opencode-cli" node install.mjs

  # Windows PowerShell
  $env:OPENCODE_CLI="D:\Apps\OpenCode\resources\opencode-cli.exe"; node install.mjs
  ```

### 安装器做了什么

1. 把两个本地插件复制到 `~/.config/opencode/plugins/`；
2. 把壁纸复制到 `~/.config/opencode/wallpapers/`；
3. 通过 CLI 安装 `opencode-backdrop`，并把壁纸目录写入 `opencode.json(c)`（自动备份原配置）。

`node verify.mjs` 会按原始指南第五部分做健康自检：`plugin list`、`api plugin.list`、本地文件，三项插件必须全部 `active`。

### 手动安装

```bash
# 1. 复制插件与壁纸
mkdir -p ~/.config/opencode/plugins ~/.config/opencode/wallpapers
cp -r plugins/* ~/.config/opencode/plugins/
cp wallpapers/* ~/.config/opencode/wallpapers/

# 2. 安装壁纸底座
opencode plugin add 'github:viralcodex/opencode-backdrop#v0.2.0'
```

然后在 `~/.config/opencode/opencode.json(c)` 的 `plugins` 中加入（保留原有配置）：

```jsonc
{
  "plugins": [
    {
      "package": "github:viralcodex/opencode-backdrop#v0.2.0",
      "options": {
        "folder": "/absolute/path/to/.config/opencode/wallpapers"
      }
    }
  ]
}
```

> Windows 路径写成 `C:/Users/<你>/.config/opencode/wallpapers`（正斜杠）。
>
> 本地插件目录 `~/.config/opencode/plugins/` 会被自动发现，**不需要**再写进 `plugins` 数组。

---

## 安装后设置

| 位置 | 设置 |
| --- | --- |
| 设置 → 外观 | 配色「深色」，主题选 **macOS Frosted Glass**（可缩放 105%） |
| 设置 → 偏好设置 → 常规 | 界面布局选「侧边标签页」 |
| 设置 → 实验 | 开启「新版时间线」 |
| 设置 → Wallpapers | 选一张壁纸；画廊为空时点 **Change folder** 选壁纸目录 |

快捷键：

| 操作 | macOS | Windows |
| --- | --- | --- |
| 打开掌控台 | ⌘⇧K 或 `/studio` | Ctrl+Shift+K 或 `/studio` |
| 换壁纸 | `/wallpaper` | `/wallpaper` |

---

## 掌控台能做什么

- **全景解剖**：按「SP / Tools Schema / 工具输出与注入 / AI 正文与思维链 / 用户输入」五层展示上下文占比。
- **SP & 规则**：逐字查看本次请求的 System Prompt 分段；勾选只读模式、极简回复、先方案后动手等会话级约束，下一轮自动注入，不污染聊天记录。
- **工具闸门**：列出每个工具的 JSON Schema 体积，按需关停，物理禁止调用并节省 Token。
- **轨迹透视**：轮次树 / 1:1 底层 API 电报帧 / Token 刺客榜；标记压缩归档、`/undo` 撤销边界、子代理派生、输出截断、KV 缓存重建、重试与中断。

---

## 壁纸

仓库自带 7 张：

| 文件 | 说明 |
| --- | --- |
| `01-macos-aurora-glass.svg` | 四色极光 |
| `02-sunset-duet.png` | 动漫黄昏双人图，**作者已开源，可随本项目自由使用** |
| `03`–`07` | 紫罗兰 / 青蓝 / 琥珀 / 翡翠 / 石板 五套渐变 |

想用自己的照片：

1. 把图片（PNG / JPEG / WebP / SVG，≤ 8 MiB）放进 `~/.config/opencode/wallpapers/`；
2. 在 **设置 → Wallpapers** 里选择即可，支持子目录与幻灯片。

---

## 目录结构

```text
Beautiful_OpenCode/
├── install.mjs / install.cmd / install.sh
├── verify.mjs               # 跨平台健康自检
├── lib/cli.mjs              # CLI 定位（Windows / macOS / Linux）
├── plugins/
│   ├── macos-frosted-ui/
│   │   ├── index.ts
│   │   └── gui-experimental.cjs
│   └── context-studio/
│       ├── rpc.ts
│       ├── index.ts
│       └── gui-experimental.cjs
├── wallpapers/              # 7 张壁纸
├── examples/
│   └── opencode.plugins.jsonc
└── docs/
    ├── install-macos.md
    ├── install-windows.md
    └── architecture.md      # 实现原理与踩坑记录
```

---

## 注意事项

- 配置必须留在 `~/.config/opencode/`（OpenCode 固定读取），不要把插件目录搬进项目文件夹。
- 掌控台的快照缓存在 `~/.cache/opencode/context-studio/`，不要写进配置目录，否则会触发配置监听器循环重载。
- 本方案不修改 `app.asar`，因此不会破坏签名与自动更新。
- 主题/样式改动保存后由 OpenCode 热加载，无需重启；个别情况重开右侧面板即可。
- 更新项目：`git pull && node install.mjs`。

---

## 致谢

- 壁纸底座：[viralcodex/opencode-backdrop](https://github.com/viralcodex/opencode-backdrop)（MIT）
- 插件接口：`@opencode/plugin/gui` / `@opencode/plugin/rpc`

## License

MIT（`wallpapers/02-sunset-duet.png` 由仓库作者提供并开源，可自由使用）
