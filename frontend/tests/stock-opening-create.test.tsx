import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
import { StockOpeningCreatePage } from '../src/pages/materials/stock/opening/create/StockOpeningCreatePage';
import { createStockOpeningColumns, createStockOpeningRow } from '../src/pages/materials/stock/opening/create/data/stockOpeningColumns';
import type { StockOpeningItem } from '../src/pages/materials/stock/opening/create/types/stockOpening.types';
import { getSystemDate } from '../src/shared/services/systemDateService';
import { NotificationProvider } from '../src/shared/context/NotificationContext';

// 작성 기준일은 서버 날짜(GET /api/v1/common/system-date)로 채운다.
vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/systemDateService')>()),
  getSystemDate: vi.fn(async () => '2026-12-05'),
}));

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() };
});

vi.mock('../src/pages/co/master/warehouse/services/warehouseManagement.service', () => ({
  fetchWarehouses: vi.fn(async () => [{ warehouseId: 5, warehouseName: '자재창고' }]),
}));

const apiGetMock = vi.mocked(apiGet);
const apiPostMock = vi.mocked(apiPost);
const apiPutMock = vi.mocked(apiPut);

function openingItem(useAt: 'Y' | 'N' = 'Y'): StockOpeningItem {
  return {
    stockOpeningId: 900,
    openingNo: 'SB-20261205-0001',
    openingDt: '2026-12-01',
    useAt,
    remark: null,
    details: [{
      stockOpeningDetailId: 11, lineNo: 1, materialId: 101, materialCode: 'M-101', materialName: '품목 101',
      materialSpec: null, unit: 'KG', warehouseId: 5, warehouseName: '자재창고', locationCode: '', locationName: null,
      openingQty: 120, manufactureDt: '2026-10-01', expireDt: null, lotNo: 'L-001', remark: null,
    }],
  };
}

type Permissions = { read: boolean; create?: boolean; update?: boolean; delete?: boolean };

function renderPage({
  mode,
  stockOpeningId,
  permissions = { read: true, create: true, update: true, delete: true },
}: {
  mode: 'create' | 'edit' | 'view';
  stockOpeningId?: number;
  permissions?: Permissions;
}) {
  const router = createMemoryRouter([{
    path: '/',
    element: (
      <StockOpeningCreatePage
        selectedModule={{ id: 'materials', name: '구매자재', icon: null, tree: [], menus: [] }}
        currentMenuName="기초재고등록"
        breadcrumbItems={['구매자재', '재고관리', '기초재고등록']}
        content={{ title: '기초재고등록', description: '', cards: [], items: [] }}
        selectedMenuPermissions={permissions}
        mode={mode}
        stockOpeningId={stockOpeningId}
      />
    ),
  }], { initialEntries: ['/'] });
  return render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
}

describe('StockOpeningCreatePage', () => {
  let current: StockOpeningItem;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSystemDate).mockResolvedValue('2026-12-05');
    current = openingItem();
    apiGetMock.mockImplementation(async (path: string) => {
      if (path === '/api/v1/materials/stock-openings/900') return { item: current };
      return { resultList: [] };
    });
    apiPutMock.mockImplementation(async () => ({ item: current }));
  });

  it('신규: 기준일은 서버 날짜, 중복 안내를 보이고 행이 없으면 저장할 수 없다', async () => {
    renderPage({ mode: 'create' });
    await waitFor(() => expect(screen.getByRole('textbox', { name: /^기준일/ })).toHaveValue('2026-12-05'));
    expect(screen.getByText('이미 입력한 기초재고는 기초재고현황에서 확인하세요.')).toBeInTheDocument();
    expect(screen.getByLabelText('문서번호')).toHaveValue('');
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '행 추가' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '엑셀 양식' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '엑셀 업로드' })).toBeEnabled();
  });

  it('신규: 행을 추가하면 저장이 켜지고, 품목·창고·수량이 비면 저장 요청 없이 입력 오류를 보인다', async () => {
    renderPage({ mode: 'create' });
    await waitFor(() => expect(screen.getByRole('textbox', { name: /^기준일/ })).toHaveValue('2026-12-05'));
    fireEvent.click(screen.getByRole('button', { name: '행 추가' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('품목을 선택해 주세요.')).toBeInTheDocument();
    expect(screen.getByText('창고를 선택해 주세요.')).toBeInTheDocument();
    expect(screen.getByText('수량은 0보다 커야 합니다.')).toBeInTheDocument();
    expect(apiPostMock).not.toHaveBeenCalled();
  });

  it('신규 권한이 없으면 저장·행 추가·엑셀 업로드를 숨긴다', async () => {
    renderPage({ mode: 'create', permissions: { read: true, update: true } });
    await screen.findByLabelText('문서번호');
    expect(screen.queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '행 추가' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '엑셀 업로드' })).not.toBeInTheDocument();
  });

  it('수정: 저장된 문서를 불러와 비고를 고치면 저장이 켜지고 PUT 요청에 행 ID·Location을 싣는다', async () => {
    renderPage({ mode: 'edit', stockOpeningId: 900 });
    await waitFor(() => expect(screen.getByLabelText('문서번호')).toHaveValue('SB-20261205-0001'));
    expect(screen.getByRole('textbox', { name: /^기준일/ })).toHaveValue('2026-12-01');
    // 수정 모드에서는 서버 기준일로 기준일을 덮어쓰지 않는다.
    expect(getSystemDate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: '비고' }), { target: { value: ' 실사 재고 ' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPutMock).toHaveBeenCalledTimes(1));
    expect(apiPutMock).toHaveBeenCalledWith('/api/v1/materials/stock-openings/900', {
      openingDt: '2026-12-01',
      remark: '실사 재고',
      details: [{
        stockOpeningDetailId: 11, materialId: 101, warehouseId: 5, locationCode: '', openingQty: 120,
        manufactureDt: '2026-10-01', remark: null,
      }],
    });
    // 저장 후에는 같은 문서를 유지하고 변경 없음 상태로 돌아간다.
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
  });

  it('수정: 기준일을 오늘 이후로 바꾸면 저장 요청 없이 오류를 보인다', async () => {
    renderPage({ mode: 'edit', stockOpeningId: 900 });
    await waitFor(() => expect(screen.getByLabelText('문서번호')).toHaveValue('SB-20261205-0001'));
    fireEvent.change(screen.getByRole('textbox', { name: /^기준일/ }), { target: { value: '2026-12-06' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('기준일은 오늘 이후로 입력할 수 없습니다.')).toBeInTheDocument();
    expect(apiPutMock).not.toHaveBeenCalled();
  });

  it('수정: 서버 오류는 화면 안 메시지로 보이고 변경 상태를 유지한다', async () => {
    apiPutMock.mockRejectedValueOnce(new Error('재고가 부족합니다.'));
    renderPage({ mode: 'edit', stockOpeningId: 900 });
    await waitFor(() => expect(screen.getByLabelText('문서번호')).toHaveValue('SB-20261205-0001'));
    fireEvent.change(screen.getByRole('textbox', { name: '비고' }), { target: { value: '메모' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('재고가 부족합니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
  });

  it('취소된 문서는 안내만 보이고 저장·행 추가가 없다', async () => {
    current = openingItem('N');
    renderPage({ mode: 'edit', stockOpeningId: 900 });
    expect(await screen.findByText('취소된 기초재고입니다. 조회만 할 수 있습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '행 추가' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '비고' })).toBeDisabled();
  });

  it('조회 모드는 읽기 전용이다', async () => {
    renderPage({ mode: 'view', stockOpeningId: 900 });
    await waitFor(() => expect(screen.getByLabelText('문서번호')).toHaveValue('SB-20261205-0001'));
    expect(screen.queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '비고' })).toBeDisabled();
  });
});

describe('기초재고 그리드 열', () => {
  const saved = { ...createStockOpeningRow(), stockOpeningDetailId: 11, materialId: 101 };
  const fresh = createStockOpeningRow();
  const columns = createStockOpeningColumns({ editable: true, warehouseOptions: [], wmsEnabled: true });
  const column = (field: string) => columns.find((item) => item.field === field);
  const editableFor = (field: string, row: typeof saved) => {
    const editable = column(field)?.editable;
    return typeof editable === 'function' ? editable(row) : editable;
  };

  it('저장된 행의 품목·제조일은 읽기 전용이고 신규 행은 편집할 수 있다', () => {
    expect(editableFor('materialCode', saved)).toBe(false);
    expect(editableFor('manufactureDt', saved)).toBe(false);
    expect(editableFor('materialCode', fresh)).toBe(true);
    expect(editableFor('manufactureDt', fresh)).toBe(true);
    expect(editableFor('openingQty', saved)).toBe(true);
  });

  it('LOT번호·소비기한은 읽기 전용이고 Location 열은 창고 뒤에 둔다(WMS 사용 시)', () => {
    expect(column('lotNo')?.editable).toBe(false);
    expect(column('expireDt')?.editable).toBe(false);
    const fields = columns.map((item) => String(item.field));
    expect(fields.indexOf('locationCode')).toBe(fields.indexOf('warehouseId') + 1);
    expect(createStockOpeningColumns({ editable: true, warehouseOptions: [] }).some((item) => item.field === 'locationCode')).toBe(false);
  });

  it('수량 열은 소수점 계약(materials.stockOpening)의 숫자 열이다', () => {
    expect(column('openingQty')).toMatchObject({ type: 'number', required: true });
  });
});
