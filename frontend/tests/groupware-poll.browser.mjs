// 에디터 투표·설문 브라우저 검증: 공지 작성 창에서 투표 추가·저장 동기화, 전자결재 상세에서 투표·재투표.
// 사용: 작업공간 frontend에서 `npm run dev` 실행 후 `node tests/groupware-poll.browser.mjs`
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const origin = process.env.POLL_TEST_ORIGIN ?? 'http://127.0.0.1:4173';
const screenshotDirectory = new URL(
  '../../docs/result/20270101/groupware-poll-survey/screenshots/',
  import.meta.url,
);
await mkdir(screenshotDirectory, { recursive: true });
const shot = (name) => fileURLToPath(new URL(name, screenshotDirectory));

const future = '2099-01-31T18:00';
function votePoll(mine) {
  const counts = mine ? [4, 2] : [3, 2];
  return {
    pollId: 10,
    ownerType: 'DOCUMENT',
    ownerId: 42,
    pollType: 'VOTE',
    title: '워크숍 날짜는?',
    anonymousYn: 'N',
    endAt: future,
    ended: false,
    canRespond: true,
    creator: false,
    locked: true,
    resultVisible: true,
    respondentCount: mine ? 6 : 5,
    questions: [{
      questionId: 100,
      questionOrder: 1,
      questionType: 'SINGLE',
      questionText: '워크숍 날짜는?',
      requiredYn: 'Y',
      options: [
        { optionId: 1, optionOrder: 1, optionText: '1월 20일', voteCount: counts[0],
          voters: mine ? ['김민수', '이서연', '박지훈', 'Preview User'] : ['김민수', '이서연', '박지훈'] },
        { optionId: 2, optionOrder: 2, optionText: '1월 22일', voteCount: counts[1], voters: ['최유진', '정하늘'] },
      ],
      textAnswers: null,
    }],
    myAnswers: mine ? [{ questionId: 100, optionIds: [1], answerText: null }] : [],
    myRespondedAt: mine ? '2027-01-01T10:00' : null,
  };
}

const documentDetail = {
  electronicApprovalId: 42,
  documentNo: 'EA-20270101-0042',
  eabusNo: '001',
  documentType: 'DRAFTING',
  documentStatus: 'PENDING',
  title: '워크숍 일정 확정 요청',
  drafterName: 'Preview User',
  summary: '합성 데이터 문서',
  viewCount: 1,
  isDrafter: false,
  draftingWorkCategoryId: null,
  contentsJson: '{}',
  contentsHtml: '<p>워크숍 날짜를 투표로 정합니다.</p>',
  approvalLines: [],
  attachments: [],
  systemEvents: [],
};

const shell = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>*,*::before,*::after{box-sizing:border-box}</style></head><body style="margin:0"><div id="root"></div></body></html>';

async function preparePage(browser, width, state) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => state.pageErrors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'test',
      userId: 'poll-preview',
      accessToken: 'browser-test-only',
      refreshToken: 'browser-test-only',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }));
  });
  await page.route('**/__groupware-poll-test', (route) => route.fulfill({ contentType: 'text/html', body: shell }));
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname } = url;
    let result = {};
    if (pathname === '/api/v1/groupware/polls' && request.method() === 'PUT') {
      state.syncRequest = { query: url.search, body: request.postDataJSON() };
      result = { resultList: [] };
    } else if (pathname === '/api/v1/groupware/polls') {
      state.pollGets.push(url.searchParams.get('ownerIds'));
      result = { resultList: url.searchParams.get('ownerType') === 'DOCUMENT' ? [votePoll(false)] : [] };
    } else if (pathname === '/api/v1/groupware/polls/10/response') {
      state.responseBody = request.postDataJSON();
      result = { item: votePoll(true) };
    } else if (pathname === '/api/v1/groupware/approvals/documents/42') {
      result = { item: documentDetail };
    } else if (pathname === '/api/v1/groupware/approvals/42/comments') {
      result = { comments: [], systemEvents: [], hasPrevious: false, nextBeforeCommentId: null, resultCnt: 0 };
    } else if (pathname === '/api/v1/users/me/profile') {
      result = { employeeId: 'viewer-1', name: 'Preview User' };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ resultCode: '200', resultMessage: '성공', result }),
    });
  });
  await page.goto(`${origin}/__groupware-poll-test`);
  return { context, page };
}

async function mount(page, target) {
  await page.evaluate(async (which) => {
    const { default: RefreshRuntime } = await import('/@react-refresh');
    RefreshRuntime.injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => (type) => type;
    window.__vite_plugin_react_preamble_installed__ = true;
    const React = (await import('/node_modules/.vite/deps/react.js')).default;
    const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
    const { NotificationProvider } = await import('/src/shared/context/NotificationContext.tsx');
    let element;
    if (which === 'notice') {
      const { NoticeComposerDialog } = await import(
        '/src/pages/groupware/community/notice/components/NoticeComposerDialog.tsx'
      );
      element = React.createElement(NoticeComposerDialog, {
        open: true,
        isDark: false,
        onClose: () => { window.__noticeClosed = true; },
        onSubmit: async (payload) => { await payload.syncPolls(77); },
        defaultTitle: '12월 워크숍 안내',
        noticeGubunOptions: [{ code: 'OPS', name: '운영' }],
        defaultNoticeGubunCode: 'OPS',
        defaultBody: '<p>워크숍 날짜를 정해 주세요.</p>',
        pollOwnerId: null,
      });
    } else if (which === 'composer') {
      const { DocumentComposerDialog } = await import(
        '/src/pages/groupware/documents/write/components/DocumentComposerDialog.tsx'
      );
      element = React.createElement(DocumentComposerDialog, { open: true, onClose: () => {} });
    } else {
      const { DocumentApprovalDetailFeed } = await import(
        '/src/pages/groupware/documents/write/components/DocumentApprovalDetailFeed.tsx'
      );
      element = React.createElement(DocumentApprovalDetailFeed, {
        open: true,
        electronicApprovalId: 42,
        onClose: () => {},
        onActionComplete: () => {},
        onEditDocument: () => {},
        detailRefreshToken: 0,
      });
    }
    ReactDOM.createRoot(document.getElementById('root')).render(
      React.createElement(NotificationProvider, null, element),
    );
  }, target);
}

async function assertNoOverflow(page, width) {
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
    `horizontal overflow at ${width}`,
  );
}

const browser = await chromium.launch({ headless: true, channel: 'msedge' });
try {
  for (const width of [375, 768, 1280]) {
    const state = { pageErrors: [], pollGets: [], syncRequest: null, responseBody: null };

    // 1) 공지 작성 창: 하단 투표 버튼 → 추가 → 카드 → 저장 시 동기화
    const notice = await preparePage(browser, width, state);
    await mount(notice.page, 'notice');
    const composer = notice.page.getByTestId('notice-composer-dialog-root');
    await composer.waitFor();
    await composer.getByRole('button', { name: '투표', exact: true }).click();
    const editor = notice.page.getByRole('dialog', { name: '투표 추가' });
    await editor.getByLabel('질문').fill('워크숍 날짜는?');
    await editor.getByLabel(/선택지 1$/).fill('1월 20일');
    await editor.getByLabel(/선택지 2$/).fill('1월 22일');
    await notice.page.waitForTimeout(500);
    await notice.page.screenshot({ path: shot(`poll-editor-dialog-${width}.png`) });
    await editor.getByRole('button', { name: '추가', exact: true }).click();
    await editor.waitFor({ state: 'hidden' });
    const draftList = composer.getByTestId('notice-poll-list');
    await draftList.getByText('워크숍 날짜는?').waitFor();
    await assertNoOverflow(notice.page, width);
    await notice.page.screenshot({ path: shot(`notice-composer-poll-${width}.png`) });
    await composer.getByRole('button', { name: '저장', exact: true }).click();
    await notice.page.waitForFunction(() => window.__noticeClosed === true);
    assert.ok(state.syncRequest, 'poll sync request was sent');
    assert.match(state.syncRequest.query, /ownerType=NOTICE/);
    assert.match(state.syncRequest.query, /ownerId=77/);
    assert.equal(state.syncRequest.body.polls.length, 1);
    assert.equal(state.syncRequest.body.polls[0].pollType, 'VOTE');
    assert.equal(state.syncRequest.body.polls[0].title, '워크숍 날짜는?');
    assert.match(state.syncRequest.body.polls[0].endAt, /^\d{4}-\d{2}-\d{2}T18:00$/);
    await notice.context.close();

    // 2) 문서작성 창: 하단 도구 영역의 설문지 버튼 → 설문 추가 → 본문 아래 카드
    const writer = await preparePage(browser, width, state);
    await mount(writer.page, 'composer');
    const writerDialog = writer.page.getByRole('dialog', { name: '문서 작성' });
    const surveyButton = writerDialog.getByRole('button', { name: '설문지', exact: true });
    await writer.page.waitForFunction(
      () => [...document.querySelectorAll('button[aria-label="설문지"]')].some((button) => !button.disabled),
    );
    await surveyButton.click();
    const surveyEditor = writer.page.getByRole('dialog', { name: '설문 추가' });
    await surveyEditor.getByLabel('제목').fill('워크숍 만족도 조사');
    await surveyEditor.getByLabel('1번 문항 내용').fill('가장 유익했던 세션은?');
    await surveyEditor.getByRole('textbox', { name: '1번 선택지 1' }).fill('실습');
    await surveyEditor.getByRole('textbox', { name: '1번 선택지 2' }).fill('강연');
    await surveyEditor.getByRole('button', { name: '추가', exact: true }).click();
    await surveyEditor.waitFor({ state: 'hidden' });
    const composerPolls = writerDialog.getByTestId('document-composer-polls');
    await composerPolls.getByText('워크숍 만족도 조사').waitFor();
    await composerPolls.scrollIntoViewIfNeeded();
    await assertNoOverflow(writer.page, width);
    await writer.page.screenshot({ path: shot(`document-composer-survey-${width}.png`) });
    await writer.context.close();

    // 3) 전자결재 상세: 투표 → 결과(내 선택 ✓, 투표자 이름) → 다시 투표 가능
    const detail = await preparePage(browser, width, state);
    await mount(detail.page, 'detail');
    const card = detail.page.getByRole('region', { name: '투표 워크숍 날짜는?' });
    await card.waitFor();
    await card.getByRole('radio', { name: '1월 20일' }).check();
    await card.getByRole('button', { name: '투표하기' }).click();
    await card.getByRole('button', { name: '다시 투표' }).waitFor();
    assert.deepEqual(state.responseBody, { answers: [{ questionId: 100, optionIds: [1], answerText: null }] });
    await card.getByText(/Preview User/).first().waitFor();
    await card.scrollIntoViewIfNeeded();
    await assertNoOverflow(detail.page, width);
    await detail.page.screenshot({ path: shot(`document-detail-poll-voted-${width}.png`), fullPage: true });
    assert.ok(state.pollGets.includes('42'), 'detail requested polls for document 42');
    await detail.context.close();

    assert.deepEqual(state.pageErrors, [], `page errors at ${width}`);
    console.log(`ok ${width}`);
  }
} finally {
  await browser.close();
}
