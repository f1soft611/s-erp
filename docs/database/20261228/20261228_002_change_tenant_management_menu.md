# 테넌트관리 메뉴 seed

- 날짜: 2026-12-28
- 상태: **미적용** (오너 적용)
- 내용: 환경설정 > 플랫폼 관리 > 테넌트관리 메뉴와 권한 추가
- 대상: `tb_menu`, `tb_menu_permission`, `tb_role_menu_permission` (스키마 변경 없음)
- 영향 범위: 플랫폼 관리자 역할만
- 적용본: `db/migrations/20261228_1500_seed_tenant_management_menu.sql`
- 롤백: 가능 (`20261228_002_rollback.sql`)
