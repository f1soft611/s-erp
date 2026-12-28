import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDocumentApprovalBody } from '../src/pages/groupware/documents/write/hooks/useDocumentApprovalBody';
import { fetchApprovalEmbeddedImageBlob } from '../src/pages/groupware/documents/write/services/documentApproval.service';

vi.mock('../src/pages/groupware/documents/write/services/documentApproval.service', () => ({
  fetchApprovalEmbeddedImageBlob: vi.fn(),
}));

describe('useDocumentApprovalBody', () => {
  it('내장 이미지를 받는 동안에만 bodyImagesLoading 이 true 이다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    let resolve: (blob: Blob) => void = () => undefined;
    vi.mocked(fetchApprovalEmbeddedImageBlob).mockReturnValue(new Promise((done) => { resolve = done; }));
    const html = '<img src="/api/v1/groupware/approvals/7/embedded-images/3">';
    const { result } = renderHook(() => useDocumentApprovalBody(7, html));
    expect(result.current.bodyImagesLoading).toBe(true);
    resolve(new Blob());
    await waitFor(() => expect(result.current.bodyImagesLoading).toBe(false));
    expect(result.current.expandedBodyHtml).toContain('blob:x');
  });
});
