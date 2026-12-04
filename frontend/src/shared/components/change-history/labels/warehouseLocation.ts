import { HIDDEN, type FieldEntry } from './fieldEntry';

/**
 * WAREHOUSE_LOCATION(Location) 컬럼명. Location관리 화면의 컬럼명과 같은 이름을 쓴다. 키는 JSON 경로.
 * 품목 지정 변경은 같은 Location 이력에 지정 품목 목록(`materials`)으로 기록된다.
 */
export const WAREHOUSE_LOCATION_LABELS: Record<string, FieldEntry> = {
  locationId: HIDDEN('Location ID'),
  tenantId: HIDDEN('테넌트'),
  warehouseId: HIDDEN('창고 ID'),
  warehouseCode: '창고코드',
  warehouseName: '창고명',
  locationCode: 'Location코드',
  locationName: 'Location명',
  systemAt: HIDDEN('미지정 여부'),
  useAt: '사용여부',
  sortOrder: '정렬순서',
  remark: '비고',
  materialCount: '지정 품목 수',
  stockQty: '현재고',
  materials: '지정 품목',
  'materials[]': '지정 품목',
  'materials[].locationMaterialId': HIDDEN('지정 품목 ID'),
  'materials[].tenantId': HIDDEN('테넌트'),
  'materials[].warehouseId': HIDDEN('창고 ID'),
  'materials[].locationCode': 'Location코드',
  'materials[].materialId': HIDDEN('품목 ID'),
  'materials[].materialCode': '품목코드',
  'materials[].materialName': '품목명',
  'materials[].materialSpec': '규격',
  'materials[].unit': '단위',
  'materials[].defaultAt': '기본위치',
  'materials[].otherLocations': '다른 지정 위치',
  'materials[].createdBy': HIDDEN('등록자'),
  'materials[].createdAt': HIDDEN('등록일시'),
  'materials[].updatedBy': HIDDEN('수정자'),
  'materials[].updatedAt': HIDDEN('수정일시'),
  createdBy: HIDDEN('등록자'),
  createdAt: '등록일시',
  updatedBy: HIDDEN('수정자'),
  updatedAt: '수정일시',
};
