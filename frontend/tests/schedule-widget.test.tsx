import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from '../src/theme/theme';
import { ScheduleWidget } from '../src/pages/dashboard/overview/schedule/components/ScheduleWidget';
import { monthGrid } from '../src/pages/dashboard/overview/schedule/data/scheduleDates';
import { apiDelete, apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/postcode', () => ({
  openPostcodeSearch: vi.fn(async (onSelect: (value: unknown) => void) => onSelect({ postalCode: '04524', address: '서울 중구 세종대로 110' })),
}));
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
const scheduleCalls = () => get.mock.calls.filter(([path]) => String(path).includes('/schedules'));
const day = (date: string) => screen.getByRole('button', { name: new RegExp(`^${date}`) });

describe('schedule widget', () => {
  it('marks registered holidays and special work days from the workday calendar', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 28, 9, 0));
    get.mockImplementation((async (path: string) => (path.includes('/workday/calendar')
      ? { items: [
        { workdayDate: '2026-12-25', dayType: 'PUBLIC_HOLIDAY', dayName: '성탄절', source: 'API' },
        { workdayDate: '2026-12-26', dayType: 'COMPANY_HOLIDAY', dayName: '', source: 'PATTERN' },
        { workdayDate: '2026-12-28', dayType: 'SPECIAL_WORK', dayName: '', source: 'MANUAL' },
      ] }
      : { item: { userId: 9, canManageCompany: false, schedules: [] } })) as typeof apiGet);
    mount();
    expect(await screen.findByText('특근')).toBeInTheDocument();
    expect(get.mock.calls.map((call) => call[0])).toContain(
      '/api/v1/co/master/workday/calendar?from=2026-11-29&to=2027-01-02');
    expect(day('2026-12-26')).not.toHaveAccessibleName(/휴일/);
    fireEvent.click(screen.getByRole('button', { name: '2026-12-25 성탄절' }));
    expect(screen.getByText('성탄절')).toBeInTheDocument();
    expect(screen.queryByText('특근')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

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
    await waitFor(() => expect(scheduleCalls()).toHaveLength(2));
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
      schedule(3, 'SHARED', '2026-12-28', '품질 리뷰', { shares: [{ userId: 9, userNm: '나영', departmentNm: null }] }),
    ] } })) as typeof apiGet);
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /품질 리뷰/ }));
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('본인 외에 공유할 사용자를 선택하세요.');
    expect(apiPut).not.toHaveBeenCalled();
  });

  const shared = (shares: unknown[]) => get.mockImplementation((async (path: string) => (path.includes('employee-picker')
    ? { resultList: [
      { userId: 9, userNm: '나', departmentNm: '영업팀' },
      { userId: 30, userNm: '한서진', departmentNm: '품질팀', photoImage: 'data:image/png;base64,BBBB' },
    ] }
    : { item: { userId: 9, canManageCompany, schedules: [schedule(3, 'SHARED', '2026-12-28', '품질 리뷰', { shares })] } })) as typeof apiGet);
  const openSchedule = async () => {
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /품질 리뷰/ }));
  };

  it('lists every share target open and folds them from the count', async () => {
    shared(['가영', '나', '다영', '라영', '마영'].map((userNm, index) => ({ userId: 20 + index, userNm, departmentNm: '영업팀' })));
    await openSchedule();
    const toggle = screen.getByRole('button', { name: '공유 5명' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('라영')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '라영 삭제' })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.queryByText('라영')).not.toBeInTheDocument();
  });

  it('shows share targets with their profile image and removes them while editing', async () => {
    shared([
      { userId: 20, userNm: '가', departmentNm: '영업팀', photoImage: 'data:image/png;base64,AAAA' },
      { userId: 21, userNm: '라', departmentNm: '영업팀', photoImage: null },
    ]);
    await openSchedule();
    expect(document.querySelectorAll('img[src="data:image/png;base64,AAAA"]')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    fireEvent.click(screen.getByRole('button', { name: '라 삭제' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/schedules/3',
      expect.objectContaining({ shareUserIds: [20] })));
  });

  it('adds a share target by searching a name, without offering the author', async () => {
    shared([{ userId: 20, userNm: '가', departmentNm: '영업팀' }]);
    await openSchedule();
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/v1/hr/employee-picker', expect.anything()));
    const search = screen.getByRole('combobox', { name: '공유 대상 검색' });
    fireEvent.mouseDown(search);
    fireEvent.change(search, { target: { value: '품질' } });
    fireEvent.click(await screen.findByRole('option', { name: /한서진/ }));
    expect(screen.getByRole('button', { name: '공유 2명' })).toBeInTheDocument();
    fireEvent.change(search, { target: { value: '나' } });
    expect(screen.queryByRole('option', { name: /^나/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/schedules/3',
      expect.objectContaining({ shareUserIds: [20, 30] })));
  });

  it('fills the place from the address search', async () => {
    mount();
    await screen.findByText('내 업무 정리');
    fireEvent.click(screen.getByRole('button', { name: '일정 등록' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '주소 검색' }));
    expect(within(dialog).getByRole('textbox', { name: '장소' })).toHaveValue('서울 중구 세종대로 110');
  });

  it('enters the date with the shared date field and normalizes a short input', async () => {
    mount();
    await screen.findByText('내 업무 정리');
    fireEvent.click(screen.getByRole('button', { name: '일정 등록' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: '날짜 달력 열기' })).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole('textbox', { name: '제목' }), { target: { value: '점검' } });
    const date = within(dialog).getByRole('textbox', { name: '날짜' });
    fireEvent.change(date, { target: { value: '20261230' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/api/v1/groupware/schedules',
      expect.objectContaining({ scheduleDate: '2026-12-30' })));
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
    await waitFor(() => expect(scheduleCalls()).toHaveLength(2));
    await act(async () => resolveFirst({ item: { canManageCompany: false, schedules: [schedule(9, 'PERSONAL', '2027-01-28', '늦은 응답')] } }));
    expect(screen.queryByText('늦은 응답')).not.toBeInTheDocument();
  });
});

describe('schedule widget with todos', () => {
  const todo = (todoId: number, title: string, dueDate: string, extra = {}) => ({
    todoId, parentTodoId: null, listId: null, title, description: null, dueDate, priority: 4, sortNo: todoId, doneAt: null, labelIds: [], ...extra,
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 28, 9, 0));
    vi.clearAllMocks();
    get.mockImplementation((async (path: string) => {
      if (path.includes('/todos/calendar')) {
        return { item: [todo(1, '견적서 회신', '2026-12-28'), todo(2, '끝낸 보고', '2026-12-28', { doneAt: '2026-12-27T10:00:00' }), todo(3, '재고 확인', '2026-12-29')] };
      }
      if (path.includes('/workday/calendar')) return { items: [] };
      return { item: { userId: 9, canManageCompany: false, schedules: rows } };
    }) as typeof apiGet);
    vi.mocked(apiPut).mockResolvedValue({} as never);
  });
  afterEach(() => { vi.useRealTimers(); });

  it('shows todos with a due date as their own category', async () => {
    mount();
    expect(await screen.findByText('견적서 회신')).toBeInTheDocument();
    expect(screen.getByText('2026-12-28 (월) · 4건')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '끝낸 보고 완료' })).toBeChecked();
    expect(day('2026-12-29')).toHaveAccessibleName(/할 일/);
    // 제목이 일정과 같은 줄에서 시작하도록 체크는 오른쪽에 둔다.
    const row = screen.getByRole('button', { name: /^견적서 회신/ });
    const box = screen.getByRole('checkbox', { name: '견적서 회신 완료' });
    expect(row.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(get.mock.calls.map((call) => call[0])).toContain('/api/v1/groupware/todos/calendar?from=2026-11-29&to=2027-01-02');
    fireEvent.click(screen.getByRole('button', { name: '할 일' }));
    expect(screen.queryByText('견적서 회신')).not.toBeInTheDocument();
    expect(day('2026-12-29')).not.toHaveAccessibleName(/할 일/);
    expect(screen.getByText('내 업무 정리')).toBeInTheDocument();
  });

  it('completes a todo from the calendar, tells other widgets and rolls back on failure', async () => {
    const changed = vi.fn();
    window.addEventListener('s-erp:todos-changed', changed);
    mount();
    fireEvent.click(await screen.findByRole('checkbox', { name: '견적서 회신 완료' }));
    expect(screen.getByRole('checkbox', { name: '견적서 회신 완료' })).toBeChecked();
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/1/done', { done: true }));
    await waitFor(() => expect(changed).toHaveBeenCalled());
    window.removeEventListener('s-erp:todos-changed', changed);
    vi.mocked(apiPut).mockRejectedValue(new Error('저장 실패'));
    fireEvent.click(await screen.findByRole('checkbox', { name: '재고 확인 완료' }).catch(() => screen.getByRole('checkbox', { name: '견적서 회신 완료' })));
    expect(await screen.findByText('저장 실패')).toBeInTheDocument();
  });

  it('reads todos again when they change elsewhere', async () => {
    mount();
    await screen.findByText('견적서 회신');
    const before = get.mock.calls.filter(([path]) => String(path).includes('/todos/calendar')).length;
    act(() => { window.dispatchEvent(new CustomEvent('s-erp:todos-changed', { detail: {} })); });
    await waitFor(() => expect(get.mock.calls.filter(([path]) => String(path).includes('/todos/calendar')).length).toBe(before + 1));
  });
});
