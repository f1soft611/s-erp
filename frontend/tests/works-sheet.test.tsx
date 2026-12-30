import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionGroupActionBar, type PermissionActionGroupDefinition } from '../src/shared/components/PermissionGroup';
import { toSheetColumns } from '../src/pages/groupware/community/works/data/sheetColumns';
import { SheetView } from '../src/pages/groupware/community/works/components/SheetView';

const notify = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
const api = vi.hoisted(() => ({ fetchApp: vi.fn(), fetchRows: vi.fn(), saveRows: vi.fn(), importRows: vi.fn(), saveApp: vi.fn(), deleteApp: vi.fn(), fetchCharts: vi.fn() }));

vi.mock('../src/shared/context/notification', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/context/notification')>()),
  useNotification: () => notify,
}));
vi.mock('../src/pages/groupware/community/works/services/works.service', () => ({ ...api, WORKS_PAGE_SIZE: 100 }));
const excel = vi.hoisted(() => ({ readWorksWorkbook: vi.fn(), downloadWorksTemplate: vi.fn() }));
const gridExport = vi.hoisted(() => ({ exportGridRowsToExcel: vi.fn() }));
vi.mock('@f1soft/f1-grid/export/GridExcelExport', () => gridExport);
vi.mock('../src/pages/groupware/community/works/data/worksExcel', () => excel);
vi.mock('../src/shared/components/employee-picker', () => ({
  EmployeePickerDialog: ({ open, onChange }: any) =>
    open ? (
      <button type="button" onClick={() => onChange({ userId: 9, userNm: '이담당', departmentId: 4, departmentNm: '생산부' })}>
        이담당 고르기
      </button>
    ) : null,
}));

const column = (columnId: number, name: string, type: string, extra = {}) => ({
  columnId, name, type, required: false, options: [], autoFromColumnId: null, ...extra,
});
const app = (myLevel = 'write') => ({
  appId: 1, name: '정비대장', myLevel, updatedAt: 't', groups: [],
  columns: [column(1, '내용', 'TEXT', { required: true }), column(2, '담당자', 'USER'), column(3, '부서', 'DEPARTMENT')],
});
const page = {
  items: [{ rowId: 5, updatedAt: 'u1', values: { c1: '오일 교환', c2: 7, c3: 3 }, labels: { c2: '김담당', c3: '영업부' } }],
  total: 1, page: 1, size: 100,
};

beforeEach(() => {
  vi.clearAllMocks();
  api.fetchApp.mockResolvedValue(app());
  api.fetchRows.mockResolvedValue(page);
  api.fetchCharts.mockResolvedValue({ saved: false, items: [] });
  api.saveRows.mockResolvedValue(undefined);
});
afterEach(cleanup);

/** 화면에서는 페이지 머리줄(우측 상단)에 놓이는 버튼을 여기서 함께 그린다. */
function Harness() {
  const [actions, setActions] = useState<PermissionActionGroupDefinition[]>([]);
  return (
    <>
      <div data-testid="header-actions">
        <PermissionGroupActionBar groups={actions} />
      </div>
      <SheetView appId={1} defaultMember={null} onDirtyChange={vi.fn()} onAppsChanged={vi.fn()} onActionsChange={setActions} />
    </>
  );
}
const show = () => render(<Harness />);

async function pickOtherUser() {
  fireEvent.doubleClick(await screen.findByRole('gridcell', { name: '김담당' }));
  fireEvent.click(await screen.findByRole('button', { name: '담당자 선택' }));
  fireEvent.click(await screen.findByRole('button', { name: '이담당 고르기' }));
  await screen.findByRole('gridcell', { name: '이담당' });
}

describe('SheetView', () => {
  it('fills the department when a user is picked and saves the row', async () => {
    show();
    await pickOtherUser();
    expect(screen.getByRole('gridcell', { name: '생산부' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(api.saveRows).toHaveBeenCalledWith(1, {
      created: [], deleted: [],
      updated: [{ rowId: 5, updatedAt: 'u1', values: { c1: '오일 교환', c2: 9, c3: 4 } }],
    }));
    await waitFor(() => expect(notify.showSuccess).toHaveBeenCalled());
    expect(api.fetchRows).toHaveBeenCalledTimes(2);
  });

  it('keeps the edit and shows the message on conflict', async () => {
    api.saveRows.mockRejectedValue(new Error('다른 사용자가 먼저 저장한 행이 있습니다.'));
    show();
    await pickOtherUser();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('다른 사용자가 먼저 저장한 행이 있습니다.')).toBeTruthy();
    expect(screen.getByRole('gridcell', { name: '이담당' })).toBeTruthy();
    expect(api.fetchRows).toHaveBeenCalledTimes(1);
  });

  it('does not save a new row with an empty required cell', async () => {
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    fireEvent.click(await screen.findByRole('button', { name: '신규' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('입력값을 확인해 주세요.')).toBeTruthy();
    expect(api.saveRows).not.toHaveBeenCalled();
  });

  it('hides editing buttons from a reader', async () => {
    api.fetchApp.mockResolvedValue(app('read'));
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    expect(screen.queryByRole('button', { name: '저장' })).toBeNull();
    expect(screen.queryByRole('button', { name: '신규' })).toBeNull();
    expect(screen.queryByRole('button', { name: '컬럼 설정' })).toBeNull();
  });

  it('asks before searching over unsaved edits', async () => {
    show();
    await pickOtherUser();
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    expect(await screen.findByText('저장하지 않은 변경이 있습니다')).toBeTruthy();
    expect(api.fetchRows).toHaveBeenCalledTimes(1);
  });
});

describe('SheetView buttons', () => {
  it('puts search, new row and save in the page header and nothing above the grid', async () => {
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    const header = within(screen.getByTestId('header-actions'));
    await header.findByRole('button', { name: '저장' });
    const names = header.getAllByRole('button').map((button) => button.textContent);
    expect(names).toEqual(['신규', '조회', '저장', '엑셀 올리기']);
    expect(screen.queryByRole('button', { name: '행 추가' })).toBeNull();
    expect(screen.queryByRole('button', { name: '선택 삭제' })).toBeNull();
    // 표 이름은 그리드 위(차트 줄 왼쪽)에 보인다.
    expect(screen.getByRole('heading', { name: '정비대장' })).toBeTruthy();
  });
});

describe('SheetView paste', () => {
  const paste = async (cellName: string, text: string) => {
    fireEvent.click(await screen.findByRole('gridcell', { name: cellName }));
    fireEvent.paste(screen.getByRole('grid'), { clipboardData: { getData: () => text } });
  };
  const save = () => fireEvent.click(screen.getByRole('button', { name: '저장' }));

  it('ignores text pasted over a picker cell', async () => {
    show();
    await paste('김담당', '99');
    save();
    await paste('오일 교환', '필터 교환');
    save();
    await waitFor(() => expect(api.saveRows).toHaveBeenCalledTimes(1));
    expect(api.saveRows.mock.calls[0][1].updated[0].values).toEqual({ c1: '필터 교환', c2: 7, c3: 3 });
  });
});

describe('SheetView review fixes', () => {
  it('clears the name and the department when a user cell is deleted', async () => {
    show();
    fireEvent.click(await screen.findByRole('gridcell', { name: '김담당' }));
    // 칸을 누르면 행도 선택된다. 선택을 풀어야 Delete가 행 삭제가 아니라 칸 비우기가 된다.
    fireEvent.click(screen.getAllByRole<HTMLInputElement>('checkbox').filter((box) => box.checked)[0]);
    expect(screen.getAllByRole<HTMLInputElement>('checkbox').some((box) => box.checked)).toBe(false);
    fireEvent.keyDown(screen.getByRole('gridcell', { name: '김담당' }), { key: 'Delete' });
    expect(screen.queryByRole('gridcell', { name: '김담당' })).toBeNull();
    expect(screen.queryByRole('gridcell', { name: '영업부' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(api.saveRows).toHaveBeenCalled());
    expect(api.saveRows.mock.calls[0][1].updated[0].values).toEqual({ c1: '오일 교환', c2: null, c3: null });
  });

  it('cannot send saved rows again when the reload after saving fails', async () => {
    api.fetchRows.mockResolvedValueOnce(page).mockRejectedValueOnce(new Error('조회에 실패했습니다.'));
    show();
    await pickOtherUser();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('조회에 실패했습니다.')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(api.saveRows).toHaveBeenCalledTimes(1);
  });

  it('reads the latest table definition before opening the settings', async () => {
    api.fetchApp.mockResolvedValue(app('admin'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: '컬럼 설정' }));
    await screen.findByRole('dialog', { name: '컬럼 설정' });
    expect(api.fetchApp).toHaveBeenCalledTimes(2);
  });
});

describe('SheetView search area', () => {
  it('searches by Enter in the common search box and tells the result count', async () => {
    show();
    expect(await screen.findByText('조회 결과 총 1건입니다.')).toBeTruthy();
    const box = screen.getByRole('textbox', { name: '업무 표 빠른 검색' });
    fireEvent.change(box, { target: { value: ' 오일 ' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(api.fetchRows).toHaveBeenLastCalledWith(1, expect.objectContaining({ page: 1, keyword: '오일' })));
  });

  it('offers a detail search for the table columns', async () => {
    api.fetchApp.mockResolvedValue({ ...app(), columns: [...app().columns, column(4, '점검일', 'DATE')] });
    show();
    expect(await screen.findByRole('button', { name: '상세 검색 열기' })).toBeTruthy();
  });
});

describe('업무 표 칸 설정', () => {
  const columns = (items: ReturnType<typeof column>[]) => toSheetColumns(items as never, true, () => undefined);

  it('centers date and select columns', () => {
    const made = columns([column(1, '점검일', 'DATE'), column(2, '상태', 'SELECT'), column(3, '내용', 'TEXT')]);
    expect(made.map((item) => item.align)).toEqual(['center', 'center', undefined]);
  });

  it('turns on bulk input only for the columns that ask for it', () => {
    const made = columns([column(1, '내용', 'TEXT', { bulkEdit: true }), column(2, '비고', 'TEXT')]);
    expect(made.map((item) => Boolean(item.bulkEdit))).toEqual([true, false]);
  });

  it('fills the picked user and department into every selected row at once', async () => {
    api.fetchApp.mockResolvedValue({
      ...app(),
      columns: [column(1, '내용', 'TEXT'), column(2, '담당자', 'USER', { bulkEdit: true }), column(3, '부서', 'DEPARTMENT')],
    });
    api.fetchRows.mockResolvedValue({
      ...page,
      items: [page.items[0], { rowId: 6, updatedAt: 'u2', values: { c1: '벨트 교체' }, labels: {} }],
      total: 2,
    });
    show();
    await screen.findByRole('gridcell', { name: '벨트 교체' });
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    fireEvent.click(screen.getByRole('button', { name: '담당자 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.click(within(dialog).getByRole('button', { name: '담당자 선택' }));
    fireEvent.click(await screen.findByRole('button', { name: '이담당 고르기', hidden: true }));
    expect(within(dialog).getByDisplayValue('이담당')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    await waitFor(() => expect(screen.getAllByRole('gridcell', { name: '생산부' })).toHaveLength(2));
    fireEvent.click(await screen.findByRole('button', { name: '저장' }));
    await waitFor(() => expect(api.saveRows).toHaveBeenCalled());
    expect(api.saveRows.mock.calls[0][1].updated.map((row: any) => [row.values.c2, row.values.c3])).toEqual([[9, 4], [9, 4]]);
  });
});

describe('업무 표 작성자·작성일시', () => {
  it('shows who wrote each row and when, and asks for the last month first', async () => {
    api.fetchRows.mockResolvedValue({ ...page, items: [{ ...page.items[0], createdByName: '박작성', createdAt: '2026-12-30 09:15' }] });
    show();
    expect(await screen.findByRole('gridcell', { name: '박작성' })).toBeTruthy();
    expect(screen.getByRole('gridcell', { name: '2026-12-30 09:15' })).toBeTruthy();
    expect(api.fetchRows.mock.calls[0][1]).toMatchObject({ createdFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), createdTo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    expect(screen.getByRole('group', { name: '작성일 빠른 날짜 세팅' })).toBeTruthy();
  });

  it('reads the rows again each time the header search button is pressed', async () => {
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(api.fetchRows).toHaveBeenCalledTimes(2));
    await screen.findByRole('gridcell', { name: '오일 교환' });
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(api.fetchRows).toHaveBeenCalledTimes(3));
  });

  it('shows the grid spinner while the rows are being read', async () => {
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    let finish: (value: typeof page) => void = () => undefined;
    api.fetchRows.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(screen.getByRole('grid', { name: '업무 표' }).getAttribute('aria-busy')).toBe('true'));
    finish(page);
    await waitFor(() => expect(screen.getByRole('grid', { name: '업무 표' }).getAttribute('aria-busy')).toBeNull());
    expect(await screen.findByRole('gridcell', { name: '오일 교환' })).toBeTruthy();
  });


  it('offers the change history of each saved row, also to readers', async () => {
    api.fetchApp.mockResolvedValue(app('read'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: '변경 이력 보기' }));
    expect(await screen.findByRole('dialog', { name: '변경 이력' })).toBeTruthy();
  });

  it('exports every row of the current search from the grid right click menu', async () => {
    api.fetchRows.mockResolvedValue({ ...page, total: 2 });
    gridExport.exportGridRowsToExcel.mockResolvedValue(undefined);
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    api.fetchRows
      .mockResolvedValueOnce({ items: page.items, total: 2, page: 1, size: 500 })
      .mockResolvedValueOnce({ items: [{ ...page.items[0], rowId: 6 }], total: 2, page: 2, size: 500 });
    expect(screen.queryByRole('button', { name: '내려받기' })).toBeNull();
    fireEvent.contextMenu(screen.getByRole('gridcell', { name: '오일 교환' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '엑셀 내보내기' }));
    await waitFor(() => expect(gridExport.exportGridRowsToExcel).toHaveBeenCalled());
    const [exported, rows] = gridExport.exportGridRowsToExcel.mock.calls[0];
    expect(rows).toHaveLength(2);
    expect(exported.map((column: { field: string }) => column.field)).not.toContain('history');
    expect(api.fetchRows).toHaveBeenLastCalledWith(1, expect.objectContaining({ page: 2 }), 500);
  });

  it('registers the rows of an uploaded file and keeps the window open on errors', async () => {
    excel.readWorksWorkbook.mockResolvedValue([{ rowNumber: 2, values: { 내용: '가' } }]);
    api.importRows.mockRejectedValueOnce(new Error('2행 담당자: 사용자를 찾을 수 없습니다.')).mockResolvedValue(1);
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    fireEvent.click(await screen.findByRole('button', { name: '엑셀 올리기' }));
    fireEvent.change(await screen.findByLabelText('엑셀 파일 선택'), { target: { files: [new File(['x'], 'a.xlsx')] } });
    fireEvent.click(await screen.findByRole('button', { name: '1행 등록' }));
    expect(await screen.findByText('2행 담당자: 사용자를 찾을 수 없습니다.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '1행 등록' }));
    await waitFor(() => expect(notify.showSuccess).toHaveBeenCalled());
    expect(api.importRows).toHaveBeenLastCalledWith(1, [{ rowNumber: 2, values: { 내용: '가' } }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('offers adding a row but not inserting one at a position', async () => {
    show();
    fireEvent.contextMenu(await screen.findByRole('gridcell', { name: '오일 교환' }));
    expect(await screen.findByRole('menuitem', { name: '행 추가' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /행 삽입/ })).toBeNull();
  });

  it('copies the selected row as a new row without its writer or history', async () => {
    show();
    fireEvent.contextMenu(await screen.findByRole('gridcell', { name: '오일 교환' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '행 복사' }));
    await waitFor(() => expect(screen.getAllByRole('gridcell', { name: '오일 교환' })).toHaveLength(2));
    expect(screen.getAllByRole('button', { name: '변경 이력 보기' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(api.saveRows).toHaveBeenCalledWith(1, {
      created: [{ values: { c1: '오일 교환', c2: 7, c3: 3 } }], updated: [], deleted: [],
    }));
  });

  it('enables save only while there is something to save', async () => {
    show();
    await screen.findByRole('gridcell', { name: '오일 교환' });
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: '저장' });
    expect(save.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '신규' }));
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: '저장' }).disabled).toBe(false));
  });

  it('shows a small spinner in the save button while saving', async () => {
    let finish: () => void = () => undefined;
    api.saveRows.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    show();
    await pickOtherUser();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByRole('progressbar', { name: '저장 중' })).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '저장' }).disabled).toBe(true);
    finish();
    await waitFor(() => expect(screen.queryByRole('progressbar', { name: '저장 중' })).toBeNull());
  });
});
