import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchRoleOptions } from '../src/pages/settings/system/accounts/services/account.service';

const apiMocks = vi.hoisted(() => ({
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
}));

vi.mock('../src/shared/services/apiClient', () => apiMocks);

describe('account role options', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not offer the protected PLATFORM_ADMIN role', async () => {
    apiMocks.apiGet.mockResolvedValue({
      resultList: [
        { roleId: 1, roleCode: 'PLATFORM_ADMIN', roleNm: '플랫폼', useAt: 'Y', protectedRole: true },
        { roleId: 2, roleCode: 'ADMIN', roleNm: '관리자', useAt: 'Y', protectedRole: false },
        { roleId: 3, roleCode: 'SALES', roleNm: '영업', useAt: 'Y' },
      ],
    });
    const options = await fetchRoleOptions();
    expect(options.map((role) => role.roleCode)).toEqual(['ADMIN', 'SALES']);
  });
});
