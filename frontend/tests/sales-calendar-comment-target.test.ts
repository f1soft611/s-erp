import { describe, expect, it } from 'vitest';
import { resolveCommentTarget } from '../src/pages/sales/calendar/data/salesCalendarComments';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';
import type { MenuTreeNode } from '../src/shared/types/dashboard';

const ORDER_PATH = '/sales/order/status';
const PLAN_PATH = '/sales/delivery-plan/delivery-plan-status';

const node = (path: string, read: boolean): MenuTreeNode => ({
  id: path, name: path, path, permissions: { read, create: false, update: false, delete: false },
});
// 실제 메뉴처럼 한 단계 중첩해 재귀 탐색을 같이 검증한다.
const tree = (orderRead: boolean, planRead: boolean): MenuTreeNode[] => [
  { id: 'g', name: '영업', children: [node(ORDER_PATH, orderRead), node(PLAN_PATH, planRead)] },
];
const ev = (o: Partial<SalesCalendarEvent>) => ({ kind: 'PLAN', salesOrderId: 7, salesDeliveryPlanId: 9, ...o }) as SalesCalendarEvent;

describe('resolveCommentTarget', () => {
  it('uses the delivery plan header for a plan event when the plan menu is readable', () => {
    expect(resolveCommentTarget(ev({}), tree(false, true))).toEqual({ docType: 'SALES_DELIVERY_PLAN', docId: 9 });
  });

  it('uses the sales order for an order-due event when the order menu is readable', () => {
    expect(resolveCommentTarget(ev({ kind: 'ORDER_DUE', salesDeliveryPlanId: null }), tree(true, false)))
      .toEqual({ docType: 'SALES_ORDER', docId: 7 });
  });

  it('hides when the source menu is not readable, even if the other one is', () => {
    expect(resolveCommentTarget(ev({}), tree(true, false))).toBeNull();
    expect(resolveCommentTarget(ev({ kind: 'ORDER_DUE' }), tree(false, true))).toBeNull();
  });

  it('hides when the menu is missing from the tree', () => {
    expect(resolveCommentTarget(ev({}), [])).toBeNull();
  });

  it('hides a plan event that carries no plan header id', () => {
    expect(resolveCommentTarget(ev({ salesDeliveryPlanId: null }), tree(true, true))).toBeNull();
    expect(resolveCommentTarget(ev({ salesDeliveryPlanId: undefined }), tree(true, true))).toBeNull();
  });
});
