import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

// 개발 서버(127.0.0.1:4173)가 떠 있어야 한다. 푸시 상태만 흉내 내고 안내창은 실제 컴포넌트를 그린다.
const output = path.resolve('../docs/result/20261231/web-push-improvement/screenshots');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    await page.route('**/__push-prompt', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>',
    }));
    await page.route('**/src/shared/services/pushSubscriptionService.ts*', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `
        export const getPushSubscriptionStatus = async () => ({ state: 'disabled', enabled: true });
        export const enablePushOnCurrentDevice = async () => ({ state: 'enabled', enabled: true });
      `,
    }));
    await page.route('**/src/shared/services/authService.ts*', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: "export const getStoredAuth = () => ({ tenantCode: 'T0000000000', userId: 'preview' });",
    }));
    await page.goto('http://127.0.0.1:4173/__push-prompt');
    await page.evaluate(async () => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const { createRoot } = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
      const { PushEnablePrompt } = await import('/src/shared/components/PushEnablePrompt.tsx');
      createRoot(document.querySelector('#root')).render(React.createElement(PushEnablePrompt));
    });
    const alert = page.getByRole('alert');
    await alert.waitFor();
    await page.waitForTimeout(500);
    const box = await alert.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width, `prompt overflows at ${width}px`);
    await page.screenshot({ path: path.join(output, `push-prompt-${width}.png`) });
    await page.getByRole('button', { name: '닫기' }).click();
    await alert.waitFor({ state: 'hidden' });
    await page.close();
    console.log(`${width}px ok`);
  }
} finally {
  await browser.close();
}
