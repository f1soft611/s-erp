import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { F1Grid } from '@f1soft/f1-grid';

afterEach(cleanup);

type Row = { id: number; progress: number | null };

describe('F1Grid progress 컬럼', () => {
  it('값을 막대로 보여 주고, 빈 값은 비우며, 100은 완료로 표시한다', () => {
    render(
      <F1Grid<Row>
        columns={[{ field: 'progress', headerName: '진행률', type: 'progress', width: 160 }]}
        rows={[{ id: 1, progress: 40 }, { id: 2, progress: 100 }, { id: 3, progress: null }]}
        rowKey="id"
        virtualization={false}
      />,
    );
    const bars = screen.getAllByRole('progressbar', { name: '진행률' });
    expect(bars.map((bar) => bar.getAttribute('aria-valuenow'))).toEqual(['40', '100']);
    expect(bars[1].getAttribute('aria-valuetext')).toBe('✓ 완료');
  });
});

describe('F1Grid progress 컬럼 색', () => {
  it('progressColor 가 돌려준 색으로 막대를 채운다', () => {
    render(
      <F1Grid<Row>
        columns={[{ field: 'progress', headerName: '진행률', type: 'progress', width: 160, progressColor: () => '#ff8800' }]}
        rows={[{ id: 1, progress: 40 }]}
        rowKey="id"
        virtualization={false}
      />,
    );
    const fill = screen.getByRole('progressbar').firstElementChild as HTMLElement;
    expect(getComputedStyle(fill).background).toMatch(/255, 136, 0|#ff8800/);
  });
});
