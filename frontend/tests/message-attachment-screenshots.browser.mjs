import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright';

const messageService = `
  const base = {
    threadId: 31, senderUserId: 22, senderUserName: '홍길동', recipientUserId: 11, recipientUserName: '나',
    subject: null, createdAt: '2026-12-28T09:30:00', readAt: '2026-12-28T09:31:00',
  };
  const mine = { senderUserId: 11, senderUserName: '나', recipientUserId: 22, recipientUserName: '홍길동' };
  export const listMessageThreads = async () => ({
    resultList: [{ threadId: 31, subject: null, updatedAt: base.createdAt, otherUserId: 22,
      otherUserName: '홍길동', latestContent: '견적서.pdf', latestMessageAt: base.createdAt, unreadCount: 0 }],
    hasNext: false, nextBeforeUpdatedAt: null, nextBeforeThreadId: null,
  });
  export const getThreadMessages = async () => ({
    resultList: [
      ...Array.from({ length: 12 }, (_, index) => ({ ...base, messageId: 100 + index, content: '메시지 ' + (index + 1) })),
      { ...base, ...mine, messageId: 150, content: '자기 대화 배경색 확인 👏 https://example.com' },
      { ...base, messageId: 200, content: '2026년_12월_영업_견적서_최종본_수정_배포용.pdf', attachment: {
        fileId: 8, fileName: '2026년_12월_영업_견적서_최종본_수정_배포용.pdf', fileSize: 3145728, mimeType: 'application/pdf' } },
      { ...base, ...mine, messageId: 201, content: 'photo.png', attachment: {
        fileId: 7, fileName: 'photo.png', fileSize: 2048, mimeType: 'image/png' } },
    ],
    messageDate: '2026-12-28', hasPrevious: false,
  });
  export const getAttachmentBlob = () => new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 480;
    const context = canvas.getContext('2d');
    context.fillStyle = '#4a9d8f'; context.fillRect(0, 0, 640, 480);
    context.fillStyle = '#fff'; context.font = '64px sans-serif'; context.fillText('미리보기', 200, 260);
    setTimeout(() => canvas.toBlob(resolve), 200);
  });
  window.sentFiles = [];
  export const sendAttachment = async (_threadId, file) => { window.sentFiles.push(file.name); return {}; };
  export const downloadAttachment = async () => {};
  export const markThreadRead = async () => {};
  export const deleteThread = async () => {};
  export const createThread = async () => base;
  export const resolveMessageThread = async () => 31;
  export const replyToThread = async () => base;
`;

for (const width of [375, 768, 1280]) {
  test(`message attachments and emoji at ${width}px`, async () => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(8000);
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    try {
      await page.route('**/__message-attachment-test', (route) => route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>*,*::before,*::after{box-sizing:border-box}</style></head><body style="margin:0"><div id="root"></div></body></html>',
      }));
      await page.route('**/src/pages/groupware/messages/services/messageService.ts*', (route) =>
        route.fulfill({ contentType: 'application/javascript', body: messageService }));
      await page.route('**/src/pages/co/workflow/form/services/draftFormManagement.service.ts*', (route) =>
        route.fulfill({ contentType: 'application/javascript', body: 'export const fetchDraftFormUsers = async () => [];' }));
      await page.goto('http://127.0.0.1:4173/__message-attachment-test');
      await page.evaluate(async () => {
        const { default: RefreshRuntime } = await import('/@react-refresh');
        RefreshRuntime.injectIntoGlobalHook(window);
        window.$RefreshReg$ = () => {};
        window.$RefreshSig$ = () => (type) => type;
        window.__vite_plugin_react_preamble_installed__ = true;
        const React = (await import('/node_modules/.vite/deps/react.js')).default;
        const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
        const source = await fetch('/src/shared/components/NotificationCenter.tsx').then((r) => r.text());
        const { MemoryRouter } = await import(source.match(/from "([^"]*react-router-dom[^"]*)"/)[1]);
        const { NotificationProvider } = await import('/src/shared/context/NotificationContext.tsx');
        const { MessageInboxPage } = await import('/src/pages/groupware/messages/MessageInboxPage.tsx');
        ReactDOM.createRoot(document.getElementById('root')).render(
          React.createElement(MemoryRouter, null, React.createElement(NotificationProvider, null,
            React.createElement('div', { style: { height: '100vh', display: 'flex', overflow: 'hidden' } },
              React.createElement(MessageInboxPage)))));
      });

      const screenshotDir = process.env.MESSAGE_ATTACHMENT_SCREENSHOT_DIR;
      if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
      const capture = async (name) => {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 0, `${name} overflowed by ${overflow}px`);
        await page.waitForTimeout(350);
        if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, `${name}-${width}.png`) });
      };

      await page.getByRole('button', { name: /홍길동/ }).click();
      await page.getByRole('img', { name: 'photo.png' }).waitFor();
      await page.waitForTimeout(200);
      const chat = page.getByTestId('message-chat-view');
      const gap = await chat.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);
      assert.ok(gap <= 2, `chat did not stay at bottom after the image loaded: ${gap}`);
      const panel = await page.getByTestId('message-detail-panel').boundingBox();
      for (const locator of [page.getByRole('img', { name: 'photo.png' }),
        page.getByRole('button', { name: /내려받기$/ })]) {
        const box = await locator.boundingBox();
        assert.ok(box.x >= panel.x && box.x + box.width <= panel.x + panel.width + 1, JSON.stringify(box));
      }
      const sentBackground = await page.locator('[data-chat-direction="sent"] [data-testid="chat-bubble"]')
        .first().evaluate((bubble) => getComputedStyle(bubble).backgroundColor);
      assert.match(sentBackground, /rgba\(.*0\.14\)/);
      await capture('message-attachments');

      await page.getByRole('button', { name: '이모지' }).click();
      await page.getByRole('button', { name: '👍' }).click();
      assert.equal(await page.locator('textarea[aria-label="답장"]').inputValue(), '👍');
      await capture('message-emoji');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: '👍' }).waitFor({ state: 'detached' });

      const transfer = await page.evaluateHandle(() => {
        const data = new DataTransfer();
        data.items.add(new File(['abc'], 'apple-touch-icon.png', { type: 'image/png' }));
        return data;
      });
      await chat.dispatchEvent('dragenter', { dataTransfer: transfer });
      await page.getByTestId('message-drop-overlay').waitFor();
      await capture('message-drag-over');
      await chat.dispatchEvent('drop', { dataTransfer: transfer });
      const dialog = page.getByRole('dialog', { name: '파일을 전송하시겠습니까?' });
      await dialog.waitFor();
      await capture('message-send-confirm');
      await dialog.getByRole('button', { name: '확인' }).click();
      await page.waitForFunction(() => window.sentFiles.length === 1);
      assert.deepEqual(await page.evaluate(() => window.sentFiles), ['apple-touch-icon.png']);

      await page.getByRole('button', { name: 'photo.png 크게 보기' }).click();
      await page.getByRole('dialog', { name: 'photo.png' }).waitFor();
      await capture('message-image-zoom');
      assert.deepEqual(pageErrors, []);
    } finally {
      await browser.close();
    }
  });
}
