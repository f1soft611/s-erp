import { execFile } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { chromium } from 'playwright';
import { assertDatabaseSessions, assertLoopbackSockets, validateOrigins } from './record-safety.mjs';

const execFileAsync = promisify(execFile);
const TEST_DB_SERVER = fileURLToPath(new URL('../../mcp-postgresql-test-write/dist/index.js', import.meta.url));
const SESSION_QUERY = `SELECT client_port, inet_server_addr() = inet '127.0.0.1' AND inet_server_port() = 55432 AS correct_server,
  datname = current_database() AS correct_database,
  NOT r.rolsuper AND NOT r.rolcreaterole AND NOT r.rolcreatedb AND NOT r.rolreplication AND NOT r.rolbypassrls AS safe_role,
  NOT EXISTS (SELECT 1 FROM pg_database d WHERE d.datname <> current_database() AND d.datallowconn
    AND has_database_privilege(a.usesysid, d.oid, 'CONNECT')) AS other_db_denied,
  NOT pg_has_role(a.usesysid, 'pg_execute_server_program', 'MEMBER')
    AND NOT pg_has_role(a.usesysid, 'pg_read_server_files', 'MEMBER')
    AND NOT pg_has_role(a.usesysid, 'pg_write_server_files', 'MEMBER') AS file_program_denied
  FROM pg_stat_activity a JOIN pg_roles r ON r.oid = a.usesysid
  WHERE a.client_addr = inet '127.0.0.1' AND a.client_port IS NOT NULL`;

export function validateRecordingPlan(plan) {
  const origins = validateOrigins(plan?.frontend, plan?.backend);
  if (typeof plan.path !== 'string' || !plan.path.startsWith('/') || plan.path.startsWith('//')
      || new URL(plan.path, origins.frontend).origin !== origins.frontend
      || typeof plan.readySelector !== 'string' || !plan.readySelector.trim()
      || !Array.isArray(plan.steps) || !plan.steps.length) {
    throw new RangeError('Recording plan is incomplete');
  }
  const ids = new Set();
  for (const step of plan.steps) {
    if (!step || typeof step.id !== 'string' || !/^[a-z0-9-]+$/.test(step.id) || ids.has(step.id)) {
      throw new RangeError('Recording step identifiers must be unique');
    }
    ids.add(step.id);
    if (step.action === 'wait') {
      if (!Number.isInteger(step.milliseconds) || step.milliseconds < 0 || step.milliseconds > 10000) throw new RangeError('Invalid wait');
    } else if (!['click', 'fill'].includes(step.action)
      || typeof step.selector !== 'string' || !step.selector.trim()
      || (step.action === 'fill' && typeof step.value !== 'string')) {
      throw new RangeError('Unsupported recording step');
    }
  }
  return origins;
}

async function verifyBackend(client, backend) {
  const { stdout: sockets } = await execFileAsync('netstat', ['-ano', '-p', 'tcp'], { windowsHide: true });
  const { dbClientPorts } = assertLoopbackSockets(sockets, Number(new URL(backend).port));
  const result = await client.callTool({
    name: 'execute_statement',
    arguments: { sql: SESSION_QUERY, maxRows: 1000 },
  });
  if (result.isError || result.content?.length !== 1 || result.content[0].type !== 'text') throw new Error('Test DB verification failed');
  const body = JSON.parse(result.content[0].text);
  if (body.hasMore) throw new Error('Test DB verification was truncated');
  assertDatabaseSessions(dbClientPorts, body.rows);
}

async function installNetworkGuard(context, origins, verify) {
  await context.routeWebSocket('**/*', (socket) => socket.close());
  await context.route('**/*', async (route) => {
    try {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origins.frontend && url.origin !== origins.backend) return await route.abort();
      if (url.origin === origins.frontend && (url.pathname.startsWith('/api/') || request.method() !== 'GET')) return await route.abort();
      if (url.origin === origins.backend && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) await verify();
      await route.continue();
    } catch {
      await route.abort();
    }
  });
}

async function main() {
  const [file, output] = process.argv.slice(2);
  if (!file || !output) throw new Error('Usage: node scripts/record.mjs <plan.json> <new-output-directory>');
  const plan = JSON.parse(await readFile(file, 'utf8'));
  const origins = validateRecordingPlan(plan);
  const client = new Client({ name: 'erp-video-safety', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath, args: [TEST_DB_SERVER], stderr: 'ignore' });
  let browser;
  try {
    await client.connect(transport);
    const verify = () => verifyBackend(client, origins.backend);
    await verify();
    browser = await chromium.launch({ headless: false });
    const login = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block' });
    await installNetworkGuard(login, origins, verify);
    const loginPage = await login.newPage();
    await loginPage.goto(origins.frontend + plan.path);
    const prompt = createInterface({ input: stdin, output: stdout });
    try {
      await prompt.question('Sign in locally, open the target page, then press Enter. Review the recording for sensitive content. ');
    } finally { prompt.close(); }
    await loginPage.locator(plan.readySelector).first().waitFor({ state: 'visible', timeout: 5000 });
    const storageState = await login.storageState();
    await verify();
    await mkdir(output);
    const recording = await browser.newContext({
      viewport: { width: 1920, height: 1080 }, storageState, serviceWorkers: 'block',
      recordVideo: { dir: output, size: { width: 1920, height: 1080 } },
    });
    await installNetworkGuard(recording, origins, verify);
    const start = performance.now();
    const page = await recording.newPage();
    const video = page.video();
    const events = [];
    try {
      await page.goto(origins.frontend + plan.path);
      await page.locator(plan.readySelector).first().waitFor({ state: 'visible', timeout: 10000 });
      for (const step of plan.steps) {
        await verify();
        if (step.action === 'wait') {
          await page.waitForTimeout(step.milliseconds);
          continue;
        }
        const locator = page.locator(step.selector).first();
        await locator.scrollIntoViewIfNeeded();
        if (step.action === 'fill') {
          if ((await locator.getAttribute('type'))?.toLowerCase() === 'password') throw new Error('Password fields are not recordable');
          await locator.fill(step.value);
        } else {
          const box = await locator.boundingBox();
          if (!box || box.x < 0 || box.y < 0 || box.x + box.width > 1920 || box.y + box.height > 1080) throw new Error('Click target is outside the viewport');
          const event = { id: step.id, time: (performance.now() - start) / 1000, x: box.x + box.width / 2, y: box.y + box.height / 2 };
          await locator.click({ position: { x: box.width / 2, y: box.height / 2 } });
          events.push(event);
        }
      }
    } finally {
      await recording.close();
    }
    await rename(await video.path(), resolve(output, 'capture.webm'));
    await writeFile(resolve(output, 'events.json'), JSON.stringify({ timing: 'approximate; align against the video before use', viewport: { width: 1920, height: 1080 }, events }, null, 2));
  } finally {
    await browser?.close();
    await client.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => { console.error('Recording stopped: verify isolation, authentication, and the recording plan.'); process.exitCode = 1; });
}
