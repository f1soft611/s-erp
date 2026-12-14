# 20261210_001 생산지시등록 스키마 변경 이력

- 날짜: 2026-12-10
- 작업: [생산지시등록 상세사양서](../../../docs/spec/20261210/20261210_001_생산지시등록_상세사양서.md)
- 스크립트:
  - `20261210_1600_work_standard_formula_add_content_weight.sql` / 롤백 `20261210_1600_..._rollback.sql`
  - `20261210_1601_create_production_order_tables.sql` / 롤백 `20261210_1601_..._rollback.sql`
  - `20261210_1602_seed_production_order_menu.sql` / 롤백 `20261210_1602_..._rollback.sql`
- 선행: `tb_tenant`, `tb_material_info`, `tb_sales_order_hd/dt`, `tb_customer_info`, 기존 생산관리(PRODUCTION) 모듈 메뉴 `PR_MASTER`/`PR_PROCESS`

## 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_co_work_standard_formula_dt` | 컬럼 추가 `content_weight numeric NULL`(1판 기준 원료 투입중량, 단위는 같은 행 `unit`). 기존 데이터 전부 NULL |
| `tb_production_package_dt` | 신규. 포장계획(완제품, EA), 문서번호 `PP`. 수주참조/직접선택 두 출처(CHECK로 NULL 조합 검증) |
| `tb_production_batch_dt` | 신규. 배합(공정)계획/배치(품군, 판 단위), 문서번호 `PB` |
| `tb_production_package_batch_link_dt` | 신규. 포장계획↔배치 M:N 연결(생성·삭제만) |
| `tb_production_batch_material_dt` | 신규. 원자재 계량계획(배치 기준), 작업표준서 `formula_dt` 스냅샷 |
| `tb_production_package_material_dt` | 신규. 포장재 소요량(포장계획 기준), 작업표준서 `sub_material_dt` 스냅샷 |
| `tb_menu` / `tb_role_menu_permission` | 생산관리 모듈에 "생산지시관리"(`PR_ORDER`) 그룹·"생산지시등록"(`PR_ORDER_CREATE`) 추가, 권한은 `PR_PROCESS` 복제 |

- 공통 규칙
  - 신규 5테이블 감사 컬럼은 `created_by/updated_by varchar(100)`(로그인 ID), `created_at timestamp NOT NULL DEFAULT now()`, `updated_at timestamp NULL` — `tb_purchase_order_hd`/`tb_purchase_stock_*`와 동일 계열
  - PK는 `bigserial`, 품목 FK는 모두 `(material_id, tenant_id)` 복합
  - hd(헤더) 테이블 없음 — 포장계획·배치 각각 독립 문서번호. 배합(공정)계획의 영문 식별자는 기존 공정 마스터(`tb_process`)·작업표준서 `process_dt`와 겹치지 않도록 "batch"로 명명(화면 용어는 "공정계획" 그대로)

## 영향 범위

- `tb_co_work_standard_formula_dt`는 컬럼 추가만(NULL 허용), 기존 작업표준서 조회·저장·화면 동작에 영향 없음.
- 생산지시 5테이블은 전부 신규, 기존 테이블·데이터 변경 없음.
- 메뉴 seed는 INSERT/권한 복제만(`ON CONFLICT DO NOTHING`로 재실행 안전), 기존 메뉴 변경 없음.

## 적용 이력

| 일시 | DB | 결과 |
|---|---|---|
| 2026-12-10 | s-erp_central_dev (오너 직접 실행) | 적용 완료. MCP로 `content_weight` 컬럼, 5개 테이블, `PR_ORDER`/`PR_ORDER_CREATE` 메뉴(menu_id 96/97, module_id 6) 및 권한(role 1·3 × permission 1~5) 생성 확인 |

## 롤백

세 스크립트 모두 데이터가 비어 있는 상태(적용 직후 기준)에서는 안전하게 되돌릴 수 있다. 업무 데이터가 쌓인 뒤에는 롤백 전 영향 범위를 다시 검토한다. 적용 역순으로 실행: `20261210_1602` → `20261210_1601` → `20261210_1600`.
