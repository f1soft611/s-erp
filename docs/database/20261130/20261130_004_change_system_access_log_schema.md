# 시스템 접속 이력 스키마 변경

- 날짜/작업: 2026-11-30 / 004 (시스템 이력관리 1단계, 접속 이력).
- 근거: `docs/spec/20261130/20261130_015_시스템이력관리_접속이력_상세사양서.md` 1절. 대상 DB는 `s-erp_central`.
- 대상: 신규 `tb_system_access_log`. 메뉴 seed는 `tb_menu`, `tb_menu_permission`, `tb_role_menu_permission`(기존 `PLATFORM_ADMIN` 역할만). 기존 테이블 구조 변경 없음.
- 변경:
  - `tb_system_access_log`: `access_log_id`(identity PK), `tenant_id`(NOT NULL, FK 없음), `event_cd`(`LOGIN_OK`/`LOGIN_FAIL`/`LOGOUT`/`MENU_OPEN`, CHECK), `login_account_id`, `login_code`, `user_nm`, `menu_code`, `menu_nm`, `menu_url`, `fail_reason`(`ACCOUNT_LOCKED`/`INVALID_CREDENTIALS`, CHECK 없음), `ip`, `user_agent`, `occurred_at`(기본 `CURRENT_TIMESTAMP`).
  - 인덱스: `(tenant_id, occurred_at DESC)`, `(tenant_id, event_cd, occurred_at DESC)`.
  - 메뉴 `ST_SYSTEM_HISTORY`(`이력관리`, `/settings/system/history`)를 SETTINGS 모듈 `ST_SYSTEM` 하위 마지막 순서(`MAX+1`)로 등록한다. 메뉴 권한은 `READ`만 정의하고 `PLATFORM_ADMIN`에 `READ`만 부여한다. 다른 역할은 권한관리 화면에서 설정한다. 역할/계정은 생성하지 않는다.
- 영향:
  - 추가만 하는 테이블이며 수정·삭제 쿼리는 없다. 이력 보존을 위해 tenant/계정 FK를 두지 않는다.
  - 기존 시스템 정책 메뉴와 달리 PLATFORM_ADMIN 전용 제외 특례를 적용하지 않는다(권한관리 설정을 따른다).
  - 메뉴 seed는 `v_tenant_id := NULL`이라 승인된 대상 테넌트를 지정해야 실행된다. 재실행 시 기존 메뉴/권한을 보존하며 경로·부모·모듈 충돌 시 중단한다.
- 적용: 실제 DB 미적용. 읽기 전용 MCP `list_tables`(`tb_system_access_log` 없음 확인)와 `describe_table`(`tb_menu`, `tb_menu_permission`, `tb_role_menu_permission`, `tb_permission`), `query_readonly`(`tb_permission.permission_code`에 `READ` 존재 확인)만 사용했고 테넌트 데이터 행은 조회하지 않았다.
- 롤백:
  - 메뉴: `20261130_004_rollback_system_history_menu.sql`. PLATFORM_ADMIN 외 권한, 하위 메뉴, 즐겨찾기 참조가 있으면 중단한다.
  - 테이블: `20261130_004_rollback_system_access_log.sql`. 이력 행이 있으면 중단하며 데이터를 조용히 삭제하지 않는다.
- 사본: `docs/database/20261130`과 `backend/DATABASE/20261130`의 004 파일을 동일하게 유지한다.
