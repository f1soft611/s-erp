import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkStandardFormulaTab } from '../src/pages/co/work-standard/components/WorkStandardFormulaTab';
import { SAMPLE_WORK_STANDARDS } from '../src/pages/co/work-standard/data/workStandard.data';
import { createFormulaColumns, createFormulaRow, toFormulaMaterialPatch } from '../src/pages/co/work-standard/data/workStandardFormula';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import { PageMessageSlot } from '../src/shared/components/PageMessageSlot';
import type { MaterialPickerOption, MaterialSelectDialogProps } from '../src/shared/components/material-picker';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';

const materialPicker = vi.hoisted(() => ({ props: null as unknown }));
vi.mock('../src/shared/components/material-picker', () => ({
  MaterialSelectDialog: (props: MaterialSelectDialogProps) => {
    if (props.open) materialPicker.props = props;
    return props.open ? (
      <div role="dialog" aria-label="품목 선택">
        <button type="button" onClick={props.onClose}>닫기</button>
      </div>
    ) : null;
  },
}));

const rows = SAMPLE_WORK_STANDARDS[0].formulaRows.slice(0, 2);
const BOM_OPTIONS = [
  { value: 'PURCHASE', label: '구매품' },
  { value: 'SEMI', label: '반제품' },
];

const pickerMaterial = (materialId: number, materialTypeCode = 'RAW', materialCode = `${materialTypeCode}-${materialId}`) =>
  ({
    materialId,
    materialCode,
    materialName: `원료 ${materialId}`,
    materialSpec: '규격',
    unit: 'kg',
    materialTypeCode,
  }) as MaterialPickerOption;

beforeEach(() => {
  materialPicker.props = null;
});

function renderFormulaTab(onRowsChange = vi.fn(), formulaRows = rows) {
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
      <WorkStandardFormulaTab rows={formulaRows} bomTypeOptions={BOM_OPTIONS} onRowsChange={onRowsChange} />
    </GridDecimalModuleProvider>,
  );
}

async function chooseMaterial() {
  await screen.findByRole('dialog', { name: '품목 선택' });
  const props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode?: 'single' }>;
  act(() => props.onChange(pickerMaterial(9001, 'RAW', 'OWNED-9001')));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

describe('work standard formula picker targets', () => {
  it('adds selected raw materials as distinct formula rows in selection order with row defaults', async () => {
    const onRowsChange = vi.fn();
    const baseRows = [{ ...rows[0]!, materialId: 8800 }, rows[1]!];
    renderFormulaTab(onRowsChange, baseRows);
    fireEvent.click(screen.getByRole('button', { name: '원료 추가' }));

    expect(materialPicker.props).not.toBeNull();
    await screen.findByRole('dialog', { name: '품목 선택' });
    const props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode: 'multiple' }>;
    expect(props.selectionMode).toBe('multiple');
    expect(props.materialTypeCodes).toEqual(['RAW']);

    act(() => props.onApply([
      pickerMaterial(9001),
      pickerMaterial(8800, 'RAW', rows[0]!.materialCode),
      pickerMaterial(9002),
      pickerMaterial(9001),
    ]));

    await waitFor(() => {
      expect(onRowsChange.mock.calls.at(-1)?.[0]).toHaveLength(baseRows.length + 2);
    });
    const addedRows = onRowsChange.mock.calls.at(-1)?.[0] as typeof rows;
    expect(addedRows.slice(baseRows.length).map((row) => row.materialCode)).toEqual(['RAW-9001', 'RAW-9002']);
    expect(addedRows.slice(baseRows.length)).toEqual([
      expect.objectContaining({
        inputOrder: '',
        materialId: 9001,
        materialName: '원료 9001',
        spec: '규격',
        unit: 'kg',
        contentWeight: null,
        contentPercent: 0,
        bomType: 'PURCHASE',
        materialDissolving: false,
      }),
      expect.objectContaining({
        inputOrder: '',
        materialId: 9002,
        materialName: '원료 9002',
        contentWeight: null,
        contentPercent: 0,
        bomType: 'PURCHASE',
        materialDissolving: false,
      }),
    ]);
    expect(new Set(addedRows.map((row) => row.rowId)).size).toBe(addedRows.length);
  }, 15000);

  it('uses the single raw-material picker to replace only the selected formula row', async () => {
    renderFormulaTab();
    const firstRow = screen.getByRole('gridcell', { name: '가' }).closest('[role="row"]')!;
    fireEvent.click(within(firstRow).getAllByRole('checkbox')[0]!);
    fireEvent.click(screen.getByRole('button', { name: '원료 선택' }));

    await screen.findByRole('dialog', { name: '품목 선택' });
    expect(materialPicker.props).not.toBeNull();
    const props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode?: 'single' }>;
    expect(props.selectionMode).toBeUndefined();
    expect(props.materialTypeCodes).toEqual(['RAW']);
    act(() => props.onChange(pickerMaterial(9100)));

    await waitFor(() => expect(screen.getByRole('gridcell', { name: 'RAW-9100' })).toBeInTheDocument());
    const replaced = screen.getByRole('gridcell', { name: 'RAW-9100' }).closest('[role="row"]')!;
    expect(replaced).toHaveTextContent('가');
    expect(replaced).toHaveTextContent('48');
    expect(screen.getByRole('gridcell', { name: '나' }).closest('[role="row"]')).toHaveTextContent('000131');
  }, 15000);

  it('places the exact child-formula notice in the formula tab panel, not the page message or another tab', async () => {
    const notice = '제품 하위 배합비는 읽기 전용이며 저장되지 않습니다.';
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
    render(
      <GridDecimalModuleProvider moduleCode="COMMON">
        <>
          <PageMessageSlot><span data-testid="page-message">페이지 메시지</span></PageMessageSlot>
          <section role="tabpanel" aria-label="배합비 탭">
            <WorkStandardFormulaTab rows={rows} readOnlyNotice={notice} bomTypeOptions={BOM_OPTIONS} />
          </section>
          <section role="tabpanel" aria-label="부재료 탭">부재료 내용</section>
        </>
      </GridDecimalModuleProvider>,
    );

    const formulaPanel = screen.getByRole('tabpanel', { name: '배합비 탭' });
    const noticeNode = await within(formulaPanel).findByText(notice);
    const toolbar = formulaPanel.querySelector('[data-testid="work-standard-formula-toolbar"]');
    expect(noticeNode).toBeInTheDocument();
    expect(toolbar).not.toBeNull();
    expect(noticeNode.compareDocumentPosition(toolbar!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('page-message')).not.toHaveTextContent(notice);
    expect(within(screen.getByRole('tabpanel', { name: '부재료 탭' })).queryByText(notice)).not.toBeInTheDocument();
  });

  it('keeps formula errors ahead of the read-only information notice', () => {
    const notice = '제품 하위 배합비는 읽기 전용이며 저장되지 않습니다.';
    render(<WorkStandardFormulaTab rows={rows} readOnlyNotice={notice} bomTypeOptions={BOM_OPTIONS} />);

    expect(screen.getByRole('alert')).toHaveTextContent('소수점 정책을 확인할 수 없어 중량을 편집할 수 없습니다.');
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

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
    expect(within(updated).getByText('원료 9001')).toBeInTheDocument();
    expect(within(updated).getByText('규격')).toBeInTheDocument();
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

  it('warns without blocking when labels differ only by case', async () => {
    renderFormulaTab(vi.fn(), [
      { ...rows[0]!, rowId: 'f-upper', inputOrder: 'A' },
      { ...rows[1]!, rowId: 'f-lower', inputOrder: 'a' },
    ]);
    expect(await screen.findByRole('status')).toHaveTextContent('A / a');
  });
});

describe('formula material patch and picker labels', () => {
  const option = (account: string) => pickerMaterial(1, account === '반제품' ? 'SEMI' : 'RAW');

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
