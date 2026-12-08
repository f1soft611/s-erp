# 2026-12-08 수주 부가세구분 공통코드 seed

이력 번호 ↔ db/migrations 번호: `20261208_005` ↔ `db/migrations/20261208_1104_seed_sales_tax_type_codes.sql` (롤백 `20261208_1104_seed_sales_tax_type_codes_rollback.sql`). 이력 번호(_001.._005)는 날짜 폴더 안 순번이고 마이그레이션 번호(1100..1104)는 `db/migrations` 실행 순번이며 서로 다른 체계다. 이 건은 5건 중 5번째이며 대상은 부가세구분 공통코드 seed이다.

적용 순서: 1100 → 1101 → 1102 → 1103 → 1104 (이력 번호 001 → 002 → 003 → 004 → 005). 백엔드는 1101~1104 적용 전에 배포하지 않는다(수주·납품 매퍼가 신규 컬럼을 SELECT). 전체 절차·확인 쿼리는 [20261208_000_apply_guide.md](20261208_000_apply_guide.md).

## 변경 내용 및 대상

테넌트별 공통코드(`tb_common_code_group`, `tb_common_code_item`)에 그룹을 추가한다. 패턴은 `20261208_003`(멱등, `ON CONFLICT DO NOTHING`)을 따른다.

| 그룹 | 그룹명 | 그룹 sort | 항목(코드 이름, sort) |
|---|---|---|---|
| `SALES_TAX_TYPE` | 부가세구분 | 310 | TAXABLE 과세(10), ZERO_RATED 영세(20), EXEMPT 면세(30) |

- 값은 구매 발주 `PURCHASE_TAX_TYPE`과 같되 모듈 접두어를 맞춰 신규로 둔다. 그룹 sort 310은 읽기 전용 MCP로 확인한 기존 값(0, 260, 270, 280~283 등)과 `20261208_003`의 290/300과 겹치지 않는다.
- 그룹·항목의 `group_dc`/`item_dc`에 `sales-tax-type-seed:20261208-1104` 표식을 남겨 롤백이 seed가 넣은 행만 삭제하도록 한다.
- 충돌 가드: 기존 그룹이 비활성이거나 부모가 있으면, 기존 항목의 이름이 다르거나 미사용이면 예외로 중단한다(기존 값은 갱신하지 않는다).
- `db/migrations/20261208_1104_seed_sales_tax_type_codes.sql`은 개발 DB(테넌트 1) 실행용 사본이며 테넌트를 `'1'::bigint`로 고정한다. 이 폴더의 원본은 psql 변수 `target_tenant_id`를 쓴다.

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다.
- 읽기 전용 MCP로 `SALES_TAX_TYPE` 그룹이 아직 없음을 확인했다(판매 그룹은 `SALES_LINE_STATUS`, `SALES_ORDER_STATUS`, `SALES_DELIVERY_METHOD`만 존재).
- 이후 오너가 항목을 추가해도 seed 재실행은 그 항목을 건드리지 않는다.

## 롤백

`20261208_005_rollback.sql`: `tax_type <> 'TAXABLE'`인 수주가 있으면 중단한다. 없으면 표식이 같은 seed 항목만 삭제하고, 그룹은 seed가 만들었고 항목이 남지 않았을 때만 삭제한다. 오너가 추가한 항목이 있으면 그룹은 남는다.
