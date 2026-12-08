# 2026-12-08 수주 접수방법·수주구분 공통코드 seed

이력 번호 ↔ db/migrations 번호: `20261208_003` ↔ `db/migrations/20261208_1102_seed_sales_order_receipt_order_type_codes.sql` (롤백 `20261208_1102_seed_sales_order_receipt_order_type_codes_rollback.sql`). 이력 번호(_001.._005)는 날짜 폴더 안 순번이고 마이그레이션 번호(1100..1104)는 `db/migrations` 실행 순번이며 서로 다른 체계다. 이 건은 5건 중 3번째이며 대상은 접수방법·수주구분 공통코드 seed이다.

적용 순서: 1100 → 1101 → 1102 → 1103 → 1104 (이력 번호 001 → 002 → 003 → 004 → 005). 백엔드는 1101~1104 적용 전에 배포하지 않는다(수주·납품 매퍼가 신규 컬럼을 SELECT). 전체 절차·확인 쿼리는 [20261208_000_apply_guide.md](20261208_000_apply_guide.md).

## 변경 내용 및 대상

테넌트별 공통코드(`tb_common_code_group`, `tb_common_code_item`)에 두 그룹을 추가한다. 패턴은 [20261117_015](../20261117/20261117_015_seed_sales_order_common_codes.sql)(멱등, `ON CONFLICT DO NOTHING`)를 따른다.

| 그룹 | 그룹명 | 그룹 sort | 항목(코드 이름, sort) |
|---|---|---|---|
| `SALES_RECEIPT_METHOD` | 접수방법 | 290 | EMAIL 이메일(10), FAX 팩스(20), PHONE 전화(30), VISIT 방문(40), PO_DOC 발주서(50), ETC 기타(60) |
| `SALES_ORDER_TYPE` | 수주구분 | 300 | NORMAL 일반(10), SAMPLE 샘플(20), TRIAL 시생산(30), STOCK 재고생산(40), ETC 기타(50) |

- 코드 값은 제안값이며 오너 확인 후 적용한다. 그룹 sort 290/300은 기존 판매 그룹(0, 260, 270)과 겹치지 않고, 다른 모듈의 270~283과도 겹치지 않는다.
- 항목·그룹의 `item_dc`/`group_dc`에 `sales-order-code-seed:20261208-1102` 표식을 남겨, 롤백이 seed가 넣은 행만 삭제하도록 한다.
- 충돌 가드: 기존 그룹이 비활성이거나 부모가 있으면, 기존 항목의 이름이 다르거나 미사용이면 예외로 중단한다(기존 값은 갱신하지 않는다).
- `db/migrations/20261208_1102_seed_sales_order_receipt_order_type_codes.sql`은 개발 DB(테넌트 1) 실행용 사본이며 테넌트를 `'1'::bigint`로 고정한다. 이 폴더의 원본은 psql 변수 `target_tenant_id`를 쓴다.

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다.
- 읽기 전용 MCP로 두 그룹이 아직 없음을 확인했다(판매 그룹은 `SALES_LINE_STATUS`, `SALES_ORDER_STATUS`, `SALES_DELIVERY_METHOD`만 존재).
- 이후 오너가 항목을 추가해도 seed 재실행은 그 항목을 건드리지 않는다.

## 롤백

`20261208_003_rollback.sql`: 수주 헤더에 두 컬럼 값이 입력된 행이 있으면 중단한다. 없으면 표식이 같은 seed 항목만 삭제하고, 그룹은 seed가 만들었고 항목이 남지 않았을 때만 삭제한다. 오너가 추가한 항목이 있으면 그룹은 남는다.
