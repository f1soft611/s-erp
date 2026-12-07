import type { PageSearchFieldValue } from '../../../../../../shared/components/page-search/searchFields';

/** 기초재고현황 행(상세 행 1건당 1행). status는 서버 useAt에서 만든다(Y→ACTIVE, N→CANCELED). */
export type StockOpeningStatusRow = {
  stockOpeningId: number;
  stockOpeningDetailId: number;
  openingNo: string;
  openingDt: string;
  useAt: 'Y' | 'N';
  status: 'ACTIVE' | 'CANCELED';
  lineNo: number;
  warehouseName: string | null;
  locationCode: string | null;
  locationName: string | null;
  /** 화면 표시용 위치(미지정이면 "미지정"). */
  locationLabel: string;
  materialCode: string | null;
  materialName: string | null;
  materialSpec: string | null;
  unit: string | null;
  lotNo: string | null;
  manufactureDt: string | null;
  expireDt: string | null;
  openingQty: number;
  remark: string | null;
  createdByName: string | null;
  createdAt: string | null;
};

export type StockOpeningStatusFilters = {
  keyword?: string;
  openingDtFrom?: string;
  openingDtTo?: string;
  /** ACTIVE 정상(기본), CANCELED 취소, ALL 전체 */
  status?: string;
};

export type StockOpeningStatusSearchValues = Record<string, PageSearchFieldValue>;

export type StockOpeningStatusSearchSession = {
  keyword: string;
  detailValues: StockOpeningStatusSearchValues;
};
