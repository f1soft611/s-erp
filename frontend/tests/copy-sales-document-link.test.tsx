import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSalesDocumentLink, parseContentShareLink, type SalesLinkKind } from '../src/shared/components/feed/contentShareLinks';
import { NotificationContext } from '../src/shared/context/notification';
import { useCopySalesDocumentLink } from '../src/shared/hooks/useCopySalesDocumentLink';
import { createShortLink } from '../src/shared/services/shortLink.service';

vi.mock('../src/shared/services/shortLink.service', () => ({ createShortLink: vi.fn() }));

const kinds: SalesLinkKind[] = ['sales-quotation', 'sales-order', 'sales-delivery-plan', 'sales-delivery', 'sales-statement'];
const notify = { showSuccess: vi.fn(), showWarning: vi.fn(), showError: vi.fn() };
const wrapper = ({ children }: { children: ReactNode }) => (
  <NotificationContext.Provider value={notify}>{children}</NotificationContext.Provider>
);

afterEach(() => { vi.clearAllMocks(); Object.assign(navigator, { clipboard: undefined }); });

describe('buildSalesDocumentLink', () => {
  it.each(kinds)('%s link round-trips through parseContentShareLink', (kind) => {
    const href = buildSalesDocumentLink(kind, 42);
    expect(href.startsWith(window.location.origin)).toBe(true);
    expect(parseContentShareLink(href)).toMatchObject({ kind, id: 42 });
  });

  it('builds the order link', () => {
    expect(buildSalesDocumentLink('sales-order', 7)).toBe(`${window.location.origin}/sales/order/status?salesOrderId=7`);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('rejects id %s', (id) => {
    expect(() => buildSalesDocumentLink('sales-order', id)).toThrow();
  });
});

describe('useCopySalesDocumentLink', () => {
  it.each(kinds)('copies the %s link and shows success', async (kind) => {
    const url = `${window.location.origin}/s/${'A'.repeat(22)}`;
    vi.mocked(createShortLink).mockResolvedValue(url);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const { result } = renderHook(() => useCopySalesDocumentLink(), { wrapper });
    await act(() => result.current(kind, 5));
    expect(writeText).toHaveBeenCalledWith(url);
    expect(notify.showSuccess).toHaveBeenCalledWith('문서 링크가 복사되었습니다.');
    expect(notify.showError).not.toHaveBeenCalled();
  });

  it('shows an error when the clipboard rejects', async () => {
    vi.mocked(createShortLink).mockResolvedValue(`${window.location.origin}/s/${'A'.repeat(22)}`);
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    const { result } = renderHook(() => useCopySalesDocumentLink(), { wrapper });
    await act(() => result.current('sales-order', 5));
    expect(notify.showError).toHaveBeenCalledWith('문서 링크를 복사하지 못했습니다. 공유 설정 또는 클립보드 권한을 확인해 주세요.');
    expect(notify.showSuccess).not.toHaveBeenCalled();
  });

  it('shows an error when the clipboard is unavailable', async () => {
    const { result } = renderHook(() => useCopySalesDocumentLink(), { wrapper });
    await act(() => result.current('sales-order', 5));
    expect(notify.showError).toHaveBeenCalled();
  });
});
