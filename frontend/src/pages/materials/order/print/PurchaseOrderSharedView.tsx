import { createPortal } from 'react-dom';
import { toPurchaseOrderPrintData, type PurchaseOrderSharePayload } from './data/purchaseOrderSharePayload';
import { PrintSheet } from './PurchaseOrderPrint';
import './purchase-order-print.css';

/** 공개 공유 화면용 발주서. 로그인·정책 조회 없이 스냅샷으로 미리보기와 인쇄용 호스트를 그린다. */
export function PurchaseOrderSharedView({ payload }: { payload: PurchaseOrderSharePayload }) {
  const data = toPurchaseOrderPrintData(payload);
  return <>
    <div className="order-print-preview"><PrintSheet data={data} /></div>
    {createPortal(<div className="order-print-host"><PrintSheet data={data} /></div>, document.body)}
  </>;
}
