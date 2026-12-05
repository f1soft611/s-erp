import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { chromium } from 'playwright';
const source = await readFile(new URL('../scripts/pilot-capture.playwright.js', import.meta.url), 'utf8').catch(() => '() => {}');
const capture = runInNewContext(source);
const allowPilotRequest = capture.allowPilotRequest ?? (() => false);

const request = {
  url: 'http://localhost:8080/api/v1/co/master/work-standard',
  method: 'POST',
  body: {
    managementNo: 'VIDEO-PILOT-20261205-001',
    materialId: 10,
    formulaRows: [{ clientKey: 'row-1', materialId: 11, inputOrder: '01', contentPercent: 100 }],
    processRows: [{ inputFormulaKeys: ['row-1'] }],
    subMaterialRows: [],
    setProductRows: [],
  },
};

test('allows only the explicitly marked new pilot aggregate', () => {
  assert.equal(allowPilotRequest(request), true);
  assert.equal(allowPilotRequest({ ...request, method: 'PUT' }), false);
  assert.equal(allowPilotRequest({ ...request, url: `${request.url}/1/revisions` }), false);
  assert.equal(allowPilotRequest({ ...request, body: { ...request.body, expectedUpdatedAt: 'x' } }), false);
  assert.equal(allowPilotRequest({ ...request, body: { ...request.body, managementNo: 'other' } }), false);
  assert.equal(allowPilotRequest({ ...request, body: { ...request.body, formulaRows: [{ materialId: 10, inputOrder: '01', contentPercent: 100 }] } }), false);
  assert.equal(allowPilotRequest({ ...request, body: { ...request.body, processRows: [{ inputFormulaKeys: ['other'] }] } }), false);
});

test('keeps unrelated picker rows hidden when results rerender', async () => {
  assert.equal(typeof capture.installPickerMask, 'function');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<div role="dialog" aria-label="품목 선택"><div id="rows"></div></div>');
    await page.evaluate(capture.installPickerMask);
    await page.locator('#rows').evaluate((element) => {
      element.innerHTML = '<div role="row">업무 항목</div><div role="row">테스트 원료</div>';
    });

    await page.waitForFunction(() => document.querySelectorAll('[data-pilot-safe]').length === 1);
    const rows = page.locator('[role="row"]');
    assert.equal(await rows.nth(0).isVisible(), false);
    assert.equal(await rows.nth(1).isVisible(), true);
    await page.locator('#rows').evaluate((element) => {
      element.innerHTML = '<div role="row">업무 항목 2</div><div role="row">테스트 제품</div>';
    });

    await page.waitForFunction(() => document.querySelectorAll('[data-pilot-safe]').length === 1);
    assert.equal(await rows.nth(0).isVisible(), false);
    assert.equal(await rows.nth(1).isVisible(), true);
  } finally {
    await browser.close();
  }
});

test('uses a visible cell for rows rendered with display contents', async () => {
  assert.equal(typeof capture.clickableTarget, 'function');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<div role="row" style="display:contents"><div role="gridcell">테스트</div></div>');
    const target = await capture.clickableTarget(page.getByRole('row'));
    assert.ok(await target.boundingBox());
    assert.equal(await target.getAttribute('role'), 'gridcell');
  } finally {
    await browser.close();
  }
});

test('covers the entire screen if a password form appears during capture', async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    await page.setContent('<input type="password"><p>Private login information</p>');
    await page.evaluate(capture.installPickerMask);
    const mask = await page.evaluate(() => {
      const style = getComputedStyle(document.body, '::before');
      return { width: style.width, height: style.height };
    });
    assert.deepEqual(mask, { width: '800px', height: '600px' });
  } finally {
    await browser.close();
  }
});
