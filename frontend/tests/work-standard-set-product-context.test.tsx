import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkStandardSetProductTab } from '../src/pages/co/work-standard/components/WorkStandardSubMaterialTab';
import { createSetProductRow } from '../src/pages/co/work-standard/data/workStandardSubMaterial';
import { normalizePickerMaterial } from '../src/shared/components/material-picker/materialPicker.service';

const mocks = vi.hoisted(() => ({ fetchPickerMaterials: vi.fn(), fetchPickerMaterialOptions: vi.fn() }));
vi.mock('../src/shared/components/material-picker/materialPicker.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/components/material-picker/materialPicker.service')>()),
  fetchPickerMaterials: mocks.fetchPickerMaterials,
  fetchPickerMaterialOptions: mocks.fetchPickerMaterialOptions,
}));

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 4000 }));
afterAll(() => {
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchPickerMaterialOptions.mockResolvedValue([]);
  mocks.fetchPickerMaterials.mockResolvedValue([
    normalizePickerMaterial({
      materialId: 10, materialCode: 'CONTEXT', materialName: '문맥 전용 제품 품군',
      materialTypeCode: 'PRODUCT', parentAt: 'Y', relatedOnly: 'Y', parentContextOnly: true,
    }),
    normalizePickerMaterial({
      materialId: 11, materialCode: 'PRODUCT-11', materialName: '선택 가능한 제품',
      materialTypeCode: 'PRODUCT', parentMaterialId: 10, relatedOnly: 'Y',
    }),
  ]);
});

describe('set-product actual shared-picker context protection', () => {
  it.each(['addition', 'replacement'])('does not commit context ancestors for %s', async (operation) => {
    const changed = vi.fn();
    const existing = { ...createSetProductRow(), rowId: 'original', materialId: 1, materialCode: 'OLD' };
    render(
      <WorkStandardSetProductTab
        setProductRows={operation === 'addition' ? [] : [existing]}
        materialDivisionCode="SET"
        processRows={[]}
        bomTypeOptions={[{ value: 'SET', label: '셋트제품' }]}
        onSetProductRowsChange={changed}
      />,
    );
    if (operation === 'addition') {
      fireEvent.click(screen.getByRole('button', { name: '셋트제품 추가' }));
      const dialog = within(await screen.findByRole('dialog', { name: '품목 선택' }));
      const contextCheckbox = await dialog.findByRole('checkbox', { name: '문맥 전용 제품 품군 선택' });
      expect(contextCheckbox).toBeDisabled();
      const before = changed.mock.calls.length;
      fireEvent.click(contextCheckbox);
      expect(changed).toHaveBeenCalledTimes(before);
      fireEvent.click(await dialog.findByRole('checkbox', { name: '선택 가능한 제품 선택' }));
      fireEvent.click(dialog.getByRole('button', { name: '적용(1건)' }));
      await waitFor(() => expect(changed.mock.calls.at(-1)?.[0][0]).toMatchObject({
        materialId: 11, materialCode: 'PRODUCT-11',
      }));
      return;
    }

    const grid = within(screen.getByRole('grid', { name: '셋트제품 목록' }));
    const row = (await grid.findAllByRole('row')).find((candidate) => candidate.hasAttribute('data-f1-grid-row-id'))!;
    fireEvent.doubleClick(within(row).getAllByRole('gridcell')[1]);
    fireEvent.click(await within(row).findByRole('button', { name: '품목코드 선택' }));
    const dialog = within(await screen.findByRole('dialog', { name: '품목 선택' }));
    const context = await dialog.findByRole('gridcell', { name: /문맥 전용 제품 품군/ });
    const before = changed.mock.calls.length;
    fireEvent.doubleClick(context);
    fireEvent.mouseDown(context);
    fireEvent.click(context);
    fireEvent.keyDown(context, { key: 'Enter' });
    expect(changed).toHaveBeenCalledTimes(before);
    expect(screen.getByRole('dialog', { name: '품목 선택' })).toBeVisible();
    fireEvent.doubleClick(await dialog.findByRole('gridcell', { name: '선택 가능한 제품' }));
    await waitFor(() => expect(changed.mock.calls.at(-1)?.[0][0]).toMatchObject({
      materialId: 11, materialCode: 'PRODUCT-11',
    }));
  });
});
