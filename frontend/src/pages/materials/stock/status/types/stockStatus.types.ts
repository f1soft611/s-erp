import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';

export type StockStatusView = 'LOT' | 'ITEM' | 'WAREHOUSE_ITEM';
export type StockExpireStatus = 'NONE' | 'NORMAL' | 'NEAR' | 'EXPIRED';

/** 재고현황 행. 보기 단위에 따라 창고·Location·LOT 값이 비어 있을 수 있다. 아래 선택 필드는 조회 조건 전용이다. */
export type StockStatusRow = {
  /** 그리드 행 식별자(보기 단위의 키를 이어 붙인다). */
  rowKey: string;
  warehouseId: number | null;
  warehouseName: string | null;
  locationCode: string | null;
  locationName: string | null;
  /** 화면 표시용 위치(미지정이면 "미지정", 합산 보기는 빈 값). */
  locationLabel: string;
  materialId: number;
  materialCode: string | null;
  materialName: string | null;
  materialSpec: string | null;
  unit: string | null;
  lotId: number | null;
  lotNo: string | null;
  manufactureDt: string | null;
  expireDt: string | null;
  expireStatus: StockExpireStatus;
  /** 소비기한 칸에 보여 줄 문구(경과/임박은 색과 함께 문구를 붙인다). */
  expireLabel: string;
  /** 이월수량(조회 시작일 이전 누계). */
  carryQty: number;
  /** 입고수량(기간 내 증가 유형, 취소는 상계). */
  inQty: number;
  /** 출고수량(기간 내 감소 유형, 취소는 상계). */
  outQty: number;
  /** 재고수량(조회 종료일까지 누계, 종료일이 없으면 현재고). */
  stockQty: number;
  lotCount: number;
  // 조회 조건 전용(그리드 숨김 컬럼)
  groupBy?: string;
  periodDt?: string;
  nearDays?: number;
  includeZero?: string;
};

export type StockStatusFilters = {
  groupBy: StockStatusView;
  warehouseId?: string;
  locationCode?: string;
  materialKeyword?: string;
  lotNo?: string;
  expireFrom?: string;
  expireTo?: string;
  periodFrom?: string;
  periodTo?: string;
  includeZero?: boolean;
  nearDays?: number;
};

export type StockStatusResult = {
  rows: StockStatusRow[];
  totalCarryQty: number;
  totalInQty: number;
  totalOutQty: number;
  totalQty: number;
};

export type StockLedgerLinkType = 'RECEIPT' | 'OUTBOUND_REQUEST' | 'OPENING';

export type StockLedgerRow = {
  ledgerId: number;
  postingDt: string;
  ioType: string;
  ioTypeName: string;
  ioSign: 1 | -1;
  ioQty: number;
  signedQty: number;
  runningQty: number;
  locationCode: string | null;
  lotNo: string | null;
  sourceType: string | null;
  sourceNo: string | null;
  reverseOf: number | null;
  linkType: StockLedgerLinkType | null;
  linkId: number | null;
  /** 출고 근거일 때 출고 ID. 출고 문서를 바로 열 때 쓴다. */
  linkOutboundId?: number | null;
  remark: string | null;
  createdAt: string | null;
};

export type StockLedgerResult = { rows: StockLedgerRow[]; balanceQty: number; truncated: boolean };

export type StockStatusSearchValues = Record<string, PageSearchFieldValue>;

export type StockStatusSearchSession = {
  keyword: string;
  detailValues: StockStatusSearchValues;
};
