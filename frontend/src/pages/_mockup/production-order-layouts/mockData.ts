import type { BomRow, PackagingRow } from './types';

/**
 * 목업 데이터는 지어낸 이름 대신 실제 개발 DB(품목관리 `tb_material_info`, 작업표준서
 * `tb_co_work_standard_*`)에 이미 들어있는 "[가상] 초콜릿 바" 샘플 품목(품군 material_id
 * 131~134, 품규 135~142, work_standard_id 12~19·26~29, 2026-12-10 조회)을 그대로 옮긴 것이다.
 * 단, `plate_qty`(판당수량)와 "1판 배합량(20kg)"은 DB에 아직 값이 없어 화면 비교 목적의
 * 임의 가정값이다(실제 값은 품목관리·작업표준서 담당 입력을 따른다).
 */

const PLATE_QTY_BY_SPEC: Record<'50g' | '100g', number> = { '50g': 400, '100g': 200 };
const BATCH_WEIGHT_PER_PLATE_KG = 20;

export const INITIAL_PACKAGING_ROWS: PackagingRow[] = [
  {
    rowId: 'pk-1',
    productCode: '000135',
    productName: '[가상] 다크70 바 50g',
    spec: '50g / 개별 포장',
    unit: 'EA',
    customerName: '오리온-5청주공장',
    groupCode: '000131',
    groupName: '[가상] 다크70 초콜릿 베이스',
    qty: 4000,
    plateQty: PLATE_QTY_BY_SPEC['50g'],
    deliveryDt: '2026-12-11',
    remark: '',
  },
  {
    rowId: 'pk-2',
    productCode: '000136',
    productName: '[가상] 다크70 바 100g',
    spec: '100g / 개별 포장',
    unit: 'EA',
    customerName: '유통)로지뱅크',
    groupCode: '000131',
    groupName: '[가상] 다크70 초콜릿 베이스',
    qty: 1000,
    plateQty: PLATE_QTY_BY_SPEC['100g'],
    deliveryDt: '2026-12-11',
    remark: '',
  },
  {
    rowId: 'pk-3',
    productCode: '000137',
    productName: '[가상] 밀크40 바 50g',
    spec: '50g / 개별 포장',
    unit: 'EA',
    customerName: '맘스터치-공장',
    groupCode: '000132',
    groupName: '[가상] 밀크40 초콜릿 베이스',
    qty: 3000,
    plateQty: PLATE_QTY_BY_SPEC['50g'],
    deliveryDt: '2026-12-11',
    remark: '',
  },
  {
    rowId: 'pk-4',
    productCode: '000141',
    productName: '[가상] 헤이즐넛 밀크 바 50g',
    spec: '50g / 개별 포장',
    unit: 'EA',
    customerName: '역전에프앤씨',
    groupCode: '000134',
    groupName: '[가상] 헤이즐넛 밀크 베이스',
    qty: 2500,
    plateQty: PLATE_QTY_BY_SPEC['50g'],
    deliveryDt: '2026-12-12',
    remark: '',
  },
  {
    rowId: 'pk-5',
    productCode: '000142',
    productName: '[가상] 헤이즐넛 밀크 바 100g',
    spec: '100g / 개별 포장',
    unit: 'EA',
    customerName: '하림 2본부',
    groupCode: '000134',
    groupName: '[가상] 헤이즐넛 밀크 베이스',
    qty: 1200,
    plateQty: PLATE_QTY_BY_SPEC['100g'],
    deliveryDt: '2026-12-12',
    remark: '',
  },
];

/** 품군(반제품) 원료 배합비율 — `tb_co_work_standard_formula_dt`(work_standard_id 26~29) 그대로. */
const GROUP_FORMULA_BOM: Record<string, Array<{ materialCode: string; materialName: string; spec: string; unit: string; percent: number }>> = {
  '000131': [ // work_standard_id 29, 다크70
    { materialCode: '000111', materialName: '[가상] 카카오매스 100%', spec: '서아프리카산 블렌드 / 20kg 박스', unit: 'KG', percent: 55 },
    { materialCode: '000112', materialName: '[가상] 탈취 코코아버터', spec: '식품용 / 20kg 박스', unit: 'KG', percent: 15 },
    { materialCode: '000113', materialName: '[가상] 초미립 백설탕', spec: '평균입도 200μm 이하 / 25kg 포대', unit: 'KG', percent: 29.5 },
    { materialCode: '000116', materialName: '[가상] 대두 레시틴', spec: '액상 / 20kg 말통', unit: 'KG', percent: 0.4 },
    { materialCode: '000117', materialName: '[가상] 천연 바닐라분말', spec: '식품용 / 1kg 봉', unit: 'KG', percent: 0.1 },
  ],
  '000132': [ // work_standard_id 28, 밀크40
    { materialCode: '000111', materialName: '[가상] 카카오매스 100%', spec: '서아프리카산 블렌드 / 20kg 박스', unit: 'KG', percent: 15 },
    { materialCode: '000112', materialName: '[가상] 탈취 코코아버터', spec: '식품용 / 20kg 박스', unit: 'KG', percent: 25 },
    { materialCode: '000113', materialName: '[가상] 초미립 백설탕', spec: '평균입도 200μm 이하 / 25kg 포대', unit: 'KG', percent: 34.5 },
    { materialCode: '000114', materialName: '[가상] 전지분유', spec: '유지방 26% / 25kg 포대', unit: 'KG', percent: 25 },
    { materialCode: '000116', materialName: '[가상] 대두 레시틴', spec: '액상 / 20kg 말통', unit: 'KG', percent: 0.4 },
    { materialCode: '000117', materialName: '[가상] 천연 바닐라분말', spec: '식품용 / 1kg 봉', unit: 'KG', percent: 0.1 },
  ],
  '000133': [ // work_standard_id 27, 화이트
    { materialCode: '000112', materialName: '[가상] 탈취 코코아버터', spec: '식품용 / 20kg 박스', unit: 'KG', percent: 30 },
    { materialCode: '000113', materialName: '[가상] 초미립 백설탕', spec: '평균입도 200μm 이하 / 25kg 포대', unit: 'KG', percent: 44.5 },
    { materialCode: '000114', materialName: '[가상] 전지분유', spec: '유지방 26% / 25kg 포대', unit: 'KG', percent: 25 },
    { materialCode: '000116', materialName: '[가상] 대두 레시틴', spec: '액상 / 20kg 말통', unit: 'KG', percent: 0.4 },
    { materialCode: '000117', materialName: '[가상] 천연 바닐라분말', spec: '식품용 / 1kg 봉', unit: 'KG', percent: 0.1 },
  ],
  '000134': [ // work_standard_id 26, 헤이즐넛 밀크 (하위 반제품을 원료처럼 그대로 배합)
    { materialCode: '000132', materialName: '[가상] 밀크40 초콜릿 베이스', spec: '품군 / 카카오 원료 합계 40%', unit: 'KG', percent: 80 },
    { materialCode: '000143', materialName: '[가상] 헤이즐넛 프랄리네 페이스트', spec: '헤이즐넛 60% / 공정용 반제품', unit: 'KG', percent: 20 },
  ],
};

/** 품규(완제품) 포장재 BOM — `tb_co_work_standard_sub_material_dt`(work_standard_id 12~19) 그대로, required_qty는 모두 1(EA당 1개). */
const PRODUCT_PACKAGING_BOM: Record<string, Array<{ materialCode: string; materialName: string; spec: string; unit: string; perEaQty: number }>> = {
  '000135': [ // 다크70 50g
    { materialCode: '000123', materialName: '[가상] 바 초콜릿 내포일', spec: '식품접촉용 / 바 1개당 1매', unit: 'EA', perEaQty: 1 },
    { materialCode: '000124', materialName: '[가상] 50g 바 슬리브', spec: '종이 / 50g 바 전용', unit: 'EA', perEaQty: 1 },
    { materialCode: '000130', materialName: '[가상] 원재료·소비기한 라벨', spec: '제품별 가변 인쇄 / 1매', unit: 'EA', perEaQty: 1 },
  ],
  '000136': [ // 다크70 100g
    { materialCode: '000123', materialName: '[가상] 바 초콜릿 내포일', spec: '식품접촉용 / 바 1개당 1매', unit: 'EA', perEaQty: 1 },
    { materialCode: '000125', materialName: '[가상] 100g 바 슬리브', spec: '종이 / 100g 바 전용', unit: 'EA', perEaQty: 1 },
    { materialCode: '000130', materialName: '[가상] 원재료·소비기한 라벨', spec: '제품별 가변 인쇄 / 1매', unit: 'EA', perEaQty: 1 },
  ],
  '000137': [ // 밀크40 50g
    { materialCode: '000123', materialName: '[가상] 바 초콜릿 내포일', spec: '식품접촉용 / 바 1개당 1매', unit: 'EA', perEaQty: 1 },
    { materialCode: '000124', materialName: '[가상] 50g 바 슬리브', spec: '종이 / 50g 바 전용', unit: 'EA', perEaQty: 1 },
    { materialCode: '000130', materialName: '[가상] 원재료·소비기한 라벨', spec: '제품별 가변 인쇄 / 1매', unit: 'EA', perEaQty: 1 },
  ],
  '000141': [ // 헤이즐넛 밀크 50g
    { materialCode: '000123', materialName: '[가상] 바 초콜릿 내포일', spec: '식품접촉용 / 바 1개당 1매', unit: 'EA', perEaQty: 1 },
    { materialCode: '000124', materialName: '[가상] 50g 바 슬리브', spec: '종이 / 50g 바 전용', unit: 'EA', perEaQty: 1 },
    { materialCode: '000130', materialName: '[가상] 원재료·소비기한 라벨', spec: '제품별 가변 인쇄 / 1매', unit: 'EA', perEaQty: 1 },
  ],
  '000142': [ // 헤이즐넛 밀크 100g
    { materialCode: '000123', materialName: '[가상] 바 초콜릿 내포일', spec: '식품접촉용 / 바 1개당 1매', unit: 'EA', perEaQty: 1 },
    { materialCode: '000125', materialName: '[가상] 100g 바 슬리브', spec: '종이 / 100g 바 전용', unit: 'EA', perEaQty: 1 },
    { materialCode: '000130', materialName: '[가상] 원재료·소비기한 라벨', spec: '제품별 가변 인쇄 / 1매', unit: 'EA', perEaQty: 1 },
  ],
};

export function buildMockBom(
  groups: Array<{ groupCode: string; plateCount: number }>,
  packagingRows: PackagingRow[],
): BomRow[] {
  const rows: BomRow[] = [];
  groups.forEach(({ groupCode, plateCount }) => {
    const batchKg = BATCH_WEIGHT_PER_PLATE_KG * plateCount;
    (GROUP_FORMULA_BOM[groupCode] ?? []).forEach((item) => {
      rows.push({
        rowId: `bom-raw-${groupCode}-${item.materialCode}`,
        category: '원자재',
        materialCode: item.materialCode,
        materialName: item.materialName,
        spec: item.spec,
        unit: item.unit,
        requiredQty: Math.round((batchKg * item.percent) / 100 * 100) / 100,
        remark: `배합비 ${item.percent}%`,
      });
    });
  });
  const groupCodes = new Set(groups.map((group) => group.groupCode));
  packagingRows
    .filter((row) => groupCodes.has(row.groupCode))
    .forEach((row) => {
      (PRODUCT_PACKAGING_BOM[row.productCode] ?? []).forEach((item) => {
        rows.push({
          rowId: `bom-sub-${row.productCode}-${item.materialCode}`,
          category: '부자재',
          materialCode: item.materialCode,
          materialName: item.materialName,
          spec: item.spec,
          unit: item.unit,
          requiredQty: Math.round(item.perEaQty * row.qty * 100) / 100,
          remark: `${row.productName} 포장재`,
        });
      });
    });
  return rows;
}
