# 업무 변경 이력 스키마 변경

- 날짜/작업: 2026-12-01 / 005 (시스템 이력관리 2단계, 업무 변경 이력).
- 근거: `docs/spec/20261201/20261201_003_업무변경이력_상세사양서.md` 1절. 대상 DB는 `s-erp_central`.
- 대상: 신규 `tb_system_change_history`. 기존 테이블 구조 변경 없음.
- 변경:
  - `tb_system_change_history`: `change_history_id`(identity PK), `tenant_id`(NOT NULL, FK 없음), `module_cd`, `doc_type`, `doc_id`(NOT NULL), `doc_no`, `action_cd`(`CREATE`/`UPDATE`/`DELETE`, CHECK), `before_snapshot`/`after_snapshot`(JSONB), `changed_by`(로그인 코드), `changed_at`(기본 `CURRENT_TIMESTAMP`).
  - 스냅샷 CHECK: CREATE는 `after_snapshot` 필수, DELETE는 `before_snapshot` 필수, UPDATE는 둘 다 필수.
  - 인덱스: `(tenant_id, changed_at DESC)`, `(tenant_id, doc_type, doc_id, changed_at DESC)`.
- 영향:
  - 추가만 하는 테이블이며 수정·삭제 쿼리는 없다. 이력 보존을 위해 tenant/계정/문서 FK를 두지 않는다.
  - 모든 업무 모듈이 이 한 테이블을 공유한다. 보관 기간·파티셔닝은 이번 범위 밖이다.
- 적용: 실제 DB 미적용. 읽기 전용 MCP `list_tables`(`tb_system_change_history` 없음), `describe_table`(`tb_system_policy_history`, `tb_system_access_log`, `tb_sales_order_hd`, `tb_login_account`, `tb_user`)만 사용했고 테넌트 데이터 행은 조회하지 않았다.
- 롤백: `20261201_005_rollback_system_change_history.sql`. 이력 행이 있으면 중단하며 데이터를 조용히 삭제하지 않는다.
- 사본: `docs/database/20261201`과 `backend/DATABASE/20261201`의 005 파일을 동일하게 유지한다.
