import { afterEach, describe, expect, it, vi } from 'vitest';

const apiGet = vi.fn();
const apiPost = vi.fn();

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: (...args: unknown[]) => apiGet(...args),
  apiPost: (...args: unknown[]) => apiPost(...args),
  normalizeApiErrorMessage: (message?: string) => message ?? '',
}));
vi.mock('../src/shared/services/authService', () => ({
  resolveApiBaseUrl: () => 'https://api.example.com',
}));

import {
  cancelShare,
  createShare,
  getSharedMeta,
  listShares,
  logSharedPrint,
  sendShareMail,
  verifySharedCode,
} from '../src/shared/services/documentShareApi';
import { ApiResponseError } from '../src/shared/services/apiErrors';

afterEach(() => {
  vi.unstubAllGlobals();
  apiGet.mockReset();
  apiPost.mockReset();
});

describe('authenticated document share API', () => {
  it('creates a share, sends mail, cancels, and lists with the documented paths', async () => {
    apiPost.mockResolvedValueOnce({ shareId: 5, url: 'u', code: 'ABCD2345', expiresAt: 'x' });
    await expect(createShare({ docType: 'SALES_STATEMENT', docRefId: 10, options: { rules: {} } }))
      .resolves.toMatchObject({ shareId: 5, code: 'ABCD2345' });
    expect(apiPost).toHaveBeenLastCalledWith('/api/v1/common/shares',
      { docType: 'SALES_STATEMENT', docRefId: 10, options: { rules: {} } });

    apiPost.mockResolvedValueOnce({ mailId: 9, statusCd: 'SENT' });
    await sendShareMail(5, { recipientName: 'n', recipientEmail: 'a@b.co', code: 'ABCD2345' });
    expect(apiPost).toHaveBeenLastCalledWith('/api/v1/common/shares/5/mail',
      { recipientName: 'n', recipientEmail: 'a@b.co', code: 'ABCD2345' });

    apiPost.mockResolvedValueOnce({});
    await cancelShare(5);
    expect(apiPost).toHaveBeenLastCalledWith('/api/v1/common/shares/5/cancel', {});

    apiGet.mockResolvedValueOnce({ resultList: [{ shareId: 1, status: 'ACTIVE' }] });
    await expect(listShares('SALES_STATEMENT', 10)).resolves.toEqual([{ shareId: 1, status: 'ACTIVE' }]);
    expect(apiGet).toHaveBeenLastCalledWith('/api/v1/common/shares?docType=SALES_STATEMENT&docRefId=10');

    apiGet.mockResolvedValueOnce({});
    await expect(listShares('SALES_STATEMENT', 10)).resolves.toEqual([]);
  });
});

describe('public document share API', () => {
  const ok = (result: unknown) =>
    new Response(JSON.stringify({ resultCode: 200, result }), { status: 200 });

  it('calls public endpoints without an Authorization header', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok({ available: true, docType: 'SALES_STATEMENT', docTitle: 't' }))
      .mockResolvedValueOnce(ok({ payload: { a: 1 } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getSharedMeta('tok')).resolves.toMatchObject({ available: true });
    await expect(verifySharedCode('tok', 'ABCD2345')).resolves.toEqual({ payload: { a: 1 } });
    await logSharedPrint('tok');

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.com/api/public/shares/tok');
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.example.com/api/public/shares/tok/verify');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ code: 'ABCD2345' });
    expect(fetchMock.mock.calls[2][0]).toBe('https://api.example.com/api/public/shares/tok/print-log');
    for (const call of fetchMock.mock.calls) {
      expect(JSON.stringify(call[1]?.headers ?? {})).not.toMatch(/authorization/i);
    }
  });

  it('turns an error response into an ApiResponseError that keeps the status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: '열 수 없는 링크이거나 코드가 올바르지 않습니다.' }), { status: 403 })));

    await expect(verifySharedCode('tok', 'WRONG')).rejects.toMatchObject({
      name: 'ApiResponseError', status: 403,
      message: '열 수 없는 링크이거나 코드가 올바르지 않습니다.',
    });
    await expect(verifySharedCode('tok', 'WRONG')).rejects.toBeInstanceOf(ApiResponseError);
  });

  it('preserves the public verification failure reason', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ resultCode: 403, result: { reason: 'LOCKED' } }), { status: 403 })));
    await expect(verifySharedCode('tok', 'WRONG')).rejects.toMatchObject({ status: 403, code: 'LOCKED' });
  });

  it('encodes the token in the path', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ available: false }));
    vi.stubGlobal('fetch', fetchMock);
    await getSharedMeta('a/b?c');
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.com/api/public/shares/a%2Fb%3Fc');
  });
});
