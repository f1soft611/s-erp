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
| 2026-12-08 09:01 | `backend/DATABASE/20261202/20261202_001_seed_history_common_codes.sql` | s-erp_central_dev | db1aae893ec7 | hmkim |
| 2026-12-08 09:01 | `backend/DATABASE/20261202/20261202_002_seed_change_doc_types_purchase_quality_master.sql` | s-erp_central_dev | e903a09a2da1 | hmkim |
| 2026-12-08 09:01 | `backend/DATABASE/20261202/20261202_005_seed_change_doc_type_employee.sql` | s-erp_central_dev | e4d7a17c6efb | hmkim |
| 2026-12-08 09:01 | `backend/DATABASE/20261202/20261202_007_seed_change_doc_types_customer_warehouse_department.sql` | s-erp_central_dev | 6d81acde8c60 | hmkim |
| 2026-12-08 09:01 | `backend/DATABASE/20261203/20261203_001_seed_sales_history_doc_types.sql` | s-erp_central_dev | a63aca44c3cf | hmkim |
| 2026-12-08 09:01 | `backend/DATABASE/20261203/20261203_010_add_sales_destination_history_code.sql` | s-erp_central_dev | 8922b1871154 | hmkim |
| 2026-12-08 09:01 | `backend/DATABASE/20261202/20261202_010_seed_history_doc_type_hierarchy.sql` | s-erp_central_dev | 03d5abc0f8cd | hmkim |
| 2026-12-08 09:01 | `backend/DATABASE/20261203/20261203_004_create_work_standard_schema.sql` | s-erp_central_dev | ebab57977f81 | hmkim |
| 2026-12-08 09:01 | `db/migrations/20261208_0900_seed_work_standard_common_codes.sql` | s-erp_central_dev | b94890137790 | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261203/20261203_006_extend_work_standard_formula_and_number.sql` | s-erp_central_dev | b4a941dba8e2 | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261203/20261203_007_allow_duplicate_work_standard_input_order.sql` | s-erp_central_dev | e2de69ea5a1f | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261204/20261204_001_add_common_code_group_lock.sql` | s-erp_central_dev | c707d12eb924 | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261204/20261204_002_seed_sales_line_status_codes.sql` | s-erp_central_dev | 79b3005a54bc | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261204/20261204_003_backfill_sales_order_line_status.sql` | s-erp_central_dev | 54aba50ea144 | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261204/20261204_004_add_work_standard_revision_columns.sql` | s-erp_central_dev | 855da1897cd0 | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261204/20261204_008_create_work_standard_process_input.sql` | s-erp_central_dev | 3cf5cff8fed6 | hmkim |
| 2026-12-08 09:02 | `db/migrations/20261208_0901_seed_work_standard_bom_type.sql` | s-erp_central_dev | de8a4b7089e7 | hmkim |
| 2026-12-08 09:02 | `db/migrations/20261208_0903_seed_work_standard_status_menu.sql` | s-erp_central_dev | 906d26816799 | hmkim |
| 2026-12-08 09:02 | `db/migrations/20261208_0902_seed_work_standard_sub_bom_type.sql` | s-erp_central_dev | 99c1c86fa26f | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261207/20261207_005_add_work_standard_set_product_bom.sql` | s-erp_central_dev | ff8e9bc478c4 | hmkim |
| 2026-12-08 09:02 | `backend/DATABASE/20261204/20261204_009_seed_warehouse_location_history_code.sql` | s-erp_central_dev | 9a2cbf77a25d | hmkim |
| 2026-12-08 09:02 | `db/migrations/20261205_1102_seed_stock_opening_history_code.sql` | s-erp_central_dev | c3c5068c062a | hmkim |
| 2026-12-08 09:07 | `db/migrations/20261208_1000_link_history_doc_type_parents.sql` | s-erp_central_dev | 9116445d83a3 | hmkim |
| 2026-12-08 09:08 | `db/migrations/20261208_1001_add_history_module_hr.sql` | s-erp_central_dev | 356bd8c2b862 | hmkim |
