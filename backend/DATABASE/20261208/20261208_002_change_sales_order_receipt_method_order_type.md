# 2026-12-08 수주 헤더 접수방법·수주구분 컬럼 추가

이력 번호 ↔ db/migrations 번호: `20261208_002` ↔ `db/migrations/20261208_1101_sales_order_add_receipt_method_order_type.sql` (롤백 `20261208_1101_sales_order_add_receipt_method_order_type_rollback.sql`). 이력 번호(_001.._005)는 날짜 폴더 안 순번이고 마이그레이션 번호(1100..1104)는 `db/migrations` 실행 순번이며 서로 다른 체계다. 이 건은 5건 중 2번째이며 대상은 접수방법·수주구분 컬럼이다.

적용 순서: 1100 → 1101 → 1102 → 1103 → 1104 (이력 번호 001 → 002 → 003 → 004 → 005). 백엔드는 1101~1104 적용 전에 배포하지 않는다(수주·납품 매퍼가 신규 컬럼을 SELECT). 전체 절차·확인 쿼리는 [20261208_000_apply_guide.md](20261208_000_apply_guide.md).

## 변경 내용 및 대상

- `tb_sales_order_hd.receipt_method varchar(30) NULL`: 접수방법. 공통코드 `SALES_RECEIPT_METHOD`의 `item_code`를 저장한다.
- `tb_sales_order_hd.order_type varchar(30) NULL`: 수주구분. 공통코드 `SALES_ORDER_TYPE`의 `item_code`를 저장한다.
- DB는 NULL을 허용한다. 필수 검증(비어 있으면 400)은 서비스·화면에서 하며, 기존 수주 행은 NULL로 남는다. 컬럼 코멘트를 함께 등록한다.
- 근거: [견적·수주 보완 상세사양서 2절](../../spec/20261208/20261208_001_견적수주_보완_상세사양서.md)

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다. 오너 확인 후 `db/migrations/20261208_1101_sales_order_add_receipt_method_order_type.sql`로 적용한다. `ADD COLUMN IF NOT EXISTS`라 재실행해도 안전하다.
- 새 백엔드는 두 컬럼을 INSERT/UPDATE하므로 적용 전에 배포하면 수주 저장이 실패한다. 공통코드 seed `20261208_003`도 함께 적용한다.
- 읽기 전용 MCP `describe_table(tb_sales_order_hd)`로 현재 두 컬럼이 없음을 확인했다(19개 컬럼, 마지막 `billing_customer_id`).
- 데이터 변경 없음.

## 롤백

`20261208_002_rollback.sql`: 두 컬럼에 값이 입력된 수주가 있으면 예외로 중단하고, 없으면 컬럼을 삭제한다. 업무 사용 후에는 롤백하지 않는다.
