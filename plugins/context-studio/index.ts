import { mkdir, readFile, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import { Plugin } from "@opencode/plugin"
import { ContextStudioRpc } from "./rpc"

interface Controls {
  rules: Record<string, boolean>
  customSystem: string
  disabledTools: string[]
}

interface SystemSection {
  id: string
  source: string
  category: "core" | "instructions" | "env" | "skills" | "injected" | "other"
  chars: number
  estTokens: number
  text: string
}

interface ToolSnapshotItem {
  name: string
  description: string
  schemaText: string
  chars: number
  estTokens: number
  enabled: boolean
}

interface OutgoingMsgItem {
  index: number
  role: string
  estTokens: number
  chars: number
  hasEphemeral: boolean
  hasSkillContent: boolean
  hasImage: boolean
  isTruncated: boolean
  toolCalls: string[]
  toolResultCount: number
  preview: string
  bodyPreview: string
  ephemeralBlocks: string[]
}

interface AuxEventItem {
  at: number
  kind: "compaction" | "title" | "generate" | "retry"
  model: string
  detail: string
  estTokens?: number
}

interface CapturedSnapshot {
  capturedAt: number
  sessionID: string
  agent: string
  model: { providerID: string; id: string; variant?: string }
  options: Record<string, unknown>
  systemSections: SystemSection[]
  systemTokens: number
  tools: ToolSnapshotItem[]
  activeToolTokens: number
  savedToolTokens: number
  outgoingMessages: OutgoingMsgItem[]
  ephemeralTokens: number
  wireTotalTokens: number
}

const CACHE_DIR = join(homedir(), ".cache", "opencode", "context-studio")

function safeFileKey(id: string): string {
  return String(id || "default").replace(/[^a-zA-Z0-9_-]/g, "_")
}

async function readJsonDisk<T>(filename: string): Promise<T | null> {
  try {
    const raw = await readFile(join(CACHE_DIR, filename), "utf8")
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

async function writeJsonDisk(filename: string, value: unknown): Promise<void> {
  try {
    await mkdir(CACHE_DIR, { recursive: true })
    await writeFile(join(CACHE_DIR, filename), JSON.stringify(value), "utf8")
  } catch {}
}

async function appendAuxEvent(sessionID: string, item: AuxEventItem): Promise<void> {
  if (!sessionID) return
  const file = `aux-${safeFileKey(sessionID)}.json`
  const list = (await readJsonDisk<AuxEventItem[]>(file)) ?? []
  list.push(item)
  if (list.length > 40) list.splice(0, list.length - 40)
  await writeJsonDisk(file, list)
}

function unwrapArray(val: unknown): Record<string, unknown>[] {
  if (Array.isArray(val)) return val as Record<string, unknown>[]
  if (val && typeof val === "object") {
    const rec = val as Record<string, unknown>
    for (const k of ["data", "items", "skills", "agents", "tools", "servers"]) {
      if (Array.isArray(rec[k])) return rec[k] as Record<string, unknown>[]
    }
  }
  return []
}

const PRESET_RULES: Record<string, { label: string; prompt: string }> = {
  readonly: {
    label: "只读安全模式",
    prompt:
      "【会话级强制约束 · 只读模式】当前会话处于严格只读分析模式：禁止修改、写入、删除任何本地文件或执行破坏性 Shell 命令；请仅进行代码阅读、问题诊断与方案设计。",
  },
  concise: {
    label: "极简高密度回复",
    prompt:
      "【会话级强制约束 · 极简高密度】请直接给出核心结论、关键定位与代码，省略客套寒暄、重复背景铺垫与冗长总结。",
  },
  plan_first: {
    label: "先给方案再动手",
    prompt:
      "【会话级强制约束 · 先确认方案】在执行任何多文件代码修改前，请先列出简明改动计划、涉及文件与影响范围，等待用户确认后再动手。",
  },
  explain_why: {
    label: "深度解释底层原理",
    prompt:
      "【会话级强制约束 · 原理解析】给出结论或修改时，请简明讲清底层运行机制、数据流向以及需要注意的边界条件。",
  },
}

const WRITE_TOOLS = new Set(["write", "edit", "patch", "apply_patch"])

function estimateTokens(text: string): number {
  if (!text) return 0
  let cjk = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 0x2e80 && code <= 0xfe4f) cjk++
  }
  const rest = text.length - cjk
  return Math.max(1, Math.round(cjk * 0.68 + rest * 0.27))
}

function classifySource(key: string, text: string): SystemSection["category"] {
  const lower = key.toLowerCase()
  if (lower.includes("injected") || lower.includes("context-studio") || lower.includes("掌控台")) return "injected"
  if (lower.includes("env") || lower.includes("date") || text.includes("<env>")) return "env"
  if (lower.includes("skill") || text.includes("<available_skills>")) return "skills"
  if (
    lower.includes("agent") ||
    lower.includes("claude") ||
    lower.includes("instruction") ||
    lower.endsWith(".md")
  ) {
    return "instructions"
  }
  if (lower.startsWith("core") || text.includes("# Harness") || text.includes("You are")) return "core"
  return "other"
}

function emptyControls(): Controls {
  return {
    rules: {},
    customSystem: "",
    disabledTools: [],
  }
}

function buildInjectedPrompt(controls: Controls): string {
  const lines: string[] = []
  for (const [key, enabled] of Object.entries(controls.rules || {})) {
    if (enabled && PRESET_RULES[key]) {
      lines.push(`- ${PRESET_RULES[key].prompt}`)
    }
  }
  if (controls.customSystem && controls.customSystem.trim()) {
    lines.push(`- 【用户自定义会话指令】\n${controls.customSystem.trim()}`)
  }
  if (lines.length === 0) return ""
  return `<context key="context-studio-live-rules">\n以下是用户在「上下文掌控台」中实时启用的最高优先级行为约束：\n${lines.join("\n")}\n</context>`
}

async function loadControlsFromDisk(sessionID: string): Promise<Controls> {
  if (sessionID) {
    const sessionSaved = await readJsonDisk<Controls>(`controls-${safeFileKey(sessionID)}.json`)
    if (sessionSaved) return sessionSaved
  }
  const globalSaved = await readJsonDisk<Controls>("controls-global.json")
  return globalSaved ?? emptyControls()
}

async function discoverProjectInstructionFiles(dir?: string): Promise<SystemSection[]> {
  if (!dir) return []
  const candidates = ["AGENTS.md", "CLAUDE.md", ".opencode/instructions.md"]
  const found: SystemSection[] = []
  for (const rel of candidates) {
    try {
      const fullPath = join(dir, rel)
      const content = await readFile(fullPath, "utf8")
      if (content.trim()) {
        found.push({
          id: `proj-file-${rel}`,
          source: `项目指令文件: ${fullPath}`,
          category: "instructions",
          chars: content.length,
          estTokens: estimateTokens(content),
          text: content,
        })
      }
    } catch {}
  }
  return found
}

function summarizeWireMessageBody(m: Record<string, unknown>): {
  preview: string
  bodyPreview: string
  toolCalls: string[]
  toolResultCount: number
  hasImage: boolean
  isTruncated: boolean
} {
  const toolCalls: string[] = []
  let toolResultCount = 0
  let hasImage = false
  let preview = ""
  const partsOut: string[] = []

  if (typeof m.content === "string") {
    preview = m.content
    partsOut.push(m.content.slice(0, 4000))
  } else if (Array.isArray(m.content)) {
    for (const c of m.content) {
      const item = (c ?? {}) as Record<string, unknown>
      const cType = String(item.type ?? "")
      if (cType === "text" && typeof item.text === "string") {
        if (!preview) preview = item.text
        partsOut.push(item.text.slice(0, 3500))
      } else if (cType === "reasoning" && typeof item.text === "string") {
        partsOut.push(`[💭 Reasoning]\n${item.text.slice(0, 2000)}`)
      } else if (cType.includes("tool-call") || cType === "tool_use" || cType === "tool") {
        const tName = String(item.toolName ?? item.name ?? "tool")
        toolCalls.push(tName)
        const args = JSON.stringify(item.args ?? item.input ?? {}, null, 2)
        partsOut.push(`[🔧 Tool Call: ${tName}]\n${args.slice(0, 2000)}`)
      } else if (cType.includes("tool-result") || cType === "tool_result") {
        toolResultCount++
        const tName = String(item.toolName ?? item.name ?? "tool_result")
        const resVal = item.result ?? item.output ?? item.content ?? ""
        const resStr = typeof resVal === "string" ? resVal : JSON.stringify(resVal, null, 2)
        if (resStr.includes("image/") || resStr.includes('"type":"image"')) hasImage = true
        if (!preview) preview = `[${tName} 返回] ${resStr.slice(0, 120)}`
        partsOut.push(`[📥 Tool Result: ${tName} (${resStr.length} chars)]\n${resStr.slice(0, 3500)}`)
      } else if (cType.includes("image") || cType === "file") {
        hasImage = true
        partsOut.push(`[🖼️ 多模态媒体块: ${String(item.mimeType ?? item.mediaType ?? cType)}]`)
      } else {
        const s = JSON.stringify(item, null, 2)
        partsOut.push(s.slice(0, 1500))
      }
    }
  } else {
    const s = JSON.stringify(m, null, 2)
    preview = s
    partsOut.push(s.slice(0, 3500))
  }

  const joined = partsOut.join("\n\n")
  const isTruncated =
    joined.includes("full output saved to") ||
    joined.includes("[Output truncated") ||
    joined.includes("truncated preview")

  const cleanPreview = preview
    .replace(/<EPHEMERAL_MESSAGE>[\s\S]*?<\/EPHEMERAL_MESSAGE>/g, "[底座注入] ")
    .replace(/<system-update>[\s\S]*?<\/system-update>/g, "[动态系统通知] ")
    .replace(/<background-result[^>]*>/g, "[后台子代理回报] ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140)

  return {
    preview: cleanPreview || (toolCalls.length ? `调用工具: ${toolCalls.join(", ")}` : `(${String(m.role ?? "frame")})`),
    bodyPreview: joined.slice(0, 5000),
    toolCalls,
    toolResultCount,
    hasImage,
    isTruncated,
  }
}

export default Plugin.define({
  id: "context-studio",
  async setup(ctx) {
    let emitUpdate: ((sessionID: string) => void) | undefined

    const rpcReg = await ctx.rpc.register(ContextStudioRpc, {
      inspect: async (rawInput) => {
        const { sessionID, directory } = rawInput as { sessionID: string; directory?: string }
        const controls = await loadControlsFromDisk(sessionID)
        const snapshot = sessionID ? await readJsonDisk<CapturedSnapshot>(`snap-${safeFileKey(sessionID)}.json`) : null
        const auxEvents = sessionID ? ((await readJsonDisk<AuxEventItem[]>(`aux-${safeFileKey(sessionID)}.json`)) ?? []) : []

        const [toolsRes, skillsRes, agentsRes, mcpRes] = await Promise.allSettled([
          ctx.tool.list(),
          ctx.skill.list(),
          ctx.agent.list(),
          ctx.mcp.list(),
        ])

        const disabledSet = new Set(controls.disabledTools || [])
        if (controls.rules?.readonly) {
          WRITE_TOOLS.forEach((t) => disabledSet.add(t))
        }

        const rawTools = toolsRes.status === "fulfilled" ? unwrapArray(toolsRes.value) : []
        const staticTools: ToolSnapshotItem[] = rawTools.map((t) => {
          const name = String(t.id ?? t.name ?? "unknown")
          const desc = String(t.description ?? "")
          const schemaStr = JSON.stringify({ name, description: desc, input: t.input ?? {} }, null, 2)
          return {
            name,
            description: desc,
            schemaText: schemaStr.slice(0, 12000),
            chars: schemaStr.length,
            estTokens: estimateTokens(schemaStr),
            enabled: !disabledSet.has(name),
          }
        })
        staticTools.sort((a, b) => b.estTokens - a.estTokens)

        const rawSkills = skillsRes.status === "fulfilled" ? unwrapArray(skillsRes.value) : []
        const skills = rawSkills.map((s) => ({
          id: String(s.id ?? ""),
          name: String(s.name ?? s.id ?? ""),
          description: String(s.description ?? ""),
          path: String(s.path ?? ""),
          estTokens: estimateTokens(String(s.description ?? "") + String(s.content ?? "")),
        }))

        const rawAgents = agentsRes.status === "fulfilled" ? unwrapArray(agentsRes.value) : []
        const agents = rawAgents.map((a) => ({
          id: String(a.id ?? a.name ?? ""),
          name: String(a.name ?? a.id ?? ""),
          description: String(a.description ?? ""),
          mode: String(a.mode ?? "primary"),
          system: String(a.system ?? a.prompt ?? ""),
          estTokens: estimateTokens(String(a.system ?? a.prompt ?? "")),
        }))

        const rawMcps = mcpRes.status === "fulfilled" ? unwrapArray(mcpRes.value) : []
        const mcps = rawMcps.map((m) => ({
          name: String(m.name ?? m.id ?? ""),
          status: String(m.status ?? "unknown"),
        }))

        const targetDir = directory || ctx.location?.directory || ""
        const projInstructions = snapshot ? [] : await discoverProjectInstructionFiles(targetDir)
        const injectedPreview = buildInjectedPrompt(controls)

        const fallbackSections: SystemSection[] = snapshot
          ? []
          : [
              {
                id: "preview-harness",
                source: "1. OpenCode 核心底座规范 (Core Harness & Code Mode)",
                category: "core",
                chars: 2650,
                estTokens: 780,
                text: [
                  "You are an AI agent running in OpenCode, a coding agent harness.",
                  "- Responses are rendered as GitHub-flavored Markdown.",
                  "- Prefer parallelizing independent tool calls.",
                  "- Prefer dedicated tools (read, edit, write, grep, glob) over shell commands.",
                  "- Code Mode (`execute` tool): script automation, browser, and opencode namespace tools in JavaScript.",
                ].join("\n"),
              },
              ...agents
                .filter((a) => a.system || a.mode === "primary")
                .slice(0, 3)
                .map((a, idx) => {
                  const txt =
                    a.system ||
                    `Agent ID: ${a.id}\nMode: ${a.mode}\nDescription: ${a.description || "默认主智能体 (Build)"}`
                  return {
                    id: `preview-agent-${idx}`,
                    source: `2. 智能体人设配置 (Agent: ${a.name})`,
                    category: "core" as const,
                    chars: txt.length,
                    estTokens: estimateTokens(txt),
                    text: txt,
                  }
                }),
              {
                id: "preview-env",
                source: "3. 运行环境与工作区注入 (<env>)",
                category: "env",
                chars: 220,
                estTokens: 70,
                text: `<env>\n  Working directory: ${targetDir || "(current workspace)"}\n  Platform: ${process.platform}\n  Date: ${new Date().toDateString()}\n</env>`,
              },
              ...projInstructions,
              {
                id: "preview-skills",
                source: `4. 可用技能目录 (<available_skills> · ${skills.length} 项)`,
                category: "skills",
                chars: 400,
                estTokens: skills.reduce((sum, s) => sum + Math.min(140, s.estTokens || 60), 40),
                text:
                  skills.length > 0
                    ? `<available_skills>\n${skills
                        .map(
                          (s) =>
                            `  <skill>\n    <id>${s.id}</id>\n    <name>${s.name}</name>\n    <description>${s.description}</description>\n  </skill>`
                        )
                        .join("\n")}\n</available_skills>`
                    : "<available_skills> (无技能) </available_skills>",
              },
              ...(injectedPreview
                ? [
                    {
                      id: "preview-injected",
                      source: "5. 掌控台 · 实时注入规则 (Live Rules)",
                      category: "injected" as const,
                      chars: injectedPreview.length,
                      estTokens: estimateTokens(injectedPreview),
                      text: injectedPreview,
                    },
                  ]
                : []),
            ]

        return {
          snapshot,
          auxEvents,
          fallbackSections,
          controls,
          catalog: {
            tools: staticTools,
            skills,
            agents,
            mcps,
          },
        }
      },

      saveControls: async (rawInput) => {
        const input = rawInput as {
          sessionID: string
          scope?: string
          rules: Record<string, boolean>
          customSystem: string
          disabledTools: string[]
        }
        const next: Controls = {
          rules: input.rules || {},
          customSystem: input.customSystem || "",
          disabledTools: Array.isArray(input.disabledTools) ? input.disabledTools : [],
        }

        if (input.sessionID) {
          await writeJsonDisk(`controls-${safeFileKey(input.sessionID)}.json`, next)
        }
        if (input.scope === "global") {
          await writeJsonDisk("controls-global.json", next)
        }

        emitUpdate?.(input.sessionID || "")
        return { ok: true, controls: next }
      },

      compact: async (rawInput) => {
        const { sessionID } = rawInput as { sessionID: string }
        if (!sessionID) return { ok: false }
        await ctx.session.compact({ sessionID })
        return { ok: true }
      },
    })

    emitUpdate = (sessionID: string) => {
      void rpcReg.events.emit("updated", { sessionID, at: Date.now() }).catch(() => {})
    }

    // 1. Primary Agent Loop Context Hook
    const contextHook = await ctx.session.hook("context", async (event) => {
      try {
        const controls = await loadControlsFromDisk(event.sessionID)
        const injected = buildInjectedPrompt(controls)

        if (injected) {
          event.system.push({ type: "text", text: injected } as never)
        }

        const disabledSet = new Set(controls.disabledTools || [])
        if (controls.rules?.readonly) {
          WRITE_TOOLS.forEach((t) => disabledSet.add(t))
        }

        const capturedTools: ToolSnapshotItem[] = []
        let activeToolTokens = 0
        let savedToolTokens = 0

        for (const [toolName, toolDef] of Object.entries(event.tools || {})) {
          const defObj = (toolDef ?? {}) as { description?: string; input?: unknown }
          const desc = String(defObj.description ?? "")
          const schemaStr = JSON.stringify({ name: toolName, description: desc, input: defObj.input ?? {} }, null, 2)
          const est = estimateTokens(schemaStr)
          const isEnabled = !disabledSet.has(toolName)

          capturedTools.push({
            name: toolName,
            description: desc,
            schemaText: schemaStr.slice(0, 12000),
            chars: schemaStr.length,
            estTokens: est,
            enabled: isEnabled,
          })

          if (isEnabled) {
            activeToolTokens += est
          } else {
            savedToolTokens += est
            delete event.tools[toolName]
          }
        }
        capturedTools.sort((a, b) => b.estTokens - a.estTokens)

        const sections: SystemSection[] = []
        let systemTokens = 0

        ;(event.system || []).forEach((part: unknown, idx: number) => {
          const p = (part ?? {}) as {
            type?: string
            text?: string
            metadata?: { experimental?: { instructions?: Array<{ key?: string; text?: string }> } }
          }
          const rawText = typeof p.text === "string" ? p.text : JSON.stringify(part, null, 2)
          const sources = p.metadata?.experimental?.instructions

          if (Array.isArray(sources) && sources.length > 0) {
            sources.forEach((src, sIdx) => {
              const sKey = String(src.key || `instruction-${sIdx + 1}`)
              const sText = String(src.text || "")
              const est = estimateTokens(sText)
              systemTokens += est
              sections.push({
                id: `sys-${idx}-${sIdx}`,
                source: sKey,
                category: classifySource(sKey, sText),
                chars: sText.length,
                estTokens: est,
                text: sText,
              })
            })
          } else {
            const isOurRule = rawText.includes('key="context-studio-live-rules"')
            const label = isOurRule
              ? "掌控台 · 实时注入规则 (Live Rules)"
              : idx === 0
                ? "Core / Agent System Prompt"
                : rawText.startsWith("You are ")
                  ? "Provider / Model Identity Prompt"
                  : rawText.includes("worktree") || rawText.includes("<env>")
                    ? "Workspace & Worktree Guidance"
                    : `System Block #${idx + 1}`
            const est = estimateTokens(rawText)
            systemTokens += est
            sections.push({
              id: `sys-${idx}`,
              source: label,
              category: isOurRule ? "injected" : classifySource(label, rawText),
              chars: rawText.length,
              estTokens: est,
              text: rawText,
            })
          }
        })

        let ephemeralTokens = 0
        let wireTotalTokens = systemTokens + activeToolTokens

        const outgoingMessages: OutgoingMsgItem[] = (event.messages || []).map((msg: unknown, mIdx: number) => {
          const m = (msg ?? {}) as Record<string, unknown>
          const role = String(m.role ?? m.type ?? "unknown")
          const serialized = JSON.stringify(m)
          const est = estimateTokens(serialized)
          wireTotalTokens += est

          const hasEphemeral =
            serialized.includes("<EPHEMERAL_MESSAGE>") ||
            serialized.includes("<system-update>") ||
            serialized.includes("<background-result")
          const hasSkillContent = serialized.includes("<skill_content")

          const ephemeralBlocks: string[] = []
          const ephMatches = serialized.match(
            /<(?:EPHEMERAL_MESSAGE|system-update|skill_content|background-result)[^>]*>[\s\S]*?<\/(?:EPHEMERAL_MESSAGE|system-update|skill_content|background-result)>/g
          )
          if (ephMatches) {
            ephMatches.forEach((blk) => {
              ephemeralTokens += estimateTokens(blk)
              ephemeralBlocks.push(blk.slice(0, 3000))
            })
          }

          const bodyInfo = summarizeWireMessageBody(m)

          return {
            index: mIdx + 1,
            role,
            estTokens: est,
            chars: serialized.length,
            hasEphemeral,
            hasSkillContent,
            hasImage: bodyInfo.hasImage,
            isTruncated: bodyInfo.isTruncated,
            toolCalls: bodyInfo.toolCalls,
            toolResultCount: bodyInfo.toolResultCount,
            preview: bodyInfo.preview,
            bodyPreview: bodyInfo.bodyPreview,
            ephemeralBlocks,
          }
        })

        const snap: CapturedSnapshot = {
          capturedAt: Date.now(),
          sessionID: event.sessionID,
          agent: event.agent,
          model: { ...event.model },
          options: { ...(event.options || {}) },
          systemSections: sections,
          systemTokens,
          tools: capturedTools,
          activeToolTokens,
          savedToolTokens,
          outgoingMessages,
          ephemeralTokens,
          wireTotalTokens,
        }

        await writeJsonDisk(`snap-${safeFileKey(event.sessionID)}.json`, snap)
        emitUpdate?.(event.sessionID)
      } catch (err) {
        console.error("[context-studio] context hook error:", err)
      }
    })

    // 2. Auxiliary & Retry Hooks (Compaction / Title / Generate / Retry) so ZERO hidden LLM activity goes unseen!
    const compactionHook = await ctx.session.hook("compaction", async (event) => {
      try {
        const tok = estimateTokens(JSON.stringify(event.messages || []))
        await appendAuxEvent(event.sessionID, {
          at: Date.now(),
          kind: "compaction",
          model: `${event.model.providerID}/${event.model.id}`,
          detail: `触发上下文摘要生成请求（包含 ${event.messages?.length ?? 0} 帧历史消息）`,
          estTokens: tok,
        })
        emitUpdate?.(event.sessionID)
      } catch {}
    })

    const titleHook = await ctx.session.hook("title", async (event) => {
      try {
        await appendAuxEvent(event.sessionID, {
          at: Date.now(),
          kind: "title",
          model: `${event.model.providerID}/${event.model.id}`,
          detail: `后台自动生成会话标题请求`,
        })
        emitUpdate?.(event.sessionID)
      } catch {}
    })

    const generateHook = await ctx.session.hook("generate", async (event) => {
      try {
        await appendAuxEvent(event.sessionID, {
          at: Date.now(),
          kind: "generate",
          model: `${event.model.providerID}/${event.model.id}`,
          detail: `瞬态辅助生成请求 (session.generate)`,
        })
        emitUpdate?.(event.sessionID)
      } catch {}
    })

    const retryHook = await ctx.session.hook("retry", async (event) => {
      try {
        await appendAuxEvent(event.sessionID, {
          at: Date.now(),
          kind: "retry",
          model: `${event.model.providerID}/${event.model.id}`,
          detail: `第 ${event.attempt} 次重试 · 原因: ${event.error.type} (${event.error.status ?? ""}) ${event.error.message.slice(0, 80)}`,
        })
        emitUpdate?.(event.sessionID)
      } catch {}
    })

    return async () => {
      await Promise.allSettled([
        contextHook.dispose(),
        compactionHook.dispose(),
        titleHook.dispose(),
        generateHook.dispose(),
        retryHook.dispose(),
        rpcReg.dispose(),
      ])
    }
  },
})
