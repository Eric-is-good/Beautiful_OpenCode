#!/usr/bin/env node
/**
 * Beautiful_OpenCode health check
 *
 *   node verify.mjs
 *
 * Exits non-zero unless all three plugins are active in the running OpenCode server.
 */
import fs from "node:fs"
import path from "node:path"
import {
  CONFIG_DIR,
  EXPECTED_PLUGINS,
  LOCAL_PLUGINS,
  PLUGIN_DIR,
  WALLPAPER_DIR,
  cliHint,
  configState,
  countImages,
  findCli,
  log,
  runCli,
  tilde,
} from "./lib/common.mjs"

let failed = false
const fail = (msg) => {
  log.fail(msg)
  failed = true
}
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

function pluginStates(cli) {
  // The server may still be loading plugins right after an install or reload.
  for (let attempt = 0; attempt < 5; attempt++) {
    const result = runCli(cli, ["api", "plugin.list"])
    if (!result.ok) return { error: result.out }
    let parsed
    try {
      parsed = JSON.parse(result.stdout)
    } catch {
      return { error: result.out.slice(0, 500) }
    }
    const plugins = Array.isArray(parsed) ? parsed : parsed.data || []
    const settled = EXPECTED_PLUGINS.every((id) => {
      const status = plugins.find((p) => p.id === id)?.state?.status
      return status && status !== "loading"
    })
    if (settled || attempt === 4) return { plugins }
    sleep(1500)
  }
}

log.title("Beautiful_OpenCode health check")
log.info(`config: ${tilde(CONFIG_DIR)}`)

log.step("1/3 OpenCode")
const cli = findCli()
if (!cli) {
  fail("OpenCode CLI not found (set OPENCODE_CLI to the opencode-cli binary)")
  process.exit(1)
}
const version = runCli(cli, ["--version"])
if (!version.ok) {
  fail(`${tilde(cli)} failed to start: ${version.out}`)
  log.info(`Fix: ${cliHint(cli)}`)
  process.exit(1)
}
log.ok(`${version.out} (${tilde(cli)})`)

log.step("2/3 Plugins")
const { plugins, error } = pluginStates(cli)
if (error) fail(`could not query the OpenCode server: ${error}`)
for (const id of EXPECTED_PLUGINS) {
  if (!plugins) break
  const plugin = plugins.find((item) => item.id === id)
  if (!plugin) {
    fail(`${id}: not registered`)
    continue
  }
  const status = plugin.state?.status || "unknown"
  const features = Object.keys(plugin.features || {})
    .filter((name) => plugin.features[name])
    .join("+")
  if (status === "active") log.ok(`${id}: active (${features})`)
  else fail(`${id}: ${status}${plugin.state?.error ? ` \u2014 ${plugin.state.error}` : ""}`)
}

log.step("3/3 Files")
for (const name of LOCAL_PLUGINS) {
  const entry = path.join(PLUGIN_DIR, name, "index.ts")
  if (fs.existsSync(entry)) log.ok(tilde(entry))
  else fail(`${tilde(entry)} missing (run node install.mjs)`)
}
const images = countImages(WALLPAPER_DIR)
if (images) log.ok(`${images} wallpaper(s) in ${tilde(WALLPAPER_DIR)}`)
else fail(`no wallpapers in ${tilde(WALLPAPER_DIR)}`)

const { referencing } = configState()
if (referencing.length === 1) log.ok(`wallpaper plugin configured in ${tilde(referencing[0])}`)
else if (!referencing.length) fail("opencode-backdrop is not in opencode.json(c)")
else log.warn(`opencode-backdrop is listed in ${referencing.map(tilde).join(" and ")}; keep one`)

console.log(failed ? "\nResult: FAILED \u2014 see the \u2717 items above." : "\nResult: OK \u2014 all three plugins are active.")
process.exit(failed ? 1 : 0)
