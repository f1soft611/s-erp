import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkStandardCreatePage } from '../src/pages/co/work-standard/create/WorkStandardCreatePage';
import { WorkStandardStatusPage } from '../src/pages/co/work-standard/status/WorkStandardStatusPage';
import { findLatestWorkStandardByMaterial, resetWorkStandardMock } from '../src/pages/co/work-standard/services/workStandard.service';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';

vi.mock('../src/pages/co/master/materials/services/materialManagement.service', () => ({
  fetchMaterials: vi.fn(async () => []),
}));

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

async function chooseMaterial(name: string) {
  fireEvent.click(screen.getByRole('button', { name: '품목 선택' }));
  const dialog = await screen.findByRole('dialog', { name: '품목 선택' });
  fireEvent.click(within(dialog).getByRole('button', { name: '검색' }));
  fireEvent.click(await within(dialog).findByRole('button', { name: new RegExp(`${name}.*선택$`) }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 선택' })).not.toBeInTheDocument(), {
    timeout: 5000,
  });
}

beforeEach(() => {
  resetWorkStandardMock();
});

describe('work standard create page', () => {
  function renderCreate() {
    return renderInRouter(
      <WorkStandardCreatePage
        {...baseProps}
        currentMenuName="작업표준서 등록"
        selectedMenuPermissions={permissions}
      />,
    );
  }

  it('shows the registration-first layout without the removed fields and the three detail tabs', async () => {
    renderCreate();
    const basicInfo = await screen.findByRole('region', { name: '작업표준서 기본정보' });
    ['생산단위', '기준 생산량', '판당 개수', '소비기한 기준'].forEach((label) => {
      expect(within(basicInfo).queryByLabelText(label)).not.toBeInTheDocument();
    });
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1');
    expect(screen.queryByRole('grid', { name: '작업표준서 목록' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '공정절차 0' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '배합비 0' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '부재료/셋트제품 0' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '초기화' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it('shows the validation messages in one alert when saving an empty form', async () => {
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('품목을 선택해 주세요.')).toBeInTheDocument();
    expect(within(alert).getByText('관리번호를 입력해 주세요.')).toBeInTheDocument();
  }, PAGE_TEST_TIMEOUT);

  it('locks group processes and the group formula when a child item is selected', async () => {
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 다크 생초콜릿 24입');

    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).getByLabelText('구분')).toHaveValue('품규'));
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

  it('keeps every tab editable for a group item', async () => {
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 다크 생초콜릿 \\[판\\]');
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    await waitFor(() => expect(within(basicInfo).getByLabelText('구분')).toHaveValue('품군'));
    expect(screen.getByRole('button', { name: '공정 추가' })).toBeEnabled();
    fireEvent.click(screen.getByRole('tab', { name: /배합비/ }));
    expect(screen.getByRole('button', { name: '원료 추가' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);

  it('loads an already registered item for editing and saves it without a new revision', async () => {
    renderCreate();
    await screen.findByRole('region', { name: '작업표준서 기본정보' });
    await chooseMaterial('카카올라 밀크 생초콜릿');
    expect(await screen.findByText(/이미 등록된 작업표준서입니다\(Rev 2\)\. 저장하면 이 작업표준서가 수정됩니다/)).toBeInTheDocument();
    const basicInfo = screen.getByRole('region', { name: '작업표준서 기본정보' });
    expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 2');
    expect(within(basicInfo).getByLabelText('제정일자')).toBeDisabled();
    expect(screen.getByRole('tab', { name: '배합비 4' })).toBeInTheDocument();

    fireEvent.change(within(basicInfo).getByLabelText(/영업담당자/), { target: { value: '수정담당' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(within(basicInfo).getByLabelText('Revision No')).toHaveValue('Rev. 1'));
    const latest = await findLatestWorkStandardByMaterial(2);
    expect(latest?.revision).toBe(2);
    expect(latest?.salesManager).toBe('수정담당');
  }, PAGE_TEST_TIMEOUT);

  it('creates a new revision only through the 버전 개정 button', async () => {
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
    fireEvent.change(within(basicInfo).getByLabelText(/적용시작일/), { target: { value: '2026-12-10' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(async () => expect((await findLatestWorkStandardByMaterial(2))?.revision).toBe(3));
  }, PAGE_TEST_TIMEOUT);
});

describe('work standard copy and revise buttons', () => {
  it('shows 복사 and 버전 개정 at the right of the basic info and copies the content to a new item', async () => {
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
    renderStatus();
    const grid = await screen.findByRole('grid', { name: '작업표준서 현황 목록' }, { timeout: 15000 });
    expect(await within(grid).findByText('(반)카카올라 다크 생초콜릿 [판]')).toBeInTheDocument();
    // 같은 품목의 이전 Revision(Rev 2)은 최신 Revision 조회에서 제외된다.
    expect(within(grid).queryByText('라-F-07-101')).not.toBeInTheDocument();

    fireEvent.click(within(grid).getByRole('button', { name: '라-F-07-001' }));
    const panel = await screen.findByRole('region', { name: '작업표준서 상세' });
    expect(await within(panel).findByText('관리번호: 라-F-07-001 (Rev 3)')).toBeInTheDocument();
    expect(within(panel).getByText('품군')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: '자세히보기' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: '수정' })).toBeEnabled();
    expect(within(panel).getByRole('button', { name: '개정' })).toBeEnabled();
  }, PAGE_TEST_TIMEOUT);
});
