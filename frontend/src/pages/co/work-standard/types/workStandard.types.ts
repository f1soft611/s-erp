import type { PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';

export type WorkStandardItemAccount = '제품' | '반제품' | '원료';
/** 품군(상위 품목) / 품규(하위 품목) / 단독 품목 */
export type WorkStandardItemKind = 'group' | 'child' | 'single';
export type WorkStandardProcessSource = 'group' | 'self';
export type WorkStandardEditorMode = 'create' | 'view' | 'edit';

/** 작업표준서 대상 품목 정보. parent_at 컬럼 반영 전까지 mock 어댑터가 제공한다. */
export type WorkStandardMaterialInfo = {
  materialId: number;
  materialCode: string;
  materialName: string;
  spec: string;
  itemAccount: WorkStandardItemAccount;
  /** 품군 여부(parent_at = 'Y') */
  parentAt: boolean;
  /** 상위 품목(품군) id */
  parentMaterialId: number | null;
};

export type WorkStandardProcessRow = {
  rowId: string;
  source: WorkStandardProcessSource;
  processGroup: string;
  processName: string;
  inputMaterials: string;
  description: string;
  important: boolean;
  place: string;
  equipment: string;
  container: string;
  method: string;
  tempFrom: number;
  tempTo: number;
  tempTol: number;
  durationFrom: number;
  durationTo: number;
  durationTol: number;
  rpmFrom: number;
  rpmTo: number;
  rpmTol: number;
  filterTool: string;
  filterValue: number;
  filterUnit: string;
  itemName: string;
  box: string;
  qty: number;
  area: number;
  workMinutes: number;
  remark: string;
};

export type WorkStandardFormulaRow = {
  rowId: string;
  processName: string;
  materialId: number | null;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  inputQty: number;
  ratio: number;
  lotInput: boolean;
  substitute: string;
  remark: string;
};

export type WorkStandardSubMaterialRow = {
  rowId: string;
  materialId: number | null;
  materialCode: string;
  materialName: string;
  unit: string;
  requiredQty: number;
  consumeProcess: string;
  bomType: string;
  validFrom: string;
  validTo: string;
};

export type WorkStandardSetProductRow = {
  rowId: string;
  materialId: number | null;
  materialCode: string;
  materialName: string;
  qty: number;
  unit: string;
  remark: string;
};

export type WorkStandardHeader = {
  materialId: number | null;
  materialCode: string;
  materialName: string;
  spec: string;
  itemAccount: WorkStandardItemAccount | '';
  /** 제품구분 */
  productCategory: string;
  revision: number;
  changeType: string;
  managementNo: string;
  applyStartDt: string;
  applyEndDt: string;
  establishedDt: string;
  revisedDt: string;
  productionManager: string;
  researcher: string;
  salesManager: string;
};

export type WorkStandardItem = WorkStandardHeader & {
  workStandardId: number;
  itemKind: WorkStandardItemKind;
  /** 품규일 때 상위 품군 품목 id와 참조 Revision(저장 시점 고정) */
  groupMaterialId: number | null;
  groupRevision: number | null;
  /** 자체 공정만 저장한다. 품군 공정은 참조로 합쳐서 표시한다. */
  processRows: WorkStandardProcessRow[];
  /** 품규는 배합비를 저장하지 않는다. */
  formulaRows: WorkStandardFormulaRow[];
  subMaterialRows: WorkStandardSubMaterialRow[];
  setProductRows: WorkStandardSetProductRow[];
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
};

/** 품규 화면에 읽기 전용으로 합쳐 보여 줄 품군 작업표준서 내용 */
export type WorkStandardGroupSource = {
  workStandardId: number;
  materialId: number;
  materialName: string;
  revision: number;
  latestRevision: number;
  processRows: WorkStandardProcessRow[];
  formulaRows: WorkStandardFormulaRow[];
};

export type WorkStandardSavePayload = {
  mode: 'create' | 'edit';
  workStandardId: number | null;
  header: WorkStandardHeader;
  /** 자체 공정만 담는다. */
  processRows: WorkStandardProcessRow[];
  formulaRows: WorkStandardFormulaRow[];
  subMaterialRows: WorkStandardSubMaterialRow[];
  setProductRows: WorkStandardSetProductRow[];
};

export type WorkStandardStatusRow = {
  workStandardId: number;
  managementNo: string;
  materialCode: string;
  materialName: string;
  itemKind: WorkStandardItemKind;
  itemKindLabel: string;
  revision: number;
  changeType: string;
  applyStartDt: string;
  applyEndDt: string;
  establishedDt: string;
  revisedDt: string;
  productionManager: string;
  createdBy: string;
  createdAt: string;
  groupNewer: boolean;
};

export type WorkStandardSearchValues = Record<string, PageSearchFieldValue>;

export type WorkStandardSearchFilters = {
  keyword: string;
  changeType?: string;
  itemKind?: string;
  periodFrom?: string;
  periodTo?: string;
  latestOnly: boolean;
};
