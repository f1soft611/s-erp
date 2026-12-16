/**
 * 업무 변경 이력 비교 화면에서 JSON 키 대신 보여 줄 컬럼명 등록부. 일반 사용자도 이력을 보므로
 * 해당 업무 화면(등록·현황)의 컬럼명과 같은 이름을 쓴다. 새 업무를 서버 `ChangeDoc`에 등록하면 여기에도 추가한다.
 *
 * - 키는 JSON 경로이며 배열 요소는 `details[]`처럼 쓴다(행 번호는 표시할 때 붙인다).
 * - `hidden`은 ID·시스템 키처럼 사용자가 알 필요가 없는 항목이다(코드·이름 항목이 함께 있다).
 * - 등록되지 않은 키는 원래 키를 그대로 보여 주고 숨기지 않는다(새 필드가 조용히 사라지지 않게 한다).
 */
import { HIDDEN, type FieldEntry } from './labels/fieldEntry';
import { PURCHASE_REQUEST_LABELS } from './labels/purchaseRequest';
import { PURCHASE_CONFIRM_LABELS } from './labels/purchaseConfirm';
import { PURCHASE_ORDER_LABELS } from './labels/purchaseOrder';
import { PURCHASE_ARRIVAL_LABELS } from './labels/purchaseArrival';
import { PURCHASE_RECEIPT_LABELS } from './labels/purchaseReceipt';
import { PURCHASE_OUTBOUND_REQUEST_LABELS } from './labels/purchaseOutboundRequest';
import { PURCHASE_OUTBOUND_LABELS } from './labels/purchaseOutbound';
import { STOCK_OPENING_LABELS } from './labels/stockOpening';
import { QUALITY_INSPECTION_LABELS } from './labels/qualityInspection';
import { MATERIAL_LABELS } from './labels/material';
import { ITEM_PURCHASE_PRICE_LABELS } from './labels/itemPurchasePrice';
import { ITEM_SALES_PRICE_LABELS } from './labels/itemSalesPrice';
import { EMPLOYEE_LABELS } from './labels/employee';
import { CUSTOMER_LABELS } from './labels/customer';
import { WAREHOUSE_LABELS } from './labels/warehouse';
import { WAREHOUSE_LOCATION_LABELS } from './labels/warehouseLocation';
import { DEPARTMENT_LABELS } from './labels/department';
import { SALES_QUOTATION_LABELS } from './labels/salesQuotation';
import { SALES_DELIVERY_PLAN_LABELS } from './labels/salesDeliveryPlan';
import { SALES_DELIVERY_LABELS } from './labels/salesDelivery';
import { SALES_STATEMENT_LABELS } from './labels/salesStatement';
import { SALES_DESTINATION_LABELS } from './labels/salesDestination';
import { WORK_STANDARD_LABELS } from './labels/workStandard';
import { PRODUCTION_PACKAGE_LABELS } from './labels/productionPackage';
import { PRODUCTION_BATCH_LABELS } from './labels/productionBatch';
import { APPROVAL_DOCUMENT_LABELS } from './labels/approvalDocument';
import { NOTICE_LABELS } from './labels/notice';
import { BOARD_ARCHIVE_LABELS } from './labels/boardArchive';
import { WORKSPACE_POST_LABELS } from './labels/workspacePost';

const SALES_ORDER: Record<string, FieldEntry> = {
  salesOrderId: HIDDEN('수주 ID'),
  tenantId: HIDDEN('테넌트'),
  orderNo: '수주번호',
  orderDt: '수주일자',
  customerId: HIDDEN('거래처 ID'),
  customerCode: '거래처코드',
  customerName: '거래처명',
  salesDestinationId: HIDDEN('납품처 ID'),
  destinationCode: '납품처코드',
  destinationName: '납품처명',
  billingCustomerId: HIDDEN('매출처 ID'),
  billingCustomerCode: '매출처코드',
  billingCustomerName: '매출처명',
  quotNo: '견적번호',
  deliveryDt: '납기일자',
  deliveryPlace: '납품장소',
  deliveryMethod: '배송방법',
  receiptMethod: '접수방법',
  orderType: '수주구분',
  taxType: '부가세구분',
  vatIncludedAt: '부가세포함',
  status: '수주상태',
  totalAmt: '총 합계',
  remark: '비고',
  createdBy: '작성자',
  createdByName: '작성자명',
  createdAt: '등록일시',
  'details[]': '품목',
  'details[].salesOrderDetailId': HIDDEN('품목 ID'),
  'details[].salesOrderId': HIDDEN('수주 ID'),
  'details[].tenantId': HIDDEN('테넌트'),
  'details[].lineNo': HIDDEN('No'),
  'details[].materialId': HIDDEN('품목 ID'),
  'details[].materialCode': '품목코드',
  'details[].materialName': '품목명',
  'details[].orderQty': '주문수량',
  'details[].unitPrice': '단가',
  'details[].supplyAmt': '공급가',
  'details[].vatAmt': '부가세',
  'details[].totalAmt': '라인합계',
  'details[].deliveryDt': '납기일',
  'details[].shippedQty': '출하수량',
  'details[].lineStatus': '진행상태',
};

/** 서버 `ChangeDoc` 이름(doc_type)별 컬럼명 */
const FIELD_LABELS: Record<string, Record<string, FieldEntry>> = {
  SALES_ORDER,
  SALES_QUOTATION: SALES_QUOTATION_LABELS,
  SALES_DELIVERY_PLAN: SALES_DELIVERY_PLAN_LABELS,
  SALES_DELIVERY: SALES_DELIVERY_LABELS,
  SALES_STATEMENT: SALES_STATEMENT_LABELS,
  SALES_DESTINATION: SALES_DESTINATION_LABELS,
  WORK_STANDARD: WORK_STANDARD_LABELS,
  PURCHASE_REQUEST: PURCHASE_REQUEST_LABELS,
  PURCHASE_CONFIRM: PURCHASE_CONFIRM_LABELS,
  PURCHASE_ORDER: PURCHASE_ORDER_LABELS,
  PURCHASE_ARRIVAL: PURCHASE_ARRIVAL_LABELS,
  PURCHASE_RECEIPT: PURCHASE_RECEIPT_LABELS,
  PURCHASE_OUTBOUND_REQUEST: PURCHASE_OUTBOUND_REQUEST_LABELS,
  PURCHASE_OUTBOUND: PURCHASE_OUTBOUND_LABELS,
  STOCK_OPENING: STOCK_OPENING_LABELS,
  QUALITY_INSPECTION: QUALITY_INSPECTION_LABELS,
  MATERIAL: MATERIAL_LABELS,
  ITEM_PURCHASE_PRICE: ITEM_PURCHASE_PRICE_LABELS,
  ITEM_SALES_PRICE: ITEM_SALES_PRICE_LABELS,
  EMPLOYEE: EMPLOYEE_LABELS,
  CUSTOMER: CUSTOMER_LABELS,
  WAREHOUSE: WAREHOUSE_LABELS,
  WAREHOUSE_LOCATION: WAREHOUSE_LOCATION_LABELS,
  DEPARTMENT: DEPARTMENT_LABELS,
  PRODUCTION_PACKAGE: PRODUCTION_PACKAGE_LABELS,
  PRODUCTION_BATCH: PRODUCTION_BATCH_LABELS,
  APPROVAL_DOCUMENT: APPROVAL_DOCUMENT_LABELS,
  NOTICE: NOTICE_LABELS,
  BOARD_ARCHIVE: BOARD_ARCHIVE_LABELS,
  WORKSPACE_POST: WORKSPACE_POST_LABELS,
};

export type ChangePathDescription = { label: string; hidden: boolean; valueLabels?: Record<string, string> };

const labelOf = (entry: FieldEntry | undefined, fallback: string) => (entry === undefined
  ? fallback : typeof entry === 'string' ? entry : entry.label);

/** 행 키 표시: lineNo 키는 "n행", 순번 키(#n)는 "n번째" */
const rowText = (label: string, key: string) => (key.startsWith('#')
  ? `${label} ${key.slice(1)}번째` : `${label} ${key}행`);

/**
 * 비교 표에 보여 줄 항목 이름을 만든다. 예: `details[2].orderQty` → "품목 2행 · 주문수량".
 * 문서 종류나 키가 등록부에 없으면 원래 경로(키)를 그대로 쓴다.
 */
export function describeChangePath(docType: string | undefined, path: string): ChangePathDescription {
  const dictionary = docType ? FIELD_LABELS[docType] : undefined;
  if (!dictionary) return { label: path, hidden: false };

  const prefixes: string[] = [];
  let normalized = '';
  let leafName = '';
  let leafIsRow = false;
  path.split('.').forEach((part) => {
    const match = /^(.*?)\[([^\]]*)\]$/.exec(part);
    const name = match ? match[1] : part;
    normalized += (normalized ? '.' : '') + name + (match ? '[]' : '');
    leafName = name;
    leafIsRow = match !== null;
    if (match) prefixes.push(rowText(labelOf(dictionary[normalized], name), match[2]));
  });

  const entry = dictionary[normalized];
  const hidden = typeof entry === 'object' && entry.hidden === true;
  if (leafIsRow) return { label: prefixes.join(' · '), hidden };
  const leaf = labelOf(entry, leafName);
  const valueLabels = typeof entry === 'object' && !entry.hidden ? entry.values : undefined;
  const label = prefixes.length ? `${prefixes.join(' · ')} · ${leaf}` : leaf;
  return valueLabels ? { label, hidden, valueLabels } : { label, hidden };
}
