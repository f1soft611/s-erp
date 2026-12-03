import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkStandardCreatePage } from '../src/pages/co/work-standard/create/WorkStandardCreatePage';
import { WorkStandardBasicInfo } from '../src/pages/co/work-standard/components/WorkStandardBasicInfo';
import { useWorkStandardEditor } from '../src/pages/co/work-standard/hooks/useWorkStandardEditor';
import { createEmptyWorkStandardHeader, SAMPLE_MATERIALS, SAMPLE_WORK_STANDARDS } from '../src/pages/co/work-standard/data/workStandard.data';
import { WorkStandardStatusPage } from '../src/pages/co/work-standard/status/WorkStandardStatusPage';
import { findLatestWorkStandardByMaterial } from '../src/pages/co/work-standard/services/workStandard.service';
import * as workStandardService from '../src/pages/co/work-standard/services/workStandard.service';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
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
      materialTypeOptions={[]}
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
      materialTypeCode: 'CHOCOLATE',
      materialTypeName: '초콜릿',
      changeTypeCode: item.revision === 1 ? 'NEW' : 'QUALITY_ANALYSIS_SPEC_CHANGE',
      changeTypeName: item.changeType,
      managementNo: item.managementNo,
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
    if (path.startsWith('/api/v1/co/master/materials/picker')) return { resultList: materials } as never;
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
    expect(within(basicInfo).getByLabelText('품목유형')).toBeInTheDocument();
    expect(within(basicInfo).queryByLabelText('제품구분')).not.toBeInTheDocument();
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1');
    expect(screen.queryByRole('grid', { name: '작업표준서 목록' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '공정절차 0' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '배합비 0' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '부재료/셋트제품 0' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '초기화' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it('shows required header validation beside each field after a failed save', async () => {
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await within(basicInfo).findByText('품목을 선택해 주세요.')).toBeInTheDocument();
    expect(within(basicInfo).getByText('변경구분을 선택해 주세요.')).toBeInTheDocument();
    expect(within(basicInfo).queryByText('적용시작일을 입력해 주세요.')).not.toBeInTheDocument();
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
        '/api/v1/co/master/materials/picker?materialTypeCodes=PRODUCT%2CSEMI',
        expect.anything(),
      );
    });
  }, PAGE_TEST_TIMEOUT);

  it('shows labels from MATERIAL_TYPE and WORK_STANDARD_CHANGE_TYPE common codes', async () => {
    mockBasicInfoPickerApis();
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });

    await waitFor(() => expect(within(basicInfo).getByLabelText('품목유형')).toBeEnabled());
    fireEvent.mouseDown(within(basicInfo).getByRole('combobox', { name: '품목유형' }));
    expect(await screen.findByRole('option', { name: '초콜릿' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: '초콜릿' }));

    fireEvent.mouseDown(within(basicInfo).getByRole('combobox', { name: '변경구분' }));
    for (const label of ['신규등록', '품질분석규격변경', '배합변경', '공정변경']) {
      expect(await screen.findByRole('option', { name: label })).toBeInTheDocument();
    }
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
      within(basicInfo).getByRole('textbox', { name: 'Revision No' }),
      within(basicInfo).getByRole('combobox', { name: '변경구분' }),
      within(basicInfo).getByRole('textbox', { name: '품목코드' }),
      within(basicInfo).getByRole('textbox', { name: '품목' }),
      within(basicInfo).getByRole('textbox', { name: '규격' }),
      within(basicInfo).getByRole('textbox', { name: '품목계정' }),
      within(basicInfo).getByRole('combobox', { name: '품목유형' }),
      within(basicInfo).getByRole('textbox', { name: '적용시작일' }),
      within(basicInfo).getByRole('textbox', { name: '적용종료일' }),
      within(basicInfo).getByRole('textbox', { name: '제정일자' }),
      within(basicInfo).getByRole('textbox', { name: '개정일자' }),
      within(basicInfo).getByLabelText('생산책임자'),
      within(basicInfo).getByLabelText('담당연구원'),
      within(basicInfo).getByLabelText('영업담당자'),
    ];

    expect(fields[0]).toHaveAttribute('readonly');
    for (let index = 0; index < fields.length - 1; index += 1) {
      expect(fields[index]!.compareDocumentPosition(fields[index + 1]!) & Node.DOCUMENT_POSITION_FOLLOWING)
        .toBeTruthy();
    }
  });

  it('keeps the requested fields together in their four visual rows', () => {
    renderBasicInfo();
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    const expectedRows = [
      ['작업표준서 번호', 'Revision No', '변경구분'],
      ['품목코드', '품목', '규격', '품목계정', '품목유형'],
      ['적용시작일', '적용종료일', '제정일자', '개정일자'],
      ['생산책임자', '담당연구원', '영업담당자'],
    ];

    for (let index = 0; index < expectedRows.length; index += 1) {
      const row = within(basicInfo).getByRole('group', { name: `기본정보 행 ${index + 1}` });
      for (const label of expectedRows[index]!) {
        const control = ['변경구분', '품목유형'].includes(label)
          ? within(row).getByRole('combobox', { name: label })
          : within(row).getByRole('textbox', { name: label === '품목' ? /^품목$/ : label });
        expect(control).toBeInTheDocument();
      }
    }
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
    expect(within(alert).getByText('변경구분을 선택해 주세요.')).toBeInTheDocument();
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
    expect(screen.getByRole('tab', { name: '공정절차 6' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '배합비 6' })).toBeInTheDocument();
    expect(
      screen.getByText(/상위 품군 "\(반\)카카올라 다크 생초콜릿 \[판\]" Rev 3의 공정 6건은 읽기 전용입니다\. 수정은 품군에서 합니다\./),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '배합비 6' }));
    expect(
      screen.getByText(/Rev 3의 배합비입니다\. 수정·추가는 품군에서 합니다\./),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '원료 추가' })).not.toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('classifies a child using its actual parent rather than fixture IDs', async () => {
    mockWorkStandardApis(true);
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 다크 생초콜릿 24입');
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).queryByLabelText('구분')).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: '공정절차 6' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '배합비 6' })).toBeInTheDocument();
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
    const saveWorkStandard = vi.spyOn(workStandardService, 'saveWorkStandard').mockResolvedValue(
      SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!,
    );
    renderCreate(onDirtyChange);
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 밀크 생초콜릿');
    expect(await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)\. 저장하면 이 작업표준서가 수정됩니다/)).toBeInTheDocument();
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 2');
    expect(within(basicInfo).getByLabelText('제정일자')).toBeDisabled();
    expect(screen.getByRole('tab', { name: '배합비 4' })).toBeInTheDocument();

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
    expect(within(basicInfo).getByLabelText('작업표준서 번호')).toHaveValue(
      SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!.managementNo,
    );
    expect(screen.getByRole('tab', { name: '배합비 4' })).toBeInTheDocument();
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));

    fireEvent.mouseDown(within(basicInfo).getByRole('combobox', { name: /변경구분/ }));
    fireEvent.click(await screen.findByRole('option', { name: '배합변경' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(saveWorkStandard).toHaveBeenCalledTimes(2));
    expect(saveWorkStandard.mock.calls[1][0]).toEqual(expect.objectContaining({
      mode: 'edit',
      workStandardId: SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!.workStandardId,
      expectedUpdatedAt: SAMPLE_WORK_STANDARDS.find((item) => item.materialId === 2)!.updatedAt,
    }));
  }, PAGE_TEST_TIMEOUT);

  it('keeps revision persistence deferred after opening the 버전 개정 form', async () => {
    mockWorkStandardApis();
    const apiPost = vi.spyOn(apiClient, 'apiPost').mockRejectedValue(new Error('개정 생성은 후속 작업 범위입니다.'));
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 밀크 생초콜릿');
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)/);
    const revise = within(basicInfo).getByRole('button', { name: '버전 개정' });
    await waitFor(() => expect(revise).toBeEnabled());
    fireEvent.click(revise);
    expect(await screen.findByText(/Rev 2에서 Rev 3로 개정합니다/)).toBeInTheDocument();
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 3');
    expect(screen.getByRole('tab', { name: '배합비 4' })).toBeInTheDocument();

    fireEvent.mouseDown(within(basicInfo).getByRole('combobox', { name: /변경구분/ }));
    fireEvent.click(await screen.findByRole('option', { name: '공정변경' }));
    fireEvent.change(within(basicInfo).getByRole('textbox', { name: '적용시작일' }), { target: { value: '2026-12-10' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('개정 생성은 후속 작업 범위입니다.')).toBeInTheDocument();
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(await findLatestWorkStandardByMaterial(2)).toEqual(expect.objectContaining({ revision: 2 }));
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 3');
  }, PAGE_TEST_TIMEOUT);
});

describe('work standard copy and revise buttons', () => {
  it('shows 복사 and 버전 개정 at the right of the basic info and copies the content to a new item', async () => {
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
    expect(within(basicInfo).getByRole('button', { name: '버전 개정' })).toBeDisabled();

    await chooseMaterial('카카올라 밀크 생초콜릿');
    await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)/);
    fireEvent.click(within(basicInfo).getByRole('button', { name: '복사' }));
    expect(await screen.findByText(/기본정보·공정절차·배합비·부재료·셋트제품을 복사했습니다/)).toBeInTheDocument();
    expect(within(basicInfo).getByLabelText('품목코드')).toHaveValue('품목 선택 시 자동 입력');
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1');
    expect(screen.getByRole('tab', { name: '배합비 4' })).toBeInTheDocument();

    // 작업표준서가 이미 있는 품목으로는 복사할 수 없다.
    await chooseMaterial('카카올라 다크 생초콜릿 \\[판\\]');
    expect(await screen.findByText(/복사할 대상은 작업표준서가 없는 품목/)).toBeInTheDocument();

    await chooseMaterial('신규 샘플 생초콜릿');
    expect(await screen.findByText(/저장하면 선택한 품목의 작업표준서로 저장됩니다/)).toBeInTheDocument();
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1');
    expect(screen.getByRole('tab', { name: '배합비 4' })).toBeInTheDocument();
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
    const revise = within(basicInfo).getByRole('button', { name: '버전 개정' });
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
    expect(within(basicInfo).getByRole('button', { name: '버전 개정' })).toBeDisabled();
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
    expect(within(basicInfo).getByRole('combobox', { name: '품목유형' })).toHaveTextContent('초콜릿');
    expect(within(basicInfo).getByRole('combobox', { name: '변경구분' })).toHaveTextContent('품질분석규격변경');
  }, PAGE_TEST_TIMEOUT);

  it('retains all persisted assignment IDs when loading an existing standard', async () => {
    mockWorkStandardApis();
    const { result } = renderHook(() => useWorkStandardEditor({ mode: 'view', workStandardId: 1 }));
    await waitFor(() => expect(result.current.loaded?.workStandardId).toBe(1));
    expect(result.current.header).toEqual(expect.objectContaining({
      materialTypeCode: 'CHOCOLATE',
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

    fireEvent.click(within(grid).getByRole('button', { name: '라-F-07-001' }));
    const panel = await screen.findByRole('region', { name: '작업표준서 상세' });
    expect(await within(panel).findByText('관리번호: 라-F-07-001 (Rev 3)')).toBeInTheDocument();
    expect(within(panel).getByText('품군')).toBeInTheDocument();
    expect(within(panel).getByText('품목유형')).toBeInTheDocument();
    expect(within(panel).queryByText('제품구분')).not.toBeInTheDocument();
    expect(within(panel).getByTestId('owner-comments-section')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: '자세히보기' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: '수정' })).toBeEnabled();
    expect(within(panel).getByRole('button', { name: '개정' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it('opens the work-standard change history from its detail panel', async () => {
    mockWorkStandardApis();
    renderStatus();
    const grid = await screen.findByRole('grid', { name: '작업표준서 현황 목록' }, { timeout: 15000 });
    await within(grid).findByText('(반)카카올라 다크 생초콜릿 [판]');
    fireEvent.click(within(grid).getByRole('button', { name: '라-F-07-001' }));
    const panel = await screen.findByRole('region', { name: '작업표준서 상세' });

    fireEvent.click(within(panel).getByRole('button', { name: '이력보기' }));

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
