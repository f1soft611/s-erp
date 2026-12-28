# 20261228_001 일정 테이블과 전사일정 등록 권한

- 날짜: 2026-12-28
- 내용: `tb_groupware_schedule_hd`, `tb_groupware_schedule_share_dt` 신규. 권한 `SCHEDULE_COMPANY` 추가, `GW_OVERVIEW` 메뉴에 연결
- 대상/영향: 나의 담당업무 일정 위젯, 메뉴관리 권한 열. 기존 데이터 변경 없음(역할 부여 없음)
- 상태: **미적용**(중앙 DB 오너 적용 대기)
- 롤백: `20261228_001_rollback.sql`(일정·권한 부여 삭제)
- MCP 확인(2026-12-28, 읽기 전용): 일정 테이블 없음, `GW_OVERVIEW` 메뉴 있음(권한 연결 없음)
