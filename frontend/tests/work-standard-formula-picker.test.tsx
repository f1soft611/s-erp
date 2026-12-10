import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkStandardFormulaTab } from '../src/pages/co/work-standard/components/WorkStandardFormulaTab';
import { SAMPLE_WORK_STANDARDS } from '../src/pages/co/work-standard/data/workStandard.data';
import { createFormulaColumns, createFormulaRow, toFormulaMaterialPatch } from '../src/pages/co/work-standard/data/workStandardFormula';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';

vi.mock('../src/pages/co/work-standard/services/workStandard.service', () => ({
  searchWorkStandardMaterials: vi.fn(async () => [{
    id: 9001,
    code: 'OWNED-9001',
    name: 'Owned test material',
    details: [
      { label: '품목규격', value: 'Owned spec' },
      { label: '단위', value: 'kg' },
    ],
  }]),
}));

const rows = SAMPLE_WORK_STANDARDS[0].formulaRows.slice(0, 2);
const BOM_OPTIONS = [
  { value: 'PURCHASE', label: '구매품' },
  { value: 'SEMI', label: '반제품' },
];

function renderFormulaTab() {
  const rule = { trailingZeros: 'FIXED' as const, rounding: 'HALF_UP' as const };
  const rules = {
    COMMON: {
      number: { ...rule, places: 0 },
      decimal: { ...rule, places: 3 },
      currency: { ...rule, places: 3 },
    },
  };
  decimalPolicyService.resetGridDecimalPolicyCache();
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
  return render(
    <GridDecimalModuleProvider moduleCode="COMMON">
      <WorkStandardFormulaTab rows={rows} bomTypeOptions={BOM_OPTIONS} />
    </GridDecimalModuleProvider>,
  );
}

async function chooseMaterial() {
  const dialog = await screen.findByRole('dialog', { name: '품목 선택' });
  fireEvent.click(within(dialog).getByRole('button', { name: '검색' }));
  fireEvent.click(await within(dialog).findByRole('button', {
    name: 'OWNED-9001 Owned test material 선택',
  }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

describe('work standard formula picker targets', () => {
  it('uses the shared decimal contract for the formula percentage column', () => {
    const column = createFormulaColumns({
      disabled: false,
      bomTypeOptions: BOM_OPTIONS,
      onOpenMaterialPicker: () => {},
    }).find((item) => item.field === 'contentPercent');

    expect(column).toMatchObject({ type: 'decimal', decimal: {} });
  });

  it('has no 소모공정 or 유효기간 columns and uses the BOM 구분 common-code options', () => {
    const columns = createFormulaColumns({
      disabled: false,
      bomTypeOptions: BOM_OPTIONS,
      onOpenMaterialPicker: () => {},
    });

    expect(columns.map((column) => column.field)).toEqual([
      'inputOrder', 'materialCode', 'materialName', 'spec', 'unit', 'contentWeight', 'contentPercent',
      'bomType', 'materialDissolving',
    ]);
    expect(columns.find((column) => column.field === 'bomType')).toMatchObject({
      type: 'select',
      options: BOM_OPTIONS,
    });
  });

  it('creates a new formula row as 구매품 (PURCHASE)', () => {
    expect(createFormulaRow()).toMatchObject({ bomType: 'PURCHASE', materialDissolving: false });
    expect(createFormulaRow()).not.toHaveProperty('consumeProcess');
    expect(createFormulaRow()).not.toHaveProperty('validFrom');
  });

  it('shows BOM formula fields without the removed ones and keeps row values when a material is selected', async () => {
    renderFormulaTab();
    expect(screen.queryByRole('columnheader', { name: '순번' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: '투입순서' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: '함량(%)' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: '소모공정' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'BOM구분' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: '원료풀기' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /유효기간/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const firstRow = screen.getByRole('gridcell', { name: '가' }).closest('[role="row"]')!;
    fireEvent.click(within(firstRow).getAllByRole('checkbox')[0]!);
    fireEvent.click(screen.getByRole('button', { name: '원료 선택' }));
    await chooseMaterial();
    const updated = screen.getByRole('gridcell', { name: 'OWNED-9001' }).closest('[role="row"]')!;
    expect(within(updated).getByText('Owned test material')).toBeInTheDocument();
    expect(within(updated).getByText('Owned spec')).toBeInTheDocument();
    expect(updated).toHaveTextContent('가');
    expect(updated).toHaveTextContent('48');
    expect(updated).toHaveTextContent('구매품');
    expect(screen.getByRole('gridcell', { name: '나' })).toBeInTheDocument();
  }, 15000);

  it('updates the newly selected row after cancelling the material picker', async () => {
    render(<WorkStandardFormulaTab rows={rows} bomTypeOptions={BOM_OPTIONS} />);
    const firstRow = screen.getByRole('gridcell', { name: '가' }).closest('[role="row"]')!;
    fireEvent.click(within(firstRow).getAllByRole('checkbox')[0]!);
    fireEvent.click(screen.getByRole('button', { name: '원료 선택' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const selectedFirstRow = screen.getByRole('gridcell', { name: '가' }).closest('[role="row"]')!;
    const secondRow = screen.getByRole('gridcell', { name: '나' }).closest('[role="row"]')!;
    fireEvent.click(within(selectedFirstRow).getAllByRole('checkbox')[0]!);
    fireEvent.click(within(secondRow).getAllByRole('checkbox')[0]!);
    const select = screen.getByRole('button', { name: '원료 선택' });
    await waitFor(() => expect(select).toBeEnabled());
    fireEvent.click(select);
    await chooseMaterial();
    const updatedSecondRow = screen.getByRole('gridcell', { name: '나' }).closest('[role="row"]')!;
    const unchangedFirstRow = screen.getByRole('gridcell', { name: '가' }).closest('[role="row"]')!;
    expect(within(updatedSecondRow).getByRole('gridcell', { name: 'OWNED-9001' })).toBeInTheDocument();
    expect(within(unchangedFirstRow).getByRole('gridcell', { name: '000112' })).toBeInTheDocument();
  }, 15000);

  it('preserves the open target while disabled and restores it when enabled', async () => {
    const view = (disabled = false) => (
      <WorkStandardFormulaTab rows={rows} disabled={disabled} />
    );
    const { rerender } = render(view());
    fireEvent.click(screen.getByRole('gridcell', { name: '나' }));
    fireEvent.click(screen.getByRole('button', { name: '원료 선택' }));
    await screen.findByRole('dialog');
    rerender(view(true));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: '원료 선택' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '원료 추가' })).toBeDisabled();
    rerender(view());
    await chooseMaterial();
    expect(screen.getByRole('gridcell', { name: '000112' })).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: 'OWNED-9001' })).toBeInTheDocument();
  }, 15000);
});

describe('work standard formula input order rules', () => {
  it('shows an inline error for > , and overlong labels', () => {
    const column = createFormulaColumns({ disabled: false, bomTypeOptions: BOM_OPTIONS, onOpenMaterialPicker: () => {} })
      .find((item) => item.field === 'inputOrder');
    const validate = column?.validate;
    expect(validate?.('가>나', rows[0] as never)).toBe("배합비 투입순서에는 '>' 또는 ','를 사용할 수 없습니다.");
    expect(validate?.('가'.repeat(101), rows[0] as never)).toBe('배합비 투입순서는 100자 이하여야 합니다.');
    expect(validate?.(' 가  나 ', rows[0] as never)).toBe(true);
    expect(validate?.('  ', rows[0] as never)).toBe('투입순서를 입력해 주세요.');
  });

  it('warns without blocking when labels differ only by case', () => {
    render(
      <WorkStandardFormulaTab
        rows={[
          { ...rows[0], rowId: 'f-upper', inputOrder: 'A' },
          { ...rows[1], rowId: 'f-lower', inputOrder: 'a' },
        ]}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('A / a');
  });
});

describe('formula material patch and picker labels', () => {
  const option = (account: string) => ({
    id: 1,
    code: 'M-1',
    name: '품목',
    details: [{ label: '품목계정', value: account }],
  });

  it('sets BOM구분 to 반제품 when a 반제품 item is chosen and to 구매품 otherwise', () => {
    expect(toFormulaMaterialPatch(option('반제품')).bomType).toBe('SEMI');
    expect(toFormulaMaterialPatch(option('원재료')).bomType).toBe('PURCHASE');
  });

  it('centers the BOM구분 column', () => {
    const column = createFormulaColumns({ disabled: false, bomTypeOptions: BOM_OPTIONS, onOpenMaterialPicker: () => {} })
      .find((item) => item.field === 'bomType');
    expect(column).toMatchObject({ align: 'center' });
  });
});
