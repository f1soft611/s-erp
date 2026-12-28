import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// 모의 API 로 업무일관리 화면과 담당업무 일정 위젯의 휴일 표시를 확인한다. dev 서버(4173)가 필요하다.
const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/result/20261228/workday-management/screenshots');
await mkdir(directory, { recursive: true });

const pad = (value) => String(value).padStart(2, '0');
const holidays = { '2027-01-01': '1월1일', '2027-02-06': '설날', '2027-02-09': '대체공휴일(설날)' };
const items = [];
for (let date = new Date(2027, 0, 1); date.getFullYear() === 2027; date.setDate(date.getDate() + 1)) {
  const key = `2027-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const off = date.getDay() === 0 || date.getDay() === 6;
  if (key === '2027-01-09') holidays[key] = undefined;
  items.push({
    workdayDate: key, dayType: holidays[key] ? 'PUBLIC_HOLIDAY' : off ? 'COMPANY_HOLIDAY' : 'WORK',
    dayName: holidays[key] ?? (off ? '휴무일' : ''), memo: '', source: holidays[key] ? 'API' : 'PATTERN',
  });
}

const browser = await chromium.launch({ headless: true });
try {
  for (const [width, height] of [[1520, 915], [1280, 800], [768, 900], [375, 812]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(30000);
    await page.clock.setFixedTime(new Date(2027, 0, 4, 9, 0));
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'TEST', userId: 'test', accessToken: 'test-token', refreshToken: '',
      expiresAt: '2099-01-01T00:00:00Z',
    })));
    const cors = { 'access-control-allow-origin': 'http://127.0.0.1:4173', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-allow-credentials': 'true' };
    const json = (body) => ({ headers: cors, contentType: 'application/json', body: JSON.stringify({ result: body }) });
    await page.route('**/api/v1/**', (route) => {
      const url = route.request().url();
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (url.includes('/workday/weeks')) return route.fulfill(json({ items: [{ year: 2027, week: 1, fromDate: '2027-01-04', toDate: '2027-01-10' }] }));
      if (url.includes('/workday/calendar')) return route.fulfill(json({ items: items.filter((row) => row.dayType !== 'WORK' && row.workdayDate < '2027-02-07') }));
      if (url.includes('/workday?')) return route.fulfill(json({ items }));
      if (url.includes('/groupware/schedules')) return route.fulfill(json({ item: { userId: 1, canManageCompany: false, schedules: [] } }));
      return route.fulfill(json({ item: {}, items: [], resultList: [] }));
    });
    await page.route('**/__workday', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root"></div></body></html>',
    }));
    const render = async (name) => {
      await page.goto('http://127.0.0.1:4173/__workday');
      await page.evaluate(async (screen) => {
        const { default: RefreshRuntime } = await import('/@react-refresh');
        RefreshRuntime.injectIntoGlobalHook(window);
        window.$RefreshReg$ = () => {};
        window.$RefreshSig$ = () => (type) => type;
        window.__vite_plugin_react_preamble_installed__ = true;
        const React = (await import('/node_modules/.vite/deps/react.js')).default;
        const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
        const { ThemeProvider } = await import('/node_modules/.vite/deps/@mui_material_styles.js');
        const source = await (await fetch('/src/pages/groupware/OverviewPage.tsx')).text();
        const { MemoryRouter } = await import(source.match(/"(\/node_modules\/\.vite\/deps\/react-router-dom\.js[^"]*)"/)[1]);
        const { createAppTheme } = await import('/src/theme/theme.ts');
        const { NotificationProvider } = await import('/src/shared/context/NotificationContext.tsx');
        let element;
        if (screen === 'page') {
          const { WorkdayManagementPage } = await import('/src/pages/co/master/workday/WorkdayManagementPage.tsx');
          element = React.createElement(WorkdayManagementPage, {
            selectedModule: { id: 'co', name: '기준정보', icon: null, tree: [], menus: [] },
            currentMenuName: '업무일관리', content: { title: '업무일관리', description: '', cards: [], items: [] },
            selectedMenuPermissions: { read: true, create: true, update: true, delete: false, excel: false },
          });
        } else {
          const { ScheduleWidget } = await import('/src/pages/dashboard/overview/schedule/components/ScheduleWidget.tsx');
          element = React.createElement('div', { style: { height: 420, padding: 8 } },
            React.createElement(ScheduleWidget, { refreshToken: 0 }));
        }
        ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(ThemeProvider, { theme: createAppTheme() },
          React.createElement(NotificationProvider, null, React.createElement(MemoryRouter, null, element))));
      }, name);
    };

    await render('page');
    await page.getByRole('button', { name: /^2027-01-01 / }).waitFor();
    // 시안과 같은 2월 목록을 함께 남긴다.
    await page.getByRole('button', { name: '다음 달' }).click();
    await page.getByRole('button', { name: /^2027-02-06 / }).waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(directory, `03-february-${width}.png`), fullPage: true });
    await page.getByRole('button', { name: '이전 달' }).click();
    await page.getByRole('button', { name: /^2027-01-01 / }).waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(directory, `01-page-${width}.png`), fullPage: true });
    const layout = await page.evaluate(() => {
      const gaps = [...document.querySelectorAll('.fc-daygrid-day-frame')].map((frame) => {
        const button = frame.querySelector('[class*="MuiButtonBase"]');
        return button ? Math.abs(frame.closest('td').getBoundingClientRect().height - button.getBoundingClientRect().height) : 0;
      });
      return {
        gap: Math.max(...gaps), calendarBottom: Math.round(document.querySelector('.fc').getBoundingClientRect().bottom),
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    console.log(width, height, JSON.stringify(layout));
    assert.ok(layout.gap <= 2, `${width}px 날짜 버튼이 칸을 채우지 않음`);
    assert.ok(layout.calendarBottom <= height, `${width}px 달력이 창 아래로 잘림`);
    assert.equal(layout.overflowX, false, `${width}px 가로 넘침`);

    await render('widget');
    await page.getByRole('button', { name: '2027-01-01 1월1일' }).click();
    await page.screenshot({ path: path.join(directory, `02-widget-${width}.png`), clip: { x: 0, y: 0, width, height: 440 } });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
