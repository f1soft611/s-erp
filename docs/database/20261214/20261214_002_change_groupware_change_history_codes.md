# 그룹웨어 변경 이력 공통코드 변경 이력

- 날짜: 2026-12-14 / 작업 번호: 002
- 변경 내용: `CHANGE_MODULE`에 `GROUPWARE`(그룹웨어), `CHANGE_DOC_TYPE`에 `APPROVAL_DOCUMENT`·`NOTICE`·`BOARD_ARCHIVE`·`WORKSPACE_POST` 추가(데이터 seed, 스키마 변경 없음).
- 적용 대상 테이블: `tb_common_code_item` (테넌트별 CHANGE_MODULE/CHANGE_DOC_TYPE 그룹)
- 영향 범위: 이력관리 화면의 모듈·문서 종류 필터, 그룹웨어 이력 표시명. 코드가 없어도 이력은 기록되며 표시명만 코드값으로 보인다.
- 롤백: `20261214_002_rollback.sql` (item_dc 표식 행만 삭제, 기록된 이력은 유지)
- 상태: **미적용**(오너가 확인 후 적용). 적용 순서는 코드 배포와 무관하다.
- 원본: `db/migrations/20261214_1100_seed_groupware_change_history_codes.sql`
