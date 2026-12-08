# 2026-12-08 견적 상세 단가 필수 해제

이력 번호 ↔ db/migrations 번호: `20261208_001` ↔ `db/migrations/20261208_1100_sales_quotation_unit_price_optional.sql` (롤백 `20261208_1100_sales_quotation_unit_price_optional_rollback.sql`). 이력 번호(_001.._005)는 날짜 폴더 안 순번이고 마이그레이션 번호(1100..1104)는 `db/migrations` 실행 순번이며 서로 다른 체계다. 이 건은 5건 중 1번째이며 대상은 견적 상세 단가 NOT NULL 해제이다.

적용 순서: 1100 → 1101 → 1102 → 1103 → 1104 (이력 번호 001 → 002 → 003 → 004 → 005). 백엔드는 1101~1104 적용 전에 배포하지 않는다(수주·납품 매퍼가 신규 컬럼을 SELECT). 전체 절차·확인 쿼리는 [20261208_000_apply_guide.md](20261208_000_apply_guide.md).

## 변경 내용 및 대상

- `tb_sales_quotation_dt.unit_price`: `NOT NULL`을 해제해 NULL을 허용한다. `CHECK (unit_price >= 0)`은 그대로 두며 NULL은 통과한다.
- 단가가 없는 견적 행은 단가를 NULL로 저장하고 견적금액(`line_amt`)은 0으로 저장한다. 공급가·부가세·총액은 `line_amt` 합이므로 0으로 합산된다.
- 수주 상세 단가(`tb_sales_order_dt`)는 변경하지 않는다.
- 근거: [견적·수주 보완 상세사양서 1절](../../spec/20261208/20261208_001_견적수주_보완_상세사양서.md)

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다. 오너 확인 후 `db/migrations/20261208_1100_sales_quotation_unit_price_optional.sql`로 적용한다. 새 백엔드는 단가 없는 견적을 NULL로 저장하므로 적용 전에 배포하면 해당 저장이 실패한다.
- 읽기 전용 MCP로 현재 `unit_price`가 `is_nullable = NO`임을 확인했다.
- 기존 행은 모두 단가가 있어 데이터 변경은 없다.

## 롤백

`20261208_001_rollback.sql`: 단가 NULL 행이 있으면 예외로 중단하고, 없으면 `SET NOT NULL`로 되돌린다.
