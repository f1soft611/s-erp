import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TenantManagementPage } from '../src/pages/settings/platform/tenants/TenantManagementPage';
import { toTenantCode, toDbName } from '../src/pages/settings/platform/tenants/data/tenantData';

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

  it('회사정보를 입력해야 2단계로 가고, 3단계까지 입력값을 보여 준다', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    const dialog = within(screen.getByRole('dialog'));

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
    expect((dialog.getByRole('button', { name: 'DB 생성' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('이미 등록된 사업자번호는 다음으로 갈 수 없다', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    const dialog = within(screen.getByRole('dialog'));
    type(dialog, /사업자등록번호/, '2000000001');
    type(dialog, /회사명/, '중복상사');
    click(dialog, '다음');
    expect(dialog.getByText('이미 등록된 사업자번호입니다.')).toBeTruthy();
  });
});
