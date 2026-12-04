# 공정별 불량등록 메뉴 추가

- 날짜: 2026-12-04
- 대상: `tb_menu`(신규 `PR_PROCESS_DEFECT`), `tb_menu_permission`
- 내용: 생산관리(`PRODUCTION`) > 기준정보(`PR_MASTER`) 산하에 "공정별 불량등록"(`/pr/master/process-defect`) 메뉴를 추가한다. 기존 MES의 불량코드등록(WPR110)·공정별 불량코드설정(WPR107)을 합친 화면 하나에 대응하므로 메뉴도 하나만 추가한다.
- 영향: 신규 메뉴 추가뿐, 기존 메뉴·권한에 영향 없음.
- 스크립트: [20261204_004_seed_process_defect_menu.sql](20261204_004_seed_process_defect_menu.sql)
- 롤백: [20261204_004_rollback_process_defect_menu.sql](20261204_004_rollback_process_defect_menu.sql) — `use_at='N'`으로 비활성화한다.
- 확인 범위: 읽기 전용 MCP로 기존 `PR_MASTER` 메뉴·모듈 존재를 확인했다. 실제 DB에는 적용하지 않았다.
