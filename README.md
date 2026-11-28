<div align="center">

# Beautiful_OpenCode

**把 OpenCode Desktop 变成一块会呼吸的水晶工作台。**

全窗口壁纸 · 水晶毛玻璃 · 协议级上下文掌控台

[macOS 安装](docs/install-macos.md) · [Windows 安装](docs/install-windows.md) · [配置与使用](docs/configuration.md) · [实现原理](docs/architecture.md)

<img src="docs/images/hero.jpg" alt="Beautiful_OpenCode 主界面：全窗口壁纸、毛玻璃对话与右侧掌控台" width="100%">

</div>

## 一眼看到的变化

- **壁纸铺满整个窗口**：会话栏、对话区、右侧面板共用一张画布，只盖 16% 的轻纱（原版是 80% 黑罩），颜色通透、层次清楚。
- **对话变成悬浮水晶卡片**：AI 回复、代码块、消息气泡、输入框全部毛玻璃化，全屏也不空旷。
- **右侧多了「✦ 掌控台」**：System Prompt、Tools Schema、隐藏注入块、工具 I/O、压缩与撤销边界，逐层展开看。
- **窄窗口也不挤**：面板变窄时徽章自动换行、页签横向滚动，全屏布局不受影响。
- **不碰 App 本体**：不改 `app.asar`、不需要 sudo，签名和自动更新照常；所有改动都在 `~/.config/opencode/`，一条命令即可卸载。

## 快速开始

需要 OpenCode Desktop V2（2.2.7+）和 Node.js 18+。

**macOS**

```bash
brew install node            # 已有 Node.js 可跳过
git clone https://github.com/Eric-is-good/Beautiful_OpenCode.git
cd Beautiful_OpenCode
./install.sh                 # 安装 + 健康检查
```

**Windows**

```powershell
git clone https://github.com/Eric-is-good/Beautiful_OpenCode.git
cd Beautiful_OpenCode
node install.mjs; node verify.mjs   # 或双击 install.cmd
```

装完在 App 里把主题切到 **macOS Frosted Glass**、在 Wallpapers 里选一张图，按 **⌘⇧K / Ctrl+Shift+K** 打开掌控台。详细步骤见 [macOS 安装](docs/install-macos.md) / [Windows 安装](docs/install-windows.md)。

| 平台 | 状态 |
| --- | --- |
| macOS | ✅ 安装、校验、卸载已在实机跑通（macOS 27.2 · OpenCode Desktop 2.4.2） |
| Windows 11 | ✅ 实机部署并截图（OpenCode Desktop 2.4.2）；本页截图来自 Windows |
| Linux | ⚠️ 安装器包含 Linux 路径，未实测 |

---

## ✦ 掌控台：把上下文黑盒打开

右侧分栏置顶的「✦ 掌控台」（`Ctrl/⌘ + Shift + K`，或输入 `/studio`）会把每次请求**真实发给模型**的内容拆开给你看。

> 下面截图按 480px 展示，点击任意一张可查看完整长图。

### 全景解剖

<p align="center"><a href="docs/images/full/panel-anatomy.jpg"><img src="docs/images/shot-anatomy.jpg" alt="全景解剖：五层上下文占比与 KPI" width="480"></a></p>

按五层拆分上下文占比，并给出四个关键指标：

- 活跃窗口总词元、SP + 工具固定底座、KV 缓存命中率、对话轮次 / 底层帧数
- 自动识别压缩检查点、`/undo` 撤销边界、技能按需注入、工具输出截断落盘
- 一眼看出「谁在吃掉上下文」：System Prompt、Schema、工具返回，还是思维链

### SP & 规则

<p align="center"><a href="docs/images/full/panel-sp.jpg"><img src="docs/images/shot-sp.jpg" alt="SP 与规则：逐字查看真实系统提示词" width="480"></a></p>

- 逐字查看本次请求拼装的 System Prompt（核心底座 / AGENTS.md / 环境 / 技能目录）
- 四个会话级开关：只读安全、极简高密度、先方案再动手、深度原理解析
- 自定义 System Prompt，可只作用于当前会话，也可设为全局默认
- 规则在下一轮请求时注入，**不污染聊天记录**

### 工具闸门

<p align="center"><a href="docs/images/full/panel-tools.jpg"><img src="docs/images/shot-tools.jpg" alt="工具闸门：按 Token 体积管理工具 Schema" width="480"></a></p>

- 每个工具都会发送完整 JSON Schema，这里按体积排序展示
- 关掉即从 `event.tools` 中移除，模型**物理上无法调用**，同时省下 Token
- 只读模式会自动屏蔽 `edit` / `write` / `patch`

### 轨迹透视 · 轮次树

<p align="center"><a href="docs/images/full/panel-trajectory.jpg"><img src="docs/images/shot-trajectory.jpg" alt="轨迹透视：轮次树与 Token 热力" width="480"></a></p>

- 按人类对话轮次聚合：推理步数、工具次数、改文件数、耗时、Token 增量
- 标记压缩归档、已撤销、子代理派生、截断、重试、中断、缓存重建
- 点击任意轮次展开每一步的入参、返回内容与原始 JSON

### 轨迹透视 · 底层电报帧

<p align="center"><a href="docs/images/full/panel-wire.jpg"><img src="docs/images/shot-wire.jpg" alt="底层电报帧：1:1 的模型 API 消息帧" width="480"></a></p>

- 1:1 列出真实发给模型 API 的 `messages[]` 协议帧
- 标出隐藏注入块（`<EPHEMERAL_MESSAGE>` / `<system-update>` / `<skill_content>`）
- 工具调用帧与工具返回帧分开呈现，多模态图片、技能手册一眼可见

### 轨迹透视 · 刺客榜 & 事件流

<p align="center"><a href="docs/images/full/panel-events.jpg"><img src="docs/images/shot-events.jpg" alt="Token 刺客榜：按体积排序定位膨胀源" width="480"></a></p>

- 按 Token 体积排序，快速定位「Token 刺客」
- 可按改过文件、状态/技能/压缩、截断/重试/异常筛选
- 适合长会话排查：到底是哪一步把上下文撑爆了

---

## 壁纸

<p align="center"><a href="docs/images/wallpapers-gallery-v2.jpg"><img src="docs/images/wallpapers-gallery-v2.jpg" alt="设置中的壁纸画廊" width="600"></a></p>

仓库自带 7 张壁纸：

| 文件 | 风格 |
| --- | --- |
| `01-macos-aurora-glass` | 四色极光 |
| `02-sunset-duet` | 动漫黄昏双人图（作者开源，可自由使用） |
| `03-gradient-orchid-dusk` | 紫罗兰暮色 |
| `04-gradient-midnight-cyan` | 午夜青蓝 |
| `05-gradient-ember-rose` | 琥珀玫瑰 |
| `06-gradient-emerald-mist` | 翡翠薄雾 |
| `07-gradient-slate-aurora` | 石板极光 |

支持 PNG / JPEG / WebP / SVG（单张 ≤ 8 MiB），可放子目录，也可以用 `/wallpaper` 快速切换或开启幻灯片轮播。

---

## 文档

| 文档 | 内容 |
| --- | --- |
| [macOS 安装](docs/install-macos.md) | 安装器做了什么、Gatekeeper、验证、更新与卸载 |
| [Windows 安装](docs/install-windows.md) | `install.cmd`、PowerShell、路径格式、卸载 |
| [配置与使用](docs/configuration.md) | 主题、布局、壁纸、快捷键、掌控台用法 |
| [实现原理](docs/architecture.md) | 五层上下文、毛玻璃分层、跨 Location 缓存、踩坑记录 |

## 边界与说明

- 不修改 `app.asar`，不破坏应用签名与自动更新；所有改动都在 `~/.config/opencode/`。
- 本地插件目录会被 OpenCode 自动发现，不需要写进 `plugins` 数组。
- 安装器修改 `opencode.json(c)` 前会生成 `.bak-<时间戳>` 备份，可重复执行。
- 掌控台快照写入 `~/.cache/opencode/context-studio/`，避免触发配置监听循环。
- 壁纸底座为第三方项目 [viralcodex/opencode-backdrop](https://github.com/viralcodex/opencode-backdrop)（MIT）。

## License

MIT。`wallpapers/02-sunset-duet.png` 由仓库作者提供并开源，可自由使用。
