import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMaterialColumns } from '../src/pages/co/master/materials/data/materialGridData';
import {
  ADD_CHILD_ITEM_LABEL,
  CHILD_DRAFT_BLANK_FIELDS,
  CONTEXT_ONLY_CHILD_HINT,
  CONTEXT_ONLY_HINT,
  contextOnlyHint,
  buildChildMaterialDraft,
  canAddChildMaterial,
  CHILD_DEFAULT_MATERIAL_TYPE,
  isParentMaterialType,
} from '../src/pages/co/master/materials/data/materialHierarchy';
import {
  normalizeMaterialRow,
  toMaterialPayload,
} from '../src/pages/co/master/materials/services/materialManagement.service';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';

beforeAll(() => preloadDashboardPages(), 60_000);

const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

const base = { expiryedStatus: 'NONE', safeInvoice: 0, materialWeight: null, expiryedCount: null, matCataType: '' };
const parentSource = {
  ...base, materialId: 1, tenantId: 9, materialCode: '000001', materialName: '생초콜릿 반제품',
  materialTypeCode: 'SEMI', materialDivisionCode: 'GROUP', materialSpec: '20kg', itemBarcode: '8801', kfdaReportNo: 'R-1', storeMethod: 'COLD',
  unit: 'KG', childCount: 1, useAt: 'Y',
};
const childSource = {
  ...base, materialId: 2, tenantId: 9, materialCode: '000002', materialName: '맛있는 생초콜릿',
  materialTypeCode: 'PRODUCT', parentMaterialId: 1, parentMaterialCode: '000001', parentMaterialName: '생초콜릿 반제품',
  useAt: 'Y', childCount: 0,
};
const contextSource = {
  ...base, materialId: 5, tenantId: 9, materialCode: '000005', materialName: '조건 밖 상위 품목',
  materialTypeCode: 'SEMI', childCount: 1, useAt: 'Y', contextOnly: true,
};
const contextChildSource = {
  ...base, materialId: 6, tenantId: 9, materialCode: '000006', materialName: '조건에 맞는 하위 품목',
  materialTypeCode: 'PRODUCT', parentMaterialId: 5, parentMaterialCode: '000005', parentMaterialName: '조건 밖 상위 품목',
  useAt: 'Y', childCount: 0,
};

describe('material hierarchy data rules', () => {
  it('normalizes the parent, use flag and context-only marker from the response', () => {
    const child = normalizeMaterialRow(childSource);
    expect(child).toMatchObject({
      parentMaterialId: 1, parentMaterialCode: '000001', parentMaterialName: '생초콜릿 반제품',
      useAt: 'Y', childCount: 0, contextOnly: false,
    });
    expect(normalizeMaterialRow(contextSource).contextOnly).toBe(true);
    const legacy = normalizeMaterialRow({ ...base, materialId: 3, materialName: 'x', materialTypeCode: 'RAW' });
    expect(legacy).toMatchObject({ parentMaterialId: null, useAt: 'Y', childCount: 0, contextOnly: false });
    expect(() => normalizeMaterialRow({ ...childSource, useAt: 'X' })).toThrow('사용 여부');
    expect(() => normalizeMaterialRow({ ...childSource, parentMaterialId: 'abc' })).toThrow('품군');
  });

  it('sends the parent and use flag in the save payload', () => {
    const child = normalizeMaterialRow(childSource);
    expect(toMaterialPayload(child, false)).toMatchObject({ parentMaterialId: 1, useAt: 'Y' });
    const off = { ...child, useAt: 'N' as const };
    expect(toMaterialPayload(off, false).useAt).toBe('N');
    expect(() => toMaterialPayload({ ...child, useAt: 'Q' as never }, false)).toThrow('사용 여부');
  });

  it('allows adding a child only under a saved, used, top-level semi-product', () => {
    expect(isParentMaterialType('SEMI')).toBe(true);
    ['PRODUCT', 'GOODS', 'RAW', 'SUB', 'SUPPLY', '', undefined, null].forEach((type) => {
      expect(isParentMaterialType(type)).toBe(false);
    });
    const parent = normalizeMaterialRow(parentSource);
    expect(canAddChildMaterial(parent)).toBe(true);
    ['PRODUCT', 'GOODS', 'RAW'].forEach((type) => {
      expect(canAddChildMaterial({ ...parent, materialTypeCode: type })).toBe(false);
    });
    expect(canAddChildMaterial({ ...parent, useAt: 'N' })).toBe(false);
    expect(canAddChildMaterial(normalizeMaterialRow(childSource))).toBe(false);
    expect(canAddChildMaterial({ ...parent, materialId: 'new-material-1' })).toBe(false);
    expect(canAddChildMaterial(undefined)).toBe(false);
  });

  it('copies the parent into a child draft, blanks code, barcode, report number and spec, and defaults the account to product', () => {
    const parent = normalizeMaterialRow(parentSource);
    const draft = buildChildMaterialDraft(parent);

    expect(CHILD_DRAFT_BLANK_FIELDS).toEqual(['materialCode', 'itemBarcode', 'kfdaReportNo', 'materialSpec', 'materialDivisionCode']);
    expect(CHILD_DEFAULT_MATERIAL_TYPE).toBe('PRODUCT');
    expect(draft).toMatchObject({
      materialName: '생초콜릿 반제품', storeMethod: 'COLD', unit: 'KG',
      materialCode: '', materialTypeCode: 'PRODUCT', itemBarcode: '', kfdaReportNo: '', materialSpec: '', materialDivisionCode: '',
      parentMaterialId: 1, parentMaterialCode: '000001', parentMaterialName: '생초콜릿 반제품',
      useAt: 'Y', childCount: 0, contextOnly: false,
    });
    expect(draft).not.toHaveProperty('materialId');
  });
});

describe('material hierarchy columns', () => {
  const rows = [normalizeMaterialRow(parentSource), normalizeMaterialRow(childSource), normalizeMaterialRow(contextSource)];

  it('adds a use column and a read-only parent field shown only for child items', () => {
    const columns = createMaterialColumns(true, [], rows);
    const useAt = columns.find((column) => column.field === 'useAt');
    expect(useAt).toMatchObject({ headerName: '사용여부', type: 'select', required: true });
    expect(useAt?.options).toEqual([{ value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }]);
    expect(useAt?.search?.hidden).not.toBe(true);

    const parent = columns.find((column) => column.field === 'parentMaterialName');
    expect(parent).toMatchObject({ headerName: '품군', hidden: true, editable: false });
    expect(parent?.form?.readOnly).toBe(true);
    const visible = parent?.form?.visible as (row: unknown) => boolean;
    expect(visible(rows[1])).toBe(true);
    expect(visible(rows[0])).toBe(false);
    expect(parent?.getValue?.(rows[1])).toBe('000001 생초콜릿 반제품');
    expect(parent?.getValue?.(rows[0])).toBe('');
  });

  it('explains context-only rows differently for a parent row and a child row', () => {
    expect(contextOnlyHint({ parentMaterialId: null })).toBe(CONTEXT_ONLY_HINT);
    expect(contextOnlyHint({ parentMaterialId: undefined })).toBe(CONTEXT_ONLY_HINT);
    expect(contextOnlyHint({ parentMaterialId: 7 })).toBe(CONTEXT_ONLY_CHILD_HINT);
    expect(CONTEXT_ONLY_CHILD_HINT).toContain('품군의 품규');
    const column = createMaterialColumns(true, [], rows).find((candidate) => candidate.field === 'materialName');
    const child = { ...rows[2], parentMaterialId: 7, contextOnly: true };
    const context = { row: child, column: column!, field: 'materialName' as const, value: '', rowId: child.materialId, rowIndex: 0 };
    expect(column?.getCellProps?.(context)?.title).toBe(CONTEXT_ONLY_CHILD_HINT);
  });

  it('shows the parent column only in the flat list view', () => {
    const parentColumn = (listView: boolean) => createMaterialColumns(true, [], rows, undefined, listView)
      .find((column) => column.field === 'parentMaterialName');
    expect(parentColumn(false)?.hidden).toBe(true);
    expect(parentColumn(true)?.hidden).toBe(false);
  });

  it('dims context-only rows with an explanatory hint and leaves normal rows untouched', () => {
    const column = createMaterialColumns(true, [], rows).find((candidate) => candidate.field === 'materialName');
    const context = (row: (typeof rows)[number]) => ({ row, column: column!, field: 'materialName' as const, value: '', rowId: row.materialId, rowIndex: 0 });
    expect(column?.getCellStyle?.(context(rows[2]))).toMatchObject({ opacity: 0.55 });
    expect(column?.getCellProps?.(context(rows[2]))?.title).toBe(CONTEXT_ONLY_HINT);
    expect(column?.getCellStyle?.(context(rows[0]))).toBeUndefined();
    expect(column?.getCellProps?.(context(rows[0]))).toBeUndefined();
  });
});

function renderPage() {
  return render(<ThemeProvider theme={createTheme()}><NotificationProvider>
    <DashboardContent
      selectedModule={{ id: 'co', name: '기준정보', icon: null, tree: [], menus: [] }}
      currentMenuName="품목관리" currentPageKey="materials"
      content={{ title: '품목관리', description: '품목', cards: [], items: [] }}
      selectedMenuPermissions={{ read: true, create: true, update: true, delete: false, excel: false }}
      isTenantAdmin
    />
  </NotificationProvider></ThemeProvider>);
}

describe('material tree page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    api.apiGet.mockImplementation(async (url: string) => ({
      resultList: url.endsWith('/options')
        ? [{ groupCode: 'ITEM_TYPE', itemCode: 'PRODUCT', itemName: '제품' }, { groupCode: 'ITEM_TYPE', itemCode: 'SEMI', itemName: '반제품' }, { groupCode: 'ITEM_TYPE', itemCode: 'GOODS', itemName: '상품' }]
        : url.includes('/classifications/') ? [] : [parentSource, childSource, contextSource, contextChildSource],
    }));
  });

  it('asks the list API for ancestors and shows children under their parent', async () => {
    renderPage();
    await screen.findByText('생초콜릿 반제품');

    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/master/materials?includeAncestors=true');
    expect(screen.getByText('맛있는 생초콜릿')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '생초콜릿 반제품 접기' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '생초콜릿 반제품 접기' }));
    expect(screen.queryByText('맛있는 생초콜릿')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '생초콜릿 반제품 펼치기' }));
    expect(screen.getByText('맛있는 생초콜릿')).toBeInTheDocument();
  });

  it('defaults to the tree view and switches to a flat list without asking for ancestors', async () => {
    renderPage();
    await screen.findByText('생초콜릿 반제품');
    expect(screen.getByRole('button', { name: '트리 보기' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '목록 보기' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: '목록 보기' }));

    await waitFor(() => expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/master/materials'));
    await waitFor(() => expect(screen.getByRole('button', { name: '목록 보기' })).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.queryByRole('button', { name: '생초콜릿 반제품 접기' })).not.toBeInTheDocument();
    expect(screen.getByText('맛있는 생초콜릿')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '트리 보기' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '생초콜릿 반제품 접기' })).toBeInTheDocument());
  });

  it('restores the list view from the tab session', async () => {
    window.sessionStorage.setItem('s-erp:page:material-management', JSON.stringify({
      version: 1, value: { keyword: '', detailValues: {}, viewMode: 'LIST' },
    }));
    renderPage();
    await screen.findByText('생초콜릿 반제품');

    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/master/materials');
    expect(screen.getByRole('button', { name: '목록 보기' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: '생초콜릿 반제품 접기' })).not.toBeInTheDocument();
  });

  it('adds a child row at the bottom of the list view and asks before dropping unsaved changes on switching', async () => {
    window.sessionStorage.setItem('s-erp:page:material-management', JSON.stringify({
      version: 1, value: { keyword: '', detailValues: {}, viewMode: 'LIST' },
    }));
    renderPage();
    await screen.findByText('생초콜릿 반제품');

    fireEvent.click(screen.getByRole('gridcell', { name: '000001' }));
    const addChild = screen.getByRole('button', { name: ADD_CHILD_ITEM_LABEL });
    await waitFor(() => expect(addChild).toBeEnabled());
    fireEvent.click(addChild);
    const dialog = await screen.findByRole('dialog', { name: '품목 등록' });
    expect(within(dialog).getByDisplayValue('000001 생초콜릿 반제품')).toBeInTheDocument();
    // 품규의 계정 기본값은 제품이고 상품으로 바꿀 수 있다.
    expect(within(dialog).getByRole('combobox', { name: /품목계정/ })).toHaveTextContent('제품');
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: /품목계정/ }));
    fireEvent.click(await screen.findByRole('option', { name: '상품' }));
    expect(within(dialog).getByRole('combobox', { name: /품목계정/ })).toHaveTextContent('상품');
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 등록' })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: '트리 보기' }));
    expect(await screen.findByText('변경사항을 버리고 품목 목록을 다시 불러오시겠습니까?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '목록 보기', hidden: true })).toHaveAttribute('aria-pressed', 'true');
  }, 20000);

  it('keeps context-only parents read-only and marks them with the hint', async () => {
    renderPage();
    const parentCell = await screen.findByRole('gridcell', { name: '000005' });

    expect(parentCell).toHaveAttribute('title', CONTEXT_ONLY_HINT);
    fireEvent.doubleClick(parentCell);
    expect(screen.queryByDisplayValue('000005')).not.toBeInTheDocument();
    const nameCell = screen.getByRole('gridcell', { name: '조건 밖 상위 품목' });
    fireEvent.doubleClick(nameCell);
    expect(screen.queryByDisplayValue('조건 밖 상위 품목')).not.toBeInTheDocument();
  });

  it('enables the add-child button only for an eligible selected parent and opens a copied form', async () => {
    renderPage();
    const addChild = await screen.findByRole('button', { name: ADD_CHILD_ITEM_LABEL });
    await screen.findByText('생초콜릿 반제품');
    expect(addChild).toBeDisabled();

    fireEvent.click(screen.getByRole('gridcell', { name: '000002' }));
    expect(addChild).toBeDisabled();

    fireEvent.click(screen.getByRole('gridcell', { name: '000001' }));
    await waitFor(() => expect(addChild).toBeEnabled());
    fireEvent.click(addChild);

    const dialog = await screen.findByRole('dialog', { name: '품목 등록' });
    expect(within(dialog).getByDisplayValue('생초콜릿 반제품')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('000001 생초콜릿 반제품')).toBeInTheDocument();
    expect(within(dialog).queryByDisplayValue('20kg')).not.toBeInTheDocument();
    expect(within(dialog).queryByDisplayValue('8801')).not.toBeInTheDocument();
    expect(within(dialog).queryByDisplayValue('R-1')).not.toBeInTheDocument();
  }, 20000);
});
