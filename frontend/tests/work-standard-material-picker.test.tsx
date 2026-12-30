import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WorkStandardSetProductTab,
  WorkStandardSubMaterialTab,
} from '../src/pages/co/work-standard/components/WorkStandardSubMaterialTab';
import {
  createSetProductRow,
  createSubMaterialRow,
} from '../src/pages/co/work-standard/data/workStandardSubMaterial';
import type { MaterialPickerOption, MaterialSelectDialogProps } from '../src/shared/components/material-picker';
import type { WorkStandardSetProductRow, WorkStandardSubMaterialRow } from '../src/pages/co/work-standard/types/workStandard.types';

const materialPicker = vi.hoisted(() => ({ props: null as unknown }));
vi.mock('../src/shared/components/material-picker', () => ({
  MaterialSelectDialog: (props: MaterialSelectDialogProps) => {
    if (props.open) materialPicker.props = props;
    return props.open ? <div role="dialog" aria-label="품목 선택" /> : null;
  },
}));

vi.mock('../src/shared/components/master-picker/MasterPickers', () => ({
  MaterialPickerDialog: () => null,
}));

const BOM_OPTIONS = [
  { value: 'SUB', label: '부재료' },
  { value: 'SET', label: '셋트제품' },
];

const pickerMaterial = (materialId: number, materialTypeCode: string) =>
  ({
    materialId,
    materialCode: `ITEM-${materialId}`,
    materialName: `품목 ${materialId}`,
    materialSpec: '규격',
    unit: 'EA',
    materialTypeCode,
  }) as MaterialPickerOption;

const subRow = (rowId: string, materialId: number): WorkStandardSubMaterialRow => ({
  ...createSubMaterialRow(),
  rowId,
  materialId,
  materialCode: `SUB-${materialId}`,
  materialName: `부재료 ${materialId}`,
});

const setRow = (rowId: string, materialId: number): WorkStandardSetProductRow => ({
  ...createSetProductRow(),
  rowId,
  materialId,
  materialCode: `SET-${materialId}`,
  materialName: `제품 ${materialId}`,
});

beforeEach(() => {
  materialPicker.props = null;
});

async function openPickerForCode(code: string) {
  const row = screen.getByRole('gridcell', { name: code }).closest('[role="row"]')!;
  fireEvent.doubleClick(within(row).getByRole('gridcell', { name: code }));
  fireEvent.click(await within(row).findByRole('button', { name: '품목코드 선택' }));
  expect(materialPicker.props).not.toBeNull();
  await screen.findByRole('dialog', { name: '품목 선택' });
  return row;
}

describe('work standard material pickers', () => {
  it('filters auxiliary materials to SUB and updates only the edited row in single mode', async () => {
    const onRowsChange = vi.fn();
    render(
      <WorkStandardSubMaterialTab
        subMaterialRows={[subRow('sub-a', 1), subRow('sub-b', 2)]}
        processRows={[]}
        bomTypeOptions={BOM_OPTIONS}
        onSubMaterialRowsChange={onRowsChange}
      />,
    );
    await openPickerForCode('SUB-1');

    const props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode?: 'single' }>;
    expect(props).toBeTruthy();
    expect(props.selectionMode).toBeUndefined();
    expect(props.materialTypeCodes).toEqual(['SUB']);
    act(() => props.onChange(pickerMaterial(20, 'SUB')));

    await waitFor(() => {
      const updated = onRowsChange.mock.calls.at(-1)?.[0] as WorkStandardSubMaterialRow[];
      expect(updated?.[0]).toMatchObject({ materialId: 20, materialCode: 'ITEM-20', materialName: '품목 20', unit: 'EA' });
      expect(updated?.[1]).toMatchObject({ materialId: 2, materialCode: 'SUB-2', materialName: '부재료 2' });
    });
  });

  it('keeps set-product family/specification tree context while selecting only product-account items', async () => {
    const onRowsChange = vi.fn();
    render(
      <WorkStandardSetProductTab
        setProductRows={[setRow('set-a', 3), setRow('set-b', 4)]}
        processRows={[]}
        bomTypeOptions={BOM_OPTIONS}
        materialDivisionCode="SET"
        onSetProductRowsChange={onRowsChange}
      />,
    );
    await openPickerForCode('SET-3');

    const props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode?: 'single' }>;
    expect(props).toBeTruthy();
    expect(props.selectionMode).toBeUndefined();
    expect(props.materialTypeCodes).toEqual(['PRODUCT']);
    expect(props.treeView).toBe(true);
    expect(props).toHaveProperty('includeParentContext', true);
    act(() => props.onChange(pickerMaterial(30, 'PRODUCT')));

    await waitFor(() => {
      const updated = onRowsChange.mock.calls.at(-1)?.[0] as WorkStandardSetProductRow[];
      expect(updated?.[0]).toMatchObject({ materialId: 30, materialCode: 'ITEM-30', materialName: '품목 30', unit: 'EA' });
      expect(updated?.[1]).toMatchObject({ materialId: 4, materialCode: 'SET-4', materialName: '제품 4' });
    });
  });

  it('adds multiple auxiliary and set-product rows from the shared picker', async () => {
    const onSubRowsChange = vi.fn();
    const onSetRowsChange = vi.fn();
    const { rerender } = render(
      <WorkStandardSubMaterialTab
        subMaterialRows={[subRow('sub-existing', 1)]}
        processRows={[]}
        bomTypeOptions={BOM_OPTIONS}
        onSubMaterialRowsChange={onSubRowsChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '부재료 추가' }));
    const subProps = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode: 'multiple' }>;
    expect(subProps.materialTypeCodes).toEqual(['SUB']);
    act(() => subProps.onApply([pickerMaterial(21, 'SUB'), pickerMaterial(22, 'SUB')]));
    await waitFor(() => {
      const rows = onSubRowsChange.mock.calls.at(-1)?.[0] as WorkStandardSubMaterialRow[];
      expect(rows).toHaveLength(3);
      expect(rows[0]).toMatchObject({ rowId: 'sub-existing', materialId: 1, materialCode: 'SUB-1' });
      expect(rows.slice(1).map(({ materialId, materialCode, materialName, unit, requiredQty, bomType }) => ({
        materialId,
        materialCode,
        materialName,
        unit,
        requiredQty,
        bomType,
      }))).toEqual([
        { materialId: 21, materialCode: 'ITEM-21', materialName: '품목 21', unit: 'EA', requiredQty: 0, bomType: 'SUB' },
        { materialId: 22, materialCode: 'ITEM-22', materialName: '품목 22', unit: 'EA', requiredQty: 0, bomType: 'SUB' },
      ]);
      expect(new Set(rows.map(({ rowId }) => rowId)).size).toBe(3);
    });

    rerender(
      <WorkStandardSetProductTab
        setProductRows={[setRow('set-existing', 3)]}
        processRows={[]}
        bomTypeOptions={BOM_OPTIONS}
        materialDivisionCode="SET"
        onSetProductRowsChange={onSetRowsChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '셋트제품 추가' }));
    const setProps = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode: 'multiple' }>;
    expect(setProps.materialTypeCodes).toEqual(['PRODUCT']);
    expect(setProps.treeView).toBe(true);
    expect(setProps).toHaveProperty('includeParentContext', true);
    act(() => setProps.onApply([pickerMaterial(31, 'PRODUCT'), pickerMaterial(32, 'PRODUCT')]));
    await waitFor(() => {
      const rows = onSetRowsChange.mock.calls.at(-1)?.[0] as WorkStandardSetProductRow[];
      expect(rows).toHaveLength(3);
      expect(rows[0]).toMatchObject({ rowId: 'set-existing', materialId: 3, materialCode: 'SET-3' });
      expect(rows.slice(1).map(({ materialId, materialCode, materialName, unit, qty, bomType, remark }) => ({
        materialId,
        materialCode,
        materialName,
        unit,
        qty,
        bomType,
        remark,
      }))).toEqual([
        { materialId: 31, materialCode: 'ITEM-31', materialName: '품목 31', unit: 'EA', qty: 1, bomType: 'SET', remark: '' },
        { materialId: 32, materialCode: 'ITEM-32', materialName: '품목 32', unit: 'EA', qty: 1, bomType: 'SET', remark: '' },
      ]);
      expect(new Set(rows.map(({ rowId }) => rowId)).size).toBe(3);
    });
  });

  it('does not add rows when the multi-selection picker is cancelled or empty', async () => {
    const onRowsChange = vi.fn();
    render(
      <WorkStandardSubMaterialTab
        subMaterialRows={[subRow('sub-existing', 1)]}
        processRows={[]}
        bomTypeOptions={BOM_OPTIONS}
        onSubMaterialRowsChange={onRowsChange}
      />,
    );
    onRowsChange.mockClear();

    fireEvent.click(screen.getByRole('button', { name: '부재료 추가' }));
    let props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode: 'multiple' }>;
    act(() => props.onClose());
    expect(onRowsChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '부재료 추가' }));
    props = materialPicker.props as Extract<MaterialSelectDialogProps, { selectionMode: 'multiple' }>;
    act(() => props.onApply([]));
    expect(onRowsChange).not.toHaveBeenCalled();
  });

  it('disables set-product multi-add when the work-standard item is not a set', () => {
    render(
      <WorkStandardSetProductTab
        setProductRows={[]}
        processRows={[]}
        bomTypeOptions={BOM_OPTIONS}
        materialDivisionCode="ETC"
      />,
    );

    const addButton = screen.getByRole('button', { name: '셋트제품 추가' });
    expect(addButton).toBeDisabled();
    fireEvent.click(addButton);
    expect(materialPicker.props).toBeNull();
  });
});
