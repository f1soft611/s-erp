import { describe, expect, it } from 'vitest';
import { resolveNotificationPath } from '../src/shared/utils/notificationPath';
import type { NotificationItem } from '../src/shared/types/notification.types';

const item = (overrides: Partial<NotificationItem>): NotificationItem => ({
  notificationId: 1,
  eventType: 'WORKSPACE_COMMENT_MENTION',
  sourceType: 'WORKSPACE_COMMENT',
  sourceId: 542,
  targetId: 1,
  title: '협업공간 댓글에 언급되었습니다.',
  summary: '확인 부탁드립니다',
  createdAt: '2026-11-30T15:00:00',
  readAt: null,
  ...overrides,
});

describe('resolveNotificationPath for workspace comments', () => {
  it('opens the room and the commented post by room and comment id', () => {
    expect(resolveNotificationPath(item({}))).toBe('/groupware/community/workspace?roomId=1&commentId=542');
  });

  it('opens only the room when the comment id is not a positive integer', () => {
    expect(resolveNotificationPath(item({ sourceId: 0 }))).toBe('/groupware/community/workspace?roomId=1');
  });

  it('has no destination without a room id', () => {
    expect(resolveNotificationPath(item({ targetId: null }))).toBeNull();
  });
});

describe('resolveNotificationPath for sales comments', () => {
  const sales = (overrides: Partial<NotificationItem>) => item({
    eventType: 'SALES_COMMENT_MENTION', sourceType: 'SALES_COMMENT', sourceId: 77,
    targetType: 'SALES_ORDER', targetId: 5, title: '영업 문서 댓글에 언급되었습니다.', ...overrides,
  });

  it('resolveNotificationPath_salesComment opens the sales order status deep link', () => {
    expect(resolveNotificationPath(sales({}))).toBe('/sales/order/status?salesOrderId=5');
  });

  it.each([
    ['SALES_QUOTATION', '/sales/quotation/quotation-status?quotationId=5'],
    ['SALES_ORDER', '/sales/order/status?salesOrderId=5'],
    ['SALES_DELIVERY_PLAN', '/sales/delivery-plan/delivery-plan-status?deliveryPlanId=5'],
    ['SALES_DELIVERY', '/sales/delivery/delivery-status?deliveryId=5'],
    ['SALES_STATEMENT', '/sales/delivery/statement-status?statementId=5'],
  ])('maps %s to its status screen', (targetType, path) => {
    expect(resolveNotificationPath(sales({ targetType }))).toBe(path);
  });

  it.each([
    ['unknown targetType', { targetType: 'SALES_UNKNOWN' }],
    ['prototype key targetType', { targetType: 'toString' }],
    ['missing targetType', { targetType: null }],
    ['absent targetType', { targetType: undefined }],
    ['null targetId', { targetId: null }],
    ['zero targetId', { targetId: 0 }],
    ['negative targetId', { targetId: -3 }],
    ['fractional targetId', { targetId: 1.5 }],
  ])('returns null for %s', (_name, overrides) => {
    expect(resolveNotificationPath(sales(overrides as Partial<NotificationItem>))).toBeNull();
  });
});
