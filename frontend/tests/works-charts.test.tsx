import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SheetCharts } from '../src/pages/groupware/community/works/components/SheetCharts';
import { toSlices } from '../src/pages/groupware/community/works/data/worksCharts';

const api = vi.hoisted(() => ({ fetchCharts: vi.fn(), saveCharts: vi.fn(), resetCharts: vi.fn() }));
// 차트를 읽고 저장하는 곳을 흉내 낸다(방 표 보기는 roomChartSource).
const source = { fetch: api.fetchCharts, save: api.saveCharts, reset: api.resetCharts };

const column = (columnId: number, name: string, type: string) =>
  ({ columnId, name, type, required: false, bulkEdit: false, options: [], autoFromColumnId: null }) as never;
const columns = [column(1, '상태', 'SELECT'), column(2, '점검일', 'DATE'), column(3, '금액', 'NUMBER'), column(4, '내용', 'TEXT')];
const chart = {
  groupColumnId: 1, measure: 'COUNT', sumColumnId: null, type: 'BAR',
  data: [{ key: 'b', label: '완료', value: 5 }, { key: 'a', label: '대기', value: 1 }],
};
const query = { page: 1, createdFrom: '2026-12-01', createdTo: '2026-12-30' };
const show = (version = 1) => render(<SheetCharts source={source} title="차량 정비대장" columns={columns} query={query} version={version} />);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  api.fetchCharts.mockResolvedValue({ saved: false, items: [chart] });
  api.saveCharts.mockResolvedValue(undefined);
  api.resetCharts.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const narrowScreen = () => vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query.includes('max-width:899.95px'),
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
}));

describe('업무 표 차트', () => {
  it('starts folded on a narrow screen until the user unfolds it', async () => {
    narrowScreen();
    show();
    const unfold = screen.getByRole('button', { name: '차트 펼치기' });
    expect(api.fetchCharts).not.toHaveBeenCalled();
    fireEvent.click(unfold);
    expect(await screen.findByRole('group', { name: '상태별 건수' })).toBeTruthy();
    expect(localStorage.getItem('works-charts-folded')).toBe('N');
  });

  it('keeps a saved unfolded choice on a narrow screen', async () => {
    narrowScreen();
    localStorage.setItem('works-charts-folded', 'N');
    show();
    expect(await screen.findByRole('group', { name: '상태별 건수' })).toBeTruthy();
  });

  it('shows each chart for the current search with its values', async () => {
    show();
    const card = await screen.findByRole('group', { name: '상태별 건수' });
    expect(api.fetchCharts).toHaveBeenCalledWith(query);
    expect(within(card).getByRole('img', { name: '완료 5' })).toBeTruthy();
    expect(within(card).getByRole('img', { name: '대기 1' })).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: '상태별 건수 표로 보기' }));
    expect(within(card).getByRole('table').textContent).toContain('완료5');
  });

  it('adds a sum chart and saves the settings', async () => {
    show();
    await screen.findByRole('group', { name: '상태별 건수' });
    fireEvent.click(screen.getByRole('button', { name: '차트 추가' }));
    const dialog = screen.getByRole('dialog', { name: '차트 추가' });
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: '기준 컬럼' }));
    expect(screen.queryByRole('option', { name: '금액' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: '점검일' }));
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: '값' }));
    fireEvent.click(screen.getByRole('option', { name: '금액 합계' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(api.saveCharts).toHaveBeenCalledWith([
      { groupColumnId: 1, measure: 'COUNT', sumColumnId: null, type: 'BAR' },
      { groupColumnId: 2, measure: 'SUM', sumColumnId: 3, type: 'BAR' },
    ]));
    await waitFor(() => expect(api.fetchCharts).toHaveBeenCalledTimes(2));
  });

  it('removes a chart and goes back to the default ones', async () => {
    api.fetchCharts.mockResolvedValue({ saved: true, items: [chart] });
    show();
    const card = await screen.findByRole('group', { name: '상태별 건수' });
    fireEvent.click(within(card).getByRole('button', { name: '상태별 건수 빼기' }));
    await waitFor(() => expect(api.saveCharts).toHaveBeenCalledWith([]));
    fireEvent.click(await screen.findByRole('button', { name: '기본 차트로' }));
    await waitFor(() => expect(api.resetCharts).toHaveBeenCalledWith());
  });

  it('keeps what is being chosen while the screen redraws', async () => {
    const view = show();
    fireEvent.click(await screen.findByRole('button', { name: '상태별 건수 바꾸기' }));
    const dialog = screen.getByRole('dialog', { name: '차트 바꾸기' });
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: '모양' }));
    fireEvent.click(screen.getByRole('option', { name: '도넛' }));
    view.rerender(<SheetCharts source={source} title="차량 정비대장" columns={columns} query={{ ...query }} version={1} />);
    expect(within(dialog).getByRole('combobox', { name: '모양' }).textContent).toBe('도넛');
  });

  it('gives every donut slice its own color', async () => {
    const data = Array.from({ length: 6 }, (_, index) => ({ key: String(index), label: `항목${index}`, value: 1 }));
    api.fetchCharts.mockResolvedValue({ saved: false, items: [{ ...chart, type: 'DONUT', data }] });
    show();
    const card = await screen.findByRole('group', { name: '상태별 건수' });
    const colors = within(card).getAllByRole('img').map((slice) => slice.getAttribute('stroke'));
    expect(new Set(colors).size).toBe(6);
  });

  it('stays folded after a reload', async () => {
    show();
    expect(screen.getByRole('heading', { name: '차량 정비대장' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: '차트 접기' }));
    // 접어도 표 이름은 남는다.
    expect(screen.getByRole('heading', { name: '차량 정비대장' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: '상태별 건수' })).toBeNull();
    cleanup();
    show();
    expect(await screen.findByRole('button', { name: '차트 펼치기' })).toBeTruthy();
  });

  it('keeps the sheet usable when charts cannot be read', async () => {
    api.fetchCharts.mockRejectedValue(new Error('차트를 조회하지 못했습니다.'));
    show();
    expect(await screen.findByText('차트를 조회하지 못했습니다.')).toBeTruthy();
  });

  it('folds the long tail into 기타 and keeps months in order', () => {
    const data = Array.from({ length: 9 }, (_, index) => ({ key: String(index), label: `항목${index}`, value: 9 - index }));
    expect(toSlices(data, 'DONUT', false).map((point) => [point.label, point.value])).toEqual([
      ['항목0', 9], ['항목1', 8], ['항목2', 7], ['항목3', 6], ['항목4', 5], ['기타', 10],
    ]);
    const months = Array.from({ length: 14 }, (_, index) => ({ key: `m${index}`, label: `m${index}`, value: 1 }));
    expect(toSlices(months, 'COLUMN', true).map((point) => point.label)).toEqual(months.slice(-12).map((point) => point.label));
  });
});
