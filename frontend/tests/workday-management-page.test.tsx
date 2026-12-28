import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { WorkdayManagementPage } from '../src/pages/co/master/workday/WorkdayManagementPage';
import type { WorkdayItem } from '../src/pages/co/master/workday/types/workday.types';

const mocks = vi.hoisted(() => ({
  listWorkdays: vi.fn(), listWeeks: vi.fn(), saveWorkdays: vi.fn(), generateWorkdays: vi.fn(),
  refreshHolidays: vi.fn(), fetchWorkdayTypeNames: vi.fn(),
}));

vi.mock('../src/pages/co/master/workday/services/workday.service', () => mocks);

function year(value: number): WorkdayItem[] {
  return ['01-01', '01-02', '01-04', '01-05', '02-01'].map((day) => ({
    workdayDate: `${value}-${day}`,
    dayType: day === '01-01' ? 'PUBLIC_HOLIDAY' as const : day === '01-02' ? 'COMPANY_HOLIDAY' as const : 'WORK' as const,
    dayName: day === '01-01' ? '1월1일' : '', memo: '', source: day === '01-01' ? 'API' as const : 'PATTERN' as const,
  }));
}

const PROPS = {
  selectedModule: { id: 'co', name: '기준정보', icon: null, tree: [], menus: [] },
  currentMenuName: '업무일관리',
  content: { title: '업무일관리', description: '휴무일과 영업일을 지정합니다.', cards: [], items: [] },
  selectedMenuPermissions: { read: true, create: true, update: true, delete: false, excel: false },
};

function setup(props: Partial<typeof PROPS> = {}) {
  render(<NotificationProvider><WorkdayManagementPage {...PROPS} {...props} /></NotificationProvider>);
}

const button = (name: string) => screen.getByRole('button', { name });
const dayButton = (date: string) => screen.findByRole('button', { name: new RegExp(`^${date} `) });

async function changeType(date: string, typeName: string) {
  fireEvent.click(await dayButton(date));
  const dialog = await screen.findByRole('dialog');
  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: '유형' }));
  fireEvent.click(await screen.findByRole('option', { name: typeName }));
  fireEvent.click(within(dialog).getByRole('button', { name: '확인' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 0, 15));
  vi.clearAllMocks();
  mocks.listWorkdays.mockImplementation(async (value: number) => year(value));
  mocks.listWeeks.mockResolvedValue([{ year: 2027, week: 1, fromDate: '2027-01-04', toDate: '2027-01-10' }]);
  mocks.saveWorkdays.mockResolvedValue(undefined);
  mocks.generateWorkdays.mockResolvedValue(undefined);
  mocks.refreshHolidays.mockResolvedValue(3);
  mocks.fetchWorkdayTypeNames.mockResolvedValue({});
});
afterEach(() => vi.useRealTimers());

describe('WorkdayManagementPage', () => {
  it('shows the month with week number, summary and holiday list', async () => {
    setup();
    expect(await dayButton('2027-01-01')).toHaveTextContent('1월1일');
    expect(await dayButton('2027-01-04')).toHaveTextContent('W1');
    expect(screen.getByText('영업일 2일 / 휴무일 2일')).toBeInTheDocument();
  });

  it('lists holidays in the side panel with date, weekday, name, kind and a color legend', async () => {
    setup();
    await dayButton('2027-01-01');
    const panel = screen.getByRole('complementary', { name: '2027년 1월 요약' });
    expect(within(panel).getByText('1/1 (금) 1월1일')).toBeInTheDocument();
    expect(within(panel).getByText('공휴일')).toBeInTheDocument();
    for (const legend of ['공휴일/대체휴일/지정 휴무', '정기 휴무', '특근']) {
      expect(within(within(panel).getByRole('list', { name: '범례' })).getByText(legend)).toBeInTheDocument();
    }
  });

  it('keeps edits local until saved and sends only changed dates, also after moving months', async () => {
    setup();
    await changeType('2027-01-05', '휴무일');
    expect(mocks.saveWorkdays).not.toHaveBeenCalled();
    fireEvent.click(button('다음 달'));
    await dayButton('2027-02-01');
    fireEvent.click(button('저장'));
    await waitFor(() => expect(mocks.saveWorkdays).toHaveBeenCalledWith(
      [expect.objectContaining({ workdayDate: '2027-01-05', dayType: 'COMPANY_HOLIDAY', source: 'MANUAL' })]));
    expect(await screen.findByText('업무일이 저장되었습니다.')).toBeInTheDocument();
  });

  it('keeps changes and shows the error when saving fails', async () => {
    mocks.saveWorkdays.mockRejectedValue(new Error('저장 권한이 없습니다.'));
    setup();
    await changeType('2027-01-05', '휴무일');
    fireEvent.click(button('저장'));
    expect(await screen.findByText('저장 권한이 없습니다.')).toBeInTheDocument();
    expect(button('저장')).toBeEnabled();
  });

  it('warns before leaving with unsaved changes', async () => {
    setup();
    await changeType('2027-01-05', '휴무일');
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('hides write buttons without permission', async () => {
    setup({ selectedMenuPermissions: { read: true, create: false, update: false, delete: false, excel: false } });
    await dayButton('2027-01-01');
    for (const name of ['업무일 생성', '공휴일 다시 반영', '저장']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('offers generation for a year without data', async () => {
    mocks.listWorkdays.mockResolvedValue([]);
    setup();
    expect(await screen.findByText('2027년 업무일이 아직 없습니다.')).toBeInTheDocument();
    expect(button('2027년 업무일 생성')).toBeEnabled();
    expect(button('공휴일 다시 반영')).toBeDisabled();
  });

  it('generates with weekend and holiday defaults, overwriting existing data', async () => {
    setup();
    await dayButton('2027-01-01');
    fireEvent.click(button('업무일 생성'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('checkbox', { name: '토' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: '월' })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: '법정 공휴일 반영' })).toBeChecked();
    expect(within(dialog).getByText(/직접 수정한 날짜와 메모도 초기화됩니다/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '생성' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '업무일 초기화' });
    expect(within(confirmDialog).getByText(/직접 수정한 날짜와 메모가 모두 초기화됩니다/)).toBeInTheDocument();
    expect(mocks.generateWorkdays).not.toHaveBeenCalled();
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '초기화 후 생성' }));
    await waitFor(() => expect(mocks.generateWorkdays).toHaveBeenCalledWith(
      { year: 2027, weeklyOffDays: [0, 6], includePublicHolidays: true, overwrite: true }));
    expect(await screen.findByText('2027년 업무일이 생성되었습니다.')).toBeInTheDocument();
  });

  it('does not reset an existing year when the confirmation is cancelled', async () => {
    setup();
    await dayButton('2027-01-01');
    fireEvent.click(button('업무일 생성'));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '생성' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '업무일 초기화' });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '업무일 초기화' })).not.toBeInTheDocument());
    expect(mocks.generateWorkdays).not.toHaveBeenCalled();
  });

  it('keeps the generate dialog open with the error', async () => {
    mocks.generateWorkdays.mockRejectedValue(new Error('공휴일 정보를 가져오지 못했습니다.'));
    setup();
    await dayButton('2027-01-01');
    fireEvent.click(button('업무일 생성'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '생성' }));
    fireEvent.click(await screen.findByRole('button', { name: '초기화 후 생성' }));
    expect(await within(dialog).findByText('공휴일 정보를 가져오지 못했습니다.')).toBeInTheDocument();
  });

  it.each([[3, '3건을 반영했습니다'], [0, '새로 반영할 공휴일이 없습니다']])(
    'refreshes holidays after confirmation (%i)', async (count, message) => {
      mocks.refreshHolidays.mockResolvedValue(count);
      setup();
      await dayButton('2027-01-01');
      fireEvent.click(button('공휴일 다시 반영'));
      expect(mocks.refreshHolidays).not.toHaveBeenCalled();
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '반영' }));
      await waitFor(() => expect(mocks.refreshHolidays).toHaveBeenCalledWith(2027));
      expect(await screen.findByText(message)).toBeInTheDocument();
    });

  it('blocks holiday refresh while the year has unsaved changes', async () => {
    setup();
    await changeType('2027-01-05', '휴무일');
    expect(button('공휴일 다시 반영')).toBeDisabled();
  });

  it('shows the year moved to while a holiday refresh was still running', async () => {
    vi.setSystemTime(new Date(2026, 11, 15));
    let finish: (count: number) => void = () => {};
    mocks.refreshHolidays.mockReturnValue(new Promise<number>((resolve) => { finish = resolve; }));
    setup();
    await screen.findByRole('heading', { name: '2026년 12월' });
    await waitFor(() => expect(button('공휴일 다시 반영')).toBeEnabled());
    fireEvent.click(button('공휴일 다시 반영'));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '반영' }));
    await waitFor(() => expect(mocks.refreshHolidays).toHaveBeenCalledWith(2026));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(button('다음 달'));
    await dayButton('2027-01-01');
    finish(1);
    expect(await screen.findByText('1건을 반영했습니다')).toBeInTheDocument();
    expect(await dayButton('2027-01-01')).toBeInTheDocument();
  });

  it('does not generate over unsaved changes of the chosen year', async () => {
    setup();
    await changeType('2027-01-05', '휴무일');
    fireEvent.click(button('업무일 생성'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/저장하지 않은 변경이 있습니다/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '생성' })).toBeDisabled();
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: '연도' }));
    fireEvent.click(await screen.findByRole('option', { name: '2028년' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: '생성' })).toBeEnabled());
  });
});
