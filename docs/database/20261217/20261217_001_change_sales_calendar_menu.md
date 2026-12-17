# 20261217_001 영업 종합캘린더 메뉴 seed 변경 이력

| 항목 | 내용 |
| --- | --- |
| 날짜 | 2026-12-17 |
| 유형 | 데이터 seed (스키마 변경 없음) |
| 스크립트 | `20261217_001_seed_sales_calendar_menu.sql` |
| 롤백 | `20261217_001_seed_sales_calendar_menu_rollback.sql` (롤백 가능: 권한 행 → 메뉴 행 순서로 삭제) |
| 적용 대상 테이블 | `tb_menu`, `tb_role_menu_permission` |
| 적용 상태 | **미적용** — 중앙 DB는 오너가 직접 적용한다. 적용 전에는 메뉴가 보이지 않는다(화면 코드는 `/sales/calendar`로 접근 가능). |

## 변경 내용
- `tb_menu`에 `SALES_CALENDAR`(영업 종합캘린더, `/sales/calendar`)를 영업관리 모듈 최상위로 추가한다. `parent_menu_id` NULL, `sort_order` -1(기존 최상위 `SALES_MASTER`=0 보다 앞).
- `SALES_DELIVERY_PLAN_STATUS`의 역할·권한 행을 `tb_role_menu_permission`에 복제한다.
- 테넌트마다 `SALES_DELIVERY_PLAN_STATUS`가 있는 곳에만 추가된다(없으면 선행 점검에서 중단).

## 사전 확인(읽기 전용 MCP, 2026-12-17)
- `tb_menu` 유니크: `(tenant_id, menu_code)` → `ON CONFLICT` 재실행 안전.
- `sort_order` 범위 제약 없음(음수 허용). 기존 최상위: SALES_MASTER 0, SALES_QUOTATION 1, ORDER_MNG 2, SALES_DELIVERY 3, SALES_REVENUE 4.
- `SALES_CALENDAR`는 아직 없음. 복제 기준(menu_id 37): role 1·5 = permission 1,5 / role 3 = permission 1~5.
- 화면은 조회 전용이다. 복제된 CREATE/UPDATE/DELETE 권한은 이 화면에서 쓰이지 않는다.

## 영향 범위
- 영업관리 메뉴 맨 위에 항목이 추가된다. 기존 메뉴·권한 행은 변경하지 않는다.
- 롤백 시 `SALES_CALENDAR` 메뉴와 그 권한 행만 삭제된다.

## 스키마 문서
- 테이블·컬럼 변경이 없어 `docs/database/db-schema.md`는 갱신하지 않는다.
