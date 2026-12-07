# 적용 기록 (s-erp_central_dev)

`scripts/apply-migration.sh <file> --confirmed`가 성공하면 한 줄을 자동으로 추가한다. 손으로 고치지 않는다.
이 표 이전에 적용된 스크립트는 [README](README.md)의 "기존 스크립트" 절과 각 변경 이력(`*_change_*.md`)의 상태 줄을 본다.

| 적용 시각 | 파일 | DB | sha256(앞 12자) | 적용자 |
|---|---|---|---|---|
| 2026-12-05 11:29 | `db/migrations/20261205_1100_create_stock_opening.sql` | s-erp_central_dev | 5e537b36cc74 | hmkim |
| 2026-12-05 12:31 | `db/migrations/20261205_1101_seed_stock_opening_menu.sql` | s-erp_central_dev | c36e47a1450b | hmkim |
| 2026-12-05 12:31 | `db/migrations/20261205_1102_seed_stock_opening_history_code.sql` | s-erp_central_dev | c3c5068c062a | hmkim |
| 2026-12-05 13:13 | `db/migrations/20261205_1200_alter_outbound_stock_link.sql` | s-erp_central_dev | 55a093b1a88d | hmkim |
| 2026-12-05 15:05 | `db/migrations/20261205_1300_correct_stock_by_opening_dev_data.sql` | s-erp_central_dev | 56c70feef348 | hmkim |
| 2026-12-05 15:49 | `db/migrations/20261205_1400_seed_stock_status_menu.sql` | s-erp_central_dev | b976fa6da52e | hmkim |
| 2026-12-07 17:50 | `db/migrations/20261207_1500_create_stock_closing.sql` | s-erp_central_dev | 08badf6ef26a | hmkim |
| 2026-12-07 17:50 | `db/migrations/20261207_1501_seed_stock_closing_menu.sql` | s-erp_central_dev | b5e8a35cd0ee | hmkim |
| 2026-12-07 19:05 | `db/migrations/20261207_1600_sync_lot_dates_from_receipt.sql` | s-erp_central_dev | 45d628ff7f8c | hmkim |
