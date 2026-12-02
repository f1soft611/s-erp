import { HIDDEN, type FieldEntry } from './fieldEntry';

/** DEPARTMENT(부서) 컬럼명. 부서관리 화면의 트리 컬럼·등록·편집 창과 같은 이름을 쓴다. 키는 JSON 경로. */
export const DEPARTMENT_LABELS: Record<string, FieldEntry> = {
  departmentId: HIDDEN('부서 ID'),
  tenantId: HIDDEN('테넌트'),
  parentDepartmentId: HIDDEN('상위 부서 ID'),
  departmentNm: '부서명',
  managerUserId: HIDDEN('부서장 ID'),
  managerUserNm: '부서장',
  departmentDc: '설명',
  sortOrder: '정렬순서',
  useAt: '사용',
  createdBy: HIDDEN('등록자'),
  createdAt: '등록일시',
  updatedBy: HIDDEN('수정자'),
  updatedAt: '수정일시',
};
