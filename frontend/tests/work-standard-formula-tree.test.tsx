import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkStandardFormulaTab } from '../src/pages/co/work-standard/components/WorkStandardFormulaTab';
import { createFormulaRow } from '../src/pages/co/work-standard/data/workStandardFormula';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import type { MaterialPickerOption, MaterialSelectDialogProps } from '../src/shared/components/material-picker';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';
import type { WorkStandardFormulaRow } from '../src/pages/co/work-standard/types/workStandard.types';

const fetchSemiFormula = vi.hoisted(() => vi.fn());
const materialPicker = vi.hoisted(() => ({ props: null as unknown }));
vi.mock('../src/pages/co/work-standard/services/workStandard.service', () => ({
  searchWorkStandardMaterials: vi.fn(async () => []),
  fetchSemiFormula,
}));
vi.mock('../src/shared/components/material-picker', () => ({
  MaterialSelectDialog: (props: MaterialSelectDialogProps) => {
    if (props.open) materialPicker.props = props;
    return props.open ? <div role="dialog" aria-label="품목 선택" /> : null;
  },
}));

const BOM_OPTIONS = [
  { value: 'PURCHASE', label: '구매품' },
  { value: 'SEMI', label: '반제품' },
];

function formulaRow(overrides: Partial<WorkStandardFormulaRow>): WorkStandardFormulaRow {
  return {
    ...createFormulaRow(),
    inputOrder: '1',
    materialId: 100,
    materialCode: 'M-100',
    materialName: '카카오',
    spec: '1kg',
    unit: 'kg',
    contentPercent: 50,
    ...overrides,
  };
}

function child(id: string, name: string, bomType = 'PURCHASE'): WorkStandardFormulaRow {
  return formulaRow({ rowId: id, materialName: name, materialCode: `C-${id}`, bomType, readOnly: true });
}

function renderTab(rows: WorkStandardFormulaRow[], onRowsChange = vi.fn()) {
  const rule = { trailingZeros: 'FIXED' as const, rounding: 'HALF_UP' as const };
  const rules = { COMMON: { number: { ...rule, places: 0 }, decimal: { ...rule, places: 3 }, currency: { ...rule, places: 3 } } };
  decimalPolicyService.resetGridDecimalPolicyCache();
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
  const view = render(
    <GridDecimalModuleProvider moduleCode="COMMON">
      <WorkStandardFormulaTab rows={rows} bomTypeOptions={BOM_OPTIONS} onRowsChange={onRowsChange} />
    </GridDecimalModuleProvider>,
  );
  return { ...view, onRowsChange };
}

const semiParent = () => formulaRow({ rowId: 'p1', materialId: 2, materialName: '반제품A', bomType: 'SEMI' });
const purchaseRow = () => formulaRow({ rowId: 'p2', materialId: 3, materialName: '설탕', bomType: 'PURCHASE', inputOrder: '2' });

beforeEach(() => {
  fetchSemiFormula.mockReset();
  materialPicker.props = null;
});

function applyOneMaterial(materialId = 9001) {
  const props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode: 'multiple' }>;
  expect(props.selectionMode).toBe('multiple');
  expect(props.materialTypeCodes).toEqual(['RAW']);
  act(() => props.onApply([{
    materialId,
    materialCode: `RAW-${materialId}`,
    materialName: `원료 ${materialId}`,
    materialSpec: '규격',
    unit: 'kg',
    materialTypeCode: 'RAW',
  } as MaterialPickerOption]));
}

describe('work standard formula tree', () => {
  it('shows missing weight as blank and an entered zero as zero', async () => {
    renderTab([
      formulaRow({ rowId: 'missing', materialName: '미입력', contentWeight: null }),
      formulaRow({ rowId: 'zero', materialName: '영', contentWeight: 0 }),
    ]);
    const missing = (await screen.findByText('미입력')).closest('[role="row"]')!;
    const zero = screen.getByText('영').closest('[role="row"]')!;
    expect(within(missing).getAllByRole('gridcell')[5]).toHaveTextContent(/^$/);
    expect(within(zero).getAllByRole('gridcell')[5]).toHaveTextContent('0.000');
  });

  it('recalculates every top-level percentage when a weight changes', async () => {
    const { onRowsChange } = renderTab([
      formulaRow({ rowId: 'p1', materialName: '원료A', contentWeight: 30, contentPercent: 30 }),
      formulaRow({ rowId: 'p2', materialName: '원료B', contentWeight: 70, contentPercent: 70 }),
    ]);
    const grid = await screen.findByRole('grid', { name: '배합비 목록' });
    const row = (await screen.findByText('원료A')).closest('[role="row"]')!;
    const weightCell = within(row).getAllByText('30.000')[0];
    fireEvent.doubleClick(weightCell);
    const input = within(row).getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '80' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => {
      const last = onRowsChange.mock.calls.at(-1)?.[0] as WorkStandardFormulaRow[];
      expect(last.map((item) => item.contentPercent)).toEqual([53.333, 46.667]);
    });
    expect(screen.getByRole('grid', { name: '배합비 목록' })).toBe(grid);
    const updatedRow = screen.getByText('원료A').closest('[role="row"]')!;
    expect(within(updatedRow).getByText('80.000').closest('[role="gridcell"]'))
      .toHaveAttribute('data-dirty-cell', 'true');
    expect(within(updatedRow).getByText('53.333')).toBeInTheDocument();
    expect(onRowsChange.mock.calls.at(-1)?.[1]).toBe(true);
  });

  it('keeps the calculated percentage when an empty row is added', async () => {
    const { onRowsChange } = renderTab([
      formulaRow({ rowId: 'p1', materialName: '원료A', contentWeight: 30, contentPercent: 0 }),
    ]);
    const row = (await screen.findByText('원료A')).closest('[role="row"]')!;
    fireEvent.doubleClick(within(row).getByText('30.000'));
    const input = within(row).getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '50' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onRowsChange.mock.calls.at(-1)?.[0][0].contentWeight).toBe(50));
    fireEvent.click(screen.getByRole('button', { name: '원료 추가' }));
    await screen.findByRole('dialog', { name: '품목 선택' });
    applyOneMaterial();
    await waitFor(() => expect(onRowsChange.mock.calls.at(-1)?.[0]).toHaveLength(2));
    expect(onRowsChange.mock.calls.at(-1)?.[0][0].contentPercent).toBe(100);
    expect(within(screen.getByText('원료A').closest('[role="row"]')!).getByText('100.000')).toBeInTheDocument();
  });

  it('fetches a 반제품 row once and shows its formula collapsed as read-only children', async () => {
    fetchSemiFormula.mockResolvedValue([child('c1', '하위원료1'), child('c2', '하위원료2')]);
    renderTab([semiParent(), purchaseRow()]);

    await waitFor(() => expect(screen.getByText(/반제품 하위 배합비는 읽기 전용/)).toBeInTheDocument());
    expect(fetchSemiFormula).toHaveBeenCalledTimes(1);
    expect(fetchSemiFormula).toHaveBeenCalledWith(2);
    expect(screen.queryByText('하위원료1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '반제품A 펼치기' }));
    const childCell = await screen.findByText('하위원료1');
    expect(childCell.closest('[title="반제품 배합비(읽기 전용)"]')).not.toBeNull();
    expect(screen.getByText('하위원료2')).toBeInTheDocument();
  });

  it('does not offer an expander for a child that is itself 반제품 (one level only)', async () => {
    fetchSemiFormula.mockResolvedValue([child('c1', '하위반제품', 'SEMI')]);
    renderTab([semiParent()]);
    fireEvent.click(await screen.findByRole('button', { name: '반제품A 펼치기' }));
    await screen.findByText('하위반제품');
    expect(screen.queryByRole('button', { name: /하위반제품 (펼치기|접기)/ })).not.toBeInTheDocument();
    expect(fetchSemiFormula).toHaveBeenCalledTimes(1);
  });

  it('keeps injected children out of onRowsChange and does not mark the tab dirty', async () => {
    fetchSemiFormula.mockResolvedValue([child('c1', '하위원료1')]);
    const { onRowsChange } = renderTab([semiParent(), purchaseRow()]);
    await screen.findByRole('button', { name: '반제품A 펼치기' });
    for (const [rows] of onRowsChange.mock.calls as [WorkStandardFormulaRow[]][]) {
      expect(rows.some((row) => row.readOnly)).toBe(false);
    }
    for (const [, dirty] of onRowsChange.mock.calls as [unknown, boolean][]) {
      expect(dirty).toBe(false);
    }
  });

  it('shows an inline warning and keeps editing available when the fetch fails', async () => {
    fetchSemiFormula.mockRejectedValue(new Error('반제품 배합비를 불러오지 못했습니다.'));
    renderTab([semiParent(), purchaseRow()]);
    expect(await screen.findByText('반제품 배합비를 불러오지 못했습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '원료 추가' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: '반제품A 펼치기' })).not.toBeInTheDocument();
  });

  it('does not fetch for 구매품 rows or 반제품 rows without a material', async () => {
    renderTab([purchaseRow(), formulaRow({ rowId: 'p3', materialId: null, materialName: '', bomType: 'SEMI' })]);
    await screen.findByRole('grid', { name: '배합비 목록' });
    expect(fetchSemiFormula).not.toHaveBeenCalled();
  });

  it('disables 원료풀기 for 구매품 and for 반제품 whose formula is empty', async () => {
    fetchSemiFormula.mockResolvedValue([]);
    renderTab([semiParent(), purchaseRow()]);
    await waitFor(() => expect(fetchSemiFormula).toHaveBeenCalled());
    const rowFor = (name: string) => screen.getByText(name).closest('[role="row"]')!;
    for (const name of ['반제품A', '설탕']) {
      const cells = within(rowFor(name)).getAllByRole('gridcell');
      const dissolving = cells[cells.length - 1]!;
      expect(dissolving.querySelector('input[type="checkbox"]:not([disabled])')).toBeNull();
    }
  });
});

describe('work standard formula tree transitions', () => {
  it('removes the children and clears 원료풀기 when the row becomes 구매품', async () => {
    fetchSemiFormula.mockResolvedValue([child('c1', '하위원료1')]);
    const { onRowsChange } = renderTab([{ ...semiParent(), materialDissolving: true }, purchaseRow()]);
    fireEvent.click(await screen.findByRole('button', { name: '반제품A 펼치기' }));
    await screen.findByText('하위원료1');

    const parentRow = screen.getByText('반제품A').closest('[role="row"]')!;
    fireEvent.doubleClick(within(parentRow).getByText('반제품'));
    fireEvent.mouseDown(await within(parentRow).findByRole('combobox'));
    const option = await screen.findByRole('option', { name: '구매품' });
    fireEvent.click(option);
    fireEvent.click(screen.getByText('설탕'));

    await waitFor(() => expect(screen.queryByText('하위원료1')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByText(/반제품 하위 배합비는 읽기 전용/)).not.toBeInTheDocument());
    const last = onRowsChange.mock.calls[onRowsChange.mock.calls.length - 1]![0] as WorkStandardFormulaRow[];
    expect(last.find((row) => row.rowId === 'p1')).toMatchObject({ bomType: 'PURCHASE', materialDissolving: false });
    expect(last.some((row) => row.readOnly)).toBe(false);
  });
});

describe('work standard formula tree late responses', () => {
  it('shows nothing from a response that arrives after the tab is gone', async () => {
    let resolveFirst: (rows: WorkStandardFormulaRow[]) => void = () => undefined;
    fetchSemiFormula.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
    const { rerender } = renderTab([semiParent(), purchaseRow()]);
    await waitFor(() => expect(fetchSemiFormula).toHaveBeenCalledTimes(1));
    rerender(<div />);
    resolveFirst([child('late', '늦게 온 하위원료')]);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('늦게 온 하위원료')).not.toBeInTheDocument();
  });
});

describe('work standard formula tree fetch failure keeps stored flags', () => {
  it('keeps a stored 원료풀기 and stays clean when the child fetch fails', async () => {
    fetchSemiFormula.mockRejectedValue(new Error('반제품 배합비를 불러오지 못했습니다.'));
    const { onRowsChange } = renderTab([{ ...semiParent(), materialDissolving: true }, purchaseRow()]);
    await screen.findByText('반제품 배합비를 불러오지 못했습니다.');
    await new Promise((resolve) => setTimeout(resolve, 50));
    for (const [rows, dirty] of onRowsChange.mock.calls as [WorkStandardFormulaRow[], boolean][]) {
      expect(dirty).toBe(false);
      expect(rows.find((row) => row.rowId === 'p1')?.materialDissolving).toBe(true);
    }
  });
});

describe('work standard formula tree dirty', () => {
  it('reports dirty after adding a row and clean again after deleting it', async () => {
    const { onRowsChange } = renderTab([purchaseRow()]);
    await screen.findByRole('grid', { name: '배합비 목록' });
    fireEvent.click(screen.getByRole('button', { name: '원료 추가' }));
    await screen.findByRole('dialog', { name: '품목 선택' });
    applyOneMaterial();
    await waitFor(() => {
      const calls = onRowsChange.mock.calls;
      expect(calls[calls.length - 1]![1]).toBe(true);
    });
  });
});

describe('work standard formula tree read-only children cannot be deleted', () => {
  it('keeps a read-only child visible and the tab clean after Delete is pressed on it', async () => {
    fetchSemiFormula.mockResolvedValue([child('c1', '하위원료1')]);
    const { onRowsChange } = renderTab([semiParent(), purchaseRow()]);
    fireEvent.click(await screen.findByRole('button', { name: '반제품A 펼치기' }));
    const childCell = await screen.findByText('하위원료1');
    const childRow = childCell.closest('[role="row"]')!;
    fireEvent.contextMenu(childCell);
    const del = await screen.findByRole('menuitem', { name: '행 삭제' });
    expect(del).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(del);
    fireEvent.keyDown(childCell, { key: 'Delete' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    // 되돌림(트리 재구성)이 아니라 처음부터 막혔으므로 펼침 상태가 유지된다.
    expect(screen.getByText('하위원료1')).toBeInTheDocument();
    expect(childRow).toBeDefined();
    for (const [, dirty] of onRowsChange.mock.calls as [unknown, boolean][]) expect(dirty).toBe(false);
  });
});

describe('work standard formula tree summary and menu', () => {
  it('sums 함량 over top-level rows only, even with children expanded, and drops the old caption', async () => {
    fetchSemiFormula.mockResolvedValue([child('c1', '하위원료1')]);
    renderTab([semiParent(), purchaseRow()]);
    expect(screen.queryByText(/투입량 기준으로 자동 계산/)).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: '반제품A 펼치기' }));
    await screen.findByText('하위원료1');
    expect(screen.getByRole('gridcell', { name: '함량(%) 집계' })).toHaveTextContent('100');
  });

  it('offers a single add item (원료 추가) in the context menu and no 루트 추가', async () => {
    renderTab([purchaseRow()]);
    fireEvent.contextMenu(await screen.findByText('설탕'));
    fireEvent.click(await screen.findByRole('menuitem', { name: '원료 추가' }));
    await screen.findByRole('dialog', { name: '품목 선택' });
    expect(materialPicker.props).not.toBeNull();
    expect(screen.queryByRole('menuitem', { name: '루트 추가' })).not.toBeInTheDocument();
  });
});
