import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';

export type OutboundProgress = 'NONE' | 'PARTIAL' | 'DONE';

export type PurchaseOutboundStatusRow = {
  purchaseOutboundRequestId: number;
  purchaseOutboundRequestDetailId: number;
  requestNo: string;
  requestDt: string;
  requesterName: string | null;
  requestDeptName: string | null;
  status: 'ACTIVE' | 'CANCELED';
  lineNo: number;
  materialCode: string | null;
  materialName: string | null;
  materialSpec: string | null;
  unit: string | null;
  requestQty: number;
  outboundQty: number;
  remainQty: number;
  progress: OutboundProgress;
  outRequestDt: string | null;
  useType: string | null;
  useTypeName: string | null;
  closeAt: string | null;
  requestRemark: string | null;
};

export type PurchaseOutboundHistoryRow = {
  purchaseOutboundId: number;
  outboundNo: string;
  outboundDt: string;
  outbounderName: string | null;
  status: 'ACTIVE' | 'CANCELED';
  requestLineNo: number;
  materialCode: string | null;
  materialName: string | null;
  outboundQty: number;
  warehouseName: string | null;
  /** 재고 연결 이전 행은 null */
  lotNo?: string | null;
  locationCode?: string | null;
  /** LOT 소비기한·제조일(yyyy-MM-dd). 재고 연결 이전 행은 null */
  expireDt?: string | null;
  manufactureDt?: string | null;
  remark: string | null;
};

export type PurchaseOutboundStatusFilters = {
  keyword?: string;
  requestNo?: string;
  requestDtFrom?: string;
  requestDtTo?: string;
  requesterKeyword?: string;
  materialKeyword?: string;
  /** ACTIVE 정상(기본), CANCELED 취소, ALL 전체 */
  status?: string;
  /** NONE/PARTIAL/DONE, 비우면 전체 */
  progress?: string;
};

export type PurchaseOutboundStatusSearchValues = Record<string, PageSearchFieldValue>;

export type PurchaseOutboundStatusSearchSession = {
  keyword: string;
  detailValues: PurchaseOutboundStatusSearchValues;
};

export type PurchaseOutboundStatusListResponse = {
  resultList?: PurchaseOutboundStatusRow[];
  resultCnt?: number;
};

export type PurchaseOutboundHistoryResponse = {
  resultList?: PurchaseOutboundHistoryRow[];
  resultCnt?: number;
};
