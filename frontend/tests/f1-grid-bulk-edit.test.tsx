import { createRef } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { F1Grid, type F1GridColumn, type F1GridRef } from '../src/shared/components/f1-grid';

type Row = { id: string; name: string; locked: boolean; derived: string };
const rows: Row[] = [
  { id: '1', name: '가', locked: false, derived: '' },
  { id: '2', name: '나', locked: true, derived: '' },
  { id: '3', name: '다', locked: false, derived: '' },
  { id: '4', name: '라', locked: false, derived: '' },
];

describe('F1Grid 일괄 입력', () => {
  it('옵션을 지정하지 않은 컬럼에는 메뉴가 없다', () => {
    render(<F1Grid rows={rows} rowKey="id" columns={[{ field: 'name', headerName: '이름', editable: true }]} />);
    fireEvent.click(screen.getByRole('button', { name: '이름 컬럼 메뉴' }));
    expect(screen.queryByRole('menuitem', { name: '일괄 입력' })).not.toBeInTheDocument();
  });

  it('선택된 편집 가능 행만 행별 값 변경 로직을 거쳐 반영한다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    const columns: F1GridColumn<Row>[] = [{
      field: 'name', headerName: '이름', bulkEdit: true,
      editable: (row) => !row.locked,
      onValueChange: (row, value) => ({ name: String(value), derived: `${row.id}:${value}` }),
    }];
    render(<F1Grid ref={ref} rows={rows} columns={columns} rowKey="id" multiSelect initialSelectedRowIds={['1', '2', '3']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(3));
    fireEvent.click(screen.getByRole('button', { name: '이름 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('이름'), { target: { value: '변경' } });
    expect(ref.current?.getChanges().updatedRows).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows()).toEqual([
      { ...rows[0], name: '변경', derived: '1:변경' },
      rows[1],
      { ...rows[2], name: '변경', derived: '3:변경' },
      rows[3],
    ]);
  });

  it('선택된 편집 가능 셀이 없으면 메뉴가 비활성화된다', () => {
    render(<F1Grid rows={rows} rowKey="id" columns={[{ field: 'name', headerName: '이름', editable: true, bulkEdit: true }]} />);
    fireEvent.click(screen.getByRole('button', { name: '이름 컬럼 메뉴' }));
    expect(screen.getByRole('menuitem', { name: '일괄 입력' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('기준 행의 현재 값도 바로 선택 행에 적용할 수 있다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    render(<F1Grid ref={ref} rows={rows} rowKey="id" multiSelect initialSelectedRowIds={['1', '3']}
      columns={[{ field: 'name', headerName: '이름', editable: true, bulkEdit: true }]} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '이름 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: '일괄 입력' })).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows()[2].name).toBe('가');
  });

  it('취소하면 값을 반영하지 않는다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    render(<F1Grid ref={ref} rows={rows} rowKey="id" initialSelectedRowIds={['1']}
      columns={[{ field: 'name', headerName: '이름', editable: true, bulkEdit: true }]} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toEqual(['1']));
    fireEvent.click(screen.getByRole('button', { name: '이름 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('이름'), { target: { value: '변경' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
  });

  it('창이 열린 뒤 컬럼의 일괄 입력 옵션이 꺼지면 반영하지 않는다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    const column: F1GridColumn<Row> = { field: 'name', headerName: '이름', editable: true, bulkEdit: true };
    const { rerender } = render(<F1Grid ref={ref} rows={rows} columns={[column]} rowKey="id" initialSelectedRowIds={['1']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toEqual(['1']));
    fireEvent.click(screen.getByRole('button', { name: '이름 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('이름'), { target: { value: '변경' } });
    rerender(<F1Grid ref={ref} rows={rows} columns={[{ ...column, bulkEdit: false }]} rowKey="id" initialSelectedRowIds={['1']} />);
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
  });

  it('코드 도움창 patch는 기준 행과 호환되는 행에만 적용한다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    const columns: F1GridColumn<Row>[] = [{
      field: 'name', headerName: '코드', type: 'code', editable: true,
      bulkEdit: (row, source) => row.locked === source.locked,
      onOpenCodePicker: (_row, apply) => { apply({ name: 'NEW', derived: '코드명' }); },
    }];
    render(<F1Grid ref={ref} rows={rows} columns={columns} rowKey="id" multiSelect initialSelectedRowIds={['1', '2', '3']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(3));
    fireEvent.click(screen.getByRole('button', { name: '코드 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    expect(within(dialog).getByText(/2건/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '코드 선택' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows()).toEqual([
      { ...rows[0], name: 'NEW', derived: '코드명' }, rows[1],
      { ...rows[2], name: 'NEW', derived: '코드명' }, rows[3],
    ]);
  });

  it('코드 선택 중 기준 행이 변경되면 이전 조건으로 선택한 값을 적용하지 않는다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    const columns: F1GridColumn<Row>[] = [
      { field: 'name', headerName: '코드', type: 'code', editable: true,
        bulkEdit: (row, source) => row.locked === source.locked,
        onOpenCodePicker: (_row, apply) => apply({ name: 'NEW' }) },
      { field: 'locked', headerName: '조건', type: 'checkbox', editable: true },
    ];
    render(<F1Grid ref={ref} rows={rows} columns={columns} rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '코드 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.click(within(dialog).getByRole('button', { name: '코드 선택' }));
    act(() => ref.current?.setCellValue('1', 'locked', true));
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('일괄 입력 대상이 변경되었습니다.');
    expect(ref.current?.getRows().map((row) => row.name)).toEqual(rows.map((row) => row.name));
  });

  it('편집 플러그인이 거부한 행을 코드 도움창의 기준으로 사용하지 않는다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    const onOpenCodePicker = vi.fn((_row: Row, apply: (patch: Partial<Row>) => void) => apply({ name: 'NEW' }));
    render(<F1Grid ref={ref} rows={rows} rowKey="id" multiSelect initialSelectedRowIds={['1', '3']}
      columns={[{ field: 'name', headerName: '코드', type: 'code', editable: true, bulkEdit: true, onOpenCodePicker }]}
      editorPlugins={[{ canEdit: ({ row }) => row.id !== '1' }]} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '코드 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.click(within(dialog).getByRole('button', { name: '코드 선택' }));
    expect(onOpenCodePicker.mock.calls[0][0].id).toBe('3');
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.name)).toEqual(['가', '나', 'NEW', '라']);
  });

  it('숫자 입력을 지우면 일반 셀 편집처럼 null을 반영한다', async () => {
    type NumberRow = { id: string; amount: number | null };
    const ref = createRef<F1GridRef<NumberRow>>();
    render(<F1Grid ref={ref} rows={[{ id: '1', amount: 1 }, { id: '2', amount: 2 }]} rowKey="id" multiSelect
      initialSelectedRowIds={['1', '2']}
      columns={[{ field: 'amount', headerName: '금액', type: 'number', editable: true, bulkEdit: true }]} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '금액 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('금액'), { target: { value: '' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.amount)).toEqual([null, null]);
  });

  it('여러 줄 컬럼은 여러 줄 입력기로 편집한다', async () => {
    render(<F1Grid rows={rows} rowKey="id" initialSelectedRowIds={['1']}
      columns={[{ field: 'name', headerName: '내용', type: 'textarea', editable: true, bulkEdit: true }]} />);
    await waitFor(() => expect(screen.getByLabelText('1 행 선택').querySelector('input')).toBeChecked());
    fireEvent.click(screen.getByRole('button', { name: '내용 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    expect(within(screen.getByRole('dialog', { name: '일괄 입력' })).getByLabelText('내용').tagName).toBe('TEXTAREA');
  });

  it('체크박스 값을 선택 행에 적용한다', async () => {
    type CheckRow = { id: string; enabled: boolean };
    const ref = createRef<F1GridRef<CheckRow>>();
    render(<F1Grid ref={ref} rows={[{ id: '1', enabled: false }, { id: '2', enabled: false }]}
      columns={[{ field: 'enabled', headerName: '사용', type: 'checkbox', bulkEdit: true }]}
      rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '사용 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '사용' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.enabled)).toEqual([true, true]);
  });

  it('선택 옵션의 원래 숫자 타입을 보존한다', async () => {
    type SelectRow = { id: string; status: number };
    const ref = createRef<F1GridRef<SelectRow>>();
    render(<F1Grid ref={ref} rows={[{ id: '1', status: 1 }, { id: '2', status: 1 }]}
      columns={[{ field: 'status', headerName: '상태', type: 'select', editable: true, bulkEdit: true,
        options: [{ value: 1, label: '대기' }, { value: 2, label: '진행' }] }]}
      rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '상태 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.mouseDown(within(dialog).getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: '진행' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.status)).toEqual([2, 2]);
  });

  it('이미지 파일 선택 후 적용 전까지 원본을 변경하지 않는다', async () => {
    type ImageRow = { id: string; image: string };
    const ref = createRef<F1GridRef<ImageRow>>();
    render(<F1Grid ref={ref} rows={[{ id: '1', image: '' }, { id: '2', image: '' }]}
      columns={[{ field: 'image', headerName: '사진', type: 'image', editable: true, bulkEdit: true }]}
      rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '사진 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('사진 파일'), {
      target: { files: [new File(['image'], 'image.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(within(dialog).getByRole('img', { name: '사진' })).toBeInTheDocument());
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.image)).toEqual([
      expect.stringMatching(/^data:image\/png;base64,/), expect.stringMatching(/^data:image\/png;base64,/),
    ]);
  });

  it('행별 값 변경 오류가 나면 아무 행도 반영하지 않고 오류를 표시한다', async () => {
    const ref = createRef<F1GridRef<Row>>();
    const onValueChange = vi.fn((row: Row, value: unknown) => {
      if (row.id === '2') throw new Error('값을 확인해 주세요');
      return { name: String(value) };
    });
    render(<F1Grid ref={ref} rows={rows} rowKey="id" multiSelect initialSelectedRowIds={['1', '2']}
      columns={[{ field: 'name', headerName: '이름', editable: true, bulkEdit: true, onValueChange }]} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '이름 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('이름'), { target: { value: '변경' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('값을 확인해 주세요');
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
  });

  it.each([
    ['text', '바뀐 값', '바뀐 값'],
    ['textarea', '첫 줄\n둘째 줄', '첫 줄\n둘째 줄'],
    ['number', '12.3', '12.3'],
    ['decimal', '12.3', '12.3'],
    ['currency', '12.3', '12.3'],
    ['date', '2026-12-25', '2026-12-25'],
    ['time', '13:45', '13:45'],
    ['datetime', '2026-12-25T13:45', '2026-12-25T13:45'],
  ] as const)('%s 타입 값을 선택 행에 적용한다', async (type, input, expected) => {
    type ValueRow = { id: string; value: string };
    const ref = createRef<F1GridRef<ValueRow>>();
    const initial = type === 'date' ? '2026-12-10' : type === 'time' ? '10:00'
      : type === 'datetime' ? '2026-12-10T10:00' : '1';
    render(<F1Grid ref={ref} rows={[{ id: '1', value: initial }, { id: '2', value: initial }]}
      columns={[{ field: 'value', headerName: '항목', type, editable: true, bulkEdit: true, exactDecimal: true }]}
      rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '항목 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('항목'), { target: { value: input } });
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.value)).toEqual([expected, expected]);
  });

  it.each(['autocomplete', 'user'] as const)('%s 선택값의 원래 타입을 보존한다', async (type) => {
    type ValueRow = { id: string; value: number };
    const ref = createRef<F1GridRef<ValueRow>>();
    render(<F1Grid ref={ref} rows={[{ id: '1', value: 1 }, { id: '2', value: 1 }]}
      columns={[{ field: 'value', headerName: '담당', type, editable: true, bulkEdit: true,
        options: [{ value: 1, label: '하나' }, { value: 2, label: '둘' }],
        userOptions: [{ value: 1, label: '하나' }, { value: 2, label: '둘' }] }]}
      rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '담당 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    const input = within(dialog).getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '둘' } });
    fireEvent.click(await screen.findByRole('option', { name: /둘/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.value)).toEqual([2, 2]);
  });

  it('자동완성 컬럼은 목록에 없는 직접 입력도 반영한다', async () => {
    type ValueRow = { id: string; value: string };
    const ref = createRef<F1GridRef<ValueRow>>();
    render(<F1Grid ref={ref} rows={[{ id: '1', value: 'A' }, { id: '2', value: 'A' }]}
      columns={[{ field: 'value', headerName: '항목', type: 'autocomplete', editable: true, bulkEdit: true,
        options: [{ value: 'A', label: '하나' }] }]}
      rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '항목 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: '직접 입력' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.value)).toEqual(['직접 입력', '직접 입력']);
  });

  it('정확 소수값이 원본과 수치상 같으면 변경 행으로 표시하지 않는다', async () => {
    type DecimalRow = { id: string; value: string };
    const ref = createRef<F1GridRef<DecimalRow>>();
    render(<F1Grid ref={ref} rows={[{ id: '1', value: '1.0' }, { id: '2', value: '1.00' }]}
      columns={[{ field: 'value', headerName: '금액', type: 'decimal', exactDecimal: true, editable: true, bulkEdit: true }]}
      rowKey="id" multiSelect initialSelectedRowIds={['1', '2']} />);
    await waitFor(() => expect(ref.current?.getSelectedRowIds()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: '금액 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: '일괄 입력' })).getByRole('button', { name: '적용' }));
    expect(ref.current?.getChanges().updatedRows).toEqual([]);
  });
});
