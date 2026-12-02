# 20261202_005 변경 이력 문서 종류 공통코드 추가(사원)

- 날짜: 2026-12-02
- 변경 내용: 공통코드 그룹 `CHANGE_DOC_TYPE`에 항목 1개 추가(스키마 변경 없음, 데이터만 추가)
  - EMPLOYEE 사원
- 적용 대상 테이블: `tb_common_code_item` (모든 테넌트의 `CHANGE_DOC_TYPE` 그룹)
- 선행 조건: `20261202_001_seed_history_common_codes.sql`(그룹 `CHANGE_DOC_TYPE`과 `SALES_ORDER` 시드)을 먼저 적용한다. 그룹이 없는 테넌트에는 아무 행도 추가되지 않는다. `20261202_002`(구매자재·품질·기준정보 11종)와는 독립적이라 순서는 상관없다.
- 영향 범위: 이력관리 > 업무 변경 이력의 문서 종류 선택박스(미등록이면 선택지에 나타나지 않고 목록에는 서버 표시명이 보인다). `ChangeDoc.EMPLOYEE` 등록과 `changeFieldLabels` 컬럼명 등록은 코드로 이미 되어 있다.
- 롤백: `20261202_005_rollback_change_doc_type_employee.sql` (표식 `history-code-seed:20261202-005` 행만 삭제)
- 멱등성: `ON CONFLICT DO NOTHING`이라 재실행해도 기존 값을 바꾸지 않는다.
- 정렬: 기존 마지막 항목(ITEM_SALES_PRICE 120) 다음 130.
- 읽기 전용 확인(2026-12-02): 테넌트 1개, 그룹 `CHANGE_DOC_TYPE` id 52, `EMPLOYEE` 항목 없음, 최대 정렬 120.
