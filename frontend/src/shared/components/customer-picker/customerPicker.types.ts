/**
 * 거래처 선택 도움창이 돌려주는 값. 받는 쪽이 필요한 값만 골라 쓰면 되도록 모두 이름 있는 값으로 준다.
 * 분류가 지정되지 않은 거래처는 분류 ID가 null이고 분류명은 빈 문자열이다.
 */
export type CustomerPickerOption = {
  customerId: number;
  customerCode: string;
  customerName: string;
  custNameAbbr: string;
  businessNo: string;
  presidentName: string;
  businessKind1: number | null;
  businessKind1Name: string;
  businessKind2: number | null;
  businessKind2Name: string;
};

/** 거래처 목록 행. 선택 결과와 같은 모양이다. */
export type CustomerPickerRow = CustomerPickerOption;

/** 분류1 선택지. `systemCode`는 본사(HQ)·지사(BRANCH)·매입처(PURCHASE)·매출처(SALES)·매입/매출(BOTH)에만 있다. */
export type CustomerPickerKind1Option = {
  id: number;
  name: string;
  systemCode: string | null;
};

export type CustomerPickerFilters = {
  keyword: string;
  /** 분류1 ID. null이면 조건 없음(시스템 코드가 있으면 그것으로 거른다). */
  businessKind1: number | null;
  businessKind1SystemCode: string | null;
};

/** 한 번에 보여 주는 최대 건수(서버 한도와 같다). */
export const CUSTOMER_PICKER_MAX_ROWS = 1000;

/** 거래처를 한 곳 고르는 도움창(단건 전용). */
export type CustomerPickerDialogProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** 행을 더블클릭(또는 선택 후 Enter)하면 호출되고 도움창은 닫힌다. */
  onChange: (value: CustomerPickerOption) => void;
  /**
   * 주면 도움창 아래에 "선택 해제" 버튼이 나타난다. 누르면 호출되고 도움창은 닫힌다.
   * 비워 둘 수 있는 항목에서 지정을 해제할 때 쓴다(없으면 버튼을 보여 주지 않는다).
   */
  onClear?: () => void;
  /**
   * 열 때의 통합검색어. 있으면 통합검색칸에 채우고 그 조건으로 바로 조회한다.
   * 여는 화면의 입력칸에서 Enter를 칠 때 입력값을 그대로 넘기는 용도다.
   */
  keyword?: string;
  /** 열 때의 분류1 ID. 비어 있거나 null이면 전체. */
  businessKind1?: number | null;
  /** 열 때의 분류1 시스템 코드(예: PURCHASE). `businessKind1`이 있으면 무시한다. */
  businessKind1SystemCode?: string | null;
};
