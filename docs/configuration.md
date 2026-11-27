# 配置与使用

安装完成后，在 OpenCode Desktop 里完成下面几项设置即可。

## 外观

| 位置 | 设置 |
| --- | --- |
| 设置 → 外观 → 配色方案 | 深色 |
| 设置 → 外观 → 主题 | **macOS Frosted Glass** |
| 设置 → 外观 → 缩放 | 105%（可选） |

主题由 `macos-frosted-ui` 插件注册。如果列表里没有，到 **设置 → 扩展 → 插件** 确认它已启用，点一次 Reload。

## 布局与时间线

| 位置 | 设置 |
| --- | --- |
| 设置 → 偏好设置 → 常规 → 界面布局 | 侧边标签页 |
| 设置 → 实验 → 新版时间线 | 开启 |

新版时间线会把连续的工具调用聚合折叠，长会话更清爽。

## 壁纸

| 位置 | 操作 |
| --- | --- |
| 设置 → Wallpapers | 选择任意壁纸 |
| 聊天框 `/wallpaper` | 快速切换或关闭壁纸 |

- 支持 PNG / JPEG / WebP / SVG，单张 ≤ 8 MiB，支持子目录。
- 安装器默认把目录设为：

  ```text
  macOS/Linux: ~/.config/opencode/wallpapers
  Windows:     C:\Users\<你>\.config\opencode\wallpapers
  ```

- 画廊为空时点 **Change folder** 手动选择该目录。
- 打开 **Wallpaper slideshow** 可按顺序轮播，过渡可选 None / Fade。

## 快捷键

| 操作 | macOS | Windows |
| --- | --- | --- |
| 打开掌控台 | ⌘⇧K | Ctrl+Shift+K |
| 命令面板打开掌控台 | `/studio` | `/studio` |
| 切换壁纸 | `/wallpaper` | `/wallpaper` |

## 掌控台

右侧分栏置顶的 **✦ 掌控台** 分四个页签。

### 全景解剖

五层上下文占比、活跃窗口总词元、SP + 工具固定底座、KV 缓存命中率、轮次 / 底层帧数。
「⚡ 一键压缩历史」会直接调用当前会话的压缩。

### SP & 规则

- 查看本次请求逐字拼装的 System Prompt 分段。
- 四个预设开关：只读安全、极简高密度、先方案再动手、深度原理解析。
- 自定义 System Prompt：可只应用到当前会话，或设为全局默认。
- 规则在下一轮请求时注入，不写入聊天记录。

### 工具闸门

列出每个工具的 JSON Schema 体积与开关。

- 关闭后从 `event.tools` 中移除，模型无法调用，同时节省上下文。
- 「只读安全模式」会自动屏蔽 `edit` / `write` / `patch`。

### 轨迹透视

三种视角：

- **轮次树**：Turn #N，含推理步数、工具次数、改文件数、耗时、Token 增量。
- **底层电报帧**：1:1 的 `messages[]` 协议帧，标记隐藏注入块、技能手册、多模态图。
- **刺客榜 & 事件流**：按 Token 排序定位膨胀源，可按改过文件、状态变更、截断/重试/异常筛选。

## 文件位置

| 内容 | 路径 |
| --- | --- |
| 全局配置 | `~/.config/opencode/opencode.json(c)` |
| 本地插件 | `~/.config/opencode/plugins/` |
| 壁纸 | `~/.config/opencode/wallpapers/` |
| 掌控台快照 | `~/.cache/opencode/context-studio/` |
| 日志 | `~/.local/share/opencode/log/opencode.log` |

> 不要把掌控台缓存写进 `~/.config/opencode/`，否则会触发配置监听器循环重载。

## 热更新

修改插件源码后不需要重启应用：

```bash
touch ~/.config/opencode/plugins/context-studio/index.ts
touch ~/.config/opencode/plugins/macos-frosted-ui/index.ts
```

主题与 CSS 会由 OpenCode 重新加载。若右侧面板没有变化，关闭再打开「掌控台」标签页。

## 常见问题

**主题列表里没有 macOS Frosted Glass**

设置 → 扩展 → 插件，确认 `macos-frosted-ui` 已启用并点 Reload。

**掌控台显示「静态就绪」**

它需要先捕获一次真实请求。发一条消息后即变为「实时电报已同步」。

**壁纸是黑的 / 没有铺满**

确认在 Wallpapers 里选中了图片，并把 **Fill background** 设为填充；SVG 壁纸同样支持。

**窄窗口下右侧面板太挤**

本项目已内置容器查询：面板 ≤840px 时徽章自动换行、页签横向滚动。若仍是旧样式，重开一次面板。
