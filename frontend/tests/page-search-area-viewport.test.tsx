import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageSearchArea } from '../src/shared/components/PageSearchArea';

describe('PageSearchArea 작은 화면', () => {
  const originalHeight = window.innerHeight;

  afterEach(() => {
    vi.restoreAllMocks();
    window.innerHeight = originalHeight;
  });

  it('상세 검색 패널 높이를 화면 안으로 제한하고 조건 영역만 스크롤한다', () => {
    window.innerHeight = 700;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 300,
    } as DOMRect);

    render(<PageSearchArea detailFields={[{ field: 'code', label: '수주번호', type: 'text' }]} />);
    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));

    const panel = screen.getByRole('dialog', { name: '상세 검색' });
    const fields = screen.getByTestId('detail-search-fields');
    expect(panel).toHaveStyle({ maxHeight: '400px' });
    expect(fields).toHaveStyle({ overflowY: 'auto' });
    expect(fields).not.toContainElement(screen.getByRole('button', { name: '조회' }));

    window.innerHeight = 800;
    fireEvent(window, new Event('resize'));
    expect(panel).toHaveStyle({ maxHeight: '500px' });
  });
});
