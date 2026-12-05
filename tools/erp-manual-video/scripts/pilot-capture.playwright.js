(() => {
  function allowPilotRequest({ url, method, body }) {
    const formula = body?.formulaRows;
    const processes = body?.processRows;
    return url === 'http://localhost:8080/api/v1/co/master/work-standard'
      && method === 'POST'
      && body?.managementNo === 'VIDEO-PILOT-20261205-001'
      && !Object.hasOwn(body, 'expectedUpdatedAt')
      && Number.isSafeInteger(body.materialId)
      && body.materialId > 0
      && Array.isArray(formula)
      && formula.length === 1
      && Number.isSafeInteger(formula[0].materialId)
      && formula[0].materialId > 0
      && formula[0].materialId !== body.materialId
      && formula[0].inputOrder === '01'
      && Number(formula[0].contentPercent) === 100
      && Array.isArray(processes)
      && processes.length === 1
      && typeof formula[0].clientKey === 'string'
      && formula[0].clientKey.length > 0
      && Array.isArray(processes[0].inputFormulaKeys)
      && processes[0].inputFormulaKeys.length === 1
      && processes[0].inputFormulaKeys[0] === formula[0].clientKey
      && Array.isArray(body.subMaterialRows)
      && body.subMaterialRows.length === 0
      && Array.isArray(body.setProductRows)
      && body.setProductRows.length === 0;
  }

  function installPickerMask() {
    const install = () => {
      const style = document.createElement('style');
      style.textContent = `
        body::before, body::after { content: ''; position: fixed; z-index: 99999;
          pointer-events: none; background: #f5f6fb; }
        body::before { inset: 0 auto 0 0; width: 380px; }
        body::after { inset: 0 0 auto 0; height: 78px; }
        body:has(input[type="password"])::before { inset: 0; width: 100vw; height: 100vh; }
        [role="dialog"] [role="row"]:not([data-pilot-safe]) { visibility: hidden !important; }
        [role="dialog"] .MuiListItemButton-root:not([data-pilot-safe]) { visibility: hidden !important; }
      `;
      document.head.appendChild(style);
      const refresh = () => {
        for (const dialog of document.querySelectorAll('[role="dialog"]')) {
          const labelId = dialog.getAttribute('aria-labelledby');
          const title = dialog.getAttribute('aria-label')
            || (labelId && document.getElementById(labelId)?.textContent) || '';
          for (const row of dialog.querySelectorAll('[role="row"], .MuiListItemButton-root')) {
            const safe = Boolean(row.querySelector('[role="columnheader"]'))
              || (title.includes('품목 선택') && row.textContent.includes('테스트'))
              || (title.includes('공정 선택') && row.textContent.includes('혼합'));
            if (safe) row.dataset.pilotSafe = '1';
            else delete row.dataset.pilotSafe;
          }
        }
      };
      new MutationObserver(refresh).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
      refresh();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
    else install();
  }

  async function clickableTarget(locator) {
    if (await locator.boundingBox()) return locator;
    return locator.getByRole('gridcell').first();
  }

  async function capture(page) {
    const freshSession = await page.evaluate(() => {
      for (const storage of [localStorage, sessionStorage]) {
        for (let i = 0; i < storage.length; i += 1) {
          try {
            const token = JSON.parse(storage.getItem(storage.key(i)))?.accessToken;
            if (typeof token !== 'string') continue;
            const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
            if (Number(payload.exp) * 1000 - Date.now() > 5 * 60 * 1000) return true;
          } catch {}
        }
      }
      return false;
    });
    if (!freshSession) throw new Error('Refresh the signed-in session before capturing');
    const state = await page.context().storageState();
    const session = await page.evaluate(() => Object.entries(sessionStorage));
    const context = await page.context().browser().newContext({
      storageState: state,
      serviceWorkers: 'block',
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: 'tools\\erp-manual-video\\private-take', size: { width: 1920, height: 1080 } },
    });
    const events = [];
    let start = 0;
    let writes = 0;
    let status = 0;
    let saved = false;
    let writeCheck = null;
    try {
      await context.addInitScript((values) => {
        for (const [key, value] of values) sessionStorage.setItem(key, value);
      }, session);
      await context.addInitScript(installPickerMask);
      await context.routeWebSocket('**/*', (socket) => socket.close());
      await context.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (!['http://localhost:4173', 'http://localhost:8080'].includes(url.origin)) {
          if (url.pathname === '/api/v1/co/master/work-standard') writeCheck = { intendedOrigin: false };
          return route.abort();
        }
        if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
        let body;
        try { body = request.postDataJSON(); } catch { return route.abort(); }
        if (url.pathname === '/api/v1/co/master/work-standard') {
          writeCheck = {
            intendedOrigin: url.origin === 'http://localhost:8080',
            requestedMethod: request.method() === 'POST',
            marker: body?.managementNo === 'VIDEO-PILOT-20261205-001',
            newRecord: !Object.hasOwn(body, 'expectedUpdatedAt'),
            distinctMaterials: body?.formulaRows?.[0]?.materialId !== body?.materialId,
            formulaMatches: body?.formulaRows?.length === 1
              && body.formulaRows[0].inputOrder === '01'
              && Number(body.formulaRows[0].contentPercent) === 100,
            processMatches: body?.processRows?.length === 1
              && typeof body?.formulaRows?.[0]?.clientKey === 'string'
              && body.formulaRows[0].clientKey.length > 0
              && body.processRows[0].inputFormulaKeys?.length === 1
              && body.processRows[0].inputFormulaKeys[0] === body.formulaRows[0].clientKey,
            emptySubMaterials: Array.isArray(body?.subMaterialRows) && body.subMaterialRows.length === 0,
            emptySetProducts: Array.isArray(body?.setProductRows) && body.setProductRows.length === 0,
          };
        }
        if (writes || !allowPilotRequest({ url: request.url(), method: request.method(), body })) return route.abort();
        writes += 1;
        return route.continue();
      });
      const p = await context.newPage();
      const video = p.video();
      start = Date.now();
      p.on('response', (response) => {
        if (response.request().method() === 'POST'
            && response.url() === 'http://localhost:8080/api/v1/co/master/work-standard') status = response.status();
      });
      const wait = () => p.waitForTimeout(1000);
      const click = async (id, locator, double = false) => {
        await locator.waitFor({ state: 'visible' });
        const target = await clickableTarget(locator);
        const box = await target.boundingBox();
        if (!box) throw new Error(`Click target not visible: ${id}`);
        events.push({ id, time: (Date.now() - start) / 1000, x: box.x + box.width / 2, y: box.y + box.height / 2 });
        if (double) await target.dblclick(); else await target.click();
        await wait();
      };
      const revealRows = async (dialog, pattern) => {
        await dialog.locator('[role="row"]').evaluateAll((rows, text) => {
          for (const row of rows) {
            if (row.querySelector('[role="columnheader"]') || row.textContent.includes(text)) row.dataset.pilotSafe = '1';
          }
        }, pattern);
      };
      await p.goto('http://localhost:4173/co/work-standard/work-standard-recipe');
      await p.getByRole('button', { name: '품목 선택', exact: true }).waitFor();
      await p.waitForTimeout(2500);
      await click('open-item', p.getByRole('button', { name: '품목 선택', exact: true }));
      let dialog = p.getByRole('dialog', { name: '품목 선택' });
      await dialog.getByRole('textbox', { name: '품목통합검색' }).fill('테스트');
      await Promise.all([
        p.waitForResponse((response) => {
          const url = new URL(response.url());
          return url.pathname === '/api/v1/co/master/materials/picker' && url.searchParams.get('keyword') === '테스트';
        }),
        click('search-item', dialog.getByRole('button', { name: '검색', exact: true })),
      ]);
      await dialog.getByRole('progressbar').waitFor({ state: 'hidden' });
      await p.waitForTimeout(300);
      await dialog.locator('[role="row"]').filter({ hasText: '테스트' }).nth(1).waitFor({ state: 'attached' });
      await revealRows(dialog, '테스트');
      await click('select-item', dialog.getByRole('row').filter({ hasText: '테스트' }).nth(1), true);
      await p.waitForTimeout(1000);
      if (await p.getByText(/이미 등록된 작업표준서입니다/).count()) throw new Error('Existing record selected');
      await p.getByLabel(/관리번호/).fill('VIDEO-PILOT-20261205-001');
      await p.waitForTimeout(1800);
      await click('formula-tab', p.getByRole('tab', { name: /배합비/ }));
      await click('add-raw', p.getByRole('button', { name: '원료 추가', exact: true }));
      let cells = p.getByRole('gridcell');
      await click('input-order', cells.nth(0), true);
      await p.keyboard.type('01');
      await p.keyboard.press('Enter');
      await click('percentage', cells.nth(5), true);
      await p.keyboard.press('Control+A');
      await p.keyboard.type('100');
      await p.keyboard.press('Enter');
      await click('open-raw', p.getByRole('button', { name: '원료 선택', exact: true }));
      dialog = p.getByRole('dialog', { name: '품목 선택' });
      await dialog.locator('input').fill('테스트');
      await Promise.all([
        p.waitForResponse((response) => {
          const url = new URL(response.url());
          return url.pathname === '/api/v1/co/master/materials' && url.searchParams.get('keyword') === '테스트';
        }),
        click('search-raw', dialog.getByRole('button', { name: '검색', exact: true })),
      ]);
      await dialog.getByRole('progressbar').waitFor({ state: 'hidden' });
      await p.waitForTimeout(300);
      const rawOptions = dialog.locator('.MuiListItemButton-root');
      await rawOptions.first().waitFor({ state: 'attached' });
      await rawOptions.evaluateAll((rows) => {
        for (const row of rows) if (row.textContent.includes('테스트')) row.dataset.pilotSafe = '1';
      });
      await click('select-raw', dialog.getByRole('button', { name: /테스트.*선택/ }).first());
      await click('process-tab', p.getByRole('tab', { name: /공정절차/ }));
      await click('add-process', p.getByRole('button', { name: '공정 추가', exact: true }));
      dialog = p.getByRole('dialog', { name: '공정 선택' });
      await dialog.locator('[role="row"]').filter({ hasText: '혼합' }).first().waitFor({ state: 'attached' });
      await revealRows(dialog, '혼합');
      await click('select-process', dialog.getByRole('row').filter({ hasText: '혼합' }).first().getByRole('checkbox').first());
      await click('confirm-process', dialog.getByRole('button', { name: '1건 추가' }));
      cells = p.getByRole('gridcell');
      await click('description', cells.nth(3), true);
      await p.keyboard.insertText('원료를 천천히 혼합합니다.');
      await p.keyboard.press('Tab');
      await click('open-input', p.getByRole('button', { name: /^투입원료 선택:/ }).first());
      dialog = p.getByRole('dialog', { name: '투입원료 선택' });
      await click('select-input', dialog.getByRole('checkbox', { name: /^01\s*·.*테스트/ }));
      await click('confirm-input', dialog.getByRole('button', { name: '선택', exact: true }));
      if (await p.getByRole('button', { name: '투입원료 선택: 01' }).count() !== 1) throw new Error('Input link not applied');
      await click('save', p.getByRole('button', { name: '저장', exact: true }));
      try {
        await p.getByText(/작업표준서가 저장되었습니다/).waitFor({ timeout: 10000 });
      } catch {
        return { saved: false, status, writes, writeCheck, events };
      }
      saved = status === 201 && writes === 1;
      if (!saved) throw new Error('Create response was not verified');
      await p.waitForTimeout(2500);
      await context.close();
      await video.saveAs('tools\\erp-manual-video\\private-take\\capture.webm');
      return { saved, status, duration: (Date.now() - start) / 1000, events };
    } finally {
      await context.close();
    }
  }

  capture.allowPilotRequest = allowPilotRequest;
  capture.installPickerMask = installPickerMask;
  capture.clickableTarget = clickableTarget;
  return capture;
})()
