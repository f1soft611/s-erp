# 작업표준서 현황 메뉴 시드

- 날짜: 2026-12-07
- 변경 내용: `기준정보 > 작업표준서 관리 > 작업표준서 현황`(`CO_WORK_STD_STATUS`, `/co/work-standard/work-standard-status`) 메뉴와 조회·엑셀 권한 추가.
- 적용 대상 테이블: `tb_menu`, `tb_menu_permission`, `tb_role_menu_permission`
- 선행 조건: `20261111_003_seed_work_standard_recipe_menu.sql`(`CO_WORK_STD` 상위 메뉴)
- 영향 범위: 메뉴 트리에 노드 1개 추가. 역할 권한은 등록 메뉴·품목 메뉴의 조회/엑셀 권한을 이어받음. 수정·복사·삭제 권한은 등록 메뉴 권한을 그대로 따름(코드 변경 없음).
- 실행: `v_tenant_id`를 승인된 테넌트로 지정 후 실행. 재실행해도 기존 노드·권한은 유지(`ON CONFLICT DO NOTHING`).
- 롤백: `20261207_002_rollback.sql` (현황 메뉴 노드와 권한만 삭제).
- DB MCP: 이 작업에서는 읽기 전용 MCP로 실제 DB를 조회하지 않았고(스키마 이력 `20261111_003`을 근거로 작성), 실제 적용·실행 검증은 하지 않음.
