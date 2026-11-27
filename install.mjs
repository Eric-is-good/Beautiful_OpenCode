#!/usr/bin/env node
/**
 * Beautiful_OpenCode installer
 *
 * Copies the local plugins and wallpapers into the OpenCode config directory
 * and wires the wallpaper plugin (opencode-backdrop) into opencode.json(c).
 *
 * Usage:
 *   node install.mjs
 *   OPENCODE_CONFIG_DIR=/custom/path node install.mjs
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const PKG = "github:viralcodex/opencode-backdrop#v0.2.0"
const CONFIG_DIR =
  process.env.OPENCODE_CONFIG_DIR || path.join(os.homedir(), ".config", "opencode")
const PLUGIN_DIR = path.join(CONFIG_DIR, "plugins")
const WALLPAPER_DIR = path.join(CONFIG_DIR, "wallpapers")

const say = (msg = "") => console.log(msg)
const ok = (msg) => console.log(`  \u2713 ${msg}`)
const warn = (msg) => console.log(`  ! ${msg}`)

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name)
    const to = path.join(dest, entry.name)
    if (entry.isDirectory()) copyDir(from, to)
    else if (entry.isFile()) fs.copyFileSync(from, to)
  }
}

function findCli() {
  const candidates = []
  if (process.env.OPENCODE_CLI) candidates.push(process.env.OPENCODE_CLI)

  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || ""
    candidates.push(
      path.join(local, "Programs", "ai.opencode.desktop", "resources", "opencode-cli.exe"),
      path.join(local, "Programs", "@opencode-aidesktop", "resources", "opencode-cli.exe"),
    )
  } else if (process.platform === "darwin") {
    candidates.push("/Applications/OpenCode.app/Contents/Resources/opencode-cli")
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

  for (const candidate of candidates) {
    try {
      if (candidate && fs.statSync(candidate).isFile()) return candidate
    } catch {}
  }
  return null
}

function skipString(text, start) {
  let i = start + 1
  while (i < text.length) {
    if (text[i] === "\\") {
      i += 2
      continue
    }
    if (text[i] === '"') return i
    i++
  }
  return i
}

function findObjectBounds(text, from) {
  const start = text.lastIndexOf("{", from)
  if (start === -1) return null
  let depth = 0
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      i = skipString(text, i)
      continue
    }
    if (ch === "{") depth++
    else if (ch === "}") {
      depth--
      if (depth === 0) return [start, i]
    }
  }
  return null
}

function patchConfig(text, folder) {
  const idx = text.indexOf(`"${PKG}"`)
  if (idx === -1) return { found: false, changed: false, text }

  const isPackageValue = /"package"\s*:\s*$/.test(text.slice(0, idx))
  const quotedFolder = JSON.stringify(folder)

  if (!isPackageValue) {
    const entry = `{\n      "package": "${PKG}",\n      "options": {\n        "folder": ${quotedFolder}\n      }\n    }`
    return {
      found: true,
      changed: true,
      text: text.slice(0, idx) + entry + text.slice(idx + PKG.length + 2),
    }
  }

  const bounds = findObjectBounds(text, idx)
  if (!bounds) return { found: true, changed: false, text }
  const [start, end] = bounds
  let obj = text.slice(start, end + 1)

  if (/"folder"\s*:/.test(obj)) return { found: true, changed: false, text }

  if (/"options"\s*:\s*\{/.test(obj)) {
    obj = obj.replace(
      /"options"\s*:\s*\{/,
      `"options": {\n        "folder": ${quotedFolder},`,
    )
  } else {
    obj = obj.replace(
      /"package"\s*:\s*"(?:[^"\\]|\\.)*"/,
      (match) =>
        `${match},\n      "options": {\n        "folder": ${quotedFolder}\n      }`,
    )
  }

  return { found: true, changed: true, text: text.slice(0, start) + obj + text.slice(end + 1) }
}

function main() {
  say("Beautiful_OpenCode \u2014 installer")
  say(`  config:     ${CONFIG_DIR}`)
  say(`  plugins:    ${PLUGIN_DIR}`)
  say(`  wallpapers: ${WALLPAPER_DIR}`)
  say()

  if (!fs.existsSync(ROOT)) throw new Error(`install directory not found: ${ROOT}`)

  say("1/3 Copying local plugins")
  copyDir(path.join(ROOT, "plugins"), PLUGIN_DIR)
  ok("macos-frosted-ui, context-studio")

  say("2/3 Copying wallpapers")
  fs.mkdirSync(WALLPAPER_DIR, { recursive: true })
  for (const file of fs.readdirSync(path.join(ROOT, "wallpapers"))) {
    if (!/\.(svg|png|jpe?g|webp)$/i.test(file)) continue
    fs.copyFileSync(path.join(ROOT, "wallpapers", file), path.join(WALLPAPER_DIR, file))
  }
  ok(`${fs.readdirSync(WALLPAPER_DIR).length} image(s) available`)

  say("3/3 Configuring opencode.json(c)")

  const cli = findCli()
  let configPath = null
  for (const name of ["opencode.jsonc", "opencode.json"]) {
    const candidate = path.join(CONFIG_DIR, name)
    if (fs.existsSync(candidate)) {
      configPath = candidate
      break
    }
  }
  if (!configPath) configPath = path.join(CONFIG_DIR, "opencode.jsonc")

  const alreadyConfigured =
    fs.existsSync(configPath) && fs.readFileSync(configPath, "utf8").includes(PKG)

  if (cli && !alreadyConfigured) {
    say(`  running: ${path.basename(cli)} plugin add ${PKG}`)
    const result = spawnSync(cli, ["plugin", "add", PKG], { stdio: "inherit" })
    if (result.status !== 0) warn("plugin add did not finish; the config entry will still be written")
  } else if (cli) {
    ok("wallpaper package already referenced")
  } else {
    warn("OpenCode CLI not found; OpenCode will install the package on next start")
  }

  const folder = WALLPAPER_DIR.replaceAll("\\", "/")
  let text = fs.existsSync(configPath) ? fs.readFileSync(configPath, "utf8") : ""

  if (!text.trim()) {
    text = `{\n  "$schema": "https://opencode.ai/config.json",\n  "plugins": []\n}\n`
  }

  const patched = patchConfig(text, folder)
  if (!patched.found) {
    const entry = `{\n      "package": "${PKG}",\n      "options": {\n        "folder": ${JSON.stringify(folder)}\n      }\n    }`
    if (/"plugins"\s*:\s*\[/.test(text)) {
      text = text.replace(/"plugins"\s*:\s*\[\s*\]/, (m) => m.replace(/\[\s*\]/, `[\n    ${entry}\n  ]`))
      fs.mkdirSync(CONFIG_DIR, { recursive: true })
      fs.writeFileSync(configPath, text, "utf8")
      ok(`added plugin entry to ${path.basename(configPath)}`)
    } else {
      warn("no plugins array found; add this entry manually:")
      say(entry)
    }
  } else if (patched.changed) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true })
    fs.copyFileSync(configPath, `${configPath}.bak-${Date.now()}`)
    fs.writeFileSync(configPath, patched.text, "utf8")
    ok(`wallpaper folder set in ${path.basename(configPath)} (backup created)`)
  } else {
    ok("wallpaper folder already configured")
  }

  say()
  say("Done. Next in OpenCode Desktop:")
  say("  Settings \u2192 Appearance          Dark + \"macOS Frosted Glass\"")
  say("  Settings \u2192 Wallpapers          pick an image (folder already set)")
  say("  Settings \u2192 Experimental        enable the new timeline")
  say("  Ctrl/Cmd + Shift + K            open \u2726 Context Studio")
  say()
}

try {
  main()
} catch (error) {
  console.error(`\nInstall failed: ${error.message}`)
  process.exitCode = 1
}
