import type { ReactNode } from 'react';
import type { SelectOption } from '../../types/selectOption';
import type { GridDecimalRule } from '../../services/gridDecimalPolicy.service';

/** 출고할 수 있는 재고 LOT 한 줄(FEFO 순서로 내려온다). 수량은 정확 소수 문자열이다. */
export type StockLotOption = {
  lotId: number;
  lotNo: string;
  /** 빈 문자열은 위치 미지정 재고. */
  locationCode: string;
  availableQty: string;
  expireDt: string | null;
  manufactureDt: string | null;
  receiptDt: string | null;
};

/** LOT(·위치)별 배정 수량. */
export type StockAllocation = {
  locationCode: string;
  lotId: number;
  qty: string;
};

/** FEFO 자동 배정 제안. 재고가 모자라면 shortageQty에 부족분이 온다. */
export type StockSuggestion = {
  allocations: StockAllocation[];
  shortageQty: string;
};

/** 재고 반영 상태: 해당 없음(연동 이전) / 반영 완료 / 재고 미처리. */
export type StockStatus = 'NA' | 'APPLIED' | 'PENDING';

/** 수정 중인 원천 문서. 이 문서가 이미 출고한 수량을 가용재고에 되돌려 계산한다. */
export type StockExcludeSource = { sourceType: string; sourceId: number };

export type StockLotSearch = {
  materialId: number;
  warehouseId: number;
  /** 생략하면 모든 위치. 빈 문자열은 "위치 미지정 재고만"이므로 전체를 뜻하지 않는다. */
  locationCode?: string;
  excludeSource?: StockExcludeSource;
};

export type StockSuggestionSearch = {
  materialId: number;
  warehouseId: number;
  qty: string;
  excludeSource?: StockExcludeSource;
  /** 배정 소수 자릿수(0~6). 주면 서버가 LOT별 배정을 그 자리로 내림하고 남은 수량을 다음 LOT로 넘긴다. */
  qtyScale?: number;
};

export type StockWarehouseFieldProps = {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label?: string;
  disabled?: boolean;
  required?: boolean;
  error?: boolean;
  helperText?: string;
};

export type StockLotChipProps = {
  allocations: StockAllocation[];
  shortageQty?: string;
  status: StockStatus;
  readOnly?: boolean;
  /** 직접 지정(또는 저장된) 배정이면 true. 칩에 FEFO 표시를 붙이지 않는다. */
  manual?: boolean;
  /** 재고관리 소수점 정책의 수량 규칙(useStockDecimalRule). 없으면 기본(최대 6자리, 있을 때만 표시). */
  decimalRule?: GridDecimalRule;
  onClick: () => void;
};

export type StockLotAssignDialogProps = {
  open: boolean;
  onClose: () => void;
  materialLabel: string;
  warehouseName: string;
  requiredQty: string;
  /** FEFO 순서의 배정 후보 LOT. */
  lots: StockLotOption[];
  /** 현재 배정. */
  value: StockAllocation[];
  /** true면 LOT 내역만 보여 준다(수량 입력·[적용]·되돌리기 없음). */
  readOnly?: boolean;
  loading?: boolean;
  error?: string;
  /** 재고관리 소수점 정책의 수량 규칙(useStockDecimalRule). 표시 형식과 입력 자릿수를 정한다. 없으면 기본(최대 6자리). */
  decimalRule?: GridDecimalRule;
  /** 패널 상단(출고창고·수량 안내 아래)에 보일 업무별 안내(예: 다른 창고 가용재고). */
  notice?: ReactNode;
  /** 입력 소수 자릿수. 업무 수량 규칙이 더 짧으면 그쪽으로 줄인다(예: 출하 LOT 수량은 출하수량 자릿수). 없으면 decimalRule.places. */
  inputPlaces?: number;
  /** 열린 채로 이 값이 바뀌면 배정 입력을 value로 다시 채운다(예: 창고를 바꿔 새 FEFO 배정을 받았을 때). */
  resetKey?: string;
  onApply: (allocations: StockAllocation[]) => void;
};

export type StockPendingBannerProps = {
  count: number;
  onProcess?: () => void;
};

/** useStockAllocation이 받는 한 행의 배정 조건. */
export type StockAllocationRow = {
  materialId: number | null | undefined;
  warehouseId: number | null | undefined;
  qty: string;
  excludeSource?: StockExcludeSource;
};
