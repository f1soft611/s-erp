import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProcessRow, createProcessColumns } from '../src/pages/co/work-standard/data/workStandardProcess';
import { createFormulaRow } from '../src/pages/co/work-standard/data/workStandardFormula';
import { WorkStandardProcessTab } from '../src/pages/co/work-standard/components/WorkStandardProcessTab';
import type {
  WorkStandardFormulaRow,
  WorkStandardProcessOption,
  WorkStandardProcessRow,
} from '../src/pages/co/work-standard/types/workStandard.types';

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

const fr = (rowId: string, inputOrder: string, materialName: string): WorkStandardFormulaRow => ({
  ...createFormulaRow(),
  rowId,
  inputOrder,
  materialName,
});

const formulaRows = [fr('f-b', '나', '원료 B'), fr('f-a', '가', '원료 A'), fr('f-x', '', '미지정 원료')];

const selfRow = (rowId: string, processName: string, inputFormulaRowIds: string[]): WorkStandardProcessRow => ({
  ...createEmptyProcessRow('self'),
  rowId,
  processMapId: 101,
  groupId: 11,
  groupName: '혼합작업장',
  processGroup: '혼합작업장',
  processId: 21,
  processName,
  inputFormulaRowIds,
});

const scrollRight = () =>
  fireEvent.scroll(screen.getByTestId('f1-grid-body-scroll'), { target: { scrollLeft: 1000 } });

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
    const rows = [selfRow('process-1', '혼합', [])];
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

  it('stores the formula row IDs of confirmed labels in formula order, not click order', async () => {
    const onRowsChange = vi.fn();
    render(<WorkStandardProcessTab rows={[]} onRowsChange={onRowsChange} formulaRows={formulaRows} />);
    fireEvent.click(screen.getByRole('button', { name: '공정 추가' }));
    const processDialog = await screen.findByRole('dialog', { name: '공정 선택' });
    fireEvent.click(within(processDialog).getByRole('checkbox', { name: '혼합작업장 트리 선택' }));
    fireEvent.click(within(processDialog).getByRole('button', { name: '1건 추가' }));

    scrollRight();
    fireEvent.click(await screen.findByRole('button', { name: /투입원료 선택:/ }));
    const inputDialog = await screen.findByRole('dialog', { name: '투입원료 선택' });
    expect(within(inputDialog).getAllByRole('checkbox')).toHaveLength(2);
    fireEvent.click(within(inputDialog).getByRole('checkbox', { name: '가 · 원료 A' }));
    fireEvent.click(within(inputDialog).getByRole('checkbox', { name: '나 · 원료 B' }));
    fireEvent.click(within(inputDialog).getByRole('button', { name: '선택' }));

    await waitFor(() => {
      expect(onRowsChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ inputFormulaRowIds: ['f-b', 'f-a'], inputMaterials: '나 > 가' }),
        ]),
        true,
      );
    });
  });

  it('shows labels shared by several formula rows as one checkbox and links every row', async () => {
    const onRowsChange = vi.fn();
    const rows = [fr('f1', '가', '원료 A'), fr('f2', '가', '원료 A-2'), fr('f3', '나', '원료 C')];
    render(
      <WorkStandardProcessTab rows={[selfRow('p1', '혼합', [])]} onRowsChange={onRowsChange} formulaRows={rows} />,
    );
    scrollRight();
    fireEvent.click(await screen.findByRole('button', { name: /투입원료 선택:/ }));
    const inputDialog = await screen.findByRole('dialog', { name: '투입원료 선택' });
    expect(within(inputDialog).getAllByRole('checkbox')).toHaveLength(2);
    fireEvent.click(within(inputDialog).getByRole('checkbox', { name: '가 · 원료 A, 원료 A-2' }));
    fireEvent.click(within(inputDialog).getByRole('checkbox', { name: '나 · 원료 C' }));
    fireEvent.click(within(inputDialog).getByRole('button', { name: '선택' }));

    await waitFor(() => {
      expect(onRowsChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ inputFormulaRowIds: ['f1', 'f2', 'f3'], inputMaterials: '가 > 나' }),
        ]),
        true,
      );
    });
  });

  it('marks a partly linked label, and locks labels whose rows belong to another process', async () => {
    const rows = [fr('f1', '가', '원료 A'), fr('f2', '가', '원료 A-2'), fr('f3', '나', '원료 C')];
    render(
      <WorkStandardProcessTab
        rows={[selfRow('p1', '혼합', ['f1']), selfRow('p2', '건조', ['f3'])]}
        onRowsChange={vi.fn()}
        formulaRows={rows}
      />,
    );
    scrollRight();
    fireEvent.click(await screen.findByRole('button', { name: '투입원료 선택: 가' }));
    const inputDialog = await screen.findByRole('dialog', { name: '투입원료 선택' });
    expect(within(inputDialog).getByText('일부 연결')).toBeInTheDocument();
    expect(within(inputDialog).getByRole('checkbox', { name: '가 · 원료 A, 원료 A-2' })).not.toBeChecked();
    const locked = within(inputDialog).getByRole('checkbox', { name: '나 · 원료 C' });
    expect(locked).toBeDisabled();
    expect(within(inputDialog).getByText(/건조/)).toBeInTheDocument();
  });

  it('warns without blocking about formula rows no process links', async () => {
    const rows = [fr('f1', '가', '원료 A'), fr('f2', '가', '원료 A-2'), fr('f3', '나', '원료 C')];
    render(
      <WorkStandardProcessTab rows={[selfRow('p1', '혼합', ['f1'])]} onRowsChange={vi.fn()} formulaRows={rows} />,
    );
    const warning = screen.getByText(/연결되지 않은 배합비/);
    expect(warning).toHaveTextContent('2행 원료 A-2');
    expect(warning).toHaveTextContent('3행 원료 C');
    expect(warning.closest('[role="status"]')).not.toBeNull();
  });

  it('derives the displayed 투입원료 from the formula rows that still exist', async () => {
    const rows = [fr('f1', '가', '원료 A'), fr('f3', '나', '원료 C')];
    const row = selfRow('p1', '혼합', ['f1', 'f2-deleted', 'f3']);
    const { rerender } = render(<WorkStandardProcessTab rows={[row]} onRowsChange={vi.fn()} formulaRows={rows} />);
    scrollRight();
    expect(await screen.findByRole('button', { name: '투입원료 선택: 가 > 나' })).toBeInTheDocument();
    rerender(<WorkStandardProcessTab rows={[row]} onRowsChange={vi.fn()} formulaRows={[rows[0]]} />);
    expect(await screen.findByRole('button', { name: '투입원료 선택: 가' })).toBeInTheDocument();
  });
});

describe('picker confirm keeps untouched links', () => {
  const rows = [fr('f1', '가', '원료 A'), fr('f2', '가', '원료 A-2'), fr('f3', '나', '원료 C')];
  const open = async (processes: WorkStandardProcessRow[], name: string, onRowsChange = vi.fn()) => {
    render(<WorkStandardProcessTab rows={processes} onRowsChange={onRowsChange} formulaRows={rows} />);
    scrollRight();
    fireEvent.click((await screen.findAllByRole('button', { name }))[0]);
    return { onRowsChange, dialog: await screen.findByRole('dialog', { name: '투입원료 선택' }) };
  };
  const lastIds = (onRowsChange: ReturnType<typeof vi.fn>, rowId: string) => {
    const calls = onRowsChange.mock.calls;
    const last = calls[calls.length - 1]?.[0] as WorkStandardProcessRow[] | undefined;
    return last?.find((row) => row.rowId === rowId)?.inputFormulaRowIds;
  };

  it('keeps a partly linked label when the dialog is confirmed without toggling', async () => {
    const { onRowsChange, dialog } = await open([selfRow('p1', '혼합', ['f1'])], '투입원료 선택: 가');
    fireEvent.click(within(dialog).getByRole('button', { name: '선택' }));
    expect(await screen.findByRole('button', { name: '투입원료 선택: 가' })).toBeInTheDocument();
    expect(lastIds(onRowsChange, 'p1') ?? ['f1']).toEqual(['f1']);
  });

  it('keeps own links when another process uses the rest of the label', async () => {
    const { onRowsChange, dialog } = await open(
      [selfRow('p1', '혼합', ['f1']), selfRow('p2', '건조', ['f2'])],
      '투입원료 선택: 가',
    );
    expect(within(dialog).getByText(/일부 연결/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '선택' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(lastIds(onRowsChange, 'p1') ?? ['f1']).toEqual(['f1']);
    expect(screen.getAllByRole('button', { name: '투입원료 선택: 가' }).length).toBeGreaterThan(0);
  });

  it('shows a partly linked label as indeterminate and cycles check then uncheck', async () => {
    const { onRowsChange, dialog } = await open([selfRow('p1', '혼합', ['f1'])], '투입원료 선택: 가');
    const checkbox = within(dialog).getByRole('checkbox', { name: '가 · 원료 A, 원료 A-2' });
    expect(checkbox).toHaveAttribute('data-indeterminate', 'true');
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    fireEvent.click(within(dialog).getByRole('button', { name: '선택' }));
    await waitFor(() => expect(lastIds(onRowsChange, 'p1')).toEqual(['f1', 'f2']));
  });

  it('removes this process rows of a label on the second click of a partly linked label', async () => {
    const { onRowsChange, dialog } = await open([selfRow('p1', '혼합', ['f1', 'f3'])], '투입원료 선택: 가 > 나');
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '가 · 원료 A, 원료 A-2' }));
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '가 · 원료 A, 원료 A-2' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택' }));
    await waitFor(() => expect(lastIds(onRowsChange, 'p1')).toEqual(['f3']));
  });

  it('describes a locked or partial label through aria-describedby', async () => {
    const { dialog } = await open(
      [selfRow('p1', '혼합', []), selfRow('p2', '건조', ['f3'])],
      '투입원료 선택:',
    );
    const locked = within(dialog).getByRole('checkbox', { name: '나 · 원료 C' });
    expect(locked).toBeDisabled();
    const id = locked.getAttribute('aria-describedby');
    expect(id).toBeTruthy();
    expect(document.getElementById(id as string)).toHaveTextContent('건조');
  });
});

describe('process columns', () => {
  const columns = createProcessColumns({
    disabled: false,
    onChooseProcess: vi.fn(),
    onOpenProcessPicker: vi.fn(),
    onChooseInputMaterials: vi.fn(),
    onOpenInputPicker: vi.fn(),
  });

  it('drops the nine removed columns', () => {
    const fields = columns.map((column) => String(column.field));
    for (const removed of ['itemName', 'box', 'qty', 'area', 'workMinutes', 'method', 'place', 'equipment', 'container']) {
      expect(fields).not.toContain(removed);
    }
    expect(fields).toEqual(expect.arrayContaining(['tempFrom', 'durationFrom', 'rpmFrom', 'filterTool', 'remark']));
  });

  it('centers 투입원료', () => {
    expect(columns.find((column) => column.field === 'inputMaterials')?.align).toBe('center');
  });

  it('emphasizes the description of important rows only', () => {
    const description = columns.find((column) => column.field === 'description');
    const context = (important: boolean) => {
      const row = { ...createEmptyProcessRow('self'), important };
      return { row, rowId: row.rowId, column: description!, field: 'description' as const, value: '', rowIndex: 0 };
    };
    expect(description?.getCellStyle?.(context(true))).toMatchObject({ fontWeight: 700 });
    expect(description?.getCellStyle?.(context(false))).not.toHaveProperty('fontWeight');
  });
});
