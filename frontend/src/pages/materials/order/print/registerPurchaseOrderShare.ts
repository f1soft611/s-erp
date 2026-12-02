import { registerDocumentShare } from '../../../../shared/components/document-share/documentShareRegistry';
import { PURCHASE_ORDER_SHARE_DOC_TYPE, type PurchaseOrderSharePayload } from './data/purchaseOrderSharePayload';
import { PurchaseOrderSharedView } from './PurchaseOrderSharedView';

registerDocumentShare<PurchaseOrderSharePayload>(PURCHASE_ORDER_SHARE_DOC_TYPE, {
  label: '발주서',
  Renderer: PurchaseOrderSharedView,
  printBodyClass: 'order-printing',
});
