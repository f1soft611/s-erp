import type { PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';

export type WorkStandardItemAccount = '제품' | '반제품' | '원료';
/** 품군(상위 품목) / 품규(하위 품목) / 단독 품목 */
export type WorkStandardItemKind = 'group' | 'child' | 'single';
export type WorkStandardProcessSource = 'group' | 'self';
export type WorkStandardEditorMode = 'create' | 'view' | 'edit';
/** Backend LocalDate fields are serialized as YYYY-MM-DD. */
export type WorkStandardLocalDate = string;
/** Backend LocalDateTime fields are serialized as ISO local timestamps. */
export type WorkStandardTimestamp = string;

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
  processDetailId?: number;
  source: WorkStandardProcessSource;
  /** Persisted workstation-process mapping identifier; display labels are not keys. */
  processMapId?: number | null;
  processId?: number | null;
  groupId?: number | null;
  groupName?: string;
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
  formulaDetailId?: number;
  inputOrder: string;
  materialId: number | null;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  contentPercent: number;
  consumeProcess: string;
  bomType: string;
  materialDissolving: boolean;
  validFrom: string;
  validTo: string;
};

export type WorkStandardSubMaterialRow = {
  rowId: string;
  subMaterialDetailId?: number;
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
  setProductDetailId?: number;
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
  revision: number;
  changeType: string;
  changeTypeCode?: string;
  /** 작업표준서 번호. 서버가 발급하며 화면에서는 읽기 전용이다. */
  workStandardNo: string;
  /** 관리번호. 사용자가 입력하며 테넌트 내 유일하다. */
  managementNo: string;
  /** 버전 갱신 시 입력한 변경사유. 기본정보에서는 수정하지 않는다. */
  changeReason: string;
  applyStartDt: string;
  applyEndDt: string;
  establishedDt: string;
  revisedDt: string;
  productionManager: string;
  researcher: string;
  salesManager: string;
  productionManagerId?: number | null;
  researcherId?: number | null;
  salesManagerId?: number | null;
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
  /** Required for update; copied from the server aggregate loaded by the editor. */
  expectedUpdatedAt?: WorkStandardTimestamp;
  header: WorkStandardHeader;
  /** 자체 공정만 담는다. */
  processRows: WorkStandardProcessRow[];
  formulaRows: WorkStandardFormulaRow[];
  subMaterialRows: WorkStandardSubMaterialRow[];
  setProductRows: WorkStandardSetProductRow[];
};

export type WorkStandardProcessSaveRow = Pick<
  WorkStandardProcessRow,
  | 'processDetailId'
  | 'inputMaterials'
  | 'description'
  | 'important'
  | 'place'
  | 'equipment'
  | 'container'
  | 'method'
  | 'tempFrom'
  | 'tempTo'
  | 'tempTol'
  | 'durationFrom'
  | 'durationTo'
  | 'durationTol'
  | 'rpmFrom'
  | 'rpmTo'
  | 'rpmTol'
  | 'filterTool'
  | 'filterValue'
  | 'filterUnit'
  | 'itemName'
  | 'box'
  | 'qty'
  | 'area'
  | 'workMinutes'
  | 'remark'
> & { processMapId: number };

export type WorkStandardFormulaSaveRow = Pick<
  WorkStandardFormulaRow,
  | 'formulaDetailId'
  | 'inputOrder'
  | 'contentPercent'
  | 'consumeProcess'
  | 'bomType'
  | 'materialDissolving'
> & {
  materialId: number;
  validFrom: WorkStandardLocalDate | null;
  validTo: WorkStandardLocalDate | null;
};

export type WorkStandardSubMaterialSaveRow = Pick<
  WorkStandardSubMaterialRow,
  'subMaterialDetailId' | 'requiredQty' | 'consumeProcess' | 'bomType'
> & {
  materialId: number;
  validFrom: WorkStandardLocalDate | null;
  validTo: WorkStandardLocalDate | null;
};

export type WorkStandardSetProductSaveRow = Pick<WorkStandardSetProductRow, 'setProductDetailId' | 'qty' | 'remark'> & {
  materialId: number;
};

type WorkStandardSaveRequestBase = {
  materialId: number;
  managementNo: string;
  changeType: string;
  applyStartDt: WorkStandardLocalDate;
  applyEndDt: WorkStandardLocalDate | null;
  establishedDt: WorkStandardLocalDate | null;
  revisedDt: WorkStandardLocalDate | null;
  productionManagerId: number | null;
  researcherId: number | null;
  salesManagerId: number | null;
  processRows: WorkStandardProcessSaveRow[];
  formulaRows: WorkStandardFormulaSaveRow[];
  subMaterialRows: WorkStandardSubMaterialSaveRow[];
  setProductRows: WorkStandardSetProductSaveRow[];
};

export type WorkStandardCreateRequest = Omit<
  WorkStandardSaveRequestBase,
  'processRows' | 'formulaRows' | 'subMaterialRows' | 'setProductRows'
> & {
  processRows: Omit<WorkStandardProcessSaveRow, 'processDetailId'>[];
  formulaRows: Omit<WorkStandardFormulaSaveRow, 'formulaDetailId'>[];
  subMaterialRows: Omit<WorkStandardSubMaterialSaveRow, 'subMaterialDetailId'>[];
  setProductRows: Omit<WorkStandardSetProductSaveRow, 'setProductDetailId'>[];
  expectedUpdatedAt?: never;
};

export type WorkStandardUpdateRequest = WorkStandardSaveRequestBase & {
  expectedUpdatedAt: WorkStandardTimestamp;
};

/** One aggregate POST or PUT body. No UI row keys or display-only master labels are sent. */
export type WorkStandardSaveRequest = WorkStandardCreateRequest | WorkStandardUpdateRequest;

/** POST /{workStandardId}/revisions body: the full update body of the base revision plus the change reason. */
export type WorkStandardReviseRequest = WorkStandardUpdateRequest & {
  changeReason: string;
};

/** 버전 갱신: 현재 화면 내용(기본정보·전체 행)과 대화상자에서 고른 변경구분·변경사유 */
export type WorkStandardRevisePayload = Omit<WorkStandardSavePayload, 'mode' | 'workStandardId' | 'expectedUpdatedAt'> & {
  /** 갱신 기준 Revision의 수정 시각 */
  expectedUpdatedAt: WorkStandardTimestamp;
  changeTypeCode: string;
  changeReason: string;
};

export type WorkStandardHeaderRecord = {
  workStandardId: number;
  materialId: number;
  revision: number;
  itemKind: WorkStandardItemKind;
  groupMaterialId: number | null;
  groupRevision: number | null;
  changeTypeCode: string;
  workStandardNo: string;
  managementNo: string;
  changeReason: string | null;
  applyStartDt: WorkStandardLocalDate;
  applyEndDt: WorkStandardLocalDate | null;
  establishedDt: WorkStandardLocalDate | null;
  revisedDt: WorkStandardLocalDate | null;
  productionManagerId: number | null;
  researcherId: number | null;
  salesManagerId: number | null;
  expectedUpdatedAt?: WorkStandardTimestamp | null;
  createdAt: WorkStandardTimestamp | null;
  createdBy: number | null;
  updatedAt: WorkStandardTimestamp | null;
  updatedBy: number | null;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
  changeTypeName: string | null;
  groupMaterialCode: string | null;
  groupMaterialName: string | null;
  productionManagerName: string | null;
  researcherName: string | null;
  salesManagerName: string | null;
};

export type WorkStandardProcessRecord = Omit<WorkStandardProcessSaveRow, 'processMapId'> & {
  processDetailId: number;
  processMapId: number;
  processId: number;
  processName: string;
  groupId: number;
  groupName: string;
};

export type WorkStandardFormulaRecord = Omit<WorkStandardFormulaSaveRow, 'materialId'> & {
  formulaDetailId: number;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
};

export type WorkStandardSubMaterialRecord = Omit<WorkStandardSubMaterialSaveRow, 'materialId'> & {
  subMaterialDetailId: number;
  materialId: number;
  materialCode: string;
  materialName: string;
  unit: string | null;
};

export type WorkStandardSetProductRecord = Omit<WorkStandardSetProductSaveRow, 'materialId'> & {
  setProductDetailId: number;
  materialId: number;
  materialCode: string;
  materialName: string;
  unit: string | null;
};

export type WorkStandardProcessOption = {
  processMapId: number;
  groupId: number;
  groupName: string;
  processId: number;
  processName: string;
  description: string | null;
  productionOutsource: boolean;
  purchaseOutsource: boolean;
  inspection: boolean;
  packing: boolean;
  stockManagement: boolean;
  previousStockOut: boolean;
  finalProcess: boolean;
  plannedEquipment: boolean;
  actualEquipmentRequired: boolean;
  inactive: boolean;
};

export type WorkStandardGroupSourceRecord = {
  workStandardId: number;
  materialId: number;
  materialName: string;
  revision: number;
  latestRevision: number;
  processRows: WorkStandardProcessRecord[];
  formulaRows: WorkStandardFormulaRecord[];
};

/** Backend aggregate response. Header is nested; detail arrays and optional group source are siblings. */
export type WorkStandardRecord = {
  header: WorkStandardHeaderRecord;
  processRows: WorkStandardProcessRecord[];
  formulaRows: WorkStandardFormulaRecord[];
  subMaterialRows: WorkStandardSubMaterialRecord[];
  setProductRows: WorkStandardSetProductRecord[];
  groupSource: WorkStandardGroupSourceRecord | null;
};

export type WorkStandardStatusRow = {
  workStandardId: number;
  workStandardNo: string;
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
