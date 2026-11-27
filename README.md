# Beautiful_OpenCode

给 **OpenCode Desktop V2** 的一套「水晶毛玻璃 + 全窗口壁纸 + AI 上下文掌控台」美化与可观测性插件。

不改 `app.asar`、不破坏应用签名、不影响自动更新，全部通过官方 GUI 插件接口热注入。

> 实测环境：OpenCode Desktop **2.4.2**（Windows / macOS / Linux 通用）

---

## 效果一览

- **三栏一体穿透**：壁纸贯穿左侧会话栏、中间对话区、右侧面板，不再是一块块黑色孤岛。
- **轻透水晶质感**：16% 暗纱 + 毛玻璃卡片，壁纸保持明亮通透，而不是被 80% 黑罩压暗。
- **全屏黄金比例**：对话容器 `clamp(820px, 68vw, 1180px)`，并提供 focused / wide 宽度档位。
- **中文排版优化**：1.74 行高、标题与行内代码的淡紫高亮。
- **✦ 上下文掌控台**：把每次请求真实发给模型的 System Prompt、Tools Schema、隐藏注入块、工具 I/O 全部展开，可开关工具、注入会话级规则、一键压缩。

---

## 组成

| 模块 | 作用 |
| --- | --- |
| `plugins/macos-frosted-ui` | 主题 + 全窗口毛玻璃 CSS + 壁纸同步 |
| `plugins/context-studio` | 服务端上下文钩子 + RPC + 右侧「掌控台」面板 |
| `wallpapers/*.svg` | 6 张渐变壁纸（四色极光 + 5 套配色） |
| `opencode-backdrop`（第三方） | 壁纸底座，由安装脚本自动安装 |

---

## 一键安装

前置：已安装 OpenCode Desktop V2（自带 `opencode-cli`），本机有 Node.js 18+。

```bash
git clone https://github.com/Eric-is-good/Beautiful_OpenCode.git
cd Beautiful_OpenCode
node install.mjs
```

Windows 也可以直接双击 `install.cmd`。

安装脚本会：

1. 把两个本地插件复制到 `~/.config/opencode/plugins/`；
2. 把壁纸复制到 `~/.config/opencode/wallpapers/`；
3. 通过 CLI 安装 `opencode-backdrop`，并把壁纸目录写入 `opencode.json(c)`（自动备份原配置）。

自定义配置目录：

```bash
OPENCODE_CONFIG_DIR=/path/to/opencode node install.mjs
```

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

本地插件目录 `~/.config/opencode/plugins/` 会被自动发现，**不需要**再写进 `plugins` 数组。

---

## 安装后设置

| 位置 | 设置 |
| --- | --- |
| 设置 → 外观 | 配色「深色」，主题选 **macOS Frosted Glass**（可缩放 105%） |
| 设置 → 偏好设置 → 常规 | 界面布局选「侧边标签页」 |
| 设置 → 实验 | 开启「新版时间线」 |
| 设置 → Wallpapers | 选一张壁纸；画廊为空时点 **Change folder** 选壁纸目录 |

- 打开掌控台：**Ctrl+Shift+K**（macOS 为 ⌘⇧K），或在聊天框输入 `/studio`。
- 换壁纸：`/wallpaper`。

---

## 掌控台能做什么

- **全景解剖**：按「SP / Tools Schema / 工具输出与注入 / AI 正文与思维链 / 用户输入」五层展示上下文占比。
- **SP & 规则**：逐字查看本次请求的 System Prompt 分段；勾选只读模式、极简回复、先方案后动手等会话级约束，下一轮自动注入，不污染聊天记录。
- **工具闸门**：列出每个工具的 JSON Schema 体积，按需关停，物理禁止调用并节省 Token。
- **轨迹透视**：轮次树 / 1:1 底层 API 电报帧 / Token 刺客榜；标记压缩归档、`/undo` 撤销边界、子代理派生、输出截断、KV 缓存重建、重试与中断。
- **窄面板自适应**：窗口模式下面板变窄时，徽章自动换行、页签横向滚动，不再溢出（≤840px 触发，全屏保持不变）。

---

## 目录结构

```text
Beautiful_OpenCode/
├── install.mjs              # 跨平台安装器
├── install.cmd / install.sh # 双击 / shell 入口
├── plugins/
│   ├── macos-frosted-ui/
│   │   ├── index.ts
│   │   └── gui-experimental.cjs
│   └── context-studio/
│       ├── rpc.ts
│       ├── index.ts
│       └── gui-experimental.cjs
├── wallpapers/              # 6 张 SVG 渐变壁纸
├── examples/
│   └── opencode.plugins.jsonc
└── docs/
    └── architecture.md      # 实现原理与踩坑记录
```

---

## 壁纸说明

仓库只附带自制渐变 SVG，**不包含任何个人收藏图片**。想用自己的照片：

1. 把图片（PNG / JPEG / WebP / SVG，≤ 8 MiB）放进 `~/.config/opencode/wallpapers/`；
2. 在 **设置 → Wallpapers** 里选择即可，支持子目录与幻灯片。

---

## 卸载

```bash
rm -rf ~/.config/opencode/plugins/macos-frosted-ui
rm -rf ~/.config/opencode/plugins/context-studio
opencode plugin remove 'github:viralcodex/opencode-backdrop#v0.2.0'
```

再删除 `opencode.json(c)` 中对应的 `plugins` 条目即可。主题与面板会随插件卸载消失。

---

## 注意事项

- 配置必须留在 `~/.config/opencode/`（OpenCode 固定读取），不要把插件目录搬进项目文件夹。
- 掌控台的快照缓存在 `~/.cache/opencode/context-studio/`，不要写进配置目录，否则会触发配置监听器循环重载。
- 本方案不修改 `app.asar`，因此不会破坏签名与自动更新。
- 主题/样式改动保存后由 OpenCode 热加载，无需重启；个别情况重开右侧面板即可。

---

## 致谢

- 壁纸底座：[viralcodex/opencode-backdrop](https://github.com/viralcodex/opencode-backdrop)（MIT）
- 插件接口：`@opencode/plugin/gui` / `@opencode/plugin/rpc`

## License

MIT
