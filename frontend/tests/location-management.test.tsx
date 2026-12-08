import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { LocationManagementPage } from '../src/pages/co/master/location/LocationManagementPage';
import {
  buildLocationSavePayload,
  createLocationColumns,
  createLocationRow,
  locationSaveMessage,
} from '../src/pages/co/master/location/data/locationGridData';
import {
  buildLocationMaterialSavePayload,
  materialAssignBlockReason,
  pickNewMaterials,
} from '../src/pages/co/master/location/data/locationMaterialGridData';
import { toLocationFilters } from '../src/pages/co/master/location/data/locationSearch';
import type { LocationMaterialRow, LocationRow } from '../src/pages/co/master/location/types/location.types';
import type { MaterialPickerOption } from '../src/shared/components/material-picker';

const mocks = vi.hoisted(() => ({
  fetchLocationWarehouses: vi.fn(),
  fetchLocations: vi.fn(),
  saveLocations: vi.fn(),
  fetchLocationMaterials: vi.fn(),
  saveLocationMaterials: vi.fn(),
  pickerOptions: [] as unknown[],
}));

vi.mock('../src/pages/co/master/location/services/location.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/co/master/location/services/location.service')>()),
  fetchLocationWarehouses: mocks.fetchLocationWarehouses,
  fetchLocations: mocks.fetchLocations,
  saveLocations: mocks.saveLocations,
  fetchLocationMaterials: mocks.fetchLocationMaterials,
  saveLocationMaterials: mocks.saveLocationMaterials,
}));

// 품목 선택 도움창은 별도 테스트(material-picker)가 있으므로 여기서는 고른 결과만 돌려주는 대역을 쓴다.
vi.mock('../src/shared/components/material-picker', () => ({
  MaterialSelectDialog: (props: { open: boolean; title?: string; onApply: (options: unknown[]) => void; onClose: () => void }) => (
    props.open ? (
      <div role="dialog" aria-label={props.title}>
        <button type="button" onClick={() => { props.onApply(mocks.pickerOptions); props.onClose(); }}>품목 적용</button>
      </div>
    ) : null
  ),
}));

vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: vi.fn(async () => ({ items: [], total: 0 })),
}));

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 4000 });
});
afterAll(() => {
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
});

function location(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    locationId: 2, warehouseId: 7, locationCode: 'A-01', locationName: 'A구역 1열', systemAt: 'N', useAt: 'Y',
    sortOrder: 1, remark: '', materialCount: 1, stockQty: 12, updatedAt: '', ...overrides,
  };
}

const SYSTEM = location({ locationId: 1, locationCode: '', locationName: '미지정', systemAt: 'Y', sortOrder: 0, materialCount: 0, stockQty: 3 });
const A01 = location();
const A02 = location({ locationId: 3, locationCode: 'A-02', locationName: 'A구역 2열', useAt: 'N', sortOrder: 2, materialCount: 0, stockQty: 0 });

function material(overrides: Partial<LocationMaterialRow> = {}): LocationMaterialRow {
  return {
    locationMaterialId: 501, materialId: 10, materialCode: 'M-10', materialName: '밀가루', materialSpec: '20KG', unit: 'KG',
    defaultAt: 'N', otherLocations: 'B-01', ...overrides,
  };
}

function option(materialId: number, materialName: string): MaterialPickerOption {
  return { materialId, materialCode: `M-${materialId}`, materialName, materialSpec: '', unit: 'KG' } as MaterialPickerOption;
}

const PAGE_PROPS = {
  selectedModule: { id: 'co', name: '기준정보', icon: null, tree: [], menus: [] },
  currentMenuName: 'Location관리',
  content: { title: 'Location관리', description: '창고별 Location을 등록하고 품목의 기본 보관위치를 지정합니다.', cards: [], items: [] },
  selectedMenuPermissions: { read: true, create: true, update: true, delete: true, excel: true },
  isTenantAdmin: true,
};

describe('Location 그리드 규칙', () => {
  const column = (field: keyof LocationRow) => createLocationColumns(true).find((item) => item.field === field)!;
  const editable = (field: keyof LocationRow, row: LocationRow) => {
    const value = column(field).editable;
    return typeof value === 'function' ? value(row) : Boolean(value);
  };

  it('shows the system row as 미지정 and keeps every column read only for it', () => {
    expect(column('locationCode').getValue?.(SYSTEM)).toBe('미지정');
    for (const field of ['locationCode', 'locationName', 'useAt', 'sortOrder', 'remark'] as const) {
      expect(editable(field, SYSTEM)).toBe(false);
    }
  });

  it('lets the code be typed only on new rows, while the other columns stay editable on saved rows', () => {
    const created = { ...createLocationRow(7), locationCode: 'B-01' };
    expect(editable('locationCode', created)).toBe(true);
    expect(editable('locationCode', A01)).toBe(false);
    expect(editable('locationName', A01)).toBe(true);
    expect(editable('useAt', A01)).toBe(true);
    expect(editable('sortOrder', A01)).toBe(true);
    expect(editable('remark', A01)).toBe(true);
    expect(editable('locationName', created)).toBe(true);
    // 권한이 없으면 아무 칸도 편집할 수 없다.
    const readOnly = createLocationColumns(false).find((item) => item.field === 'locationName')!.editable as (row: LocationRow) => boolean;
    expect(readOnly(A01)).toBe(false);
  });

  it('validates the code and name of new rows and skips the system row', () => {
    const created = createLocationRow(7);
    expect(column('locationCode').validate?.('', created)).toBe('Location코드를 입력해 주세요.');
    expect(column('locationCode').validate?.('', { ...created, locationCode: 'X'.repeat(51) })).toBe('Location코드는 50자 이내로 입력해 주세요.');
    expect(column('locationCode').validate?.('', SYSTEM)).toBe(true);
    expect(column('locationName').validate?.('', created)).toBe('Location명을 입력해 주세요.');
    expect(column('locationName').validate?.('', SYSTEM)).toBe(true);
    expect(column('sortOrder').validate?.(-1 as never, A01)).toBe('정렬순서는 0 이상의 정수로 입력해 주세요.');
  });

  it('builds the batch request with trimmed new codes, updates and deletes', () => {
    const created = { ...createLocationRow(7), locationCode: ' B-01 ', locationName: ' B구역 ', remark: ' 메모 ' };
    const updated = { ...A01, locationName: 'A구역 첫째 열', useAt: 'N' as const };
    expect(buildLocationSavePayload(7, { insertedRows: [created], updatedRows: [updated], deletedRows: [A02] }, [SYSTEM, updated, A02, created]))
      .toEqual({
        warehouseId: 7,
        created: [{ locationCode: 'B-01', locationName: 'B구역', useAt: 'Y', sortOrder: 0, remark: '메모' }],
        updated: [{ locationId: 2, locationCode: 'A-01', locationName: 'A구역 첫째 열', useAt: 'N', sortOrder: 1, remark: '' }],
        deleted: [3],
      });
  });

  it('refuses to change or delete the system row and catches a duplicated code before saving', () => {
    expect(() => buildLocationSavePayload(7, { insertedRows: [], updatedRows: [], deletedRows: [SYSTEM] }, [SYSTEM]))
      .toThrow('미지정 Location은 변경하거나 삭제할 수 없습니다.');
    const duplicate = { ...createLocationRow(7), locationCode: 'A-01', locationName: '중복' };
    expect(() => buildLocationSavePayload(7, { insertedRows: [duplicate], updatedRows: [], deletedRows: [] }, [SYSTEM, A01, duplicate]))
      .toThrow('같은 창고에 이미 있는 Location코드입니다: A-01');
  });

  it('tells how many were deleted and how many were switched to unused instead', () => {
    const result = { createdCount: 0, updatedCount: 0, deletedCount: 2, disabledCount: 1, items: [] };
    expect(locationSaveMessage(result, 3)).toBe('Location을 저장했습니다. 2건 삭제, 1건은 사용 이력이 있어 미사용으로 변경했습니다.');
    expect(locationSaveMessage({ ...result, disabledCount: 0 }, 2)).toBe('Location을 저장했습니다. 2건 삭제했습니다.');
    expect(locationSaveMessage({ ...result, deletedCount: 0, disabledCount: 0 }, 0)).toBe('Location을 저장했습니다.');
    expect(locationSaveMessage(result, 3, 'Location과 지정 품목을 저장했습니다.'))
      .toBe('Location과 지정 품목을 저장했습니다. 2건 삭제, 1건은 사용 이력이 있어 미사용으로 변경했습니다.');
  });

  it('requires a warehouse and maps the use filter', () => {
    expect(toLocationFilters({ warehouseId: null, keyword: '', detailValues: {} })).toBeNull();
    expect(toLocationFilters({ warehouseId: 7, keyword: ' A ', detailValues: { useFilter: 'N' } }))
      .toEqual({ warehouseId: 7, keyword: 'A', useAt: 'N' });
    expect(toLocationFilters({ warehouseId: 7, keyword: '', detailValues: { useFilter: 'ALL' } }))
      .toEqual({ warehouseId: 7, keyword: undefined, useAt: undefined });
  });
});

describe('품목 지정 규칙', () => {
  it('blocks assigning to the system row, unused and unsaved locations', () => {
    expect(materialAssignBlockReason(null)).toBe('Location을 선택하면 지정 품목을 볼 수 있습니다.');
    expect(materialAssignBlockReason(SYSTEM)).toBe('미지정 Location에는 품목을 지정할 수 없습니다.');
    expect(materialAssignBlockReason(A02)).toBe('미사용 Location에는 품목을 지정할 수 없습니다.');
    expect(materialAssignBlockReason(createLocationRow(7))).toBe('Location을 저장한 뒤 품목을 지정할 수 있습니다.');
    expect(materialAssignBlockReason(A01)).toBe('');
  });

  it('adds only materials that are not assigned yet', () => {
    const { added, skipped } = pickNewMaterials([option(10, '밀가루'), option(11, '설탕'), option(11, '설탕')], [material()]);
    expect(skipped).toBe(2);
    expect(added).toEqual([expect.objectContaining({ materialId: 11, materialName: '설탕', defaultAt: 'N' })]);
    // 해제 표시한 품목은 다시 추가할 수 있다.
    expect(pickNewMaterials([option(10, '밀가루')], [material()], new Set(['501'])).added).toHaveLength(1);
  });

  it('builds the assignment request with created, default changes and removals', () => {
    const created = { ...material({ materialId: 11 }), locationMaterialId: 'new-location-material-11' };
    expect(buildLocationMaterialSavePayload({
      insertedRows: [created],
      updatedRows: [material({ defaultAt: 'Y' })],
      deletedRows: [material({ locationMaterialId: 502, materialId: 12 })],
    })).toEqual({
      created: [{ materialId: 11, defaultAt: 'N' }],
      updated: [{ locationMaterialId: 501, defaultAt: 'Y' }],
      deleted: [502],
    });
  });
});

describe('Location 변경 이력 컬럼명', () => {
  it('uses the screen column names and hides ids', () => {
    expect(describeChangePath('WAREHOUSE_LOCATION', 'locationCode')).toEqual({ label: 'Location코드', hidden: false });
    expect(describeChangePath('WAREHOUSE_LOCATION', 'locationName').label).toBe('Location명');
    expect(describeChangePath('WAREHOUSE_LOCATION', 'useAt').label).toBe('사용여부');
    expect(describeChangePath('WAREHOUSE_LOCATION', 'sortOrder').label).toBe('정렬순서');
    expect(describeChangePath('WAREHOUSE_LOCATION', 'remark').label).toBe('비고');
    expect(describeChangePath('WAREHOUSE_LOCATION', 'materials').label).toBe('지정 품목');
    expect(describeChangePath('WAREHOUSE_LOCATION', 'materials[#2].materialCode').label).toBe('지정 품목 2번째 · 품목코드');
    expect(describeChangePath('WAREHOUSE_LOCATION', 'materials[#1].defaultAt').label).toBe('지정 품목 1번째 · 기본위치');
    for (const path of ['locationId', 'tenantId', 'warehouseId', 'systemAt', 'materials[#1].locationMaterialId', 'materials[#1].materialId']) {
      expect(describeChangePath('WAREHOUSE_LOCATION', path).hidden).toBe(true);
    }
  });

  it('labels the location of the purchase arrival and receipt details', () => {
    expect(describeChangePath('PURCHASE_RECEIPT', 'details[1].locationCode').label).toBe('품목 1행 · Location');
    expect(describeChangePath('PURCHASE_RECEIPT', 'details[1].locationName').label).toBe('품목 1행 · Location명');
    expect(describeChangePath('PURCHASE_ARRIVAL', 'details[1].locationCode').label).toBe('품목 1행 · Location');
  });
});

describe('Location관리 화면', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mocks.pickerOptions = [];
    mocks.fetchLocationWarehouses.mockResolvedValue([
      { warehouseId: 7, warehouseCode: 'W07', warehouseName: '원자재창고' },
      { warehouseId: 8, warehouseCode: 'W08', warehouseName: '완제품창고' },
    ]);
    mocks.fetchLocations.mockResolvedValue([SYSTEM, A01, A02]);
    mocks.fetchLocationMaterials.mockResolvedValue([material()]);
  });

  function renderPage(props: Partial<typeof PAGE_PROPS> = {}) {
    return render(<NotificationProvider><LocationManagementPage {...PAGE_PROPS} {...props} /></NotificationProvider>);
  }

  const locations = () => within(screen.getByRole('grid', { name: 'Location 목록' }));
  const materials = () => within(screen.getByRole('grid', { name: '지정 품목 목록' }));
  // 조회가 끝나면 그리드를 새로 만들므로(변경 상태 초기화) 기다리는 동안 매번 그리드를 다시 찾는다.
  const cellIn = (grid: string, name: string) => waitFor(
    () => within(screen.getByRole('grid', { name: grid })).getByRole('gridcell', { name }),
    { timeout: 4000 },
  );
  const locationCell = (name: string) => cellIn('Location 목록', name);
  const materialCell = (name: string) => cellIn('지정 품목 목록', name);

  it('selects the first warehouse in use and lists its locations with the system row read only on top', async () => {
    renderPage();
    await waitFor(() => expect(mocks.fetchLocations).toHaveBeenCalledWith({ warehouseId: 7, keyword: undefined, useAt: undefined }));
    expect(await locationCell('A구역 1열')).toBeInTheDocument();
    for (const header of ['Location코드', 'Location명', '사용여부', '정렬순서', '지정 품목 수', '현재고', '비고']) {
      expect(locations().getByRole('columnheader', { name: new RegExp(header) })).toBeInTheDocument();
    }
    // 미지정 행: 코드 칸과 이름 칸 모두 "미지정"이고 사용여부 체크는 바꿀 수 없다.
    expect(locations().getAllByRole('gridcell', { name: '미지정' })).toHaveLength(2);
    expect(screen.getByRole('checkbox', { name: '사용여부 1' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: '사용여부 2' })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: '창고 선택' })).toHaveTextContent('원자재창고 (W07)');
  });

  it('searches again with the warehouse chosen in the search area', async () => {
    renderPage();
    await locationCell('A구역 1열');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '창고 선택' }));
    fireEvent.click(await screen.findByRole('option', { name: '완제품창고 (W08)' }));
    await waitFor(() => expect(mocks.fetchLocations).toHaveBeenLastCalledWith({ warehouseId: 8, keyword: undefined, useAt: undefined }));
  });

  it('shows the selected warehouse and location in the card headers like the other master-detail screens', async () => {
    renderPage();
    await locationCell('A구역 1열');
    expect(screen.getByText('Location 관리')).toBeInTheDocument();
    expect(screen.getByText('선택 창고: 원자재창고')).toBeInTheDocument();
    expect(screen.getByText('지정 품목 관리')).toBeInTheDocument();
    expect(screen.getByText('선택 Location이 없습니다')).toBeInTheDocument();
    fireEvent.click(await locationCell('A구역 1열'));
    await waitFor(() => expect(screen.getByText('선택 Location: A-01 A구역 1열')).toBeInTheDocument());
    fireEvent.click(locations().getAllByRole('gridcell', { name: '미지정' })[1]);
    await waitFor(() => expect(screen.getByText('선택 Location: 미지정')).toBeInTheDocument());
  });

  it('puts every action in the page header and none inside the material card', async () => {
    renderPage();
    await locationCell('A구역 1열');
    for (const name of ['Location 추가', '품목 추가', 'Location 삭제', '지정 해제', '조회', '변경 이력', '저장']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getAllByRole('button', { name: '저장' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: '지정 품목 저장' })).not.toBeInTheDocument();
  });

  it('shows the materials of the selected location and allows adding only for a used, saved location', async () => {
    renderPage();
    fireEvent.click(await locationCell('A구역 1열'));
    await waitFor(() => expect(mocks.fetchLocationMaterials).toHaveBeenCalledWith(2));
    expect(await materialCell('밀가루')).toBeInTheDocument();
    expect(materials().getByRole('gridcell', { name: 'B-01' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '품목 추가' })).toBeEnabled());
    // 지정 해제는 품목 행을 체크해야 쓸 수 있다.
    expect(screen.getByRole('button', { name: '지정 해제' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('501 행 선택'));
    await waitFor(() => expect(screen.getByRole('button', { name: '지정 해제' })).toBeEnabled());

    fireEvent.click(locations().getAllByRole('gridcell', { name: '미지정' })[1]);
    await waitFor(() => expect(screen.getByRole('button', { name: '품목 추가' })).toBeDisabled());
    expect(screen.getByText('미지정 Location에는 품목을 지정할 수 없습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Location 삭제' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '지정 해제' })).toBeDisabled();

    fireEvent.click(locations().getByRole('gridcell', { name: 'A구역 2열' }));
    await waitFor(() => expect(screen.getByText('미사용 Location에는 품목을 지정할 수 없습니다.')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: '품목 추가' })).toBeDisabled();
  });

  it('adds materials from the header, skips the assigned ones and saves them with the single save button', async () => {
    mocks.pickerOptions = [option(10, '밀가루'), option(11, '설탕')];
    mocks.saveLocationMaterials.mockResolvedValue([material(), material({ locationMaterialId: 502, materialId: 11, materialCode: 'M-11', materialName: '설탕', otherLocations: '' })]);
    renderPage();
    fireEvent.click(await locationCell('A구역 1열'));
    await materialCell('밀가루');
    await waitFor(() => expect(screen.getByRole('button', { name: '품목 추가' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '품목 추가' }));
    fireEvent.click(await screen.findByRole('button', { name: '품목 적용' }));
    expect(await materialCell('설탕')).toBeInTheDocument();
    expect(await screen.findByText('이미 지정된 품목 1건은 추가하지 않았습니다.')).toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveLocationMaterials).toHaveBeenCalledWith(2, {
      created: [{ materialId: 11, defaultAt: 'N' }], updated: [], deleted: [],
    }));
    expect(mocks.saveLocations).not.toHaveBeenCalled();
    expect(await screen.findByText('지정 품목을 저장했습니다.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
    // 지정 품목 수를 갱신하려고 Location 목록도 다시 조회한다.
    await waitFor(() => expect(mocks.fetchLocations).toHaveBeenCalledTimes(2));
  });

  it('removes the checked materials with 지정 해제 and saves the removal', async () => {
    mocks.saveLocationMaterials.mockResolvedValue([]);
    renderPage();
    fireEvent.click(await locationCell('A구역 1열'));
    await materialCell('밀가루');
    fireEvent.click(screen.getByLabelText('501 행 선택'));
    await waitFor(() => expect(screen.getByRole('button', { name: '지정 해제' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '지정 해제' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveLocationMaterials).toHaveBeenCalledWith(2, { created: [], updated: [], deleted: [501] }));
  });

  it('saves the default location check', async () => {
    mocks.saveLocationMaterials.mockResolvedValue([material({ defaultAt: 'Y' })]);
    renderPage();
    fireEvent.click(await locationCell('A구역 1열'));
    await materialCell('밀가루');
    fireEvent.click(screen.getByRole('checkbox', { name: '기본위치 501' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveLocationMaterials).toHaveBeenCalledWith(2, {
      created: [], updated: [{ locationMaterialId: 501, defaultAt: 'Y' }], deleted: [],
    }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: '기본위치 501' })).toBeChecked());
  });

  it('deletes a location, reports the ones switched to unused and searches again', async () => {
    mocks.saveLocations.mockResolvedValue({ createdCount: 0, updatedCount: 0, deletedCount: 0, disabledCount: 1, items: [SYSTEM, A01, A02] });
    renderPage();
    fireEvent.click(await locationCell('A구역 2열'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Location 삭제' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Location 삭제' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveLocations).toHaveBeenCalledWith({ warehouseId: 7, created: [], updated: [], deleted: [3] }));
    expect(await screen.findByText('Location을 저장했습니다. 0건 삭제, 1건은 사용 이력이 있어 미사용으로 변경했습니다.')).toBeInTheDocument();
    expect(mocks.saveLocationMaterials).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.fetchLocations).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
  });

  it('saves the locations first and then the materials with one success message', async () => {
    mocks.saveLocations.mockResolvedValue({ createdCount: 0, updatedCount: 0, deletedCount: 0, disabledCount: 1, items: [SYSTEM, A01, A02] });
    mocks.saveLocationMaterials.mockResolvedValue([material({ defaultAt: 'Y' })]);
    renderPage();
    fireEvent.click(await locationCell('A구역 2열'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Location 삭제' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Location 삭제' }));
    fireEvent.click(await locationCell('A구역 1열'));
    await materialCell('밀가루');
    fireEvent.click(screen.getByRole('checkbox', { name: '기본위치 501' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveLocationMaterials).toHaveBeenCalledWith(2, {
      created: [], updated: [{ locationMaterialId: 501, defaultAt: 'Y' }], deleted: [],
    }));
    expect(mocks.saveLocations).toHaveBeenCalledWith({ warehouseId: 7, created: [], updated: [], deleted: [3] });
    expect(mocks.saveLocations.mock.invocationCallOrder[0]).toBeLessThan(mocks.saveLocationMaterials.mock.invocationCallOrder[0]);
    expect(await screen.findByText('Location과 지정 품목을 저장했습니다. 0건 삭제, 1건은 사용 이력이 있어 미사용으로 변경했습니다.')).toBeInTheDocument();
    expect(screen.queryByText('지정 품목을 저장했습니다.')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
  });

  it('stops at the failed location save without saving the materials or showing a toast', async () => {
    mocks.saveLocations.mockRejectedValue(new Error('이미 사용 중인 Location 코드입니다.'));
    renderPage();
    fireEvent.click(await locationCell('A구역 2열'));
    fireEvent.click(screen.getByRole('button', { name: 'Location 삭제' }));
    fireEvent.click(await locationCell('A구역 1열'));
    await materialCell('밀가루');
    fireEvent.click(screen.getByRole('checkbox', { name: '기본위치 501' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('이미 사용 중인 Location 코드입니다.')).toBeInTheDocument();
    expect(mocks.saveLocationMaterials).not.toHaveBeenCalled();
    expect(screen.queryByText(/저장했습니다/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    expect(mocks.fetchLocations).toHaveBeenCalledTimes(1);
  });

  it('tells that the locations were saved when the material save fails afterwards', async () => {
    mocks.saveLocations.mockResolvedValue({ createdCount: 0, updatedCount: 0, deletedCount: 1, disabledCount: 0, items: [SYSTEM, A01] });
    mocks.fetchLocations.mockResolvedValueOnce([SYSTEM, A01, A02]).mockResolvedValue([SYSTEM, A01]);
    mocks.saveLocationMaterials.mockRejectedValue(new Error('미사용 Location에는 품목을 지정할 수 없습니다.'));
    renderPage();
    fireEvent.click(await locationCell('A구역 2열'));
    fireEvent.click(screen.getByRole('button', { name: 'Location 삭제' }));
    fireEvent.click(await locationCell('A구역 1열'));
    await materialCell('밀가루');
    fireEvent.click(screen.getByRole('checkbox', { name: '기본위치 501' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('Location은 저장했지만 지정 품목을 저장하지 못했습니다. 미사용 Location에는 품목을 지정할 수 없습니다.'))
      .toBeInTheDocument();
    expect(screen.queryByText(/저장했습니다\./)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
  });

  it('hides the write buttons for a user who is not the tenant admin', async () => {
    renderPage({ isTenantAdmin: false });
    fireEvent.click(await locationCell('A구역 1열'));
    await materialCell('밀가루');
    for (const name of ['Location 추가', '품목 추가', 'Location 삭제', '지정 해제', '저장']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: '조회' })).toBeInTheDocument();
  });
});
