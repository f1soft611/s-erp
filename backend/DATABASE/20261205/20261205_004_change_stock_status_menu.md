# 20261205_004 재고현황 메뉴·권한 변경 이력

- 일자: 2026-12-05
- 근거: [상세사양서 2절](../../spec/20261205/20261205_003_재고현황_상세사양서.md)
- 상태: **적용됨**(2026-12-05 15:49, `s-erp_central_dev`, APPLIED.md). MCP 확인: 재고현황 메뉴 1행(tenant 1, 정렬 30), 권한 행 4개 = 기초재고현황과 동일

| 이력 폴더 파일 | `db/migrations` 파일 | 롤백 |
|---|---|---|
| `20261205_004_seed_stock_status_menu.sql` | `20261205_1400_seed_stock_status_menu.sql` | `20261205_004_rollback_stock_status_menu.sql` |

- 변경: `tb_menu`에 `MATERIALS_STOCK_STATUS`(재고현황, `/materials/stock/onhand-status`, 정렬 30) 추가, `tb_role_menu_permission`에 기초재고현황의 READ·EXCEL 행 복제. 스키마 변경 없음.
- 영향: 화면 코드가 없는 상태에서 먼저 적용하면 메뉴만 보이므로 화면 반영 후 적용한다. 롤백은 메뉴·권한 행 삭제.
