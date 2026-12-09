/** 재고마감 기준(정책 STOCK_CLOSING_TYPE). */
export type StockClosingType = 'day' | 'month' | 'year';

export type StockClosingRow = {
  closingId: number;
  /** CLOSE 마감 지정 / RELEASE 마감 해제 */
  actionType: 'CLOSE' | 'RELEASE';
  closingType: StockClosingType | null;
  closingValue: string | null;
  /** 제한 기준일(포함). 해제 행은 null */
  closingDt: string | null;
  remark: string | null;
  createdBy: string;
  createdByName?: string | null;
  createdAt: string;
};

export type StockClosingState = {
  closingType: StockClosingType;
  current: StockClosingRow | null;
  history: StockClosingRow[];
};
