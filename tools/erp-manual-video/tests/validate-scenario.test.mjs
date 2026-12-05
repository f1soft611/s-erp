import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { validateScenario } from "../scripts/validate-scenario.mjs";

const validScenario = () => ({
  id: "fixture",
  menuName: "Fixture menu",
  targetUrl: "http://localhost:4173/example",
  output: "out/fixture.mp4",
  steps: [{
    id: "save",
    order: 1,
    action: "click",
    caption: "Click Save to finish.",
    startSeconds: 2,
    durationSeconds: 3,
    emphasis: "click",
    target: "Save button"
  }]
});

test("accepts a complete scenario", () => {
  assert.equal(validateScenario(validScenario()), true);
});

test("rejects missing and empty required fields", () => {
  for (const field of ["id", "menuName", "output"]) {
    for (const value of [undefined, "", "  ", 42]) {
      assert.equal(validateScenario({ ...validScenario(), [field]: value }), false, field);
    }
  }
});

test("rejects an empty step list", () => {
  assert.equal(validateScenario({ ...validScenario(), steps: [] }), false);
});

test("requires targets for interactive actions and emphasis", () => {
  for (const action of ["click", "fill", "select"]) {
    const scenario = validScenario();
    scenario.steps[0] = { ...scenario.steps[0], action, emphasis: "none", target: " " };
    assert.equal(validateScenario(scenario), false, action);
  }
  for (const emphasis of ["click", "zoom", "callout"]) {
    const scenario = validScenario();
    scenario.steps[0] = { ...scenario.steps[0], action: "wait", emphasis, target: "" };
    assert.equal(validateScenario(scenario), false, emphasis);
  }
});

test("rejects steps whose recorded timing moves backwards", () => {
  const scenario = validScenario();
  scenario.steps.push({ ...scenario.steps[0], id: "finish", order: 2, startSeconds: 1 });
  assert.equal(validateScenario(scenario), false);
});

test("accepts only credential-free absolute HTTP(S) local URLs", () => {
  for (const targetUrl of ["http://localhost:4173/", "https://127.0.0.1/", "http://[::1]/"]) {
    assert.equal(validateScenario({ ...validScenario(), targetUrl }), true, targetUrl);
  }
  for (const targetUrl of ["https://example.com/", "/relative", "ftp://localhost/", "http://user:pass@localhost/", "http://localhost.example.com/"]) {
    assert.equal(validateScenario({ ...validScenario(), targetUrl }), false, targetUrl);
  }
});

test("requires sequential orders and unique nonempty step IDs", () => {
  const scenario = validScenario();
  for (const second of [
    { id: "finish", order: 3 },
    { id: "finish", order: 1 },
    { id: "save", order: 2 },
    { id: " ", order: 2 }
  ]) {
    const steps = [scenario.steps[0], { ...scenario.steps[0], ...second }];
    assert.equal(validateScenario({ ...scenario, steps }), false);
  }
});

test("validates action, emphasis and nonempty caption", () => {
  const scenario = validScenario();
  for (const action of ["navigate", "click", "fill", "select", "wait", "result"]) {
    assert.equal(validateScenario({ ...scenario, steps: [{ ...scenario.steps[0], action }] }), true);
  }
  for (const emphasis of ["none", "cursor", "click", "zoom", "callout"]) {
    assert.equal(validateScenario({ ...scenario, steps: [{ ...scenario.steps[0], emphasis }] }), true);
  }
  for (const patch of [{ action: "unknown" }, { emphasis: "unknown" }, { caption: " " }]) {
    assert.equal(validateScenario({ ...scenario, steps: [{ ...scenario.steps[0], ...patch }] }), false);
  }
  assert.equal(validateScenario({ ...scenario, steps: [null] }), false);
});

test("requires finite nonnegative starts and positive finite durations", () => {
  const scenario = validScenario();
  for (const startSeconds of [-1, -0.5, Infinity, NaN, "0"]) {
    assert.equal(validateScenario({ ...scenario, steps: [{ ...scenario.steps[0], startSeconds }] }), false);
  }
  for (const durationSeconds of [0, -1, Infinity, NaN, "1"]) {
    assert.equal(validateScenario({ ...scenario, steps: [{ ...scenario.steps[0], durationSeconds }] }), false);
  }
  const first = { ...scenario.steps[0], startSeconds: 0 };
  assert.equal(validateScenario({ ...scenario, steps: [first, { ...first, id: "next", order: 2 }] }), true);
});

test("CLI reports valid, invalid, missing and unreadable input", () => {
  const fixture = `scenario-test-${randomUUID()}.json`;
  const run = (...args) => spawnSync(process.execPath, ["scripts/validate-scenario.mjs", ...args], {
    cwd: new URL("..", import.meta.url),
    encoding: "utf8"
  });
  try {
    writeFileSync(new URL(`../${fixture}`, import.meta.url), JSON.stringify(validScenario()));
    const valid = run(fixture);
    assert.equal(valid.status, 0);
    assert.equal(valid.stdout.trim(), "Scenario valid");

    writeFileSync(new URL(`../${fixture}`, import.meta.url), "{}");
    const invalid = run(fixture);
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /Invalid scenario/);

    writeFileSync(new URL(`../${fixture}`, import.meta.url), "{");
    const malformed = run(fixture);
    assert.notEqual(malformed.status, 0);
    assert.match(malformed.stderr, /Error/);

    const missing = run();
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /Usage:/);
    const unreadable = run(`${fixture}-missing`);
    assert.notEqual(unreadable.status, 0);
    assert.match(unreadable.stderr, /Error/);
  } finally {
    unlinkSync(new URL(`../${fixture}`, import.meta.url));
  }
});
