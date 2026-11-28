#!/usr/bin/env node
/**
 * Beautiful_OpenCode uninstaller
 *
 *   node uninstall.mjs           remove plugins, the backdrop entry and bundled wallpapers
 *   node uninstall.mjs --purge   also delete the Context Studio cache
 *
 * Your own images in the wallpaper folder are left alone.
 */
import fs from "node:fs"
import path from "node:path"
import {
  BACKDROP,
  CACHE_DIR,
  LOCAL_PLUGINS,
  PLUGIN_DIR,
  WALLPAPER_DIR,
  configState,
  findCli,
  log,
  runCli,
  shippedWallpapers,
  tilde,
} from "./lib/common.mjs"

const purge = process.argv.includes("--purge")
const cli = findCli()

log.title("Beautiful_OpenCode uninstaller")

log.step("1/3 Local plugins")
for (const name of LOCAL_PLUGINS) {
  const dir = path.join(PLUGIN_DIR, name)
  if (!fs.existsSync(dir)) continue
  fs.rmSync(dir, { recursive: true, force: true })
  log.ok(`removed ${tilde(dir)}`)
}

log.step("2/3 Wallpaper plugin")
const { referencing } = configState()
if (!referencing.length) log.ok("not configured")
else if (!cli) log.warn(`OpenCode CLI not found; remove ${BACKDROP} from ${referencing.map(tilde).join(", ")} by hand`)
else {
  // `plugin remove` edits one config file per call.
  for (let i = 0; i < referencing.length; i++) {
    const result = runCli(cli, ["plugin", "remove", BACKDROP])
    if (!result.ok) {
      log.warn(result.out)
      break
    }
  }
  const left = configState().referencing
  if (left.length) log.warn(`still listed in ${left.map(tilde).join(", ")}; remove it by hand`)
  else log.ok(`removed ${BACKDROP}`)
}

log.step("3/3 Files")
let removed = 0
for (const file of shippedWallpapers()) {
  const target = path.join(WALLPAPER_DIR, file)
  if (fs.existsSync(target)) {
    fs.rmSync(target)
    removed++
  }
}
log.ok(`removed ${removed} bundled wallpaper(s)`)
if (fs.existsSync(WALLPAPER_DIR) && !fs.readdirSync(WALLPAPER_DIR).length) fs.rmdirSync(WALLPAPER_DIR)
else if (fs.existsSync(WALLPAPER_DIR)) log.info(`kept your own images in ${tilde(WALLPAPER_DIR)}`)
if (purge && fs.existsSync(CACHE_DIR)) {
  fs.rmSync(CACHE_DIR, { recursive: true, force: true })
  log.ok(`removed ${tilde(CACHE_DIR)}`)
}

if (cli) runCli(cli, ["reload"])
console.log("\nDone. In Settings \u2192 Appearance, switch back to a built-in theme.")
