# 신규 생산관리 메뉴 역할 권한 부여

- 날짜: 2026-12-04
- 대상: `tb_role_menu_permission`(신규 행), 참조 `PR_WORKPLACE_WORKER`, `PR_PROCESS_DEFECT`, `PR_PROCESS`
- 내용: 메뉴 등록(20261204_003, 20261204_004)만으로는 메뉴에 권한을 쓸 수 있는 역할이 없어 실제 접근 시 404가 난다. 기존 공정관리(`PR_PROCESS`)에 이미 부여된 역할·권한 조합을 그대로 복제해 두 신규 메뉴에도 부여한다.
- 영향: 기존 `PR_PROCESS`에 READ/CREATE/UPDATE/DELETE 권한이 있던 모든 역할이 두 신규 메뉴에도 동일하게 접근할 수 있게 된다. 더 좁게 권한을 주고 싶으면 이 스크립트 대신 권한관리 화면에서 역할별로 조정한다.
- 스크립트: [20261204_007_seed_menu_role_permissions.sql](20261204_007_seed_menu_role_permissions.sql). 메뉴 seed(003, 004) 적용 후 실행한다.
- 롤백: [20261204_007_rollback_menu_role_permissions.sql](20261204_007_rollback_menu_role_permissions.sql) — 두 신규 메뉴의 권한만 제거하고 메뉴 자체나 `PR_PROCESS`의 권한은 그대로 둔다.
- 확인 범위: 읽기 전용 MCP로 `PR_PROCESS`에 역할 권한 10건이 있고(`PR_WORKPLACE_WORKER`/`PR_PROCESS_DEFECT`는 0건) 확인했다. 실제 DB에는 적용하지 않았다.
