import type { MenuPermission, ModuleItem, PageContent } from '../../../../../dashboard/types/dashboard';
import type { GridDecimalModuleRule } from '../../../../../../shared/services/gridDecimalPolicy.service';
import type { DecimalColumn } from '../../../../../../shared/services/decimalColumnContract';
import type { StockAllocation, StockLotOption, StockStatus } from '../../../../../../shared/components/stock-pick';

export type DeliveryType = 'DIRECT' | 'ORDER';
/** 납품 상세의 LOT 배정 한 줄(저장된 출고 LOT). */
export type DeliveryLot = {
  salesDeliveryLotId: number;
  lotSeq: number;
  locationCode: string;
  lotId: number;
  lotNo: string | null;
  expireDt: string | null;
  deliveryQty: number | string;
};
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
  /** 출고창고(상세 행 단위로 저장). 재고 연동 이전 행은 없다. */
  warehouseId?: number | null;
  warehouseName?: string | null;
  /** 재고 반영 상태. 구버전 응답·연동 이전 행은 없거나 NA. */
  stockStatus?: StockStatus | null;
  /** 재고 처리(미처리 → 반영) 시각·처리자. */
  stockProcessedAt?: string | null;
  stockProcessedBy?: string | null;
  /** 재고 처리자 표시 이름(서버가 사용자 정보에서 풀어 준다). */
  stockProcessedByName?: string | null;
  /** 출고 LOT 배정. 반영 완료 행만 있다(미처리·연동 이전 행은 빈 목록). */
  lots?: DeliveryLot[];
};
export type ExactDeliveryDetail = Omit<DeliveryDetail, 'deliveryQty' | 'unitPrice' | 'supplyAmt' | 'vatAmt' | 'totalAmt'> & {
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
  /** 삭제 시 함께 삭제될 자동 발행 거래명세서 번호(서버 계산). 구버전 응답은 없다. */
  autoStatementNos?: string[] | null;
  /** 수동 발행 등 삭제를 막는 거래명세서가 남아 있으면 true. */
  statementBlocksDelete?: boolean | null;
  details: ExactDeliveryDetail[];
};
export type DeliveryRow = Omit<DeliveryDetail, 'salesDeliveryDetailId' | 'lineNo' | 'materialId' | 'deliveryQty' | 'unitPrice' | 'supplyAmt' | 'vatAmt' | 'totalAmt'
  | 'warehouseId' | 'stockStatus' | 'lots'> & {
  rowId: string;
  /** 저장된 상세 ID. 신규 행은 없다(재고 처리 요청과 수정 저장의 행 맞춤에 쓴다). */
  salesDeliveryDetailId?: number;
  /** 사용자가 세액을 직접 수정한 행만 true. 아니면 서버가 수주 설정으로 계산한다. */
  vatManual?: boolean;
  materialId: number | null;
  deliveryQty: number | string;
  unitPrice: number | string;
  supplyAmt: number | string;
  vatAmt: number | string;
  totalAmt: number | string;
  /** 행 출고창고(그리드 선택 값이라 문자열, 미선택은 ''). 저장할 때 숫자로 보낸다. */
  warehouseId: string;
  /** 사용자가 이 행만 창고를 바꾼(또는 저장된 창고를 불러온) 행. 헤더 기본 창고를 바꿔도 그대로 둔다. */
  warehouseManual?: boolean;
  /** LOT 배정(수량은 정확 소수 문자열). */
  allocations: StockAllocation[];
  /** 저장된 재고 상태. 저장 전 신규 행은 없다. */
  stockStatus?: StockStatus;
  /** 배정하지 못한 부족 수량(정확 소수 문자열, '0'이면 충분). */
  shortageQty: string;
  /** LOT를 직접 고친(또는 저장된 배정을 불러온) 행. 수량이 바뀌면 이 LOT를 유지하고 차이만 조정한다. */
  manualLot: boolean;
  /** 선택 창고의 가용재고 합계(참고용 표시, 서버가 최종 판단). 모르면 null. */
  availableQty?: string | null;
  /** 저장된 출고 LOT 내역(자세히보기의 LOT 번호·소비기한 표시용). */
  savedLots?: StockLotOption[];
  /** LOT 배정 칩 컬럼 자리(값 없음). */
  stockLot?: undefined;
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
/** 상세 LOT 배정 요청 한 줄. 수량은 정확 소수 문자열. */
export type DeliveryLotPayload = { locationCode: string; lotId: number; qty: string };
export type DeliveryPayloadDetail = {
  /** 수정 시 저장된 상세 ID(저장된 행만). 서버가 이 ID로 기존 상세를 맞춰 제자리 갱신한다. */
  salesDeliveryDetailId?: number;
  materialId: number; salesOrderId: number | null; salesOrderDetailId: number | null; salesDeliveryPlanDetailId: number | null;
  displayRowNumber?: number;
  deliveryQty: number | string; unitPrice: number | string; vatAmt?: number | string;
  /** 재고 연동 납품만 보낸다. 연동 이전 납품은 창고·LOT를 보내지 않는다. 빈 lots는 재고 미처리 저장이다. */
  warehouseId?: number | null;
  lots?: DeliveryLotPayload[];
};
export type DeliveryPayload = Pick<DeliveryForm, 'deliveryDt' | 'deliveryType' | 'salesOrderId' | 'deliveryPlace' | 'deliveryMethod' | 'remark'> & {
  decimalPolicy?: GridDecimalModuleRule;
  decimalColumns?: Readonly<Record<string, DecimalColumn>>;
  customerId: number;
  overDeliveryConfirmed?: boolean;
  /** 재고가 부족하거나 LOT가 없는 상세를 재고 미처리로 저장하는 데 동의. 재고 연동 납품만 보낸다. */
  allowStockPending?: boolean;
  details: DeliveryPayloadDetail[];
};
/** 재고 미처리 상세의 재고 처리(오늘 날짜로 출고) 요청. */
export type DeliveryStockProcessPayload = {
  details: { salesDeliveryDetailId: number; warehouseId: number; lots: DeliveryLotPayload[] }[];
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
  /** 재고상태 검색: 빈 값=전체, PENDING=재고 미처리, APPLIED=반영 완료. */
  stockStatus: string;
};
export type DeliveryPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};
