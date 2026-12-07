# 20261202_003 재고 3단 테이블 생성 변경 이력

- 날짜: 2026-12-02
- 작업: [재고 3단 테이블 상세사양서](../../spec/20261202/20261202_015_재고3단테이블_상세사양서.md)
- 스크립트: `20261202_015_create_purchase_stock_schema.sql` / 롤백 `20261202_015_rollback_purchase_stock_schema.sql`
- 선행: 20261202_002(`tb_material_lot`), `tb_tenant`, `tb_warehouse`, `tb_material_info`

## 변경 내용
| 대상 | 변경 |
|---|---|
| `tb_purchase_stock_ledger` | 신규. 수불 이력(추가만). 입출 유형·부호 규칙 CHECK, 반대분개 자기참조 FK와 부분 UNIQUE |
| `tb_purchase_stock_onhand` | 신규. 현재고. UNIQUE 재고 단위 `(tenant_id, warehouse_id, location_code, material_id, lot_id)` |
| `tb_purchase_stock_monthly` | 신규. 년월별 재고. UNIQUE `(tenant_id, stock_month, 재고 단위)`, 기말 = 기초 + 입고 − 출고 CHECK, 마감 컬럼 |

- 공통 규칙
  - 수량 `numeric(19,6)`
  - `location_code varchar(50) NOT NULL DEFAULT ''`(WMS 미사용 시 빈 문자열)
  - 품목 FK `(material_id, tenant_id)`, LOT FK `(tenant_id, lot_id)`
  - 감사 컬럼 varchar(100)

## 영향 범위
- 기존 테이블과 데이터는 바꾸지 않는다.
- 재고 반영 서비스와 입고·출고 연결 전이라 업무 동작 변화는 없다.

## 적용 이력
| 일시 | DB | 결과 |
|---|---|---|
| 2026-12-02 | s-erp_central_dev (로컬 개발) | 결과는 결과 문서에 기록 |

## 롤백
롤백 스크립트는 세 테이블이 모두 비어 있을 때만 삭제한다. 데이터가 있으면 중단한다.
