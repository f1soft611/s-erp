import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkStandardCreatePage } from '../src/pages/co/work-standard/create/WorkStandardCreatePage';
import { WorkStandardBasicInfo } from '../src/pages/co/work-standard/components/WorkStandardBasicInfo';
import { useWorkStandardEditor } from '../src/pages/co/work-standard/hooks/useWorkStandardEditor';
import { createEmptyWorkStandardHeader, SAMPLE_MATERIALS, SAMPLE_WORK_STANDARDS } from '../src/pages/co/work-standard/data/workStandard.data';
import { WorkStandardStatusPage } from '../src/pages/co/work-standard/status/WorkStandardStatusPage';
import * as workStandardService from '../src/pages/co/work-standard/services/workStandard.service';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import { NotificationContext } from '../src/shared/context/notification';
import * as apiClient from '../src/shared/services/apiClient';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';

vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/systemDateService')>()),
  getSystemDate: vi.fn(async () => '2026-12-02'),
}));

const PAGE_TEST_TIMEOUT = 30000;

const permissions = {
  read: true,
  create: true,
  update: true,
  delete: true,
  excel: false,
} as MenuPermission;

function mockDecimalPolicy() {
  const rule = { trailingZeros: 'FIXED' as const, rounding: 'HALF_UP' as const };
  const rules = {
    COMMON: {
      number: { ...rule, places: 0 },
      decimal: { ...rule, places: 3 },
      currency: { ...rule, places: 3 },
    },
  };
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
  vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
}

function renderInRouter(element: React.ReactElement) {
  mockDecimalPolicy();
  const router = createMemoryRouter(
    [{ path: '/', element: <GridDecimalModuleProvider moduleCode="COMMON">{element}</GridDecimalModuleProvider> }],
    { initialEntries: ['/'] },
  );
  return render(<RouterProvider router={router} />);
}

const baseProps = {
  selectedModule: {
    id: 'co',
    name: '기준정보',
    tree: [{ pageKey: 'work-standard-recipe', permissions }],
  } as never,
  content: { title: '작업표준서', description: '설명', cards: [], items: [] } as never,
  breadcrumbItems: ['기준정보', '작업표준서 관리', '작업표준서 등록'],
};

function renderBasicInfo(onChange = vi.fn(), onSelectMaterial = vi.fn()) {
  return render(
    <WorkStandardBasicInfo
      header={createEmptyWorkStandardHeader()}
      onChange={onChange}
      onSelectMaterial={onSelectMaterial}
      changeTypeOptions={[]}
      itemKind={null}
    />,
  );
}

async function chooseMaterial(name: string) {
  fireEvent.click(screen.getByRole('button', { name: '품목 선택' }));
  const dialog = await screen.findByRole('dialog', { name: '품목 선택' });
  const grid = await within(dialog).findByRole('grid', { name: '품목 목록' });
  fireEvent.doubleClick(await within(grid).findByRole('gridcell', { name: new RegExp(name) }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 선택' })).not.toBeInTheDocument(), {
    timeout: 5000,
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

function mockBasicInfoPickerApis() {
  const apiGet = vi.spyOn(apiClient, 'apiGet').mockImplementation(async (path: string) => {
    if (path === '/api/v1/co/master/common-code/groups') {
      return {
        resultList: [
          { commonCodeGroupId: 1, groupCode: 'MATERIAL_TYPE', groupNm: '품목유형', useAt: 'Y' },
          { commonCodeGroupId: 2, groupCode: 'WORK_STANDARD_CHANGE_TYPE', groupNm: '변경구분', useAt: 'Y' },
          { commonCodeGroupId: 3, groupCode: 'WORK_STANDARD_BOM_TYPE', groupNm: 'BOM구분', useAt: 'Y' },
        ],
      } as never;
    }
    if (path === '/api/v1/co/master/common-code/groups/1/items') {
      return {
        resultList: [
          { itemCode: 'FOOD', itemNm: '식품', useAt: 'Y', sortOrder: 10 },
          { itemCode: 'CHOCOLATE', itemNm: '초콜릿', useAt: 'Y', sortOrder: 20 },
        ],
      } as never;
    }
    if (path === '/api/v1/co/master/common-code/groups/2/items') {
      return {
        resultList: [
          { itemCode: 'NEW', itemNm: '신규등록', useAt: 'Y', sortOrder: 10 },
          { itemCode: 'QUALITY_ANALYSIS_SPEC_CHANGE', itemNm: '품질분석규격변경', useAt: 'Y', sortOrder: 20 },
          { itemCode: 'FORMULA_CHANGE', itemNm: '배합변경', useAt: 'Y', sortOrder: 30 },
          { itemCode: 'PROCESS_CHANGE', itemNm: '공정변경', useAt: 'Y', sortOrder: 40 },
          { itemCode: 'SUB_MATERIAL_CHANGE', itemNm: '부재료변경', useAt: 'Y', sortOrder: 50 },
          { itemCode: 'SET_PRODUCT_CHANGE', itemNm: '셋트제품변경', useAt: 'Y', sortOrder: 60 },
        ],
      } as never;
    }
    if (path === '/api/v1/co/master/common-code/groups/3/items') {
      return {
        resultList: [
          { itemCode: 'PURCHASE', itemNm: '구매품', useAt: 'Y', sortOrder: 10 },
          { itemCode: 'SEMI', itemNm: '반제품', useAt: 'Y', sortOrder: 20 },
        ],
      } as never;
    }
    if (path.startsWith('/api/v1/co/master/materials/picker')) {
      return {
        resultList: [{
          materialId: 2,
          materialCode: 'MAT-002',
          materialName: '반제품 품목',
          materialSpec: '규격',
          materialTypeCode: 'SEMI',
          parentAt: 'N',
        }],
      } as never;
    }
    if (path === '/api/v1/co/master/materials/options') return { resultList: [] } as never;
    if (path === '/api/v1/hr/departments?includeInactive=false') {
      return { companyName: '에프원소프트', resultList: [] } as never;
    }
    if (path === '/api/v1/hr/employee-picker') {
      return {
        resultList: [{
          userId: 51,
          employeeNo: 'EMP-051',
          userNm: '선택한 사원',
          departmentId: null,
          departmentNm: '',
          positionCode: 'STAFF',
          positionNm: '사원',
          photoImage: '',
        }],
      } as never;
    }
    return { resultList: [] } as never;
  });
  return apiGet;
}

function mockWorkStandardApis(remapMaterialIds = false) {
  const apiGet = mockBasicInfoPickerApis();
  const basicInfoGet = apiGet.getMockImplementation()!;
  const materialId = (id: number | null) => remapMaterialIds && id === 1 ? 91 : remapMaterialIds && id === 11 ? 111 : id;
  const materials = SAMPLE_MATERIALS.map((material) => ({
    materialId: materialId(material.materialId),
    materialCode: material.materialCode,
    materialName: material.materialName,
    materialSpec: material.spec,
    materialTypeCode: material.itemAccount === '제품' ? 'PRODUCT' : 'SEMI',
    parentAt: material.parentAt ? 'Y' : 'N',
    parentMaterialId: materialId(material.parentMaterialId),
    expiryedStatus: 'NONE',
    useAt: 'Y',
  }));
  const aggregates = SAMPLE_WORK_STANDARDS.map((item) => ({
    header: {
      workStandardId: item.workStandardId,
      materialId: materialId(item.materialId),
      revision: item.revision,
      itemKind: item.itemKind,
      groupMaterialId: materialId(item.groupMaterialId),
      groupRevision: item.groupRevision,
      changeTypeCode: item.revision === 1 ? 'NEW' : 'QUALITY_ANALYSIS_SPEC_CHANGE',
      changeTypeName: item.changeType,
      workStandardNo: item.workStandardNo,
      managementNo: item.managementNo,
      changeReason: '',
      applyStartDt: item.applyStartDt,
      applyEndDt: item.applyEndDt,
      establishedDt: item.establishedDt,
      revisedDt: item.revisedDt,
      productionManagerId: 31,
      researcherId: 32,
      salesManagerId: 33,
      productionManagerName: item.productionManager,
      researcherName: item.researcher,
      salesManagerName: item.salesManager,
      materialCode: item.materialCode,
      materialName: item.materialName,
      materialSpec: item.spec,
      createdAt: item.createdAt,
      updatedAt: '2026-08-06T14:14:00',
      expectedUpdatedAt: '2026-08-06T14:14:00',
      createdBy: 1,
      updatedBy: 2,
    },
    processRows: item.processRows.map((row, index) => ({
      ...row,
      processDetailId: index + 1,
      processMapId: index + 1,
      processId: index + 1,
      groupId: index + 1,
      groupName: row.processGroup,
    })),
    formulaRows: item.formulaRows.map((row, index) => ({
      ...row,
      formulaDetailId: index + 1,
      materialId: index + 101,
      materialSpec: row.spec,
      contentWeight: index + 1,
    })),
    subMaterialRows: item.subMaterialRows.map((row, index) => ({
      ...row,
      subMaterialDetailId: index + 1,
      materialId: index + 201,
    })),
    setProductRows: item.setProductRows.map((row, index) => ({
      ...row,
      setProductDetailId: index + 1,
      materialId: index + 301,
    })),
    groupSource: null,
  }));

  apiGet.mockImplementation(async (path, signal) => {
    if (path.startsWith('/api/v1/co/master/materials/picker')) {
      const filters = new URLSearchParams(path.split('?')[1]);
      if (filters.get('materialTypeCodes') === 'RAW') {
        return {
          resultList: [{
            materialId: 900,
            materialCode: 'RAW-900',
            materialName: '테스트 원재료',
            materialSpec: '1kg',
            unit: 'kg',
            materialTypeCode: 'RAW',
            parentAt: 'N',
            parentMaterialId: null,
            expiryedStatus: 'NONE',
            useAt: 'Y',
          }],
        } as never;
      }
      if (filters.get('materialTypeCodes') === 'SUB') {
        return {
          resultList: [{
            materialId: 901,
            materialCode: 'SUB-901',
            materialName: '테스트 부재료',
            materialSpec: '1개',
            unit: 'ea',
            materialTypeCode: 'SUB',
            parentAt: 'N',
            parentMaterialId: null,
            expiryedStatus: 'NONE',
            useAt: 'Y',
          }],
        } as never;
      }
      return { resultList: materials } as never;
    }
    if (path === '/api/v1/co/master/materials') return { resultList: materials } as never;
    if (path.startsWith('/api/v1/co/master/work-standard?')) {
      const query = new URLSearchParams(path.split('?')[1]);
      const rows = aggregates.map((aggregate) => aggregate.header);
      return {
        resultList: query.get('latestOnly') === 'true'
          ? rows.filter((row) => !rows.some((other) => other.materialId === row.materialId && other.revision > row.revision))
          : rows,
      } as never;
    }
    const detail = path.match(/^\/api\/v1\/co\/master\/work-standard\/(\d+)$/);
    if (detail) return { item: aggregates.find((aggregate) => aggregate.header.workStandardId === Number(detail[1])) } as never;
    return basicInfoGet(path, signal);
  });
  return apiGet;
}

describe('work standard create page', () => {
  function renderCreate(onDirtyChange?: (dirty: boolean) => void) {
    return renderInRouter(
      <WorkStandardCreatePage
        {...baseProps}
        currentMenuName="작업표준서 등록"
        selectedMenuPermissions={permissions}
        onDirtyChange={onDirtyChange}
      />,
    );
  }

  it('shows the registration-first layout without the removed fields and the three detail tabs', async () => {
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    ['생산단위', '기준 생산량', '판당 개수', '소비기한 기준'].forEach((label) => {
      expect(within(basicInfo).queryByLabelText(label)).not.toBeInTheDocument();
    });

    expect(within(basicInfo).getByRole('textbox', { name: '적용시작일' })).toHaveValue(today);
    expect(within(basicInfo).getByRole('textbox', { name: '제정일자' })).toHaveValue(today);
    expect(within(basicInfo).getByRole('textbox', { name: '제정일자' })).toBeRequired();
    expect(within(basicInfo).queryByLabelText('품목유형')).not.toBeInTheDocument();
    expect(within(basicInfo).queryByLabelText('제품구분')).not.toBeInTheDocument();
    const workStandardNo = within(basicInfo).getByRole('textbox', { name: '작업표준서 번호' });
    expect(workStandardNo).toHaveAttribute('readonly');
    expect(workStandardNo).toHaveValue('저장 시 자동 발급');
    const managementNo = within(basicInfo).getByRole('textbox', { name: '관리번호' });
    expect(managementNo).not.toHaveAttribute('readonly');
    expect(managementNo).toBeRequired();
    expect(managementNo).toHaveValue('');
    const changeType = within(basicInfo).getByRole('textbox', { name: '변경구분' });
    expect(changeType).toHaveAttribute('readonly');
    await waitFor(() => expect(changeType).toHaveValue('신규등록'));
    expect(within(basicInfo).queryByRole('combobox', { name: '변경구분' })).not.toBeInTheDocument();
    expect(within(basicInfo).getByRole('button', { name: '버전 갱신' })).toBeDisabled();
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1');
    expect(screen.queryByRole('grid', { name: '작업표준서 목록' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '공정절차 (0)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '배합비 (0)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '부재료 (0)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '셋트제품 (0)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '신규' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it('locks the 셋트제품 tab with a notice until a 셋트 item is selected', async () => {
    mockBasicInfoPickerApis();
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    fireEvent.click(screen.getByRole('tab', { name: /셋트제품/ }));

    expect(await screen.findByText(/셋트제품은 품목구분이 '셋트'인 품목에서만/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '셋트제품 추가' })).toBeDisabled();
    fireEvent.click(screen.getByRole('tab', { name: /부재료/ }));
    expect(await screen.findByRole('button', { name: '부재료 추가' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it.each([
    ['공정절차', '공정절차 목록', '공정을 추가하고 작업 정보를 입력하세요.'],
    ['배합비', '배합비 목록', '원료를 추가하고 중량을 입력하면 함량이 자동 계산됩니다.'],
    ['부재료', '부재료 목록', '부재료를 추가하고 소요량과 소모공정을 입력하세요.'],
    ['셋트제품', '셋트제품 목록', '셋트제품 구성품을 추가하고 소요량과 소모공정을 입력하세요.'],
  ])('uses the basic-info padding and fills the available grid area in the %s tab', async (tabName, gridName, description) => {
    mockBasicInfoPickerApis();
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    fireEvent.click(screen.getByRole('tab', { name: new RegExp(tabName) }));
    const panel = screen.getByRole('tabpanel', { name: new RegExp(tabName) });
    const grid = await within(panel).findByRole('grid', { name: gridName });
    const gridArea = grid.parentElement!;
    const basicPadding = getComputedStyle(basicInfo);
    const panelPadding = getComputedStyle(panel);
    for (const side of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const) {
      expect(panelPadding[side], side).toBe(basicPadding[side]);
      expect(parseFloat(getComputedStyle(gridArea)[side]), side).toBe(0);
    }
    expect(getComputedStyle(gridArea).flex).toBe('1 0 320px');
    expect(getComputedStyle(grid).minHeight).toBe('320px');
    expect(within(panel).getByText(tabName, { exact: true })).toBeVisible();
    expect(within(panel).getByText(description, { exact: true })).toBeVisible();
    if (tabName === '부재료' || tabName === '셋트제품') {
      expect(getComputedStyle(gridArea.parentElement!).flexGrow).toBe('1');
    }
  }, PAGE_TEST_TIMEOUT);

  it('shows required header validation beside each field after a failed save', async () => {
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await within(basicInfo).findByText('품목을 선택해 주세요.')).toBeInTheDocument();
    expect(within(basicInfo).getByText('관리번호를 입력해 주세요.')).toBeInTheDocument();
    expect(within(basicInfo).queryByText('변경구분을 선택해 주세요.')).not.toBeInTheDocument();
    expect(within(basicInfo).queryByText('적용시작일을 입력해 주세요.')).not.toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('requires 제정일자 for a new standard and clears the error once it is entered', async () => {
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    const established = within(basicInfo).getByRole('textbox', { name: '제정일자' });
    fireEvent.change(established, { target: { value: '' } });
    fireEvent.blur(established);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await within(basicInfo).findByText('제정일자를 입력해 주세요.')).toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('blocks saving a selected item until 관리번호 is entered and then until the formula totals 100%', async () => {
    mockWorkStandardApis();
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard');
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('신규 샘플 생초콜릿');
    await waitFor(() => expect(within(basicInfo).getByLabelText('품목코드')).toHaveValue('100270'));

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await within(basicInfo).findByText('관리번호를 입력해 주세요.')).toBeInTheDocument();
    expect(saveWorkStandard).not.toHaveBeenCalled();

    fireEvent.change(within(basicInfo).getByRole('textbox', { name: '관리번호' }), { target: { value: 'MGT-NEW' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText(/배합비 함량 합계는 100%여야 합니다\. \(현재 0%\)/)).toBeInTheDocument();
    expect(saveWorkStandard).not.toHaveBeenCalled();
  }, PAGE_TEST_TIMEOUT);

  it('loads the item chooser with PRODUCT and SEMI as its initial account filter', async () => {
    const apiGet = mockBasicInfoPickerApis();
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    const trigger = screen.getByRole('button', { name: '품목 선택' });
    expect(within(trigger).getByTestId('SearchIcon')).toBeInTheDocument();
    fireEvent.click(trigger);
    await screen.findByRole('dialog', { name: '품목 선택' });

    await waitFor(() => {
      expect(apiGet).toHaveBeenCalledWith(
        '/api/v1/co/master/materials/picker?materialTypeCodes=PRODUCT%2CSEMI&includeWorkStandard=true',
        expect.anything(),
      );
    });
  }, PAGE_TEST_TIMEOUT);

  it('shows the WORK_STANDARD_CHANGE_TYPE label read-only without a 품목유형 field', async () => {
    mockBasicInfoPickerApis();
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });

    const changeType = within(basicInfo).getByRole('textbox', { name: '변경구분' });
    await waitFor(() => expect(changeType).toHaveValue('신규등록'));
    expect(changeType).toHaveAttribute('readonly');
    fireEvent.mouseDown(changeType);
    expect(screen.queryByRole('option', { name: '배합변경' })).not.toBeInTheDocument();
    expect(within(basicInfo).queryByLabelText('품목유형')).not.toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('selects employee IDs and displays names without editable name inputs for all three roles', async () => {
    const apiGet = mockBasicInfoPickerApis();
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    for (const role of ['생산책임자', '담당연구원', '영업담당자']) {
      const field = within(basicInfo).getByLabelText(role) as HTMLInputElement;
      expect(field).toHaveAttribute('readonly');
      expect(field).toHaveValue('');
      fireEvent.click(within(basicInfo).getByRole('button', { name: `${role} 선택` }));
      const dialog = await screen.findByRole('dialog', { name: `${role} 선택` });
      const employeeGrid = await within(dialog).findByRole('grid', { name: '사원 목록' });
      const employee = await within(employeeGrid).findByRole('gridcell', { name: '선택한 사원' });
      fireEvent.doubleClick(employee);
      await waitFor(() => expect(within(basicInfo).getByLabelText(role)).toHaveValue('선택한 사원'));
      expect(within(basicInfo).getByLabelText(role)).toHaveAttribute('readonly');
    }

    expect(apiGet.mock.calls.filter(([path]) => path === '/api/v1/hr/employee-picker')).toHaveLength(3);
  }, PAGE_TEST_TIMEOUT);

  it('supports keyboard and calendar entry for the outlined header dates', async () => {
    mockBasicInfoPickerApis();
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });

    for (const label of ['적용시작일', '적용종료일', '제정일자', '개정일자']) {
      expect(within(basicInfo).getByRole('button', { name: `${label} 달력 열기` })).toBeInTheDocument();
    }

    const applyStart = within(basicInfo).getByRole('textbox', { name: '적용시작일' });
    fireEvent.change(applyStart, { target: { value: '20261205' } });
    fireEvent.blur(applyStart);
    await waitFor(() => expect(applyStart).toHaveValue('2026-12-05'));

    const applyEnd = within(basicInfo).getByRole('textbox', { name: '적용종료일' });
    fireEvent.change(applyEnd, { target: { value: '20261201' } });
    fireEvent.blur(applyEnd);
    await waitFor(() => expect(applyEnd).toHaveValue('2026-12-01'));
    fireEvent.click(within(basicInfo).getByRole('button', { name: '적용종료일 달력 열기' }));
    fireEvent.click(await screen.findByRole('gridcell', { name: '2026-12-20' }));
    expect(applyEnd).toHaveValue('2026-12-20');
  }, PAGE_TEST_TIMEOUT);

  it('orders basic fields as requested and displays the generated number read-only', () => {
    renderBasicInfo();
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    const fields = [
      within(basicInfo).getByRole('textbox', { name: '작업표준서 번호' }),
      within(basicInfo).getByRole('textbox', { name: '관리번호' }),
      within(basicInfo).getByRole('textbox', { name: 'Revision No' }),
      within(basicInfo).getByRole('textbox', { name: '변경구분' }),
      within(basicInfo).getByRole('textbox', { name: '품목코드' }),
      within(basicInfo).getByRole('textbox', { name: '품목' }),
      within(basicInfo).getByRole('textbox', { name: '규격' }),
      within(basicInfo).getByRole('textbox', { name: '품목계정' }),
      within(basicInfo).getByRole('textbox', { name: '적용시작일' }),
      within(basicInfo).getByRole('textbox', { name: '적용종료일' }),
      within(basicInfo).getByRole('textbox', { name: '제정일자' }),
      within(basicInfo).getByRole('textbox', { name: '개정일자' }),
      within(basicInfo).getByLabelText('생산책임자'),
      within(basicInfo).getByLabelText('담당연구원'),
      within(basicInfo).getByLabelText('영업담당자'),
    ];

    expect(fields[0]).toHaveAttribute('readonly');
    expect(fields[1]).not.toHaveAttribute('readonly');
    expect(fields[3]).toHaveAttribute('readonly');
    expect(within(basicInfo).queryByLabelText('품목유형')).not.toBeInTheDocument();
    for (let index = 0; index < fields.length - 1; index += 1) {
      expect(fields[index]!.compareDocumentPosition(fields[index + 1]!) & Node.DOCUMENT_POSITION_FOLLOWING)
        .toBeTruthy();
    }
  });

  it('lays out the basic info fields in one flowing grid like the sales order form', () => {
    renderBasicInfo();
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    const grid = within(basicInfo).getByRole('group', { name: '기본정보' });
    const labels = [
      '작업표준서 번호', '관리번호', 'Revision No', '변경구분',
      '품목코드', '품목', '규격', '품목계정',
      '적용시작일', '적용종료일', '제정일자', '개정일자',
      '생산책임자', '담당연구원', '영업담당자',
    ];

    const controls = labels.map((label) =>
      within(grid).getByRole('textbox', { name: label === '품목' ? /^품목$/ : label }),
    );
    controls.forEach((control) => expect(control).toBeInTheDocument());
    // 필드는 하나의 그리드에서 순서대로 흐르고, 고정된 행 묶음은 없다.
    for (let index = 1; index < controls.length; index += 1) {
      expect(
        controls[index - 1]!.compareDocumentPosition(controls[index]!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(within(basicInfo).queryByRole('group', { name: /기본정보 행/ })).not.toBeInTheDocument();
    expect(within(basicInfo).queryByLabelText('구분')).not.toBeInTheDocument();
  });

  it('passes the shared item selection ID and labels to the editor', async () => {
    mockBasicInfoPickerApis();
    const onSelectMaterial = vi.fn();
    renderBasicInfo(vi.fn(), onSelectMaterial);
    fireEvent.click(screen.getByRole('button', { name: '품목 선택' }));
    const dialog = await screen.findByRole('dialog', { name: '품목 선택' });
    const itemGrid = await within(dialog).findByRole('grid', { name: '품목 목록' });
    fireEvent.doubleClick(await within(itemGrid).findByRole('gridcell', { name: '반제품 품목' }));

    expect(onSelectMaterial).toHaveBeenCalledWith(
      expect.objectContaining({
        materialId: 2,
        materialCode: 'MAT-002',
        materialName: '반제품 품목',
        materialSpec: '규격',
        materialTypeCode: 'SEMI',
      }),
    );
  }, PAGE_TEST_TIMEOUT);

  it('stores the selected user ID with the display name for each assignment role', async () => {
    mockBasicInfoPickerApis();
    const onChange = vi.fn();
    renderBasicInfo(onChange);
    for (const [role, field] of [
      ['생산책임자', 'productionManager'],
      ['담당연구원', 'researcher'],
      ['영업담당자', 'salesManager'],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: `${role} 선택` }));
      const dialog = await screen.findByRole('dialog', { name: `${role} 선택` });
      const employeeGrid = await within(dialog).findByRole('grid', { name: '사원 목록' });
      fireEvent.doubleClick(await within(employeeGrid).findByRole('gridcell', { name: '선택한 사원' }));
      expect(onChange).toHaveBeenLastCalledWith({
        [`${field}Id`]: 51,
        [field]: '선택한 사원',
      });
    }
  }, PAGE_TEST_TIMEOUT);

  it('shows the validation messages in one alert when saving an empty form', async () => {
    mockBasicInfoPickerApis();
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('품목을 선택해 주세요.')).toBeInTheDocument();
    expect(within(alert).getByText('관리번호를 입력해 주세요.')).toBeInTheDocument();
    expect(within(alert).queryByText('변경구분을 선택해 주세요.')).not.toBeInTheDocument();
    expect(within(alert).queryByText('적용시작일을 입력해 주세요.')).not.toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('locks group processes and the group formula when a child item is selected', async () => {
    mockWorkStandardApis();
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 다크 생초콜릿 24입');

    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).queryByLabelText('구분')).not.toBeInTheDocument());
    expect(within(basicInfo).getByLabelText('상위 품군')).toHaveValue('(반)카카올라 다크 생초콜릿 [판] (Rev 3)');
    expect(screen.getByRole('tab', { name: '공정절차 (6)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '배합비 (6)' })).toBeInTheDocument();
    expect(
      screen.getByText(/상위 품군 "\(반\)카카올라 다크 생초콜릿 \[판\]" Rev 3의 공정 6건은 읽기 전용입니다\. 수정은 품군에서 합니다\./),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '배합비 (6)' }));
    const notice = '제품 하위 배합비는 읽기 전용이며 저장되지 않습니다.';
    const formulaPanel = screen.getByRole('tabpanel', { name: /배합비/ });
    expect(within(formulaPanel).getByText(notice)).toBeInTheDocument();
    expect(screen.getAllByText(notice)).toHaveLength(1);
    expect(within(formulaPanel).getByText('배합비', { exact: true })).toBeVisible();
    expect(within(formulaPanel).getByText('상위 품군에 등록된 배합비를 확인하세요.')).toBeVisible();
    expect(screen.queryByRole('button', { name: '원료 추가' })).not.toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('classifies a child using its actual parent rather than fixture IDs', async () => {
    mockWorkStandardApis(true);
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 다크 생초콜릿 24입');
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).queryByLabelText('구분')).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: '공정절차 (6)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '배합비 (6)' })).toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('keeps every tab editable for a group item', async () => {
    mockWorkStandardApis();
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 다크 생초콜릿 \\[판\\]');
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).queryByLabelText('구분')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: '공정 추가' })).toBeEnabled();
    fireEvent.click(screen.getByRole('tab', { name: /배합비/ }));
    expect(screen.getByRole('button', { name: '원료 추가' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it('keeps the selected item account label when an existing standard is loaded', async () => {
    mockWorkStandardApis();
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 밀크 생초콜릿');
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 2'));
    expect(within(basicInfo).getByLabelText('품목계정')).toHaveValue('반제품');
    expect(within(basicInfo).getByLabelText('규격')).toHaveValue('40판');
  }, PAGE_TEST_TIMEOUT);

  it('loads an already registered item for editing and saves it without a new revision', async () => {
    mockWorkStandardApis();
    const onDirtyChange = vi.fn();
    const saved = SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!;
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard').mockResolvedValue({
      ...saved,
      formulaRows: saved.formulaRows.map((row, index) => ({ ...row, contentWeight: index + 1 })),
    });
    renderCreate(onDirtyChange);
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 밀크 생초콜릿');
    expect(await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)\. 저장하면 이 작업표준서가 수정됩니다/)).toBeInTheDocument();
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 2');
    expect(within(basicInfo).getByLabelText('제정일자')).toBeDisabled();
    expect(screen.getByRole('tab', { name: '배합비 (4)' })).toBeInTheDocument();

    fireEvent.click(within(basicInfo).getByRole('button', { name: '영업담당자 선택' }));
    const dialog = await screen.findByRole('dialog', { name: '영업담당자 선택' });
    const employees = await within(dialog).findByRole('grid', { name: '사원 목록' });
    fireEvent.doubleClick(await within(employees).findByRole('gridcell', { name: '선택한 사원' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(saveWorkStandard).toHaveBeenCalledTimes(1));
    expect(saveWorkStandard).toHaveBeenCalledWith(expect.objectContaining({
      mode: 'edit',
      workStandardId: expect.any(Number),
      expectedUpdatedAt: '2026-08-06T14:14:00',
      header: expect.objectContaining({ revision: 2, salesManagerId: 51 }),
    }));
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 2');
    expect(within(basicInfo).getByLabelText('품목코드')).toHaveValue(
      SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!.materialCode,
    );
    const sample = SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!;
    expect(within(basicInfo).getByLabelText('작업표준서 번호')).toHaveValue(sample.workStandardNo);
    expect(within(basicInfo).getByRole('textbox', { name: '관리번호' })).toHaveValue(sample.managementNo);
    expect(screen.getByRole('tab', { name: '배합비 (4)' })).toBeInTheDocument();
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));

    fireEvent.change(within(basicInfo).getByRole('textbox', { name: '관리번호' }), { target: { value: 'MGT-EDITED' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(saveWorkStandard).toHaveBeenCalledTimes(2));
    expect(saveWorkStandard.mock.calls[1][0]).toEqual(expect.objectContaining({
      mode: 'edit',
      workStandardId: sample.workStandardId,
      expectedUpdatedAt: sample.updatedAt,
      header: expect.objectContaining({ managementNo: 'MGT-EDITED' }),
    }));
  }, PAGE_TEST_TIMEOUT);

  it('keeps 저장 disabled for a loaded standard until something changes', async () => {
    mockWorkStandardApis();
    renderCreate(vi.fn());
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    await chooseMaterial('카카올라 밀크 생초콜릿');
    await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)/);
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());

    fireEvent.change(within(basicInfo).getByRole('textbox', { name: '관리번호' }), { target: { value: 'MGT-EDITED' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
  }, PAGE_TEST_TIMEOUT);

  async function openLoadedMilkStandard(showSuccess = vi.fn(), onDirtyChange = vi.fn()) {
    renderInRouter(
      <NotificationContext.Provider value={{ showSuccess, showWarning: vi.fn(), showError: vi.fn() }}>
        <WorkStandardCreatePage
          {...baseProps}
          currentMenuName="작업표준서 등록"
          selectedMenuPermissions={permissions}
          onDirtyChange={onDirtyChange}
        />
      </NotificationContext.Provider>,
    );
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 밀크 생초콜릿');
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)/);
    const revise = within(basicInfo).getByRole('button', { name: '버전 갱신' });
    await waitFor(() => expect(revise).toBeEnabled());
    return { basicInfo, revise };
  }

  it('marks the page dirty when a formula row is added and clean again after saving', async () => {
    mockWorkStandardApis();
    const base = SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!;
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard').mockResolvedValue({
      ...base,
      updatedAt: '2026-12-07T10:00:00',
    });
    const onDirtyChange = vi.fn();
    await openLoadedMilkStandard(vi.fn(), onDirtyChange);

    fireEvent.click(screen.getByRole('tab', { name: /배합비/ }));
    fireEvent.click(await screen.findByRole('button', { name: '원료 추가' }));
    const picker = await screen.findByRole('dialog', { name: '품목 선택' });
    fireEvent.click(await within(picker).findByRole('button', { name: '현재 목록 전체 선택' }));
    fireEvent.click(within(picker).getByRole('button', { name: '적용(1건)' }));
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 선택' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    expect(saveWorkStandard).not.toHaveBeenCalled();
  }, PAGE_TEST_TIMEOUT);

  it('shows the version-update requirement and preserves formula edits on ordinary save', async () => {
    mockWorkStandardApis();
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard');
    await openLoadedMilkStandard();

    fireEvent.click(screen.getByRole('tab', { name: /배합비/ }));
    fireEvent.click(await screen.findByRole('button', { name: '원료 추가' }));
    const picker = await screen.findByRole('dialog', { name: '품목 선택' });
    fireEvent.click(await within(picker).findByRole('button', { name: '현재 목록 전체 선택' }));
    fireEvent.click(within(picker).getByRole('button', { name: '적용(1건)' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 선택' })).not.toBeInTheDocument());
    let formulaRow = (await screen.findByRole('gridcell', { name: 'RAW-900' })).closest('[role="row"]')!;
    fireEvent.doubleClick(within(formulaRow).getAllByRole('gridcell')[0]);
    let input = within(formulaRow).getByRole('textbox');
    fireEvent.change(input, { target: { value: '마' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(within(formulaRow).getByRole('gridcell', { name: '마' })).toBeInTheDocument());
    formulaRow = screen.getByRole('gridcell', { name: 'RAW-900' }).closest('[role="row"]')!;
    fireEvent.doubleClick(within(formulaRow).getAllByRole('gridcell')[5]);
    input = within(formulaRow).getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '1' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(within(formulaRow).getByText('1.000')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByText('공정절차 또는 배합비 변경은 버전 갱신으로 저장해 주세요.')).toBeInTheDocument();
    expect(saveWorkStandard).not.toHaveBeenCalled();
    expect(screen.getByRole('gridcell', { name: 'RAW-900' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '버전 갱신' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it('resets the grid after saving so the same tab does not keep stale changes', async () => {
    mockWorkStandardApis();
    const base = SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!;
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard').mockResolvedValue({
      ...base,
      formulaRows: base.formulaRows.map((row, index) => ({ ...row, contentWeight: index + 1 })),
      subMaterialRows: [],
      setProductRows: [],
      updatedAt: '2026-12-07T10:00:00',
    });
    const onDirtyChange = vi.fn();
    await openLoadedMilkStandard(vi.fn(), onDirtyChange);

    fireEvent.click(screen.getByRole('tab', { name: /부재료/ }));
    const addSubMaterial = async () => {
      fireEvent.click(await screen.findByRole('button', { name: '부재료 추가' }));
      const picker = await screen.findByRole('dialog', { name: '품목 선택' });
      fireEvent.click(await within(picker).findByRole('button', { name: '현재 목록 전체 선택' }));
      fireEvent.click(within(picker).getByRole('button', { name: '적용(1건)' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 선택' })).not.toBeInTheDocument());
    };

    // 같은 작업표준서를 연속 저장한다. 두 번째 저장부터는 불러오기 키와 달라지지 않으면 그리드가 재마운트되지 않는다.
    for (const saves of [1, 2]) {
      await addSubMaterial();
      await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
      fireEvent.click(screen.getByRole('button', { name: '저장' }));
      await waitFor(() => expect(saveWorkStandard).toHaveBeenCalledTimes(saves));
      await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
    }

    // 저장 응답(0행) 기준으로 그리드가 다시 만들어져야 한다. 이전 추가 행이 남으면 다시 추가했을 때 2행이 된다.
    await addSubMaterial();
    expect(await screen.findByRole('tab', { name: '부재료 (1)' })).toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('reloads the saved standard with 조회 and discards unsaved input', async () => {
    mockWorkStandardApis();
    const getWorkStandard = vi.spyOn(workStandardService, 'getWorkStandard');
    const { basicInfo } = await openLoadedMilkStandard();
    expect(screen.getByRole('button', { name: '조회' })).toBeEnabled();
    const callsBefore = getWorkStandard.mock.calls.length;

    fireEvent.change(within(basicInfo).getByRole('textbox', { name: '관리번호' }), { target: { value: 'MGT-EDITED' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /확인|예|계속/ }));

    await waitFor(() => expect(getWorkStandard.mock.calls.length).toBeGreaterThan(callsBefore));
    await waitFor(() => expect(within(basicInfo).getByRole('textbox', { name: '관리번호' })).not.toHaveValue('MGT-EDITED'));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
  }, PAGE_TEST_TIMEOUT);

  it('opens the 버전 갱신 dialog without 신규등록 and creates the new revision from the current form', async () => {
    mockWorkStandardApis();
    const base = SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!;
    const revised = {
      ...base,
      workStandardId: 202,
      revision: 3,
      workStandardNo: 'WS-20261204-0002',
      managementNo: 'MGT-REV3',
      changeType: '배합변경',
      changeTypeCode: 'FORMULA_CHANGE',
      changeTypeCodes: ['FORMULA_CHANGE', 'PROCESS_CHANGE'],
      changeReason: '배합 조정',
      applyStartDt: '2026-12-10',
      updatedAt: '2026-12-04T10:00:00',
    };
    const reviseWorkStandard = vi.spyOn(workStandardService, 'reviseWorkStandard').mockResolvedValue(revised);
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard');
    const showSuccess = vi.fn();
    const onDirtyChange = vi.fn();
    const { basicInfo, revise } = await openLoadedMilkStandard(showSuccess, onDirtyChange);

    fireEvent.change(within(basicInfo).getByRole('textbox', { name: '관리번호' }), { target: { value: 'MGT-REV3' } });
    const applyStart = within(basicInfo).getByRole('textbox', { name: '적용시작일' });
    fireEvent.change(applyStart, { target: { value: '20261210' } });
    fireEvent.blur(applyStart);
    await waitFor(() => expect(applyStart).toHaveValue('2026-12-10'));
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.click(revise);

    const dialog = await screen.findByRole('dialog', { name: '버전 갱신' });
    const confirm = within(dialog).getByRole('button', { name: '버전 갱신' });
    expect(confirm).toBeDisabled();
    const changeTypeSelect = within(dialog).getByRole('combobox', { name: '변경구분' });
    expect(changeTypeSelect).toHaveTextContent('선택');
    fireEvent.mouseDown(changeTypeSelect);
    const choices = await screen.findByRole('listbox', { name: '변경구분' });
    expect(choices).toHaveAttribute('aria-multiselectable', 'true');
    expect(within(choices).queryByRole('option', { name: '신규등록' })).not.toBeInTheDocument();
    for (const label of ['품질분석규격변경', '배합변경', '공정변경', '부재료변경', '셋트제품변경']) {
      expect(within(within(choices).getByRole('option', { name: label })).getByRole('checkbox')).toBeInTheDocument();
    }
    fireEvent.click(within(choices).getByRole('option', { name: '공정변경' }));
    fireEvent.click(within(choices).getByRole('option', { name: '배합변경' }));
    expect(changeTypeSelect).toHaveTextContent('배합변경, 공정변경');
    fireEvent.keyDown(choices, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    const reason = within(dialog).getByRole('textbox', { name: '변경사유' });
    expect(reason).toHaveAttribute('maxlength', '500');
    fireEvent.change(reason, { target: { value: '배합 조정' } });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);

    await waitFor(() => expect(reviseWorkStandard).toHaveBeenCalledTimes(1));
    expect(saveWorkStandard).not.toHaveBeenCalled();
    expect(reviseWorkStandard).toHaveBeenCalledWith(base.workStandardId, expect.objectContaining({
      changeTypeCodes: ['FORMULA_CHANGE', 'PROCESS_CHANGE'],
      changeReason: '배합 조정',
      expectedUpdatedAt: '2026-08-06T14:14:00',
      header: expect.objectContaining({ managementNo: 'MGT-REV3', applyStartDt: '2026-12-10' }),
      formulaRows: expect.arrayContaining([expect.objectContaining({ inputOrder: '가' })]),
    }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '버전 갱신' })).not.toBeInTheDocument());
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 3');
    expect(within(basicInfo).getByLabelText('작업표준서 번호')).toHaveValue('WS-20261204-0002');
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
    expect(within(basicInfo).getByRole('textbox', { name: '변경구분' })).toHaveValue('배합변경, 공정변경');
    expect(showSuccess).toHaveBeenCalledWith('작업표준서 버전이 갱신되었습니다. 작업표준서 번호: WS-20261204-0002 (Rev 3)');
    expect(screen.queryByText(/Rev 2\)\. 저장하면 이 작업표준서가 수정됩니다/)).not.toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  async function enterNewVersionFields(basicInfo: HTMLElement, managementNo: string, typed: string, expected: string) {
    fireEvent.change(within(basicInfo).getByRole('textbox', { name: '관리번호' }), { target: { value: managementNo } });
    const applyStart = within(basicInfo).getByRole('textbox', { name: '적용시작일' });
    fireEvent.change(applyStart, { target: { value: typed } });
    fireEvent.blur(applyStart);
    await waitFor(() => expect(applyStart).toHaveValue(expected));
  }

  it('does not open the 버전 갱신 dialog until 관리번호 and 적용시작일 differ from the base revision', async () => {
    mockWorkStandardApis();
    const reviseWorkStandard = vi.spyOn(workStandardService, 'reviseWorkStandard');
    const { basicInfo, revise } = await openLoadedMilkStandard();
    const sample = SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!;
    expect(within(basicInfo).getByRole('textbox', { name: '관리번호' })).toHaveValue(sample.managementNo);

    // 불러온 내용 그대로: 관리번호 동일, 적용시작일(2026-11-01) 동일
    fireEvent.click(revise);
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('새 버전의 관리번호를 입력해 주세요. 관리번호는 버전마다 달라야 합니다.')).toBeInTheDocument();
    expect(within(alert).getByText('적용시작일은 이전 버전(Rev 2)의 적용시작일보다 늦어야 합니다.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '버전 갱신' })).not.toBeInTheDocument();

    // 관리번호만 바꾸고 적용시작일은 이전 버전보다 빠르게
    await enterNewVersionFields(basicInfo, 'MGT-REV3', '20261020', '2026-10-20');
    fireEvent.click(revise);
    await waitFor(() => expect(
      screen.queryByText('새 버전의 관리번호를 입력해 주세요. 관리번호는 버전마다 달라야 합니다.'),
    ).not.toBeInTheDocument());
    expect(screen.getByText('적용시작일은 이전 버전(Rev 2)의 적용시작일보다 늦어야 합니다.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '버전 갱신' })).not.toBeInTheDocument();

    // 둘 다 새 값이면 창이 열린다
    await enterNewVersionFields(basicInfo, 'MGT-REV3', '20261110', '2026-11-10');
    fireEvent.click(revise);
    const dialog = await screen.findByRole('dialog', { name: '버전 갱신' });
    expect(within(dialog).getByText(/화면의 관리번호와 적용시작일로 새 버전을 만듭니다/)).toBeInTheDocument();
    expect(reviseWorkStandard).not.toHaveBeenCalled();
  }, PAGE_TEST_TIMEOUT);

  it('keeps the 버전 갱신 dialog open with the input and shows the server error inline', async () => {
    mockWorkStandardApis();
    const reviseWorkStandard = vi.spyOn(workStandardService, 'reviseWorkStandard')
      .mockRejectedValue(new Error('이미 사용 중인 관리번호입니다.'));
    const { basicInfo, revise } = await openLoadedMilkStandard();
    await enterNewVersionFields(basicInfo, 'MGT-REV3', '20261210', '2026-12-10');
    fireEvent.click(revise);

    const dialog = await screen.findByRole('dialog', { name: '버전 갱신' });
    const changeTypeSelect = within(dialog).getByRole('combobox', { name: '변경구분' });
    fireEvent.mouseDown(changeTypeSelect);
    const choices = await screen.findByRole('listbox', { name: '변경구분' });
    fireEvent.click(within(choices).getByRole('option', { name: '공정변경' }));
    fireEvent.click(within(choices).getByRole('option', { name: '부재료변경' }));
    fireEvent.click(within(choices).getByRole('option', { name: '배합변경' }));
    fireEvent.click(within(choices).getByRole('option', { name: '배합변경' }));
    expect(within(within(choices).getByRole('option', { name: '배합변경' })).getByRole('checkbox')).not.toBeChecked();
    fireEvent.keyDown(choices, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    fireEvent.change(within(dialog).getByRole('textbox', { name: '변경사유' }), { target: { value: '공정 변경' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '버전 갱신' }));

    await waitFor(() => expect(reviseWorkStandard).toHaveBeenCalledTimes(1));
    expect(await within(dialog).findByText('이미 사용 중인 관리번호입니다.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '버전 갱신' })).toBeInTheDocument();
    expect(changeTypeSelect).toHaveTextContent('공정변경, 부재료변경');
    fireEvent.mouseDown(changeTypeSelect);
    const retainedChoices = await screen.findByRole('listbox', { name: '변경구분' });
    expect(within(within(retainedChoices).getByRole('option', { name: '공정변경' })).getByRole('checkbox')).toBeChecked();
    expect(within(within(retainedChoices).getByRole('option', { name: '부재료변경' })).getByRole('checkbox')).toBeChecked();
    fireEvent.keyDown(retainedChoices, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(within(dialog).getByRole('textbox', { name: '변경사유' })).toHaveValue('공정 변경');
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 2');
  }, PAGE_TEST_TIMEOUT);
});

describe('work standard copy and revise buttons', () => {
  it('displays every saved change category using common-code labels with unknown-code fallback', () => {
    render(
      <WorkStandardBasicInfo
        header={{
          ...createEmptyWorkStandardHeader(),
          changeTypeCode: 'PROCESS_CHANGE',
          changeType: '공정변경',
          changeTypeCodes: ['PROCESS_CHANGE', 'SUB_MATERIAL_CHANGE', 'EXISTING_CUSTOM'],
        }}
        onChange={vi.fn()}
        onSelectMaterial={vi.fn()}
        changeTypeOptions={[
          { value: 'PROCESS_CHANGE', label: '공정변경' },
          { value: 'SUB_MATERIAL_CHANGE', label: '부재료변경' },
        ]}
        itemKind={null}
      />,
    );
    expect(screen.getByRole('textbox', { name: '변경구분' }))
      .toHaveValue('공정변경, 부재료변경, EXISTING_CUSTOM');
  });

  it('shows 복사 and 버전 갱신 at the right of the basic info and copies the content to a new item', async () => {
    mockWorkStandardApis();
    renderInRouter(
      <WorkStandardCreatePage
        {...baseProps}
        currentMenuName="작업표준서 등록"
        selectedMenuPermissions={permissions}
      />,
    );
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    expect(within(basicInfo).getByRole('button', { name: '복사' })).toBeDisabled();
    expect(within(basicInfo).getByRole('button', { name: '버전 갱신' })).toBeDisabled();

    await chooseMaterial('카카올라 밀크 생초콜릿');
    await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)/);
    fireEvent.click(within(basicInfo).getByRole('button', { name: '복사' }));
    expect(await screen.findByText(/기본정보·공정절차·배합비·부재료·셋트제품을 복사했습니다/)).toBeInTheDocument();
    expect(within(basicInfo).getByLabelText('품목코드')).toHaveValue('품목 선택 시 자동 입력');
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1');
    expect(screen.getByRole('tab', { name: '배합비 (4)' })).toBeInTheDocument();

    // 작업표준서가 이미 있는 품목으로는 복사할 수 없다.
    await chooseMaterial('카카올라 다크 생초콜릿 \\[판\\]');
    expect(await screen.findByText(/복사할 대상은 작업표준서가 없는 품목/)).toBeInTheDocument();

    await chooseMaterial('신규 샘플 생초콜릿');
    expect(await screen.findByText(/저장하면 선택한 품목의 작업표준서로 저장됩니다/)).toBeInTheDocument();
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1');
    expect(screen.getByRole('tab', { name: '배합비 (4)' })).toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('asks the parent to switch to copy or revise from a saved work standard', async () => {
    mockWorkStandardApis();
    const onRequestCopy = vi.fn();
    const onRequestRevise = vi.fn();
    renderInRouter(
      <WorkStandardCreatePage
        {...baseProps}
        currentMenuName="작업표준서 등록"
        selectedMenuPermissions={permissions}
        mode="view"
        workStandardId={1}
        embedded
        onRequestCopy={onRequestCopy}
        onRequestRevise={onRequestRevise}
      />,
    );
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    const copy = within(basicInfo).getByRole('button', { name: '복사' });
    const revise = within(basicInfo).getByRole('button', { name: '버전 갱신' });
    await waitFor(() => expect(copy).toBeEnabled());
    expect(revise).toBeEnabled();
    fireEvent.click(copy);
    fireEvent.click(revise);
    expect(onRequestCopy).toHaveBeenCalledWith(1);
    expect(onRequestRevise).toHaveBeenCalledWith(1);
  }, PAGE_TEST_TIMEOUT);

  it('does not allow revising an older revision', async () => {
    mockWorkStandardApis();
    renderInRouter(
      <WorkStandardCreatePage
        {...baseProps}
        currentMenuName="작업표준서 등록"
        selectedMenuPermissions={permissions}
        mode="view"
        workStandardId={101}
        embedded
        onRequestCopy={vi.fn()}
        onRequestRevise={vi.fn()}
      />,
    );
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 2'));
    expect(within(basicInfo).getByRole('button', { name: '버전 갱신' })).toBeDisabled();
  }, PAGE_TEST_TIMEOUT);

  it('retains the saved common-code selections when opening an existing standard', async () => {
    mockWorkStandardApis();
    renderInRouter(
      <WorkStandardCreatePage
        {...baseProps}
        currentMenuName="작업표준서 등록"
        selectedMenuPermissions={permissions}
        mode="view"
        workStandardId={1}
        embedded
      />,
    );
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 3'));
    expect(within(basicInfo).queryByLabelText('품목유형')).not.toBeInTheDocument();
    expect(within(basicInfo).getByRole('textbox', { name: '변경구분' })).toHaveValue('품질분석규격변경');
    expect(within(basicInfo).getByRole('textbox', { name: '작업표준서 번호' })).toHaveValue('WS-20260210-0001');
    expect(within(basicInfo).getByRole('textbox', { name: '관리번호' })).toHaveValue('라-F-07-001');
  }, PAGE_TEST_TIMEOUT);

  it('retains all persisted assignment IDs when loading an existing standard', async () => {
    mockWorkStandardApis();
    const { result } = renderHook(() => useWorkStandardEditor({ mode: 'view', workStandardId: 1 }));
    await waitFor(() => expect(result.current.loaded?.workStandardId).toBe(1));
    expect(result.current.header).not.toHaveProperty('materialTypeCode');
    expect(result.current.header).toEqual(expect.objectContaining({
      workStandardNo: 'WS-20260210-0001',
      managementNo: '라-F-07-001',
      changeTypeCode: 'QUALITY_ANALYSIS_SPEC_CHANGE',
      productionManagerId: 31,
      researcherId: 32,
      salesManagerId: 33,
    }));
  }, PAGE_TEST_TIMEOUT);
});

describe('work standard status page', () => {
  function renderStatus() {
    return renderInRouter(
      <WorkStandardStatusPage
        {...baseProps}
        currentMenuName="작업표준서 현황"
        selectedMenuPermissions={permissions}
      />,
    );
  }

  it('lists the latest revisions and opens the detail panel from the management number', async () => {
    mockWorkStandardApis();
    renderStatus();
    const grid = await screen.findByRole('grid', { name: '작업표준서 현황 목록' }, { timeout: 15000 });
    expect(await within(grid).findByText('(반)카카올라 다크 생초콜릿 [판]')).toBeInTheDocument();
    // 같은 품목의 이전 Revision(Rev 2)은 최신 Revision 조회에서 제외된다.
    expect(within(grid).queryByText('라-F-07-101')).not.toBeInTheDocument();
    expect(within(grid).queryByText('WS-20260210-0101')).not.toBeInTheDocument();
    expect(within(grid).getByText('라-F-07-001')).toBeInTheDocument();

    fireEvent.click(within(grid).getByRole('button', { name: 'WS-20260210-0001' }));
    const panel = await screen.findByRole('region', { name: '작업표준서 상세' });
    expect(await within(panel).findByText('작업표준서 번호: WS-20260210-0001 (Rev 3)')).toBeInTheDocument();
    expect(within(panel).getByText('품군')).toBeInTheDocument();
    expect(within(panel).getByText('관리번호')).toBeInTheDocument();
    expect(within(panel).getByText('라-F-07-001')).toBeInTheDocument();
    expect(within(panel).getByText('변경사유')).toBeInTheDocument();
    expect(within(panel).queryByText('품목유형')).not.toBeInTheDocument();
    expect(within(panel).queryByText('제품구분')).not.toBeInTheDocument();
    expect(within(panel).getByRole('list', { name: '공정절차' })).toBeInTheDocument();
    expect(within(panel).getByRole('table', { name: '배합비' })).toBeInTheDocument();
    expect(within(panel).getByTestId('owner-comments-section')).toBeInTheDocument();
    // 영업관리 상세처럼 작업 버튼은 더보기 메뉴에 있다. 복사·버전 갱신·삭제는 수정 창에서만 한다.
    expect(within(panel).queryByRole('button', { name: '수정' })).not.toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: '작업표준서 더보기' }));
    await screen.findByRole('menuitem', { name: '자세히보기' });
    // 순서: 자세히보기, 문서 공유하기, 수정, 이력보기
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      '자세히보기',
      '문서 공유하기',
      '수정',
      '이력보기',
    ]);
    expect(screen.getByRole('menuitem', { name: '수정' })).toBeEnabled();
    expect(screen.queryByRole('menuitem', { name: '복사' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '버전 갱신' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '삭제' })).not.toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('opens the edit window from the more menu where 버전 갱신 is handled', async () => {
    mockWorkStandardApis();
    renderStatus();
    const grid = await screen.findByRole('grid', { name: '작업표준서 현황 목록' }, { timeout: 15000 });
    await within(grid).findByText('(반)카카올라 다크 생초콜릿 [판]');
    fireEvent.click(within(grid).getByRole('button', { name: 'WS-20260210-0001' }));
    const panel = await screen.findByRole('region', { name: '작업표준서 상세' });
    await within(panel).findByText('작업표준서 번호: WS-20260210-0001 (Rev 3)');

    fireEvent.click(within(panel).getByRole('button', { name: '작업표준서 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '수정' }));

    const editor = await screen.findByRole('dialog', { name: '작업표준서 수정' });
    const basicInfo = await within(editor).findByRole('region', { name: '작업표준서 기본정보' });
    expect(within(basicInfo).getByRole('button', { name: '버전 갱신' })).toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('opens the work-standard change history from its detail panel', async () => {
    mockWorkStandardApis();
    renderStatus();
    const grid = await screen.findByRole('grid', { name: '작업표준서 현황 목록' }, { timeout: 15000 });
    await within(grid).findByText('(반)카카올라 다크 생초콜릿 [판]');
    fireEvent.click(within(grid).getByRole('button', { name: 'WS-20260210-0001' }));
    const panel = await screen.findByRole('region', { name: '작업표준서 상세' });

    fireEvent.click(within(panel).getByRole('button', { name: '작업표준서 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const historyDialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(await within(historyDialog).findByText('변경 이력이 없습니다.')).toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);
});

describe('work standard live formula rows', () => {
  it('exposes edited formula rows for the process input-material picker', async () => {
    mockBasicInfoPickerApis();
    const { result } = renderHook(() => useWorkStandardEditor({ mode: 'create' }));
    const formulaRows = [SAMPLE_WORK_STANDARDS[0].formulaRows[0]];
    await waitFor(() => expect(result.current.commonCodeLoading).toBe(false));

    act(() => result.current.trackFormula(formulaRows, true));

    expect(result.current).toHaveProperty('formulaRows', formulaRows);
  });
});

describe('work standard ordinary-save version gate', () => {
  it.each(['process', 'formula', 'both'] as const)(
    'blocks an ordinary save when %s content changes and keeps the edits',
    async (changedSection) => {
      mockWorkStandardApis();
      const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard');
      const { result } = renderHook(() => useWorkStandardEditor({ mode: 'view', workStandardId: 2 }));
      await waitFor(() => expect(result.current.loaded?.workStandardId).toBe(2));

      const processRows = result.current.loaded!.processRows.map((row, index) =>
        index === 0 ? { ...row, description: `${row.description} 수정` } : row,
      );
      const formulaRows = result.current.loaded!.formulaRows.map((row, index) =>
        index === 0 ? { ...row, contentWeight: (row.contentWeight ?? 0) + 1 } : row,
      );
      act(() => {
        if (changedSection === 'process' || changedSection === 'both') {
          result.current.trackProcess(processRows, true);
        }
        if (changedSection === 'formula' || changedSection === 'both') {
          result.current.trackFormula(formulaRows, true);
        }
      });

      await act(async () => result.current.save());

      expect(saveWorkStandard).not.toHaveBeenCalled();
      expect(result.current.error).toBe('공정절차 또는 배합비 변경은 버전 갱신으로 저장해 주세요.');
      if (changedSection === 'process' || changedSection === 'both') {
        expect(result.current.processRows[0].description).toContain('수정');
      }
      if (changedSection === 'formula' || changedSection === 'both') {
        expect(result.current.formulaRows[0].contentWeight).toBe(formulaRows[0].contentWeight);
      }
    },
  );

  it.each([
    ['auxiliary materials', 2, 'sub'],
    ['set-product rows', 1, 'set'],
  ] as const)('allows an ordinary save when only %s change', async (_label, workStandardId, section) => {
    mockWorkStandardApis();
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard');
    const { result } = renderHook(() => useWorkStandardEditor({ mode: 'view', workStandardId }));
    await waitFor(() => expect(result.current.loaded?.workStandardId).toBe(workStandardId));
    saveWorkStandard.mockResolvedValue(result.current.loaded!);

    act(() => {
      if (section === 'sub') {
        result.current.trackSub(
          result.current.loaded!.subMaterialRows.map((row, index) =>
            index === 0 ? { ...row, requiredQty: row.requiredQty + 1 } : row,
          ),
          true,
        );
      } else {
        result.current.trackSet(
          result.current.loaded!.setProductRows.map((row, index) =>
            index === 0 ? { ...row, remark: `${row.remark} 수정` } : row,
          ),
          true,
        );
      }
    });
    await act(async () => result.current.save());

    expect(saveWorkStandard).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBe('');
  });

  it('allows an ordinary save when process and formula content are unchanged', async () => {
    mockWorkStandardApis();
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard');
    const { result } = renderHook(() => useWorkStandardEditor({ mode: 'view', workStandardId: 2 }));
    await waitFor(() => expect(result.current.loaded?.workStandardId).toBe(2));
    saveWorkStandard.mockResolvedValue(result.current.loaded!);

    await act(async () => result.current.save());

    expect(saveWorkStandard).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBe('');
  });
});
