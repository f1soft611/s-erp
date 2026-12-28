import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiResponseError } from '../src/shared/services/apiErrors';

const getSharedMeta = vi.fn();
const verifySharedCode = vi.fn();
const logSharedPrint = vi.fn();

vi.mock('../src/shared/services/documentShareApi', () => ({
  getSharedMeta: (...args: unknown[]) => getSharedMeta(...args),
  verifySharedCode: (...args: unknown[]) => verifySharedCode(...args),
  logSharedPrint: (...args: unknown[]) => logSharedPrint(...args),
}));
vi.mock('../src/pages/share/registerShareDocuments', () => ({}));

import { registerDocumentShare } from '../src/shared/components/document-share/documentShareRegistry';
import SharedDocumentPage from '../src/pages/share/SharedDocumentPage';

registerDocumentShare<{ text: string }>('TEST_DOC', {
  label: '시험 문서',
  Renderer: ({ payload }) => <div data-testid="doc">{payload.text}</div>,
  printBodyClass: 'test-printing',
});

function renderPage(token = 'tok') {
  return render(
    <MemoryRouter initialEntries={[`/share/${token}`]}>
      <Routes><Route path="/share/:token" element={<SharedDocumentPage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  getSharedMeta.mockReset().mockResolvedValue({ available: true, docType: 'TEST_DOC', docTitle: '시험 문서 1' });
  verifySharedCode.mockReset().mockResolvedValue({ payload: { text: '문서 내용' } });
  logSharedPrint.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.querySelector('meta[name="robots"]')?.remove();
});

describe('SharedDocumentPage', () => {
  it('shows the racing loading screen while the share metadata is pending', async () => {
    let resolve!: (value: { available: false }) => void;
    getSharedMeta.mockReturnValue(new Promise((done) => { resolve = done; }));
    renderPage();
    expect(screen.getByTestId('share-link-loading').querySelector('.bs-mark .bs-lap')).toBeInTheDocument();
    resolve({ available: false });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('share-link-loading')).not.toBeInTheDocument();
  });

  it('shows one generic message for an unavailable link without asking for a code', async () => {
    getSharedMeta.mockResolvedValue({ available: false });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('열 수 없는 링크입니다');
    expect(screen.getByRole('alert')).toHaveStyle({ flex: '1', justifyContent: 'center', alignItems: 'center' });
    expect(screen.queryByLabelText('접근 코드')).not.toBeInTheDocument();
  });

  it.each([
    ['EXPIRED', '공유 링크가 만료되었습니다.'],
    ['CANCELED', '공유가 취소되었습니다.'],
  ])('explains unavailable share status %s', async (status, text) => {
    getSharedMeta.mockResolvedValue({ available: false, status });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.queryByLabelText('접근 코드')).not.toBeInTheDocument();
  });

  it.each([
    ['LOCKED', '접근 코드 입력이 잠겼습니다.'],
    ['EXPIRED', '공유 링크가 만료되었습니다.'],
    ['CANCELED', '공유가 취소되었습니다.'],
  ])('explains verification status %s', async (code, text) => {
    verifySharedCode.mockRejectedValue(Object.assign(new ApiResponseError('실패', 403), { code }));
    renderPage();
    fireEvent.change(await screen.findByLabelText('접근 코드'), { target: { value: 'WRONG234' } });
    fireEvent.click(screen.getByRole('button', { name: '확인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });

  it('asks for the code and shows an error for a wrong code', async () => {
    verifySharedCode.mockRejectedValue(new ApiResponseError('실패', 403, 'CODE_INVALID'));
    renderPage();
    fireEvent.change(await screen.findByLabelText('접근 코드'), { target: { value: 'WRONG234' } });
    fireEvent.click(screen.getByRole('button', { name: '확인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('코드가 올바르지 않습니다');
    expect(screen.queryByTestId('doc')).not.toBeInTheDocument();
  });

  it('uses the general message for an unknown verification reason', async () => {
    verifySharedCode.mockRejectedValue(new ApiResponseError('실패', 403, 'constructor'));
    renderPage();
    fireEvent.change(await screen.findByLabelText('접근 코드'), { target: { value: 'WRONG234' } });
    fireEvent.click(screen.getByRole('button', { name: '확인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('열 수 없는 링크입니다.');
  });

  it('asks the user to wait after too many attempts', async () => {
    verifySharedCode.mockRejectedValue(new ApiResponseError('잠시 후 다시 시도해 주세요.', 429));
    renderPage();
    fireEvent.change(await screen.findByLabelText('접근 코드'), { target: { value: 'WRONG234' } });
    fireEvent.click(screen.getByRole('button', { name: '확인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도');
  });

  it('renders the registered document after the right code and logs the print', async () => {
    const print = vi.fn(() => {
      expect(document.body.classList.contains('test-printing')).toBe(true);
    });
    vi.stubGlobal('print', print);
    renderPage();
    fireEvent.change(await screen.findByLabelText('접근 코드'), { target: { value: 'abcd2345' } });
    fireEvent.click(screen.getByRole('button', { name: '확인' }));

    expect(await screen.findByTestId('doc')).toHaveTextContent('문서 내용');
    expect(verifySharedCode).toHaveBeenCalledWith('tok', 'abcd2345');

    fireEvent.click(screen.getByRole('button', { name: '인쇄' }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains('test-printing')).toBe(false);
    await waitFor(() => expect(logSharedPrint).toHaveBeenCalledWith('tok'));
  });

  it('explains when the document type cannot be displayed', async () => {
    getSharedMeta.mockResolvedValue({ available: true, docType: 'UNKNOWN_DOC', docTitle: 'x' });
    renderPage();
    fireEvent.change(await screen.findByLabelText('접근 코드'), { target: { value: 'ABCD2345' } });
    fireEvent.click(screen.getByRole('button', { name: '확인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('표시할 수 없는 문서');
  });

  it('asks search engines not to index the page', async () => {
    renderPage();
    await screen.findByLabelText('접근 코드');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
  });
});
