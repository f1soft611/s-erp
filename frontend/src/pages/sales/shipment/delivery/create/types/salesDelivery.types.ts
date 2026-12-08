import type { MenuPermission, ModuleItem, PageContent } from '../../../../../dashboard/types/dashboard';
import type { GridDecimalModuleRule } from '../../../../../../shared/services/gridDecimalPolicy.service';
import type { DecimalColumn } from '../../../../../../shared/services/decimalColumnContract';

export type DeliveryType = 'DIRECT' | 'ORDER';
export type DeliveryDetail = {
  salesDeliveryDetailId: number;
  lineNo: number;
  materialId: number;
  materialCode: string | null;
  materialName: string | null;
  materialSpec?: string | null;
  unit: string | null;
  salesOrderId: number | null;
  orderNo?: string | null;
  salesOrderDetailId: number | null;
  salesDeliveryPlanDetailId: number | null;
  deliveryQty: number;
  unitPrice: number;
  supplyAmt: number;
  vatAmt: number;
  totalAmt: number;
  /** 원천 수주 부가세구분(TAXABLE/ZERO_RATED/EXEMPT)과 포함 여부(Y/N). 직납품·구버전 응답은 없을 수 있다. */
  taxType?: string | null;
  vatIncludedAt?: string | null;
  /** 출하완료 / 명세서발행 / 매출마감 (공통코드 SALES_LINE_STATUS 값) */
  detailStatus?: string | null;
};
type ExactDeliveryDetail = Omit<DeliveryDetail, 'deliveryQty' | 'unitPrice' | 'supplyAmt' | 'vatAmt' | 'totalAmt'> & {
  deliveryQty: number | string;
  unitPrice: number | string;
  supplyAmt: number | string;
  vatAmt: number | string;
  totalAmt: number | string;
};
export type DeliveryItem = {
  salesDeliveryId: number;
  deliveryNo: string;
  deliveryDt: string;
  deliveryType: DeliveryType;
  customerId: number;
  customerCode: string | null;
  customerName: string | null;
  salesOrderId: number | null;
  orderNo: string | null;
  deliveryPlace: string | null;
  deliveryMethod: string | null;
  remark: string | null;
  totalAmt: number | string;
  createdBy?: string | null;
  createdByName?: string | null;
  createdByProfileImage?: string | null;
  createdAt?: string | null;
  writer?: boolean | null;
  details: ExactDeliveryDetail[];
};
export type DeliveryRow = Omit<DeliveryDetail, 'salesDeliveryDetailId' | 'lineNo' | 'materialId' | 'deliveryQty' | 'unitPrice' | 'supplyAmt' | 'vatAmt' | 'totalAmt'> & {
  rowId: string;
  /** 사용자가 세액을 직접 수정한 행만 true. 아니면 서버가 수주 설정으로 계산한다. */
  vatManual?: boolean;
  materialId: number | null;
  deliveryQty: number | string;
  unitPrice: number | string;
  supplyAmt: number | string;
  vatAmt: number | string;
  totalAmt: number | string;
};
export type DeliveryForm = {
  deliveryDt: string;
  deliveryType: DeliveryType;
  customerId: number | null;
  customerCode: string;
  customerName: string;
  salesOrderId: number | null;
  orderNo: string;
  deliveryPlace: string;
  deliveryMethod: string;
  remark: string;
  details: DeliveryRow[];
};
export type DeliveryPayload = Pick<DeliveryForm, 'deliveryDt' | 'deliveryType' | 'salesOrderId' | 'deliveryPlace' | 'deliveryMethod' | 'remark'> & {
  decimalPolicy?: GridDecimalModuleRule;
  decimalColumns?: Readonly<Record<string, DecimalColumn>>;
  customerId: number;
  overDeliveryConfirmed?: boolean;
  details: { materialId: number; salesOrderId: number | null; salesOrderDetailId: number | null; salesDeliveryPlanDetailId: number | null;
    deliveryQty: number | string; unitPrice: number | string; vatAmt?: number | string }[];
};
export type SourceOrderRow = {
  salesOrderId: number;
  salesOrderDetailId: number;
  salesDeliveryPlanDetailId: number;
  orderNo: string;
  orderDt: string;
  customerId: number;
  customerCode: string;
  customerName: string;
  planNo: string;
  planDt: string | null;
  deliveryPlace: string | null;
  deliveryMethod: string | null;
  lineNo: number;
  materialId: number;
  materialCode: string;
  materialName: string;
  unit: string | null;
  orderQty: number | string;
  shippedQty: number | string;
  plannedQty: number | string;
  deliveredQty: number | string;
  remainingQty: number | string;
  unitPrice: number | string;
  /** 수주 부가세구분·포함 여부. 없으면 과세·미포함으로 본다. */
  taxType?: string | null;
  vatIncludedAt?: string | null;
};
export type SourceOrderSearchFilters = {
  keyword: string;
  orderDtFrom: string;
  orderDtTo: string;
  orderNo: string;
  customerKeyword: string;
  materialKeyword: string;
  planNo: string;
  planDtFrom: string;
  planDtTo: string;
};
export type DeliveryStatusRow = Omit<DeliveryItem, 'details' | 'totalAmt'> & ExactDeliveryDetail;
export type DeliveryFilters = {
  deliveryDtFrom: string;
  deliveryDtTo: string;
  keyword: string;
  deliveryType: string;
  customerKeyword: string;
  materialKeyword: string;
  deliveryNo: string;
};
export type DeliveryPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};
