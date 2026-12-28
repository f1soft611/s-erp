import type { PrintDocument } from '../../../../../shared/components/document-print/types';
import { formatSalesOrderAmount, type SalesAmountRule } from '../../create/data/salesOrderAmounts';
import type { SalesOrderItem } from '../../create/types/salesOrder.types';
import { getSalesOrderCodeLabel, type SalesOrderCodeOption } from '../../services/salesOrderCommonCode.service';

export type SalesOrderPrintOptions = {
  orderStatusOptions: SalesOrderCodeOption[];
  progressStatusOptions: SalesOrderCodeOption[];
  deliveryMethodOptions: SalesOrderCodeOption[];
  rules: { quantity?: SalesAmountRule; price?: SalesAmountRule; amount?: SalesAmountRule; total?: SalesAmountRule };
  attachmentNames: string[];
};

/** 수주 상세(SalesOrderStatusDetailPanel)와 같은 항목·서식으로 출력 문서를 만든다. */
export function buildSalesOrderPrint(order: SalesOrderItem, options: SalesOrderPrintOptions): PrintDocument {
  const { rules } = options;
  const text = (value: string | null | undefined) => value || '-';
  const amount = (value: number | string | null | undefined, rule?: SalesAmountRule) =>
    value == null ? '-' : formatSalesOrderAmount(value, rule);

  return {
    title: '수주서',
    documentNo: order.orderNo,
    subtitle: order.customerName ?? undefined,
    stampGroups: [],
    fields: [
      { label: '거래처', value: text(order.customerName) },
      { label: '상태', value: text(getSalesOrderCodeLabel(options.orderStatusOptions, order.status)) },
      { label: '수주일자', value: text(order.orderDt) },
      { label: '납기일자', value: text(order.deliveryDt) },
      { label: '견적번호', value: text(order.quotNo) },
      { label: '배송방법', value: text(getSalesOrderCodeLabel(options.deliveryMethodOptions, order.deliveryMethod)) },
      { label: '작성자', value: text(order.createdByName || order.createdBy) },
      { label: '등록일시', value: text(order.createdAt) },
      { label: '납품장소', value: text(order.deliveryPlace), wide: true },
      { label: '비고', value: text(order.remark), wide: true },
    ],
    tables: [{
      title: `수주 품목 (${order.details.length}건)`,
      columns: [
        { key: 'no', label: 'No', align: 'center' },
        { key: 'code', label: '품목코드' },
        { key: 'name', label: '품목명' },
        { key: 'qty', label: '수량', align: 'right' },
        { key: 'price', label: '단가', align: 'right' },
        { key: 'total', label: '합계', align: 'right' },
        { key: 'deliveryDt', label: '납기', align: 'center' },
        { key: 'status', label: '진행상태', align: 'center', wrap: true },
      ],
      rows: order.details.map((detail) => ({
        no: String(detail.lineNo),
        code: detail.materialCode ?? '-',
        name: detail.materialName ?? '-',
        qty: amount(detail.orderQty, rules.quantity),
        price: amount(detail.unitPrice, rules.price),
        total: amount(detail.totalAmt, rules.amount),
        deliveryDt: text(detail.deliveryDt),
        status: text(getSalesOrderCodeLabel(options.progressStatusOptions, detail.lineStatus)),
      })),
      footer: order.details.length
        ? { label: '총 합계', columnKey: 'total', value: amount(order.totalAmt, rules.total) }
        : undefined,
      emptyText: '등록된 수주 품목이 없습니다.',
    }],
    attachments: options.attachmentNames,
    appendixTables: [],
  };
}
