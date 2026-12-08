import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AttachmentImagePreviewStrip } from '../src/shared/components/feed/AttachmentImagePreviewStrip';

describe('AttachmentImagePreviewStrip', () => {
  it('이미지_버튼을_그리고_클릭하면_src와_alt로_콜백을_호출한다', () => {
    const onOpenImage = vi.fn();
    render(
      <AttachmentImagePreviewStrip
        testId="strip"
        images={[
          { id: '1', name: 'a.png', previewUrl: 'blob:a' },
          { id: '2', name: 'b.png', previewUrl: 'blob:b' },
        ]}
        onOpenImage={onOpenImage}
      />,
    );
    expect(screen.getByTestId('strip')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '이미지 미리보기 2: b.png' }));
    expect(onOpenImage).toHaveBeenCalledWith({ src: 'blob:b', alt: 'b.png' });
    expect(screen.getByRole('button', { name: '이미지 미리보기 1: a.png' }).querySelector('img')).toHaveAttribute(
      'src',
      'blob:a',
    );
  });

  it('previewError가_있으면_오류_문구를_보인다', () => {
    render(
      <AttachmentImagePreviewStrip
        images={[{ id: '1', name: 'a.png', previewError: '이미지 미리보기를 불러오지 못했습니다.' }]}
        onOpenImage={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('이미지 미리보기를 불러오지 못했습니다.');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('이미지가_없으면_렌더하지_않는다', () => {
    const { container } = render(
      <AttachmentImagePreviewStrip testId="strip" images={[]} onOpenImage={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
