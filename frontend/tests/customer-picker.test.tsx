import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerPickerDialog } from '../src/shared/components/customer-picker';
import type {
  CustomerPickerKind1Option,
  CustomerPickerRow,
} from '../src/shared/components/customer-picker/customerPicker.types';

const mocks = vi.hoisted(() => ({ fetchPickerCustomers: vi.fn(), fetchPickerKind1Options: vi.fn() }));
vi.mock('../src/shared/components/customer-picker/customerPicker.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/components/customer-picker/customerPicker.service')>()),
  fetchPickerCustomers: mocks.fetchPickerCustomers,
  fetchPickerKind1Options: mocks.fetchPickerKind1Options,
}));

function customer(overrides: Partial<CustomerPickerRow> = {}): CustomerPickerRow {
  return {
    customerId: 1, customerCode: '000004', customerName: '(주)동방엠엔에스', custNameAbbr: '동방엠엔에스',
    businessNo: '303-86-00771', presidentName: '제정완', businessKind1: 7, businessKind1Name: '매출처',
    businessKind2: 14, businessKind2Name: '국내매출', ...overrides,
  };
}

const ROWS = [
  customer(),
  customer({ customerId: 2, customerCode: '000123', customerName: '(주)아워홈-용인', custNameAbbr: '아워홈-용인', businessNo: '142-85-01275', presidentName: '이승우' }),
  customer({ customerId: 3, customerCode: '000200', customerName: '에프원소프트', custNameAbbr: '에프원', businessNo: '111-11-11111', presidentName: '박전기', businessKind1: 6, businessKind1Name: '매입처', businessKind2: 11, businessKind2Name: '구매' }),
];

const KIND1: CustomerPickerKind1Option[] = [
  { id: 4, name: '본사', systemCode: 'HQ' },
  { id: 6, name: '매입처', systemCode: 'PURCHASE' },
  { id: 7, name: '매출처', systemCode: 'SALES' },
  { id: 9, name: '은행', systemCode: null },
];

type Filters = { keyword: string; businessKind1: number | null; businessKind1SystemCode: string | null };

describe('거래처 선택 도움창', () => {
  const onChange = vi.fn();
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchPickerKind1Options.mockResolvedValue(KIND1);
    mocks.fetchPickerCustomers.mockImplementation(async (filters: Filters) => {
      const code = filters.businessKind1SystemCode == null
        ? null
        : KIND1.find((option) => option.systemCode === filters.businessKind1SystemCode)?.id ?? null;
      const kind1 = filters.businessKind1 ?? code;
      const byKind = kind1 == null ? ROWS : ROWS.filter((row) => row.businessKind1 === kind1);
      return filters.keyword ? byKind.filter((row) => row.customerName.includes(filters.keyword)) : byKind;
    });
  });

  async function open(props: Partial<React.ComponentProps<typeof CustomerPickerDialog>> = {}) {
    render(<CustomerPickerDialog open onClose={onClose} onChange={onChange} {...props} />);
    await waitFor(() => expect(mocks.fetchPickerCustomers).toHaveBeenCalled());
    await waitFor(() => expect(mocks.fetchPickerKind1Options).toHaveBeenCalled());
  }

  const list = () => within(screen.getByRole('grid', { name: '거래처 목록' }));
  /** 첫 렌더가 느릴 수 있어 넉넉히 기다린다. */
  const cell = (name: string) => list().findByRole('gridcell', { name }, { timeout: 4000 });
  const kind1Select = () => screen.getByRole('combobox', { name: '분류1' });
  const lastFilters = () => mocks.fetchPickerCustomers.mock.calls.at(-1)?.[0] as Filters;

  it('열면 전체 거래처를 조회하고 5열(No 포함 6칸) 그리드를 보여 준다', async () => {
    await open();
    expect(screen.getByRole('dialog', { name: '거래처 선택' })).toBeInTheDocument();
    expect(mocks.fetchPickerCustomers).toHaveBeenCalledWith(
      { keyword: '', businessKind1: null, businessKind1SystemCode: null }, expect.anything());
    for (const header of ['No', '거래처코드', '거래처명', '거래처약어', '사업자번호', '대표자명']) {
      expect(await list().findByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    for (const name of ['(주)동방엠엔에스', '동방엠엔에스', '303-86-00771', '제정완', '000004']) {
      expect(await cell(name)).toBeInTheDocument();
    }
    expect(screen.getByLabelText('통합검색')).toHaveValue('');
  });

  it('keyword 파라미터를 통합검색칸에 채우고 처음부터 그 조건으로 조회한다', async () => {
    await open({ keyword: '소프트' });
    expect(screen.getByLabelText('통합검색')).toHaveValue('소프트');
    expect(mocks.fetchPickerCustomers.mock.calls[0][0]).toEqual(
      { keyword: '소프트', businessKind1: null, businessKind1SystemCode: null });
    expect(await cell('에프원소프트')).toBeInTheDocument();
    expect(list().queryByRole('gridcell', { name: '(주)동방엠엔에스' })).toBeNull();
  });

  it('businessKind1 ID 파라미터로 열면 그 분류1로 조회하고 선택칸에 이름을 보여 준다', async () => {
    await open({ businessKind1: 6 });
    expect(mocks.fetchPickerCustomers.mock.calls[0][0]).toEqual({ keyword: '', businessKind1: 6, businessKind1SystemCode: null });
    await waitFor(() => expect(kind1Select()).toHaveTextContent('매입처'));
    expect(await cell('에프원소프트')).toBeInTheDocument();
    expect(list().queryByRole('gridcell', { name: '(주)아워홈-용인' })).toBeNull();
  });

  it('businessKind1SystemCode로 열면 코드로 조회하고 선택칸에 해당 분류1을 보여 준다', async () => {
    await open({ businessKind1SystemCode: 'sales' });
    expect(mocks.fetchPickerCustomers.mock.calls[0][0]).toEqual({ keyword: '', businessKind1: null, businessKind1SystemCode: 'SALES' });
    await waitFor(() => expect(kind1Select()).toHaveTextContent('매출처'));
  });

  it('ID와 시스템 코드가 함께 오면 ID가 우선이다', async () => {
    await open({ businessKind1: 7, businessKind1SystemCode: 'PURCHASE' });
    expect(mocks.fetchPickerCustomers.mock.calls[0][0]).toEqual({ keyword: '', businessKind1: 7, businessKind1SystemCode: null });
  });

  it('null이나 빈 값이면 분류1 전체로 연다', async () => {
    await open({ businessKind1: null, businessKind1SystemCode: '  ' });
    expect(mocks.fetchPickerCustomers.mock.calls[0][0]).toEqual({ keyword: '', businessKind1: null, businessKind1SystemCode: null });
    expect(kind1Select()).toHaveTextContent('전체');
  });

  it('분류1을 바꾸면 바로 다시 조회하고 통합검색어는 유지한다', async () => {
    await open({ keyword: '에프' });
    fireEvent.mouseDown(kind1Select());
    fireEvent.click(await screen.findByRole('option', { name: '매출처' }));
    await waitFor(() => expect(lastFilters()).toEqual({ keyword: '에프', businessKind1: 7, businessKind1SystemCode: null }));
    expect(await list().findByText('데이터가 없습니다')).toBeInTheDocument();
  });

  it('분류1 초기화 버튼으로 전체 조회로 되돌린다', async () => {
    await open({ businessKind1: 6 });
    await waitFor(() => expect(kind1Select()).toHaveTextContent('매입처'));
    fireEvent.click(screen.getByRole('button', { name: '분류1 초기화' }));
    await waitFor(() => expect(lastFilters()).toEqual({ keyword: '', businessKind1: null, businessKind1SystemCode: null }));
    expect(kind1Select()).toHaveTextContent('전체');
    expect(screen.queryByRole('button', { name: '분류1 초기화' })).toBeNull();
    expect(await cell('(주)아워홈-용인')).toBeInTheDocument();
  });

  it('통합검색어를 검색 버튼으로 적용하고 앞뒤 공백은 지운다(분류1은 유지)', async () => {
    await open({ businessKind1: 7 });
    fireEvent.change(screen.getByLabelText('통합검색'), { target: { value: ' 아워홈 ' } });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(lastFilters()).toEqual({ keyword: '아워홈', businessKind1: 7, businessKind1SystemCode: null }));
    expect(await cell('(주)아워홈-용인')).toBeInTheDocument();
    expect(list().queryByRole('gridcell', { name: '(주)동방엠엔에스' })).toBeNull();
  });

  it('행을 더블클릭하면 거래처 정보를 한 번 돌려주고 닫는다', async () => {
    await open();
    fireEvent.doubleClick(await cell('(주)아워홈-용인'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(ROWS[1]);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.doubleClick(await cell('(주)동방엠엔에스'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('행을 선택하고 Enter를 눌러도 적용된다', async () => {
    await open();
    fireEvent.click(await cell('에프원소프트'));
    fireEvent.keyDown(await cell('에프원소프트'), { key: 'Enter' });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(ROWS[2]));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('onClear를 주면 선택 해제와 취소 버튼이 생기고 해제하면 닫는다', async () => {
    const onClear = vi.fn();
    await open({ onClear });
    fireEvent.click(screen.getByRole('button', { name: '선택 해제' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('onClear가 없으면 선택 해제 버튼을 보여 주지 않는다', async () => {
    await open();
    expect(screen.queryByRole('button', { name: '선택 해제' })).toBeNull();
  });

  it('거래처 조회가 실패하면 창 안에 오류를 보여 준다', async () => {
    mocks.fetchPickerCustomers.mockRejectedValueOnce(new Error('조회 실패'));
    render(<CustomerPickerDialog open onClose={onClose} onChange={onChange} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('조회 실패');
  });

  it('분류1 목록 조회가 실패해도 거래처 목록은 조회하고 오류를 보여 준다', async () => {
    mocks.fetchPickerKind1Options.mockRejectedValueOnce(new Error('분류1 실패'));
    render(<CustomerPickerDialog open onClose={onClose} onChange={onChange} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('분류1 실패');
    expect(await cell('(주)동방엠엔에스')).toBeInTheDocument();
  });

  it('1,000건에 닿으면 좁혀 달라는 안내를 보여 준다', async () => {
    mocks.fetchPickerCustomers.mockResolvedValueOnce(
      Array.from({ length: 1000 }, (_, index) => customer({ customerId: index + 1, customerCode: String(index + 1).padStart(6, '0') })));
    render(<CustomerPickerDialog open onClose={onClose} onChange={onChange} />);
    expect(await screen.findByText('상위 1,000건만 표시합니다. 검색어나 분류1로 좁혀 주세요.')).toBeInTheDocument();
  });

  it('다시 열면 검색어와 분류1을 파라미터 값으로 되돌린다', async () => {
    const view = render(<CustomerPickerDialog open onClose={onClose} onChange={onChange} keyword="소프트" businessKind1={6} />);
    await waitFor(() => expect(kind1Select()).toHaveTextContent('매입처'));
    fireEvent.change(screen.getByLabelText('통합검색'), { target: { value: '바뀐 검색어' } });
    fireEvent.click(screen.getByRole('button', { name: '분류1 초기화' }));
    view.rerender(<CustomerPickerDialog open={false} onClose={onClose} onChange={onChange} keyword="소프트" businessKind1={6} />);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    view.rerender(<CustomerPickerDialog open onClose={onClose} onChange={onChange} keyword="소프트" businessKind1={6} />);
    expect(await screen.findByLabelText('통합검색')).toHaveValue('소프트');
    await waitFor(() => expect(kind1Select()).toHaveTextContent('매입처'));
  });
});
