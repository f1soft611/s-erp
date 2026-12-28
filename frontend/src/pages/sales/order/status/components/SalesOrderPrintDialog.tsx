import { DocumentPrintDialog } from '../../../../../shared/components/document-print/DocumentPrintDialog';
import { useSalesOrderAttachments } from '../../create/hooks/useSalesOrderAttachments';
import type { SalesOrderItem } from '../../create/types/salesOrder.types';
import { buildSalesOrderPrint, type SalesOrderPrintOptions } from '../data/salesOrderPrint';

type Props = Omit<SalesOrderPrintOptions, 'attachmentNames'> & {
  order: SalesOrderItem;
  onClose: () => void;
};

export function SalesOrderPrintDialog({ order, onClose, ...options }: Props) {
  const attachments = useSalesOrderAttachments(order.salesOrderId);
  const { rules } = options;
  // 소수점 정책을 읽기 전에는 금액이 '-' 이므로 그 상태로 인쇄하지 않는다.
  const rulesReady = Boolean(rules.quantity && rules.price && rules.amount && rules.total);

  const pendingReason = !rulesReady
    ? '소수점 정책을 불러오지 못해 아직 인쇄할 수 없습니다.'
    : attachments.loading ? '첨부파일을 불러오는 중입니다.' : undefined;

  return (
    <DocumentPrintDialog
      data={buildSalesOrderPrint(order, { ...options, attachmentNames: attachments.uploaded.map((file) => file.name) })}
      onClose={onClose}
      pendingReason={pendingReason}
      error={attachments.error || undefined}
    />
  );
}
