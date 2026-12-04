# 20261202_004 재고 테이블 이름 변경 이력

- 날짜: 2026-12-02 (적용 2026-12-03)
- 사유: 재고는 구매뿐 아니라 생산·영업까지 쓰는 공통 업무라 모듈 접두어 `purchase`를 뺀다(사용자 지시).
- 스크립트: `20261202_004_rename_stock_tables.sql` / 롤백 `20261202_004_rollback_rename_stock_tables.sql`
- 선행: 20261202_003

## 변경 내용
| 변경 전 | 변경 후 |
|---|---|
| `tb_purchase_stock_ledger` / `purchase_stock_ledger_id` | `tb_stock_ledger` / `stock_ledger_id` |
| `tb_purchase_stock_onhand` / `purchase_stock_onhand_id` | `tb_stock_onhand` / `stock_onhand_id` |
| `tb_purchase_stock_monthly` / `purchase_stock_monthly_id` | `tb_stock_monthly` / `stock_monthly_id` |
| 제약·인덱스·시퀀스 `*_purchase_stock_*` | `*_stock_*` (예: `pk_stock_ledger`, `uq_stock_onhand_stock_key`, `tb_stock_ledger_stock_ledger_id_seq`) |

- 지침에 따라 새 테이블 복사가 아니라 `RENAME`으로 바꿨고, 변경 전후 건수를 대조했다(세 테이블 모두 0건 = 0건).
- PostgreSQL 18은 NOT NULL도 이름 있는 제약(`tb_…_not_null`)이라 함께 바꾼다. 이전 버전에서는 해당 처리가 건너뛰어진다.

## 영향 범위
- 아직 이 테이블을 쓰는 코드가 없어 업무 동작 변화는 없다.

## 적용 이력
| 일시 | DB | 결과 |
|---|---|---|
| 2026-12-03 | s-erp_central_dev (로컬 개발) | 적용 → 롤백 스크립트 시험(원복 확인) → 재적용. 남은 `purchase_stock` 이름 0, 제약 61개 유지 |

## 롤백
롤백 스크립트로 이름만 원래대로 되돌린다(데이터 유지). 실제로 시험해서 원복을 확인했다.
