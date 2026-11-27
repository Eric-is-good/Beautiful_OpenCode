#!/usr/bin/env node
/**
 * Beautiful_OpenCode verification
 *
 * Mirrors the health check from the original guide:
 *   1. `opencode plugin list`
 *   2. `opencode api plugin.list`
 *   3. local plugin and wallpaper files
 *
 * Usage:
 *   node verify.mjs
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { findCli } from "./lib/cli.mjs"

const CONFIG_DIR =
  process.env.OPENCODE_CONFIG_DIR || path.join(os.homedir(), ".config", "opencode")
const PLUGIN_DIR = path.join(CONFIG_DIR, "plugins")
const WALLPAPER_DIR = path.join(CONFIG_DIR, "wallpapers")
const EXPECTED = ["wallpaper", "macos-frosted-ui", "context-studio"]

const ok = (msg) => console.log(`  \u2713 ${msg}`)
const bad = (msg) => console.log(`  \u2717 ${msg}`)

let failed = false
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

function run(cli, args) {
  return spawnSync(cli, args, { encoding: "utf8", timeout: 120000 })
}

function listPlugins(cli) {
  let result = run(cli, ["plugin", "list"])
  // Right after an install the server may still be reloading plugins.
  if ((result.stdout || "").includes("No plugins found")) {
    sleep(2000)
    result = run(cli, ["plugin", "list"])
  }
  return result
}

console.log("Beautiful_OpenCode \u2014 verification")
console.log(`  config: ${CONFIG_DIR}`)

const cli = findCli()
if (!cli) {
  bad("OpenCode CLI not found (set OPENCODE_CLI to the opencode-cli binary)")
  process.exit(1)
}
ok(`CLI: ${cli}`)

const version = run(cli, ["--version"])
const versionText = (version.stdout || version.stderr || "").trim()
if (versionText) ok(`version: ${versionText}`)

console.log("\n1/3 plugin list")
const list = listPlugins(cli)
if (list.status !== 0) {
  bad("`plugin list` failed")
  console.log((list.stderr || list.stdout || "").trim())
  failed = true
} else {
  console.log(
    (list.stdout || "")
      .split("\n")
      .filter(Boolean)
      .map((line) => `  ${line}`)
      .join("\n"),
  )
}

console.log("\n2/3 capabilities")
const api = run(cli, ["api", "plugin.list"])
let plugins = []
try {
  const parsed = JSON.parse(api.stdout || "{}")
  plugins = Array.isArray(parsed) ? parsed : parsed.data || []
} catch {
  bad("could not parse `api plugin.list` output")
  console.log((api.stderr || api.stdout || "").trim().slice(0, 500))
  failed = true
}

for (const id of EXPECTED) {
  const plugin = plugins.find((item) => item.id === id)
  if (!plugin) {
    bad(`${id}: not registered`)
    failed = true
    continue
  }
  const features = Object.entries(plugin.features || {})
    .filter(([, enabled]) => enabled)
    .map(([name]) => name)
    .join("+")
  const state = plugin.state?.status || "unknown"
  if (state === "active") ok(`${id}: ${state} (${features})`)
  else {
    bad(`${id}: ${state}`)
    failed = true
  }
}

console.log("\n3/3 local files")
for (const dir of ["macos-frosted-ui", "context-studio"]) {
  const target = path.join(PLUGIN_DIR, dir, "index.ts")
  if (fs.existsSync(target)) ok(`plugins/${dir}/index.ts`)
  else {
    bad(`plugins/${dir}/index.ts missing`)
    failed = true
  }
}
if (fs.existsSync(WALLPAPER_DIR)) {
  const images = fs
    .readdirSync(WALLPAPER_DIR)
    .filter((file) => /\.(svg|png|jpe?g|webp)$/i.test(file))
  ok(`wallpapers: ${images.length} image(s)`)
} else {
  bad("wallpaper directory missing")
  failed = true
}

console.log(
  failed
    ? "\nResult: FAILED \u2014 see the items marked \u2717 above.\n"
    : "\nResult: OK \u2014 all three plugins are active.\n",
)
process.exit(failed ? 1 : 0)
