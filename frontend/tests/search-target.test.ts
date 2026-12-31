import { describe, expect, it } from 'vitest';
import { searchDestination } from '../src/shared/utils/searchTarget';

const item = (docType: string, extra: { parentId?: number; openDate?: string } = {}) => ({
  path: '/menu', target: { docType, id: 7, ...extra },
});

describe('통합검색 상세 열기 이동 상태', () => {
  it('target이 없으면 서버 경로를 그대로 쓴다', () => {
    expect(searchDestination({ path: '/groupware/doc/write?approvalId=3' }))
      .toEqual({ path: '/groupware/doc/write?approvalId=3' });
  });

  it.each([
    ['SALES_ORDER', '/sales/order/status', 'salesOrderId'],
    ['STOCK_OPENING', '/stock/opening-status', 'openingId'],
    ['WORK_STANDARD', '/co/work-standard/work-standard-status', 'workStandardId'],
    ['WORKSPACE_POST', '/groupware/community/workspace', 'workspacePostId'],
    ['PURCHASE_CONFIRM', '/materials/request/request-confirm', 'purchaseConfirmId'],
    ['BOARD_ARCHIVE', '/groupware/community/archive', 'archivePostId'],
  ])('%s는 현황 화면에 문서 ID를 넘긴다', (docType, path, paramName) => {
    expect(searchDestination(item(docType))).toEqual({
      path, state: { shortLinkDetail: { contentType: docType, paramName, contentId: 7 } },
    });
  });

  it('출고는 출고의뢰현황에 의뢰와 출고 ID를 넘긴다', () => {
    expect(searchDestination(item('PURCHASE_OUTBOUND', { parentId: 3 }))).toEqual({
      path: '/materials/outbound/outbound-request-status', state: { requestId: 3, outboundId: 7 },
    });
  });

  it.each([['PRODUCTION_PACKAGE', 'package'], ['PRODUCTION_BATCH', 'batch']])('%s는 생산일과 함께 넘긴다', (docType, kind) => {
    expect(searchDestination(item(docType, { openDate: '2026-12-01' }))).toEqual({
      path: '/pr/order/status', state: { productionTarget: { kind, id: 7, productionDt: '2026-12-01' } },
    });
  });

  it('협업방은 방 ID를 넘긴다', () => {
    expect(searchDestination(item('WORKSPACE_ROOM'))).toEqual({
      path: '/groupware/community/workspace', state: { workspaceTarget: { roomId: '7' } },
    });
  });

  it('모르는 종류는 서버 경로를 쓴다', () => {
    expect(searchDestination(item('UNKNOWN'))).toEqual({ path: '/menu' });
  });
});
