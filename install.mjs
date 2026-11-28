#!/usr/bin/env node
/**
 * Beautiful_OpenCode installer
 *
 *   node install.mjs
 *
 * 1. Checks Node.js and the OpenCode CLI bundled with the desktop app.
 * 2. Replaces the local plugins in ~/.config/opencode/plugins/.
 * 3. Copies the bundled wallpapers to ~/.config/opencode/wallpapers/.
 * 4. Installs opencode-backdrop and points it at the wallpaper folder.
 * 5. Asks the running OpenCode server to reload.
 *
 * Safe to run repeatedly; config files are backed up before they are edited.
 */
import fs from "node:fs"
import path from "node:path"
import {
  BACKDROP,
  CONFIG_DIR,
  CONFIG_FILES,
  LOCAL_PLUGINS,
  PLUGIN_DIR,
  ROOT,
  WALLPAPER_DIR,
  backup,
  checkNode,
  cliHint,
  configState,
  copyDir,
  countImages,
  findCli,
  log,
  runCli,
  shippedWallpapers,
  tilde,
} from "./lib/common.mjs"

const FOLDER = WALLPAPER_DIR.replaceAll("\\", "/")
const ENTRY = [
  "{",
  `      "package": "${BACKDROP}",`,
  `      "options": { "folder": ${JSON.stringify(FOLDER)} }`,
  "    }",
].join("\n")

function skipString(text, start) {
  for (let i = start + 1; i < text.length; i++) {
    if (text[i] === "\\") i++
    else if (text[i] === '"') return i
  }
  return text.length
}

function objectBounds(text, from) {
  const start = text.lastIndexOf("{", from)
  if (start === -1) return null
  let depth = 0
  for (let i = start; i < text.length; i++) {
    if (text[i] === '"') i = skipString(text, i)
    else if (text[i] === "{") depth++
    else if (text[i] === "}" && --depth === 0) return [start, i]
  }
  return null
}

/** Make sure the backdrop entry carries the wallpaper folder. Returns null if nothing changes. */
function patchEntry(text) {
  const quoted = `"${BACKDROP}"`
  const idx = text.indexOf(quoted)
  if (!/"package"\s*:\s*$/.test(text.slice(0, idx)))
    return text.slice(0, idx) + ENTRY + text.slice(idx + quoted.length)

  const bounds = objectBounds(text, idx)
  if (!bounds) return null
  const [start, end] = bounds
  let obj = text.slice(start, end + 1)
  if (/"folder"\s*:/.test(obj)) return null
  obj = /"options"\s*:\s*\{/.test(obj)
    ? obj.replace(/"options"\s*:\s*\{/, (m) => `${m} "folder": ${JSON.stringify(FOLDER)},`)
    : obj.replace(quoted, `${quoted},\n      "options": { "folder": ${JSON.stringify(FOLDER)} }`)
  return text.slice(0, start) + obj + text.slice(end + 1)
}

/** Add the backdrop entry to a config that does not mention it yet (used when the CLI is unavailable). */
function insertEntry(text) {
  if (!text.trim()) return `{\n  "$schema": "https://opencode.ai/config.json",\n  "plugins": [\n    ${ENTRY}\n  ]\n}\n`
  const array = /"plugins"\s*:\s*\[/.exec(text)
  if (array) {
    const at = array.index + array[0].length
    const empty = /^\s*\]/.test(text.slice(at))
    return `${text.slice(0, at)}\n    ${ENTRY}${empty ? "\n  " : ","}${text.slice(at)}`
  }
  const brace = text.indexOf("{")
  if (brace === -1) return null
  return `${text.slice(0, brace + 1)}\n  "plugins": [\n    ${ENTRY}\n  ],${text.slice(brace + 1)}`
}

function writeConfig(file, text) {
  const saved = fs.existsSync(file) ? backup(file) : null
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text, "utf8")
  return saved
}

function preflight() {
  log.step("1/5 Preflight")
  checkNode()
  log.ok(`Node.js ${process.versions.node}`)

  if (process.env.OPENCODE_CONFIG_DIR)
    log.warn("OPENCODE_CONFIG_DIR is set; the OpenCode background service must use the same directory")

  const cli = findCli()
  if (!cli) {
    if (process.platform === "darwin")
      throw new Error(
        "OpenCode.app not found. Install OpenCode Desktop, or set OPENCODE_CLI=/path/to/OpenCode.app/Contents/Resources/opencode-cli",
      )
    log.warn("OpenCode CLI not found; plugins will still be copied and configured")
    return null
  }
  const version = runCli(cli, ["--version"])
  if (!version.ok) throw new Error(`${tilde(cli)} failed to start: ${version.out}\n  Fix: ${cliHint(cli)}`)
  log.ok(`${version.out} (${tilde(cli)})`)
  return cli
}

function installPlugins() {
  log.step("2/5 Local plugins")
  for (const name of LOCAL_PLUGINS) {
    const dest = path.join(PLUGIN_DIR, name)
    fs.rmSync(dest, { recursive: true, force: true })
    copyDir(path.join(ROOT, "plugins", name), dest)
    log.ok(tilde(dest))
  }
}

function installWallpapers() {
  log.step("3/5 Wallpapers")
  fs.mkdirSync(WALLPAPER_DIR, { recursive: true })
  const files = shippedWallpapers()
  for (const file of files)
    fs.copyFileSync(path.join(ROOT, "wallpapers", file), path.join(WALLPAPER_DIR, file))
  log.ok(`${files.length} bundled, ${countImages(WALLPAPER_DIR)} total in ${tilde(WALLPAPER_DIR)}`)
}

function configureBackdrop(cli) {
  log.step("4/5 Wallpaper plugin (opencode-backdrop)")
  let state = configState()

  if (!state.referencing.length && cli) {
    log.info(`opencode-cli plugin add ${BACKDROP}`)
    const added = runCli(cli, ["plugin", "add", BACKDROP])
    if (added.ok) log.ok("package installed")
    else log.warn(`plugin add failed, writing the config entry directly:\n    ${added.out}`)
    state = configState()
  }

  if (!state.referencing.length) {
    const target = state.existing[0] || CONFIG_FILES[0]
    const text = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : ""
    const next = insertEntry(text)
    if (!next) throw new Error(`could not parse ${target}; add this to its "plugins" array:\n${ENTRY}`)
    writeConfig(target, next)
    log.ok(`added entry to ${tilde(target)}`)
    state = configState()
  }

  for (const file of state.referencing) {
    const next = patchEntry(fs.readFileSync(file, "utf8"))
    if (!next) {
      log.ok(`wallpaper folder already set in ${tilde(file)}`)
      continue
    }
    const saved = writeConfig(file, next)
    log.ok(`wallpaper folder set in ${tilde(file)} (backup: ${path.basename(saved)})`)
  }

  if (state.referencing.length > 1)
    log.warn(
      `the plugin is listed in ${state.referencing.map(tilde).join(" and ")}; keep only one copy to avoid loading it twice`,
    )
}

function reload(cli) {
  log.step("5/5 Reload")
  if (!cli) return log.warn("skipped (no CLI); restart OpenCode Desktop")
  const result = runCli(cli, ["reload"])
  if (result.ok) log.ok("OpenCode configuration reloaded")
  else log.warn(`reload failed, restart OpenCode Desktop instead:\n    ${result.out.split("\n")[0]}`)
}

function main() {
  log.title("Beautiful_OpenCode installer")
  log.info(`config: ${tilde(CONFIG_DIR)}`)

  const cli = preflight()
  installPlugins()
  installWallpapers()
  configureBackdrop(cli)
  reload(cli)

  const mod = process.platform === "darwin" ? "\u2318\u21e7K" : "Ctrl+Shift+K"
  log.title("\nDone. Finish in OpenCode Desktop:")
  log.info("Settings \u2192 Appearance      Dark + \"macOS Frosted Glass\"")
  log.info("Settings \u2192 General         Layout: side tabs")
  log.info("Settings \u2192 Experimental    New timeline: on")
  log.info("Settings \u2192 Wallpapers      pick an image")
  log.info(`${mod.padEnd(27)}open \u2726 Context Studio`)
  console.log("\nCheck health any time with: node verify.mjs")
}

try {
  main()
} catch (error) {
  log.fail(`Install failed: ${error.message}`)
  process.exitCode = 1
}
