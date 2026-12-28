import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from '../src/theme/theme';
import { ScheduleWidget } from '../src/pages/dashboard/overview/schedule/components/ScheduleWidget';
import { monthGrid } from '../src/pages/dashboard/overview/schedule/data/scheduleDates';
import { apiDelete, apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn(),
}));

const schedule = (scheduleId: number, scopeCode: string, scheduleDate: string, title: string, extra = {}) => ({
  scheduleId, scopeCode, scheduleDate, title, startTime: '09:00', endTime: '10:00', place: null, content: null,
  createdBy: 9, createdByName: '작성자', editable: true, shares: [], ...extra,
});
const rows = [
  schedule(1, 'PERSONAL', '2026-12-28', '내 업무 정리'),
  schedule(2, 'COMPANY', '2026-12-28', '전사 회의', { editable: false }),
  schedule(3, 'SHARED', '2026-12-23', '품질 리뷰', { shares: [{ userId: 10, userNm: '이서연', departmentNm: '영업팀' }] }),
];
let canManageCompany = false;
const get = vi.mocked(apiGet);

function mount(refreshToken = 0) {
  return render(<ThemeProvider theme={createAppTheme('light')}><ScheduleWidget refreshToken={refreshToken} /></ThemeProvider>);
}
const day = (date: string) => screen.getByRole('button', { name: new RegExp(`^${date}`) });

describe('schedule widget', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 28, 9, 0));
    canManageCompany = false;
    vi.clearAllMocks();
    get.mockImplementation((async () => ({ item: { userId: 9, canManageCompany, schedules: rows } })) as typeof apiGet);
    vi.mocked(apiPost).mockResolvedValue({ item: {} });
    vi.mocked(apiPut).mockResolvedValue({ item: {} });
    vi.mocked(apiDelete).mockResolvedValue({ item: 1 });
  });
  afterEach(() => vi.useRealTimers());

  it('builds whole weeks starting on Sunday', () => {
    const grid = monthGrid('2026-12');
    expect([grid[0], grid[grid.length - 1], grid.length]).toEqual(['2026-11-29', '2027-01-02', 35]);
  });

  it('selects today, queries the visible grid and lists the clicked day', async () => {
    mount();
    expect(await screen.findByText('내 업무 정리')).toBeInTheDocument();
    expect(get.mock.calls[0][0]).toBe('/api/v1/groupware/schedules?startDate=2026-11-29&endDate=2027-01-02');
    fireEvent.click(day('2026-12-23'));
    expect(screen.getByText('품질 리뷰')).toBeInTheDocument();
    expect(screen.queryByText('내 업무 정리')).not.toBeInTheDocument();
    fireEvent.click(day('2026-12-24'));
    expect(screen.getByText('일정이 없습니다.')).toBeInTheDocument();
  });

  it('hides a scope when its filter is turned off', async () => {
    mount();
    await screen.findByText('전사 회의');
    fireEvent.click(screen.getByRole('button', { name: '전사' }));
    expect(screen.queryByText('전사 회의')).not.toBeInTheDocument();
    expect(screen.getByText('내 업무 정리')).toBeInTheDocument();
  });

  it('creates a personal schedule on the selected day and reloads', async () => {
    mount();
    await screen.findByText('내 업무 정리');
    fireEvent.click(screen.getByRole('button', { name: '일정 등록' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: '전사일정' })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('제목을 입력하세요.');
    fireEvent.change(within(dialog).getByRole('textbox', { name: /제목/ }), { target: { value: '거래처 방문' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/api/v1/groupware/schedules', {
      scopeCode: 'PERSONAL', title: '거래처 방문', scheduleDate: '2026-12-28',
      startTime: '09:00', endTime: '10:00', place: '', content: '', shareUserIds: [],
    }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('allows the company scope only with permission', async () => {
    canManageCompany = true;
    mount();
    await screen.findByText('내 업무 정리');
    fireEvent.click(screen.getByRole('button', { name: '일정 등록' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: '전사일정' })).toBeEnabled();
  });

  it('keeps share targets when a shared schedule is edited', async () => {
    mount();
    await screen.findByText('내 업무 정리');
    fireEvent.click(day('2026-12-23'));
    fireEvent.click(screen.getByRole('button', { name: /품질 리뷰/ }));
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/schedules/3',
      expect.objectContaining({ scopeCode: 'SHARED', shareUserIds: [10] })));
  });

  it('offers no edit for a read-only schedule and deletes after confirmation', async () => {
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /전사 회의/ }));
    expect(screen.queryByRole('button', { name: '수정' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('닫기'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /내 업무 정리/ }));
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: '일정 삭제' })).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/api/v1/groupware/schedules/1'));
  });

  it('lets only the author change the scope', async () => {
    canManageCompany = true;
    get.mockImplementation((async () => ({ item: { userId: 9, canManageCompany, schedules: [
      schedule(2, 'COMPANY', '2026-12-28', '전사 회의', { createdBy: 8 }),
    ] } })) as typeof apiGet);
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /전사 회의/ }));
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: '개인일정' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: '공유일정' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: '전사일정' })).toBeEnabled();
    expect(dialog).toHaveTextContent('일정 구분은 작성자만 바꿀 수 있습니다.');
  });

  it('shows a saved schedule even when its scope was filtered out', async () => {
    mount();
    await screen.findByText('내 업무 정리');
    fireEvent.click(screen.getByRole('button', { name: '개인' }));
    fireEvent.click(screen.getByRole('button', { name: '일정 등록' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox', { name: /제목/ }), { target: { value: '거래처 방문' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(await screen.findByText('내 업무 정리')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '개인' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('asks for someone other than the author before saving a shared schedule', async () => {
    get.mockImplementation((async () => ({ item: { userId: 9, canManageCompany, schedules: [
      schedule(3, 'SHARED', '2026-12-28', '품질 리뷰', { shares: [{ userId: 9, userNm: '나', departmentNm: null }] }),
    ] } })) as typeof apiGet);
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /품질 리뷰/ }));
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('본인 외에 공유할 사용자를 선택하세요.');
    expect(apiPut).not.toHaveBeenCalled();
  });

  it('retries after a failed load', async () => {
    get.mockRejectedValueOnce(new Error('fail'));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: '일정 다시 조회' }));
    expect(await screen.findByText('내 업무 정리')).toBeInTheDocument();
  });

  it('ignores a late response for a month that is no longer shown', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    get.mockImplementationOnce((() => new Promise((resolve) => { resolveFirst = resolve; })) as typeof apiGet);
    mount();
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    await act(async () => resolveFirst({ item: { canManageCompany: false, schedules: [schedule(9, 'PERSONAL', '2027-01-28', '늦은 응답')] } }));
    expect(screen.queryByText('늦은 응답')).not.toBeInTheDocument();
  });
});
