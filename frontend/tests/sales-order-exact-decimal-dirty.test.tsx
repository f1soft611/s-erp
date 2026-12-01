import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { F1Grid, type F1GridRef } from '../src/shared/components/f1-grid';
import {
  createSalesOrderDetailColumns,
  type SalesOrderDetailRow,
} from '../src/pages/sales/order/create/data/salesOrderDetail';

const rule = { places: 0, rounding: 'HALF_UP', trailingZeros: 'AUTO' } as const;

function renderOrder(vatAmount = '1.000000', totalAmount = '15.000000') {
  const row: SalesOrderDetailRow = {
    rowId: 'line-1',
    materialId: 1,
    materialCode: '000007',
    materialName: '품목',
    orderQty: '11.000000',
    unitPrice: '1.234000',
    supplyAmount: '14.000000',
    vatAmount,
    totalAmount,
    deliveryDt: '',
    shippedQty: '0',
    lineStatus: '대기',
  };
  const ref = createRef<F1GridRef<SalesOrderDetailRow>>();
  const columns = createSalesOrderDetailColumns(() => undefined, false, [], undefined, rule)
    .filter((column) => ['orderQty', 'unitPrice', 'supplyAmount', 'vatAmount', 'totalAmount'].includes(String(column.field)))
    .map((column) => ({
      ...column,
      decimalPlaces: column.field === 'unitPrice' ? 3 : 0,
      trailingZeros: 'AUTO' as const,
    }));
  render(<F1Grid ref={ref} rowKey="rowId" rows={[row]} columns={columns} />);
  return { ref, row };
}

function commitCell(name: string, value?: string) {
  fireEvent.doubleClick(screen.getByRole('gridcell', { name }));
  const editor = document.querySelector('input.MuiInputBase-input') as HTMLInputElement;
  if (value !== undefined) fireEvent.change(editor, { target: { value } });
  fireEvent.keyDown(editor, { key: 'Enter' });
}

describe('수주 정밀 소수 셀 변경 표시', () => {
  it.each(['11', '1.234'])('값이 그대로인 %s 편집은 연동 금액과 dirty 상태를 바꾸지 않는다', (cell) => {
    const { ref, row } = renderOrder();
    commitCell(cell);
    expect(ref.current?.getActiveRows()).toEqual([row]);
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
    expect(document.querySelector('[data-dirty-cell="true"]')).toBeNull();
    expect(screen.getByRole('gridcell', { name: '14' })).toBeVisible();
  });

  it('값이 그대로인 수량 편집은 수동 부가세를 보존한다', () => {
    const { ref, row } = renderOrder('2.000000', '16.000000');
    commitCell('11');
    expect(ref.current?.getActiveRows()).toEqual([row]);
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
  });

  it('수량을 실제로 변경하면 정책에 따라 금액을 다시 계산한다', () => {
    const { ref } = renderOrder();
    commitCell('11', '12');
    expect(ref.current?.getActiveRows()[0]).toMatchObject({
      orderQty: '12',
      supplyAmount: '15',
      vatAmount: '2',
      totalAmount: '17',
    });
    expect(ref.current?.getChanges().updatedRows).toHaveLength(1);
  });

  it.each([
    ['11', '12', '12', '11'],
    ['1.234', '1.5', '1.5', '1.234'],
  ])('변경한 %s을 원래 숫자로 되돌리면 계산 필드의 dirty도 해제한다', (original, changed, changedCell, restored) => {
    const { ref, row } = renderOrder();
    commitCell(original, changed);
    expect(ref.current?.getChanges().updatedRows).toHaveLength(1);
    commitCell(changedCell, restored);
    expect(ref.current?.getActiveRows()).toEqual([row]);
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
    expect(document.querySelector('[data-dirty-cell="true"]')).toBeNull();
  });

  it('입력을 되돌려도 실제로 달라진 수동 부가세는 dirty로 유지한다', () => {
    const { ref } = renderOrder('2.000000', '16.000000');
    commitCell('11', '12');
    commitCell('12', '11');
    expect(ref.current?.getActiveRows()[0]).toMatchObject({
      orderQty: '11.000000',
      supplyAmount: '14.000000',
      vatAmount: '1',
      totalAmount: '15',
    });
    expect(ref.current?.getChanges().updatedRows).toHaveLength(1);
  });
});
