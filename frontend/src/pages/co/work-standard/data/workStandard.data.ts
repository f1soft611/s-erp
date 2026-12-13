import type { F1GridOption } from '../../../../shared/components/f1-grid';
import { createEmptyProcessRow } from './workStandardProcess';
import { classifyItem, deriveInputMaterials, expandInputOrdersToRowIds } from '../services/workStandardRules';
import type {
  WorkStandardFormulaRow,
  WorkStandardHeader,
  WorkStandardItem,
  WorkStandardMaterialInfo,
  WorkStandardProcessRow,
  WorkStandardSetProductRow,
  WorkStandardSubMaterialRow,
} from '../types/workStandard.types';

const toOptions = (values: string[]): F1GridOption[] =>
  values.map((value) => ({ value, label: value }));

/** 현황 검색 필터용 변경구분 옵션. 기본정보 편집 옵션은 공통코드에서 조회한다. */
export const CHANGE_TYPE_OPTIONS = toOptions(['신규등록', '품질분석규격변경', '배합변경', '공정변경']);
export const PROCESS_OPTIONS = toOptions(['용해', '혼합가열', '혼합믹서', '성형']);

export const OPEN_END_DATE = '9999-12-31';

/** 배합비 BOM구분 공통코드(WORK_STANDARD_BOM_TYPE) 항목 코드. */
export const BOM_TYPE_GROUP_CODE = 'WORK_STANDARD_BOM_TYPE';
export const BOM_TYPE_PURCHASE = 'PURCHASE';
export const BOM_TYPE_SEMI = 'SEMI';
export const BOM_TYPE_SUB = 'SUB';
export const BOM_TYPE_SET = 'SET';
/** 배합비 탭과 부재료/셋트제품 탭이 각각 쓰는 BOM구분 코드. 같은 공통코드 그룹을 나눠 쓴다. */
export const FORMULA_BOM_TYPE_CODES = [BOM_TYPE_PURCHASE, BOM_TYPE_SEMI];
export const SUB_MATERIAL_BOM_TYPE_CODES = [BOM_TYPE_SUB, BOM_TYPE_SET];

/** 품목 계정분류(material_type_code) 코드와 화면 이름. 품목 도움창에 한글로 보여 준다. */
export const MATERIAL_ACCOUNT_LABELS: Record<string, string> = {
  PRODUCT: '제품',
  SEMI: '반제품',
  GOODS: '상품',
  RAW: '원재료',
  SUB: '부재료',
  SUPPLY: '소모품',
};

export const SEMI_ACCOUNT_LABEL = MATERIAL_ACCOUNT_LABELS.SEMI;

/** 신규 등록의 변경구분(WORK_STANDARD_CHANGE_TYPE). 버전 갱신에서는 선택할 수 없다. */
export const NEW_CHANGE_TYPE_CODE = 'NEW';
export const NEW_CHANGE_TYPE_LABEL = '신규등록';

export function createEmptyWorkStandardHeader(): WorkStandardHeader {
  return {
    materialId: null,
    materialCode: '',
    materialName: '',
    spec: '',
    itemAccount: '',
    materialDivisionCode: '',
    revision: 1,
    changeType: NEW_CHANGE_TYPE_LABEL,
    changeTypeCode: NEW_CHANGE_TYPE_CODE,
    workStandardNo: '',
    managementNo: '',
    changeReason: '',
    applyStartDt: '',
    applyEndDt: OPEN_END_DATE,
    establishedDt: '',
    revisedDt: '',
    productionManager: '',
    productionManagerId: null,
    researcher: '',
    researcherId: null,
    salesManager: '',
    salesManagerId: null,
  };
}

/** parent_at 반영 전까지 화면 확인에 쓰는 품목 목록. 실제 컬럼이 확정되면 이 어댑터만 교체한다. */
export const SAMPLE_MATERIALS: WorkStandardMaterialInfo[] = [
  { materialId: 1, materialCode: '100245', materialName: '(반)카카올라 다크 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: true, parentMaterialId: null },
  { materialId: 2, materialCode: '100246', materialName: '(반)카카올라 밀크 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 3, materialCode: '100247', materialName: '(반)카카올라 녹차 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 4, materialCode: '100251', materialName: '(반)카멜 화이트 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 5, materialCode: '100252', materialName: '(반/아)오멜티 제주바다 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 6, materialCode: '100253', materialName: '(반/아)오멜티 제주땅콩 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 7, materialCode: '100254', materialName: '(반/오)노바텍 코코릿 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 8, materialCode: '100261', materialName: '(반)카카올라 제로슈가 다크 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 9, materialCode: '100262', materialName: '(반)카카올라 인절미 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
  { materialId: 10, materialCode: '200245', materialName: '(제)카카올라 다크 생초콜릿 12입', spec: '12입', itemAccount: '제품', parentAt: false, parentMaterialId: 1 },
  { materialId: 11, materialCode: '200246', materialName: '(제)카카올라 다크 생초콜릿 24입', spec: '24입', itemAccount: '제품', parentAt: false, parentMaterialId: 1 },
  { materialId: 12, materialCode: '100270', materialName: '(반)신규 샘플 생초콜릿 [판]', spec: '40판', itemAccount: '반제품', parentAt: false, parentMaterialId: null },
];

export function buildMaterialsById(
  materials: WorkStandardMaterialInfo[] = SAMPLE_MATERIALS,
): Map<number, WorkStandardMaterialInfo> {
  return new Map(materials.map((material) => [material.materialId, material]));
}

type FormulaSeed = [
  inputOrder: string,
  materialCode: string,
  materialName: string,
  spec: string,
  contentPercent: number,
  bomType?: string,
  materialDissolving?: boolean,
];

const DARK_FORMULA: FormulaSeed[] = [
  ['가', '000112', '다크 커버처 초콜릿 70%', '5kg', 48, BOM_TYPE_PURCHASE, true],
  ['나', '000131', '생크림', '1L', 32, BOM_TYPE_PURCHASE, true],
  ['다', '000135', '물엿', '25kg', 5, BOM_TYPE_PURCHASE, true],
  ['라', '000140', '무염버터', '450g', 5, BOM_TYPE_PURCHASE, true],
  ['마', '000152', '바닐라 엑스트랙', '500ml', 1, BOM_TYPE_PURCHASE, false],
  ['바', '000118', '코코아파우더 (코팅용)', '1kg', 9, BOM_TYPE_PURCHASE, true],
];

const MILK_FORMULA: FormulaSeed[] = [
  ['가', '000114', '밀크 커버처 초콜릿 38%', '5kg', 45, BOM_TYPE_PURCHASE, true],
  ['나', '000131', '생크림', '1L', 35, BOM_TYPE_PURCHASE, true],
  ['다', '000135', '물엿', '25kg', 5, BOM_TYPE_PURCHASE, true],
  ['라', '000118', '코코아파우더 (코팅용)', '1kg', 15, BOM_TYPE_PURCHASE, true],
];

function toFormulaRows(workStandardId: number, seeds: FormulaSeed[]): WorkStandardFormulaRow[] {
  return seeds.map(
    ([inputOrder, materialCode, materialName, spec, contentPercent, bomType = BOM_TYPE_PURCHASE, materialDissolving = false], index) => ({
      rowId: `formula-${workStandardId}-${index + 1}`,
      inputOrder,
      materialId: null,
      materialCode,
      materialName,
      spec,
      unit: 'kg',
      contentWeight: null,
      contentPercent,
      contentWeight: null,
      bomType,
      materialDissolving,
    }),
  );
}

type ProcessSeedOverrides = Partial<WorkStandardProcessRow> & {
  /** 배합비의 투입순서 라벨. 같은 라벨의 배합비 행이 모두 연결된다. */
  inputOrders?: string[];
};

type ProcessSeed = [processGroup: string, processName: string, description: string, overrides?: ProcessSeedOverrides];

const GROUP_PROCESS: ProcessSeed[] = [
  ['해동', '해동', '생크림은 냉장고에서 해동하여 사용한다.'],
  ['배합', '투입', '카라멜액상은 투입 후 계량비닐을 간장으로 헹구어 잔량이 남지 않도록 투입한다.', { inputOrders: ['가', '나', '다', '라', '마'] }],
  ['가열', '가열', '92±2℃에서 30±1분간 가열한다.', { tempFrom: 90, tempTo: 94, tempTol: 2, durationFrom: 29, durationTo: 31 }],
  ['배합', '투입', '원료 투입 후 10분간 교반기 가동한다. (교반속도 6~7)', { inputOrders: ['바'] }],
  ['검수', '검수(배합)', 'Brix, 염도, pH, 점도, 관능 검수 철저히 실시한다.', { important: true }],
  ['성형', '성형', '성형 틀에 충진 후 냉각한다.'],
];

const CHILD_PROCESS: ProcessSeed[] = [
  ['포장', '포장', '12입 박스에 소분하여 포장한다.', { remark: '12입 박스 기준' }],
  ['검수', '포장', '중량과 밀봉 상태를 확인한다.', { important: true }],
];

const SIMPLE_PROCESS: ProcessSeed[] = [
  ['배합', '투입', '원료를 계량하여 투입한다.'],
  ['성형', '성형', '성형 후 냉각한다.'],
];

function toProcessRows(
  workStandardId: number,
  seeds: ProcessSeed[],
  formulaRows: WorkStandardFormulaRow[],
): WorkStandardProcessRow[] {
  return seeds.map(([processGroup, processName, description, overrides = {}], index) => {
    const { inputOrders = [], ...rowOverrides } = overrides;
    const inputFormulaRowIds = expandInputOrdersToRowIds(formulaRows, inputOrders);
    return {
      ...createEmptyProcessRow('self'),
      rowId: `process-${workStandardId}-${index + 1}`,
      processGroup,
      processName,
      description,
      inputFormulaRowIds,
      inputMaterials: deriveInputMaterials(formulaRows, inputFormulaRowIds),
      ...rowOverrides,
    };
  });
}

function toSubMaterials(workStandardId: number): WorkStandardSubMaterialRow[] {
  return [
    { rowId: `sub-${workStandardId}-1`, materialId: null, materialCode: '300101', materialName: '포장 박스', unit: 'EA', requiredQty: 1, consumeProcess: '포장', bomType: BOM_TYPE_SUB },
    { rowId: `sub-${workStandardId}-2`, materialId: null, materialCode: '300102', materialName: '완충재', unit: 'EA', requiredQty: 2, consumeProcess: '포장', bomType: BOM_TYPE_SUB },
  ];
}

function toSetProducts(workStandardId: number): WorkStandardSetProductRow[] {
  return [
    { rowId: `set-${workStandardId}-1`, materialId: null, materialCode: '400101', materialName: '선물세트 구성품 A', qty: 1, unit: 'SET', consumeProcess: '포장', bomType: BOM_TYPE_SET, remark: '' },
  ];
}

type WorkStandardSeed = {
  id: number;
  materialId: number;
  revision: number;
  closedEndDt?: string;
  startDt: string;
  groupRevision?: number;
  formula: FormulaSeed[];
  process: ProcessSeed[];
};

const SEEDS: WorkStandardSeed[] = [
  { id: 101, materialId: 1, revision: 2, startDt: '2026-01-01', closedEndDt: '2026-10-31', formula: DARK_FORMULA, process: GROUP_PROCESS },
  { id: 1, materialId: 1, revision: 3, startDt: '2026-11-01', formula: DARK_FORMULA, process: GROUP_PROCESS },
  { id: 2, materialId: 2, revision: 2, startDt: '2026-11-01', formula: MILK_FORMULA, process: SIMPLE_PROCESS },
  { id: 3, materialId: 3, revision: 2, startDt: '2026-11-01', formula: MILK_FORMULA, process: SIMPLE_PROCESS },
  { id: 4, materialId: 4, revision: 1, startDt: '2026-11-01', formula: MILK_FORMULA, process: SIMPLE_PROCESS },
  { id: 5, materialId: 5, revision: 1, startDt: '2026-11-01', formula: MILK_FORMULA, process: SIMPLE_PROCESS },
  { id: 6, materialId: 6, revision: 1, startDt: '2026-11-01', formula: MILK_FORMULA, process: SIMPLE_PROCESS },
  { id: 7, materialId: 7, revision: 2, startDt: '2026-11-01', formula: DARK_FORMULA, process: SIMPLE_PROCESS },
  { id: 8, materialId: 8, revision: 1, startDt: '2026-11-01', formula: DARK_FORMULA, process: SIMPLE_PROCESS },
  { id: 9, materialId: 9, revision: 1, startDt: '2026-11-01', formula: MILK_FORMULA, process: SIMPLE_PROCESS },
  { id: 10, materialId: 10, revision: 1, startDt: '2026-11-15', groupRevision: 3, formula: [], process: CHILD_PROCESS },
];

function buildSampleItem(seed: WorkStandardSeed): WorkStandardItem {
  const materials = buildMaterialsById();
  const material = materials.get(seed.materialId);
  if (!material) throw new Error(`Unknown sample material: ${seed.materialId}`);
  const itemKind = classifyItem(material, materials);
  const formulaRows = toFormulaRows(seed.id, seed.formula);
  return {
    ...createEmptyWorkStandardHeader(),
    workStandardId: seed.id,
    itemKind,
    groupMaterialId: itemKind === 'child' ? material.parentMaterialId : null,
    groupRevision: seed.groupRevision ?? null,
    materialId: material.materialId,
    materialCode: material.materialCode,
    materialName: material.materialName,
    spec: material.spec,
    itemAccount: material.itemAccount,
    revision: seed.revision,
    changeType: seed.revision === 1 ? NEW_CHANGE_TYPE_LABEL : '품질분석규격변경',
    changeTypeCode: seed.revision === 1 ? NEW_CHANGE_TYPE_CODE : 'QUALITY_ANALYSIS_SPEC_CHANGE',
    workStandardNo: `WS-20260210-${String(seed.id).padStart(4, '0')}`,
    managementNo: `라-F-07-${String(seed.id).padStart(3, '0')}`,
    applyStartDt: seed.startDt,
    applyEndDt: seed.closedEndDt ?? OPEN_END_DATE,
    establishedDt: '2025-03-10',
    revisedDt: seed.revision === 1 ? '' : seed.startDt,
    productionManager: '이광우',
    researcher: '박준혁',
    salesManager: '김종민',
    processRows: toProcessRows(seed.id, seed.process, formulaRows),
    formulaRows,
    subMaterialRows: toSubMaterials(seed.id),
    setProductRows: seed.id === 1 ? toSetProducts(seed.id) : [],
    createdBy: '남경서',
    createdAt: '2026-02-10 14:24',
    updatedBy: '김소원',
    updatedAt: '2026-08-06 14:14',
  };
}

/** 백엔드 미구현 기간 동안 화면 동작 확인에 사용하는 예시 데이터 */
export const SAMPLE_WORK_STANDARDS: WorkStandardItem[] = SEEDS.map(buildSampleItem);
