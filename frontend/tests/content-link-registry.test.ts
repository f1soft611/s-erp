import { describe, expect, it } from 'vitest';
import {
  extractContentShareLinks,
  parseContentShareLink,
  registerContentLinkKind,
  type ContentShareLink,
} from '../src/shared/components/feed/contentShareLinks';

const origin = window.location.origin;
const token = `v1.${'a'.repeat(59)}`;

describe('content link registry', () => {
  it('existingDocumentAndNoticeLinks_parseUnchanged', () => {
    expect(parseContentShareLink(`${origin}/groupware/doc/write?documentId=7`))
      .toEqual({ kind: 'document', reference: 7, href: `${origin}/groupware/doc/write?documentId=7` });
    expect(parseContentShareLink(`/groupware/doc/write?share=${token}`))
      .toMatchObject({ kind: 'document', reference: token });
    expect(parseContentShareLink(`/groupware/community/notice?share=${token}`))
      .toMatchObject({ kind: 'notice', token });
    expect(parseContentShareLink('/groupware/doc/write?documentId=0')).toBeNull();
    expect(parseContentShareLink(`/groupware/community/notice?share=${token}&x=1`)).toBeNull();
  });

  it('salesOrderLink_parses_positiveIntegerOnly', () => {
    expect(parseContentShareLink(`${origin}/sales/order/status?salesOrderId=12`))
      .toEqual({ kind: 'sales-order', id: 12, href: `${origin}/sales/order/status?salesOrderId=12` });
    ['0', '-1', '1.5', 'abc'].forEach((v) => {
      expect(parseContentShareLink(`/sales/order/status?salesOrderId=${v}`)).toBeNull();
    });
    expect(parseContentShareLink('/sales/order/status?salesOrderId=1&salesOrderId=2')).toBeNull();
    expect(parseContentShareLink('/sales/order/status?salesOrderId=1&a=b')).toBeNull();
    expect(parseContentShareLink('https://evil.example.com/sales/order/status?salesOrderId=1')).toBeNull();
  });

  it('allSalesKinds_parse', () => {
    expect(parseContentShareLink('/sales/quotation/quotation-status?quotationId=1'))
      .toMatchObject({ kind: 'sales-quotation', id: 1 });
    expect(parseContentShareLink('/sales/delivery-plan/delivery-plan-status?deliveryPlanId=2'))
      .toMatchObject({ kind: 'sales-delivery-plan', id: 2 });
    expect(parseContentShareLink('/sales/delivery/delivery-status?deliveryId=3'))
      .toMatchObject({ kind: 'sales-delivery', id: 3 });
    expect(parseContentShareLink('/sales/delivery/statement-status?statementId=4'))
      .toMatchObject({ kind: 'sales-statement', id: 4 });
  });

  it('newKind_registeredAtRuntime_isExtracted', () => {
    registerContentLinkKind({
      kind: 'test-kind',
      label: '테스트',
      parse: (url) => (url.pathname === '/test/kind'
        ? ({ kind: 'test-kind', id: 1, href: url.href } as unknown as ContentShareLink)
        : null),
    });
    const links = extractContentShareLinks(`<a href="${origin}/test/kind">x</a>`);
    expect(links.map((l) => l.kind)).toEqual(['test-kind']);
  });

  it('externalLinks_unchanged', () => {
    expect(extractContentShareLinks('<a href="https://example.com/a#h">x</a>'))
      .toEqual([{ kind: 'external', url: 'https://example.com/a' }]);
  });
});
