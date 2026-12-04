import { useEffect } from 'react';
import type { MenuPermission, ModuleItem } from '../../../../dashboard/types/dashboard';
import { PurchaseReceiptEditorDialog } from '../../status/components/PurchaseReceiptEditorDialog';
import { PurchaseReceiptStatusDetailPanel } from '../../status/components/PurchaseReceiptStatusDetailPanel';
import { usePurchaseReceiptStatusDetail } from '../../status/hooks/usePurchaseReceiptStatus';
import { PurchaseOrderEditorDialog } from '../../../order/status/components/PurchaseOrderEditorDialog';
import { PurchaseOrderStatusDetailPanel } from '../../../order/status/components/PurchaseOrderStatusDetailPanel';
import { usePurchaseOrderStatusDetail } from '../../../order/status/hooks/usePurchaseOrderStatus';
import { QualityInspectionEditorDialog } from '../../../../quality/inspect/status/components/QualityInspectionEditorDialog';
import { QualityInspectionStatusDetailPanel } from '../../../../quality/inspect/status/components/QualityInspectionStatusDetailPanel';
import { useQualityInspectionStatusDetail } from '../../../../quality/inspect/status/hooks/useQualityInspectionStatus';

export type PurchaseReceiptClosingSourceTarget = { type: 'receipt' | 'order' | 'inspection'; id: number };

type Props = {
  target: PurchaseReceiptClosingSourceTarget | null;
  onClose: () => void;
  selectedModule: ModuleItem;
};

const READ_ONLY: MenuPermission = { read: true, create: false, update: false, delete: false, excel: false };

/** 입고번호·발주번호·검사번호 클릭 시 페이지 이동 없이 우측에 조회 전용 상세를 보여 준다. */
export function PurchaseReceiptClosingSourcePanels({ target, onClose, selectedModule }: Props) {
  const receipt = usePurchaseReceiptStatusDetail();
  const order = usePurchaseOrderStatusDetail();
  const inspection = useQualityInspectionStatusDetail();
  const { openDetail: openReceipt, closeDetail: closeReceipt, closeEditor: closeReceiptEditor } = receipt;
  const { openDetail: openOrder, closeDetail: closeOrder, closeEditor: closeOrderEditor } = order;
  const { openDetail: openInspection, closeDetail: closeInspection, closeEditor: closeInspectionEditor } = inspection;

  const receiptId = target?.type === 'receipt' ? target.id : null;
  const orderId = target?.type === 'order' ? target.id : null;
  const inspectionId = target?.type === 'inspection' ? target.id : null;

  useEffect(() => {
    if (receiptId === null) { closeReceipt(); return; }
    openReceipt(receiptId);
  }, [receiptId, openReceipt, closeReceipt]);
  useEffect(() => {
    if (orderId === null) { closeOrder(); return; }
    openOrder(orderId);
  }, [orderId, openOrder, closeOrder]);
  useEffect(() => {
    if (inspectionId === null) { closeInspection(); return; }
    openInspection(inspectionId);
  }, [inspectionId, openInspection, closeInspection]);

  return <>
    {receiptId !== null ? <PurchaseReceiptStatusDetailPanel item={receipt.item} loading={receipt.loading} error={receipt.error}
      canEdit={false} onClose={() => { if (receipt.editorMode === null) onClose(); }}
      onView={() => receipt.openEditor('view')} onEdit={() => undefined} onShare={() => undefined} /> : null}
    <PurchaseReceiptEditorDialog mode={receipt.editorMode} purchaseReceiptId={receipt.selectedId} selectedModule={selectedModule}
      permissions={READ_ONLY} onClose={closeReceiptEditor} onSaved={closeReceiptEditor} onCanceled={closeReceiptEditor} />

    {orderId !== null ? <PurchaseOrderStatusDetailPanel item={order.item} loading={order.loading} error={order.error}
      canEdit={false} onClose={() => { if (order.editorMode === null) onClose(); }}
      onView={() => order.openEditor('view')} onEdit={() => undefined}
      onReceiptClose={() => undefined} canPrint={false} onPrint={() => undefined} onShare={() => undefined} /> : null}
    <PurchaseOrderEditorDialog mode={order.editorMode} purchaseOrderId={order.selectedId} selectedModule={selectedModule}
      permissions={READ_ONLY} onClose={closeOrderEditor} onSaved={closeOrderEditor} onCanceled={closeOrderEditor} />

    {inspectionId !== null ? <QualityInspectionStatusDetailPanel item={inspection.item} loading={inspection.loading} error={inspection.error}
      canEdit={false} onClose={() => { if (inspection.editorMode === null) onClose(); }}
      onView={() => inspection.openEditor('view')} onEdit={() => undefined} onShare={() => undefined} /> : null}
    <QualityInspectionEditorDialog mode={inspection.editorMode} qualityInspectionId={inspection.selectedId} selectedModule={selectedModule}
      permissions={READ_ONLY} onClose={closeInspectionEditor} onSaved={closeInspectionEditor} onCanceled={closeInspectionEditor} />
  </>;
}
