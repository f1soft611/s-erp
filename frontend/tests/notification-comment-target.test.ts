import { describe, expect, it } from 'vitest';
import type { NotificationItem } from '../src/shared/types/notification.types';
import { resolveNotificationTarget } from '../src/shared/utils/notificationPath';

const comment = (targetType: string, targetDate?: string): NotificationItem => ({
  notificationId: 1, eventType: 'SALES_COMMENT_MENTION', sourceType: 'SALES_COMMENT', sourceId: 77,
  targetId: 5, targetType, targetDate, title: 't', summary: 's', createdAt: '2026-12-31T00:00:00', readAt: null,
});

describe('comment mention targets outside sales documents', () => {
  it.each([
    ['PURCHASE_ORDER', '/materials/order/order-status', 'purchaseOrderId'],
    ['QUALITY_INSPECTION', '/quality/inspect/inspect-status', 'qualityInspectionId'],
    ['STOCK_OPENING', '/stock/opening-status', 'openingId'],
    ['WORK_STANDARD', '/co/work-standard/work-standard-status', 'workStandardId'],
  ])('opens the %s detail', (type, pathname, paramName) => {
    expect(resolveNotificationTarget(comment(type))).toEqual({
      pathname, state: { shortLinkDetail: { contentType: type, paramName, contentId: 5 } },
    });
  });

  it('opens a production document on its production date', () => {
    expect(resolveNotificationTarget(comment('PRODUCTION_BATCH', '2026-12-30'))).toEqual({
      pathname: '/pr/order/status',
      state: { productionTarget: { kind: 'batch', id: 5, productionDt: '2026-12-30' } },
    });
  });

  it.each([
    ['SALES_DESTINATION', '/sales/master/destinations'],
    ['PURCHASE_OUTBOUND', '/materials/outbound/outbound-request-status'],
  ])('opens the screen for %s', (type, pathname) => {
    expect(resolveNotificationTarget(comment(type))).toEqual({ pathname, state: {} });
  });

  it('rejects an unknown document type', () => {
    expect(resolveNotificationTarget(comment('UNKNOWN'))).toBeNull();
  });
});
