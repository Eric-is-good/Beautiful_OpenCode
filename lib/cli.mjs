import fs from "node:fs"
import os from "node:os"
import path from "node:path"

/**
 * Locate the OpenCode CLI on Windows, macOS and Linux.
 *
 * Resolution order:
 *   1. OPENCODE_CLI environment variable
 *   2. Well-known locations shipped with the desktop app
 *   3. PATH
 */
export function findCli() {
  const candidates = []
  if (process.env.OPENCODE_CLI) candidates.push(process.env.OPENCODE_CLI)

  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || ""
    candidates.push(
      path.join(local, "Programs", "ai.opencode.desktop", "resources", "opencode-cli.exe"),
      path.join(local, "Programs", "@opencode-aidesktop", "resources", "opencode-cli.exe"),
      path.join(process.env.ProgramFiles || "", "OpenCode", "opencode-cli.exe"),
    )
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/OpenCode.app/Contents/Resources/opencode-cli",
      path.join(
        os.homedir(),
        "Applications",
        "OpenCode.app",
        "Contents",
        "Resources",
        "opencode-cli",
      ),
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

  for (const candidate of candidates) {
    try {
      if (candidate && fs.statSync(candidate).isFile()) return candidate
    } catch {}
  }
  return null
}
