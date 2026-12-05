import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ACTIONS = new Set(["navigate", "click", "fill", "select", "wait", "result"]);
const EMPHASIS = new Set(["none", "cursor", "click", "zoom", "callout"]);
const TARGET_ACTIONS = new Set(["click", "fill", "select"]);
const TARGET_EMPHASIS = new Set(["click", "zoom", "callout"]);
const nonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

export function validateScenario(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  if (!["id", "menuName", "output", "targetUrl"].every((key) => nonEmptyString(input[key]))) return false;

  try {
    const url = new URL(input.targetUrl);
    if (!["http:", "https:"].includes(url.protocol)) return false;
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return false;
    if (url.username || url.password || /^https?:\/\/[^/?#]*@/i.test(input.targetUrl)) return false;
  } catch {
    return false;
  }

  if (!Array.isArray(input.steps) || input.steps.length === 0) return false;
  const ids = new Set();
  let previousStartSeconds = 0;

  for (const [index, step] of input.steps.entries()) {
    if (!step || typeof step !== "object" || Array.isArray(step)) return false;
    if (!nonEmptyString(step.id) || ids.has(step.id) || !nonEmptyString(step.caption)) return false;
    if (step.order !== index + 1 || !ACTIONS.has(step.action) || !EMPHASIS.has(step.emphasis)) return false;
    if (!Number.isFinite(step.startSeconds) || step.startSeconds < previousStartSeconds) return false;
    if (!Number.isFinite(step.durationSeconds) || step.durationSeconds <= 0) return false;
    if ((TARGET_ACTIONS.has(step.action) || TARGET_EMPHASIS.has(step.emphasis)) && !nonEmptyString(step.target)) return false;
    ids.add(step.id);
    previousStartSeconds = step.startSeconds;
  }
  return true;
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: npm run validate -- <scenario.json>");
    process.exitCode = 2;
    return;
  }
  try {
    const scenario = JSON.parse(await readFile(file, "utf8"));
    if (!validateScenario(scenario)) {
      console.error(`Invalid scenario: ${file}`);
      process.exitCode = 1;
      return;
    }
    console.log("Scenario valid");
  } catch (error) {
    console.error(`Error reading scenario: ${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main();
}
