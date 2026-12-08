# 2026-12-08 수주 헤더 부가세구분·부가세포함 컬럼 추가

이력 번호 ↔ db/migrations 번호: `20261208_004` ↔ `db/migrations/20261208_1103_sales_order_add_tax_type_vat_included.sql` (롤백 `20261208_1103_sales_order_add_tax_type_vat_included_rollback.sql`). 이력 번호(_001.._005)는 날짜 폴더 안 순번이고 마이그레이션 번호(1100..1104)는 `db/migrations` 실행 순번이며 서로 다른 체계다. 이 건은 5건 중 4번째이며 대상은 부가세구분·부가세포함 컬럼이다.

적용 순서: 1100 → 1101 → 1102 → 1103 → 1104 (이력 번호 001 → 002 → 003 → 004 → 005). 백엔드는 1101~1104 적용 전에 배포하지 않는다(수주·납품 매퍼가 신규 컬럼을 SELECT). 전체 절차·확인 쿼리는 [20261208_000_apply_guide.md](20261208_000_apply_guide.md).

## 변경 내용 및 대상

- `tb_sales_order_hd.tax_type varchar(20) NOT NULL DEFAULT 'TAXABLE'`: 부가세구분. 공통코드 `SALES_TAX_TYPE`의 `item_code`(TAXABLE 과세, ZERO_RATED 영세, EXEMPT 면세).
- `tb_sales_order_hd.vat_included_at char(1) NOT NULL DEFAULT 'N'`: 부가세 포함 여부. `CHECK (vat_included_at IN ('Y','N'))`(제약명 `ck_sales_order_hd_vat_included_at`).
- 영세·면세에서 포함 불가, 공통코드 유효성은 서비스(`SalesOrderServiceImpl`)에서 검증한다. 컬럼 코멘트를 함께 등록한다.
- 기본값이 기존 계산(과세·10% 미포함)과 같으므로 기존 수주의 금액은 변하지 않는다.
- 근거: 견적·수주 보완 상세사양서 5절(docs/spec/20261208/20261208_001_견적수주_보완_상세사양서.md)

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다. 오너 확인 후 적용한다. `ADD COLUMN IF NOT EXISTS`라 재실행해도 안전하다.
- 새 백엔드는 두 컬럼을 INSERT/UPDATE/SELECT하므로 적용 전에 배포하면 수주 저장·조회가 실패한다. 공통코드 seed `20261208_005`도 함께 적용한다(미적용 시 모든 수주 저장이 400).
- 읽기 전용 MCP `describe_table(tb_sales_order_hd)`로 현재 두 컬럼이 없음을 확인했다(19개 컬럼, 마지막 `billing_customer_id`).
- 데이터 변경 없음(기존 행은 기본값으로 채워진다).

## 롤백

`20261208_004_rollback.sql`: `tax_type <> 'TAXABLE'` 또는 `vat_included_at <> 'N'`인 행이 있으면 예외로 중단하고, 없으면 CHECK 제약과 두 컬럼을 삭제한다. 업무 사용 후에는 롤백하지 않는다.
