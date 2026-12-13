import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMaterialColumns, createMaterialRow } from '../src/pages/co/master/materials/data/materialGridData';
import { buildChildMaterialDraft } from '../src/pages/co/master/materials/data/materialHierarchy';
import {
  normalizeMaterialRow,
  toMaterialPayload,
} from '../src/pages/co/master/materials/services/materialManagement.service';
import { materialTextFields } from '../src/pages/co/master/materials/types/materialManagement.types';
import { buildGridFormSections } from '../src/shared/components/f1-grid/form/GridFormModel';
import { toPageSearchFields } from '../src/shared/components/page-search/searchFields';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';

beforeAll(() => preloadDashboardPages(), 60_000);

const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

const REMOVED = ['materialEngName', 'materialModelName', 'searchItemName', 'accountingCode', 'drawing', 'manufactory', 'itemType', 'partNo'];
const source = {
  materialId: 12, tenantId: 9, materialCode: '000012', materialName: '생초콜릿', materialTypeCode: 'SEMI',
  expiryedStatus: 'NONE', safeInvoice: 0, materialWeight: null, expiryedCount: null, matCataType: '', useAt: 'Y',
  customerCode: '213235', customerName: '에프원소프트', warehouseCode: '001', materialModelName: 'M-1', materialNo: 'C-77',
};
const warehouseOptions = [
  { groupCode: 'WAREHOUSE', itemCode: '001', itemName: '자재창고' },
  { groupCode: 'WAREHOUSE', itemCode: '002', itemName: '완제품창고' },
];

describe('material form items', () => {
  it('drops the removed fields from columns, forms, search and the save payload', () => {
    const columns = createMaterialColumns(true, [], [normalizeMaterialRow(source)]);
    const fields = buildGridFormSections(columns, createMaterialRow()).flatMap((section) => section.fields.map((field) => field.field));
    const searchFields = toPageSearchFields(columns).map((field) => field.field);
    for (const removed of REMOVED) {
      expect(columns.map((column) => String(column.field))).not.toContain(removed);
      expect(fields).not.toContain(removed);
      expect(searchFields).not.toContain(removed);
      expect(materialTextFields.map((definition) => String(definition.field))).not.toContain(removed);
    }
    const payload = toMaterialPayload(normalizeMaterialRow(source), false) as Record<string, unknown>;
    for (const removed of REMOVED) expect(payload).not.toHaveProperty(removed);
    expect(payload).not.toHaveProperty('customerName');
  });

  it('keeps the model name only as a read-only value other screens may display', () => {
    const row = normalizeMaterialRow(source);
    expect(row.materialModelName).toBe('M-1');
    expect(normalizeMaterialRow({ ...source, materialModelName: undefined }).materialModelName).toBe('');
  });

  it('renames the item number to the customer part number', () => {
    expect(materialTextFields.find((definition) => definition.field === 'materialNo')?.label).toBe('고객사품번');
    const column = createMaterialColumns(true).find((candidate) => candidate.field === 'materialNo');
    expect(column?.headerName).toBe('고객사품번');
  });

  it('turns the manufacturer into a customer-picker code column that shows the code and name', () => {
    const onOpenCustomer = vi.fn();
    const column = createMaterialColumns(true, [], [], undefined, false, onOpenCustomer)
      .find((candidate) => candidate.field === 'customerCode');
    const row = normalizeMaterialRow(source);

    expect(column).toMatchObject({ headerName: '제조사', type: 'code', hidden: true });
    expect(column?.getValue?.(row)).toBe('213235 에프원소프트');
    expect(column?.getValue?.({ ...row, customerCode: '', customerName: '' })).toBe('');
    expect(column?.onOpenCodePicker).toBe(onOpenCustomer);
    expect(() => column?.onValueChange?.(row, '직접입력')).toThrow('코드 선택으로 제조사를 선택해 주세요.');
    expect(column?.form).toMatchObject({ hidden: false, group: '재고·위치' });
  });

  it('clears an incompatible 품목구분 when 품목계정 changes away from it', () => {
    const column = createMaterialColumns(true).find((candidate) => candidate.field === 'materialTypeCode');
    const row = normalizeMaterialRow({ ...source, materialDivisionCode: 'GROUP' });

    expect(column?.onValueChange?.(row, 'RAW')).toEqual({ materialTypeCode: 'RAW', materialDivisionCode: '' });
    expect(column?.onValueChange?.(row, 'SEMI')).toEqual({ materialTypeCode: 'SEMI' });
    expect(column?.onValueChange?.({ ...row, materialDivisionCode: 'SPEC' }, 'PRODUCT'))
      .toEqual({ materialTypeCode: 'PRODUCT' });
    expect(column?.onValueChange?.({ ...row, materialDivisionCode: 'SET' }, 'SEMI'))
      .toEqual({ materialTypeCode: 'SEMI', materialDivisionCode: '' });
  });

  it('offers warehouses as a select with the saved value preserved', () => {
    const rows = [normalizeMaterialRow({ ...source, warehouseCode: 'OLD' })];
    const column = createMaterialColumns(true, warehouseOptions, rows).find((candidate) => candidate.field === 'warehouseCode');

    expect(column).toMatchObject({ headerName: '기본창고', type: 'select' });
    expect(column?.options).toEqual([
      { value: '', label: '선택 안 함' },
      { value: '001', label: '자재창고' },
      { value: '002', label: '완제품창고' },
      { value: 'OLD', label: 'OLD' },
    ]);
    // 조회조건은 품목계정/품목유형/사용여부만 보이므로 기본창고는 상세검색에 나오지 않는다.
    expect(toPageSearchFields(createMaterialColumns(true, warehouseOptions)).some((field) => field.field === 'warehouseCode'))
      .toBe(false);
  });

  it('lays the form out in the requested rows and names', () => {
    const columns = createMaterialColumns(true, warehouseOptions);
    const sections = buildGridFormSections(columns, createMaterialRow());
    const layout = (group: string) => sections.find((section) => section.group === group)?.fields
      .map((field) => `${String(field.field)}:${field.span}${field.newRow ? '+' : ''}`);

    expect(layout('기본정보')).toEqual(['materialTypeCode:1', 'materialName:1', 'useAt:1']);
    expect(layout('규격·분류')).toEqual([
      'materialSpec:1', 'materialSpec2:1', 'materialDivisionCode:1',
      'unit:1', 'materialWeight:1', 'plateQty:1',
      'pkgQty:1+', 'boxTypeCode:1', 'legacyInnerQty:1', 'materialKind:1+', 'itemClsId:2',
    ]);
    expect(layout('재고·위치')).toEqual(['warehouseCode:1', 'location:1', 'safeInvoice:1', 'storeMethod:1', 'customerCode:1']);
    expect(layout('기타·소비기한')).toEqual([
      'expiryedStatus:1', 'expiryedCount:1', 'kfdaReportNo:1', 'itemBarcode:1', 'materialNo:1', 'etc:3',
    ]);
    expect(sections.map((section) => section.group)).toEqual(['기본정보', '규격·분류', '재고·위치', '기타·소비기한']);

    const header = (field: string) => columns.find((column) => column.field === field)?.headerName;
    expect(header('materialTypeCode')).toBe('품목계정');
    expect(header('warehouseCode')).toBe('기본창고');
    expect(header('safeInvoice')).toBe('안전재고수량');
    expect(header('materialNo')).toBe('고객사품번');
  });

  it('copies the manufacturer name into a child draft so the picker value stays readable', () => {
    const draft = buildChildMaterialDraft(normalizeMaterialRow(source));
    expect(draft).toMatchObject({ customerCode: '213235', customerName: '에프원소프트', warehouseCode: '001' });
  });
});

describe('material page manufacturer picker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    api.apiGet.mockImplementation(async (url: string) => {
      if (url.endsWith('/options')) return { resultList: warehouseOptions };
      if (url.startsWith('/api/v1/co/master/customers/picker/classifications')) return { resultList: [] };
      if (url.startsWith('/api/v1/co/master/customers/picker')) {
        return { resultList: [{ customerId: 77, customerCode: '000123', customerName: '(주)테스트제조', custNameAbbr: '', businessNo: '', presidentName: '', businessKind1: null, businessKind1Name: '', businessKind2: null, businessKind2Name: '' }] };
      }
      return { resultList: url.includes('/classifications/') ? [] : [{ ...source, customerCode: '', customerName: '' }] };
    });
  });

  it('opens the customer picker for the manufacturer and applies the chosen customer to the form', async () => {
    render(<ThemeProvider theme={createTheme()}><NotificationProvider>
      <DashboardContent
        selectedModule={{ id: 'co', name: '기준정보', icon: null, tree: [], menus: [] }}
        currentMenuName="품목관리" currentPageKey="materials"
        content={{ title: '품목관리', description: '품목', cards: [], items: [] }}
        selectedMenuPermissions={{ read: true, create: true, update: true, delete: false, excel: false }}
        isTenantAdmin
      />
    </NotificationProvider></ThemeProvider>);
    await screen.findByText('생초콜릿');
    fireEvent.click(screen.getByRole('button', { name: '품목 추가' }));
    const form = await screen.findByRole('dialog', { name: '품목 등록' });

    fireEvent.click(within(form).getByRole('button', { name: /제조사/ }));
    const picker = await screen.findByRole('dialog', { name: '제조사 선택' });
    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/master/customers/picker', expect.anything());
    fireEvent.doubleClick(await within(picker).findByRole('gridcell', { name: '(주)테스트제조' }, { timeout: 4000 }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: '제조사 선택' })).not.toBeInTheDocument());
    expect(within(screen.getByRole('dialog', { name: '품목 등록' })).getByDisplayValue('000123 (주)테스트제조')).toBeInTheDocument();
  }, 20000);
});
