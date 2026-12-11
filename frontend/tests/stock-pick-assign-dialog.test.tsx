import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  StockLotAssignDialog,
  StockLotChip,
  StockPendingBanner,
  type StockLotOption,
} from '../src/shared/components/stock-pick';

const LOTS: StockLotOption[] = [
  { lotId: 1, lotNo: 'LOT241105', locationCode: 'A-01-02', availableQty: '70', expireDt: '2027-05-01', manufactureDt: null, receiptDt: '2026-11-05' },
  { lotId: 2, lotNo: 'LOT241201', locationCode: 'A-01-03', availableQty: '240', expireDt: '2027-06-10', manufactureDt: null, receiptDt: '2026-12-01' },
  { lotId: 3, lotNo: 'LOT250110', locationCode: 'A-02-01', availableQty: '120', expireDt: '2027-09-30', manufactureDt: null, receiptDt: '2026-12-05' },
];
const VALUE = [
  { locationCode: 'A-01-02', lotId: 1, qty: '70' },
  { locationCode: 'A-01-03', lotId: 2, qty: '50' },
];

function renderDialog(props: Partial<React.ComponentProps<typeof StockLotAssignDialog>> = {}) {
  const onApply = vi.fn();
  render(
    <StockLotAssignDialog
      open
      onClose={() => undefined}
      materialLabel="A-001 김치양념 10kg"
      warehouseName="본사 완제품창고"
      requiredQty="120"
      lots={LOTS}
      value={VALUE}
      onApply={onApply}
      {...props}
    />,
  );
  return onApply;
}

const input = (lotNo: string) => screen.getByLabelText(`${lotNo} 배정수량`) as HTMLInputElement;

describe('StockLotAssignDialog', () => {
  it('appliesOnlyWhenSumEqualsRequired', () => {
    const onApply = renderDialog();
    const apply = screen.getByRole('button', { name: '적용' });
    expect(apply).toBeEnabled();
    fireEvent.change(input('LOT241201'), { target: { value: '49.5' } });
    expect(apply).toBeDisabled();
    expect(screen.getByText(/부족 0\.5/)).toBeInTheDocument();
    fireEvent.change(input('LOT241201'), { target: { value: '50.5' } });
    expect(apply).toBeDisabled();
    expect(screen.getByText(/초과 0\.5/)).toBeInTheDocument();
    fireEvent.change(input('LOT241201'), { target: { value: '50' } });
    expect(apply).toBeEnabled();
    fireEvent.click(apply);
    expect(onApply).toHaveBeenCalledWith([
      { locationCode: 'A-01-02', lotId: 1, qty: '70' },
      { locationCode: 'A-01-03', lotId: 2, qty: '50' },
    ]);
  });

  it('sumsDecimalsExactly', () => {
    renderDialog({ requiredQty: '0.3', value: [], lots: [
      { ...LOTS[0], availableQty: '1' }, { ...LOTS[1], availableQty: '1' },
    ] });
    fireEvent.change(input('LOT241105'), { target: { value: '0.1' } });
    fireEvent.change(input('LOT241201'), { target: { value: '0.2' } });
    expect(screen.getByRole('button', { name: '적용' })).toBeEnabled();
  });

  it('clampsInputToAvailable', () => {
    renderDialog();
    fireEvent.change(input('LOT250110'), { target: { value: '999' } });
    expect(input('LOT250110').value).toBe('120');
    fireEvent.change(input('LOT250110'), { target: { value: 'abc' } });
    expect(input('LOT250110').value).toBe('120');
  });

  it('resetsToFefoSuggestion', () => {
    renderDialog({ value: [{ locationCode: 'A-02-01', lotId: 3, qty: '120' }] });
    expect(input('LOT250110').value).toBe('120');
    fireEvent.click(screen.getByRole('button', { name: /FEFO 자동 배정으로 되돌리기/ }));
    expect(input('LOT241105').value).toBe('70');
    expect(input('LOT241201').value).toBe('50');
    expect(input('LOT250110').value).toBe('0');
    expect(screen.getByRole('button', { name: '적용' })).toBeEnabled();
  });

  it('clampsInitialValueAboveAvailable', () => {
    renderDialog({ value: [{ locationCode: 'A-01-02', lotId: 1, qty: '100' }, { locationCode: 'A-01-03', lotId: 2, qty: '20' }] });
    expect(input('LOT241105').value).toBe('70');
    expect(screen.getByRole('button', { name: '적용' })).toBeDisabled();
    expect(screen.getByText(/부족 30/)).toBeInTheDocument();
  });

  it('treatsUnparseableAvailableAsZero', () => {
    renderDialog({
      lots: [{ ...LOTS[2], availableQty: 'abc' }],
      value: [{ locationCode: 'A-02-01', lotId: 3, qty: '120' }],
    });
    expect(input('LOT250110').value).toBe('0');
    expect(screen.getByRole('button', { name: '적용' })).toBeDisabled();
    fireEvent.change(input('LOT250110'), { target: { value: '5' } });
    expect(input('LOT250110').value).toBe('0');
  });

  it('readOnlyHidesApply', () => {
    renderDialog({ readOnly: true });
    expect(screen.queryByRole('button', { name: '적용' })).toBeNull();
    expect(screen.queryByRole('button', { name: /FEFO 자동 배정으로 되돌리기/ })).toBeNull();
    expect(screen.queryByLabelText('LOT241105 배정수량')).toBeNull();
    expect(screen.getByText('LOT241105')).toBeInTheDocument();
    expect(screen.queryByText('LOT250110')).toBeNull();
  });
});

describe('StockLotChip', () => {
  const alloc = VALUE;
  it('showsFefoCount', () => {
    render(<StockLotChip allocations={alloc} shortageQty="0" status="APPLIED" onClick={() => undefined} />);
    expect(screen.getByText('LOT 2개 · FEFO ✎')).toBeInTheDocument();
  });
  it('omitsFefoForManuallyAssignedRows', () => {
    render(<StockLotChip allocations={alloc} shortageQty="0" status="APPLIED" manual onClick={() => undefined} />);
    expect(screen.getByText('LOT 2개 ✎')).toBeInTheDocument();
  });
  it('showsPartialAssignmentWhenShortRowHasSomeLots', () => {
    render(<StockLotChip allocations={alloc} shortageQty="643" status="APPLIED" onClick={() => undefined} />);
    expect(screen.getByText('일부 배정 · 부족 643 ✎')).toBeInTheDocument();
    expect(screen.queryByText(/배정 불가/)).toBeNull();
  });
  it('showsPendingCall', () => {
    render(<StockLotChip allocations={[]} shortageQty="0" status="PENDING" onClick={() => undefined} />);
    expect(screen.getByText('⚠ 미처리 → LOT 배정하고 재고 처리 ✎')).toBeInTheDocument();
  });
  it('showsShortage', () => {
    render(<StockLotChip allocations={[]} shortageQty="20" status="NA" onClick={() => undefined} />);
    expect(screen.getByText('배정 불가 · 부족 20 ✎')).toBeInTheDocument();
  });
  it('readOnlyShowsMagnifier', () => {
    const onClick = vi.fn();
    render(<StockLotChip allocations={alloc} shortageQty="0" status="APPLIED" readOnly onClick={onClick} />);
    fireEvent.click(screen.getByText('LOT 2개 🔍'));
    expect(onClick).toHaveBeenCalled();
  });
});

describe('StockLotAssignDialog decimal display and actions', () => {
  const SERVER_LOTS: StockLotOption[] = [
    { ...LOTS[0], availableQty: '70.000000' },
    { ...LOTS[1], availableQty: '1.500000' },
    { ...LOTS[2], availableQty: '0.250000' },
  ];
  it('showsQuantitiesOnlyWithMeaningfulDecimalsUnderTheDefaultStockRule', () => {
    renderDialog({ lots: SERVER_LOTS, requiredQty: '71.750000',
      value: [{ locationCode: 'A-01-02', lotId: 1, qty: '70.000000' }, { locationCode: 'A-01-03', lotId: 2, qty: '1.500000' }] });
    const table = screen.getByRole('table', { name: 'LOT 배정 목록' });
    expect(within(table).getByText('70')).toBeInTheDocument();
    expect(within(table).getByText('1.5')).toBeInTheDocument();
    expect(within(table).getByText('0.25')).toBeInTheDocument();
    expect(input('LOT241105').value).toBe('70');
    expect(input('LOT241201').value).toBe('1.5');
    expect(screen.getByText(/출하수량/)).toHaveTextContent('출하수량 71.75 · 배정 합계 71.5 / 71.75');
    expect(screen.getByRole('status')).toHaveTextContent('부족 0.25');
  });
  it('keepsTypedValueWhileEditingAndTidiesOnBlur', () => {
    const onApply = renderDialog();
    fireEvent.change(input('LOT241201'), { target: { value: '50.' } });
    expect(input('LOT241201').value).toBe('50.');
    fireEvent.change(input('LOT241201'), { target: { value: '50.0' } });
    expect(input('LOT241201').value).toBe('50.0');
    fireEvent.blur(input('LOT241201'));
    expect(input('LOT241201').value).toBe('50');
    fireEvent.click(screen.getByRole('button', { name: '적용' }));
    expect(onApply).toHaveBeenCalledWith([
      { locationCode: 'A-01-02', lotId: 1, qty: '70' }, { locationCode: 'A-01-03', lotId: 2, qty: '50' },
    ]);
  });
  it('followsTheStockPolicyPlacesForInputAndFixedDisplay', () => {
    renderDialog({ decimalRule: { places: 2, trailingZeros: 'FIXED', rounding: 'HALF_UP' } });
    fireEvent.change(input('LOT241201'), { target: { value: '49.123' } });
    expect(input('LOT241201').value).toBe('50.00');
    fireEvent.change(input('LOT241201'), { target: { value: '49.12' } });
    expect(input('LOT241201').value).toBe('49.12');
    const table = screen.getByRole('table', { name: 'LOT 배정 목록' });
    expect(within(table).getByText('240.00')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('부족 0.88');
  });
  it('limitsInputToTheShorterOfStockAndBusinessPlaces', () => {
    renderDialog({ inputPlaces: 0 });
    fireEvent.change(input('LOT241201'), { target: { value: '49.5' } });
    expect(input('LOT241201').value).toBe('50');
    fireEvent.change(input('LOT241201'), { target: { value: '49' } });
    expect(input('LOT241201').value).toBe('49');
  });
  it('fefoResetRoundsDownToTheInputPlacesAndCarriesTheRemainder', () => {
    const lots = [{ ...LOTS[0], availableQty: '1.5' }, { ...LOTS[1], availableQty: '2.7' }];
    renderDialog({ inputPlaces: 0, lots, requiredQty: '3', value: [] });
    fireEvent.click(screen.getByRole('button', { name: /FEFO 자동 배정으로 되돌리기/ }));
    expect(input('LOT241105').value).toBe('1');
    expect(input('LOT241201').value).toBe('2');
    expect(screen.getByRole('button', { name: '적용' })).toBeEnabled();
  });
  it('limitsEachLotToItsAvailableRoundedDownToTheInputPlaces', () => {
    const lots = [{ ...LOTS[0], availableQty: '1.5' }, { ...LOTS[1], availableQty: '2.7' }];
    renderDialog({ inputPlaces: 0, lots, requiredQty: '3', value: [{ locationCode: 'A-01-02', lotId: 1, qty: '1.5' }] });
    expect(input('LOT241105').value).toBe('1');
    fireEvent.change(input('LOT241201'), { target: { value: '3' } });
    expect(input('LOT241201').value).toBe('2');
  });
  it('explainsAShortageLeftByRoundingToTheInputPlaces', () => {
    const lots = [{ ...LOTS[0], availableQty: '1.5' }, { ...LOTS[1], availableQty: '2.7' }];
    renderDialog({ inputPlaces: 0, lots, requiredQty: '4', value: [] });
    fireEvent.click(screen.getByRole('button', { name: /FEFO 자동 배정으로 되돌리기/ }));
    expect(screen.getByRole('status')).toHaveTextContent('소수 0자리 단위로 나눌 수 없는 잔량이 있어 1 부족합니다.');
    expect(screen.getByRole('button', { name: '적용' })).toBeDisabled();
  });
  it('doesNotMentionRoundingWhenStockIsSimplyShort', () => {
    renderDialog({ requiredQty: '500', value: [] });
    expect(screen.getByRole('status')).not.toHaveTextContent('나눌 수 없는 잔량');
  });
  it('refillsInputsFromValueWhenResetKeyChangesWhileOpen', () => {
    const base = { open: true, onClose: () => undefined, materialLabel: 'A', warehouseName: 'W', requiredQty: '120', lots: LOTS, onApply: vi.fn() };
    const { rerender } = render(<StockLotAssignDialog {...base} value={VALUE} resetKey="1|ready" />);
    fireEvent.change(input('LOT241201'), { target: { value: '10' } });
    rerender(<StockLotAssignDialog {...base} value={VALUE} resetKey="1|ready" />);
    expect(input('LOT241201').value).toBe('10');
    rerender(<StockLotAssignDialog {...base} value={[{ locationCode: 'A-02-01', lotId: 3, qty: '120' }]} resetKey="2|ready" />);
    expect(input('LOT250110').value).toBe('120');
    expect(input('LOT241201').value).toBe('');
  });
  it('placesApplyBeforeCloseAndShowsOnlyCloseWhenReadOnly', () => {
    renderDialog();
    const footer = screen.getByTestId('common-dialog-actions');
    expect(within(footer).getAllByRole('button').map((button) => button.textContent)).toEqual(['적용', '닫기']);
  });
  it('hidesReceiptDateColumnOnlyInReadOnlyBecauseSavedLotsHaveNone', () => {
    const { unmount } = render(<StockLotAssignDialog open onClose={() => undefined} materialLabel="A" warehouseName="W" requiredQty="120" lots={LOTS} value={VALUE} onApply={() => undefined} />);
    expect(screen.getByRole('columnheader', { name: '입고일' })).toBeInTheDocument();
    unmount();
    renderDialog({ readOnly: true });
    expect(screen.queryByRole('columnheader', { name: '입고일' })).not.toBeInTheDocument();
  });
  it('showsOnlyCloseInReadOnlyFooter', () => {
    renderDialog({ readOnly: true });
    const footer = screen.getByTestId('common-dialog-actions');
    expect(within(footer).getAllByRole('button').map((button) => button.textContent)).toEqual(['닫기']);
  });
  it('formatsChipShortageWithTheStockRule', () => {
    render(<StockLotChip allocations={[]} shortageQty="20.500000" status="APPLIED" onClick={() => undefined} />);
    expect(screen.getByText('배정 불가 · 부족 20.5 ✎')).toBeInTheDocument();
  });
});

describe('StockLotAssignDialog thousands separator', () => {
  it('groupsQuantitiesOfOneThousandOrMoreInSummaryAndLotTable', () => {
    const big: StockLotOption[] = [
      { lotId: 1, lotNo: 'BIGLOT1', locationCode: 'A-01', availableQty: '1234.5', expireDt: '2027-05-01', manufactureDt: null, receiptDt: '2026-11-05' },
      { lotId: 2, lotNo: 'BIGLOT2', locationCode: 'A-02', availableQty: '2000', expireDt: '2027-06-01', manufactureDt: null, receiptDt: '2026-11-06' },
    ];
    renderDialog({ lots: big, requiredQty: '1500.5', value: [{ locationCode: 'A-01', lotId: 1, qty: '1234.5' }, { locationCode: 'A-02', lotId: 2, qty: '266' }] });
    expect(screen.getAllByText('1,500.5').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1,234.5').length).toBeGreaterThan(0);
    expect(screen.getByText('2,000')).toBeInTheDocument();
    // 입력칸은 편집을 위해 구분 기호 없는 정확 소수로 보여 준다(표시 셀만 천 단위 구분).
    expect(input('BIGLOT1').value).toBe('1234.5');
  });
});

describe('StockPendingBanner', () => {
  it('rendersCountAndProcessButton', () => {
    const onProcess = vi.fn();
    render(<StockPendingBanner count={2} onProcess={onProcess} />);
    expect(screen.getByText(/재고 미처리 품목 2건/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '재고 처리하기' }));
    expect(onProcess).toHaveBeenCalled();
  });
  it('hidesWhenNoPending', () => {
    const { container } = render(<StockPendingBanner count={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});
