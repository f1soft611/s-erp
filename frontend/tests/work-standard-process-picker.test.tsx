import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkStandardProcessTab } from '../src/pages/co/work-standard/components/WorkStandardProcessTab';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';

vi.mock('../src/pages/co/work-standard/services/workStandard.service', () => {
  const base = { image: '', productionOutsource: false, purchaseOutsource: false, inspection: false, packing: false,
    stockManagement: false, previousStockOut: false, finalProcess: false, plannedEquipment: false, actualEquipmentRequired: false };
  const row = (id: string, parentId: string | null, code: string, name: string, processId: number | null) =>
    ({ ...base, id, parentId, code, processId, name, description: '', inactive: false });
  return {
    searchWorkStandardProcessTree: vi.fn(async () => [
      row('g:1', null, 'W1', '제조작업장', null),
      row('m:11', 'g:1', 'P1', '용해', 1),
      row('m:12', 'g:1', 'P2', '성형', 2),
      row('g:2', null, 'W2', '포장작업장', null),
      row('m:21', 'g:2', 'P3', '포장', 3),
    ]),
  };
});

function renderTab(onRowsChange = vi.fn()) {
  const rule = { trailingZeros: 'FIXED' as const, rounding: 'HALF_UP' as const };
  const rules = { COMMON: { number: { ...rule, places: 0 }, decimal: { ...rule, places: 3 }, currency: { ...rule, places: 3 } } };
  decimalPolicyService.resetGridDecimalPolicyCache();
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
  render(
    <GridDecimalModuleProvider moduleCode="COMMON">
      <WorkStandardProcessTab rows={[]} onRowsChange={onRowsChange} />
    </GridDecimalModuleProvider>,
  );
  return onRowsChange;
}

describe('work standard process picker', () => {
  it('checks every child process when a workplace is checked and adds them at once', async () => {
    const onRowsChange = renderTab();
    fireEvent.click(screen.getByRole('button', { name: '공정 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '공정 선택' });
    expect(await within(dialog).findByText('제조작업장')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('checkbox', { name: '제조작업장 트리 선택' }));
    expect(within(dialog).getByRole('checkbox', { name: '용해 트리 선택' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: '성형 트리 선택' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: '포장 트리 선택' })).not.toBeChecked();

    fireEvent.click(within(dialog).getByRole('button', { name: '2건 추가' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '공정 선택' })).not.toBeInTheDocument());
    await waitFor(() => {
      const last = onRowsChange.mock.calls.at(-1)?.[0] as { processGroup: string; processName: string }[] | undefined;
      expect(last?.map((item) => `${item.processGroup}/${item.processName}`)).toEqual(['제조작업장/용해', '제조작업장/성형']);
    });
  }, 30000);
});
