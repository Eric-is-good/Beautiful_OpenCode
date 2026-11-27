const { Plugin, Panel, Command, Style } = require("@opencode/plugin/gui");
const { Rpc } = require("@opencode/plugin/rpc");
const { createEffect, onCleanup } = require("solid-js");
const { lastAssistantWithUsage } = require("@opencode/client/solid");

const ContextStudioRpc = Rpc.define({
  id: "context-studio",
  methods: {
    inspect: {
      input: {
        type: "object",
        properties: {
          sessionID: { type: "string" },
          directory: { type: "string" }
        },
        required: ["sessionID"],
        additionalProperties: false
      },
      output: { type: "object", additionalProperties: true }
    },
    saveControls: {
      input: {
        type: "object",
        properties: {
          sessionID: { type: "string" },
          scope: { type: "string" },
          rules: { type: "object", additionalProperties: { type: "boolean" } },
          customSystem: { type: "string" },
          disabledTools: { type: "array", items: { type: "string" } }
        },
        required: ["sessionID", "rules", "customSystem", "disabledTools"],
        additionalProperties: false
      },
      output: { type: "object", additionalProperties: true }
    },
    compact: {
      input: {
        type: "object",
        properties: { sessionID: { type: "string" } },
        required: ["sessionID"],
        additionalProperties: false
      },
      output: {
        type: "object",
        properties: { ok: { type: "boolean" } },
        required: ["ok"],
        additionalProperties: false
      }
    }
  },
  events: {
    updated: {
      schema: {
        type: "object",
        properties: { sessionID: { type: "string" }, at: { type: "number" } },
        required: ["sessionID", "at"],
        additionalProperties: false
      }
    }
  }
});

const PRESET_META = [
  {
    key: "readonly",
    icon: "🔒",
    title: "只读安全模式",
    desc: "禁止改文件（自动屏蔽 edit / write / patch 工具并注入只读约束）"
  },
  {
    key: "concise",
    icon: "⚡",
    title: "极简高密度回复",
    desc: "跳过寒暄与重复铺垫，直给核心结论与关键代码"
  },
  {
    key: "plan_first",
    icon: "🧭",
    title: "先给方案再动手",
    desc: "复杂改动前先列计划与影响范围，等你确认再执行"
  },
  {
    key: "explain_why",
    icon: "🔬",
    title: "深度原理解析",
    desc: "同步讲清底层机制、数据流向与潜在边界条件"
  }
];

const studioCss = `
.ocs-root {
  height: 100%;
  overflow-y: auto;
  padding: 14px 18px 40px;
  color: #f1f5f9;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
  font-size: 13px;
  line-height: 1.55;
  display: flex;
  flex-direction: column;
  gap: 13px;
  user-select: text;
}

.ocs-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.ocs-nav {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: 11px;
  background: rgba(10, 13, 26, 0.52);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.ocs-nav-btn {
  border: none;
  background: transparent;
  color: rgba(226, 232, 240, 0.72);
  padding: 5px 11px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.15s ease;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.ocs-nav-btn:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.ocs-nav-btn.active {
  background: linear-gradient(135deg, rgba(240, 171, 252, 0.26), rgba(99, 102, 241, 0.26));
  color: #ffffff;
  box-shadow: inset 0 0 0 1px rgba(240, 171, 252, 0.40);
}

.ocs-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(10, 13, 26, 0.52);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #cbd5e1;
}

.ocs-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #94a3b8;
}
.ocs-dot.live {
  background: #4ade80;
  box-shadow: 0 0 8px #4ade80;
}
.ocs-dot.static {
  background: #38bdf8;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.7);
}

.ocs-card {
  background: rgba(10, 13, 26, 0.50);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.13);
  box-shadow: 0 12px 30px -12px rgba(0, 0, 0, 0.38), inset 0 0.5px 0 rgba(255, 255, 255, 0.09);
  border-radius: 14px;
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ocs-banner {
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  backdrop-filter: blur(18px);
}
.ocs-banner.warn {
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.40);
  color: #fef3c7;
}
.ocs-banner.lineage {
  background: rgba(99, 102, 241, 0.16);
  border: 1px solid rgba(129, 140, 248, 0.38);
  color: #e0e7ff;
}

.ocs-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ocs-card-title {
  font-size: 13.5px;
  font-weight: 650;
  color: #f8fafc;
  display: flex;
  align-items: center;
  gap: 7px;
}

.ocs-card-sub {
  font-size: 11.5px;
  color: rgba(203, 213, 225, 0.74);
}

.ocs-btn {
  border: 1px solid rgba(240, 171, 252, 0.36);
  background: rgba(240, 171, 252, 0.16);
  color: #f5d0fe;
  padding: 5px 11px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ocs-btn:hover:not(:disabled) {
  background: rgba(240, 171, 252, 0.28);
  color: #ffffff;
}
.ocs-btn:disabled {
  opacity: 0.45;
  cursor: default;
}
.ocs-btn.ghost {
  border-color: rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
}
.ocs-btn.ghost:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.13);
}

.ocs-stack-bar {
  height: 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  overflow: hidden;
  display: flex;
  gap: 2px;
  padding: 1.5px;
  border: 0.5px solid rgba(255, 255, 255, 0.12);
}

.ocs-stack-seg {
  height: 100%;
  border-radius: 999px;
  min-width: 4px;
  transition: width 0.3s ease;
}

.ocs-legend-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 8px;
}

.ocs-layer-box {
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 11px;
  padding: 10px 12px;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ocs-layer-box:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(240, 171, 252, 0.32);
  transform: translateY(-1px);
}

.ocs-layer-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
}

.ocs-swatch {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 6px;
}

.ocs-kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
@media (max-width: 520px) {
  .ocs-kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.ocs-kpi {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 9px 11px;
}
.ocs-kpi-label {
  font-size: 11px;
  color: rgba(203, 213, 225, 0.68);
}
.ocs-kpi-val {
  font-size: 15px;
  font-weight: 700;
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.ocs-rule-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px;
}

.ocs-rule-card {
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(255, 255, 255, 0.10);
  border-radius: 11px;
  padding: 10px 12px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.ocs-rule-card:hover {
  background: rgba(255, 255, 255, 0.08);
}
.ocs-rule-card.on {
  background: rgba(240, 171, 252, 0.13);
  border-color: rgba(240, 171, 252, 0.42);
}

.ocs-switch {
  width: 34px;
  height: 19px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  position: relative;
  flex-shrink: 0;
  margin-top: 2px;
  transition: background 0.18s ease;
}
.ocs-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 0.18s ease;
}
.ocs-switch.on {
  background: linear-gradient(135deg, #e879f9, #818cf8);
}
.ocs-switch.on::after {
  transform: translateX(15px);
}

.ocs-textarea {
  width: 100%;
  min-height: 74px;
  resize: vertical;
  background: rgba(6, 8, 18, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 10px;
  padding: 9px 11px;
  color: #f8fafc;
  font-size: 12.5px;
  line-height: 1.55;
  font-family: inherit;
  outline: none;
}
.ocs-textarea:focus {
  border-color: rgba(240, 171, 252, 0.52);
}

.ocs-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.ocs-item {
  background: rgba(8, 11, 22, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.10);
  border-radius: 11px;
  overflow: hidden;
  transition: border-color 0.15s ease;
}
.ocs-item:hover {
  border-color: rgba(255, 255, 255, 0.22);
}
.ocs-item.pinned-sp {
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.17), rgba(59, 130, 246, 0.13));
  border-color: rgba(192, 132, 252, 0.38);
}
.ocs-item.turn-card {
  border-left: 2.5px solid rgba(240, 171, 252, 0.45);
}
.ocs-item.reverted {
  border-color: rgba(251, 191, 36, 0.42);
  background: rgba(120, 53, 15, 0.18);
  opacity: 0.68;
}

.ocs-item-head {
  padding: 9px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
}

.ocs-item-body {
  padding: 10px 12px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(4, 6, 14, 0.54);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ocs-step-row {
  border-left: 2px solid rgba(255, 255, 255, 0.14);
  padding-left: 10px;
  margin-left: 4px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ocs-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.38);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-family: "SF Mono", "JetBrains Mono", Menlo, monospace;
  font-size: 11.5px;
  line-height: 1.55;
  color: #e2e8f0;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 360px;
  overflow-y: auto;
}

.ocs-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 6.5px;
  border-radius: 6px;
  white-space: nowrap;
}
.ocs-pill.sp { background: rgba(192, 132, 252, 0.24); color: #f3e8ff; border: 0.5px solid rgba(192, 132, 252, 0.45); }
.ocs-pill.schema { background: rgba(96, 165, 250, 0.22); color: #dbeafe; border: 0.5px solid rgba(96, 165, 250, 0.42); }
.ocs-pill.user { background: rgba(244, 114, 182, 0.20); color: #fbcfe8; border: 0.5px solid rgba(244, 114, 182, 0.36); }
.ocs-pill.assistant { background: rgba(56, 189, 248, 0.18); color: #bae6fd; border: 0.5px solid rgba(56, 189, 248, 0.34); }
.ocs-pill.tool { background: rgba(251, 146, 60, 0.20); color: #fed7aa; border: 0.5px solid rgba(251, 146, 60, 0.36); }
.ocs-pill.inject { background: rgba(74, 222, 128, 0.18); color: #bbf7d0; border: 0.5px solid rgba(74, 222, 128, 0.36); }
.ocs-pill.warn { background: rgba(251, 191, 36, 0.20); color: #fde68a; border: 0.5px solid rgba(251, 191, 36, 0.42); }
.ocs-pill.danger { background: rgba(251, 113, 133, 0.22); color: #fecdd3; border: 0.5px solid rgba(251, 113, 133, 0.44); }
.ocs-pill.muted { background: rgba(148, 163, 184, 0.16); color: #cbd5e1; border: 0.5px solid rgba(148, 163, 184, 0.28); }

.ocs-heat-wrap {
  width: 64px;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.09);
  overflow: hidden;
  flex-shrink: 0;
}
.ocs-heat-fill {
  height: 100%;
  border-radius: 999px;
}

.ocs-filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ocs-search {
  flex: 1;
  min-width: 140px;
  background: rgba(6, 8, 18, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 8px;
  padding: 5px 10px;
  color: #f8fafc;
  font-size: 12px;
  outline: none;
}
.ocs-search:focus {
  border-color: rgba(240, 171, 252, 0.48);
}

/* ==========================================================================
   Responsive: the side panel can be narrow in windowed mode.
   Rows reflow their meta cluster onto a second line instead of overflowing.
   ========================================================================== */
.ocs-root {
  container-type: inline-size;
  container-name: ocs;
}

@container ocs (max-width: 980px) {
  .ocs-root {
    padding: 12px 14px 36px;
    gap: 11px;
  }
  .ocs-card {
    padding: 13px 14px;
    gap: 10px;
  }
  .ocs-item-head {
    gap: 8px;
  }
  .ocs-heat-wrap {
    width: 48px;
  }
}

@media (max-width: 1800px) {
@container ocs (max-width: 840px) {
  .ocs-topbar {
    flex-direction: column;
    align-items: stretch;
  }
  .ocs-nav {
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .ocs-nav::-webkit-scrollbar {
    display: none;
  }
  .ocs-nav-btn {
    flex-shrink: 0;
    white-space: nowrap;
  }
  .ocs-status-badge {
    align-self: flex-start;
  }

  /* Title on its own line, badges/meta on the next line */
  .ocs-item-head {
    flex-wrap: wrap;
    align-items: flex-start;
    row-gap: 7px;
  }
  .ocs-item-head > div:first-child {
    flex-basis: 100%;
  }
  .ocs-item-head > div:last-child {
    flex-basis: 100%;
    flex-shrink: 1 !important;
    justify-content: flex-start !important;
    row-gap: 5px;
  }
  .ocs-item-head > div:last-child > * {
    flex-shrink: 0;
  }
  .ocs-pill {
    font-size: 10px;
    padding: 1.5px 5.5px;
  }
}

@container ocs (max-width: 660px) {
  .ocs-root {
    padding: 10px 11px 32px;
    font-size: 12.5px;
  }
  .ocs-card {
    padding: 11px 12px;
  }
  .ocs-card-title {
    font-size: 13px;
  }
  .ocs-kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ocs-kpi-val {
    font-size: 14px;
  }
  .ocs-rule-grid,
  .ocs-legend-grid {
    grid-template-columns: 1fr;
  }
  .ocs-item-head {
    padding: 8px 10px;
  }
  .ocs-item-body {
    padding: 9px 10px 10px;
  }
  .ocs-pre {
    font-size: 11px;
    max-height: 300px;
  }
  .ocs-heat-wrap {
    display: none;
  }
}
}
`;

function estimateTokens(text) {
  if (!text) return 0;
  let cjk = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x2e80 && code <= 0xfe4f) cjk++;
  }
  return Math.max(1, Math.round(cjk * 0.68 + (text.length - cjk) * 0.27));
}

function fmtTokens(n) {
  if (!n || n <= 0) return "0";
  if (n >= 1000000) return (n / 1000000).toFixed(2) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "k";
  return String(Math.round(n));
}

function fmtMs(ms) {
  if (!ms || ms <= 0) return "";
  if (ms < 1000) return Math.round(ms) + "ms";
  return (ms / 1000).toFixed(1) + "s";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatToolResultContent(contentArr) {
  if (!Array.isArray(contentArr)) {
    return typeof contentArr === "string" ? contentArr : JSON.stringify(contentArr ?? "", null, 2);
  }
  return contentArr
    .map((item) => {
      if (!item || typeof item !== "object") return String(item);
      if (item.type === "text" && typeof item.text === "string") return item.text;
      if (item.type === "file" || item.type === "blob" || item.type === "image") {
        const mime = item.mime || item.mimeType || "media";
        const sizeNote = item.data ? `${Math.round((String(item.data).length * 0.75) / 1024)} KB` : "";
        return `[🖼️ 二进制/媒体内容: ${mime} ${sizeNote} ${item.filename || item.path || ""}]`;
      }
      return JSON.stringify(item, null, 2);
    })
    .join("\n");
}

/**
 * Complete 10-Dimension Session Message Analyzer:
 * Tracks Compaction Boundaries, Revert/Undo Boundaries, Git File Snapshots, Subagent Spawns,
 * Output Truncation, Retries/Errors/Interrupts, KV Cache Spikes, TTFT & Streaming Speed,
 * Skill/System/Synthetic/Shell/Switch Events, AND groups steps into Human-Centric Turns!
 */
function analyzeCompleteTrajectory(rawMessages, sessionInfo) {
  let userTokens = 0;
  let assistantProseTokens = 0;
  let reasoningTokens = 0;
  let toolOutputTokens = 0;
  let maxRowTokens = 1;

  const revertMsgID = sessionInfo?.revert?.messageID || null;
  let revertBoundaryReached = false;

  // Keep idle markers only to associate turn outcome, then exclude from visible rows
  const meaningful = [];
  let pendingTurnOutcome = null;
  for (const m of rawMessages) {
    if (!m) continue;
    if (m.type === "idle") {
      if (meaningful.length > 0 && m.outcome && m.outcome !== "succeeded") {
        meaningful[meaningful.length - 1]._turnOutcome = m.outcome;
        meaningful[meaningful.length - 1]._turnIdleError = m.error;
      }
      continue;
    }
    meaningful.push(m);
  }

  let lastCompactionIdx = -1;
  for (let i = meaningful.length - 1; i >= 0; i--) {
    if (
      meaningful[i].type === "compaction" &&
      meaningful[i].status !== "failed" &&
      (!revertMsgID || meaningful[i].id < revertMsgID)
    ) {
      lastCompactionIdx = i;
      break;
    }
  }

  let prevCacheRead = 0;

  const parsed = meaningful.map((msg, idx) => {
    if (revertMsgID && msg.id === revertMsgID) {
      revertBoundaryReached = true;
    }
    const reverted = revertBoundaryReached;
    const archived = !reverted && lastCompactionIdx !== -1 && idx < lastCompactionIdx;
    const activeInContext = !archived && !reverted;

    const type = msg.type || "unknown";
    let preview = "";
    let rowProse = 0;
    let rowReasoning = 0;
    let rowTools = 0;
    const toolNames = [];
    const subagentIDs = [];
    const changedFiles = Array.isArray(msg.snapshot?.files) ? msg.snapshot.files : [];
    let isTruncated = false;
    let isInterrupted = msg._turnOutcome === "interrupted" || msg.error?.type === "aborted";
    let hasError = !isInterrupted && Boolean(msg.error || msg._turnOutcome === "failed");
    let retryCount = msg.retry?.attempt || 0;
    let finishReason = msg.finish || "";
    let ttftMs = 0;
    let durationMs = 0;
    let cacheRead = 0;
    let cacheWrite = 0;
    let cacheBust = false;
    const details = [];

    if (type === "user") {
      const userText = typeof msg.text === "string" ? msg.text : "";
      if (userText) {
        preview = userText;
        const t = estimateTokens(userText);
        rowProse += t;
        details.push({ kind: "💬 用户提问正文", text: userText, tokens: t });
      }

      const files = Array.isArray(msg.files) ? msg.files : [];
      if (files.length > 0) {
        files.forEach((f, fIdx) => {
          const name = f.filename || f.name || f.path || f.uri || `附件 #${fIdx + 1}`;
          const mime = f.mime || f.mediaType || "";
          const isImg = mime.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(name);
          toolNames.push((isImg ? "🖼️ " : "📎 ") + String(name).split("/").pop());
          const est = isImg ? 760 : estimateTokens(JSON.stringify(f));
          rowTools += est;
          details.push({
            kind: `${isImg ? "🖼️ 图片多模态附件" : "📎 文件/片段引用"} (${name})`,
            text: `路径/名称: ${name}\nMIME: ${mime || "file"}${f.preview ? `\n引用内容预览:\n${f.preview}` : ""}`,
            tokens: est
          });
        });
        if (!preview) preview = `[发送了 ${files.length} 个附件: ${toolNames.join(", ")}]`;
      }

      if (Array.isArray(msg.agents) && msg.agents.length > 0) {
        details.push({ kind: "🎯 @提及智能体", text: JSON.stringify(msg.agents, null, 2), tokens: 10 });
      }
      if (Array.isArray(msg.skills) && msg.skills.length > 0) {
        details.push({ kind: "📚 显式指定技能", text: JSON.stringify(msg.skills, null, 2), tokens: 10 });
      }

      if (activeInContext) userTokens += rowProse + rowTools;
    } else if (type === "assistant") {
      if (msg.time?.created && msg.time?.firstToken) {
        ttftMs = Math.max(0, msg.time.firstToken - msg.time.created);
      }
      if (msg.time?.created && msg.time?.completed) {
        durationMs = Math.max(0, msg.time.completed - msg.time.created);
      }
      if (msg.tokens?.cache) {
        cacheRead = msg.tokens.cache.read || 0;
        cacheWrite = msg.tokens.cache.write || 0;
        if (prevCacheRead > 10000 && cacheWrite > 15000 && cacheRead < prevCacheRead * 0.5) {
          cacheBust = true;
        }
        if (cacheRead > 0) prevCacheRead = cacheRead;
      }

      const content = Array.isArray(msg.content) ? msg.content : [];
      content.forEach((part) => {
        if (part.type === "text" && part.text) {
          if (!preview) preview = part.text;
          const t = estimateTokens(part.text);
          rowProse += t;
          details.push({ kind: "🤖 AI 回复正文", text: part.text, tokens: t });
        } else if (part.type === "reasoning" && part.text) {
          const t = estimateTokens(part.text);
          rowReasoning += t;
          details.push({ kind: "💭 内部思维链 (Reasoning)", text: part.text, tokens: t });
        } else if (part.type === "tool") {
          const name = part.name || part.tool || "tool";
          toolNames.push(name);
          const status = part.state?.status || "completed";
          if (status === "error") hasError = true;

          // Detect spawned Subagent child session ID!
          const subID = part.state?.metadata?.sessionID || part.state?.input?.sessionID;
          if ((name === "subagent" || String(subID || "").startsWith("ses_")) && typeof subID === "string") {
            subagentIDs.push(subID);
          }

          const inStr =
            typeof part.state?.input === "string"
              ? part.state.input
              : JSON.stringify(part.state?.input ?? {}, null, 2);
          const outStr = part.state?.content
            ? formatToolResultContent(part.state.content)
            : part.state?.error
              ? JSON.stringify(part.state.error, null, 2)
              : "";

          if (
            outStr.includes("full output saved to") ||
            outStr.includes("[Output truncated") ||
            outStr.includes("truncated preview")
          ) {
            isTruncated = true;
          }

          const t = estimateTokens(inStr) + estimateTokens(outStr);
          rowTools += t;
          details.push({
            kind: `🔧 工具调用: ${name} (${status})${isTruncated ? " · ✂️ 超长已截断落盘" : ""}`,
            text: `【入参 Input】\n${inStr.slice(0, 3000)}\n\n【返回内容 Content (${outStr.length} chars)】\n${outStr.slice(0, 8000)}${outStr.length > 8000 ? "\n…(点击上方「查看原始 JSON」可看完整结构)" : ""}`,
            tokens: t
          });
        }
      });

      if (changedFiles.length > 0) {
        details.push({
          kind: `📝 Git 文件系统快照变更 (${changedFiles.length} 个文件 · 支持 /undo 回滚)`,
          text: changedFiles.map((f) => `• ${f}`).join("\n"),
          tokens: 0
        });
      }

      if (msg.error) {
        details.push({
          kind: "❌ 步骤异常 / 中断详情",
          text: JSON.stringify(msg.error, null, 2),
          tokens: 0
        });
      }

      if (msg.tokens?.reasoning && msg.tokens.reasoning > rowReasoning) {
        rowReasoning = msg.tokens.reasoning;
      }
      if (!preview && rowReasoning > 0 && toolNames.length === 0) {
        const rPart = content.find((p) => p.type === "reasoning" && p.text);
        preview = "💭 思考: " + (rPart ? rPart.text : "");
      }

      if (activeInContext) {
        assistantProseTokens += rowProse;
        reasoningTokens += rowReasoning;
        toolOutputTokens += rowTools;
      }
    } else if (type === "skill") {
      const skillText = typeof msg.text === "string" ? msg.text : JSON.stringify(msg, null, 2);
      preview = `📚 按需注入技能手册: ${msg.name || msg.skill} (<skill_content>)`;
      rowTools = estimateTokens(skillText);
      details.push({ kind: `📚 技能完整手册原文 (${msg.name || msg.skill})`, text: skillText, tokens: rowTools });
      if (activeInContext) toolOutputTokens += rowTools;
    } else if (type === "system") {
      const sysText = typeof msg.text === "string" ? msg.text : JSON.stringify(msg, null, 2);
      const sources = Array.isArray(msg.metadata?.instructionSources)
        ? msg.metadata.instructionSources.join(", ")
        : "";
      preview =
        msg.description ||
        (sources ? `🔄 动态环境/规则变更注入 (${sources})` : `🔄 动态系统通知 (<system-update>)`);
      rowTools = estimateTokens(sysText);
      details.push({ kind: "🔄 会话中途注入的动态系统通知原文", text: sysText, tokens: rowTools });
      if (activeInContext) toolOutputTokens += rowTools;
    } else if (type === "shell") {
      const outText = msg.output ? JSON.stringify(msg.output, null, 2) : "";
      preview = `💻 用户直接执行终端命令: $ ${msg.command || ""}`;
      rowTools = estimateTokens(String(msg.command || "") + outText);
      details.push({
        kind: `💻 Shell (${msg.status || "done"} · exit ${msg.exit ?? 0})`,
        text: `$ ${msg.command}\n\n${outText}`,
        tokens: rowTools
      });
      if (activeInContext) toolOutputTokens += rowTools;
    } else if (type === "synthetic") {
      const synText = typeof msg.text === "string" ? msg.text : JSON.stringify(msg, null, 2);
      preview = `🤖 自动化/后台合成消息: ${msg.description || synText}`;
      rowTools = estimateTokens(synText);
      details.push({ kind: "🤖 Synthetic 注入消息", text: synText, tokens: rowTools });
      if (activeInContext) toolOutputTokens += rowTools;
    } else if (type === "compaction") {
      const sum = msg.summary || JSON.stringify(msg, null, 2);
      const isNative = Boolean(msg.native?.messages);
      preview = `📦 上下文压缩检查点 (${msg.reason === "manual" ? "手动触发" : "自动触发"}${isNative ? " · 原生加密检查点" : ""} · 替代上方历史)`;
      rowProse = estimateTokens(sum);
      if (activeInContext) assistantProseTokens += rowProse;
      details.push({ kind: "📦 压缩交接摘要 (Compaction Summary)", text: sum, tokens: rowProse });
    } else if (type === "model-switched" || type === "agent-switched" || type === "location-switched") {
      preview =
        type === "model-switched"
          ? `🔀 切换模型: ${msg.previous ? `${msg.previous.providerID}/${msg.previous.id} → ` : ""}${msg.model?.providerID}/${msg.model?.id}`
          : type === "agent-switched"
            ? `🔀 切换智能体: ${msg.previous ? `${msg.previous} → ` : ""}${msg.agent}`
            : `🔀 切换工作目录: ${msg.location?.directory || ""}`;
      rowTools = 5;
      details.push({ kind: "会话状态切换事件", text: JSON.stringify(msg, null, 2), tokens: 5 });
    } else {
      const raw = JSON.stringify(msg, null, 2);
      preview = raw;
      rowTools = estimateTokens(raw);
      details.push({ kind: type, text: raw, tokens: rowTools });
    }

    const totalEst = Math.max(1, rowProse + rowReasoning + rowTools);
    if (totalEst > maxRowTokens) maxRowTokens = totalEst;

    return {
      index: idx + 1,
      id: msg.id || `msg-${idx}`,
      type,
      created: msg.time?.created,
      model: msg.model?.id,
      agent: msg.agent,
      preview: (preview || (toolNames.length ? `调用工具: ${toolNames.join(", ")}` : type))
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 130),
      toolNames,
      subagentIDs,
      changedFiles,
      isTruncated,
      hasError,
      isInterrupted,
      retryCount,
      finishReason,
      ttftMs,
      durationMs,
      cacheRead,
      cacheWrite,
      cacheBust,
      rowProse,
      rowReasoning,
      rowTools,
      totalEst,
      archived,
      reverted,
      activeInContext,
      details,
      raw: msg
    };
  });

  // Group into Human-Centric Turns (Turn #1 .. Turn #K)
  const turns = [];
  let currentTurn = null;

  for (const row of parsed) {
    if (row.type === "user" || row.type === "shell" || row.type === "compaction" || !currentTurn) {
      currentTurn = {
        turnNumber: turns.length + 1,
        id: `turn-${row.id}`,
        lead: row,
        steps: [row],
        assistantSteps: row.type === "assistant" ? 1 : 0,
        toolCallsCount: row.type === "assistant" ? row.toolNames.length : 0,
        changedFiles: new Set(row.changedFiles),
        subagentIDs: new Set(row.subagentIDs),
        totalTokens: row.totalEst,
        totalDurationMs: row.durationMs || 0,
        firstTtftMs: row.ttftMs || 0,
        hasTruncated: row.isTruncated,
        hasError: row.hasError,
        isInterrupted: row.isInterrupted,
        hasCacheBust: row.cacheBust,
        hasSkillLoad: row.type === "skill",
        hasSystemUpdate: row.type === "system",
        archived: row.archived,
        reverted: row.reverted,
        finalReplyPreview: ""
      };
      turns.push(currentTurn);
    } else {
      currentTurn.steps.push(row);
      currentTurn.totalTokens += row.totalEst;
      currentTurn.totalDurationMs += row.durationMs || 0;
      if (!currentTurn.firstTtftMs && row.ttftMs) currentTurn.firstTtftMs = row.ttftMs;
      if (row.type === "assistant") {
        currentTurn.assistantSteps++;
        currentTurn.toolCallsCount += row.toolNames.length;
        if (row.rowProse > 0) currentTurn.finalReplyPreview = row.preview;
      }
      if (row.type === "skill") currentTurn.hasSkillLoad = true;
      if (row.type === "system") currentTurn.hasSystemUpdate = true;
      row.changedFiles.forEach((f) => currentTurn.changedFiles.add(f));
      row.subagentIDs.forEach((id) => currentTurn.subagentIDs.add(id));
      if (row.isTruncated) currentTurn.hasTruncated = true;
      if (row.hasError) currentTurn.hasError = true;
      if (row.isInterrupted) currentTurn.isInterrupted = true;
      if (row.cacheBust) currentTurn.hasCacheBust = true;
    }
  }

  return {
    parsed,
    turns,
    userTokens,
    assistantProseTokens,
    reasoningTokens,
    toolOutputTokens,
    maxRowTokens
  };
}

function createStudioElement(ctx, props) {
  const container = document.createElement("div");
  container.className = "ocs-root";

  const state = {
    activeTab: "anatomy",
    trajMode: "turns", // turns | wire | events
    rpcData: null,
    fullHistory: [],
    historySessionID: "",
    loadingHistory: false,
    loadingRpc: false,
    saving: false,
    compacting: false,
    expandedIds: new Set(["sys-0"]),
    jsonModeIds: new Set(),
    msgFilter: "all", // all | heavy | files | state | issues
    msgQuery: "",
    toolQuery: "",
    draftCustomSystem: "",
    draftDirty: false,
    lastSessionID: ""
  };

  let currentSession = null;

  async function fetchFullHistory(session) {
    const sessionID = session?.id;
    const api = session?.server?.client;
    if (!sessionID || !api?.message?.list || state.loadingHistory) return;
    state.loadingHistory = true;
    try {
      const first = await api.message.list({ sessionID, limit: 200, order: "asc" });
      const pages = [first];
      let safety = 0;
      while (pages.at(-1)?.cursor?.next && safety < 25) {
        safety++;
        pages.push(
          await api.message.list({
            sessionID,
            limit: 200,
            order: "asc",
            cursor: pages.at(-1).cursor.next
          })
        );
      }
      if (currentSession?.id === sessionID) {
        state.fullHistory = pages.flatMap((p) => (Array.isArray(p?.data) ? p.data : []));
        state.historySessionID = sessionID;
      }
    } catch {} finally {
      state.loadingHistory = false;
      renderDOM();
    }
  }

  async function fetchServerData(session) {
    const sessionID = session?.id;
    if (!sessionID) return;
    state.loadingRpc = true;
    try {
      const res = await ctx.client.rpc(ContextStudioRpc).inspect({
        sessionID,
        directory: session?.directory || ""
      });
      state.rpcData = res;
      if (!state.draftDirty || state.lastSessionID !== sessionID) {
        state.draftCustomSystem = res?.controls?.customSystem || "";
        state.draftDirty = false;
        state.lastSessionID = sessionID;
      }
    } catch (err) {
      console.error("[context-studio] inspect rpc failed:", err);
    } finally {
      state.loadingRpc = false;
      renderDOM();
    }
  }

  async function persistControls(patch) {
    const sessionID = currentSession?.id || "";
    const cur = state.rpcData?.controls || { rules: {}, customSystem: "", disabledTools: [] };
    const next = {
      sessionID,
      scope: patch.scope || "session",
      rules: patch.rules ?? cur.rules ?? {},
      customSystem: patch.customSystem ?? cur.customSystem ?? "",
      disabledTools: patch.disabledTools ?? cur.disabledTools ?? []
    };
    state.saving = true;
    renderDOM();
    try {
      const res = await ctx.client.rpc(ContextStudioRpc).saveControls(next);
      if (state.rpcData) state.rpcData.controls = res.controls;
      state.draftDirty = false;
      await fetchServerData(currentSession);
      ctx.toast.show({ variant: "success", title: "掌控台规则已生效（下一轮自动注入）" });
    } catch (err) {
      ctx.toast.show({ variant: "error", title: "保存失败", description: String(err) });
    } finally {
      state.saving = false;
      renderDOM();
    }
  }

  async function triggerCompact() {
    const sessionID = currentSession?.id || "";
    if (!sessionID || state.compacting) return;
    state.compacting = true;
    renderDOM();
    try {
      await ctx.client.rpc(ContextStudioRpc).compact({ sessionID });
      ctx.toast.show({ variant: "success", title: "已提交上下文压缩请求" });
    } catch (err) {
      ctx.toast.show({ variant: "error", title: "压缩触发失败", description: String(err) });
    } finally {
      state.compacting = false;
      renderDOM();
    }
  }

  function getMergedMessages(session) {
    const liveSlice = session?.id && session?.server?.data ? session.server.data.session.message.list(session.id) : [];
    if (state.historySessionID !== session?.id || state.fullHistory.length === 0) {
      return liveSlice;
    }
    const map = new Map();
    state.fullHistory.forEach((m) => m?.id && map.set(m.id, m));
    liveSlice.forEach((m) => m?.id && map.set(m.id, m));
    return [...map.values()].sort((a, b) => (a.time?.created || 0) - (b.time?.created || 0));
  }

  function renderBanners(info, auxEvents) {
    const html = [];

    // 1. Lineage Banner: Subagent Parent OR Fork Origin
    if (info?.parentID) {
      html.push(`
        <div class="ocs-banner lineage">
          <span>🌿 <strong>子代理独立会话 (Subagent)</strong> · 由主会话派生，仅最终结果汇报回主上下文</span>
          <button type="button" class="ocs-btn ghost" data-open-session="${escapeHtml(info.parentID)}">↖ 打开父会话</button>
        </div>
      `);
    } else if (info?.fork?.sessionID) {
      html.push(`
        <div class="ocs-banner lineage">
          <span>🌿 <strong>分叉会话 (Fork)</strong> · 从原会话消息 <code>${escapeHtml(info.fork.boundary?.messageID || "")}</code> (${info.fork.boundary?.type || "through"}) 分叉而来</span>
          <button type="button" class="ocs-btn ghost" data-open-session="${escapeHtml(info.fork.sessionID)}">↗ 查看原会话</button>
        </div>
      `);
    }

    // 2. Revert / Undo Staged Warning Banner
    if (info?.revert?.messageID) {
      const fCount = Array.isArray(info.revert.files) ? info.revert.files.length : 0;
      html.push(`
        <div class="ocs-banner warn">
          <span>⏪ <strong>处于撤销暂存状态 (/undo Staged)</strong> · 自 <code>${escapeHtml(info.revert.messageID)}</code> 起的消息已移出活跃上下文${fCount ? `（涉及 ${fCount} 个文件快照还原）` : ""}，发新消息即正式提交回滚，输 /redo 可恢复。</span>
        </div>
      `);
    }

    // 3. Auxiliary Background LLM Requests Banner (if any)
    if (Array.isArray(auxEvents) && auxEvents.length > 0) {
      const openAux = state.expandedIds.has("aux-events-box");
      html.push(`
        <div class="ocs-item" style="border-color:rgba(56,189,248,0.28);">
          <div class="ocs-item-head" data-expand="aux-events-box">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="ocs-pill assistant">📡 后台辅助调用</span>
              <span style="font-size:12px;color:#e2e8f0;">捕获到 ${auxEvents.length} 次幕后 LLM 请求（标题生成 / 预压缩 / 重试）</span>
            </div>
            <span style="color:#94a3b8;">${openAux ? "▾" : "▸"}</span>
          </div>
          ${
            openAux
              ? `<div class="ocs-item-body">
                  ${auxEvents
                    .slice()
                    .reverse()
                    .map(
                      (ev) =>
                        `<div style="font-size:11.5px;color:#cbd5e1;display:flex;justify-content:space-between;gap:8px;">
                          <span><span class="ocs-pill ${ev.kind === "retry" ? "danger" : "muted"}">${escapeHtml(ev.kind.toUpperCase())}</span> ${escapeHtml(ev.detail)} <span style="opacity:0.65;">(${escapeHtml(ev.model)})</span></span>
                          <span style="opacity:0.65;flex-shrink:0;">${new Date(ev.at).toLocaleTimeString()}</span>
                        </div>`
                    )
                    .join("")}
                </div>`
              : ""
          }
        </div>
      `);
    }

    return html.join("");
  }

  function renderPinnedSystemRows(spSections, spTokens, toolsList, toolSchemaTokens, snap) {
    const spOpen = state.expandedIds.has("pinned-sp-row");
    const schemaOpen = state.expandedIds.has("pinned-schema-row");
    const fullSpText = spSections
      .map((s) => `=== [${s.source}] (~${fmtTokens(s.estTokens)} tok) ===\n${s.text}`)
      .join("\n\n");

    return `
      <div class="ocs-item pinned-sp">
        <div class="ocs-item-head" data-expand="pinned-sp-row">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
            <span style="color:#e9d5ff;font-size:11px;font-weight:700;width:32px;flex-shrink:0;">#0</span>
            <span class="ocs-pill sp">SYSTEM PROMPT</span>
            <span style="color:#ffffff;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${snap ? `🟢 真实外发系统提示词 (${spSections.length} 段拼装)` : `系统提示词底座 (${spSections.length} 段构成)`}
            </span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <button type="button" class="ocs-btn ghost" style="padding:2px 8px;font-size:11px;" data-goto-tab="sp">编辑/注入</button>
            <span class="ocs-card-sub" style="width:54px;text-align:right;color:#e9d5ff;font-weight:600;">~${fmtTokens(spTokens)}</span>
            <span style="color:#e9d5ff;">${spOpen ? "▾" : "▸"}</span>
          </div>
        </div>
        ${
          spOpen
            ? `
          <div class="ocs-item-body">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="ocs-card-sub">${snap ? "服务端 context 钩子逐字截获的完整 System Prompt：" : "当前工作区预载结构（发新消息后更新为逐字截获版）："}</span>
              <button type="button" class="ocs-btn ghost" data-copy-text="${encodeURIComponent(fullSpText)}">复制完整 SP</button>
            </div>
            <pre class="ocs-pre">${escapeHtml(fullSpText || "正在加载…")}</pre>
          </div>
        `
            : ""
        }
      </div>

      <div class="ocs-item pinned-sp" style="background:linear-gradient(135deg, rgba(59,130,246,0.14), rgba(20,184,166,0.10));border-color:rgba(96,165,250,0.32);">
        <div class="ocs-item-head" data-expand="pinned-schema-row">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
            <span style="color:#bae6fd;font-size:11px;font-weight:700;width:32px;flex-shrink:0;">#0+</span>
            <span class="ocs-pill schema">TOOLS SCHEMA</span>
            <span style="color:#ffffff;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              随每次请求发送的 ${toolsList.filter((t) => t.enabled !== false).length} 个工具 JSON Schema
            </span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <button type="button" class="ocs-btn ghost" style="padding:2px 8px;font-size:11px;" data-goto-tab="tools">开关闸门</button>
            <span class="ocs-card-sub" style="width:54px;text-align:right;color:#bae6fd;font-weight:600;">~${fmtTokens(toolSchemaTokens)}</span>
            <span style="color:#bae6fd;">${schemaOpen ? "▾" : "▸"}</span>
          </div>
        </div>
        ${
          schemaOpen
            ? `
          <div class="ocs-item-body">
            <pre class="ocs-pre">${escapeHtml(
              toolsList
                .filter((t) => t.enabled !== false)
                .map((t) => `• ${t.name} (~${fmtTokens(t.estTokens)} tok): ${(t.description || "").split("\n")[0]}`)
                .join("\n")
            )}</pre>
          </div>
        `
            : ""
        }
      </div>
    `;
  }

  function renderSingleRowItem(row, maxRowTokens, nested = false) {
    const open = state.expandedIds.has(row.id);
    const showJson = state.jsonModeIds.has(row.id);
    const pillCls =
      row.type === "user"
        ? "user"
        : row.type === "assistant"
          ? "assistant"
          : row.type === "compaction" || row.type === "skill" || row.type === "system"
            ? "inject"
            : "tool";
    const roleLabel =
      row.type === "user"
        ? "USER"
        : row.type === "assistant"
          ? "STEP"
          : row.type === "system"
            ? "SYS-DIFF"
            : row.type.toUpperCase();
    const heatPct = Math.max(5, Math.round((row.totalEst / Math.max(1, maxRowTokens)) * 100));
    const heatColor = heatPct > 65 ? "#fb7185" : heatPct > 30 ? "#fbbf24" : "#38bdf8";

    const badges = [];
    if (row.reverted) badges.push(`<span class="ocs-pill warn">⏪ 已撤销暂存</span>`);
    else if (row.archived) badges.push(`<span class="ocs-pill muted">📦 压缩归档</span>`);
    if (row.toolNames.length > 0) badges.push(`<span class="ocs-pill tool">🔧 ×${row.toolNames.length}</span>`);
    if (row.changedFiles.length > 0) badges.push(`<span class="ocs-pill inject">📝 改 ${row.changedFiles.length} 文件</span>`);
    if (row.isTruncated) badges.push(`<span class="ocs-pill warn" title="工具输出超长，已截断并落盘">✂️ 截断</span>`);
    if (row.cacheBust) badges.push(`<span class="ocs-pill warn" title="KV 缓存发生大量重写入">⚠️ 缓存重建</span>`);
    if (row.retryCount > 0) badges.push(`<span class="ocs-pill warn">🔁 重试×${row.retryCount}</span>`);
    if (row.hasError) badges.push(`<span class="ocs-pill danger">❌ 异常</span>`);
    if (row.isInterrupted) badges.push(`<span class="ocs-pill warn">🛑 中断</span>`);
    if (row.finishReason === "length") badges.push(`<span class="ocs-pill danger">⚠️ 输出触顶截断</span>`);

    const subagentBtns = (row.subagentIDs || [])
      .map(
        (sid) =>
          `<button type="button" class="ocs-btn ghost" style="padding:1px 7px;font-size:10.5px;" data-open-session="${escapeHtml(sid)}">↗ 子代理 ${escapeHtml(sid.slice(0, 10))}…</button>`
      )
      .join("");

    const timingNote = [
      row.ttftMs ? `首字 ${fmtMs(row.ttftMs)}` : "",
      row.durationMs ? `总计 ${fmtMs(row.durationMs)}` : "",
      row.cacheRead ? `缓存读 ${fmtTokens(row.cacheRead)}` : "",
      row.cacheWrite ? `缓存写 ${fmtTokens(row.cacheWrite)}` : ""
    ]
      .filter(Boolean)
      .join(" · ");

    return `
      <div class="ocs-item ${row.reverted ? "reverted" : ""}" style="${row.archived ? "opacity:0.54;" : row.type === "compaction" ? "border-color:rgba(74,222,128,0.45);background:rgba(20,83,45,0.22);" : ""}">
        <div class="ocs-item-head" data-expand="${escapeHtml(row.id)}">
          <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
            <span style="color:#94a3b8;font-size:11px;font-variant-numeric:tabular-nums;width:${nested ? "24px" : "32px"};flex-shrink:0;">#${row.index}</span>
            <span class="ocs-pill ${pillCls}">${roleLabel}</span>
            <span style="color:#f1f5f9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(row.preview)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;">
            ${badges.join("")}
            ${subagentBtns}
            <div class="ocs-heat-wrap" title="单步上下文体积热力">
              <div class="ocs-heat-fill" style="width:${heatPct}%;background:${heatColor};"></div>
            </div>
            <span class="ocs-card-sub" style="width:50px;text-align:right;font-variant-numeric:tabular-nums;">~${fmtTokens(row.totalEst)}</span>
            <span style="color:#94a3b8;">${open ? "▾" : "▸"}</span>
          </div>
        </div>
        ${
          open
            ? `
          <div class="ocs-item-body">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span class="ocs-card-sub">
                ID: ${escapeHtml(row.id)}
                ${row.model ? ` · 模型: ${escapeHtml(row.model)}` : ""}
                ${row.finishReason ? ` · 结束原因: ${escapeHtml(row.finishReason)}` : ""}
                ${timingNote ? ` · ${escapeHtml(timingNote)}` : ""}
              </span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="ocs-btn ghost" data-toggle-json="${escapeHtml(row.id)}">${showJson ? "切换可读拆解" : "查看原始 JSON"}</button>
                <button type="button" class="ocs-btn ghost" data-copy-text="${encodeURIComponent(JSON.stringify(row.raw, null, 2))}">复制 JSON</button>
              </div>
            </div>
            ${
              showJson
                ? `<pre class="ocs-pre">${escapeHtml(JSON.stringify(row.raw, null, 2))}</pre>`
                : row.details
                    .map(
                      (d) => `
                  <div>
                    <div class="ocs-card-sub" style="margin-bottom:4px;color:#e9d5ff;font-weight:600;">${escapeHtml(d.kind)}${d.tokens ? ` (~${fmtTokens(d.tokens)} tok)` : ""}</div>
                    <pre class="ocs-pre">${escapeHtml(d.text)}</pre>
                  </div>
                `
                    )
                    .join("")
            }
          </div>
        `
            : ""
        }
      </div>
    `;
  }

  function renderDOM() {
    const session = currentSession;
    if (!session || !session.id) {
      container.innerHTML = `<div class="ocs-card"><div class="ocs-card-title">✦ 等待会话加载…</div></div>`;
      return;
    }

    const data = session.server?.data;
    const messages = getMergedMessages(session);
    const info = data ? data.session.get(session.id) : undefined;
    const lastStep = messages.length ? lastAssistantWithUsage(messages, info?.revert?.messageID) : undefined;

    const msgStats = analyzeCompleteTrajectory(messages, info);
    const snap = state.rpcData?.snapshot;
    const auxEvents = state.rpcData?.auxEvents || [];
    const fallbackSections = state.rpcData?.fallbackSections || [];
    const spSections = snap?.systemSections?.length ? snap.systemSections : fallbackSections;
    const catalog = state.rpcData?.catalog || { tools: [], skills: [], agents: [], mcps: [] };
    const controls = state.rpcData?.controls || { rules: {}, customSystem: "", disabledTools: [] };

    const spTokens = snap
      ? snap.systemTokens
      : Math.max(
          1200,
          spSections.reduce((s, sec) => s + (sec.estTokens || 0), 0)
        );

    const toolsList = snap?.tools?.length ? snap.tools : catalog.tools || [];
    const toolSchemaTokens = snap
      ? snap.activeToolTokens
      : toolsList.filter((t) => t.enabled !== false).reduce((s, t) => s + (t.estTokens || 0), 0);

    const savedSchemaTokens = snap
      ? snap.savedToolTokens
      : toolsList.filter((t) => t.enabled === false).reduce((s, t) => s + (t.estTokens || 0), 0);

    const ephTokens = snap?.ephemeralTokens || 420;
    const userTokens = msgStats.userTokens;
    const aiTokens = msgStats.assistantProseTokens + msgStats.reasoningTokens;
    const toolOutTokens = msgStats.toolOutputTokens + ephTokens;

    const reportedTotal = lastStep
      ? (lastStep.tokens.input || 0) +
        (lastStep.tokens.output || 0) +
        (lastStep.tokens.reasoning || 0) +
        (lastStep.tokens.cache?.read || 0) +
        (lastStep.tokens.cache?.write || 0)
      : 0;

    const estSum = Math.max(1, spTokens + toolSchemaTokens + userTokens + aiTokens + toolOutTokens);
    const displayTotal = reportedTotal > 0 ? reportedTotal : estSum;

    const cacheRead = lastStep?.tokens?.cache?.read || 0;
    const cacheHitPct =
      reportedTotal > 0 ? Math.min(100, Math.round((cacheRead / Math.max(1, reportedTotal)) * 100)) : 0;

    const activeRuleCount =
      Object.values(controls.rules || {}).filter(Boolean).length +
      (controls.customSystem?.trim() ? 1 : 0) +
      (controls.disabledTools?.length || 0);

    const pct = (v) => Math.max(2, Math.round((v / estSum) * 100));

    const activeElId = document.activeElement?.id;
    const selStart = document.activeElement?.selectionStart;
    const selEnd = document.activeElement?.selectionEnd;

    const bannersHtml = renderBanners(info, auxEvents);
    let bodyHtml = "";

    if (state.activeTab === "anatomy") {
      const layers = [
        {
          name: "1. 系统提示词 (SP & 规则)",
          tokens: spTokens,
          color: "#c084fc",
          tab: "sp",
          desc: snap
            ? `🟢 已捕获 ${spSections.length} 段真实外发 SP（核心底座 / AGENTS.md / 环境 / 技能目录）`
            : `共 ${spSections.length || 4} 大模块（底座规范 / Agent 人设 / 环境 / 技能目录）`
        },
        {
          name: "2. 工具与函数定义 (Tools Schema)",
          tokens: toolSchemaTokens,
          color: "#60a5fa",
          tab: "tools",
          desc: `挂载了 ${toolsList.filter((t) => t.enabled !== false).length} 个工具的 JSON Schema${savedSchemaTokens > 0 ? `（已拦截节省 ${fmtTokens(savedSchemaTokens)}）` : "（隐形开销大户，点此可开关）"}`
        },
        {
          name: "3. 工具返回 & 动态/技能注入",
          tokens: toolOutTokens,
          color: "#fb923c",
          tab: "messages",
          desc: "文件读取、Shell 输出、按需加载的 <skill_content>、跨天/工具变更 <system-update>"
        },
        {
          name: "4. AI 回复正文 & 思维链",
          tokens: aiTokens,
          color: "#38bdf8",
          tab: "messages",
          desc: `活跃正文约 ${fmtTokens(msgStats.assistantProseTokens)} · 内部思考链约 ${fmtTokens(msgStats.reasoningTokens)}`
        },
        {
          name: "5. 用户提问 & 多模态附件",
          tokens: userTokens,
          color: "#f472b6",
          tab: "messages",
          desc: `共 ${msgStats.turns.length} 轮交互（含截图附件、@文件引用与中途引导消息）`
        }
      ];

      bodyHtml = `
        ${bannersHtml}
        <div class="ocs-card">
          <div class="ocs-card-head">
            <div>
              <div class="ocs-card-title">📊 大模型真实上下文全景解剖</div>
              <div class="ocs-card-sub">自动识别压缩检查点、/undo 撤销边界、技能按需注入、工具截断落盘与 KV 缓存命中状态</div>
            </div>
            <button type="button" class="ocs-btn" data-action="compact" ${state.compacting ? "disabled" : ""}>
              ${state.compacting ? "压缩中…" : "⚡ 一键压缩历史"}
            </button>
          </div>

          <div class="ocs-kpi-row">
            <div class="ocs-kpi">
              <div class="ocs-kpi-label">活跃窗口总词元</div>
              <div class="ocs-kpi-val">${fmtTokens(displayTotal)}</div>
            </div>
            <div class="ocs-kpi">
              <div class="ocs-kpi-label">SP + 工具固定底座</div>
              <div class="ocs-kpi-val" style="color:#e9d5ff;">~${fmtTokens(spTokens + toolSchemaTokens)}</div>
            </div>
            <div class="ocs-kpi">
              <div class="ocs-kpi-label">KV 缓存命中率</div>
              <div class="ocs-kpi-val" style="color:#4ade80;">${reportedTotal > 0 ? cacheHitPct + "%" : "—"}</div>
            </div>
            <div class="ocs-kpi">
              <div class="ocs-kpi-label">对话轮次 / 底层帧</div>
              <div class="ocs-kpi-val" style="color:#bae6fd;">${msgStats.turns.length} 轮${snap?.outgoingMessages ? ` · ${snap.outgoingMessages.length} 帧` : ""}</div>
            </div>
          </div>

          <div class="ocs-stack-bar" title="活跃窗口五层构成比例">
            ${layers
              .map(
                (l) =>
                  `<div class="ocs-stack-seg" style="width:${pct(l.tokens)}%;background:${l.color};" title="${escapeHtml(l.name)}: ~${fmtTokens(l.tokens)}"></div>`
              )
              .join("")}
          </div>

          <div class="ocs-legend-grid">
            ${layers
              .map(
                (l) => `
              <div class="ocs-layer-box" data-goto-tab="${l.tab}">
                <div class="ocs-layer-top">
                  <span><span class="ocs-swatch" style="background:${l.color}"></span>${escapeHtml(l.name)}</span>
                  <span style="color:${l.color};font-variant-numeric:tabular-nums;">~${fmtTokens(l.tokens)}</span>
                </div>
                <div class="ocs-card-sub">${escapeHtml(l.desc)}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="ocs-card">
          <div class="ocs-card-head">
            <div>
              <div class="ocs-card-title">🎛️ 快捷 AI 行为干预开关</div>
              <div class="ocs-card-sub">开启后自动通过服务端拦截器注入下一轮 System Prompt，不污染聊天记录</div>
            </div>
            <button type="button" class="ocs-btn ghost" data-goto-tab="sp">编辑自定义 SP →</button>
          </div>
          <div class="ocs-rule-grid">
            ${PRESET_META.map((r) => {
              const on = !!controls.rules?.[r.key];
              return `
                <div class="ocs-rule-card ${on ? "on" : ""}" data-toggle-rule="${r.key}">
                  <div>
                    <div style="font-weight:620;color:#fff;">${r.icon} ${escapeHtml(r.title)}</div>
                    <div class="ocs-card-sub" style="margin-top:2px;">${escapeHtml(r.desc)}</div>
                  </div>
                  <div class="ocs-switch ${on ? "on" : ""}"></div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    } else if (state.activeTab === "sp") {
      bodyHtml = `
        <div class="ocs-card">
          <div class="ocs-card-head">
            <div>
              <div class="ocs-card-title">✍️ 会话级动态 System Prompt 注入</div>
              <div class="ocs-card-sub">自由编写你要强加给当前会话 AI 的最高优先级规则（下一轮立即随 SP 发送）</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="ocs-btn ghost" data-save-custom="global" ${state.saving ? "disabled" : ""}>设为全局默认</button>
              <button type="button" class="ocs-btn" data-save-custom="session" ${state.saving ? "disabled" : ""}>${state.saving ? "保存中…" : "应用到本会话"}</button>
            </div>
          </div>
          <textarea id="ocsCustomSpInput" class="ocs-textarea" placeholder="例如：1. 所有代码改动必须保留中文注释；2. 优先复用现有工具函数，不要新建多余文件…">${escapeHtml(state.draftCustomSystem)}</textarea>
          <div class="ocs-rule-grid">
            ${PRESET_META.map((r) => {
              const on = !!controls.rules?.[r.key];
              return `
                <div class="ocs-rule-card ${on ? "on" : ""}" data-toggle-rule="${r.key}">
                  <div>
                    <div style="font-weight:620;color:#fff;">${r.icon} ${escapeHtml(r.title)}</div>
                    <div class="ocs-card-sub">${escapeHtml(r.desc)}</div>
                  </div>
                  <div class="ocs-switch ${on ? "on" : ""}"></div>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="ocs-card">
          <div class="ocs-card-head">
            <div>
              <div class="ocs-card-title">🧠 System Prompt 完整构成透视 (${spSections.length} 段 · ~${fmtTokens(spTokens)} tok)</div>
              <div class="ocs-card-sub">
                ${
                  snap
                    ? `🟢 已实时捕获真实发往 ${escapeHtml(snap.model?.providerID)}/${escapeHtml(snap.model?.id)} 的逐字 System Prompt 原文`
                    : `已预载当前工作区 SP 构成模块；发新消息后将自动切换为 100% 逐字真实外发原文`
                }
              </div>
            </div>
          </div>

          <div class="ocs-list">
            ${spSections
              .map((sec) => {
                const open = state.expandedIds.has(sec.id);
                const badgeCls = sec.category === "injected" ? "inject" : "sp";
                return `
                  <div class="ocs-item">
                    <div class="ocs-item-head" data-expand="${escapeHtml(sec.id)}">
                      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                        <span class="ocs-pill ${badgeCls}">${sec.category === "injected" ? "实时注入" : "SP 底座"}</span>
                        <span style="font-weight:600;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(sec.source)}</span>
                      </div>
                      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                        <span class="ocs-card-sub">~${fmtTokens(sec.estTokens)} tok (${sec.chars} 字)</span>
                        <span style="color:#94a3b8;">${open ? "▾" : "▸"}</span>
                      </div>
                    </div>
                    ${
                      open
                        ? `
                      <div class="ocs-item-body">
                        <div style="display:flex;justify-content:flex-end;">
                          <button type="button" class="ocs-btn ghost" data-copy-text="${encodeURIComponent(sec.text)}">复制此段原文</button>
                        </div>
                        <pre class="ocs-pre">${escapeHtml(sec.text)}</pre>
                      </div>
                    `
                        : ""
                    }
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    } else if (state.activeTab === "tools") {
      const q = state.toolQuery.trim().toLowerCase();
      const filteredTools = toolsList.filter(
        (t) => !q || t.name.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q)
      );
      const maxToolTok = Math.max(1, ...toolsList.map((t) => t.estTokens || 1));

      bodyHtml = `
        <div class="ocs-card">
          <div class="ocs-card-head">
            <div>
              <div class="ocs-card-title">🛠️ 工具定义闸门 (${toolsList.filter((t) => t.enabled !== false).length} / ${toolsList.length} 已挂载)</div>
              <div class="ocs-card-sub">每个工具都会向模型发送完整 JSON Schema（共约 ~${fmtTokens(toolSchemaTokens)} tok）。关掉不需要的工具可物理禁止调用并节省上下文！</div>
            </div>
            ${
              (controls.disabledTools || []).length > 0
                ? `<button type="button" class="ocs-btn ghost" data-enable-all-tools="1">全部恢复启用</button>`
                : ""
            }
          </div>

          <div class="ocs-filter-row">
            <input id="ocsToolSearchInput" class="ocs-search" type="text" placeholder="搜索工具名称或描述 (如 shell, edit, browser)…" value="${escapeHtml(state.toolQuery)}" />
          </div>

          <div class="ocs-list">
            ${filteredTools
              .map((tool) => {
                const id = `tool-${tool.name}`;
                const open = state.expandedIds.has(id);
                const enabled = tool.enabled !== false;
                const barW = Math.max(6, Math.round(((tool.estTokens || 1) / maxToolTok) * 100));
                return `
                  <div class="ocs-item" style="${enabled ? "" : "opacity:0.62;"}">
                    <div class="ocs-item-head" data-expand="${escapeHtml(id)}">
                      <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                        <span class="ocs-pill tool">${escapeHtml(tool.name)}</span>
                        <span class="ocs-card-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml((tool.description || "").split("\n")[0].slice(0, 70))}</span>
                      </div>
                      <div style="display:flex;align-items:center;gap:10px;flex-shrink:0;">
                        <div class="ocs-heat-wrap" title="Schema 体积占比">
                          <div class="ocs-heat-fill" style="width:${barW}%;background:${enabled ? "#60a5fa" : "#64748b"};"></div>
                        </div>
                        <span class="ocs-card-sub" style="width:52px;text-align:right;font-variant-numeric:tabular-nums;">~${fmtTokens(tool.estTokens)}</span>
                        <div class="ocs-switch ${enabled ? "on" : ""}" data-toggle-tool="${escapeHtml(tool.name)}" title="点击启用/禁用此工具"></div>
                      </div>
                    </div>
                    ${
                      open
                        ? `
                      <div class="ocs-item-body">
                        <div class="ocs-card-sub">发送给大模型的完整工具 Schema 定义：</div>
                        <pre class="ocs-pre">${escapeHtml(tool.schemaText)}</pre>
                      </div>
                    `
                        : ""
                    }
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    } else if (state.activeTab === "messages") {
      const q = state.msgQuery.trim().toLowerCase();
      const wireFrames = snap?.outgoingMessages || [];
      const pinnedTop = renderPinnedSystemRows(spSections, spTokens, toolsList, toolSchemaTokens, snap);

      let listContentHtml = "";

      if (state.trajMode === "turns") {
        // Mode 1: Human-Centric Turn Tree (Turn #1 .. Turn #N)
        const maxTurnTok = Math.max(1, ...msgStats.turns.map((t) => t.totalTokens));
        const filteredTurns = msgStats.turns.filter((turn) => {
          if (!q) return true;
          return turn.steps.some(
            (s) =>
              s.preview.toLowerCase().includes(q) ||
              s.toolNames.some((tn) => tn.toLowerCase().includes(q)) ||
              s.changedFiles.some((cf) => cf.toLowerCase().includes(q))
          );
        });

        listContentHtml = `
          ${!q ? pinnedTop : ""}
          ${filteredTurns
            .map((turn) => {
              const open = state.expandedIds.has(turn.id);
              const isCompactionTurn = turn.lead.type === "compaction";
              const heatPct = Math.max(5, Math.round((turn.totalTokens / maxTurnTok) * 100));
              const heatColor = heatPct > 65 ? "#fb7185" : heatPct > 30 ? "#fbbf24" : "#a78bfa";

              const turnBadges = [];
              if (turn.reverted) turnBadges.push(`<span class="ocs-pill warn">⏪ 已撤销</span>`);
              else if (turn.archived) turnBadges.push(`<span class="ocs-pill muted">📦 压缩归档</span>`);
              if (turn.assistantSteps > 0)
                turnBadges.push(`<span class="ocs-pill assistant">${turn.assistantSteps} 步推理</span>`);
              if (turn.toolCallsCount > 0)
                turnBadges.push(`<span class="ocs-pill tool">🔧 工具×${turn.toolCallsCount}</span>`);
              if (turn.changedFiles.size > 0)
                turnBadges.push(`<span class="ocs-pill inject">📝 改 ${turn.changedFiles.size} 文件</span>`);
              if (turn.subagentIDs.size > 0)
                turnBadges.push(`<span class="ocs-pill sp">🤖 子代理×${turn.subagentIDs.size}</span>`);
              if (turn.hasSkillLoad) turnBadges.push(`<span class="ocs-pill sp">📚 载入技能</span>`);
              if (turn.hasSystemUpdate) turnBadges.push(`<span class="ocs-pill inject">🔄 动态变更</span>`);
              if (turn.hasTruncated) turnBadges.push(`<span class="ocs-pill warn">✂️ 含截断输出</span>`);
              if (turn.hasCacheBust) turnBadges.push(`<span class="ocs-pill warn">⚠️ 缓存重建</span>`);
              if (turn.hasError) turnBadges.push(`<span class="ocs-pill danger">❌ 报错</span>`);
              if (turn.isInterrupted) turnBadges.push(`<span class="ocs-pill warn">🛑 中断</span>`);
              if (turn.totalDurationMs > 0)
                turnBadges.push(`<span class="ocs-pill muted">⏱️ ${fmtMs(turn.totalDurationMs)}</span>`);

              return `
                <div class="ocs-item turn-card ${turn.reverted ? "reverted" : ""}" style="${turn.archived ? "opacity:0.55;" : isCompactionTurn ? "border-left-color:#4ade80;background:rgba(20,83,45,0.22);" : ""}">
                  <div class="ocs-item-head" data-expand="${escapeHtml(turn.id)}">
                    <div style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                        <span class="ocs-pill ${isCompactionTurn ? "inject" : "user"}">${isCompactionTurn ? "COMPACTION" : `Turn #${turn.turnNumber}`}</span>
                        <span style="font-weight:620;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(turn.lead.preview)}</span>
                      </div>
                      ${
                        turn.finalReplyPreview
                          ? `<div class="ocs-card-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">↳ 回复: ${escapeHtml(turn.finalReplyPreview)}</div>`
                          : ""
                      }
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;">
                      ${turnBadges.join("")}
                      <div class="ocs-heat-wrap" title="本轮累计上下文增量">
                        <div class="ocs-heat-fill" style="width:${heatPct}%;background:${heatColor};"></div>
                      </div>
                      <span class="ocs-card-sub" style="width:52px;text-align:right;font-variant-numeric:tabular-nums;">+${fmtTokens(turn.totalTokens)}</span>
                      <span style="color:#94a3b8;">${open ? "▾" : "▸"}</span>
                    </div>
                  </div>
                  ${
                    open
                      ? `
                    <div class="ocs-item-body">
                      ${
                        turn.changedFiles.size > 0
                          ? `<div class="ocs-card-sub" style="color:#bbf7d0;">📝 本轮快照记录变更文件 (/undo 可回滚): ${[...turn.changedFiles].map(escapeHtml).join(", ")}</div>`
                          : ""
                      }
                      <div class="ocs-step-row">
                        ${turn.steps.map((st) => renderSingleRowItem(st, msgStats.maxRowTokens, true)).join("")}
                      </div>
                    </div>
                  `
                      : ""
                  }
                </div>
              `;
            })
            .join("")}
        `;
      } else if (state.trajMode === "wire") {
        // Mode 2: Exact 1:1 LLM Wire Payload Frames (event.messages[])
        const maxWireTok = Math.max(1, ...wireFrames.map((w) => w.estTokens || 1));
        const filteredWire = wireFrames.filter(
          (w) =>
            !q ||
            w.preview.toLowerCase().includes(q) ||
            w.role.toLowerCase().includes(q) ||
            (w.toolCalls || []).some((t) => t.toLowerCase().includes(q))
        );

        listContentHtml = `
          ${!q ? pinnedTop : ""}
          ${
            wireFrames.length === 0
              ? `<div class="ocs-card-sub" style="padding:12px;">尚未捕获当前会话的底层电报帧。在左侧发送任意一条新消息后，此处会 1:1 列出真实发给大模型 API 的全部 messages[] 协议帧（例如 assistant tool_call 帧与独立的 role="tool" 返回帧）。</div>`
              : filteredWire
                  .map((wf) => {
                    const wid = `wire-${wf.index}`;
                    const open = state.expandedIds.has(wid);
                    const pCls =
                      wf.role === "user"
                        ? "user"
                        : wf.role === "assistant"
                          ? "assistant"
                          : wf.role === "tool"
                            ? "tool"
                            : "sp";
                    const heatPct = Math.max(5, Math.round(((wf.estTokens || 1) / maxWireTok) * 100));
                    const heatColor = heatPct > 65 ? "#fb7185" : heatPct > 30 ? "#fbbf24" : "#60a5fa";

                    return `
                      <div class="ocs-item">
                        <div class="ocs-item-head" data-expand="${wid}">
                          <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
                            <span style="color:#94a3b8;font-size:11px;font-variant-numeric:tabular-nums;width:36px;flex-shrink:0;">F#${wf.index}</span>
                            <span class="ocs-pill ${pCls}">${escapeHtml(wf.role.toUpperCase())}</span>
                            <span style="color:#f1f5f9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(wf.preview)}</span>
                          </div>
                          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                            ${wf.hasEphemeral ? `<span class="ocs-pill inject">隐藏注入块</span>` : ""}
                            ${wf.hasSkillContent ? `<span class="ocs-pill sp">技能手册</span>` : ""}
                            ${wf.hasImage ? `<span class="ocs-pill user">🖼️ 多模态图</span>` : ""}
                            ${wf.isTruncated ? `<span class="ocs-pill warn">✂️ 已截断</span>` : ""}
                            <div class="ocs-heat-wrap">
                              <div class="ocs-heat-fill" style="width:${heatPct}%;background:${heatColor};"></div>
                            </div>
                            <span class="ocs-card-sub" style="width:50px;text-align:right;font-variant-numeric:tabular-nums;">~${fmtTokens(wf.estTokens)}</span>
                            <span style="color:#94a3b8;">${open ? "▾" : "▸"}</span>
                          </div>
                        </div>
                        ${
                          open
                            ? `
                          <div class="ocs-item-body">
                            ${
                              wf.ephemeralBlocks?.length
                                ? `<div><div class="ocs-card-sub" style="color:#bbf7d0;margin-bottom:4px;">🕵️ 帧内隐藏注入块 (&lt;EPHEMERAL_MESSAGE&gt; / &lt;system-update&gt; / &lt;skill_content&gt;)：</div><pre class="ocs-pre">${escapeHtml(wf.ephemeralBlocks.join("\n\n---\n\n"))}</pre></div>`
                                : ""
                            }
                            <div>
                              <div class="ocs-card-sub" style="margin-bottom:4px;">⚡ 发往大模型 API 的协议帧内容 (${wf.chars} chars)：</div>
                              <pre class="ocs-pre">${escapeHtml(wf.bodyPreview || "")}</pre>
                            </div>
                          </div>
                        `
                            : ""
                        }
                      </div>
                    `;
                  })
                  .join("")
          }
        `;
      } else {
        // Mode 3: Flat Events & Token Assassin Hotspots
        let rows = [...msgStats.parsed];
        if (state.msgFilter === "heavy") {
          rows = rows.filter((r) => r.activeInContext).sort((a, b) => b.totalEst - a.totalEst).slice(0, 35);
        } else if (state.msgFilter === "files") {
          rows = rows.filter((r) => r.changedFiles.length > 0);
        } else if (state.msgFilter === "state") {
          rows = rows.filter((r) =>
            ["compaction", "skill", "system", "model-switched", "agent-switched", "location-switched", "shell", "synthetic"].includes(r.type)
          );
        } else if (state.msgFilter === "issues") {
          rows = rows.filter((r) => r.hasError || r.isInterrupted || r.isTruncated || r.retryCount > 0 || r.cacheBust || r.reverted);
        }

        if (q) {
          rows = rows.filter(
            (r) =>
              r.preview.toLowerCase().includes(q) ||
              r.toolNames.some((t) => t.toLowerCase().includes(q)) ||
              r.changedFiles.some((f) => f.toLowerCase().includes(q)) ||
              r.id.toLowerCase().includes(q)
          );
        }

        listContentHtml = `
          ${state.msgFilter === "all" && !q ? pinnedTop : ""}
          ${
            rows.length === 0
              ? `<div class="ocs-card-sub" style="padding:12px;">当前筛选条件下无匹配事件记录。</div>`
              : rows.map((r) => renderSingleRowItem(r, msgStats.maxRowTokens, false)).join("")
          }
        `;
      }

      bodyHtml = `
        ${bannersHtml}
        <div class="ocs-card">
          <div class="ocs-card-head">
            <div>
              <div class="ocs-card-title">📜 完备上下文与执行轨迹透视</div>
              <div class="ocs-card-sub">三重视角：宏观轮次树 · 1:1 模型 API 电报帧 (${wireFrames.length} 帧) · Token 刺客与状态变更流</div>
            </div>
            <div class="ocs-nav">
              <button type="button" class="ocs-nav-btn ${state.trajMode === "turns" ? "active" : ""}" data-traj-mode="turns">🌳 轮次树 (${msgStats.turns.length})</button>
              <button type="button" class="ocs-nav-btn ${state.trajMode === "wire" ? "active" : ""}" data-traj-mode="wire">⚡ 底层电报帧 (${wireFrames.length})</button>
              <button type="button" class="ocs-nav-btn ${state.trajMode === "events" ? "active" : ""}" data-traj-mode="events">🔥 刺客榜 & 事件流</button>
            </div>
          </div>

          <div class="ocs-filter-row">
            ${
              state.trajMode === "events"
                ? [
                    ["all", "全部事件"],
                    ["heavy", "🔥 Token 刺客榜"],
                    ["files", "📝 改过文件"],
                    ["state", "⚙️ 状态/技能/压缩"],
                    ["issues", "⚠️ 截断·重试·异常"]
                  ]
                    .map(
                      ([val, label]) =>
                        `<button type="button" class="ocs-btn ${state.msgFilter === val ? "" : "ghost"}" data-msg-filter="${val}">${label}</button>`
                    )
                    .join("")
                : ""
            }
            <input id="ocsMsgSearchInput" class="ocs-search" type="text" placeholder="搜索提问、回复、工具名、修改过的文件名…" value="${escapeHtml(state.msgQuery)}" />
          </div>

          <div class="ocs-list">
            ${listContentHtml}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="ocs-topbar">
        <div class="ocs-nav">
          <button type="button" class="ocs-nav-btn ${state.activeTab === "anatomy" ? "active" : ""}" data-tab="anatomy">📊 全景解剖</button>
          <button type="button" class="ocs-nav-btn ${state.activeTab === "sp" ? "active" : ""}" data-tab="sp">🧠 SP & 规则 ${activeRuleCount > 0 ? `(${activeRuleCount})` : ""}</button>
          <button type="button" class="ocs-nav-btn ${state.activeTab === "tools" ? "active" : ""}" data-tab="tools">🛠️ 工具闸门 (${toolsList.length})</button>
          <button type="button" class="ocs-nav-btn ${state.activeTab === "messages" ? "active" : ""}" data-tab="messages">📜 轨迹透视</button>
        </div>
        <div class="ocs-status-badge">
          <span class="ocs-dot ${snap ? "live" : "static"}"></span>
          <span>${snap ? `🟢 实时电报已同步 (${snap.outgoingMessages?.length || 0} 帧)` : "静态就绪 · 发消息同步底层电报帧"}</span>
        </div>
      </div>
      ${bodyHtml}
    `;

    if (activeElId) {
      const el = container.querySelector(`#${activeElId}`);
      if (el) {
        el.focus();
        if (typeof selStart === "number" && typeof el.setSelectionRange === "function") {
          el.setSelectionRange(selStart, selEnd);
        }
      }
    }
  }

  container.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const openSesBtn = target.closest("[data-open-session]");
    if (openSesBtn) {
      e.stopPropagation();
      const targetID = openSesBtn.getAttribute("data-open-session");
      if (targetID && currentSession?.server?.id) {
        ctx.tabs.open({ server: currentSession.server.id, id: targetID }, { focus: true });
      }
      return;
    }

    const trajBtn = target.closest("[data-traj-mode]");
    if (trajBtn) {
      state.trajMode = trajBtn.getAttribute("data-traj-mode");
      if (state.trajMode === "events" && state.msgFilter === "all") {
        state.msgFilter = "heavy";
      }
      renderDOM();
      return;
    }

    const gotoBtn = target.closest("[data-goto-tab]");
    if (gotoBtn) {
      e.stopPropagation();
      state.activeTab = gotoBtn.getAttribute("data-goto-tab");
      renderDOM();
      return;
    }

    const tabBtn = target.closest("[data-tab]");
    if (tabBtn) {
      state.activeTab = tabBtn.getAttribute("data-tab");
      renderDOM();
      return;
    }

    const toolSwitch = target.closest("[data-toggle-tool]");
    if (toolSwitch) {
      e.stopPropagation();
      const toolName = toolSwitch.getAttribute("data-toggle-tool");
      const curDisabled = new Set(state.rpcData?.controls?.disabledTools || []);
      if (curDisabled.has(toolName)) curDisabled.delete(toolName);
      else curDisabled.add(toolName);
      void persistControls({ disabledTools: [...curDisabled] });
      return;
    }

    if (target.closest("[data-enable-all-tools]")) {
      void persistControls({ disabledTools: [] });
      return;
    }

    const ruleCard = target.closest("[data-toggle-rule]");
    if (ruleCard) {
      const key = ruleCard.getAttribute("data-toggle-rule");
      const curRules = { ...(state.rpcData?.controls?.rules || {}) };
      curRules[key] = !curRules[key];
      void persistControls({ rules: curRules });
      return;
    }

    const saveCustomBtn = target.closest("[data-save-custom]");
    if (saveCustomBtn) {
      const scope = saveCustomBtn.getAttribute("data-save-custom");
      void persistControls({ customSystem: state.draftCustomSystem, scope });
      return;
    }

    if (target.closest('[data-action="compact"]')) {
      void triggerCompact();
      return;
    }

    const filterBtn = target.closest("[data-msg-filter]");
    if (filterBtn) {
      state.msgFilter = filterBtn.getAttribute("data-msg-filter");
      renderDOM();
      return;
    }

    const copyBtn = target.closest("[data-copy-text]");
    if (copyBtn) {
      e.stopPropagation();
      const raw = decodeURIComponent(copyBtn.getAttribute("data-copy-text") || "");
      void ctx.system.copy(raw).then(() => {
        ctx.toast.show({ variant: "success", title: "已复制到剪贴板" });
      });
      return;
    }

    const jsonBtn = target.closest("[data-toggle-json]");
    if (jsonBtn) {
      e.stopPropagation();
      const id = jsonBtn.getAttribute("data-toggle-json");
      if (state.jsonModeIds.has(id)) state.jsonModeIds.delete(id);
      else state.jsonModeIds.add(id);
      renderDOM();
      return;
    }

    const expandHead = target.closest("[data-expand]");
    if (expandHead) {
      const id = expandHead.getAttribute("data-expand");
      if (state.expandedIds.has(id)) state.expandedIds.delete(id);
      else state.expandedIds.add(id);
      renderDOM();
    }
  });

  container.addEventListener("input", (e) => {
    const t = e.target;
    if (!t) return;
    if (t.id === "ocsCustomSpInput") {
      state.draftCustomSystem = t.value;
      state.draftDirty = true;
    } else if (t.id === "ocsToolSearchInput") {
      state.toolQuery = t.value;
      renderDOM();
    } else if (t.id === "ocsMsgSearchInput") {
      state.msgQuery = t.value;
      renderDOM();
    }
  });

  createEffect(() => {
    const s = props.session;
    currentSession = s;
    const id = s?.id;
    const list = id && s?.server?.data ? s.server.data.session.message.list(id) : [];
    void list.length;
    const last = list.at(-1);
    void (last && last.type === "assistant" ? last.tokens?.output : 0);

    if (id && state.lastSessionID !== id) {
      void fetchServerData(s);
    }
    if (id && state.historySessionID !== id && !state.loadingHistory) {
      void fetchFullHistory(s);
    }
    renderDOM();
  });

  if (props.session?.id) {
    void fetchServerData(props.session);
    void fetchFullHistory(props.session);
  }

  let unsubRpc = null;
  try {
    unsubRpc = ctx.client.rpc(ContextStudioRpc).events.on("updated", (ev) => {
      if (!currentSession?.id || !ev?.data?.sessionID || ev.data.sessionID === currentSession.id) {
        void fetchServerData(currentSession);
        void fetchFullHistory(currentSession);
      }
    });
  } catch {}

  onCleanup(() => {
    if (typeof unsubRpc === "function") unsubRpc();
  });

  return container;
}

module.exports = Plugin.define({
  i18n: {
    en: {
      title: "✦ 掌控台",
      toggle: "打开 AI 上下文与行为掌控台"
    }
  },
  setup(ctx) {
    ctx.add(Style, studioCss);

    const studioTab = {
      id: "studio",
      get title() {
        return ctx.t("title");
      },
      pinned: true,
      closable: false
    };

    ctx.add(Panel, {
      id: "studio",
      region: "side",
      list: () => [studioTab],
      render: (props) => createStudioElement(ctx, props)
    });

    ctx.add(Command, () => ({
      id: "toggle",
      title: ctx.t("toggle"),
      bind: "mod+shift+k",
      slash: { name: "studio" },
      enabled: !!ctx.sessions.current(),
      run: () => {
        const session = ctx.sessions.current();
        if (session) ctx.layout.open(`${ctx.id}:studio`, session, { tab: "select" });
      }
    }));
  }
});
