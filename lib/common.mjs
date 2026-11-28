import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
export const BACKDROP = "github:viralcodex/opencode-backdrop#v0.2.0"
export const LOCAL_PLUGINS = ["macos-frosted-ui", "context-studio"]
export const EXPECTED_PLUGINS = ["wallpaper", ...LOCAL_PLUGINS]
export const IMAGE_RE = /\.(svg|png|jpe?g|webp)$/i
const MIN_NODE = 18

const home = os.homedir()
export const CONFIG_DIR =
  process.env.OPENCODE_CONFIG_DIR || path.join(home, ".config", "opencode")
export const PLUGIN_DIR = path.join(CONFIG_DIR, "plugins")
export const WALLPAPER_DIR = path.join(CONFIG_DIR, "wallpapers")
export const CACHE_DIR = path.join(home, ".cache", "opencode", "context-studio")
export const CONFIG_FILES = ["opencode.jsonc", "opencode.json"].map((name) =>
  path.join(CONFIG_DIR, name),
)

const color = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (code, text) => (color ? `\x1b[${code}m${text}\x1b[0m` : text)
export const log = {
  title: (msg) => console.log(paint("1", msg)),
  step: (msg) => console.log(`\n${paint("36", msg)}`),
  info: (msg) => console.log(`  ${msg}`),
  ok: (msg) => console.log(`  ${paint("32", "\u2713")} ${msg}`),
  warn: (msg) => console.log(`  ${paint("33", "!")} ${msg}`),
  fail: (msg) => console.log(`  ${paint("31", "\u2717")} ${msg}`),
}

export const tilde = (p) => (p.startsWith(home) ? `~${p.slice(home.length)}` : p)

export function checkNode() {
  const major = Number(process.versions.node.split(".")[0])
  if (major < MIN_NODE)
    throw new Error(`Node.js ${MIN_NODE}+ is required (found ${process.versions.node})`)
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

/** Ask Spotlight where OpenCode.app lives, for installs outside /Applications. */
function spotlightApps() {
  const result = spawnSync("mdfind", ["kMDItemCFBundleIdentifier == 'ai.opencode.desktop'"], {
    encoding: "utf8",
    timeout: 5000,
  })
  return (result.stdout || "").split("\n").filter(Boolean)
}

/**
 * Locate the OpenCode CLI.
 *
 * Order: $OPENCODE_CLI, the desktop app bundle (macOS falls back to Spotlight),
 * then PATH.
 */
export function findCli() {
  const candidates = []
  if (process.env.OPENCODE_CLI) candidates.push(process.env.OPENCODE_CLI)

  if (process.platform === "darwin") {
    const bundled = (app) => path.join(app, "Contents", "Resources", "opencode-cli")
    candidates.push(
      bundled("/Applications/OpenCode.app"),
      bundled(path.join(home, "Applications", "OpenCode.app")),
    )
    if (!candidates.some(isFile)) candidates.push(...spotlightApps().map(bundled))
  } else if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || ""
    candidates.push(
      path.join(local, "Programs", "ai.opencode.desktop", "resources", "opencode-cli.exe"),
      path.join(local, "Programs", "@opencode-aidesktop", "resources", "opencode-cli.exe"),
      path.join(process.env.ProgramFiles || "", "OpenCode", "opencode-cli.exe"),
    )
  } else {
    candidates.push("/usr/bin/opencode", "/usr/local/bin/opencode")
  }

  const names =
    process.platform === "win32"
      ? ["opencode.exe", "opencode-cli.exe", "opencode.cmd"]
      : ["opencode", "opencode-cli"]
  for (const dir of (process.env.PATH || "").split(path.delimiter)) {
    for (const name of names) candidates.push(path.join(dir, name))
  }

  return candidates.find((candidate) => candidate && isFile(candidate)) || null
}

export function runCli(cli, args) {
  const result = spawnSync(cli, args, { encoding: "utf8", timeout: 180000 })
  return {
    ok: result.status === 0,
    stdout: result.stdout || "",
    out: `${result.stdout || ""}${result.stderr || ""}`.trim() || String(result.error || `exit code ${result.status}`),
  }
}

/** The usual fix when the bundled CLI refuses to start. */
export function cliHint(cli) {
  if (process.platform !== "darwin") return "set OPENCODE_CLI to a working opencode-cli"
  const app = cli.includes(".app/") ? cli.slice(0, cli.indexOf(".app/") + 4) : "OpenCode.app"
  return `open ${app} once from Finder so Gatekeeper approves it, then re-run`
}

/** Config files that exist, and which of them reference the backdrop package. */
export function configState() {
  const existing = CONFIG_FILES.filter(isFile)
  const referencing = existing.filter((file) =>
    fs.readFileSync(file, "utf8").includes(`"${BACKDROP}"`),
  )
  return { existing, referencing }
}

export function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name)
    const to = path.join(dest, entry.name)
    if (entry.isDirectory()) copyDir(from, to)
    else if (entry.isFile()) fs.copyFileSync(from, to)
  }
}

export const shippedWallpapers = () =>
  fs.readdirSync(path.join(ROOT, "wallpapers")).filter((file) => IMAGE_RE.test(file))

export function countImages(dir) {
  if (!fs.existsSync(dir)) return 0
  let count = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) count += countImages(path.join(dir, entry.name))
    else if (IMAGE_RE.test(entry.name)) count++
  }
  return count
}

export function backup(file) {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, "0")
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  const target = `${file}.bak-${stamp}`
  fs.copyFileSync(file, target)
  return target
}
