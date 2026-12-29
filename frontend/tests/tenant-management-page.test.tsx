import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiNetworkError, ApiResponseError } from '../src/shared/services/apiErrors';
import { TenantManagementPage } from '../src/pages/settings/platform/tenants/TenantManagementPage';
import { toTenantCode, toDbName } from '../src/pages/settings/platform/tenants/data/tenantData';

const { apiGet, apiPost } = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => ({ apiGet, apiPost }));

const row = (over: Record<string, unknown> = {}) => ({
  tenantId: 2, tenantCode: 'T2000000001', tenantName: '예시상사', dbName: 'serp_t2000000001',
  dbStatus: 'NORMAL', appliedVersion: null, useAt: 'Y', central: false, ...over,
});

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

/** 목록 조회가 끝나 등록 버튼이 켜진 뒤 연다. */
const openRegister = async () => {
  await waitFor(() => expect(button('등록').disabled).toBe(false));
  fireEvent.click(button('등록'));
  return within(screen.getByRole('dialog'));
};

const permissions = { read: true, create: true, update: true, delete: false };

const click = (scope: ReturnType<typeof within>, name: string) => fireEvent.click(scope.getByRole('button', { name }));
const type = (scope: ReturnType<typeof within>, name: RegExp, value: string) => fireEvent.change(scope.getByRole('textbox', { name }), { target: { value } });

const renderPage = (isPlatformAdmin = true) =>
  render(
    <TenantManagementPage
      isPlatformAdmin={isPlatformAdmin}
      selectedMenuPermissions={permissions}
      breadcrumbItems={['환경설정', '플랫폼 관리', '테넌트관리']}
    />,
  );

describe('TenantManagementPage', () => {
  beforeEach(() => {
    apiGet.mockReset();
    apiPost.mockReset();
    apiGet.mockResolvedValue({ resultList: [row()] });
  });

  it('사업자번호 10자리에서 테넌트코드와 DB명을 만든다', () => {
    expect(toTenantCode('123-45-67890')).toBe('T1234567890');
    expect(toDbName('123-45-67890')).toBe('serp_t1234567890');
    expect(toTenantCode('123-45')).toBe('');
    expect(toDbName('')).toBe('');
  });

  it('플랫폼 관리자가 아니면 사용할 수 없다', () => {
    renderPage(false);
    expect(screen.getByText('플랫폼 관리자만 사용할 수 있습니다.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '등록' })).toBeNull();
  });

  it('회사정보를 입력해야 2단계로 가고, 3단계까지 입력값을 보여 준다', async () => {
    renderPage();
    const dialog = await openRegister();

    click(dialog, '다음');
    expect(dialog.getByText(/사업자등록번호 10자리/)).toBeTruthy();

    type(dialog, /사업자등록번호/, '1234567890');
    expect((dialog.getByRole('textbox', { name: /테넌트코드/ }) as HTMLInputElement).value).toBe('T1234567890');
    type(dialog, /회사명/, '테스트상사');
    click(dialog, '다음');

    type(dialog, /이름/, '홍길동');
    type(dialog, /이메일/, 'admin@example.com');
    type(dialog, /로그인 ID/, 'admin');
    click(dialog, '다음');

    expect(dialog.getByText('테스트상사')).toBeTruthy();
    expect(dialog.getByText('serp_t1234567890')).toBeTruthy();
    expect((dialog.getByRole('button', { name: 'DB 생성' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('이미 등록된 사업자번호는 다음으로 갈 수 없다', async () => {
    renderPage();
    const dialog = await openRegister();
    type(dialog, /사업자등록번호/, '2000000001');
    type(dialog, /회사명/, '중복상사');
    click(dialog, '다음');
    expect(dialog.getByText('이미 등록된 사업자번호입니다.')).toBeTruthy();
  });

  it('조회한 테넌트를 보여 주고 빈 적용 버전은 - 로 표시한다', async () => {
    renderPage();
    expect(await screen.findByText('예시상사')).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith('/api/v1/system/tenant-databases');
    fireEvent.click(button('예시상사 상세'));
    expect(within(screen.getByRole('dialog')).getByText('적용 버전').nextSibling?.textContent).toBe('-');
  });

  it('적용 버전을 모르면 마이그레이션을 최신으로 표시하지 않는다', async () => {
    renderPage();
    await screen.findByText('예시상사');
    expect(screen.queryByText('최신')).toBeNull();
  });

  it('대기 건수가 있는 테넌트를 차례로 적용하고 실패 사유를 보여 준 뒤 다시 읽는다', async () => {
    apiGet.mockResolvedValue({ resultList: [
      row({ appliedVersion: '2', pendingCount: 2 }),
      row({ tenantId: 3, tenantCode: 'T3000000001', tenantName: '둘째상사', appliedVersion: '2', pendingCount: 2 }),
    ] });
    apiPost
      .mockResolvedValueOnce({ item: { tenantId: 2, success: false, appliedVersion: '3', pendingCount: 1, message: 'V4 적용에 실패했습니다.' } })
      .mockResolvedValueOnce({ item: { tenantId: 3, success: true, appliedVersion: '4', pendingCount: 0 } });
    renderPage();
    await screen.findByText('둘째상사');
    fireEvent.click(button('일괄 마이그레이션'));
    const dialog = within(screen.getByRole('dialog'));
    click(dialog, '적용');

    expect(await dialog.findByText('실패: V4 적용에 실패했습니다.')).toBeTruthy();
    expect(await dialog.findByText('완료 · 버전 4')).toBeTruthy();
    expect(apiPost.mock.calls.map((call) => call[0])).toEqual([
      '/api/v1/system/tenant-databases/2/migrate', '/api/v1/system/tenant-databases/3/migrate',
    ]);
    const readsBefore = apiGet.mock.calls.length;
    fireEvent.click(dialog.getByText('닫기'));
    await waitFor(() => expect(apiGet.mock.calls.length).toBeGreaterThan(readsBefore));
  });

  it('응답을 받지 못한 테넌트는 실패로 표시하고 다음으로 넘어간다', async () => {
    apiGet.mockResolvedValue({ resultList: [row({ appliedVersion: '2', pendingCount: 1 })] });
    apiPost.mockRejectedValueOnce(new ApiNetworkError('network'));
    renderPage();
    await screen.findByText('예시상사');
    fireEvent.click(button('일괄 마이그레이션'));
    const dialog = within(screen.getByRole('dialog'));
    click(dialog, '적용');

    expect(await dialog.findByText(/^실패: 결과를 확인하지 못했습니다/)).toBeTruthy();
  });

  it('서버가 거절하면 그 사유를 보여 주고, 로그인이 끊기면 다음 테넌트를 시도하지 않는다', async () => {
    apiGet.mockResolvedValue({ resultList: [
      row({ appliedVersion: '2', pendingCount: 1 }),
      row({ tenantId: 3, tenantCode: 'T3000000001', tenantName: '둘째상사', appliedVersion: '2', pendingCount: 1 }),
    ] });
    apiPost.mockRejectedValueOnce(new ApiResponseError('로그인이 필요합니다.', 401));
    renderPage();
    await screen.findByText('둘째상사');
    fireEvent.click(button('일괄 마이그레이션'));
    const dialog = within(screen.getByRole('dialog'));
    click(dialog, '적용');

    expect(await dialog.findByText('실패: 로그인이 필요합니다.')).toBeTruthy();
    expect(apiPost).toHaveBeenCalledTimes(1);
  });

  it('계산하기 전인 업데이트 필요는 DB 상태 검색에 두지 않는다', async () => {
    renderPage();
    await screen.findByText('예시상사');
    fireEvent.click(button('상세 검색 열기'));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /DB 상태/ }));
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toContain('정상');
    expect(options).not.toContain('업데이트 필요');
  });

  it('첫 조회에 실패하면 오류를 보여 주고 행이 없으며 등록을 막는다', async () => {
    apiGet.mockRejectedValue(new Error('500'));
    renderPage();
    expect(await screen.findByText('테넌트 목록을 조회하지 못했습니다.')).toBeTruthy();
    expect(screen.queryByText('예시상사')).toBeNull();
    expect(button('등록').disabled).toBe(true);
  });

  it('첫 조회가 서버 연결 실패면 오류 화면에서 다시 불러온다', async () => {
    apiGet.mockRejectedValueOnce(new ApiNetworkError());
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '테넌트 목록 다시 불러오기' }));
    expect(await screen.findByText('예시상사')).toBeTruthy();
  });

  it('다시 조회에 실패하면 보던 목록을 유지하고 오류를 보여 준다', async () => {
    renderPage();
    await screen.findByText('예시상사');
    apiGet.mockRejectedValueOnce(new ApiNetworkError());
    fireEvent.click(button('조회'));
    expect(await screen.findByText('테넌트 목록을 조회하지 못했습니다.')).toBeTruthy();
    expect(screen.getByText('예시상사')).toBeTruthy();
  });

  it('조회 중에는 등록을 막는다', () => {
    apiGet.mockReturnValue(new Promise(() => undefined));
    renderPage();
    expect(button('등록').disabled).toBe(true);
  });

  it('모르는 DB 상태는 조회 실패로 처리한다', async () => {
    apiGet.mockResolvedValue({ resultList: [row({ dbStatus: 'X' })] });
    renderPage();
    expect(await screen.findByText('테넌트 목록을 조회하지 못했습니다.')).toBeTruthy();
    expect(screen.queryByText('예시상사')).toBeNull();
  });

  it('플랫폼 관리자가 아니면 API를 호출하지 않는다', () => {
    renderPage(false);
    expect(apiGet).not.toHaveBeenCalled();
  });

  it('DB 서버 선택지에 직접 입력이 없다', async () => {
    renderPage();
    const dialog = await openRegister();
    type(dialog, /사업자등록번호/, '1234567890');
    type(dialog, /회사명/, '테스트상사');
    click(dialog, '다음');
    type(dialog, /이름/, '홍길동');
    type(dialog, /이메일/, 'admin@example.com');
    type(dialog, /로그인 ID/, 'admin');
    click(dialog, '다음');
    fireEvent.mouseDown(dialog.getByRole('combobox', { name: /DB 서버/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['기본 서버 (중앙 DB와 동일)']);
  });

  const fillToConfirm = async () => {
    renderPage();
    const dialog = await openRegister();
    type(dialog, /사업자등록번호/, '1234567890');
    type(dialog, /회사명/, '테스트상사');
    click(dialog, '다음');
    type(dialog, /이름/, '홍길동');
    type(dialog, /이메일/, 'admin@example.com');
    type(dialog, /로그인 ID/, 'admin.kim');
    click(dialog, '다음');
    return dialog;
  };

  it('로그인 ID가 형식에 맞지 않거나 f1soft면 다음으로 갈 수 없다', async () => {
    renderPage();
    const dialog = await openRegister();
    type(dialog, /사업자등록번호/, '1234567890');
    type(dialog, /회사명/, '테스트상사');
    click(dialog, '다음');
    type(dialog, /이름/, '홍길동');
    type(dialog, /이메일/, 'admin@example.com');
    type(dialog, /로그인 ID/, 'F1SOFT');
    click(dialog, '다음');
    expect(dialog.getByText(/로그인 ID는 영문/)).toBeTruthy();
    expect(dialog.queryByRole('button', { name: 'DB 생성' })).toBeNull();
  });

  it('DB 생성은 한 번만 요청하고 임시 비밀번호를 보여 준 뒤 닫으면 목록을 다시 읽는다', async () => {
    let finish: (value: unknown) => void = () => undefined;
    apiPost.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const dialog = await fillToConfirm();

    click(dialog, 'DB 생성');
    expect((dialog.getByRole('button', { name: 'DB 생성' }) as HTMLButtonElement).disabled).toBe(true);
    expect(dialog.getByRole('progressbar')).toBeTruthy();
    click(dialog, '취소');
    expect(screen.queryByRole('dialog')).toBeTruthy();
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(apiPost).toHaveBeenCalledWith('/api/v1/system/tenant-databases', {
      company: expect.objectContaining({ businessNo: '123-45-67890', companyName: '테스트상사' }),
      admin: { adminName: '홍길동', adminEmail: 'admin@example.com', loginId: 'admin.kim' },
    });

    finish({ item: { tenantId: 7, dbStatus: 'NORMAL', loginId: 'admin.kim', temporaryPassword: 'Temp-Value-1' } });
    expect(await screen.findByText('Temp-Value-1')).toBeTruthy();
    expect(screen.getByText(/아직 로그인할 수 없습니다/, { selector: '[role="dialog"] *' })).toBeTruthy();
    const reads = apiGet.mock.calls.length;
    fireEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: '닫기' }).at(-1) as HTMLElement);
    await waitFor(() => expect(apiGet.mock.calls.length).toBe(reads + 1));
  });

  it('생성이 실패하면 멈춘 단계와 사유를 보여 준다', async () => {
    apiPost.mockResolvedValue({ item: { tenantId: 7, dbStatus: 'FAILED', failedStep: 'SEED', message: '권한이 없습니다.' } });
    const dialog = await fillToConfirm();
    click(dialog, 'DB 생성');
    expect(await screen.findByText(/기초 데이터 입력 단계에서 멈췄습니다/)).toBeTruthy();
    expect(screen.getByText('권한이 없습니다.', { exact: false })).toBeTruthy();
    expect(screen.queryByText('임시 비밀번호')).toBeNull();
  });

  it('요청이 거부되면 입력을 유지하고 사유를 보여 준다', async () => {
    apiPost.mockRejectedValue(new ApiResponseError('이미 등록된 사업자번호입니다.', 409));
    const dialog = await fillToConfirm();
    click(dialog, 'DB 생성');
    expect(await dialog.findByText('이미 등록된 사업자번호입니다.')).toBeTruthy();
    expect((dialog.getByRole('button', { name: 'DB 생성' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('실패한 테넌트는 저장된 값을 고쳐 다시 시도하며 사업자번호는 잠근다', async () => {
    apiGet.mockImplementation((url: string) => Promise.resolve(url.endsWith('/2')
      ? { item: { tenantId: 2, request: { company: { businessNo: '200-00-00001', companyName: '예시상사' }, admin: { adminName: '김', adminEmail: 'k@example.com', loginId: 'kim.admin' } } } }
      : { resultList: [row({ dbStatus: 'FAILED', failedStep: 'SCHEMA' })] }));
    apiPost.mockResolvedValue({ item: { tenantId: 2, dbStatus: 'NORMAL', loginId: 'kim.admin', temporaryPassword: 'Temp-Value-2' } });
    renderPage();
    await screen.findByText('예시상사');
    fireEvent.click(button('예시상사 상세'));
    const detail = within(screen.getByRole('dialog'));
    expect(detail.getByText('구조 만들기').nextSibling?.textContent).toBe('실패');
    expect(detail.getByText('DB 만들기').nextSibling?.textContent).toBe('완료');
    expect(detail.getByText('회사 정보 입력').nextSibling?.textContent).toBe('대기');
    click(detail, '다시 시도');

    await waitFor(() => expect((screen.getByRole('textbox', { name: /회사명/ }) as HTMLInputElement).value).toBe('예시상사'));
    const form = within(screen.getByRole('dialog'));
    expect((form.getByRole('textbox', { name: /사업자등록번호/ }) as HTMLInputElement).disabled).toBe(true);
    click(form, '다음');
    click(form, '다음');
    click(form, 'DB 생성');
    expect(await screen.findByText('Temp-Value-2')).toBeTruthy();
    expect(apiPost).toHaveBeenCalledWith('/api/v1/system/tenant-databases/2/retry', expect.anything());
  });

  it('그리드에서는 행을 추가·복제·삭제할 수 없다', async () => {
    renderPage();
    const cell = await screen.findByText('T2000000001');

    fireEvent.contextMenu(cell);
    for (const label of ['행 추가', '행 복제', '행 삭제', '위에 행 삽입']) {
      expect(screen.queryByRole('menuitem', { name: new RegExp(label) })).toBeNull();
    }
    fireEvent.click(cell);
    fireEvent.keyDown(cell, { key: 'Delete', ctrlKey: true });
    fireEvent.keyDown(cell, { key: 'Delete' });
    expect(screen.getByText('T2000000001')).toBeTruthy();
  });
});
