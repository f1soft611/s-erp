# 2026-12-03 영업관리 납품처 변경 이력 문서 종류 추가

- **변경 내용:** `CHANGE_DOC_TYPE` 그룹에 `SALES_DESTINATION`(납품처)을 추가한다.
- **적용 대상 테이블:** `tb_common_code_item` (기존 `CHANGE_DOC_TYPE` 그룹 참조)
- **영향 범위:** 납품처 삭제 이력이 공통 이력관리의 문서 종류 필터에서 표시된다. 테이블 구조와 기존 업무 데이터는 변경하지 않는다.
- **DB 확인:** 읽기 전용 `s-erp-postgresql-readonly` MCP로 `tb_common_code_group`, `tb_common_code_item`과 현재 활성 문서 종류를 조회했다. `SALES_DESTINATION` 항목은 없고, DB는 수정하지 않았다.
- **멱등성:** `(group_id, item_code)` 충돌 시 기존 값을 변경하지 않고 건너뛴다. 스크립트가 생성한 행에는 `item_dc = 'sales-delete-audit:20261203-010'` 표식을 남긴다.
- **롤백 여부:** 가능. 대응 롤백 스크립트는 이 변경의 표식이 있는 코드 행만 삭제한다.
- **적용 상태:** 미적용. 배포 대상 DB에서 별도 적용한다.
