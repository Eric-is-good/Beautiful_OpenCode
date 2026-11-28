# 实现原理与踩坑记录

本文记录这套插件为什么这样写，以及改动时最容易踩的坑。适用于 OpenCode Desktop V2（实测 2.4.2）。

---

## 1. 为什么不能直接改 `app.asar`

macOS 版 `/Applications/OpenCode.app` 启用了 `ElectronAsarIntegrity` SHA256 校验。解包修改内部 CSS 会导致：

- 应用签名失效，提示「应用已损坏」；
- 自动更新失败。

正确做法是走官方实验性 GUI 插件接口：

```js
const { Plugin, Style, Theme, Panel, Command } = require("@opencode/plugin/gui")
```

在 `~/.config/opencode/plugins/` 下零侵入注入样式、主题、面板与命令。

---

## 2. 三栏一体穿透

原版把主界面、聊天区、右侧面板各自包成独立的圆角黑盒（`--shell-inline-inset: 8px`），视觉上左右割裂。

关键做法：

1. 把四色极光或壁纸统一挂在最外层 `#root::before` / `#root::after`；
2. 内部容器的实心底色全部设为 `transparent`。

最容易漏的是右侧分栏：

```css
#review-panel [data-component="tabs"],
#review-panel [data-component="sticky-accordion-header"] {
  background: transparent !important;
}
```

它们用的是旧变量 `var(--background-stronger)`，只改 `.bg-v2-background-bg-base` 不够。

暗纱只保留 16%，而不是原版的 66%，壁纸才能保持通透。

---

## 3. 壁纸同步与 Base64 分号

`opencode-backdrop` 会把用户选的图片写成：

```css
--wallpaper-image: url("data:image/jpeg;base64,...");
```

base64 内部自带分号，若用 `[^;]+` 匹配会在第一个 `;` 处截断，导致同步失效。

必须使用支持引号转义的匹配：

```js
/--wallpaper-image:\s*(url\("(?:\\.|[^"\\])*"\)|url\([^)]*\)|none)\s*;/
```

另外该插件默认遮罩是 80% 黑，直接继承会显得死黑。`macos-frosted-ui` 会把它按 `0.52` 比例压到约 42%，并把滤镜恢复为 `saturate(118%)`。

---

## 4. 上下文钩子与五层模型

服务端每次请求前，`ctx.session.hook("context")` 会给出拼装完成的 payload。掌控台在这里做三件事：

1. **抓取**：把 `event.system`、`event.tools`、`event.messages` 完整快照；
2. **注入**：把掌控台里勾选的规则追加到 `event.system`；
3. **拦截**：按 `disabledTools` 从 `event.tools` 中 `delete`，物理禁止调用。

真实发给模型的上下文分五层：

| 层 | 内容 |
| --- | --- |
| 1 | System Prompt：Harness、Code Mode 指南、技能目录、AGENTS.md、环境块、会话注入 |
| 2 | Tools Schema：每个工具的完整 JSON Schema（隐形 Token 大户） |
| 3 | 隐藏注入块：`<EPHEMERAL_MESSAGE>`、`<system-update>`、`<background-result>`、`<skill_content>` |
| 4 | 工具调用与返回：文件全文、Shell 日志（上下文膨胀头号来源） |
| 5 | 对话与思维链：用户输入、附件、reasoning、正文 |

---

## 5. 跨 Location 的缓存

OpenCode V2 会为「全局目录」和「具体项目目录」分别启动插件实例。

如果把 SP 快照存在内存 `Map`，前端通过全局 RPC 查询时可能读到空 Map。

解法：统一通过磁盘交换：

```text
~/.cache/opencode/context-studio/
├── snap-<sessionID>.json
├── controls-<sessionID>.json
├── controls-global.json
└── aux-<sessionID>.json
```

**不要**写进 `~/.config/opencode/`，否则会触发配置监听器的无限热重载循环。

---

## 6. V2 字段对齐

- `user` 消息正文在根字段 `msg.text` / `msg.files`，不在 `msg.content`；
- `assistant` 工具输出在 `part.state.content` 数组，不在 `part.state.output`；
- `ctx.skill.list()` / `ctx.agent.list()` 返回 `{ data: [...] }`，需要 `unwrapArray` 解包；
- 前端虚拟列表只缓存尾部约 60 条，必须用
  `session.server.client.message.list({ sessionID, limit: 200, order: "asc" })`
  按游标拉全量，再与尾部实时流合并。

---

## 7. 窄面板响应式

掌控台是右侧分栏，宽度与窗口宽度不成正比，单纯用 viewport 媒体查询会误伤全屏。

做法：给 `.ocs-root` 建立容器查询上下文：

```css
.ocs-root {
  container-type: inline-size;
  container-name: ocs;
}
```

再按容器宽度分档：

| 容器宽度 | 行为 |
| --- | --- |
| ≤ 980px | 收紧内边距与间距 |
| ≤ 840px（窗口 ≤1800px） | 顶部页签换行/滚动；每行徽章下沉到第二行；状态徽章独立一行 |
| ≤ 660px | KPI 两列、规则与图例单列、隐藏热力条、缩小代码块 |

外层再加 `@media (max-width: 1800px)` 保护，确保宽屏全屏布局完全不变。

验证方式：`panel.scrollWidth === panel.clientWidth`，且标题行与徽章行的 `flex-basis` 为 `100%`。

---

## 8. 常见坑位清单

- 主题/样式保存后由 OpenCode 热加载；若面板没刷新，重开一次右侧标签页。
- 插件目录必须放在 `~/.config/opencode/plugins/`，不要搬进项目目录。
- 本地插件目录会被自动发现，**不需要**写进 `plugins` 数组；写进去反而可能出现重复实例。
- 壁纸文件上限 8 MiB，支持 PNG / JPEG / WebP / SVG 与子目录。
- `install.mjs` 修改 `opencode.json(c)` 前会生成 `.bak-<timestamp>` 备份。
- 若 `opencode reload` 报 `DirectoryNotFoundError`，通常是项目表里残留了已删除的目录，可在应用里移除对应项目，或 `opencode-cli service restart` 后重试。
- 配置文件没有时，`opencode-cli plugin add` 会新建 `opencode.json`；安装器因此先执行 `plugin add`，再去找真正包含条目的文件补写壁纸目录，避免出现 `opencode.json` 与 `opencode.jsonc` 各一份、插件被加载两次。
- OpenCode V2 的 CLI 通过后台 service 工作，`OPENCODE_CONFIG_DIR` 只影响安装器写文件的位置，不会改变 service 读取的目录。
