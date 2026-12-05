import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const candidates = [
  process.env.LOCALAPPDATA &&
    join(process.env.LOCALAPPDATA, "Programs", "Openscreen", "Openscreen.exe"),
  process.env.ProgramFiles &&
    join(process.env.ProgramFiles, "Openscreen", "Openscreen.exe")
].filter(Boolean);

const executable = candidates.find((candidate) => existsSync(candidate));
if (!executable) {
  console.error("OpenScreen was not found. Install the official Windows installer.");
  process.exit(1);
}

const result = spawnSync(executable, ["mcp"], { stdio: "inherit" });
if (result.error) {
  console.error(`Could not start OpenScreen MCP: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
