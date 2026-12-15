import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

import {
  describeActivity,
  listMyActivities,
  resolveActivityTarget,
  type MyActivityItem,
} from '../src/shared/services/myActivity.service';

const item = (patch: Partial<MyActivityItem> = {}): MyActivityItem => ({
  kind: 'CHANGE', sourceId: 1, actionCd: 'UPDATE', moduleCd: 'SALES', docType: 'SALES_ORDER',
  docTypeLabel: '수주', docId: 31, docNo: 'SO-1', excerpt: null, occurredAt: '2026-12-15T09:00:00', canOpen: true,
  ...patch,
});

describe('myActivity.service', () => {
  beforeEach(() => api.apiGet.mockReset());

  it('sends only the given filters and the cursor, and returns the page', async () => {
    api.apiGet.mockResolvedValue({ resultList: [item()], hasNext: true, nextBefore: '2026-12-15T09:00:00.1|1|1' });

    const page = await listMyActivities(
      { kind: 'COMMENT', moduleCd: 'SALES', from: '2026-12-01', to: '2026-12-15' },
      '2026-12-15T10:00:00.1|2|9',
    );

    expect(api.apiGet).toHaveBeenCalledWith(
      '/api/v1/groupware/my-activities?limit=20&kind=COMMENT&moduleCd=SALES&from=2026-12-01&to=2026-12-15&before=2026-12-15T10%3A00%3A00.1%7C2%7C9',
    );
    expect(page.items).toHaveLength(1);
    expect(page).toMatchObject({ hasNext: true, nextBefore: '2026-12-15T09:00:00.1|1|1' });
  });

  it('omits empty filters and rejects a malformed response', async () => {
    api.apiGet.mockResolvedValue({ resultList: [item()], hasNext: false });
    await listMyActivities({});
    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/groupware/my-activities?limit=20');

    api.apiGet.mockResolvedValue({ resultList: [{ ...item(), kind: 'WHAT' }], hasNext: false });
    await expect(listMyActivities({})).rejects.toThrow('내 활동 응답을 확인할 수 없습니다.');
    api.apiGet.mockResolvedValue({ resultList: [item()], hasNext: true });
    await expect(listMyActivities({})).rejects.toThrow('내 활동 응답을 확인할 수 없습니다.');
  });

  it('opens the same destinations as a share link, only when the server allows it', () => {
    expect(resolveActivityTarget(item())).toEqual({
      pathname: '/sales/order/status',
      state: { shortLinkDetail: { contentType: 'SALES_ORDER', contentId: 31, paramName: 'salesOrderId' } },
    });
    expect(resolveActivityTarget(item({ docType: 'APPROVAL_DOCUMENT', docId: 5 }))).toEqual({
      pathname: '/groupware/doc/write',
      state: { shortLinkDetail: { contentType: 'DOCUMENT', contentId: 5, paramName: 'documentId' } },
    });
    expect(resolveActivityTarget(item({ docType: 'WORKSPACE_POST', docId: 7 }))?.pathname)
      .toBe('/groupware/community/workspace');
    expect(resolveActivityTarget(item({ canOpen: false }))).toBeNull();
    expect(resolveActivityTarget(item({ docType: 'EMPLOYEE' }))).toBeNull();
    expect(resolveActivityTarget(item({ docId: null }))).toBeNull();
  });

  it('describes each kind of activity in plain Korean', () => {
    expect(describeActivity(item())).toBe('수주을(를) 수정했습니다.');
    expect(describeActivity(item({ actionCd: 'CREATE' }))).toBe('수주을(를) 등록했습니다.');
    expect(describeActivity(item({ actionCd: 'DELETE' }))).toBe('수주을(를) 삭제했습니다.');
    expect(describeActivity(item({ kind: 'COMMENT', actionCd: 'CREATE' }))).toBe('수주에 댓글을 작성했습니다.');
    expect(describeActivity(item({ kind: 'APPROVAL', actionCd: 'APPROVED', docTypeLabel: '전자결재 문서' })))
      .toBe('전자결재 문서을(를) 승인했습니다.');
    expect(describeActivity(item({ kind: 'APPROVAL', actionCd: 'REJECTED' }))).toBe('수주을(를) 반려했습니다.');
    expect(describeActivity(item({ kind: 'REACTION', actionCd: 'LIKE' }))).toBe('수주에 좋아요를 눌렀습니다.');
    expect(describeActivity(item({ kind: 'REACTION', actionCd: 'BOOKMARK' }))).toBe('수주을(를) 북마크했습니다.');
  });
});
