import { describe, expect, it, vi, beforeEach } from 'vitest';
import * as apiClient from '../src/shared/services/apiClient';
import {
  createCommonCodeItem,
  fetchCommonCodeGroups,
  fetchCommonCodeItems,
  fetchCommonCodeModuleOptions,
  updateCommonCodeItem,
  type CommonCodeGroupSearchFilters,
} from '../src/pages/co/master/common-code/services/commonCodeManagement.service';

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
}));

describe('commonCodeManagement.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps moduleCd (blank = common) and sends the module filter', async () => {
    vi.mocked(apiClient.apiGet).mockResolvedValue({
      resultList: [
        { commonCodeGroupId: 1, groupCode: 'A', groupNm: 'a', moduleCd: 'SALES' },
        { commonCodeGroupId: 2, groupCode: 'B', groupNm: 'b' },
      ],
    });

    const rows = await fetchCommonCodeGroups({ moduleCd: 'SALES' });

    expect(rows.map((row) => row.moduleCd)).toEqual(['SALES', '']);
    expect(apiClient.apiGet).toHaveBeenCalledWith(
      '/api/v1/co/master/common-code/groups?moduleCd=SALES',
    );
  });

  it('builds module options from the system module management data', async () => {
    vi.mocked(apiClient.apiGet).mockResolvedValue({
      resultList: [
        { moduleCode: 'SALES', moduleNm: '영업관리', useAt: 'Y' },
        { moduleCode: 'OLD', moduleNm: '폐기', useAt: 'N' },
      ],
    });

    await expect(fetchCommonCodeModuleOptions()).resolves.toEqual([
      { value: 'SALES', label: '영업관리' },
    ]);
    expect(apiClient.apiGet).toHaveBeenCalledWith('/api/v1/system/modules');
  });

  it('loads groups from the co/master/common-code API', async () => {
    vi.mocked(apiClient.apiGet).mockResolvedValue({
      resultList: [
        {
          commonCodeGroupId: 1,
          tenantId: 1,
          groupCode: 'ATTACH_DOC',
          groupNm: '첨부문서업무',
          groupDc: '첨부문서 업무',
          parentGroupId: null,
          sortOrder: 1,
          useAt: 'Y',
        },
      ],
    });

    await expect(fetchCommonCodeGroups()).resolves.toMatchObject([
      { id: '1', groupCode: 'ATTACH_DOC', groupNm: '첨부문서업무' },
    ]);
    expect(apiClient.apiGet).toHaveBeenCalledWith(
      '/api/v1/co/master/common-code/groups',
    );
  });

  it('adds only populated group search filters to the groups request', async () => {
    vi.mocked(apiClient.apiGet).mockResolvedValue({ resultList: [] });

    const filters: CommonCodeGroupSearchFilters = {
      keyword: '공통 코드',
      groupCode: 'DOC',
      groupNm: '',
      groupDc: undefined,
    };

    await fetchCommonCodeGroups(filters);

    expect(apiClient.apiGet).toHaveBeenCalledWith(
      '/api/v1/co/master/common-code/groups?keyword=%EA%B3%B5%ED%86%B5+%EC%BD%94%EB%93%9C&groupCode=DOC',
    );
  });

  it('loads item rows for the selected group', async () => {
    vi.mocked(apiClient.apiGet).mockResolvedValue({
      resultList: [
        {
          commonCodeItemId: 10,
          tenantId: 1,
          groupId: 2,
          itemCode: 'STATEMENT',
          itemNm: '거래명세서',
          parentItemId: null,
          parentItemNm: '',
          itemDc: '거래 명세서',
          sortOrder: 1,
          useAt: 'Y',
        },
      ],
    });

    await expect(fetchCommonCodeItems('2')).resolves.toMatchObject([
      { id: '10', itemCode: 'STATEMENT', itemNm: '거래명세서' },
    ]);
    expect(apiClient.apiGet).toHaveBeenCalledWith(
      '/api/v1/co/master/common-code/groups/2/items',
    );
  });

  it('maps the item abbreviation and defaults it to an empty string', async () => {
    vi.mocked(apiClient.apiGet).mockResolvedValue({
      resultList: [
        { commonCodeItemId: 10, groupId: 2, itemCode: 'A', itemNm: '가', itemNmAbbr: '가약', sortOrder: 1, useAt: 'Y' },
        { commonCodeItemId: 11, groupId: 2, itemCode: 'B', itemNm: '나', sortOrder: 2, useAt: 'Y' },
      ],
    });

    await expect(fetchCommonCodeItems('2')).resolves.toMatchObject([
      { itemCode: 'A', itemNmAbbr: '가약' },
      { itemCode: 'B', itemNmAbbr: '' },
    ]);
  });

  it('creates an item through the common-code item endpoint', async () => {
    vi.mocked(apiClient.apiPost).mockResolvedValue({ item: { id: 1 } });
    await createCommonCodeItem('11', {
      itemCode: 'ARCHIVE',
      itemNm: '자료실',
      itemDc: '',
      sortOrder: 1,
      useAt: 'Y',
    });
    expect(apiClient.apiPost).toHaveBeenCalledWith(
      '/api/v1/co/master/common-code/groups/11/items',
      {
        itemCode: 'ARCHIVE',
        itemNm: '자료실',
        itemDc: '',
        sortOrder: 1,
        useAt: 'Y',
      },
    );
  });

  it('updates an item through the common-code item endpoint', async () => {
    vi.mocked(apiClient.apiPut).mockResolvedValue({ item: { id: 1 } });
    await updateCommonCodeItem('11', '22', {
      itemCode: 'ARCHIVE',
      itemNm: '자료실 수정',
      itemDc: 'desc',
      sortOrder: 2,
      useAt: 'N',
    });
    expect(apiClient.apiPut).toHaveBeenCalledWith(
      '/api/v1/co/master/common-code/groups/11/items/22',
      {
        itemCode: 'ARCHIVE',
        itemNm: '자료실 수정',
        itemDc: 'desc',
        sortOrder: 2,
        useAt: 'N',
      },
    );
  });
});
