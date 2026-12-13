/** 거래구분. 단가(`tb_item_partner_price`)의 `trade_type` 값과 같다. */
export type MaterialPickerTradeType = '매입' | '매출';

/** 도움창에 넘기는 거래처. 도움창 안에서는 바꿀 수 없고 읽기 전용으로 보여 준다. */
export type MaterialPickerCustomer = {
  customerId: number;
  customerCode?: string;
  customerName: string;
};

/**
 * 품목 선택 도움창이 돌려주는 값. 받는 쪽이 필요한 값만 골라 쓰면 되도록 주요 품목 정보를 모두 이름 있는 값으로 준다.
 * 거래처와 거래구분을 함께 넘긴 경우에만 단가 값(`unitPrice` 등)이 채워지고, 유효한 단가가 없으면 null·빈 문자열이다.
 */
export type MaterialPickerOption = {
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  materialSpec2: string;
  unit: string;
  materialTypeCode: string;
  materialKind: string;
  /** 품목구분 코드(GROUP/SPEC/SET/ETC). 없으면 빈 문자열. */
  materialDivisionCode: string;
  storeMethod: string;
  expiryedStatus: string;
  expiryedCount: number | null;
  itemClsId: number | null;
  itemClsPath: string;
  /** 품군(품규를 가진 품목)이면 Y. */
  parentAt: 'Y' | 'N';
  parentMaterialId: number | null;
  parentMaterialCode: string;
  parentMaterialName: string;
  warehouseCode: string;
  /** 제조사 거래처 코드·이름. */
  customerCode: string;
  customerName: string;
  safeInvoice: number | null;
  materialWeight: number | null;
  pkgWeight: number | null;
  pkgQty: number | null;
  itemBarcode: string;
  materialNo: string;
  etc: string;
  imageCount: number;
  /** 넘겨받은 거래처에 단가가 연결된 품목이면 Y(거래처가 없으면 항상 N). */
  mapped: 'Y' | 'N';
  /** 품군이 조회되어 함께 포함된 품규이면 Y. */
  relatedOnly: 'Y' | 'N';
  /** includeParentContext 요청에서 누락 부모 문맥으로만 추가된 행. relatedOnly 제품 자체와 구별한다. */
  parentContextOnly?: boolean;
  /** 작업표준서 등록 여부. `showWorkStandardStatus`를 켠 도움창에서만 Y/N, 그 밖에는 빈 문자열. */
  workStandardRegistered: 'Y' | 'N' | '';
  unitPrice: number | null;
  currency: string;
  foreignUnitPrice: number | null;
  taxType: string;
  vatIncludedAt: 'Y' | 'N' | '';
};

/** 목록 행. 선택 결과와 같은 모양이다. */
export type MaterialPickerRow = MaterialPickerOption;

/** 도움창의 이름 변환용 공통코드 항목(`GET /api/v1/co/master/materials/options`). */
export type MaterialPickerCodeOption = {
  groupCode: string;
  itemCode: string;
  itemName: string;
};

export type MaterialPickerFilters = {
  keyword: string;
  /** 비어 있으면 조건 없음(서버가 허용 계정만 돌려준다). */
  materialTypeCodes: string[];
  customerId: number | null;
  tradeType: MaterialPickerTradeType | null;
  /** 거래처가 있어도 전체 품목을 조회한다. */
  includeAll: boolean;
  /** 단가 기준일 yyyy-MM-dd. 없으면 서버 오늘. */
  baseDate?: string;
  /** 품군과 품군에 속한 품규만 조회한다(서버 필터). */
  hierarchyOnly?: boolean;
  /** 계정 필터 결과의 부모를 트리 문맥으로 추가한다. 부모는 선택 계정 필터를 우회해 조회한다. */
  includeParentContext?: boolean;
  /** 작업표준서 등록 여부를 함께 조회한다. */
  includeWorkStandard?: boolean;
};

/** 한 번에 보여 주는 최대 건수(서버 한도와 같다). */
export const MATERIAL_PICKER_MAX_ROWS = 1000;

type MaterialSelectDialogBaseProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** 주면 이 거래처에 단가가 연결된 품목을 먼저 보여 주고 "전체조회"로 전체 품목을 볼 수 있다. 없으면 전체 조회다. */
  customer?: MaterialPickerCustomer;
  /** 단가 거래구분. 없으면 매입·매출 어느 쪽 단가든 연결로 보고 단가 값은 돌려주지 않는다. */
  tradeType?: MaterialPickerTradeType;
  /** 허용 품목계정 코드 목록. 서버가 이 계정의 품목만 돌려주고 계정 콤보에도 이 계정만 보인다. 없으면 모든 계정. */
  materialTypeCodes?: string[];
  /** 열 때의 통합검색어. 있으면 통합검색칸에 채우고 그 조건으로 바로 조회한다. */
  keyword?: string;
  /** 단가 기준일 yyyy-MM-dd. 없으면 서버 오늘. */
  baseDate?: string;
  /** 품군과 품군에 속한 품규만 보여 준다. 단독 품목은 숨긴다(서버에서 걸러 낸다). */
  hierarchyOnly?: boolean;
  /** 품목계정 필터를 유지하면서 해당 품목의 부모를 트리 문맥으로 함께 보여 준다. */
  includeParentContext?: boolean;
  /** 품군 아래에 품규를 펼치는 트리로 보여 준다. 품군에 속하지 않은 품목은 최상위에 나온다. */
  treeView?: boolean;
  /** 작업표준서 등록 여부 열을 보여 준다. */
  showWorkStandardStatus?: boolean;
};

/** 한 건을 고르는 도움창(기본). */
export type MaterialSelectSingleProps = MaterialSelectDialogBaseProps & {
  selectionMode?: 'single';
  /** 행을 더블클릭(또는 선택 후 Enter)하면 호출되고 도움창은 닫힌다. */
  onChange: (value: MaterialPickerOption) => void;
  /** 주면 "선택 해제" 버튼이 나타난다. 누르면 호출되고 도움창은 닫힌다. */
  onClear?: () => void;
};

/** 여러 건을 체크해 한 번에 적용하는 도움창. 검색·필터를 바꿔도 선택은 품목 ID로 유지된다. */
export type MaterialSelectMultipleProps = MaterialSelectDialogBaseProps & {
  selectionMode: 'multiple';
  /** "적용(N건)"을 누르면 선택 순서대로 호출되고 도움창은 닫힌다. 0건도 적용할 수 있다. */
  onApply: (values: MaterialPickerOption[]) => void;
  /** 열 때의 초기 선택. */
  selected?: MaterialPickerOption[];
  /** 최대 선택 건수(1 이상). 없으면 제한이 없다. */
  maxSelect?: number;
};

export type MaterialSelectDialogProps = MaterialSelectSingleProps | MaterialSelectMultipleProps;
