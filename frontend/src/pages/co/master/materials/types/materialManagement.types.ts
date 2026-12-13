const materialTextFieldDefinitions = [
  {
    field: 'materialTypeCode',
    label: '품목계정',
    max: 14,
    group: '기본정보',
    visible: true,
    search: true,
    codeGroup: 'ITEM_TYPE',
  },
  {
    field: 'materialCode',
    label: '품목코드',
    max: 20,
    group: '기본정보',
    visible: true,
    align: 'center',
  },
  {
    field: 'materialName',
    label: '품목명',
    max: 200,
    group: '기본정보',
    visible: true,
  },
  {
    field: 'materialSpec',
    label: '품목규격',
    max: 100,
    group: '규격·분류',
    visible: true,
    search: true,
  },
  { field: 'materialSpec2', label: '품목규격2', max: 100, group: '규격·분류' },
  {
    field: 'unit',
    label: '단위',
    max: 6,
    group: '규격·분류',
    visible: true,
    codeGroup: 'ITEM_UNIT',
  },
  {
    field: 'matCataType',
    label: '품목분류',
    max: 10,
    group: '규격·분류',
    visible: true,
    search: true,
  },
  {
    field: 'materialDivisionCode',
    label: '품목구분',
    max: 10,
    group: '규격·분류',
    visible: true,
    codeGroup: 'MATERIAL_DIVISION',
    align: 'center',
  },
  { field: 'materialQuality', label: '품목재질', max: 6, group: '규격·분류' },
  {
    field: 'boxTypeCode',
    label: '박스종류',
    max: 10,
    group: '규격·분류',
    codeGroup: 'BOX_TYPE',
    align: 'center',
  },
  {
    field: 'materialKind',
    label: '품목유형',
    max: 50,
    group: '규격·분류',
    visible: true,
    search: true,
    codeGroup: 'MATERIAL_TYPE',
    align: 'center',
  },
  {
    field: 'customerCode',
    label: '제조사',
    max: 10,
    group: '재고·위치',
    search: true,
  },
  {
    field: 'warehouseCode',
    label: '기본창고',
    max: 10,
    group: '재고·위치',
    search: true,
    codeGroup: 'WAREHOUSE',
  },
  { field: 'location', label: '위치정보', max: 1000, group: '재고·위치' },
  {
    field: 'storeMethod',
    label: '보관방법',
    max: 50,
    group: '재고·위치',
    visible: true,
    search: true,
    codeGroup: 'STORE_METHOD',
    align: 'center',
  },
  { field: 'etc', label: '비고', max: 100, group: '기타·소비기한' },
  {
    field: 'itemBarcode',
    label: '품목바코드',
    max: 20,
    group: '기타·소비기한',
    search: true,
  },
  { field: 'materialNo', label: '고객사품번', max: 20, group: '기타·소비기한' },
  {
    field: 'kfdaReportNo',
    label: '품목보고번호',
    max: 20,
    group: '기타·소비기한',
  },
] as const;

type MaterialTextFieldAlignment = 'left' | 'center' | 'right';
export const materialTextFields: readonly ((typeof materialTextFieldDefinitions)[number] & {
  align?: MaterialTextFieldAlignment;
})[] = materialTextFieldDefinitions;

export const expiryStatuses = ['NONE', 'DAY', 'MONTH', 'YEAR'] as const;
export type ExpiryStatus = (typeof expiryStatuses)[number];
export type MaterialTextField = (typeof materialTextFields)[number]['field'];
export const materialUseAts = ['Y', 'N'] as const;
export type MaterialUseAt = (typeof materialUseAts)[number];
export type MaterialPayload = Record<MaterialTextField, string> & {
  itemClsId?: number | null;
  /** 상위 품목 ID. 등록할 때만 정하고 이후 바꾸지 않는다. 독립·상위 품목은 null. */
  parentMaterialId?: number | null;
  useAt: MaterialUseAt;
  /** 단위중량: 낱개 1개의 무게(기본단위당). */
  materialWeight: number | null;
  /** PKG중량: 한 포장의 무게. PKG수량 × 단위중량. */
  pkgWeight: number | null;
  /** PKG수량: 한 포장에 든 낱개 수. PKG중량 ÷ 단위중량. */
  pkgQty: number | null;
  /** 판당수량: 제품 1판에 구성되는 수량(생산 참고용). */
  plateQty: number | null;
  /** 내입수량(구): 레거시 참고용 정수 수량. 다른 값과 계산으로 묶이지 않는다. */
  legacyInnerQty: number | null;
  safeInvoice: number | null;
  expiryedStatus: ExpiryStatus;
  expiryedCount: number | null;
};
export type MaterialRow = MaterialPayload & {
  itemClsPath?: string;
  parentMaterialCode?: string;
  parentMaterialName?: string;
  /** 제조사(거래처) 이름. 제조사 코드가 가리키는 거래처의 표시용 값. */
  customerName?: string;
  /** 품목 폼에서 제거되어 저장하지 않는 읽기 전용 값. 수주 화면이 표시용으로 읽는다. */
  materialModelName?: string;
  /** PKG중량·PKG수량 중 마지막에 직접 입력한 쪽(화면 상태, 저장하지 않는다). 단위중량이 바뀔 때 이 쪽을 유지하고 다른 쪽을 다시 계산한다. */
  pkgBasis?: 'WEIGHT' | 'QTY';
  childCount?: number;
  /** 상위 품목 여부. 하위 품목이 한 번이라도 지정된 상위 품목은 Y(서버가 관리, 반제품만 가능). */
  parentAt?: 'Y' | 'N';
  /** 조회 조건에는 맞지 않지만 하위 품목의 상위라서 함께 내려온 품목. 수정할 수 없다. */
  contextOnly?: boolean;
  /** 등록된 이미지 장수(목록 응답). 이미지를 추가·삭제하면 화면이 따로 갱신한다. */
  imageCount?: number;
  /** 셋트 구성 제품 수(품목구분=SET일 때만 의미 있음). 작업표준서의 셋트제품 구성에서 집계한다. */
  setComponentCount?: number;
  materialId: string | number;
  tenantId?: number;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
};
/** 조회 요청에 싣는 상세검색 조건. 화면에 보이는 조회조건(품목계정·품목유형·사용여부)과 같아야 한다: 숨긴 조건이 세션에 남아 보이지 않게 목록을 좁히지 않도록 한다. */
export const materialSearchFields = [
  'materialTypeCode',
  'materialKind',
  'useAt',
] as const;
/** 품목 목록 보기 방식: 트리(상위·하위 계층) 또는 목록(평면, 헤더 정렬·필터 사용). */
export type MaterialViewMode = 'TREE' | 'LIST';
export const materialViewModes: readonly MaterialViewMode[] = ['TREE', 'LIST'];
export type MaterialFilters = Partial<
  Record<(typeof materialSearchFields)[number] | 'keyword' | 'includeAncestors', string>
>;
export type MaterialOption = {
  groupCode: string;
  itemCode: string;
  itemName: string;
};
export type MaterialBatchPayload = {
  materials: {
    insertedRows: (MaterialPayload & { materialId: string })[];
    updatedRows: (MaterialPayload & { materialId: string })[];
    deletedRows: (MaterialPayload & { materialId: string })[];
  };
};

export function emptyMaterialPayload(): MaterialPayload {
  return {
    materialCode: '',
    materialName: '',
    materialSpec: '',
    materialSpec2: '',
    unit: '',
    materialTypeCode: '',
    customerCode: '',
    warehouseCode: '',
    etc: '',
    matCataType: '',
    materialDivisionCode: '',
    itemClsId: null,
    location: '',
    materialQuality: '',
    boxTypeCode: '',
    itemBarcode: '',
    materialNo: '',
    materialKind: '',
    storeMethod: '',
    kfdaReportNo: '',
    parentMaterialId: null,
    useAt: 'Y',
    materialWeight: null,
    pkgWeight: null,
    pkgQty: null,
    plateQty: null,
    legacyInnerQty: null,
    safeInvoice: null,
    expiryedStatus: 'NONE',
    expiryedCount: null,
  };
}
