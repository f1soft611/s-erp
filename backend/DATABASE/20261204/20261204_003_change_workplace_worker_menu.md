# 작업장별 작업자등록 메뉴 추가

- 날짜: 2026-12-04
- 대상: `tb_menu`(신규 `PR_WORKPLACE_WORKER`), `tb_menu_permission`
- 내용: 생산관리(`PRODUCTION`) > 기준정보(`PR_MASTER`) 산하에 "작업장별 작업자등록"(`/pr/master/workplace-worker`) 메뉴를 추가한다. 기존 `PR_PROCESS`(공정관리) 메뉴 등록과 같은 패턴.
- 영향: 신규 메뉴 추가뿐, 기존 메뉴·권한에 영향 없음. 권한 부여는 등록 후 관리자 화면에서 한다.
- 스크립트: [20261204_003_seed_workplace_worker_menu.sql](20261204_003_seed_workplace_worker_menu.sql)
- 롤백: [20261204_003_rollback_workplace_worker_menu.sql](20261204_003_rollback_workplace_worker_menu.sql) — 메뉴를 삭제하지 않고 `use_at='N'`으로 비활성화한다.
- 확인 범위: 읽기 전용 MCP로 기존 `PR_MASTER` 메뉴·모듈 존재를 확인했다. 실제 DB에는 적용하지 않았다.
