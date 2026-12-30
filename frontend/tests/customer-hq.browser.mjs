import { mkdir, readdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// 거래처 분류1/분류2·본사 지정·새 항목 배치를 합성 응답으로 375/1920px에서 확인한다. 실제 DB를 쓰지 않는다.
const origin = process.env.ORIGIN ?? 'http://127.0.0.1:4173';
const output = new URL('../../docs/result/20261130/customer-classification-hq/screenshots/', import.meta.url);
const debug = process.env.DEBUG_DUMP === '1';
const all = { read: true, create: true, update: true, delete: true, excel: true };
const menus = [{
  menuId: 100, parentMenuId: null, name: '기준정보', path: '/co',
  children: [
    { menuId: 101, parentMenuId: 100, name: '거래처 관리', path: '/co/customers', permissions: all },
    { menuId: 102, parentMenuId: 100, name: '회사정보 관리', path: '/co/company-info', permissions: all },
  ],
}];

const cls = (id, name, level, parentId, sortSeq, systemCode) => ({
  id, name, level, parentId, sortSeq, useAt: 'Y', ...(systemCode ? { systemCode } : {}),
});
const classifications = [
  cls(1, '본사', 1, null, 10, 'HQ'), cls(2, '지사', 1, null, 20, 'BRANCH'),
  cls(3, '매입처', 1, null, 30, 'PURCHASE'), cls(4, '매출처', 1, null, 40, 'SALES'),
  cls(5, '매입/매출', 1, null, 50, 'BOTH'), cls(6, '은행', 1, null, 60), cls(7, '기타', 1, null, 70),
  cls(11, '구매', 2, 3, 10), cls(12, '수입', 2, 3, 20), cls(13, '일반관리', 2, 3, 30),
  cls(21, '국내매출', 2, 4, 10), cls(22, '해외매출', 2, 4, 20),
];
const customer = (id, code, name, patch = {}) => ({
  customerId: id, tenantId: 1, customerCode: code, customerName: name, custNameAbbr: '', presidentName: '', businessNo: '',
  juridNo: '', businessStatus1: '', businessItem1: '', businessKind1: null, businessKind2: null, businessKind1Name: '',
  businessKind2Name: '', businessKind1SystemCode: '', custNameEng: '', countryCode: 'KOR', postCode: '', address: '',
  addressDetail: '', addressEng: '', telephoneNo: '', telephoneNo2: '', facsimileNo: '', emailAddress: '', salesManagerUserId: null,
  salesManagerUserName: '', custMemo: '', useAt: 'Y', ...patch,
});
const customers = [
  customer(1, '000001', '에프원소프트', { businessNo: '111-11-11111' }),
  customer(2, '000002', '두리식품', { businessNo: '222-22-22222' }),
];
const employees = [{ userId: 7, employeeNo: 'E007', userNm: '김영업', departmentId: 3, departmentNm: '영업팀', positionCode: 'P1', positionNm: '과장', photoImage: '' }];
const countryItems = [['KOR', '대한민국'], ['JPN', '일본'], ['USA', '미국']];

const posts = [];
let companyLinked = true;
function apiResult(path, method, body) {
  if (path === '/api/v1/system/policies/grid-decimals') return { item: {} };
  if (path === '/api/v1/menus/my') return { user: { userId: '1', name: '테스트 사용자', roles: [], roleName: 'TENANT_ADMIN' }, menus };
  if (path === '/api/v1/system/modules') {
    return { resultList: [{ moduleId: 1, moduleCode: 'CO', moduleNm: '기준정보', moduleUrl: '/co', iconNm: 'Settings', useAt: 'Y' }] };
  }
  if (path === '/api/v1/menus/favorites') return { item: { folders: [], favorites: [] } };
  if (path === '/api/v1/common/system-date') return { today: '2026-11-30' };
  if (path.endsWith('/summary')) return { unreadCount: 0 };
  if (path === '/api/v1/co/master/classifications/partners') return { resultList: classifications };
  if (path === '/api/v1/co/master/common-code/groups') {
    return { resultList: [{ commonCodeGroupId: 9, groupCode: 'COUNTRY', groupNm: '국가', sortOrder: 1, useAt: 'Y' }] };
  }
  if (path === '/api/v1/co/master/common-code/groups/9/items') {
    return { resultList: countryItems.map(([itemCode, itemNm], index) => ({
      commonCodeItemId: index + 1, groupId: 9, itemCode, itemNm, sortOrder: (index + 1) * 10, useAt: 'Y' })) };
  }
  if (path === '/api/v1/hr/employee-picker') return { resultList: employees };
  if (path === '/api/v1/co/master/customers/save-batch' && method === 'POST') {
    posts.push(body);
    const rows = [...body.customers.insertedRows, ...body.customers.updatedRows];
    return { item: {
      customers: rows.map((row, index) => customer(900 + index, String(900 + index).padStart(6, '0'), row.customerName, {
        ...row, customerId: 900 + index, businessKind1Name: '본사', businessKind1SystemCode: row.businessKind1 === 1 ? 'HQ' : '',
      })),
      rowIdMappings: Object.fromEntries(rows.map((row, index) => [row.customerId, 900 + index])),
    } };
  }
  if (path === '/api/v1/co/master/customers') return { resultList: customers };
  if (path === '/api/v1/co/master/company') {
    return { item: { companyName: 'Example Co.', businessNo: '123-45-67890', businessType: '제조업', businessCategory: '전자부품',
      presidentName: '홍길동', postCode: '01234', address: '서울', telephoneNo: '02-1', facsimileNo: '02-2', stampImage: '',
      ...(companyLinked ? { headquartersCustomerName: '에프원소프트' } : {}) } };
  }
  return { resultList: [] };
}

await mkdir(output, { recursive: true });
for (const name of await readdir(output)) {
  if (name.endsWith('.png')) await unlink(new URL(name, output));
}
const browser = await chromium.launch({ headless: true });
const results = [];
const check = (label, ok, detail = '') => { results.push([label, ok, detail]); };
try {
  for (const width of (process.env.WIDTHS ?? '1920,375').split(',').map(Number)) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('s-erp-auth', JSON.stringify({ tenantCode: 'test', userId: '1', accessToken: 'browser-test-only',
        refreshToken: 'browser-test-only', expiresAt: new Date(Date.now() + 3600000).toISOString() }));
      // 카카오 우편번호 서비스 대체: 열면 바로 주소를 선택한 것으로 처리한다.
      window.daum = { Postcode: function Postcode(options) {
        this.open = () => options.oncomplete({ zonecode: '04524', roadAddress: '서울 중구 세종대로 110', jibunAddress: '',
          bname: '', buildingName: '', apartment: 'N' });
      } };
    });
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      let body;
      try { body = request.postDataJSON(); } catch { body = undefined; }
      await route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ resultCode: '200', resultMessage: '성공', result: apiResult(path, request.method(), body) }) });
    });
    const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`${name}-${width}.png`, output)), animations: 'disabled' });
    const tag = (label) => `[${width}px] ${label}`;
    posts.length = 0;

    await page.goto(`${origin}/co/customers`);
    await page.getByRole('button', { name: '거래처 추가' }).waitFor();
    const headers = (await page.getByRole('columnheader').allInnerTexts()).join('|');
    check(tag('목록 헤더에 대분류/소분류 없음'), !/대분류|소분류/.test(headers), headers);
    if (width >= 600) check(tag('목록 헤더가 분류1/분류2'), headers.includes('분류1') && headers.includes('분류2'), headers);

    // ---- 목록 셀에서도 분류2를 고르면 분류1이 함께 채워진다(저장하지 않고 확인) ----
    if (width >= 900) {
      const names = await page.getByRole('columnheader').allInnerTexts();
      const kind2Index = names.findIndex((name) => name.trim() === '분류2');
      const row = page.locator('[data-f1-grid-row-id="2"]');
      await row.getByRole('gridcell').nth(kind2Index).dblclick();
      await page.getByRole('button', { name: '분류2 선택' }).click();
      const cellPicker = page.getByRole('dialog', { name: '거래처 분류2 선택' });
      await cellPicker.waitFor();
      await cellPicker.getByRole('grid', { name: '분류 선택 트리' }).getByText('국내매출', { exact: true }).click();
      await cellPicker.getByRole('button', { name: '선택', exact: true }).click();
      await cellPicker.waitFor({ state: 'hidden' });
      const rowText = await row.innerText();
      check(tag('목록 셀에서 분류2 선택 시 분류1도 채워짐'), rowText.includes('매출처') && rowText.includes('국내매출'), rowText.replace(/\s+/g, ' '));
      await page.reload();
      await page.getByRole('button', { name: '거래처 추가' }).waitFor();
    }

    // ---- A. 등록 폼: 배치와 선택 도우미 ----
    await page.getByRole('button', { name: '거래처 추가' }).click();
    const dialog = page.getByRole('dialog', { name: '거래처 등록' });
    await dialog.waitFor();
    const box = async (name) => (await dialog.getByRole('textbox', { name, exact: true }).boundingBox());
    const [postCode, address, addressDetail, addressEng, tel1, tel2, fax, email] = await Promise.all(
      ['우편번호', '주소', '상세주소', '영문주소', '전화번호1', '전화번호2', '팩스번호', '이메일'].map(box));
    if (width >= 900) {
      check(tag('우편번호와 주소가 같은 줄(우편번호가 왼쪽)'),
        Math.abs(postCode.y - address.y) < 4 && postCode.x < address.x, `post y=${postCode.y} addr y=${address.y}`);
      check(tag('상세주소가 우편번호와 같은 폭으로 주소 아래 줄 왼쪽'),
        addressDetail.y > address.y + 20 && Math.abs(addressDetail.x - postCode.x) < 4 && addressDetail.width > postCode.width,
        `detail=${addressDetail.x},${addressDetail.y},${addressDetail.width} post=${postCode.x},${postCode.width}`);
      check(tag('영문주소가 상세주소 오른쪽 같은 줄에서 주소 폭'),
        Math.abs(addressEng.y - addressDetail.y) < 4 && addressEng.x > addressDetail.x + addressDetail.width
        && Math.abs((addressEng.width - address.width) - (addressDetail.width - postCode.width)) < 6,
        `eng=${addressEng.x},${addressEng.y},${addressEng.width} addr w=${address.width}`);
      check(tag('전화번호1·전화번호2·팩스가 같은 줄(왼쪽부터)'),
        Math.abs(tel1.y - tel2.y) < 4 && Math.abs(tel2.y - fax.y) < 4 && tel1.x < tel2.x && tel2.x < fax.x && tel1.y > addressEng.y + 20,
        `tel1=${tel1.x},${tel1.y} tel2=${tel2.x} fax=${fax.x}`);
      check(tag('이메일이 전화 줄 아래'), email.y > tel1.y + 20, `email y=${email.y}`);
    } else {
      const ys = [postCode, address, addressDetail, addressEng, tel1, tel2, fax, email].map((item) => item.y);
      check(tag('좁은 화면에서 위에서 아래로 쌓임'), ys.every((y, index) => index === 0 || y > ys[index - 1]), ys.join(','));
    }
    check(tag('국가 기본값이 대한민국'), (await dialog.innerText()).includes('대한민국'));
    check(tag('폼이 가로로 넘치지 않음'), await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await shot('A-form');

    await dialog.getByRole('textbox', { name: '거래처명', exact: true }).fill('본사 테스트');
    await dialog.getByRole('textbox', { name: '거래처명(영문)', exact: true }).fill('HQ Test Inc');
    await dialog.getByRole('button', { name: '우편번호 선택' }).click();
    await page.waitForFunction(() => document.querySelector('[role="dialog"] input[value="04524"]'));
    await dialog.getByRole('textbox', { name: '상세주소', exact: true }).fill('999호');
    await dialog.getByRole('button', { name: '우편번호 선택' }).click();
    check(tag('주소를 다시 검색해도 상세주소가 유지됨'),
      (await dialog.getByRole('textbox', { name: '상세주소', exact: true }).inputValue()) === '999호');
    check(tag('우편번호 검색 결과가 우편번호·주소에 반영'),
      (await dialog.getByRole('textbox', { name: '우편번호', exact: true }).inputValue()) === '04524'
      && (await dialog.getByRole('textbox', { name: '주소', exact: true }).inputValue()) === '서울 중구 세종대로 110');
    await dialog.getByRole('textbox', { name: '상세주소', exact: true }).fill('999호');
    await dialog.getByRole('textbox', { name: '영문주소', exact: true }).fill('110 Sejong-daero, Seoul');
    await dialog.getByRole('textbox', { name: '전화번호1', exact: true }).fill('0212345678');
    await dialog.getByRole('textbox', { name: '전화번호2', exact: true }).fill('0287654321');
    await dialog.getByRole('textbox', { name: '이메일', exact: true }).fill('not-an-email');

    await dialog.getByRole('button', { name: '영업담당자 선택' }).click();
    await page.getByText('김영업').dblclick();
    await page.waitForFunction(() => document.querySelector('[role="dialog"] input[value="김영업"]'));
    check(tag('영업담당자가 사원 선택으로 채워짐'),
      (await dialog.getByRole('textbox', { name: '영업담당자', exact: true }).inputValue()) === '김영업');

    await dialog.getByRole('button', { name: '분류2 선택' }).click();
    const kind2 = page.getByRole('dialog', { name: '거래처 분류2 선택' });
    await kind2.waitFor();
    await shot('B-kind2-picker');
    await kind2.getByRole('button', { name: '취소' }).click();

    // 분류2를 먼저 고르면 분류1도 함께 채워진다.
    await dialog.getByRole('button', { name: '분류2 선택' }).click();
    await kind2.waitFor();
    await kind2.getByRole('grid', { name: '분류 선택 트리' }).getByText('구매', { exact: true }).click();
    await kind2.getByRole('button', { name: '선택', exact: true }).click();
    await kind2.waitFor({ state: 'hidden' });
    check(tag('분류2 선택 시 분류1·분류2가 함께 채워짐'),
      (await dialog.getByRole('textbox', { name: '분류1', exact: true }).inputValue()) === '매입처'
      && (await dialog.getByRole('textbox', { name: '분류2', exact: true }).inputValue()) === '구매',
      `${await dialog.getByRole('textbox', { name: '분류1', exact: true }).inputValue()} / ${await dialog.getByRole('textbox', { name: '분류2', exact: true }).inputValue()}`);

    // 분류1 창에서 분류2 행을 골라도 분류1·분류2가 함께 적용된다.
    await dialog.getByRole('button', { name: '분류1 선택' }).click();
    const kind1 = page.getByRole('dialog', { name: '거래처 분류1 선택' });
    await kind1.waitFor();
    await kind1.getByRole('grid', { name: '분류 선택 트리' }).getByText('해외매출', { exact: true }).click();
    const enabled = await page.waitForFunction(() => {
      const button = [...document.querySelectorAll('[role="dialog"] button')].find((item) => item.textContent.trim() === '선택');
      return Boolean(button) && !button.disabled;
    }, null, { timeout: 3000 }).then(() => true, () => false);
    check(tag('분류1 창에서 분류2 행도 선택 가능'), enabled);
    await kind1.getByRole('button', { name: '선택', exact: true }).click();
    await kind1.waitFor({ state: 'hidden' });
    check(tag('분류1 창에서 분류2를 골라 분류1·분류2가 함께 채워짐'),
      (await dialog.getByRole('textbox', { name: '분류1', exact: true }).inputValue()) === '매출처'
      && (await dialog.getByRole('textbox', { name: '분류2', exact: true }).inputValue()) === '해외매출');

    await dialog.getByRole('button', { name: '분류1 선택' }).click();
    await kind1.waitFor();
    await shot('C-kind1-picker');
    const tree = kind1.getByRole('grid', { name: '분류 선택 트리' });
    await tree.getByText('본사', { exact: true }).click();
    await kind1.getByRole('button', { name: '선택', exact: true }).click();
    await kind1.waitFor({ state: 'hidden' });
    check(tag('분류1에서 본사 선택'), (await dialog.getByRole('textbox', { name: '분류1', exact: true }).inputValue()) === '본사');

    await dialog.getByRole('button', { name: '적용' }).click();
    check(tag('이메일 형식 오류가 막음'), (await page.getByRole('alert', { includeHidden: true }).allInnerTexts()).join(' ').includes('이메일 형식'));
    await dialog.getByRole('textbox', { name: '이메일', exact: true }).fill('hq@example.com');
    await dialog.getByRole('textbox', { name: '사업자번호', exact: true }).fill('1234567890');
    await dialog.getByRole('button', { name: '적용' }).click();
    await dialog.waitFor({ state: 'hidden' });

    // ---- B. 처음 본사 지정 확인창 ----
    await page.getByRole('button', { name: '저장', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: '본사로 지정' });
    await confirm.waitFor();
    check(tag('확인창에 거래처 이름과 회사정보 반영 안내'),
      (await confirm.innerText()).includes('본사 테스트') && (await confirm.innerText()).includes('회사정보'));
    await shot('D-hq-confirm');
    await confirm.getByRole('button', { name: '취소' }).click();
    await page.waitForTimeout(200);
    check(tag('취소하면 저장 요청이 없음'), posts.length === 0);
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await confirm.waitFor();
    await confirm.getByRole('button', { name: '계속' }).click();
    const toast = page.locator('.MuiSnackbar-root').filter({ hasText: '거래처를 저장했습니다.' });
    await toast.waitFor();
    check(tag('계속하면 한 번 저장되고 성공 토스트'), posts.length === 1);
    const sent = posts[0]?.customers.insertedRows[0] ?? {};
    check(tag('저장 요청에 새 항목과 본사 분류 포함'),
      sent.businessKind1 === 1 && sent.custNameEng === 'HQ Test Inc' && sent.countryCode === 'KOR'
      && sent.addressDetail === '999호' && sent.addressEng === '110 Sejong-daero, Seoul' && sent.telephoneNo2 === '02-8765-4321'
      && sent.emailAddress === 'hq@example.com' && sent.salesManagerUserId === 7 && sent.postCode === '04524',
      JSON.stringify(sent));
    await shot('E-saved');

    // ---- C. 분류 설정: 시스템 분류 잠금 ----
    await page.getByRole('button', { name: /거래처분류\s*설정/ }).click();
    const settings = page.getByRole('dialog', { name: /거래처분류\s*설정/ });
    await settings.getByText('본사', { exact: true }).waitFor();
    check(tag('시스템 분류 안내 문구'), (await settings.innerText()).includes('시스템 분류(본사·지사·매입처·매출처·매입/매출)'));
    const rowCell = (id) => settings.locator(`[data-f1-grid-row-id="${id}"] [role="gridcell"]`).first();
    if (width >= 900) {
      await rowCell(1).dblclick();
      check(tag('본사 이름은 수정 입력이 열리지 않음'), (await settings.getByRole('textbox').count()) === 0);
      await rowCell(11).dblclick();
      check(tag('일반 분류 이름은 수정 가능'), (await settings.getByRole('textbox').count()) === 1);
    }
    await shot('F-settings');
    check(tag('거래처 화면 페이지 오류 없음'), pageErrors.length === 0, pageErrors.join(' | '));
    await context.close();

    // ---- D. 회사정보: 연동 안내 ----
    const companyContext = await browser.newContext({ viewport: { width, height: 900 } });
    const companyPage = await companyContext.newPage();
    const companyErrors = [];
    companyPage.on('pageerror', (error) => companyErrors.push(error.message));
    await companyPage.addInitScript(() => {
      localStorage.setItem('s-erp-auth', JSON.stringify({ tenantCode: 'test', userId: '1', accessToken: 'browser-test-only',
        refreshToken: 'browser-test-only', expiresAt: new Date(Date.now() + 3600000).toISOString() }));
    });
    await companyPage.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      await route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ resultCode: '200', resultMessage: '성공', result: apiResult(path, route.request().method(), undefined) }) });
    });
    await companyPage.goto(`${origin}/co/company-info`);
    await companyPage.getByRole('note').waitFor();
    check(tag('회사정보에 본사 연동 안내'), (await companyPage.getByRole('note').innerText()).includes('에프원소프트'));
    check(tag('연동 중 주소 입력 길이 200'), (await companyPage.getByRole('textbox', { name: '주소' }).getAttribute('maxlength')) === '200');
    await companyPage.screenshot({ path: fileURLToPath(new URL(`G-company-${width}.png`, output)), animations: 'disabled' });
    check(tag('회사정보 화면 페이지 오류 없음'), companyErrors.length === 0, companyErrors.join(' | '));
    await companyContext.close();
  }
} catch (error) {
  const [firstLine] = String(error.message).split(/\r?\n/);
  console.log('ERROR', firstLine);
  results.push(['스크립트 오류 없음', false, firstLine]);
} finally {
  await browser.close();
}
let failed = 0;
for (const [label, ok, detail] of results) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${!ok && detail ? ` — ${detail}` : ''}`);
  if (!ok) failed += 1;
}
process.exit(failed ? 1 : 0);
