import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkStandardProcessTab } from '../src/pages/co/work-standard/components/WorkStandardProcessTab';
import type { WorkStandardProcessOption } from '../src/pages/co/work-standard/types/workStandard.types';

const service = vi.hoisted(() => ({
  getWorkStandardProcessOptions: vi.fn(),
}));

vi.mock('../src/pages/co/work-standard/services/workStandard.service', () => service);

const processOptions: WorkStandardProcessOption[] = [
  {
    processMapId: 101,
    groupId: 11,
    groupName: '혼합작업장',
    processId: 21,
    processName: '혼합',
    description: null,
    productionOutsource: false,
    purchaseOutsource: false,
    inspection: false,
    packing: false,
    stockManagement: false,
    previousStockOut: false,
    finalProcess: false,
    plannedEquipment: false,
    actualEquipmentRequired: false,
    inactive: false,
  },
  {
    processMapId: 102,
    groupId: 12,
    groupName: '포장작업장',
    processId: 21,
    processName: '혼합',
    description: null,
    productionOutsource: false,
    purchaseOutsource: false,
    inspection: false,
    packing: false,
    stockManagement: false,
    previousStockOut: false,
    finalProcess: false,
    plannedEquipment: false,
    actualEquipmentRequired: false,
    inactive: false,
  },
];

const formulaRows = [
  { inputOrder: '나', materialName: '원료 B' },
  { inputOrder: '가', materialName: '원료 A' },
  { inputOrder: '', materialName: '미지정 원료' },
];

describe('WorkStandardProcessTab picker', () => {
  beforeEach(() => {
    service.getWorkStandardProcessOptions.mockReset();
    service.getWorkStandardProcessOptions.mockResolvedValue(processOptions);
  });

  it('uses the original workstation tree and adds selected process mappings with their workstations', async () => {
    const onRowsChange = vi.fn();
    render(
      <WorkStandardProcessTab
        rows={[]}
        onRowsChange={onRowsChange}
        formulaRows={formulaRows}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '공정 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '공정 선택' });
    expect(await within(dialog).findByRole('grid', { name: '공정 선택 트리' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '혼합작업장 트리 선택' }));
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '포장작업장 트리 선택' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '2건 추가' }));

    await waitFor(() => {
      expect(onRowsChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ processMapId: 101, processGroup: '혼합작업장' }),
          expect.objectContaining({ processMapId: 102, processGroup: '포장작업장' }),
        ]),
        true,
      );
    });
  });

  it('keeps supplementary process fields visible without the image column or enlarged rows', async () => {
    service.getWorkStandardProcessOptions.mockResolvedValue([
      {
        ...processOptions[0],
        description: '원료를 균일하게 혼합합니다.',
        productionOutsource: false,
        purchaseOutsource: false,
        inspection: true,
        packing: true,
        stockManagement: false,
        previousStockOut: false,
        finalProcess: false,
        plannedEquipment: true,
        actualEquipmentRequired: false,
        inactive: false,
      },
    ]);
    render(
      <WorkStandardProcessTab
        rows={[]}
        onRowsChange={vi.fn()}
        formulaRows={formulaRows}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '공정 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '공정 선택' });

    expect(within(dialog).queryByRole('columnheader', { name: '공정 이미지' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('img', { name: '공정 이미지' })).not.toBeInTheDocument();
    expect(Number(
      within(dialog).getByRole('button', { name: 'm:101 행 높이 조절' }).getAttribute('aria-valuemin'),
    )).toBeLessThan(68);
    expect(within(dialog).getByText('원료를 균일하게 혼합합니다.')).toBeInTheDocument();
    [
      '생산외주',
      '구매외주',
      '공정검사',
    ].forEach((label) => {
      expect(within(dialog).getByRole('columnheader', { name: label })).toBeInTheDocument();
    });
  });

  it('changes the workstation when an existing row chooses another mapping', async () => {
    const onRowsChange = vi.fn();
    const rows = [
      {
        rowId: 'process-1',
        source: 'self' as const,
        processMapId: 101,
        groupId: 11,
        groupName: '혼합작업장',
        processGroup: '혼합작업장',
        processId: 21,
        processName: '혼합',
        inputMaterials: '',
        description: '',
        important: false,
        place: '',
        equipment: '',
        container: '',
        method: '',
        tempFrom: 0,
        tempTo: 0,
        tempTol: 0,
        durationFrom: 0,
        durationTo: 0,
        durationTol: 0,
        rpmFrom: 0,
        rpmTo: 0,
        rpmTol: 0,
        filterTool: '',
        filterValue: 0,
        filterUnit: '',
        itemName: '',
        box: '',
        qty: 0,
        area: 0,
        workMinutes: 0,
        remark: '',
      },
    ];
    render(
      <WorkStandardProcessTab
        rows={rows}
        onRowsChange={onRowsChange}
        formulaRows={formulaRows}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '공정 선택: 혼합' }));
    const dialog = await screen.findByRole('dialog', { name: '공정 선택' });
    fireEvent.click(within(dialog).getByRole('radio', { name: '포장작업장 / 혼합' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택' }));

    await waitFor(() => {
      expect(onRowsChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            processMapId: 102,
            groupId: 12,
            groupName: '포장작업장',
            processGroup: '포장작업장',
          }),
        ]),
        true,
      );
    });
  });

  it('shows assigned formula input orders in formula order and stores the selected labels', async () => {
    const onRowsChange = vi.fn();
    render(
      <WorkStandardProcessTab
        rows={[]}
        onRowsChange={onRowsChange}
        formulaRows={formulaRows}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '공정 추가' }));
    const processDialog = await screen.findByRole('dialog', { name: '공정 선택' });
    fireEvent.click(within(processDialog).getByRole('checkbox', { name: '혼합작업장 트리 선택' }));
    fireEvent.click(within(processDialog).getByRole('button', { name: '1건 추가' }));

    fireEvent.scroll(screen.getByTestId('f1-grid-body-scroll'), {
      target: { scrollLeft: 1000 },
    });
    fireEvent.click(await screen.findByRole('button', { name: /투입원료 선택:/ }));
    const inputDialog = await screen.findByRole('dialog', { name: '투입원료 선택' });
    const options = within(inputDialog).getAllByRole('checkbox');
    expect(options).toHaveLength(2);
    fireEvent.click(within(inputDialog).getByRole('checkbox', { name: '나 · 원료 B' }));
    fireEvent.click(within(inputDialog).getByRole('checkbox', { name: '가 · 원료 A' }));
    fireEvent.click(within(inputDialog).getByRole('button', { name: '선택' }));

    await waitFor(() => {
      expect(onRowsChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ inputMaterials: '나 > 가' }),
        ]),
        true,
      );
    });
  });

  it('groups ingredients with the same input order into one process input option', async () => {
    const onRowsChange = vi.fn();
    render(
      <WorkStandardProcessTab
        rows={[]}
        onRowsChange={onRowsChange}
        formulaRows={[
          { inputOrder: '가', materialName: '원료 A' },
          { inputOrder: '가', materialName: '원료 A-2' },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '공정 추가' }));
    const processDialog = await screen.findByRole('dialog', { name: '공정 선택' });
    fireEvent.click(within(processDialog).getByRole('checkbox', { name: '혼합작업장 트리 선택' }));
    fireEvent.click(within(processDialog).getByRole('button', { name: '1건 추가' }));
    fireEvent.scroll(screen.getByTestId('f1-grid-body-scroll'), { target: { scrollLeft: 1000 } });
    fireEvent.click(await screen.findByRole('button', { name: /투입원료 선택:/ }));

    const inputDialog = await screen.findByRole('dialog', { name: '투입원료 선택' });
    expect(within(inputDialog).getAllByRole('checkbox')).toHaveLength(1);
    fireEvent.click(within(inputDialog).getByRole('checkbox', { name: '가 · 원료 A, 원료 A-2' }));
    fireEvent.click(within(inputDialog).getByRole('button', { name: '선택' }));

    await waitFor(() => {
      expect(onRowsChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([expect.objectContaining({ inputMaterials: '가' })]),
        true,
      );
    });
  });
});
