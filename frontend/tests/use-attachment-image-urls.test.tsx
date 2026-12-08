import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  inferImageMimeType,
  useAttachmentImageUrls,
} from '../src/shared/hooks/useAttachmentImageUrls';

type TestFile = { id: string; mimeType?: string };

describe('useAttachmentImageUrls', () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let seq = 0;

  beforeEach(() => {
    seq = 0;
    URL.createObjectURL = vi.fn(() => `blob:preview-${(seq += 1)}`);
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  it('이미지_파일만_한_번씩_받아_주소를_돌려준다', async () => {
    const fetchBlob = vi.fn(async () => new Blob(['x']));
    const files: TestFile[] = [
      { id: '1', mimeType: 'image/png' },
      { id: '2', mimeType: 'application/pdf' },
    ];
    const { result, rerender } = renderHook(
      ({ list }) => useAttachmentImageUrls(list, fetchBlob),
      { initialProps: { list: files } },
    );
    await waitFor(() => expect(result.current('1')).toBe('blob:preview-1'));
    rerender({ list: [...files] });
    rerender({ list: [...files] });
    expect(fetchBlob).toHaveBeenCalledTimes(1);
    expect(fetchBlob).toHaveBeenCalledWith('1');
    expect(result.current('2')).toBeUndefined();
  });

  it('받기_실패하면_undefined이고_다시_받지_않는다', async () => {
    const fetchBlob = vi.fn(async () => {
      throw new Error('fail');
    });
    const files: TestFile[] = [{ id: '1', mimeType: 'image/png' }];
    const { result, rerender } = renderHook(
      ({ list }) => useAttachmentImageUrls(list, fetchBlob),
      { initialProps: { list: files } },
    );
    await waitFor(() => expect(fetchBlob).toHaveBeenCalledTimes(1));
    rerender({ list: [...files] });
    expect(result.current('1')).toBeUndefined();
    expect(fetchBlob).toHaveBeenCalledTimes(1);
  });

  it('목록에서_사라진_파일과_언마운트_시_주소를_해제한다', async () => {
    const fetchBlob = vi.fn(async () => new Blob(['x']));
    const { result, rerender, unmount } = renderHook(
      ({ list }) => useAttachmentImageUrls(list, fetchBlob),
      {
        initialProps: {
          list: [
            { id: '1', mimeType: 'image/png' },
            { id: '2', mimeType: 'image/jpeg' },
          ] as TestFile[],
        },
      },
    );
    await waitFor(() => expect(result.current('2')).toBe('blob:preview-2'));
    expect(result.current('1')).toBe('blob:preview-1');

    rerender({ list: [{ id: '2', mimeType: 'image/jpeg' }] });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
    expect(result.current('1')).toBeUndefined();

    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-2');
  });

  it('mimeType이_없으면_확장자로_이미지_여부를_판단한다', () => {
    expect(inferImageMimeType('a.PNG')).toBe('image/png');
    expect(inferImageMimeType('a.jpg')).toBe('image/jpeg');
    expect(inferImageMimeType('a.pdf')).toBeUndefined();
    expect(inferImageMimeType('a.pdf', 'application/pdf')).toBe('application/pdf');
    expect(inferImageMimeType('a.webp', '')).toBe('image/webp');
  });
});
