import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet } from '../src/shared/services/apiClient';
import { PurchaseOutboundCreatePage } from '../src/pages/materials/outbound/create/PurchaseOutboundCreatePage';
import {
  CLEARED_LOT_PATCH,
  createPurchaseOutboundColumns,
  type PurchaseOutboundRow,
} from '../src/pages/materials/outbound/create/data/purchaseOutboundColumns';
import {
  candidateToRow,
  createPurchaseOutbound,
  fetchOutboundLotSuggestion,
  getPurchaseOutbound,
  searchOutboundCandidates,
  updatePurchaseOutbound,
} from '../src/pages/materials/outbound/create/services/purchaseOutbound.service';
import type {
  PurchaseOutboundCandidate,
  PurchaseOutboundItem,
  PurchaseOutboundLotSuggestion,
} from '../src/pages/materials/outbound/create/types/purchaseOutbound.types';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { fetchLocationDefaults } from '../src/shared/components/location-picker/locationPicker.service';

// 출고 재고 연결(20261205_002) 6.1: FEFO 제안·행 분할·LOT 도움창·재제안 확인·재고 연결 이전 행.
vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/systemDateService')>()),
  getSystemDate: vi.fn(async () => '2026-12-05'),
}));

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

vi.mock('../src/shared/components/location-picker/locationPicker.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/components/location-picker/locationPicker.service')>()),
  fetchLocationDefaults: vi.fn(),
}));

vi.mock('../src/pages/materials/outbound/create/services/purchaseOutbound.service', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../src/pages/materials/outbound/create/services/purchaseOutbound.service')
  >();
  return {
    ...actual,
    createPurchaseOutbound: vi.fn(),
    updatePurchaseOutbound: vi.fn(),
    getPurchaseOutbound: vi.fn(),
    searchOutboundCandidates: vi.fn(),
    fetchOutboundLotSuggestion: vi.fn(),
    fetchWarehouseOptions: vi.fn(async () => [
      { value: '5', label: '원재료창고' },
      { value: '6', label: '부재료창고' },
    ]),
  };
});

vi.mock('../src/pages/dashboard/services/profileSettings.service', () => ({
  fetchMyProfile: vi.fn(async () => ({ userId: 'user01', employeeId: 7, name: '홍길동', departmentName: '생산지원팀' })),
}));

const apiGetMock = vi.mocked(apiGet);
const searchMock = vi.mocked(searchOutboundCandidates);
const suggestMock = vi.mocked(fetchOutboundLotSuggestion);
const createMock = vi.mocked(createPurchaseOutbound);
const updateMock = vi.mocked(updatePurchaseOutbound);
const getMock = vi.mocked(getPurchaseOutbound);
const defaultsMock = vi.mocked(fetchLocationDefaults);

const ALL: MenuPermission = { read: true, create: true, update: true, delete: true };

function candidate(id: number): PurchaseOutboundCandidate {
  return {
    purchaseOutboundRequestDetailId: id,
    requestNo: 'MQ-20261124-0001',
    requestDt: '2026-11-24',
    requesterName: '홍길동',
    requestDeptName: '생산지원팀',
    lineNo: 1,
    materialId: 100 + id,
    materialCode: `M${id}`,
    materialName: `품목 ${id}`,
    materialSpec: null,
    unit: 'EA',
    requestQty: 10,
    outboundQty: 4,
    remainQty: 6,
    outRequestDt: '2026-11-25',
    warehouseId: 5,
    warehouseName: '원재료창고',
    useTypeName: '생산',
    requestRemark: null,
  };
}

function suggestion(overrides: Partial<PurchaseOutboundLotSuggestion> = {}): PurchaseOutboundLotSuggestion {
  return {
    purchaseOutboundRequestDetailId: 51,
    materialId: 151,
    warehouseId: 5,
    requestedQty: 6,
    suggestedQty: 6,
    shortageQty: 0,
    rows: [
      { lotId: 900, lotNo: 'L-A', locationCode: 'A-01', outboundQty: 4, stockQty: 4, manufactureDt: null, expireDt: '2027-01-01' },
      { lotId: 901, lotNo: 'L-B', locationCode: 'A-01', outboundQty: 2, stockQty: 9, manufactureDt: null, expireDt: null },
    ],
    ...overrides,
  };
}

function oneLot(): PurchaseOutboundLotSuggestion {
  return suggestion({
    rows: [{ lotId: 900, lotNo: 'L-A', locationCode: 'A-01', outboundQty: 6, stockQty: 12, manufactureDt: null, expireDt: null }],
  });
}

function savedItem(lotId: number | null): PurchaseOutboundItem {
  return {
    purchaseOutboundId: 200,
    outboundNo: 'MO-20261125-0001',
    outboundDt: '2026-11-25',
    outbounderName: '홍길동',
    useAt: 'Y',
    remark: null,
    createdByName: '홍길동',
    createdAt: '2026-11-25 08:38',
    updatedByName: null,
    updatedAt: null,
    details: [{
      purchaseOutboundDetailId: 500,
      lineNo: 1,
      purchaseOutboundRequestDetailId: 400,
      requestNo: 'MQ-20261124-0001',
      requestLineNo: 1,
      materialId: 101,
      materialCode: 'M-101',
      materialName: '품목 101',
      materialSpec: null,
      unit: 'EA',
      requestQty: 10,
      otherOutboundQty: 4,
      remainQty: 6,
      outboundQty: 6,
      outRequestDt: '2026-11-25',
      warehouseId: 5,
      warehouseName: '원재료창고',
      useTypeName: '생산',
      closeAt: 'N',
      remark: null,
      locationCode: lotId === null ? null : 'A-01',
      lotId,
      lotNo: lotId === null ? null : 'L-OLD',
    }],
  };
}

// F1Grid는 화면보다 넓으면 보이는 열만 그린다. jsdom 폭을 넓혀 오른쪽 LOT·재고수량 칸까지 그리게 한다.
const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

describe('purchase outbound stock link (create page)', () => {
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 4000 });
  });
  afterAll(() => {
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    defaultsMock.mockResolvedValue({ wmsEnabled: false, defaults: [] });
    searchMock.mockResolvedValue([candidate(51)]);
    suggestMock.mockResolvedValue(suggestion());
    createMock.mockResolvedValue(savedItem(900));
    apiGetMock.mockImplementation(async (path: string) => {
      if (path.startsWith('/api/v1/materials/outbound-stock-lots')) {
        return {
          resultList: [
            { lotId: 900, lotNo: 'L-A', materialId: 151, warehouseId: 5, locationCode: 'A-01', stockQty: 4, manufactureDt: null, expireDt: '2027-01-01', receiptDt: '2026-12-01' },
            { lotId: 902, lotNo: 'L-C', materialId: 151, warehouseId: 5, locationCode: 'B-02', stockQty: 20, manufactureDt: null, expireDt: null, receiptDt: '2026-12-02' },
          ],
        };
      }
      return { resultList: [] };
    });
  });

  const grid = () => within(screen.getByRole('grid', { name: '자재출고 상세 목록' }));
  // 행을 담거나 고치면 그리드를 새로 만들므로 기다리는 동안 매번 그리드를 다시 찾는다.
  const cell = (name: string | RegExp, index = 0) => waitFor(() => {
    const found = grid().getAllByRole('gridcell', { name });
    expect(found.length).toBeGreaterThan(index);
    return found[index];
  }, { timeout: 4000 });

  async function loadCandidate() {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '의뢰 불러오기' }));
    const dialog = await screen.findByRole('dialog');
    const picker = within(dialog).getByRole('grid', { name: '출고 대상 의뢰 품목 목록' });
    await within(picker).findByText('품목 51');
    fireEvent.click(within(picker).getByLabelText('51 행 선택'));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택 불러오기 (1)' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }

  async function editQty(value: string) {
    // 잔량(6)과 출고수량(6)이 같으므로 두 번째 칸이 출고수량이다.
    fireEvent.doubleClick(await cell(/^6$/, 1));
    const editor = await screen.findByRole('spinbutton');
    fireEvent.change(editor, { target: { value } });
    fireEvent.keyDown(editor, { key: 'Enter' });
  }

  it('fills the rows from the FEFO suggestion, splitting one request item per LOT, and saves each LOT row', async () => {
    await loadCandidate();
    expect(suggestMock).toHaveBeenCalledWith({ requestDetailId: 51, warehouseId: 5, qty: null, excludeOutboundId: null });
    await cell('L-A');
    await cell('L-B');
    expect(grid().getByRole('columnheader', { name: 'LOT번호' })).toBeInTheDocument();
    expect(grid().getByRole('columnheader', { name: '재고수량' })).toBeInTheDocument();
    // WMS를 쓰지 않으면 Location 칸이 없고 서버가 ''로 고정하므로 제안의 Location이 payload에 실려도 서버가 무시한다.
    expect(grid().queryByRole('columnheader', { name: 'Location' })).not.toBeInTheDocument();
    expect(screen.queryByText(/재고가 .* 부족/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0].details).toMatchObject([
      { purchaseOutboundDetailId: null, purchaseOutboundRequestDetailId: 51, outboundQty: 4, warehouseId: 5, lotId: 900 },
      { purchaseOutboundDetailId: null, purchaseOutboundRequestDetailId: 51, outboundQty: 2, warehouseId: 5, lotId: 901 },
    ]);
  });

  it('shows the Location column when WMS is on and sends the Location of the suggested LOT', async () => {
    defaultsMock.mockResolvedValue({ wmsEnabled: true, defaults: [] });
    await loadCandidate();
    await cell('L-A');
    expect(await waitFor(() => grid().getByRole('columnheader', { name: 'Location' }))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0].details).toMatchObject([{ locationCode: 'A-01' }, { locationCode: 'A-01' }]);
  });

  it('tells the user how much stock is short and still lets the server decide on save', async () => {
    suggestMock.mockResolvedValue(suggestion({ suggestedQty: 4, shortageQty: 2, rows: suggestion().rows.slice(0, 1) }));
    await loadCandidate();
    expect(await screen.findByText(/M51 품목 51: 출고창고 재고가 2EA 부족해 가능한 수량만 채웠습니다/)).toBeInTheDocument();
    createMock.mockRejectedValue(new Error('재고가 부족합니다.'));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('재고가 부족합니다.')).toBeInTheDocument();
  });

  it('falls back to a plain row and asks for a manual LOT when the suggestion cannot be loaded', async () => {
    suggestMock.mockRejectedValue(new Error('의뢰 상세를 찾을 수 없습니다.'));
    await loadCandidate();
    expect(await screen.findByText('의뢰 상세를 찾을 수 없습니다. LOT번호를 직접 선택해 주세요.')).toBeInTheDocument();
    await cell('품목 51');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('LOT번호를 선택해 주세요.')).toBeInTheDocument();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('opens the LOT picker with the row item and warehouse and applies the chosen LOT', async () => {
    suggestMock.mockResolvedValue(oneLot());
    await loadCandidate();
    fireEvent.doubleClick(await cell('L-A'));
    fireEvent.click(await screen.findByRole('button', { name: 'LOT번호 선택' }));
    const dialog = await screen.findByRole('dialog', { name: '출고 LOT 선택' });
    expect(within(dialog).getByLabelText('품목')).toHaveValue('M51 품목 51');
    expect(within(dialog).getByLabelText('출고창고')).toHaveValue('원재료창고');
    await within(dialog).findByRole('gridcell', { name: 'L-C' }, { timeout: 4000 });
    expect(apiGetMock).toHaveBeenCalledWith(
      '/api/v1/materials/outbound-stock-lots?materialId=151&warehouseId=5',
      expect.anything(),
    );
    fireEvent.doubleClick(within(dialog).getByRole('gridcell', { name: 'L-C' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '출고 LOT 선택' })).not.toBeInTheDocument());
    await cell('L-C');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0].details).toMatchObject([{ lotId: 902, outboundQty: 6 }]);
  });

  it('keeps the current LOT when the LOT picker is closed', async () => {
    suggestMock.mockResolvedValue(oneLot());
    await loadCandidate();
    fireEvent.doubleClick(await cell('L-A'));
    fireEvent.click(await screen.findByRole('button', { name: 'LOT번호 선택' }));
    const dialog = await screen.findByRole('dialog', { name: '출고 LOT 선택' });
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '출고 LOT 선택' })).not.toBeInTheDocument());
    await cell('L-A');
  });

  it('suggests again without asking when the quantity changes on rows the user did not pick', async () => {
    suggestMock.mockResolvedValue(oneLot());
    await loadCandidate();
    await cell('L-A');
    suggestMock.mockResolvedValue({
      ...oneLot(), requestedQty: 3, suggestedQty: 3,
      rows: [{ lotId: 901, lotNo: 'L-B', locationCode: 'A-01', outboundQty: 3, stockQty: 9, manufactureDt: null, expireDt: null }],
    });
    await editQty('3');
    await waitFor(() => expect(suggestMock).toHaveBeenLastCalledWith({ requestDetailId: 51, warehouseId: 5, qty: 3, excludeOutboundId: null }));
    expect(screen.queryByRole('dialog', { name: '확인' })).not.toBeInTheDocument();
    await cell('L-B');
  });

  it('asks before replacing a LOT the user picked and keeps it when the user declines', async () => {
    suggestMock.mockResolvedValue(oneLot());
    await loadCandidate();
    fireEvent.doubleClick(await cell('L-A'));
    fireEvent.click(await screen.findByRole('button', { name: 'LOT번호 선택' }));
    const picker = await screen.findByRole('dialog', { name: '출고 LOT 선택' });
    fireEvent.doubleClick(await within(picker).findByRole('gridcell', { name: 'L-C' }, { timeout: 4000 }));
    await cell('L-C');
    suggestMock.mockClear();

    await editQty('3');
    const confirmDialog = await screen.findByRole('dialog', { name: '확인' });
    expect(within(confirmDialog).getByText(/직접 선택한 LOT가 있는 품목입니다/)).toBeInTheDocument();
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '확인' })).not.toBeInTheDocument());
    expect(suggestMock).not.toHaveBeenCalled();
    await cell('L-C');
    // 입력한 수량은 그대로 저장된다.
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0].details).toMatchObject([{ lotId: 902, outboundQty: 3 }]);
  });

  it('replaces the user LOT with a new FEFO suggestion once the user accepts', async () => {
    suggestMock.mockResolvedValue(oneLot());
    await loadCandidate();
    fireEvent.doubleClick(await cell('L-A'));
    fireEvent.click(await screen.findByRole('button', { name: 'LOT번호 선택' }));
    const picker = await screen.findByRole('dialog', { name: '출고 LOT 선택' });
    fireEvent.doubleClick(await within(picker).findByRole('gridcell', { name: 'L-C' }, { timeout: 4000 }));
    await cell('L-C');
    suggestMock.mockResolvedValue({
      ...oneLot(), requestedQty: 3, suggestedQty: 3,
      rows: [{ lotId: 900, lotNo: 'L-A', locationCode: 'A-01', outboundQty: 3, stockQty: 4, manufactureDt: null, expireDt: null }],
    });

    await editQty('3');
    const confirmDialog = await screen.findByRole('dialog', { name: '확인' });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '확인' }));
    await waitFor(() => expect(suggestMock).toHaveBeenCalledWith({ requestDetailId: 51, warehouseId: 5, qty: 3, excludeOutboundId: null }));
    await cell('L-A');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0].details).toMatchObject([{ lotId: 900, outboundQty: 3 }]);
  });
});

describe('purchase outbound stock link (edit)', () => {
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 4000 });
  });
  afterAll(() => {
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    defaultsMock.mockResolvedValue({ wmsEnabled: false, defaults: [] });
    apiGetMock.mockResolvedValue({ resultList: [] });
    updateMock.mockResolvedValue(savedItem(null));
  });

  it('keeps a stored row from before the stock link as it is and explains how to change it', async () => {
    getMock.mockResolvedValue(savedItem(null));
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('출고번호')).toHaveValue('MO-20261125-0001'));
    expect(await screen.findByText(/재고 연결 이전에 저장된 행은 LOT번호가 비어 있습니다/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: '비고' }), { target: { value: '메모' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][1].details).toEqual([{
      purchaseOutboundDetailId: 500,
      purchaseOutboundRequestDetailId: 400,
      outboundQty: 6,
      warehouseId: 5,
      locationCode: null,
      lotId: null,
      remark: null,
    }]);
    expect(suggestMock).not.toHaveBeenCalled();
  });

  it('requires a LOT when the quantity of a row from before the stock link is changed', async () => {
    getMock.mockResolvedValue(savedItem(null));
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('출고번호')).toHaveValue('MO-20261125-0001'));
    const table = () => within(screen.getByRole('grid', { name: '자재출고 상세 목록' }));
    // 잔량(6)과 출고수량(6) 중 두 번째가 출고수량이다.
    fireEvent.doubleClick((await waitFor(() => table().getAllByRole('gridcell', { name: /^6$/ })))[1]);
    const editor = await screen.findByRole('spinbutton');
    fireEvent.change(editor, { target: { value: '5' } });
    fireEvent.keyDown(editor, { key: 'Enter' });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('LOT번호를 선택해 주세요.')).toBeInTheDocument();
    expect(updateMock).not.toHaveBeenCalled();
    // 재고 연결 이전 행은 자동 제안으로 LOT를 덮어쓰지 않는다.
    expect(suggestMock).not.toHaveBeenCalled();
  });

  it('loads a stored LOT row with its LOT number and does not show the legacy notice', async () => {
    getMock.mockResolvedValue(savedItem(900));
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('출고번호')).toHaveValue('MO-20261125-0001'));
    expect(await within(screen.getByRole('grid', { name: '자재출고 상세 목록' })).findByRole('gridcell', { name: 'L-OLD' }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(/재고 연결 이전에 저장된 행/)).not.toBeInTheDocument();
  });

  it('shows the stock quantity of a stored LOT row from the stock excluding this outbound, once per item and warehouse', async () => {
    getMock.mockResolvedValue(savedItem(900));
    apiGetMock.mockImplementation(async (path: string) => (path.startsWith('/api/v1/materials/outbound-stock-lots')
      ? { resultList: [{ lotId: 900, lotNo: 'L-OLD', materialId: 101, warehouseId: 5, locationCode: 'A-01', stockQty: 13, manufactureDt: null, expireDt: null, receiptDt: '2026-11-01' }] }
      : { resultList: [] }));
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    const table = () => within(screen.getByRole('grid', { name: '자재출고 상세 목록' }));
    expect(await waitFor(() => table().getByRole('gridcell', { name: '13' }), { timeout: 4000 })).toBeInTheDocument();
    const stockCalls = apiGetMock.mock.calls.filter(([path]) => String(path).startsWith('/api/v1/materials/outbound-stock-lots'));
    expect(stockCalls).toHaveLength(1);
    expect(String(stockCalls[0][0])).toContain('materialId=101');
    expect(String(stockCalls[0][0])).toContain('warehouseId=5');
    expect(String(stockCalls[0][0])).toContain('excludeOutboundId=200');
  });

  it('shows 0 when the stored LOT is no longer in the stock list', async () => {
    getMock.mockResolvedValue(savedItem(900));
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    const table = () => within(screen.getByRole('grid', { name: '자재출고 상세 목록' }));
    await waitFor(() => expect(table().getByRole('gridcell', { name: 'L-OLD' })).toBeInTheDocument(), { timeout: 4000 });
    expect(apiGetMock.mock.calls.some(([path]) => String(path).includes('excludeOutboundId=200'))).toBe(true);
    expect(table().getByRole('gridcell', { name: '0' })).toBeInTheDocument();
  });

  it('does not query stock for a row from before the stock link', async () => {
    getMock.mockResolvedValue(savedItem(null));
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('출고번호')).toHaveValue('MO-20261125-0001'));
    expect(apiGetMock.mock.calls.some(([path]) => String(path).startsWith('/api/v1/materials/outbound-stock-lots'))).toBe(false);
  });

  it('keeps the screen usable when the stock lookup fails', async () => {
    getMock.mockResolvedValue(savedItem(900));
    apiGetMock.mockImplementation(async (path: string) => {
      if (path.startsWith('/api/v1/materials/outbound-stock-lots')) throw new Error('boom');
      return { resultList: [] };
    });
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('출고번호')).toHaveValue('MO-20261125-0001'));
    expect(await within(screen.getByRole('grid', { name: '자재출고 상세 목록' })).findByRole('gridcell', { name: 'L-OLD' }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText('boom')).not.toBeInTheDocument();
  });
});

describe('purchase outbound columns (stock link)', () => {
  const columns = (options: Parameters<typeof createPurchaseOutboundColumns>[0]) => createPurchaseOutboundColumns(options);
  const row = (overrides: Partial<PurchaseOutboundRow> = {}): PurchaseOutboundRow => ({
    ...candidateToRow(candidate(51)), lotId: 900, lotNo: 'L-A', locationCode: 'A-01', locationName: '', stockQty: 4, ...overrides,
  });

  it('places LOT and stock quantity after the warehouse and Location right after the warehouse only with WMS', () => {
    const fields = (wms: boolean) => columns({ editable: true, warehouseOptions: [], wmsEnabled: wms }).map((column) => String(column.field));
    expect(fields(false)).not.toContain('locationCode');
    expect(fields(true).indexOf('locationCode')).toBe(fields(true).indexOf('warehouseId') + 1);
    expect(fields(false).indexOf('lotNo')).toBe(fields(false).indexOf('warehouseId') + 1);
    expect(fields(false).indexOf('stockQty')).toBe(fields(false).indexOf('lotNo') + 1);
  });

  it('clears the LOT and Location when the warehouse changes but not when it stays', () => {
    const warehouse = columns({ editable: true, warehouseOptions: [] }).find((column) => column.field === 'warehouseId')!;
    expect(warehouse.onValueChange?.(row({ warehouseId: '5' }), '5')).toEqual({ warehouseId: '5' });
    expect(warehouse.onValueChange?.(row({ warehouseId: '5' }), '6')).toMatchObject({
      warehouseId: '6', lotId: null, lotNo: '', stockQty: null, manualLot: false, locationCode: '', locationName: '미지정',
    });
    expect(CLEARED_LOT_PATCH).toMatchObject({ lotId: null, lotNo: '' });
  });

  it('only opens the LOT picker from editable rows and refuses typed values', () => {
    const open = vi.fn();
    const lot = columns({ editable: true, warehouseOptions: [], onOpenLotPicker: open }).find((column) => column.field === 'lotNo')!;
    const apply = vi.fn();
    expect(lot.onOpenCodePicker?.(row(), apply)).toBeUndefined();
    expect(open).toHaveBeenCalledWith(row(), apply);
    expect(() => lot.onValueChange?.(row(), 'L-X')).toThrow('LOT번호는 LOT 선택 도움창에서 선택해 주세요.');
    open.mockClear();
    const readOnly = columns({ editable: false, warehouseOptions: [], onOpenLotPicker: open }).find((column) => column.field === 'lotNo')!;
    readOnly.onOpenCodePicker?.(row(), apply);
    expect(open).not.toHaveBeenCalled();
    // 의뢰마감된 행은 서버도 막으므로 열지 않는다.
    columns({ editable: true, warehouseOptions: [], onOpenLotPicker: open }).find((column) => column.field === 'lotNo')!
      .onOpenCodePicker?.(row({ closeAt: 'Y' }), apply);
    expect(open).not.toHaveBeenCalled();
  });
});

type RenderOptions = { purchaseOutboundId?: number; mode?: 'create' | 'edit' | 'view' };

function renderPage(options: RenderOptions = {}) {
  const router = createMemoryRouter(
    [{
      path: '/',
      element: (
        <PurchaseOutboundCreatePage
          selectedModule={{ id: 'materials', name: '구매자재', icon: null, tree: [], menus: [] }}
          currentMenuName="출고등록"
          breadcrumbItems={['구매자재', '출고관리', '출고등록']}
          content={{ title: '출고등록', description: '의뢰를 불러와 출고합니다.', cards: [], items: [] }}
          selectedMenuPermissions={ALL}
          purchaseOutboundId={options.purchaseOutboundId}
          mode={options.mode}
        />
      ),
    }],
    { initialEntries: ['/'] },
  );
  return render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
}
