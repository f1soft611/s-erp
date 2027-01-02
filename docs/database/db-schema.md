# DB 스키마 상세 정리

### 문서번호 이니셜 롤백 백업 (2026-12-15, 개발 DB 적용 여부 미확인)

적용 시 `migration_20261215_doc_initial_backup`은 문서 종류 약어 시드가 변경한 항목 ID, 이전 약어, 시드 약어를 보관한다. 롤백은 이후 변경이 없을 때만 복원하고 테이블을 제거한다. SQL 실행 검증과 개발 DB 적용 상태는 미확인이다. [변경 이력](20261215/20261215_002_change_doc_number_initials.md).

### 작업표준서 (2026-12-03, 미적용)

[DDL](20261203/20261203_004_create_work_standard_schema.sql), [공통코드 seed](20261203/20261203_004_seed_work_standard_common_codes.sql), [변경 이력과 롤백 주의사항](20261203/20261203_004_change_work_standard_schema.md), [롤백](20261203/20261203_004_rollback.sql). [배합비 레거시 필드·번호·정수 제약 추가 변경](20261203/20261203_006_change_work_standard_formula_and_number.md), [추가 DDL](20261203/20261203_006_extend_work_standard_formula_and_number.sql), [추가 롤백](20261203/20261203_006_rollback.sql). [작업표준서 개정·번호·변경사유 변경](20261204/20261204_004_change_work_standard_revision_columns.md), [DDL](20261204/20261204_004_add_work_standard_revision_columns.sql), [롤백](20261204/20261204_004_rollback.sql).

기존 다섯 테이블 공통: `tenant_id bigint NOT NULL`은 `tb_tenant(tenant_id)` FK, `created_at`/`updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP`, `created_by`/`updated_by bigint NOT NULL` 감사 컬럼. 각 기본키는 `bigserial`; FK 삭제는 제한한다. 헤더의 `UNIQUE (work_standard_id, tenant_id)`를 대상으로 상세 `work_standard_id bigint NOT NULL`이 tenant 복합 FK를 참조하고, `sort_seq integer NOT NULL`; `(tenant_id, work_standard_id, sort_seq)` 유일 및 `(tenant_id, work_standard_id)` 인덱스. 단, `tb_co_work_standard_process_input_dt` 및 아래 준비 중인 변경구분 관계에는 적용하지 않는다.

2026-12-10: 읽기 전용 MCP에서 `tb_co_work_standard_formula_dt.content_weight numeric NULL` 확인. 제안된 음수·NaN CHECK와 DB 식별은 미확인이다. 기존 행을 임의 변환하지 않는다. 이미 컬럼이 있는 DB에 ADD COLUMN을 재실행하지 않는다. [변경 이력](20261210/20261210_012_change_work_standard_content_weight.md), [DDL](20261210/20261210_012_add_work_standard_content_weight.sql), [롤백](20261210/20261210_012_add_work_standard_content_weight_rollback.sql).

| 테이블 | 컬럼 및 제약 |
| --- | --- |
| `tb_co_work_standard_hd` | PK `work_standard_id`; `UNIQUE (work_standard_id, tenant_id)`; `material_id bigint NOT NULL`은 `tb_material_info(material_id, tenant_id)` FK, `(tenant_id, material_id, revision)` 유일(20261204_004); `revision smallint NOT NULL DEFAULT 1 CHECK (revision >= 1)`; `item_kind varchar(10) NOT NULL` (`group`, `child`, `single`); `group_material_id bigint NULL`은 `tb_material_info(material_id, tenant_id)` FK, `group_revision smallint NULL`, `material_type_code varchar(100) NULL`(미사용), `change_type_code varchar(100) NOT NULL`, `management_no text NOT NULL`, `UNIQUE (tenant_id, management_no)`, `work_standard_no text NOT NULL`, `UNIQUE (tenant_id, work_standard_no)`, `change_reason text NOT NULL DEFAULT ''`(20261204_004); `apply_start_dt date NOT NULL`, `apply_end_dt`, `established_dt`, `revised_dt date NULL`; `production_manager_id`, `researcher_id`, `sales_manager_id bigint NULL`은 `tb_user(user_id, tenant_id)` FK |
| `tb_co_work_standard_change_type_dt` (20261211_002, SQL 준비·현재 MCP 존재 확인) | `tenant_id bigint NOT NULL`, `work_standard_id bigint NOT NULL`, `change_type_code varchar(100) NOT NULL`, `created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP`, `created_by bigint NOT NULL`; 계획된 PK `(tenant_id, work_standard_id, change_type_code)` 및 FK `(work_standard_id, tenant_id)` → `tb_co_work_standard_hd(work_standard_id, tenant_id)`; 기존 헤더의 단일 코드·생성 감사를 백필, 헤더 값은 유지. 현재 컬럼은 MCP 확인, 업무 DB 제약·백필 실행은 미확인 |
| `tb_co_work_standard_process_dt` | PK `process_detail_id`; `process_map_id bigint NOT NULL`은 `tb_process_group_process(map_id, tenant_id)` FK; `description text NOT NULL`; `important boolean NOT NULL DEFAULT false`; `input_materials`, `place`, `equipment`, `container`, `method`, `filter_tool`, `filter_unit`, `item_name`, `box`, `remark text NOT NULL DEFAULT ''`; `temp_from`, `temp_to`, `temp_tol`, `duration_from`, `duration_to`, `duration_tol`, `rpm_from`, `rpm_to`, `rpm_tol`, `filter_value`, `area`, `qty`, `work_minutes numeric NOT NULL DEFAULT 0`; `qty` 및 `work_minutes` 정수 CHECK |
| `tb_co_work_standard_formula_dt` | PK `formula_detail_id`; `input_order varchar(100) NOT NULL` (작업표준서 내 중복 허용); `material_id bigint NOT NULL`은 `tb_material_info(material_id, tenant_id)` FK; `unit text NOT NULL` (선택 품목에서 채운 스냅샷, 조회는 품목 마스터 우선); `content_percent numeric NOT NULL DEFAULT 0 CHECK (0 <= content_percent AND content_percent <= 100)`; `content_weight numeric NULL`(1판 기준 이 원료의 투입중량, 단위는 같은 행 `unit`, 2026-12-10 `20261210_1600` 추가 — 생산지시 공정계획 소요량 계산용, NULL이면 계산 불가); `bom_type text NOT NULL DEFAULT ''`(활성 공통코드 `WORK_STANDARD_BOM_TYPE` 값 `PURCHASE`/`SEMI`만 저장); `consume_process text NOT NULL DEFAULT ''`, `valid_from`, `valid_to date NULL`은 2026-12-07부터 화면·API·쓰기 SQL에서 쓰지 않으며 컬럼과 기존 값은 보존; `material_dissolving boolean NOT NULL DEFAULT false`; `valid_from`, `valid_to date NULL`; 종료일은 시작일보다 빠를 수 없음 |
| `tb_co_work_standard_sub_material_dt` | PK `sub_material_detail_id`; `material_id bigint NOT NULL`은 `tb_material_info(material_id, tenant_id)` FK; `required_qty numeric NOT NULL CHECK (required_qty > 0)`; `consume_process`, `bom_type text NOT NULL DEFAULT ''`; `valid_from`, `valid_to date NULL` |
| `tb_co_work_standard_set_product_dt` | PK `set_product_detail_id`; `material_id bigint NOT NULL`은 `tb_material_info(material_id, tenant_id)` FK; `qty numeric NOT NULL CHECK (qty > 0)`; `consume_process`, `bom_type text NOT NULL DEFAULT ''`; `remark text NOT NULL DEFAULT ''` |
| `tb_co_work_standard_process_input_dt` | PK `process_input_id`; `work_standard_id bigint NOT NULL`; `process_detail_id`는 `tb_co_work_standard_process_dt(process_detail_id)` FK, `formula_detail_id`는 `tb_co_work_standard_formula_dt(formula_detail_id)` FK(둘 다 RESTRICT); `sort_seq integer NOT NULL CHECK (sort_seq >= 1)`; `UNIQUE (tenant_id, formula_detail_id)`(배합비 행은 한 공정에만 연결), `UNIQUE (tenant_id, process_detail_id, sort_seq)`; `(tenant_id, work_standard_id)` 인덱스(20261204_008). 공정 투입원료의 기준은 이 연결이다 |

참조 무결성을 위해 `tb_user(user_id, tenant_id)` 및 `tb_process_group_process(map_id, tenant_id)` 유일 인덱스를 추가한다. 이는 각 테이블의 전역 PK를 보조하는 tenant 복합 FK 대상이다. 인덱스 선행 존재 여부에 따라 롤백 시 이번 작업에서 생성한 인덱스만 제거한다.

참조 ID의 tenant 일치와 활성 상태는 서비스에서 검증한다. `WORK_STANDARD_CHANGE_TYPE`은 대상 tenant별 `NEW`(신규등록), `QUALITY_ANALYSIS_SPEC_CHANGE`(품질분석규격변경), `FORMULA_CHANGE`(배합변경), `PROCESS_CHANGE`(공정변경)를 추가한다. `WORK_STANDARD_BOM_TYPE`(작업표준서 BOM구분, [시드](20261207/20261207_001_seed_work_standard_bom_type.sql))은 대상 tenant별 `PURCHASE`(구매품, 10), `SEMI`(반제품, 20)를 추가하며 배합비 `bom_type`은 이 코드만 저장한다(2026-12-07, 미적용).

2026-12-11 `20261211_002` 변경구분 관계 및 `SUB_MATERIAL_CHANGE`/`SET_PRODUCT_CHANGE` seed SQL을 준비했다. **최신 읽기 전용 MCP에서는 관계와 두 활성 코드가 이미 존재함을 확인했으며, 에이전트가 업무 DB에 적용한 것은 아니다.** 전체 날짜별 적용 이력·백필·제약·롤백 실행은 미확인이다. SQL은 기존 항목과 정렬값을 보존하고 불일치 시 중단한다. 롤백은 다중·불일치 선택 또는 신규 코드 사용 시 중단한다. [변경 이력](20261211/20261211_002_change_work_standard_change_type.md), [전진 SQL](20261211/20261211_002_add_work_standard_change_type.sql), [롤백 SQL](20261211/20261211_002_rollback_work_standard_change_type.sql).

### 공정관리: tb_process_group / tb_process

| 테이블 | 주요 컬럼 | 설명 |
| --- | --- | --- |
| tb_process_group | group_id, tenant_id, name, description, inactive | 테넌트별 공정그룹 |
| tb_process | process_id, tenant_id, group_id, name, description, image, inactive | 그룹별 공정 및 PNG/JPEG 데이터 URL |
| tb_process | production_outsource, purchase_outsource, inspection, packing, stock_management, previous_stock_out, final_process, planned_equipment, actual_equipment_required | 공정별 선택 속성 |
| 공통 | created_at, updated_at | 생성·수정 시각 |

- `(tenant_id, group_id)` 복합 외래키로 다른 테넌트의 공정그룹 참조를 방지한다.
- 생성 및 롤백 이력은 `20261112/20261112_003_change_process_management_schema.md`를 참조한다.

### 생산지시등록: tb_production_* (2026-12-10, 적용)

생산관리(PRODUCTION) 모듈(기존 `/pr`)에 생산지시등록 화면용으로 추가. 헤더(hd) 테이블 없이 포장계획·배치 각각 독립 문서번호(`PP`/`PB`). 기존 공정 마스터(`tb_process`/`tb_process_group`)·작업표준서 `process_dt`와 영문 식별자가 겹치지 않도록 배합(공정)계획은 "batch"로 명명했다(화면 용어는 "공정계획" 그대로).

| 테이블 | 컬럼 및 제약 |
| --- | --- |
| `tb_production_package_dt` | 포장계획(완제품, EA). PK `production_package_id`(bigserial); `package_no varchar(30) NOT NULL`, `UNIQUE(tenant_id, package_no)`; `production_dt date NOT NULL`; `material_id bigint NOT NULL`은 `tb_material_info(material_id, tenant_id)` FK; `group_material_id bigint NULL`(품군, 저장 시 `material_id.parent_material_id` 복사)도 같은 FK; `source_type varchar(20) NOT NULL CHECK IN ('SALES_ORDER','DIRECT')`; `sales_order_id`→`tb_sales_order_hd(sales_order_id, tenant_id)`, `sales_order_detail_id`→`tb_sales_order_dt(sales_order_detail_id)`, 출처별 NULL 조합 CHECK; `customer_id`→`tb_customer_info(customer_id, tenant_id)`; `qty_ea numeric(19,4) NOT NULL CHECK > 0`; `delivery_dt date NULL`; `remark varchar(500)`; `use_at char(1) NOT NULL DEFAULT 'Y' CHECK IN ('Y','N')`; 감사 컬럼은 `created_by/updated_by varchar(100)`(로그인 ID), `created_at NOT NULL DEFAULT now()`, `updated_at NULL` |
| `tb_production_batch_dt` | 배합(공정)계획/배치(품군=반제품, 판/개수/중량 단위는 `qty_basis`). PK `production_batch_id`; `batch_no varchar(30) NOT NULL`, `UNIQUE(tenant_id, batch_no)`; `production_dt date NOT NULL`(배합일자); `weighing_dt date NOT NULL CHECK (weighing_dt <= production_dt)`(계량일자, 2026-12-15 추가, 기존 행은 `production_dt`로 백필); `group_material_id bigint NOT NULL`은 `tb_material_info(material_id, tenant_id)` FK; `batch_seq integer NOT NULL CHECK > 0`(같은 생성 작업 내 배치 순번); `batch_qty numeric(19,4) NOT NULL CHECK > 0`(2026-12-11 `plate_count`에서 이름 변경); `use_at char(1)` 동일 |
| `tb_production_package_batch_link_dt` | 포장계획↔배치 M:N 연결(한 포장계획이 여러 배치로 나뉘거나, 여러 포장계획이 배치 하나를 공유). PK `(production_package_id, production_batch_id)`; 각각 `tb_production_package_dt`/`tb_production_batch_dt` FK; `created_by/created_at`만(생성·삭제만, 수정 없음) |
| `tb_production_batch_material_dt` | 원자재 계량계획(배치 기준). PK `production_batch_material_id`; `production_batch_id`→`tb_production_batch_dt` FK; `material_id`→`tb_material_info(material_id, tenant_id)` FK; `bom_type varchar(20) DEFAULT ''`, `content_percent numeric(10,4) DEFAULT 0`(참고 표시), `content_weight numeric(19,4) NOT NULL CHECK > 0`, `planned_qty numeric(19,4) NOT NULL CHECK >= 0`(= `content_weight × plate_count` 스냅샷), `unit varchar(20)`, `input_order varchar(10)` — 작업표준서 `formula_dt` 값 복사 |
| `tb_production_package_material_dt` | 포장재 소요량(포장계획 기준). PK `production_package_material_id`; `production_package_id`→`tb_production_package_dt` FK; `material_id`→`tb_material_info(material_id, tenant_id)` FK; `bom_type varchar(20)`, `required_qty numeric(19,4) NOT NULL CHECK > 0`(작업표준서 `sub_material_dt.required_qty` 복사), `planned_qty numeric(19,4) NOT NULL CHECK >= 0`(= `required_qty × qty_ea` 스냅샷), `unit varchar(20)` |

메뉴: 기존 "공정관리"(`PR_MASTER`) 모듈 아래 "생산지시관리"(`PR_ORDER`) 그룹과 "생산지시등록"(`PR_ORDER_CREATE`, `/pr/order/create`) 추가, 권한은 `PR_PROCESS`(공정관리) 복제.

- 2026-12-10: 생산지시등록 신규 테이블 5개(`20261210_1601`)와 작업표준서 `content_weight` 컬럼(`20261210_1600`), 메뉴 seed(`20261210_1602`)를 정의하고 오너가 직접 적용했다(2026-12-10, s-erp_central_dev, MCP로 컬럼·테이블·메뉴·권한 재확인 완료). [db/migrations](../../db/migrations) 20261210_1600/1601/1602 및 각 rollback 참고.
- 2026-12-15: `tb_production_batch_dt.weighing_dt`(계량일자) 컬럼을 추가했다(생산지시현황 일자 수정 기능, 계량일자 ≤ 배합일자 ≤ 포장일자 제약). 오너가 직접 적용(s-erp_central_dev, MCP로 컬럼 재확인 완료). [db/migrations/20261215_1506_add_production_batch_weighing_dt.sql](../../db/migrations/20261215_1506_add_production_batch_weighing_dt.sql) 및 rollback, 변경 이력 [20261215_0001_change_add_production_batch_weighing_dt.md](20261215/20261215_0001_change_add_production_batch_weighing_dt.md) 참고.

### 1-1. tb_tenant

| 컬럼                         | 타입      | 설명                                     |
| ---------------------------- | --------- | ---------------------------------------- |
| tenant_id                    | bigint    | 테넌트 PK                                |
| tenant_code                  | varchar   | 테넌트 식별 코드 (예: TENANT_2133453253) |
| tenant_nm                    | varchar   | 테넌트명                                 |
| admin_email                  | varchar   | 관리자 이메일                            |
| admin_name                   | varchar   | 관리자 이름                              |
| business_registration_number | varchar   | 사업자등록번호                           |
| corporate_number             | varchar   | 법인번호                                 |
| business_type                | varchar   | 업종                                     |
| business_category            | varchar   | 업태                                     |
| registration_date            | date      | 등록일                                   |
| logo_image                   | text      | 로고 이미지                              |
| president_name               | varchar(100) | 회사 대표자명                        |
| post_code                    | varchar(20)  | 회사 우편번호                        |
| address                      | varchar(500) | 회사 주소                            |
| telephone_no                 | varchar(50)  | 회사 전화번호                        |
| facsimile_no                 | varchar(50)  | 회사 팩스번호                        |
| onboarding_status            | varchar   | 온보딩 상태                              |
| delivery_plan_mode           | varchar(10) | 납품계획 운영모드 (`AUTO` 기본, `MANUAL`) |
| over_delivery_policy         | varchar(10) | 초과납품 정책 (`BLOCK` 기본, `WARN` 경고확인 허용), 20261105_003 미적용 |
| use_at                       | char      | 사용 여부 (Y/N)                          |
| created_at                   | timestamp | 생성 일시                                |
| updated_at                   | timestamp | 수정 일시                                |
| created_by                   | bigint    | 생성자                                   |

역할:

- 테넌트 기본 정보 관리
- 플랫폼 다중 테넌트 식별의 기준
- 회사정보 공급자 필드는 `20261109_006_company_info.sql`로 추가하며 관리자 정보와 구분한다.
- 회사 직인 `stamp_image`는 `20261109_009_company_statement_stamp.sql`로 추가한다.

### 거래명세서: tb_sales_statement_hd / tb_sales_statement_dt

20261124_004 적용 후 대상 수량·금액 컬럼 타입을 표시한다. 읽기 전용 DB MCP로 대상 컬럼을 확인했다.
공통 [확장 SQL](20261124/20261124_004_expand_sales_decimals.sql), [안전 롤백](20261124/20261124_004_rollback_sales_decimals.sql), [변경 이력](20261124/20261124_004_change_sales_decimals.md).

| 테이블 | 컬럼 | 타입 | 설명 |
| --- | --- | --- | --- |
| hd | sales_statement_id | bigint | 명세서 PK |
| hd | tenant_id, sales_delivery_id | bigint | 테넌트 및 출하 복합 FK |
| hd | statement_no, statement_dt | varchar(30), date | 테넌트별 명세번호와 명세일 |
| hd | delivery_no, delivery_dt, delivery_type, order_no | varchar, date | 출하 및 수주 식별정보 스냅샷 |
| hd | supplier_name, supplier_business_no, supplier_president_name | varchar | 공급자 명칭·사업자번호·대표자 스냅샷 |
| hd | supplier_business_type, supplier_business_category, supplier_post_code, supplier_address, supplier_telephone_no, supplier_facsimile_no | varchar | 공급자 업종·업태·주소·연락처 스냅샷 |
| hd | supplier_stamp_image | text | 발행 시점 회사 직인 이미지 스냅샷 |
| hd | customer_code, customer_name, customer_business_no, customer_president_name | varchar | 거래처 식별·사업자정보 스냅샷 |
| hd | customer_business_type, customer_business_category, customer_post_code, customer_address, customer_telephone_no, customer_facsimile_no | varchar | 거래처 업종·업태·주소·연락처 스냅샷 |
| hd | total_amt | numeric(19,6) | 출하 합계 스냅샷 |
| hd | remark, use_at, created_by, created_at, updated_by, updated_at | varchar, char, timestamp | 비고·사용 여부·변경 이력 |
| hd | issue_source | varchar(10) | 발행 구분 `AUTO`(출하등록 자동 발행)/`MANUAL`(기본). 출하 삭제 시 AUTO만 연쇄 삭제. [20261215_003](20261215/20261215_003_change_statement_issue_source.md), 미적용 |
| dt | sales_statement_detail_id | bigint | 상세 PK |
| dt | sales_statement_id, tenant_id | bigint | 명세서 헤더 복합 FK |
| dt | sales_delivery_detail_id | bigint | 원본 출하 상세 ID, nullable; `(tenant_id, sales_delivery_detail_id)` unique로 중복 발행 방지 |
| dt | line_no | integer | 명세서 내 행 번호 |
| dt | material_code, material_name, material_spec, unit | varchar | 품목 정보 스냅샷 |
| dt | delivery_qty, unit_price, supply_amt, vat_amt, total_amt | numeric(19,6) | 출하 수량과 금액 스냅샷 |

- 매출마감 batch는 거래처별 한 헤더에 여러 출하 상세를 묶을 수 있다. 헤더 `sales_delivery_id`는 대표 출하이며 상세의 원본 출하 상세 ID가 실제 출처를 식별한다.
- 기존 헤더의 `(tenant_id, sales_delivery_id)` 활성 unique index를 상세의 `(tenant_id, sales_delivery_detail_id)` 부분 unique index로 대체한다. 명세서 soft-delete 시 상세 원본 ID 연결을 해제해 재발행을 허용한다.
- `tb_sales_delivery_dt.revenue_closed_at` 및 `revenue_closed_by`는 상세 행의 명시적 마감 기록이며, 일반/AUTO 거래명세서 발행은 두 필드를 설정하지 않는다.
- [20261120_002 변경 SQL/롤백/이력](20261120/20261120_002_change_sales_statement_detail_source_and_revenue_closing.md), [backend 사본](../../backend/DATABASE/20261120). SQL은 작성만 수행하며 실제 DB에는 적용하지 않는다.
- SQL과 롤백은 `20261109_007_create_sales_statement.sql`, `20261109_007_rollback_sales_statement.sql`을 따른다.

### 2-4. tb_login_account

| 컬럼                | 타입      | 설명               |
| ------------------- | --------- | ------------------ |
| login_id            | bigint    | 로그인 계정 PK     |
| tenant_id           | bigint    | 소속 테넌트        |
| login_code          | varchar   | 로그인 코드/아이디 |
| password_hash       | varchar   | 암호화 비밀번호    |
| profile_image       | text      | 프로필 이미지      |
| stamp_image         | text      | 도장 이미지        |
| login_attempt_count | int       | 실패 횟수          |
| locked_at           | timestamp | 잠금 시점          |
| password_changed_at | timestamp | 비밀번호 변경 시점 |
| use_at              | char      | 사용 여부          |
| created_at          | timestamp | 생성 일시          |
| updated_at          | timestamp | 수정 일시          |
| password_change_required | char | 최초 로그인 시 비밀번호 변경 강제(Y/N, 기본 N). 관리자 초기화·사원등록 발급이 Y로 설정 (20261120_001, 적용 전) |
| updated_by          | bigint    | 관리자 처리를 한 사용자(tb_user.user_id) (20261120_001, 적용 전) |

역할:

- 실제 로그인 인증의 기준
- 사용자 식별과 비밀번호 검증 수행

### 2-5. tb_user

| 컬럼          | 타입      | 설명                  |
| ------------- | --------- | --------------------- |
| user_id       | bigint    | 사용자 PK             |
| tenant_id     | bigint    | 소속 테넌트           |
| login_id      | bigint    | 로그인 계정 FK        |
| user_nm       | varchar   | 사용자명              |
| email_addr    | varchar   | 이메일                |
| department_id | bigint    | 부서 FK               |
| level_id      | bigint    | 직급 공통코드 항목 FK |
| mobile_no     | varchar   | 휴대폰 번호           |
| use_at        | char      | 사용 여부             |
| created_at    | timestamp | 생성 일시             |
| updated_at    | timestamp | 수정 일시             |
| employee_no | varchar(20) | 사번(직접 입력 또는 입사년월 YYMM+순번, 등록 후 수정 불가, 테넌트 내 유일) |
| english_nm | varchar(60) | 영문이름 |
| position_code | varchar(30) | 직위(공통코드 `POSITION` item_code) |
| gender_code | varchar(30) | 성별(`GENDER`) |
| employment_type_code | varchar(30) | 근무형태(`EMPLOYMENT_TYPE`) |
| native_type_code | varchar(30) | 내/외국인(`NATIVE_TYPE`) |
| nationality_code | varchar(30) | 국적(`COUNTRY`, ISO alpha-3) |
| birth_calendar_code | varchar(30) | 생일 음력/양력(`BIRTH_CALENDAR`) |
| birth_dt, join_dt, retire_dt, suspend_dt, back_dt | date | 생일, 입사일, 퇴사일, 휴직일, 복직일(휴직은 최신 값만) |
| work_end_dt, admission_dt, stay_from_dt, stay_to_dt, contract_from_dt, contract_to_dt | date | 취업기간만료일, 입국일, 체류기간, 근로계약기간 |
| resident_no_enc, resident_no_key_version, resident_no_hash, resident_no_masked | bytea, varchar | 주민등록번호 AES-GCM 암호문, 키 버전, 중복 검사용 HMAC 해시, 마스킹 표시값(평문 저장 없음) |
| home_phone_no, postal_code, address, address_detail | varchar | 자택전화, 우편번호, 주소, 상세주소 |
| real_user_at | char | 실사용자(시스템 사용) 여부, 기본 N. Y이면 로그인 계정 발급 대상 |
| photo_image | text | 사원 사진(데이터 URL), 계정이 있으면 `tb_login_account.profile_image`에도 기록 |
| created_by, updated_by | bigint | 등록자, 수정자 |

역할:

- 사용자 프로필정보
- 로그인 계정과 사용자 실명/부서/직급 연결
- `level_id`는 `tb_common_code_item.common_code_item_id`를 참조하며 `LEVEL` 그룹 항목만 사용
- 사원 인사 기본 정보(인사관리 2-1단계 사원등록, 20261119_004). 재직상태는 컬럼 없이 `retire_dt`·`suspend_dt`·`back_dt`로 계산한다
- 유일 부분 인덱스 `ux_user_employee_no(tenant_id, employee_no)`, `ux_user_resident_no_hash(tenant_id, resident_no_hash)`와 CHECK `ck_user_real_user_at`, `ck_user_retire_after_join`, `ck_user_back_after_suspend`

### 2-6. tb_department

| 컬럼                 | 타입      | 설명                   |
| -------------------- | --------- | ---------------------- |
| department_id        | bigint    | 부서 PK                |
| tenant_id            | bigint    | 소속 테넌트            |
| department_nm        | varchar   | 부서명                 |
| parent_department_id | bigint    | 상위 부서 FK(자기참조) |
| sort_order           | int       | 정렬 순서              |
| use_at               | char      | 사용 여부              |
| created_at           | timestamp | 생성 일시              |
| updated_at           | timestamp | 수정 일시              |
| manager_user_id      | bigint    | 부서장 `tb_user` FK(null 허용, ON DELETE SET NULL) |
| department_dc        | varchar   | 부서 설명              |
| created_by           | bigint    | 등록자 `tb_user.user_id` |
| updated_by           | bigint    | 수정자 `tb_user.user_id` |

역할:

- 테넌트별 부서 조직도 관리
- `tb_user.department_id`가 참조하는 대상
- 같은 상위 부서 아래 동일 부서명 금지: 최상위 `ux_department_root_name(tenant_id, department_nm)`, 하위 `ux_department_child_name(tenant_id, parent_department_id, department_nm)` 부분 유일 인덱스(사용안함 부서도 이름 점유)
- 삭제하지 않고 `use_at='N'`으로 숨긴다. 하위 부서·소속 사원이 있으면 사용안함 처리가 차단된다(20261119_002, 인사관리 1단계)

### 2-6-1. tb_common_code_item 직급 참조

- `tb_user.level_id`는 `tb_common_code_item.common_code_item_id`를 참조한다.
- 직급 항목은 `tb_common_code_group.group_code = 'LEVEL'`인 그룹에 속한 활성 항목을 사용한다.

### 2-7. tb_role

| 컬럼           | 타입      | 설명                                                  |
| -------------- | --------- | ----------------------------------------------------- |
| role_id        | bigint    | 역할 PK                                               |
| tenant_id      | bigint    | 소속 테넌트                                           |
| role_code      | varchar   | 역할 코드(PLATFORM_ADMIN/TENANT_ADMIN/TENANT_USER 등) |
| role_nm        | varchar   | 역할명                                                |
| role_dc        | varchar   | 역할 설명                                             |
| use_at         | char      | 사용 여부                                             |
| is_system_role | char      | 시스템 기본 역할 여부                                 |
| created_at     | timestamp | 생성 일시                                             |
| updated_at     | timestamp | 수정 일시                                             |

역할:

- 테넌트별 권한 역할 정의
- 유일 부분 인덱스 `uq_role_platform_admin`(`role_code`, `WHERE role_code = 'PLATFORM_ADMIN'`)로 PLATFORM_ADMIN 역할은 전체 DB에서 1건만 허용(2026-12-01, 적용 전, [20261201_003](20261201/20261201_003_change_platform_admin_unique_index_schema.md))
- 로그인 시 `tb_login_account_role`을 통해 계정에 부여된 역할로 JWT의 `roleCode`/`groupNm`을 결정

### 2-8. tb_login_account_role

| 컬럼                  | 타입      | 설명           |
| --------------------- | --------- | -------------- |
| login_account_role_id | bigint    | 매핑 PK        |
| login_id              | bigint    | 로그인 계정 FK |
| role_id               | bigint    | 역할 FK        |
| created_at            | timestamp | 생성 일시      |

역할:

- 로그인 계정과 역할의 N:M 매핑
- 로그인 조회 시 계정에 부여된 역할(우선순위: PLATFORM_ADMIN > TENANT_ADMIN > TENANT_USER)을 결정하는 데 사용

### 2-9. tb_module

| 컬럼        | 타입      | 설명                      |
| ----------- | --------- | ------------------------- |
| module_id   | bigint    | 모듈 PK                   |
| tenant_id   | bigint    | 소속 테넌트               |
| module_code | varchar   | 모듈 코드(테넌트 내 유일) |
| module_nm   | varchar   | 모듈명                    |
| icon_nm     | varchar   | 아이콘명                  |
| module_url  | varchar   | 모듈 루트 경로            |
| sort_order  | int       | 정렬 순서                 |
| use_at      | char      | 사용 여부                 |
| platform_only_at | char | PLATFORM_ADMIN 전용 모듈 여부(Y/N, 기본 N, 2026-12-01 적용 전) |
| created_at  | timestamp | 생성 일시                 |
| updated_at  | timestamp | 수정 일시                 |

역할:

- 대시보드 좌측 최상위 모듈(그룹웨어/환경설정 등) 정의
- 테넌트별로 별도 구성 가능

### 2-10. tb_menu

| 컬럼           | 타입      | 설명                               |
| -------------- | --------- | ---------------------------------- |
| menu_id        | bigint    | 메뉴 PK                            |
| tenant_id      | bigint    | 소속 테넌트                        |
| module_id      | bigint    | 소속 모듈 FK                       |
| parent_menu_id | bigint    | 상위 메뉴 FK(자기참조)             |
| menu_code      | varchar   | 메뉴 코드(테넌트 내 유일)          |
| menu_nm        | varchar   | 메뉴명                             |
| menu_dc        | varchar   | 메뉴 설명(페이지 헤더/설명 표시용) |
| menu_url       | varchar   | 라우팅 경로                        |
| icon_nm        | varchar   | 아이콘명                           |
| sort_order     | int       | 정렬 순서                          |
| use_at         | char      | 사용 여부                          |
| created_at     | timestamp | 생성 일시                          |
| updated_at     | timestamp | 수정 일시                          |
| platform_only_at | char(1) | 플랫폼 전용 화면 여부(Y/N, 기본 N, CHECK `ck_menu_platform_only_at`). `Y`는 PLATFORM_ADMIN에게만 노출(2026-12-01, 20261201_006, central DB 반영 확인 2026-12-01) |

역할:

- 모듈 하위 메뉴 트리 구성(다단계, `parent_menu_id`로 자기참조)
- 메뉴명, 설명, 경로를 함께 관리해 실제 페이지 제목/설명과 대시보드 메뉴를 일관되게 표시
- `/api/v1/menus/my` 응답의 원천 데이터, `role_code` 기준 기본 권한 정책과 결합해 대시보드 좌측 메뉴 생성

### 2-10-1. tb_user_menu_favorite_folder

| 컬럼               | 타입      | 설명                                      |
| ------------------ | --------- | ----------------------------------------- |
| favorite_folder_id | bigint    | 즐겨찾기 폴더 PK                          |
| tenant_id          | bigint    | 소속 tenant FK                            |
| user_id            | bigint    | 소유 사용자 FK                            |
| folder_nm          | varchar(40) | trim 기준 1~40자 폴더명                 |
| created_at         | timestamp | 생성 일시                                 |
| updated_at         | timestamp | 수정 일시                                 |

역할:

- 사용자별 메뉴 즐겨찾기 폴더를 루트 하위 한 단계로 저장
- `(favorite_folder_id, tenant_id, user_id)` 고유키로 즐겨찾기 폴더 참조의 소유자 일치를 보장
- 즐겨찾기 항목이 남아 있으면 참조 FK로 폴더 삭제를 제한

### 2-10-2. tb_user_menu_favorite

| 컬럼               | 타입      | 설명                                        |
| ------------------ | --------- | ------------------------------------------- |
| favorite_id        | bigint    | 즐겨찾기 PK                                 |
| tenant_id          | bigint    | 소속 tenant FK                              |
| user_id            | bigint    | 소유 사용자 FK                              |
| menu_id            | bigint    | 원본 메뉴 FK, 메뉴 삭제 시 참조 cascade 삭제 |
| favorite_folder_id | bigint    | 폴더 FK, NULL이면 루트 배치                 |
| favorite_nm        | varchar   | 사용자 지정 표시명, NULL이면 원본 메뉴명    |
| created_at         | timestamp | 생성 일시                                   |
| updated_at         | timestamp | 메뉴 위치/표시명 변경 일시                  |

역할:

- 메뉴 경로를 복제하지 않고 사용자별 원본 메뉴 바로가기와 위치만 저장
- 개인 표시명은 trim 기준 1~100자이며, 기존 행의 NULL은 현재 권한 메뉴명을 사용
- `(tenant_id, user_id, menu_id)` UNIQUE로 사용자별 메뉴 중복 등록을 방지
- composite folder FK로 다른 사용자의 폴더를 참조하지 못하게 하며, 비어 있지 않은 폴더 삭제를 제한
- 적용 스크립트는 [20261102_001_create_menu_favorites.sql](20261102/20261102_001_create_menu_favorites.sql), 롤백은 [20261102_001_rollback.sql](20261102/20261102_001_rollback.sql)에 기록한다. 실제 DB 반영 여부는 날짜별 변경 이력을 확인한다.
- 표시명 추가는 [20261102_002_add_menu_favorite_name.sql](20261102/20261102_002_add_menu_favorite_name.sql), 롤백은 [20261102_002_rollback.sql](20261102/20261102_002_rollback.sql)에 기록한다. custom name이 남아 있으면 롤백이 중단된다.

### 2-10-3. tb_user_dashboard_widget (20261224_001)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| tenant_id | bigint | PK, 소속 tenant |
| user_id | bigint | PK, 소유 사용자 |
| widget_key | varchar(60) | PK, 프론트 위젯 키 |
| pos_x | smallint | 가로 위치 0~2 |
| pos_y | smallint | 세로 위치 0~199 |
| enabled_yn | char(1) | 활성 여부 Y/N |
| updated_at | timestamp | 저장 일시 |

역할: 사용자별 나의 담당업무 위젯의 활성 여부와 배치를 저장

### 2-10-4. tb_groupware_schedule_hd / tb_groupware_schedule_share_dt (20261228_001)

| 테이블 | 컬럼 | 설명 |
| --- | --- | --- |
| hd | schedule_id bigint PK | identity |
| hd | tenant_id, scope_code | PERSONAL·COMPANY·SHARED |
| hd | title(200), schedule_dt, start_time, end_time | 시각 둘 다 NULL이면 종일 |
| hd | place(200), content(2000) | |
| hd | created_by, created_at, updated_by, updated_at | 사용자 PK |
| share_dt | schedule_id, user_id PK, tenant_id | 공유 대상 |

역할: 나의 담당업무 일정 위젯. 전사일정 등록 권한은 `tb_permission.SCHEDULE_COMPANY`(`GW_OVERVIEW` 메뉴)

### 2-11. tb_permission

| 컬럼            | 타입      | 설명                       |
| --------------- | --------- | -------------------------- |
| permission_id   | bigint    | 버튼/기능 권한 PK          |
| permission_code | varchar   | 전역 고유 권한 코드        |
| permission_nm   | varchar   | 권한 표시명                |
| sort_order      | int       | 메뉴 관리 화면의 표시 순서 |
| use_at          | char      | 활성 여부(Y/N)             |
| platform_only_at | char     | PLATFORM_ADMIN 전용 권한 코드 여부(Y/N, 기본 N, 2026-12-01 적용 전) |
| created_at      | timestamp | 생성 일시                  |
| updated_at      | timestamp | 수정 일시                  |

역할:

- 메뉴가 제공하는 버튼/기능 권한 마스터 관리
- 초기 권한: `READ`, `CREATE`, `UPDATE`, `DELETE`, `EXCEL`
- 권한 코드를 추가하면 메뉴 관리 화면이 활성 권한을 동적 열로 표시

### 2-12. tb_menu_permission

| 컬럼          | 타입      | 설명                                 |
| ------------- | --------- | ------------------------------------ |
| menu_id       | bigint    | 메뉴 FK, `tb_menu` 삭제 시 함께 삭제 |
| permission_id | bigint    | 버튼/기능 권한 FK                    |
| created_at    | timestamp | 생성 일시                            |
| updated_at    | timestamp | 수정 일시                            |

제약:

- 복합 PK: `(menu_id, permission_id)`
- 메뉴별 허용 가능한 기본 버튼/기능 권한만 저장하며, 역할별 선택 권한인 `tb_role_menu_permission`과 분리

역할:

- 리프 메뉴가 지원할 수 있는 권한 코드를 관리
- 역할 관리 화면에서 선택 가능한 기본 권한의 기준 제공

### 2-13. tb_role_menu_permission

| 컬럼          | 타입      | 설명              |
| ------------- | --------- | ----------------- |
| role_id       | bigint    | 역할 FK           |
| menu_id       | bigint    | 메뉴 FK           |
| permission_id | bigint    | 버튼/기능 권한 FK |
| created_at    | timestamp | 생성 일시         |
| updated_at    | timestamp | 수정 일시         |

제약:

- 복합 PK: `(role_id, menu_id, permission_id)`
- `tb_role(role_id)`, `tb_menu(menu_id)`, `tb_permission(permission_id)`를 모두 참조
- 역할별 실제 메뉴 활성화 여부 및 버튼 권한을 저장하는 실사용 매핑 테이블

역할:

- 선택된 역할(Role) 관점에서 어떤 메뉴를 노출할지와 어떤 버튼 권한을 활성화할지 저장
- 백엔드 `GET /api/v1/system/menus?moduleId={moduleId}&roleId={roleId}` 및 `PUT /api/v1/system/roles/{roleId}/menu-permissions`의 최종 저장소
- 대시보드 좌측 메뉴와 페이지 헤더 액션 버튼의 권한 계산이 이 테이블을 기준으로 동기화된다

### 2-14. tb_common_code_group

| 컬럼                 | 타입      | 설명                   |
| -------------------- | --------- | ---------------------- |
| common_code_group_id | bigint    | 공통코드 그룹 PK       |
| tenant_id            | bigint    | 소속 테넌트            |
| group_code           | varchar   | 그룹 코드              |
| group_nm             | varchar   | 그룹명                 |
| group_dc             | varchar   | 그룹 설명              |
| module_cd            | varchar   | 업무 모듈 구분(tb_module.module_code, NULL=공통) |
| parent_group_id      | bigint    | 상위 그룹 FK(자기참조) |
| sort_order           | int       | 정렬 순서              |
| use_at               | char      | 사용 여부              |
| created_at           | timestamp | 생성 일시              |
| updated_at           | timestamp | 수정 일시              |
| created_by           | bigint    | 생성자                 |
| updated_by           | bigint    | 수정자                 |
| code_lock_yn         | char      | 상세코드 잠금 여부(Y/N, 기본 N). Y면 서버가 상세코드·그룹 구조 변경을 409로 거부. 화면·API로 변경 불가, 날짜별 SQL로만 지정(2026-12-04, 업무 DB 적용 확인됨(적용 주체 미확인), [20261204_001](20261204/20261204_001_change_common_code_group_lock.md)) |

역할:

- 공통코드 그룹 계층을 저장하는 기준 테이블
- 부모-자식 계층을 자기참조로 관리
- 공통코드 관리 화면의 그룹 트리 원천 데이터

### 2-15. tb_common_code_item

| 컬럼                | 타입      | 설명                       |
| ------------------- | --------- | -------------------------- |
| common_code_item_id | bigint    | 공통코드 상세 PK           |
| tenant_id           | bigint    | 소속 테넌트                |
| group_id            | bigint    | 그룹 FK                    |
| item_code           | varchar   | 상세코드                   |
| item_nm             | varchar   | 상세코드명                 |
| item_dc             | varchar   | 상세코드 설명              |
| parent_item_id      | bigint    | 상위 상세코드 FK(자기참조) |
| sort_order          | int       | 정렬 순서                  |
| use_at              | char      | 사용 여부                  |
| created_at          | timestamp | 생성 일시                  |
| updated_at          | timestamp | 수정 일시                  |
| created_by          | bigint    | 생성자                     |
| updated_by          | bigint    | 수정자                     |

역할:

- 그룹 하위 상세코드 데이터를 저장
- 자식 그룹의 상위코드 선택을 제한하는 기준 테이블
- F1Grid 상세 목록과 상위코드 선택 목록의 백엔드 원천 데이터

- 약어(2026-12-02, 적용 완료): `item_nm_abbr varchar(100) NULL`(상세코드명 약어, 선택 입력) 추가. 물리 컬럼은 테이블 끝에 있고, 공통코드 관리 화면 그리드에서는 정렬순서와 비고 사이에 노출한다. [변경 이력](20261202/20261202_013_change_add_common_code_item_nm_abbr.md), [SQL](20261202/20261202_013_add_common_code_item_nm_abbr.sql), [롤백](20261202/20261202_013_rollback_add_common_code_item_nm_abbr.sql). 읽기 전용 MCP로 컬럼 존재(`varchar`, NULL 허용, 테이블 끝)를 확인했다.

### 2-16. tb_common_file

| 컬럼             | 타입      | 설명                                                       |
| ---------------- | --------- | ---------------------------------------------------------- |
| file_id          | bigint    | 공통 첨부 파일 PK                                          |
| tenant_id        | bigint    | 소속 테넌트                                                |
| owner_type       | varchar   | 소유자 타입 (`NOTICE`, `BOARD`, `APPROVAL`, `FEED`)        |
| owner_id         | bigint    | 소유 객체 PK                                               |
| file_name        | varchar   | 원본 파일명                                                |
| file_path        | varchar   | 파일 경로/URL                                              |
| object_key       | varchar   | MinIO object key                                           |
| bucket_name      | varchar   | MinIO 버킷명                                               |
| storage_provider | varchar   | 저장소 타입 (`minio`)                                      |
| file_size        | bigint    | 파일 크기                                                  |
| mime_type        | varchar   | MIME 타입                                                  |
| checksum_sha256  | varchar   | 파일 SHA-256 해시                                          |
| content_type     | varchar   | 파일 content type                                          |
| file_usage_type  | varchar   | 파일 용도 (`ATTACHMENT` 일반 첨부, `EMBEDDED` 본문 이미지) |
| uploaded_by      | varchar   | 업로더 ID                                                  |
| deleted_yn       | char      | 삭제 여부 (`Y`/`N`)                                        |
| created_at       | timestamp | 생성 일시                                                  |
| updated_at       | timestamp | 수정 일시                                                  |

역할:

- 공통 첨부 파일 메타데이터를 저장하는 범용 테이블
- notice, board, approval, feed 등 여러 도메인이 동일한 첨부 API를 공유하도록 설계
- 실제 바이너리는 MinIO에 저장하고 DB에는 경로와 메타만 보관

### 2-17. tb_common_comment

| 컬럼                  | 타입      | 설명                                        |
| --------------------- | --------- | ------------------------------------------- |
| comment_id            | bigint    | 공통 댓글 PK                                |
| tenant_id             | bigint    | 소속 테넌트                                 |
| owner_type            | varchar   | 소유자 타입 (`NOTICE`, `BOARD`, `APPROVAL`, 영업 상세 `SALES_QUOTATION`·`SALES_ORDER`·`SALES_DELIVERY_PLAN`·`SALES_DELIVERY`·`SALES_STATEMENT`) |
| owner_id              | bigint    | 소유 객체 PK                                |
| parent_comment_id     | bigint    | 상위 댓글 FK(대댓글)                        |
| content               | text      | 댓글 내용                                   |
| comment_type          | varchar   | 댓글 유형 (`USER`, `SYSTEM`), 기본값 `USER`  |
| event_type            | varchar   | SYSTEM 이벤트 코드(`APPROVED`, `REJECTED`, `RETURNED`, `DRAFT_SAVED`, `SUBMITTED`, `RESUBMITTED`, `COMPLETED`, `DELETED`, `SUBMISSION_CANCELED`, `APPROVAL_CANCELED`, `REFERENCE_CONFIRMED`, `REFERENCE_ADDED`, `FINAL_CONFIRMATION_CONFIRMED`, 영업 상세 문서 이력 `DOC_CREATED`, `DOC_UPDATED`, `DOC_DELETED`(20261202_002)), USER에서는 NULL |
| writer_id             | varchar   | 작성자 ID                                   |
| writer_name           | varchar   | 작성자 이름                                 |
| deleted_yn            | char      | 삭제 여부 (`Y`/`N`)                         |
| last_modified_by      | varchar   | 마지막 행위자 ID                            |
| last_modified_by_name | varchar   | 마지막 행위자 이름                          |
| created_at            | timestamp | 생성 일시                                   |
| updated_at            | timestamp | 수정 일시                                   |

역할:

- 댓글/답글을 범용적으로 보관하는 공통 테이블
- 도메인별 댓글이 서로 다른 API에 묶이지 않도록 `owner_type + owner_id` 기준으로 조회
- DB를 통해 공통 댓글 API의 목록/등록/수정/삭제를 영속화한다
- 현재 PostgreSQL MCP에서 확인한 `chk_tb_common_comment_event_type`은 SYSTEM 이벤트 13종(결재 12종 + 최종확인 `FINAL_CONFIRMATION_CONFIRMED`, migration `20261102_003`)과 USER의 NULL `event_type` 조건을 허용한다. 결재 처리 및 임시저장/취소/참조확인/최종확인 메시지는 `owner_type='APPROVAL'`, `comment_type='SYSTEM'`으로 같은 타임라인에 표시하며 서비스/API에서 수정·삭제·답글·좋아요를 차단한다.
- 20261202_002는 `chk_tb_common_comment_event_type`의 SYSTEM 허용 값을 실제 DB 13종에서 `DOC_CREATED`/`DOC_UPDATED`/`DOC_DELETED`를 더한 16종으로 확장한다(MCP 확인: 기존 정의는 13종이며 위 12종 서술은 이전 시점 기준). 영업 상세(수주 등 영업 5종) 공통댓글은 `owner_type`에 `SALES_*` 값을 사용하고, 문서 등록/변경/삭제 시스템 댓글은 `comment_type='SYSTEM'`으로 같은 타임라인에 표시한다. 적용 전 스크립트이며 [docs/database/20261202](20261202)를 참고한다.
- `(tenant_id, comment_id)` unique 키는 댓글 좋아요의 tenant 일치 FK를 지원한다.

### 2-18. tb_board_type

| 컬럼             | 타입      | 설명                                            |
| ---------------- | --------- | ----------------------------------------------- |
| board_type_code  | varchar   | 게시판 유형 코드 (`NOTICE`, `BOARD`, `ARCHIVE`) |
| board_name       | varchar   | 게시판 이름                                     |
| menu_id          | bigint    | 커뮤니티 메뉴 FK                                |
| board_kind       | varchar   | 게시판 종류 (`notice`, `board`, `archive`)      |
| read_auth_level  | varchar   | 읽기 권한 레벨                                  |
| write_auth_level | varchar   | 쓰기 권한 레벨                                  |
| file_upload_yn   | char      | 첨부파일 업로드 허용 여부                       |
| use_yn           | char      | 사용 여부                                       |
| sort_order       | int       | 정렬 순서                                       |
| created_at       | timestamp | 생성 일시                                       |
| updated_at       | timestamp | 수정 일시                                       |

역할:

- 공지사항/게시판/자료실 유형을 통합 관리
- 게시글 API에서 `board_type_code`를 기준으로 조회 범위 분기

### 2-17. tb_board_post

| 컬럼                  | 타입      | 설명                         |
| --------------------- | --------- | ---------------------------- |
| post_id               | bigint    | 게시글 PK                    |
| tenant_id             | bigint    | 소속 테넌트 FK (필수)         |
| board_type_code       | varchar   | 게시판 유형 코드             |
| title                 | varchar   | 제목                         |
| contents              | text      | legacy 본문 호환용           |
| contents_html         | text      | 렌더링용 HTML 본문           |
| contents_json         | json      | Tiptap JSON 본문             |
| contents_text         | text      | 검색/요약용 평문             |
| writer_id             | varchar   | 작성자 ID                    |
| writer_name           | varchar   | 작성자 명                    |
| category_code         | varchar   | 게시판 종류별 공통 분류 코드 |
| view_count            | int       | 조회수                       |
| is_pinned             | char      | 상단 고정 여부 (`Y`/`N`)     |
| login_popup_yn        | char(1)   | 로그인 팝업 여부, 기본 N |
| popup_end_date        | date      | 팝업 종료일, 해당 한국 날짜까지 유효 |
| is_deleted            | char      | 삭제 여부 (`Y`/`N`)          |
| created_at            | timestamp | 생성 일시                    |
| updated_at            | timestamp | 수정 일시                    |
| last_modified_by      | varchar   | 마지막 수정자 ID             |
| last_modified_by_name | varchar   | 마지막 행위자 이름           |
| doc_no                | varchar(30) | 문서번호(공지 NT-·자료실 AR-YYYYMMDD-NNNN), NULL 허용, 부분 UNIQUE(tenant_id, doc_no). 20261214_001 |
| last_comment_count    | int       | 마지막 댓글 수               |

역할:

- 공지사항/게시판/자료실 게시글의 원본 데이터 저장
- 목록/상세 조회와 삭제 처리의 기본 테이블
- `tenant_id`는 `tb_tenant.tenant_id`를 참조하며, tenant + 게시판 종류 + 최신 등록순 인덱스로 목록 조회를 지원
- `category_code`는 NOTICE의 `NOTICE_GUBUN`, ARCHIVE의 `WF_ARCHIVE_CATEGORY` tenant별 활성 항목으로 서비스에서 검증
- `login_popup_yn`은 `Y/N` CHECK를 가지며 `Y`이면 `popup_end_date`가 필수다. 현재 MCP에서 컬럼과 CHECK 제약을 확인했다.
- 첨부 메타데이터는 공유 테이블 `tb_common_file`을 사용한다. `tb_board_file`은 현재 public 스키마에 존재하지 않는다.

### tb_notice_popup_dismissal (현재 public 스키마 확인)

| 컬럼 | 타입 | 설명 |
|---|---|---|
| tenant_id | bigint | tenant FK, 복합 PK |
| post_id | bigint | 공지 FK, 복합 PK, 삭제 시 cascade |
| login_id | bigint | 로그인 FK, 복합 PK, 삭제 시 cascade |
| dismissed_on | date | Asia/Seoul 기준 마지막 하루 숨김 날짜 |

제약:

- 복합 PK: `(tenant_id, post_id, login_id)`
- `tenant_id`는 `tb_tenant`, `post_id`는 `tb_board_post`, `login_id`는 `tb_login_account`를 참조한다.
- 게시글 또는 로그인 계정 삭제 시 해당 닫기 이력은 cascade 삭제된다.
- 현재 MCP에서 테이블 및 제약 메타데이터를 확인했다. DDL 이력은 `20261022_004_notice_login_popup.sql`에 있다.

기존 최초 조회수 이력과 별개이며 과거 숨김 일자는 다음 날짜 팝업 노출을 막지 않는다.

### 2-19. tb_board_post_view_history

| 컬럼            | 타입      | 설명           |
| --------------- | --------- | -------------- |
| view_history_id | bigserial | 조회 이력 PK   |
| tenant_id       | bigint    | 테넌트 FK      |
| post_id         | bigint    | 게시글 FK      |
| login_id        | bigint    | 로그인 계정 FK |
| viewed_at       | timestamp | 최초 조회 일시 |

제약:

- 복합 유니크: `(tenant_id, post_id, login_id)`
- `tb_tenant`, `tb_board_post`, `tb_login_account`를 참조

역할:

- 인증 사용자별 공지사항 최초 조회를 기록
- 동일 사용자의 반복·동시 조회로 인한 조회수 중복 증가 방지

### 2-20. tb_drafting_work_category_group

| 컬럼                            | 타입        | 설명                   |
| ------------------------------- | ----------- | ---------------------- |
| drafting_work_category_group_id | bigserial   | 분류 그룹 PK           |
| tenant_id                       | bigint      | 소속 테넌트 FK         |
| cata_code                       | varchar(3)  | 분류 그룹 코드         |
| cata_name                       | varchar(20) | 분류 그룹명            |
| view_seq                        | integer     | 표시 순서              |
| use_at                          | char(1)     | 사용 여부 (`Y`/`N`)    |
| delete_status                   | varchar     | 삭제 상태              |
| created_by / updated_by         | bigint      | 생성/수정 로그인 ID FK |
| created_at / updated_at         | timestamp   | 생성/수정 시각         |

제약/역할:

- `tb_tenant`, `tb_login_account` 참조, 테넌트별 `cata_code` unique
- HACCP 원본 호환용 분류 그룹 테이블. 신규 화면의 분류 옵션은 공통코드 `WF_FORM_CATEGORY`에서 조회

### 2-21. tb_drafting_work_category

| 컬럼                            | 타입         | 설명                                |
| ------------------------------- | ------------ | ----------------------------------- |
| drafting_work_category_id       | bigserial    | 기안양식 기준정보 PK                |
| tenant_id                       | bigint       | 소속 테넌트 FK                      |
| drafting_work_category_group_id | bigint       | 원본 분류 그룹 FK                   |
| category_item_id                | bigint       | 분류 공통코드 항목 ID FK (추가)     |
| cata_type_code                  | varchar(3)   | 양식 구분코드                       |
| code_name                       | varchar(50)  | 양식명                              |
| view_seq                        | integer      | 표시 순서                           |
| type_cnt                        | text         | 원본 업무 텍스트                    |
| reviewer_id / approver_id       | bigint       | 검토/승인 로그인 ID FK              |
| user_type                       | varchar(10)  | 원본 사용자 유형                    |
| haccp_cp_status                 | varchar(10)  | 원본 HACCP 상태                     |
| reg_term                        | varchar(6)   | 등록주기 표시명 호환 컬럼           |
| reg_term_id                     | bigint       | 등록주기 공통코드 항목 ID FK (추가) |
| drafting_work_template_json     | jsonb        | 문서 템플릿 JSON                    |
| drafting_work_template_html     | text         | 문서 템플릿 HTML                    |
| duty_charge_code                | varchar(10)  | 원본 담당 코드                      |
| cata_code                       | varchar(3)   | 원본 분류코드 호환 컬럼             |
| use_at / delete_status          | char/varchar | 사용/삭제 상태                      |
| created_by / updated_by         | bigint       | 생성/수정 로그인 ID FK              |
| created_at / updated_at         | timestamp    | 생성/수정 시각                      |

제약/역할:

- `tb_tenant`, 원본 분류 그룹, `tb_common_code_item`, reviewer/approver 및 감사 사용자 참조
- `category_item_id`는 `WF_FORM_CATEGORY`, `reg_term_id`는 `WF_FORM_CYCLE` 그룹 항목을 서비스에서 검증
- `code_name`은 양식명이다. `reg_term`은 `reg_term_id`가 가리키는 항목명과 동기화
- `cata_type_code`는 `EgovConfigAppIdGen.codeIdGnrService`의 `tb_drafting_work_category` 3자리 설정으로 생성
- 현재 MCP에서 확인한 인덱스는 tenant/group/reviewer/approver/type/use/category/reg-term 조회용 인덱스다. `delete_status` 조건의 `(tenant_id, cata_type_code)` 부분 unique index는 현재 스키마 메타데이터에 없다.

### 2-22. tb_drafting_work_category_authority

| 컬럼                                | 타입         | 설명                   |
| ----------------------------------- | ------------ | ---------------------- |
| drafting_work_category_authority_id | bigserial    | 담당자 매핑 PK         |
| tenant_id                           | bigint       | 소속 테넌트 FK         |
| drafting_work_category_id           | bigint       | 기안양식 FK            |
| cata_type_code                      | varchar(3)   | 원본 양식 구분코드     |
| employee_no                         | varchar(10)  | 담당 사용자 식별값     |
| use_at / delete_status              | char/varchar | 사용/삭제 상태         |
| created_by / updated_by             | bigint       | 생성/수정 로그인 ID FK |
| created_at / updated_at             | timestamp    | 생성/수정 시각         |

제약/역할:

- `tb_tenant`, `tb_drafting_work_category`, `tb_login_account`를 참조
- `(tenant_id, drafting_work_category_id, employee_no)` unique
- 양식 담당자 매핑을 보존하는 HACCP 원본 테이블

### 2-23. tb_id_sequence

| 컬럼              | 타입      | 설명                 |
| ----------------- | --------- | -------------------- |
| generator_key     | varchar   | 발번 목적 키         |
| scope_key_1       | varchar   | 첫 번째 발번 범위 키 |
| scope_key_2       | varchar   | 두 번째 발번 범위 키 |
| last_issued_value | bigint    | 마지막 발급 숫자     |
| created_at        | timestamp | 생성 일시            |
| updated_at        | timestamp | 갱신 일시            |

제약/역할:

- `(generator_key, scope_key_1, scope_key_2)` 복합 PK로 조건별 발번 카운터를 분리
- `tenant_id` 없이 범위 키로 카운터를 구분
- 공통코드 상세코드는 그룹 ID를 `scope_key_1`로 사용하며, 기존 숫자 코드의 그룹별 최댓값을 초기값으로 사용
- `last_issued_value`는 0 이상

### 2-24. tb_electronic_approval_main

| 컬럼 | 타입 | 설명 |
|---|---|---|
| electronic_approval_id | bigserial | 결재 문서 PK |
| tenant_id | bigint | 소속 테넌트 FK |
| drafting_work_category_id | bigint | 선택 작성 양식 FK, 선택값 |
| document_type | varchar(40) | 문서 유형 코드 |
| document_no | varchar(40) | 사용자용 문서번호 (`EA-YYYYMMDD-NNNN`), tenant별 유일 |
| eabus_no | varchar(3) | 문서 유형별 번호 코드 (`DRAFTING=001`, `BUSINESS_CONTACT=008`, `EXPENSE_RESOLUTION=004`, `ATTENDANCE_APPLICATION=031`) |
| document_status | varchar(30) | 문서 상태 코드 |
| title | varchar(300) | 문서 제목 |
| contents_json | jsonb | Tiptap JSON 본문 |
| contents_html | text | 화면 렌더링/양식 호환 HTML |
| contents_text | text | 검색/요약용 평문 |
| drafter_id / updated_by | varchar(100) | 작성자/마지막 갱신 사용자 키 |
| drafter_name | varchar(150) | 작성자 이름 스냅샷 |
| drafter_department_name | varchar(150) | 작성 당시 부서명 |
| created_at / updated_at / submitted_at | timestamp | 생성/수정/최초 상신 시각 |
| deleted_yn | varchar(1) | 문서 논리 삭제 여부 (`N` 기본값, `Y` 삭제) |
| view_count | integer | 인증 사용자별 최초 상세 조회 누적 수 (`0` 이상) |

제약/역할:

- tenant와 기존 `tb_drafting_work_category` 양식을 참조한다. 양식의 tenant 일치는 서비스에서 검증한다.
- `(tenant_id, electronic_approval_id)` 복합 unique 키로 결재선의 tenant 일치를 강제한다.
- `(tenant_id, document_no)` unique로 tenant별 문서번호 중복을 방지한다. `ELECTRONIC_APPROVAL_NO`는 기존 `tb_id_sequence`에서 tenant/발급일별로 관리한다.
- `document_type`: `DRAFTING`, `BUSINESS_CONTACT`, `EXPENSE_RESOLUTION`, `ATTENDANCE_APPLICATION`
- `document_status`: `DRAFT`, `PENDING`, `IN_PROGRESS`, `REVISION_REQUESTED`, `COMPLETED`, `REJECTED`
- 현재 MCP에서 `eabus_no` NOT NULL 및 문서 유형별 일치 CHECK, `deleted_yn`의 Y/N CHECK, `view_count >= 0` CHECK를 확인했다.
- `view_count`는 인증 사용자가 상세 문서를 최초 조회할 때만 증가하며, 사용자별 중복 방지는 `tb_electronic_approval_view_history`에서 관리한다.
- 본문 원본은 문서작성 편집기의 JSON이며 HTML/평문은 렌더링/검색을 위한 파생 표현이다.

### 2-25. tb_electronic_approval_line_info

| 컬럼 | 타입 | 설명 |
|---|---|---|
| electronic_approval_line_id | bigserial | 결재선 행 PK |
| tenant_id / electronic_approval_id | bigint | tenant 및 결재 문서 복합 FK |
| stage_order / participant_order | integer | 결재 단계 및 단계 내 순서(1부터) |
| participant_type | varchar(20) | 참여 유형 (`APPROVAL`, `AGREEMENT`, `REFERENCE`, 서버 전용 `FINAL_CONFIRMATION`) |
| participant_user_id | varchar(100) | 작성 화면에서 선택한 사용자 키 |
| participant_name | varchar(150) | 참여자 이름 스냅샷 |
| participant_department_name | varchar(150) | 참여자 부서명 스냅샷 |
| action_status | varchar(20) | 처리 상태; 참조 행은 미확인 NULL, 확인 완료 `CONFIRMED`; 최종확인은 `WAITING`, `PENDING`, `CONFIRMED` |
| pending_at | timestamp | 해당 결재 단계가 활성화된 시각; 대기 전·참조 행은 NULL. 최종확인은 `PENDING` 및 `CONFIRMED`에서 NOT NULL |
| action_at | timestamp | 결재 처리 또는 참조/최종 확인 시각 |
| action_comment | text | 결재 처리 의견; 참조/최종 확인 행은 NULL |
| created_at | timestamp | 생성 시각 |

제약/역할:

- 결재 본문과 `(tenant_id, electronic_approval_id)` FK로 연결되며 본문 삭제 시 결재선은 cascade 삭제된다.
- 단계/참여자 순서는 unique로 제한한다. 일반 결재/합의/참조 참여자는 문서별 participant user 중복을 막고, 최종확인 참여자는 문서당 한 행만 허용하는 partial unique index를 사용한다. 기안자는 일반 결재 행과 `FINAL_CONFIRMATION` 행에 함께 나타날 수 있다.
- `action_status`: 결재/합의 `WAITING`, `PENDING`, `APPROVED`, `REJECTED`, `RETURNED`; 참조 `CONFIRMED`
- 현재 MCP에서 확인한 검사 제약은 `PENDING` 승인/합의 행의 `pending_at`을 필수로 하고, `WAITING` 및 `REFERENCE` 행의 처리 시각을 NULL로 제한한다. 날짜별 최종확인 migration은 서버 전용 행의 세 상태 조합을 추가한다.
- `REFERENCE` 미확인 행은 처리 필드가 모두 NULL이다. 확인 완료 행은 `action_status='CONFIRMED'`, `action_at` NOT NULL이며 `pending_at`, `action_comment`는 NULL이다.
- 승인/반려/보완요청 처리의 구조화된 값이 원본이며 공통 댓글 SYSTEM 행은 화면 타임라인 표시용이다.
- 참조 확인은 참조 행별 `CONFIRMED`/`action_at`에 저장하고 SYSTEM 이벤트 `REFERENCE_CONFIRMED`를 타임라인에 추가한다.
- 기안자 최종확인은 기안서의 최종 승인/반려 후 서버가 만든 `FINAL_CONFIRMATION` 행을 활성화해 대기시키며, 확인 완료를 `CONFIRMED`/`action_at`으로 저장하고 SYSTEM 이벤트 `FINAL_CONFIRMATION_CONFIRMED`를 타임라인에 추가한다. 배포 전 제출된 진행 중 기안서에 해당 행이 없으면 최종처리 트랜잭션에서 기안자 계정/문서 스냅샷으로 `PENDING` 행을 생성한다. 문서 상태는 변경하지 않는다.

### 2-26. tb_common_comment_like

| 컬럼 | 타입 | 설명 |
|---|---|---|
| comment_like_id | bigserial | 댓글 좋아요 PK |
| tenant_id | bigint | 소속 테넌트 FK |
| comment_id | bigint | 공통 댓글 FK |
| user_id | varchar(100) | 인증된 사용자 키 |
| created_at | timestamp | 좋아요 생성 시각 |

제약/역할:

- `(tenant_id, comment_id, user_id)` unique로 사용자별 중복 좋아요를 방지한다.
- `(tenant_id, comment_id)` 복합 FK로 다른 tenant의 댓글을 참조할 수 없다.
- unlike는 본인이 소유한 관계 행을 삭제한다. 좋아요 수는 관계 행을 집계한다.
- SYSTEM 댓글 좋아요는 서비스/API에서 거부한다.

### 2-27. tb_electronic_approval_line_template

| 컬럼 | 타입 | 설명 |
|---|---|---|
| template_id | bigserial | 사용자 결재선 템플릿 PK |
| tenant_id | bigint | 소속 tenant FK |
| owner_user_id | varchar(100) | 인증된 템플릿 소유 사용자 ID |
| eabus_no | varchar(3) | 문서번호 코드 (`001`, `008`, `004`, `031`) |
| template_name | varchar(100) | 사용자별 템플릿 이름 |
| created_at / updated_at | timestamp | 생성/수정 시각 |

제약/역할:

- `(tenant_id, owner_user_id, eabus_no, template_name)` unique로 같은 사용자의 같은 문서 종류에서 이름 중복을 방지한다.
- tenant FK 및 `(tenant_id, template_id)` unique 키로 템플릿 상세의 tenant 일치를 강제한다.
- 지원 문서 코드는 기안 `001`, 업무 `008`, 지출 `004`, 근태 `031`이다.
- 사용자 소유권은 API에서 인증 `LoginVO`의 tenant 및 사용자 ID로 제한한다.
- 현재 PostgreSQL MCP에서 해당 테이블, 제약 및 인덱스를 확인했다.

### 2-28. tb_electronic_approval_line_template_info

| 컬럼 | 타입 | 설명 |
|---|---|---|
| template_line_id | bigserial | 템플릿 참여자 행 PK |
| tenant_id / template_id | bigint | 템플릿 마스터 복합 FK |
| stage_order / participant_order | integer | 단계 및 단계 내 참여 순서(1부터) |
| participant_type | varchar(20) | `APPROVAL`, `AGREEMENT`, `REFERENCE` |
| participant_user_id | varchar(100) | 참여자 사용자 ID |

제약/역할:

- `(tenant_id, template_id)` 복합 FK로 동일 tenant 템플릿을 참조하고 마스터 삭제 시 상세를 cascade 삭제한다.
- `(tenant_id, template_id, stage_order, participant_order)` unique 및 양수 CHECK로 참여자 순서를 보호한다.
- 템플릿 내 participant user ID는 중복될 수 없다.
- 참여자 활성/tenant 검증은 템플릿 저장 및 불러오기 서비스에서 수행한다.
- 기안자 고정 단계는 상세에 저장하지 않으며 참조자는 결재/합의 단계 뒤에 정렬한다.
- 현재 PostgreSQL MCP에서 해당 테이블, 제약 및 인덱스를 확인했다.

### 2-29. tb_electronic_approval_view_history

| 컬럼 | 타입 | 설명 |
|---|---|---|
| view_history_id | bigserial | 조회 이력 PK |
| tenant_id | bigint | 소속 테넌트 FK |
| electronic_approval_id | bigint | 전자결재 문서 FK |
| login_id | bigint | 로그인 계정 FK |
| viewed_at | timestamp | 최초 상세 조회 시각 |

제약/역할:

- `(tenant_id, electronic_approval_id, login_id)` unique로 사용자별 문서 최초 조회만 기록한다.
- `(tenant_id, electronic_approval_id)` 복합 FK로 동일 tenant의 문서를 참조하며 문서 삭제 시 이력을 cascade 삭제한다.
- 상세 조회수 컬럼은 `tb_electronic_approval_main.view_count`에 저장한다.
- 현재 PostgreSQL MCP에서 해당 테이블, 제약 및 인덱스를 확인했다.

---

### 2-30. tb_electronic_approval_pin

| 컬럼 | 타입 | 설명 |
|---|---|---|
| tenant_id | bigint | 소속 tenant FK |
| user_id | bigint | 고정한 사용자 FK |
| electronic_approval_id | bigint | 고정한 전자결재 문서 FK |
| created_at | timestamp | 고정 생성 시각 |

제약/역할:

- `(tenant_id, user_id, electronic_approval_id)` 복합 PK로 사용자별 중복 고정을 차단한다. PK 인덱스의 `(tenant_id, user_id)` 선두 컬럼은 현재 사용자의 전체 고정 목록 조회를 지원한다.
- `tenant_id`와 `user_id`는 각각 `tb_tenant`와 `tb_user`를 참조하며, `(tenant_id, electronic_approval_id)` 복합 FK는 동일 tenant의 문서를 참조한다.
- 문서·사용자 또는 tenant가 실제 삭제되면 해당 pin 관계도 cascade 삭제한다.
- `idx_electronic_approval_pin_document`는 문서 FK 조회를 지원한다.
- 현재 PostgreSQL MCP에서 해당 테이블, FK 및 인덱스를 확인했다. 생성 이력은 [backend/DATABASE/20261020](../../backend/DATABASE/20261020) 및 [docs/database/20261020](20261020)에서 확인할 수 있다.

---

### 납품처 마스터 및 수주 참조 (2026-11-23, 작성 중·미적용)

- `tb_sales_destination`: `sales_destination_id`, `tenant_id`, `customer_id`,
  `destination_code`, `destination_name`, `business_no`, `address`, `contact_name`,
  `mobile_no`, `telephone_no`, `facsimile_no`, `remark` 및 생성·수정 이력을 가진다.
  거래처는 테넌트 복합 FK로 참조하고 납품처코드는 테넌트별 유일하다.
- `tb_sales_order_hd`에 nullable `sales_destination_id`, `billing_customer_id`를
  추가한다. 납품처는 수주 거래처·테넌트와 복합 FK로 연결되고 매출처는
  거래처·테넌트 복합 FK로 연결된다. 기존 주문은 변환하지 않는다.
- DDL과 보호된 롤백은 [20261123 변경 이력](20261123/20261123_003_change_sales_destination.md)을
  참고한다. 현재 작성 중이며 DB에 적용하지 않았다.

### tb_customer_info (MCP 확인: 2026-10-22)

| 컬럼 | 타입 | NULL | 기본값 | 설명 |
| --- | --- | --- | --- | --- |
| customer_id | bigint | 불가 | `nextval('tb_customer_info_customer_id_seq')` | 거래처 PK |
| tenant_id | bigint | 불가 | 없음 | 소속 tenant |
| customer_code | varchar | 불가 | 없음 | 거래처 코드 |
| customer_name | varchar | 불가 | 없음 | 거래처명 |
| cust_name_abbr | varchar | 가능 | 없음 | 거래처 약칭 |
| president_name | varchar | 가능 | 없음 | 대표자명 |
| business_no | varchar | 가능 | 없음 | 사업자등록번호 |
| jurid_no | varchar | 가능 | 없음 | 법인등록번호 |
| business_status_1 | varchar | 가능 | 없음 | 업태 |
| business_item_1 | varchar | 가능 | 없음 | 종목 |
| post_code | varchar | 가능 | 없음 | 우편번호 |
| address | varchar | 가능 | 없음 | 주소 |
| telephone_no | varchar | 가능 | 없음 | 전화번호 |
| facsimile_no | varchar | 가능 | 없음 | 팩스번호 |
| cust_memo | varchar | 가능 | `''` | 메모 |
| use_at | char(1) | 불가 | `'Y'` | 사용 여부 (`Y`/`N`) |
| created_by | bigint | 가능 | 없음 | 생성 사용자 ID |
| created_at | timestamp without time zone | 불가 | `CURRENT_TIMESTAMP` | 생성 일시 |
| updated_by | bigint | 가능 | 없음 | 최종 수정 사용자 ID |
| updated_at | timestamp without time zone | 불가 | `CURRENT_TIMESTAMP` | 최종 수정 일시 |

제약 및 관계:

- `tb_customer_info_pkey`: `PRIMARY KEY (customer_id)`
- `uq_customer_id_tenant_id`: `UNIQUE (customer_id, tenant_id)`
- `uq_tb_customer_info_tenant_code`: `UNIQUE (tenant_id, customer_code)`
- `tb_customer_info_tenant_id_fkey`: `tenant_id`가 `tb_tenant(tenant_id)`를 참조하며 tenant 삭제 시 cascade 된다.
- `tb_customer_info_use_at_check`: `use_at`은 `Y` 또는 `N`만 허용한다.

`tb_customer_info_customer_id_seq`는 기존 customer ID 기본값이며 그대로 유지한다. 거래처 코드는 기존 전자정부 ID Generator의 `public.ids` 카운터 중 `table_name = 'tb_customer_info'` 행을 사용한다. `20261022_005` migration은 기존 1~6자리 숫자 거래처 코드의 최댓값보다 큰 `next_id`를 설정하고, 기존 카운터가 더 크면 그 값을 보존한다. 앱의 `customerCodeIdGnrService`는 `IDS` 테이블/`tb_customer_info` 키, 6자리 zero-padding, block size 1을 사용한다. 신규 테이블이나 시퀀스는 만들지 않는다. migration은 작성 완료 상태이며 실제 DB에는 적용하지 않았다. 상세 스크립트는 [backend/DATABASE/20261022](../../backend/DATABASE/20261022) 및 [docs/database/20261022](20261022) 참고.

#### 거래처명 고유성 추가 (2026-10-23, 적용 예정)

- `20261023_001`은 `uq_tb_customer_info_tenant_name` unique index on `(tenant_id, btrim(customer_name))`를 정의한다. 사용/미사용을 모두 포함하고 대소문자는 구분한다. 기존 NULL 허용 계약은 바꾸지 않으며 저장 API의 이름 필수 검사를 유지한다.
- 기본 DB `s-erp-postgresql-readonly`의 테이블/컬럼/인덱스 metadata 확인 결과 이름 unique index는 없고 코드 unique index는 `uq_tb_customer_info_factory_customer_code`였다. 이 DB의 `customer_name`은 nullable이다. 위 2026-10-22 tenant 전용 DB 정보와 구분하며 현재 DB 계약을 동일하다고 간주하지 않는다.
- 실제 DB 미적용. 현재 이름 중복 데이터 유무는 업무 행을 조회하지 않아 미확인이다. 중복이 있으면 migration은 명시적 오류로 중단하고 데이터는 자동 변경하지 않는다.
- [변경 이력 및 배포/롤백 절차](20261023/20261023_001_change_customer_name_unique.md), [backend 사본](../../backend/DATABASE/20261023) 참고.

### 2026-10-23 사업자번호 고유 인덱스 추가 계획 (미적용)

- `20261023_002`는 `uq_tb_customer_info_tenant_business_no` on `(tenant_id, regexp_replace(business_no, '[^0-9]', '', 'g'))`를 정의한다. 같은 tenant의 사용/미사용 번호를 숫자로 비교하고 앞자리 0을 유지한다.
- 숫자 정규화 결과가 빈 문자열인 행과 NULL은 부분 인덱스에서 제외한다. 기존 nullable 계약과 저장 표기는 바꾸지 않는다.
- 기본 DB MCP metadata에서 사업자번호 고유 인덱스가 없는 것을 확인했다. 업무 행은 조회하지 않아 현재 중복 여부는 미확인이다. migration은 잠금 후 기존 중복이 있으면 데이터 변경 없이 중단한다.
- 실제 DB에 적용하지 않았다. 인덱스 적용 전에는 서버 사전 조회만으로 동시 중복을 완전히 방어할 수 없다.
- [변경 이력 및 배포/롤백 절차](20261023/20261023_002_change_customer_business_no_unique.md), [backend 사본](../../backend/DATABASE/20261023) 참고.

### tb_material_info (MCP 확인: 2026-10-22)

기존 테이블을 변경하지 않고 품목관리 API를 연결한다. 다음은 지정 tenant MCP의 컬럼·주석·제약 메타데이터 확인 결과이며 업무 데이터 행은 조회하지 않았다.

테이블이 없는 신규 환경용 [생성 SQL](20261022/20261022_010_create_material_schema.sql)을 추가했다. `public.tb_tenant` 준비 후 생성 SQL을 실행하고, 기존 `public.ids`가 준비된 상태에서 [채번 초기화 SQL](20261022/20261022_010_material_code_id_generator.sql)을 적용한다. 이미 테이블이 있는 환경에서는 생성 SQL을 실행하지 않는다. [생성 롤백](20261022/20261022_010_rollback_material_schema.sql)은 신규 생성한 빈 테이블만 삭제하며 데이터가 있거나 외부 의존 객체가 있으면 실패한다. IDS 카운터는 보존한다. 실제 DB에 실행하지 않았다.

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| material_id | bigint | NOT NULL, 기본 sequence | PK |
| tenant_id | bigint | NOT NULL | tb_tenant FK |
| material_code | varchar(20) | NOT NULL | tenant 내 유일한 품목코드 |
| material_name | varchar(200) | NOT NULL | 품목명 |
| material_eng_name, material_model_name | varchar(200) | NULL | 영문명/모델명 |
| material_spec, material_spec2 | varchar(100) | NULL | 규격/규격2 |
| material_weight | bigint | NULL | 중량 |
| unit, material_quality | varchar(6) | NULL | 단위/재질 |
| material_type_code | varchar(14) | NOT NULL | 품목계정코드 |
| customer_code | varchar(10) | NULL | 제조사 코드 |
| safe_invoice | double precision | NULL | 안전재고(기존 컬럼명 유지) |
| accounting_code | varchar(7) | NULL | 회계코드 |
| warehouse_code, drawing | varchar(10) | NULL | 창고코드/도면번호 |
| etc, manufactory | varchar(100) | NULL | 비고/제조 |
| part_no | varchar(30) | NULL | Part No |
| deleted_at | timestamp | NULL | 삭제일시 |
| mat_cata_type | varchar(10) | NOT NULL, 빈 문자열 | 품목분류 |
| location | varchar(1000) | NULL | 위치정보 |
| item_type | varchar(10) | NULL | 품목계정 |
| search_item_name | varchar(200) | NULL | 통합검색명칭 |
| item_barcode, material_no, kfda_report_no | varchar(20) | NULL | 바코드/품목번호/품목보고번호 |
| delete_status | varchar(10) | NOT NULL, N | 삭제여부 |
| created_by, updated_by | varchar(10) | NULL | 감사 사용자 ID 문자열 |
| created_at, updated_at | timestamp | NULL | 감사 시각 |
| material_kind, store_method | varchar(50) | NULL | MATERIAL_TYPE/STORE_METHOD 공통코드 |
| expiryed_status | varchar(10) | NOT NULL, NONE | NONE/DAY/MONTH/YEAR CHECK |
| expiryed_count | integer | NULL | NULL 또는 양수 CHECK |

- 추가 CHECK `ck_tb_material_info_expiryed_pair`: `NONE`이면 `expiryed_count IS NULL`, `DAY`/`MONTH`/`YEAR`이면 양수여야 한다. 기존 기준/숫자 CHECK를 보완한다. [변경 이력과 적용/롤백 SQL](20261023/20261023_004_change_material_expiry_count.md)은 작성했으며 실제 DB에는 적용하지 않았다.
- 단위중량·PKG(2026-12-01, 미적용): `material_weight`를 `bigint`→`numeric(19,6)`(단위중량, 소수 허용)으로 넓히고 `pkg_weight`·`pkg_qty numeric(19,6)`(NULL 허용)과 CHECK `ck_tb_material_info_weights_nonneg`(0 이상)를 추가한다. PKG수량 = PKG중량 ÷ 단위중량은 서버·화면이 계산·검증한다. [변경 이력](20261201/20261201_005_change_alter_material_weight_add_pkg.md), [SQL](20261201/20261201_005_alter_material_weight_add_pkg.sql), [롤백](20261201/20261201_005_rollback.sql).
- 상위·하위 품목(2026-12-01, 미적용): `parent_material_id bigint NULL`(복합 FK `fk_tb_material_info_parent (parent_material_id, tenant_id) → (material_id, tenant_id)`, 자기 참조 금지 CHECK `ck_tb_material_info_parent_not_self`)과 `use_at varchar(1) NOT NULL DEFAULT 'Y'`(CHECK `ck_tb_material_info_use_at`), 인덱스 `ix_tb_material_info_tenant_parent (tenant_id, parent_material_id) WHERE parent_material_id IS NOT NULL`. 상위·하위 규칙은 서버가 검증한다. [변경 이력](20261201/20261201_003_change_add_material_parent_and_use.md), [SQL](20261201/20261201_003_add_material_parent_and_use.sql), [롤백](20261201/20261201_003_rollback.sql).
- PK: `material_id`; unique: `(material_id, tenant_id)`, `(tenant_id, material_code)`; FK: `tenant_id → tb_tenant`.
- 별도 B-tree 인덱스: `ix_tb_material_info_material_name (material_name)`, `ix_tb_material_info_tenant_id (tenant_id)`. 기본 시퀀스는 BIGSERIAL 소유 `tb_material_info_material_id_seq`다.
- 조회/수정은 인증 tenant 및 `delete_status = 'N' AND deleted_at IS NULL` 조건으로 제한한다. 코드 중복 검사는 삭제 행을 포함한다.
- 품목코드는 `materialCodeIdGnrService`의 기존 IDS/`tb_material_info` 키, 6자리, block size 1을 사용한다. `20261022_010`은 기존 1~6자리 숫자 품목코드 최댓값 다음 값으로 카운터를 초기화하며 더 높은 카운터를 유지한다. SQL은 작성만 했으며 현재 DB에 적용하지 않았다.

### tb_material_images (2026-12-02, 미적용)

품목당 여러 장의 이미지를 DB 바이너리로 보관한다. 품목 목록 조회는 이 테이블을 읽지 않고, 미리보기에서 한 품목씩 조회한다. [변경 이력](20261202/20261202_011_change_create_material_images.md), [SQL](20261202/20261202_011_create_material_images.sql), [롤백](20261202/20261202_011_rollback_create_material_images.sql). 실제 DB에는 적용하지 않았다(MCP로 `tb_material_info`의 `UNIQUE (material_id, tenant_id)`와 감사 컬럼 `varchar` 형식만 확인).

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| image_id | bigint | NOT NULL, BIGSERIAL | PK |
| tenant_id | bigint | NOT NULL | 테넌트 |
| material_id | bigint | NOT NULL | 품목 ID. 복합 FK `(material_id, tenant_id) → tb_material_info`, ON DELETE CASCADE |
| file_name | varchar(200) | NOT NULL | 원본 파일명(경로 제거) |
| content_type | varchar(30) | NOT NULL | `image/png`·`image/jpeg`·`image/webp` CHECK |
| file_size | integer | NOT NULL | 바이트, 1 이상 3145728 이하 CHECK |
| sort_seq | integer | NOT NULL, 0 | 표시 순서(등록 시 현재 최대+1) |
| image_data | bytea | NOT NULL | 이미지 내용(저장 방식 EXTERNAL) |
| created_by, updated_by | varchar(10) | NULL | 감사 사용자 ID 문자열 |
| created_at, updated_at | timestamp | NOT NULL, now() | 감사 시각 |

- 인덱스 `ix_tb_material_images_tenant_material (tenant_id, material_id, sort_seq, image_id)`.
- 형식 시그니처·장수(품목당 5장)·3MB 한도는 서버가 검증하고 `tb_material_info` 행을 `FOR UPDATE`로 잠근 뒤 장수와 `sort_seq`를 정한다. 변경 이력은 `tb_system_change_history`(`MATERIAL`)에 이미지 이름 목록·장수로 남긴다.

### tb_material_lot (2026-12-02 생성)

품목별 LOT 마스터. 입고(MI) 등 업무 서비스가 `MaterialLotService.issueLot`으로 발급한다. 채번 규칙은 [품목 LOT 채번 상세사양서](../spec/20261202/20261202_014_품목LOT채번_상세사양서.md)를 따른다.

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| lot_id | bigserial | NOT NULL | PK |
| tenant_id | bigint | NOT NULL | tb_tenant FK |
| material_id | bigint | NOT NULL | `(material_id, tenant_id)` → tb_material_info FK |
| lot_no | varchar(50) | NOT NULL | 테넌트 내 고유. 관리품목: 약어+년4+월1(1~9,A~C)+일1(1~9,A~V)+36진수 순번4. 미관리: X+품목코드 |
| manufacture_dt | date | NULL | 제조일(미관리 고정 LOT는 NULL) |
| expire_dt | date | NULL | 소비기한. 제조일 이상 |
| receipt_dt | date | NULL | 최초 유효 입고일 |
| use_at | char(1) | NOT NULL, 'Y' | 사용 여부 Y/N |
| remark | varchar(500) | NULL | 비고 |
| created_by, updated_by | varchar(100) | NULL | 등록·수정자 로그인 ID |
| created_at | timestamp | NOT NULL, now | 등록(채번) 일시 |
| updated_at | timestamp | NULL | 수정 일시 |

- 제약: PK `pk_tb_material_lot`, UNIQUE `uq_material_lot_tenant_id (tenant_id, lot_id)`, `uq_material_lot_tenant_no (tenant_id, lot_no)`, FK `fk_material_lot_tenant`, `fk_material_lot_material`, CHECK `ck_material_lot_no`, `ck_material_lot_use`, `ck_material_lot_expire`.
- 인덱스: `ix_material_lot_tenant_material (tenant_id, material_id)`, 부분 인덱스 `ix_material_lot_tenant_expire (tenant_id, expire_dt) WHERE use_at='Y' AND expire_dt IS NOT NULL`.
- 관리품목 순번은 `tb_id_sequence`(`generator_key='MATERIAL_LOT'`, `scope_key_1=tenant_id`, `scope_key_2=약어-yyyyMMdd`)를 쓴다.
- [변경 이력과 생성/롤백 SQL](20261202/20261202_014_change_material_lot_schema.md), [backend 사본](../../backend/DATABASE/20261202). 로컬 개발 DB(`s-erp_central_dev`)에 2026-12-02 적용했다.

### 재고 3단 테이블 (2026-12-02 생성)

수불 이력 + 현재고 + 년월별 재고(수량만). 재고 단위는 `tenant_id + warehouse_id + location_code + material_id + lot_id`이다. `location_code`는 WMS 정책 `WAREHOUSE_MANAGE_LOCATION`을 쓸 때만 값을 넣고, 쓰지 않으면 `''`이다. 상세: [재고 3단 테이블 상세사양서](../spec/20261202/20261202_015_재고3단테이블_상세사양서.md).

#### tb_stock_ledger (수불 이력, 추가만)

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| stock_ledger_id | bigserial | NOT NULL | PK |
| tenant_id | bigint | NOT NULL | tb_tenant FK |
| posting_dt | date | NOT NULL | 수불일자(월 귀속) |
| io_type | varchar(50) | NOT NULL | OPENING, PURCHASE_RECEIPT, PURCHASE_OUTBOUND, TRANSFER_IN/OUT, ADJUST_IN/OUT, RETURN_OUT |
| io_sign | smallint | NOT NULL | +1/−1. 반대분개는 원 유형의 반대 부호 |
| io_qty | numeric(19,6) | NOT NULL | 수량(> 0) |
| warehouse_id | bigint | NOT NULL | tb_warehouse FK |
| location_code | varchar(50) | NOT NULL, '' | Location(WMS 미사용 '') |
| material_id | bigint | NOT NULL | `(material_id, tenant_id)` → tb_material_info |
| lot_id | bigint | NOT NULL | `(tenant_id, lot_id)` → tb_material_lot |
| source_type, source_no | varchar(50) | NULL | 원천 문서 종류·번호 |
| source_id, source_detail_id | bigint | NULL | 원천 헤더·상세 ID |
| reverse_ledger_id | bigint | NULL | 반대분개 대상(자기참조 FK, 부분 UNIQUE) |
| remark | varchar(500) | NULL | 비고 |
| created_by | varchar(100) | NULL | 등록자 |
| created_at | timestamp | NOT NULL, now | 등록일시 |

- CHECK: `io_qty > 0`, `io_sign IN (1,-1)`, io_type 목록, 부호 규칙(`ck_stock_ledger_sign_rule`), 공백 없는 location, 자기 자신 반대분개 금지.
- 인덱스: `ix_stock_ledger_stock_key (tenant_id, material_id, warehouse_id, location_code, lot_id, posting_dt)`, `ix_…_tenant_posting_dt`, `ix_…_source (tenant_id, source_type, source_detail_id)`, `ix_…_tenant_lot`, `uq_stock_ledger_reverse (reverse_ledger_id) WHERE NOT NULL`.

#### tb_stock_onhand (현재고)

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| stock_onhand_id | bigserial | NOT NULL | PK |
| tenant_id, warehouse_id, location_code, material_id, lot_id | | NOT NULL | 재고 단위. UNIQUE `uq_stock_onhand_stock_key` |
| stock_qty | numeric(19,6) | NOT NULL, 0 | 현재 수량(마이너스 허용 여부는 서비스·정책) |
| created_by, updated_by | varchar(100) | NULL | 등록·최종 반영자 |
| created_at / updated_at | timestamp | NOT NULL, now / NULL | 등록·최종 반영 일시 |

- 인덱스: `ix_stock_onhand_tenant_material`, `ix_stock_onhand_tenant_lot`. FK는 수불 이력과 같다.

#### tb_stock_monthly (년월별 재고)

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| stock_monthly_id | bigserial | NOT NULL | PK |
| tenant_id, stock_month, warehouse_id, location_code, material_id, lot_id | | NOT NULL | UNIQUE `uq_stock_monthly_stock_key`. stock_month는 YYYYMM |
| begin_qty, in_qty, out_qty, end_qty | numeric(19,6) | NOT NULL, 0 | 기초·입고·출고·기말 |
| closed_at / closed_by | timestamp / varchar(100) | NULL | 월 마감(둘 다 있거나 둘 다 없음) |
| created_by, updated_by, created_at, updated_at | | | 감사 |

- CHECK: stock_month 형식, `in_qty/out_qty >= 0`, `end_qty = begin_qty + in_qty - out_qty`, 마감 쌍, location 공백.
- 인덱스: `ix_stock_monthly_tenant_material (tenant_id, material_id, stock_month)`.
- 2026-12-04(20261204_014): 재고 3단 모두 `(tenant_id, warehouse_id, location_code)` → `tb_warehouse_location` FK(`fk_stock_ledger_location`, `fk_stock_onhand_location`, `fk_stock_monthly_location`)를 추가한다. 미지정은 `''`(창고별 미지정 시스템 행)이다.
- [변경 이력과 생성/롤백 SQL](20261202/20261202_015_change_purchase_stock_schema.md), [backend 사본](../../backend/DATABASE/20261202). 로컬 개발 DB(`s-erp_central_dev`)에 2026-12-02 적용했다. 2026-12-03 [20261202_004 이름 변경](20261202/20261202_016_change_rename_stock_tables.md)으로 `purchase` 접두어를 뺐다(구매·생산·영업 공통).

### 창고 Location 마스터·품목 보관위치 (2026-12-04, 미적용)

창고별 Location과 품목 기본 보관위치. 재고 3단·가입고 상세·입고 상세의 `location_code`가 이 마스터를 FK로 참조한다. 창고마다 `location_code=''`인 "미지정" 시스템 행이 있다. [상세사양서](../spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md), [변경 이력과 생성/롤백 SQL](20261204/20261204_009_change_warehouse_location_schema.md), [backend 사본](../../backend/DATABASE/20261204).

#### tb_warehouse_location (Location 마스터)

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| location_id | bigserial | NOT NULL | PK `pk_warehouse_location` |
| tenant_id | bigint | NOT NULL | tb_tenant FK(ON DELETE CASCADE) |
| warehouse_id | bigint | NOT NULL | tb_warehouse FK. 테넌트 일치는 서비스 검증 |
| location_code | varchar(50) | NOT NULL | 창고 안 고유 코드. 미지정 시스템 행은 `''`. 생성 후 변경 불가 |
| location_name | varchar(100) | NOT NULL | 이름(미지정 행은 "미지정") |
| system_at | char(1) | NOT NULL, 'N' | 미지정 시스템 행 여부 |
| use_at | char(1) | NOT NULL, 'Y' | 사용 여부. N은 추가 입고 불가(재고 조회·사용 가능) |
| sort_order | integer | NOT NULL, 0 | 정렬 |
| remark | varchar(500) | NULL | 비고 |
| created_by, updated_by | bigint | NULL | 사용자 ID(tb_warehouse와 같은 방식) |
| created_at / updated_at | timestamp | NOT NULL, now / NULL | 등록·수정 일시 |

- UNIQUE `uq_warehouse_location_key (tenant_id, warehouse_id, location_code)`: 재고 3단·가입고·입고 상세·품목 지정의 FK 대상
- CHECK
  - `location_code = btrim(location_code)`
  - `(system_at='Y') = (location_code='')`
  - 시스템 행은 `use_at='Y'`
  - Y/N 값
- 인덱스 `ix_warehouse_location_list (tenant_id, warehouse_id, sort_order, location_code)`

#### tb_warehouse_location_material (품목 보관위치 지정)

| 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- |
| location_material_id | bigserial | NOT NULL | PK |
| tenant_id, warehouse_id, location_code | | NOT NULL | `(tenant_id, warehouse_id, location_code)` → tb_warehouse_location FK. 미지정(`''`)은 CHECK로 금지 |
| material_id | bigint | NOT NULL | `(material_id, tenant_id)` → tb_material_info FK |
| default_at | char(1) | NOT NULL, 'N' | 기본 위치 여부(입고 시 자동 설정) |
| created_by, updated_by | bigint | NULL | 사용자 ID |
| created_at / updated_at | timestamp | NOT NULL, now / NULL | 등록·수정 일시 |

- UNIQUE `uq_location_material (tenant_id, warehouse_id, location_code, material_id)`: 한 품목을 여러 Location에 지정할 수 있다.
- 부분 UNIQUE `uq_location_material_default (tenant_id, warehouse_id, material_id) WHERE default_at='Y'`: 품목+창고 기본 위치는 1개다.
- 인덱스 `ix_location_material_material (tenant_id, material_id)`

### ids (전자정부 ID Generator 관리 테이블)

| 컬럼 | 타입 | NULL | 기본값 | 설명 |
| --- | --- | --- | --- | --- |
| table_name | varchar | 불가 | 없음 | 전자정부 ID Generator의 테이블 키 |
| next_id | bigint | 불가 | `1` | 다음 발급 값 |
| created_at | timestamp without time zone | 불가 | `CURRENT_TIMESTAMP` | 생성 일시 |
| updated_at | timestamp without time zone | 불가 | `CURRENT_TIMESTAMP` | 갱신 일시 |

- MCP에서 확인한 PK는 `ids_pkey (table_name)`이다.
- eGov generator가 신규 키를 최초 요청에서 바로 생성하면 `0`을 반환하므로, 거래처 자동 코드는 migration에서 기존 코드 최댓값을 기준으로 미리 초기화한다.
- 테이블과 스키마는 기존 것을 사용하며 거래처/품목별 generator row만 추가/상향한다.

### tb_sales_order_hd / tb_sales_order_dt

20261124_004 적용 후 대상 수량·금액 컬럼 타입을 표시한다. 읽기 전용 DB MCP로 대상 컬럼을 확인했다.

`20261026_008` 생성 DDL을 기준으로 한다. 2026-10-28 기본 MCP 메타데이터에서 두 테이블의 존재와 컬럼을 확인했다.
아래 audit 타입은 `20261028_009` 변경 후 계약이며, 조회 당시 실제 DB의 `created_by`, `updated_by`는 아직 `varchar(10)`이다.
이번 확장 SQL은 사용자가 실제 DB에 적용했다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
| --- | --- | --- | --- | --- |
| `tb_sales_order_hd` | `sales_order_id` | `bigserial` | NOT NULL | 헤더 PK |
|  | `tenant_id` | `bigint` | NOT NULL | tenant FK |
|  | `order_no` | `varchar(30)` | NOT NULL | tenant별 고유 수주번호 |
|  | `order_dt` | `date` | NOT NULL | 수주일자 |
|  | `customer_id` | `bigint` | NOT NULL | 거래처 FK |
|  | `quot_no` | `varchar(30)` | NULL | 견적번호; 현 DB에 견적 테이블이 없어 FK 없음 |
|  | `delivery_dt` | `date` | NULL | 헤더 납기일자 |
|  | `delivery_place` | `varchar(200)` | NULL | 납품장소 |
|  | `delivery_method` | `varchar(50)` | NULL | 배송방법 |
|  | `status` | `varchar(20)` | NOT NULL, `수주등록` | 수주상태 |
|  | `total_amt` | `numeric(19,6)` | NULL, `0` | 수주 총금액 |
|  | `remark` | `varchar(500)` | NULL | 비고 |
|  | `receipt_method` | `varchar(30)` | NULL (이력 `20261208_002` = migrations 1101 적용 후) | 접수방법. 공통코드 `SALES_RECEIPT_METHOD`의 item_code. 필수 검증은 서비스, 기존 행은 NULL |
|  | `order_type` | `varchar(30)` | NULL (이력 `20261208_002` = migrations 1101 적용 후) | 수주구분. 공통코드 `SALES_ORDER_TYPE`의 item_code. 필수 검증은 서비스, 기존 행은 NULL |
|  | `tax_type` | `varchar(20)` | NOT NULL, `TAXABLE` (이력 `20261208_004` = migrations 1103 적용 후) | 부가세구분. 공통코드 `SALES_TAX_TYPE`의 item_code(TAXABLE 과세, ZERO_RATED 영세, EXEMPT 면세) |
|  | `vat_included_at` | `char(1)` | NOT NULL, `N`, CHECK `Y`/`N` (이력 `20261208_004` = migrations 1103 적용 후) | 부가세 포함 여부. 영세·면세는 서비스에서 Y 불가 |
|  | `use_at` | `char(1)` | NOT NULL, `Y` | 사용 여부 (`Y`/`N`) |
|  | `created_by`, `updated_by` | `varchar(100)` (변경 적용 후) | NULL | 생성/수정 로그인 코드; 원본 `tb_login_account.login_code`와 길이 일치 |
|  | `created_at` | `timestamp without time zone` | NOT NULL, `CURRENT_TIMESTAMP` | 생성 일시 |
|  | `updated_at` | `timestamp without time zone` | NULL | 수정 일시 |
| `tb_sales_order_dt` | `sales_order_detail_id` | `bigserial` | NOT NULL | 상세 PK |
|  | `sales_order_id` | `bigint` | NOT NULL | 헤더 FK |
|  | `tenant_id` | `bigint` | NOT NULL | 헤더와 동일 tenant인지 복합 FK로 보장 |
|  | `line_no` | `int` | NOT NULL | 수주 라인 번호 |
|  | `material_id` | `bigint` | NOT NULL | 품목 FK |
|  | `order_qty`, `unit_price`, `supply_amt`, `vat_amt`, `total_amt`, `shipped_qty` | `numeric(19,6)` | 주문/금액 NOT NULL, VAT/출하수량 NULL 기본 `0` | 수량 및 금액 |
|  | `delivery_dt` | `date` | NULL | 라인 납기일자 |
|  | `line_status` | `varchar(20)` | NULL, `대기` | 라인 상태 |

- 헤더는 `sales_order_id` 단일 PK이며 `(tenant_id, order_no)`를 unique로 제한한다. 상세도 독립된 `sales_order_detail_id` PK를 사용하고 `(sales_order_id, line_no)`를 unique로 제한한다.
- 거래처와 품목 FK는 각각 `(customer_id, tenant_id)` 및 `(material_id, tenant_id)`이며, 상세-헤더 FK `(sales_order_id, tenant_id)`가 tenant 경계를 보장한다. 헤더 삭제 시 상세는 cascade 삭제된다.
- 수주상태 허용값은 `수주등록`, `생산대기`, `생산중`, `출하완료`, `취소`이며 `use_at`은 `Y`/`N`이다.
- [생성 SQL](20261026/20261026_008_create_sales_order_schema.sql), [롤백 SQL](20261026/20261026_008_rollback_sales_order_schema.sql), [변경 이력](20261026/20261026_008_change_sales_order_schema.md) 및 [backend 사본](../../backend/DATABASE/20261026) 참고.
- 감사 사용자 길이 보정: [확장 SQL](20261028/20261028_009_expand_sales_order_audit_columns.sql), [안전 롤백](20261028/20261028_009_rollback_sales_order_audit_columns.sql), [변경 이력](20261028/20261028_009_change_sales_order_audit_columns.md). 신규 환경에서도 기존 생성 DDL 후 확장 SQL을 적용한다.

### tb_sales_quotation_hd / tb_sales_quotation_dt (2026-11-16)

20261124_004 적용 후 대상 수량·금액 컬럼 타입을 표시한다. 읽기 전용 DB MCP로 대상 컬럼을 확인했다.

`20261116_002`에서 견적 헤더·상세 저장 구조를 추가한다. 최초 확인 당시 견적 테이블이 없었으나 현재 기본 DB MCP에서 테이블과 대상 수량·금액 컬럼이 확인되었다. 나머지 상세 계약은 설계 기준이다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_sales_quotation_hd` | `quotation_id` | `bigserial` | NOT NULL | 헤더 PK |
|  | `tenant_id` | `bigint` | NOT NULL | 소유 테넌트 |
|  | `quotation_no` | `varchar(30)` | NOT NULL | 테넌트별 견적번호 |
|  | `quotation_dt` | `date` | NOT NULL | 견적작성일 |
|  | `submit_dt` | `date` | NULL | 견적제출일 |
|  | `customer_id` | `bigint` | NOT NULL | 거래처 FK |
|  | `customer_reference`, `incoterms`, `payment_term`, `valid_term`, `currency_code` | `varchar` | NULL | 견적 참조·조건·화폐 |
|  | `remark` | `varchar(500)` | NULL | 비고 |
|  | `supply_amt`, `vat_amt`, `total_amt` | `numeric(19,6)` | NOT NULL, 기본 `0` | 공급가·부가세·총액 |
|  | `use_at` | `char(1)` | NOT NULL, 기본 `Y` | 사용 여부 (`Y`/`N`) |
|  | `created_by`, `updated_by` | `varchar(100)` | NULL | 생성/수정 로그인 코드 |
|  | `created_at` | `timestamp without time zone` | NOT NULL, `CURRENT_TIMESTAMP` | 생성 일시 |
|  | `updated_at` | `timestamp without time zone` | NULL | 수정 일시 |
| `tb_sales_quotation_dt` | `quotation_detail_id` | `bigserial` | NOT NULL | 상세 PK |
|  | `quotation_id`, `tenant_id` | `bigint` | NOT NULL | 헤더 및 tenant 복합 FK |
|  | `line_no` | `integer` | NOT NULL | 견적 라인 번호 |
|  | `material_id` | `bigint` | NULL | 선택한 품목 마스터 FK; 직접 입력이면 NULL |
|  | `material_code` | `varchar(20)` | NULL | 품목코드 스냅샷 |
|  | `material_name` | `varchar(200)` | NOT NULL | 품목명 스냅샷 |
|  | `material_spec` | `varchar(100)` | NULL | 품목규격 스냅샷 |
|  | `unit` | `varchar(6)` | NULL | 단위 스냅샷 |
|  | `quotation_qty`, `line_amt` | `numeric(19,6)` | NOT NULL | 수량·상세 금액 |
|  | `unit_price` | `numeric(19,6)` | NULL (이력 `20261208_001` = migrations 1100 적용 후, 적용 전 NOT NULL) | 견적단가. 선택 입력이며 없으면 NULL, 이때 `line_amt`는 0. CHECK `unit_price >= 0`은 유지 |
|  | `remark` | `varchar(500)` | NULL | 상세 비고 |

- 헤더의 `(tenant_id, quotation_no)`와 상세의 `(quotation_id, line_no)`는 unique이며, 헤더-상세 및 선택 품목 FK는 tenant 일치 범위를 포함한다.
- 수주 `tb_sales_order_hd.quot_no`는 기존 optional string 계약을 유지하며 이 변경에서 수정하지 않는다.
- [생성 SQL](20261116/20261116_002_create_sales_quotation_schema.sql), [롤백 SQL](20261116/20261116_002_rollback_sales_quotation_schema.sql), [변경 이력](20261116/20261116_002_change_sales_quotation_schema.md) 및 [backend 사본](../../backend/DATABASE/20261116) 참고.

### tb_sales_delivery_hd / tb_sales_delivery_dt (2026-11-04)

20261124_004 적용 후 대상 수량·금액 컬럼 타입을 표시한다. 읽기 전용 DB MCP로 대상 컬럼을 확인했다.

수주 연계 납품과 수주 없는 직납품을 별도 문서로 관리한다. 최초 확인 당시 납품 테이블이 없었으나 현재 기본 DB MCP에서 테이블과 대상 수량·금액 컬럼이 확인되었다. 나머지 상세 계약은 설계 기준이다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_sales_delivery_hd` | `sales_delivery_id` | `bigserial` | NOT NULL, PK | 납품 ID |
| | `tenant_id` | `bigint` | NOT NULL | 소유 테넌트 |
| | `delivery_no` | `varchar(30)` | NOT NULL | tenant별 유일 납품번호, SD-일자-순번 |
| | `delivery_dt` | `date` | NOT NULL | 납품일자 |
| | `delivery_type` | `varchar(10)` | NOT NULL | ORDER 수주납품 / DIRECT 직납품 |
| | `customer_id` | `bigint` | NOT NULL | tenant 복합 거래처 FK |
| | `sales_order_id` | `bigint` | NULL | 대표 수주 ID, 직납품 NULL |
| | `delivery_place`, `delivery_method` | `varchar(200)`, `varchar(50)` | NULL | 납품장소/배송방법 |
| | `total_amt` | `numeric(19,6)` | NOT NULL, 0 | 상세 합계 합산 |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `use_at` | `char(1)` | NOT NULL, Y | 논리삭제 시 N |
| | `created_by`, `updated_by` | `varchar(100)` | NULL | 등록/수정 로그인 코드 |
| | `created_at`, `updated_at` | `timestamp without time zone` | 생성 NOT NULL/CURRENT_TIMESTAMP, 수정 NULL | 감사 일시 |
| `tb_sales_delivery_dt` | `sales_delivery_detail_id` | `bigserial` | NOT NULL, PK | 상세 ID |
| | `sales_delivery_id`, `tenant_id` | `bigint` | NOT NULL | 헤더/테넌트 |
| | `delivery_type` | `varchar(10)` | NOT NULL | 부모와 동일한 구분, 복합 FK |
| | `line_no` | `integer` | NOT NULL | 양수, 문서 내 유일 순번 |
| | `material_id` | `bigint` | NOT NULL | tenant 복합 품목 FK |
| | `sales_order_id`, `sales_order_detail_id` | `bigint` | NULL | 수주납품은 행별 원 수주 및 수주상세 ID 필수 |
| | `delivery_qty` | `numeric(19,6)` | NOT NULL | 양수 납품수량 |
| | `unit_price`, `supply_amt`, `total_amt` | `numeric(19,6)` | NOT NULL | 비음수 단가/공급가/합계 |
| | `vat_amt` | `numeric(19,6)` | NOT NULL, 0 | 비음수 부가세 |
| | `revenue_closed_at` | `timestamp without time zone` | NULL | 명시적 매출마감 일시; 일반 명세서 발행으로 설정하지 않음 |
| | `revenue_closed_by` | `varchar(100)` | NULL | 명시적 매출마감 사용자 |

- 부모/상세의 tenant와 구분은 복합 FK로 제한한다. 상세별 수주·수주상세 및 계획상세 복합 FK가 각 행의 원 수주를 검증하며, 헤더의 대표 수주에 종속시키는 복합 FK는 다중 수주 출하를 위해 제거한다. DIRECT는 source IDs가 모두 NULL, ORDER는 모두 NOT NULL인 CHECK를 둔다.
- 기존 `tb_sales_order_dt`에 `(sales_order_detail_id,sales_order_id,tenant_id,material_id)` 복합 UNIQUE를 추가한다. 납품상세는 이 키를 참조하여 수주·품목·tenant 일치를 보장한다.
- 수량 양수, 금액 비음수/NaN 거부, 상세 합계=공급가+VAT CHECK. 문서 내 중복 수주상세는 UNIQUE로 제한한다.
- tenant+일자/거래처/수주참조, 상세 tenant+품목/수주참조 인덱스를 제공한다.
- `revenue_closed_at`/`revenue_closed_by`는 [20261120_002](20261120/20261120_002_change_sales_statement_detail_source_and_revenue_closing.md) 스키마 변경안으로 추가된다. 기존 발행 이력은 마감으로 backfill하지 않아 OPEN 상태를 유지한다.
- 납품 저장/수정/삭제는 수주 헤더 잠금 후 기존 `shipped_qty`를 증감한다. 논리삭제 후에도 납품상세 이력은 유지되며 연결 수주의 상세 재생성/삭제는 차단한다.
- 다중 수주 출하는 동일 거래처 수주만 한 문서로 묶으며 헤더에는 첫 상세의 대표 수주 ID를, 상세에는 각 행의 실제 수주 ID를 저장한다. [20261112_008 변경 이력 및 롤백](20261112/20261112_008_change_multi_order_sales_delivery_schema.md).
- [DDL/메뉴/롤백 및 변경이력](20261104/20261104_001_change_sales_delivery_schema.md), [backend 사본](../../backend/DATABASE/20261104), [상세사양](../spec/20261104/20261104_001_납품관리_상세사양서.md).

### tb_sales_delivery_plan_hd / tb_sales_delivery_plan_dt (2026-11-05, 2026-11-12)

20261124_004 적용 후 대상 수량 컬럼 타입을 표시한다. 읽기 전용 DB MCP로 대상 컬럼을 확인했다.

테넌트의 `delivery_plan_mode`에 따라 수주 저장 시 계획을 자동 생성하거나 사용자가 수동 등록한다. 2026-11-12 변경안에서 계획 헤더는 단일 수주를 참조하지 않고 여러 수주의 상세 행을 담을 수 있으며, 각 계획상세가 원 수주와 수주상세를 참조한다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_tenant` | `delivery_plan_mode` | `varchar(10)` | NOT NULL, `AUTO` | 납품계획 모드 (`AUTO`/`MANUAL`) |
| `tb_sales_delivery_plan_hd` | `sales_delivery_plan_id` | `bigserial` | NOT NULL, PK | 계획 헤더 ID |
| | `tenant_id` | `bigint` | NOT NULL | 테넌트 ID; `(sales_delivery_plan_id, tenant_id)` unique 복합 참조 키의 구성 컬럼 |
| | `plan_no` | `varchar(30)` | NOT NULL | tenant별 계획번호 |
| | `use_at` | `char(1)` | NOT NULL, `Y` | 사용여부 |
| | `created_by`, `updated_by` | `varchar(100)` | NULL | 등록/수정 로그인 코드 |
| | `created_at`, `updated_at` | `timestamp without time zone` | 생성 시 CURRENT_TIMESTAMP, 수정 NULL | 감사 일시 |
| `tb_sales_delivery_plan_dt` | `sales_delivery_plan_detail_id` | `bigserial` | NOT NULL, PK | 계획 상세 ID |
| | `sales_delivery_plan_id`, `tenant_id` | `bigint` | NOT NULL | 계획 헤더 복합 FK; 헤더의 `(sales_delivery_plan_id, tenant_id)` 참조 |
| | `sales_order_id`, `sales_order_detail_id`, `material_id` | `bigint` | NOT NULL | 행별 원 수주/수주상세/품목 복합 FK |
| | `line_no` | `integer` | NOT NULL | 계획서 안 순번 |
| | `plan_dt` | `date` | NULL | 계획 납기일; NULL은 미정 |
| | `planned_qty`, `delivered_qty` | `numeric(19,6)` | 계획 양수, 납품 누계 기본 0 | 계획 및 실납품수량 |
| | `created_by`, `updated_by` | `varchar(100)` | NULL | 등록/수정 로그인 코드 |
| | `created_at`, `updated_at` | `timestamp without time zone` | 생성 시 CURRENT_TIMESTAMP, 수정 NULL | 감사 일시 |
| `tb_sales_delivery_dt` | `sales_delivery_plan_detail_id` | `bigint` | NULL | ORDER 상세 필수, DIRECT 상세 NULL; 계획 상세 복합 FK |

- 계획 상세의 같은 수주상세 복수행을 허용하여 날짜/수량 분할을 지원한다. 계획수량 합은 주문수량 이하이며, 20261105_003 이후 실제 납품량은 비음수·유한수로 유지한다. `BLOCK`은 기준 초과를 서버에서 거부하고 `WARN`은 명시적 확인 후 허용한다. 수주·계획 기준수량은 자동 증가시키지 않는다.
- 2026-11-12 마이그레이션은 헤더의 `sales_order_id`, 수주당 헤더 unique, 헤더 수주 FK/index 및 그 보조 not-null check를 제거한다. 상세-헤더 FK는 `(sales_delivery_plan_id, tenant_id)`로 바꾸고, 상세별 원 수주/수주상세 FK는 유지한다.
- 납품상세는 계획상세/tenant/order/order detail 복합 FK를 사용한다. 기존 문서 내 source unique는 계획상세 기준 unique로 바뀐다.
- migration은 모든 기존 주문과 주문상세를 초기 계획으로 변환하고 기존 ORDER 납품행을 해당 계획상세에 연결한다. 계획 delivered_qty는 `shipped_qty` 현재값으로 초기화한다.
- [20261105 DDL·계획상세 변경 및 메뉴/롤백 이력](20261105/20261105_002_change_sales_delivery_planning_schema.md), [20261112 다중수주 계획 스키마 변경 이력](20261112/20261112_009_change_multi_order_sales_delivery_plan_schema.md), [backend 사본](../../backend/DATABASE), [상세사양](../spec/20261105/20261105_002_납품계획_연계_납품흐름_개편_상세사양서.md). 과거 변경 스크립트의 개별 적용 여부는 이번에 확인하지 않았다.

### tb_system_policy / tb_system_policy_history (2026-11-05, 미적용)

PLATFORM_ADMIN 전용 시스템 정책 관리 화면의 현재 테넌트 정책 저장소다. 사용자 생성 정책 값은 이 테이블이 원천이며, 기본 정책 `DELIVERY_PLAN_MODE`/`OVER_DELIVERY_POLICY`의 실제 적용값은 계속 `tb_tenant.delivery_plan_mode`/`over_delivery_policy`이다(정책 행 값은 복제본).

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_system_policy` | `policy_id` | `bigint identity` | NOT NULL, PK | 정책 ID |
| | `tenant_id` | `bigint` | NOT NULL, FK `tb_tenant` | 소유 tenant; `(tenant_id, policy_code)` unique |
| | `policy_code` | `varchar(80)` | NOT NULL | `^[A-Z0-9_]{2,80}$`, 등록 후 불변 |
| | `policy_nm`, `category_nm`, `policy_dc` | `varchar(100/80/1000)` | 이름·분류 NOT NULL 비공백, 설명 기본 `''` | 정책명/분류/설명 |
| | `value_type` | `varchar(20)` | NOT NULL | `BOOLEAN/NUMBER/SELECT/TEXT/DATE/USER_LIST`, 등록 후 불변 |
| | `value_json` | `jsonb` | NOT NULL | 정책 값 raw JSON; 타입별 JSON 형태 CHECK |
| | `options_json` | `jsonb` | NOT NULL, `[]` | SELECT 선택지 `[{value,label}]` 배열 |
| | `min_value`, `max_value` | `numeric` | NULL | NUMBER 범위, min ≤ max |
| | `unit_nm` | `varchar(30)` | NOT NULL, `''` | NUMBER 단위 |
| | `version` | `integer` | NOT NULL, `1` | 낙관적 잠금 버전(≥1) |
| | `system_policy_at` | `char(1)` | NOT NULL, `N` | 시스템 필수 정책 여부(Y/N). 20261201_007에서 `ck_system_policy_builtin`(두 코드만 Y 허용)을 제거하고 소수점 관리 8개와 영업관리 3개를 `Y`로 표시(central DB 반영 확인 2026-12-01) |
| | `platform_only_at` | `char(1)` | NOT NULL, `N` | PLATFORM_ADMIN 전용 정책 여부(Y/N, CHECK `ck_system_policy_platform_only_at`); `system_policy_at`과 독립. 소수점 관리 `GRID_DECIMAL_*` 8개를 `Y`로 표시(2026-12-01, 적용 전) |
| | `created_by`, `updated_by` | `bigint` | NULL | 등록/수정 사용자 ID |
| | `created_at`, `updated_at` | `timestamp` | NOT NULL, CURRENT_TIMESTAMP | 감사 일시 |
| `tb_system_policy_history` | `history_id` | `bigint identity` | NOT NULL, PK | 이력 ID |
| | `tenant_id` | `bigint` | NOT NULL, FK `tb_tenant` | 소유 tenant |
| | `policy_id`, `policy_code` | `bigint`, `varchar(80)` | NOT NULL | 정책 식별(삭제 후 보존을 위해 FK/CASCADE 없음) |
| | `action_cd` | `varchar(10)` | NOT NULL | `CREATE/UPDATE/DELETE` |
| | `before_value`, `after_value` | `jsonb` | NULL | 변경 전/후 값 |
| | `before_snapshot`, `after_snapshot` | `jsonb` | 작업별 필수 CHECK | 전체 정책 스냅샷 |
| | `changed_by`, `changed_at` | `bigint`, `timestamp` | 변경자 NULL, 일시 CURRENT_TIMESTAMP | 변경자/일시; `(tenant_id, policy_id, changed_at DESC, history_id DESC)` 인덱스 |

- DDL은 모든 기존 테넌트에 기본 정책 2건을 현재 tb_tenant 값으로 복제하며 tb_tenant는 수정하지 않는다. 중앙 DB 전체 복제로 생성되는 테넌트는 정책 행이 함께 복제되며, 복제가 아닌 경로로 생성된 테넌트만 기본 정책 INSERT(누락 행만 추가)를 운영 절차로 재실행한다.
- 기본 정책 저장은 tb_tenant 행 잠금(FOR UPDATE) 후 같은 트랜잭션에서 tenant 컬럼, 정책 행 version, 이력을 함께 갱신하며 정책명·분류·설명·선택지·제약은 저장값을 유지한다. 납품계획 헤더가 있으면 운영모드 변경을 거부한다. 납품계획 헤더 생성 경로는 수주 잠금보다 먼저 tb_tenant 행을 FOR SHARE로 잠그고 운영모드를 읽어 모드 변경과 직렬화한다(스키마 변경 없음).
- 메뉴 `ST_SYSTEM_POLICY`(`/settings/system/policies`)는 SETTINGS > `ST_SYSTEM` 하위에 등록하고 기존 PLATFORM_ADMIN 역할에만 권한을 부여한다. 메뉴 트리 API는 PLATFORM_ADMIN 외 역할에 이 메뉴를 노출하지 않는다.
- [DDL/메뉴/롤백 변경 이력](20261105/20261105_004_change_system_policy_schema.md), [backend 사본](../../backend/DATABASE/20261105), [상세사양](../spec/20261105/20261105_004_시스템정책_관리_상세사양서.md). SQL은 작성만 했으며 실제 DB에는 적용하지 않았다.
### 품목·거래처 분류 스키마 (DDL 초안, 미적용)

`20261027_002` 설계 초안이며 현재 central DB에 적용되지 않았다. 실제 현행 스키마로 오인하지 않도록 아래 정의는 제안 상태로만 기록한다.

| 테이블/컬럼 | 타입 | NULL/기본값 | 제안 의미 |
| --- | --- | --- | --- |
| `tb_cls_item.item_cls_id` | `bigserial` | NOT NULL | 품목분류 내부 PK |
| `tb_cls_item.tenant_id` | `bigint` | NOT NULL | 분류 소유 tenant |
| `tb_cls_item.item_cls_nm` | `varchar(50)` | NOT NULL | 품목분류명 |
| `tb_cls_item.item_cls_lvl` | `smallint` | NOT NULL | 대/중/소 레벨 1~3 |
| `tb_cls_item.upper_item_cls_id` | `bigint` | NULL | 같은 tenant 상위 분류 ID |
| `tb_cls_item.sort_seq`, `use_at` | `int`, `char(1)` | `0`, `Y` | 정렬순서 및 사용여부 |
| `tb_cls_partner.partner_cls_id` | `bigserial` | NOT NULL | 거래처분류 내부 PK |
| `tb_cls_partner.tenant_id` | `bigint` | NOT NULL | 분류 소유 tenant |
| `tb_cls_partner.partner_cls_nm` | `varchar(50)` | NOT NULL | 거래처분류명 |
| `tb_cls_partner.partner_cls_lvl` | `smallint` | NOT NULL | 대/소 레벨 1~2 |
| `tb_cls_partner.upper_partner_cls_id` | `bigint` | NULL | 같은 tenant 상위 분류 ID |
| `tb_cls_partner.sort_seq`, `use_at` | `int`, `char(1)` | `0`, `Y` | 정렬순서 및 사용여부 |
| 두 분류 테이블 감사 컬럼 | `varchar(10)`, `timestamp` | created_at은 current timestamp | created_by/created_at/updated_by/updated_at |
| `tb_material_info.item_cls_id` | `bigint` | NULL | 품목 소분류 내부 ID, tenant 복합 FK |
| `tb_customer_info.business_kind1` | `bigint` | NULL | 기존 central 컬럼을 전환할 거래처 대분류 ID |
| `tb_customer_info.business_kind2` | `bigint` | NULL | 기존 central 컬럼을 전환할 거래처 소분류 ID |

- 분류 ID와 tenant 복합 unique/FK로 parent 및 마스터 tenant 경계를 제한한다. 거래처 소분류 FK는 `(business_kind2, business_kind1, tenant_id)`를 자식 키의 `(partner_cls_id, upper_partner_cls_id, tenant_id)`에 연결한다.
- `tb_material_info.mat_cata_type` 및 `tb_customer_info.business_kind3`는 변경/이관하지 않는다. `business_kind1/2`에 공백 외 데이터가 있으면 migration guard가 중단한다.
- [설계](../superpowers/specs/2026-10-27-item-partner-classification-schema-design.md), [DDL](20261027/20261027_002_create_item_partner_classification_schema.sql), [rollback](20261027/20261027_002_rollback_item_partner_classification_schema.sql), [변경 이력](20261027/20261027_002_change_item_partner_classification_schema.md), [backend 사본](../../backend/DATABASE/20261027) 참고. DDL/rollback 모두 미적용.

### 품목·거래처별 단가 (DDL 초안, 미적용)

`20261029_002` 설계 초안이며 현재 DB 구조로 간주하지 않는다. central DB MCP에서 확인한 기존 품목·거래처의 `(id, tenant_id)` 복합 unique를 기반으로 테넌트 경계를 제한한다.

| 컬럼 | 타입 | NULL/기본값 | 제안 의미 |
|---|---|---|---|
| `price_id` | `bigserial` | NOT NULL, PK | 단가 내부 ID |
| `tenant_id` | `bigint` | NOT NULL | 소유 tenant |
| `material_id` | `bigint` | NOT NULL | 기존 품목 내부 ID, tenant 복합 FK |
| `customer_id` | `bigint` | NOT NULL | 기존 거래처 내부 ID, tenant 복합 FK. 매입은 구매처, 매출은 수주처. 거래처 없는 공통단가는 `20261123_002`에서 폐지(NULL 허용 해제, 기존 8행은 백업 후 삭제) |
| `trade_type` | `varchar(10)` | NOT NULL | 매입/매출 |
| `unit_price` | `numeric(15,2)` | NULL | 원화단가. 외화단가만 관리하면 NULL, `20261118_003`(원화·외화 중 하나 이상 CHECK `ck_tb_item_partner_price_any_price`) |
| `currency` | `varchar(10)` | NULL | 외화단가의 통화(공통코드 `CURRENCY`). `20261118_001`에서 NOT NULL·기본 `KRW` 해제 |
| `tax_type` | `varchar(30)` | NOT NULL, `TAXABLE` | 부가세구분(공통코드 `PURCHASE_TAX_TYPE`), `20261118_001` |
| `vat_included_at` | `char(1)` | NOT NULL, `N` | 부가세 포함 여부 Y/N, `20261118_001` |
| `foreign_unit_price` | `numeric(15,2)` | NULL | 외화단가(선택), `20261118_001` |
| `order_type` | `varchar(50)` | NULL | 발주구분(공통코드 `PURCHASE_ORDER_TYPE` 코드값). 매입 행에서만 사용, `20261120_006` |
| `start_dt`, `end_dt` | `date` | 시작일 NOT NULL, 종료일 NULL | 단가 적용기간 |
| `moq` | `numeric(15,2)` | NULL | 최소주문수량 |
| `use_at` | `char(1)` | NOT NULL, `Y` | 사용여부 |
| audit columns | `varchar(10)`, `timestamp` | created_at은 current timestamp | S-ERP 등록/수정자 및 시각 |

- tenant 업무키 `(tenant_id, material_id, customer_id, trade_type, start_dt)`는 unique다. 기존 동일키는 insert/update/import에서 충돌로 처리하고 업서트하지 않는다. 다른 시작일의 기간 중첩은 허용한다.
- `20261118_001`에서 만든 거래처 NULL 기본단가용 부분 유니크 `uq_tb_item_partner_price_default_key`는 `20261123_002`에서 삭제했다. 같은 (품목, 거래처, 거래구분)의 기간 중첩은 서비스에서 막고 신규 적용일 등록 시 직전 행 종료일을 자동으로 닫는다.
- trade type, 사용여부, 비음수 단가/MOQ, 종료일-시작일 관계를 CHECK로 보장한다. 물리 삭제는 제공하지 않는다.
- [설계](../superpowers/specs/2026-10-29-item-partner-pricing-design.md), [상세사양](../spec/20261029/20261029_002_품목_거래처별_단가관리_상세사양서.md), [날짜별 DDL/이력](20261029/20261029_002_change_item_partner_price_schema.md) 및 [backend 사본](../../backend/DATABASE/20261029) 참고. DDL/rollback 모두 미적용.

### 공통 알림·1:1 쪽지 (DDL 초안, 미적용)

`20261030_005`는 수신자별 공통 알림과 1:1 쪽지함을 위한 저장 구조다. 알림 읽음 상태와 쪽지 읽음 상태는 별도 관리한다. `20261116_001`은 전자결재 상태 이벤트를 추가하며, 현재 허용 쌍은 문서 댓글 멘션, 쪽지 도착, 전자결재 워크플로 이력이다.

| 테이블 | 주요 컬럼 및 제약 |
|---|---|
| `tb_notification` | `notification_id` PK, `tenant_id`, `recipient_user_id`, `event_type`, polymorphic `source_type/source_id`, `title`, `summary`, nullable `read_at`, nullable `archived_at`, `created_at`; `(tenant_id, recipient_user_id, event_type, source_type, source_id)` unique; allowed pairs: `APPROVAL_COMMENT_MENTION`/`APPROVAL_COMMENT`, `DIRECT_MESSAGE_RECEIVED`/`DIRECT_MESSAGE`, `APPROVAL_WORKFLOW`/`APPROVAL_STATUS_EVENT`, `WORKSPACE_COMMENT_MENTION`/`WORKSPACE_COMMENT`, `SALES_COMMENT_MENTION`/`SALES_COMMENT`(20261202_003), `SCHEDULE_SHARED`/`SCHEDULE`(20261228_003) |
| `tb_direct_message_thread` | `thread_id` PK, `tenant_id`, 참여자 2명, nullable `subject`, `created_at`, `updated_at`, nullable `participant_a_hidden_at`/`participant_b_hidden_at`(20261030_009); 두 사용자 ID 오름차순 CHECK 및 `(tenant_id, thread_id)` unique |
| `tb_direct_message` | `message_id` PK, `tenant_id`, `thread_id`, 발신/수신 사용자, plain-text `content`, `created_at`, nullable 수신자 `read_at`; `(tenant_id, thread_id)` 복합 FK 및 발신/수신자 구분 CHECK |

- tenant/user FK와 사용자별 미읽음, 대화 참여자별 목록, 대화 메시지 순서 인덱스를 포함한다. tenant 소속/문서 접근 및 대화 참가자 권한은 서버 서비스에서도 검증한다.
- `20261030_008`은 알림 수신자별 숨김을 위한 `tb_notification.archived_at`과 active page/unread partial index를 추가한다. 보관은 soft archive이며 원본 댓글/쪽지와 알림 row를 물리 삭제하지 않는다. migration 초안은 실제 DB에 적용하지 않는다.
- `20261030_009`는 1:1 쪽지 대화방 참여자별 삭제(숨김)를 위한 `tb_direct_message_thread.participant_a_hidden_at`/`participant_b_hidden_at`을 추가한다. 숨긴 사용자에게는 숨김 시각 이후 메시지만 보이며, 상대가 새 쪽지를 보내면 대화방이 다시 나타난다. 쪽지 row는 물리 삭제하지 않는다. migration 초안은 실제 DB에 적용하지 않는다.
- `20261116_001`은 `tb_notification` CHECK 허용 목록에 `APPROVAL_WORKFLOW` / `APPROVAL_STATUS_EVENT`를 추가한다. 시스템 이력 댓글 ID가 source ID이며 해당 댓글의 `owner_id`를 문서 이동 target으로 사용한다. migration/rollback은 참고 초안으로 실제 DB에 적용하지 않는다. CHECK 제약의 현재 라이브 정의는 MCP 조회 실패로 확인하지 못했으며, 저장소의 `20261030_005` DDL을 대체 근거로 사용했다.
- 읽기 전용 MCP에서 세 테이블의 컬럼, FK/CHECK/UNIQUE 제약 및 인덱스가 현재 존재하며 위 DDL 초안과 일치함을 확인했다. 행 데이터는 조회하지 않았고, 이 작업에서는 DB에 적용하지 않았다. 해당 DDL/rollback은 현재 DB에 실행하지 않는다.
- [설계](../superpowers/specs/2026-10-30-unified-notifications-design.md), [상세사양](../spec/20261030/20261030_005_공통알림_쪽지함_통합_상세사양서.md), [DDL/rollback/변경 이력](20261030/20261030_005_change_notification_message_schema.md) 및 [backend 사본](../../backend/DATABASE/20261030) 참고. DDL/rollback 모두 미적용.

### 공통 Web Push 전달 (DDL 초안, 미적용)

`20261103_001`은 사용자 브라우저 구독, 공통 알림별 outbox, 구독별 delivery 상태를 저장한다. 알림/전달 결과의 상태는 인앱 알림 상태와 별도로 관리한다.

| 테이블 | 주요 컬럼 및 제약 |
|---|---|
| `tb_push_subscription` | `subscription_id` PK, `tenant_id`, `user_id`, 전역 unique `endpoint_hash`, endpoint/keys 암호문, encryption key version, `ACTIVE`/`INACTIVE` 상태 및 생성/갱신/비활성 시각 |
| `tb_push_outbox` | `outbox_id` PK, unique `notification_id` FK, `PENDING`/`PROCESSING`/확장/terminal 상태, attempt count, UUID lease token/기한 |
| `tb_push_delivery` | `delivery_id` PK, `outbox_id`/`subscription_id` FK, unique 알림 작업·구독 조합, pending/processing/retry/terminal 상태, 시도/재시도/lease/오류 시각 |

- (2026-12-31) 새 빌드의 대기 상태는 outbox `QUEUED`/`SENDING`, delivery `QUEUED`/`SENDING`/`RETRY_QUEUED`다. `PENDING`/`PROCESSING`/`RETRY_WAIT`는 옛 빌드용이다. [변경 이력](20261231/20261231_001_change_push_queue_status.md)
- tenant/user 소속 FK와 notification FK를 둔다. subscription 삭제는 관련 delivery로, notification 삭제는 outbox 및 delivery로 cascade되어 orphan을 방지한다. 사용자 활성 구독, outbox/delivery due 및 만료 lease 조회 partial index를 포함한다.
- Terminal outbox/delivery와 inactive subscription 보존 기간은 각각 90일이며, 활성 구독은 비활성 기간이 길다는 이유만으로 정리하지 않는다.
- [승인 상세사양](../spec/20261103/20261103_005_웹푸시_공통서비스_상세사양서.md), [DDL/rollback/변경 이력](20261103/20261103_001_change_web_push_delivery.md) 및 [backend 사본](../../backend/DATABASE/20261103) 참고. migration/rollback은 실제 DB에 적용하지 않았다.

---

### tb_purchase_request_hd / tb_purchase_request_dt / tb_purchase_confirm_hd (2026-11-12)

구매자재 모듈의 구매요청과 구매요청확정. MES TMA103(요청 메인)·TMA103A(확정 메인)·TMA104(요청 상세)를 S-ERP 기준으로 재설계했다. 구매요청의 품목 행을 골라 묶어 확정하고 묶음마다 확정번호를 받는다(20261112_005, 품목 단위는 20261112_006). 수량 분할은 없다. 행별 확정값은 요청 상세에 둔다. 상태·공통코드 값은 영문 코드로 저장한다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_purchase_request_hd` | `purchase_request_id` | `bigserial` | NOT NULL, PK | 구매요청 ID |
| | `tenant_id` | `bigint` | NOT NULL | tenant FK |
| | `request_no` | `varchar(30)` | NOT NULL | tenant별 유일 번호 `MR-yyyyMMdd-NNNN` |
| | `request_dt` | `date` | NOT NULL | 요청일 |
| | `requester_id` | `bigint` | NOT NULL | 요청자 `tb_user` FK (로그인 사용자) |
| | `request_dept_id` | `bigint` | NULL | 요청부서 `tb_department` FK |
| | `status` | `varchar(20)` | NOT NULL, `REQUESTED` | `REQUESTED` 요청 / `PARTIALLY_CONFIRMED` 부분확정 / `CONFIRMED` 확정 (상세 확정 여부로 계산) |
| | `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 상세 금액 합계 |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `use_at` | `char(1)` | NOT NULL, `Y` | 사용 여부 |
| | `created_by`, `updated_by` | `varchar(100)` | NULL | 등록자·수정자 |
| | `created_at` / `updated_at` | `timestamp` | NOT NULL `CURRENT_TIMESTAMP` / NULL | 등록·수정 일시 |
| `tb_purchase_confirm_hd` | `purchase_confirm_id` | `bigserial` | NOT NULL, PK | 구매요청확정 ID |
| | `tenant_id` | `bigint` | NOT NULL | tenant FK |
| | `confirm_no` | `varchar(30)` | NOT NULL | tenant별 유일 번호 `MC-yyyyMMdd-NNNN` |
| | `confirm_dt` | `date` | NOT NULL | 확정일 |
| | `confirmer_id` | `bigint` | NOT NULL | 확정자 `tb_user` FK |
| | `currency_code` | `varchar(3)` | NOT NULL, `KRW` | 묶음 통화(모든 행 같은 통화) |
| | `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 묶인 상세 금액 합계 |
| | `remark` | `varchar(500)` | NULL | 확정 비고 |
| | `use_at` | `char(1)` | NOT NULL, `Y` | `N` = 확정 취소됨(이력 보존) |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 감사 컬럼 | | 취소자·취소일시는 `updated_*` |
| `tb_purchase_request_dt` | `purchase_request_detail_id` | `bigserial` | NOT NULL, PK | 상세 ID |
| | `purchase_request_id`, `tenant_id` | `bigint` | NOT NULL | 헤더 복합 FK (cascade) |
| | `line_no` | `integer` | NOT NULL | 행 순번 (> 0) |
| | `material_id` | `bigint` | NOT NULL | 품목 복합 FK |
| | `request_qty` | `numeric(15,2)` | NOT NULL | 요청수량 (> 0) |
| | `request_delivery_dt` | `date` | NOT NULL | 요청납기일 |
| | `use_type` | `varchar(50)` | NOT NULL | 사용용도 공통코드 `PURCHASE_USE_TYPE` |
| | `request_remark` | `varchar(500)` | NULL | 비고(요청) |
| | `purchase_confirm_id` | `bigint` | NULL | 확정 메인 복합 FK (품목 행 단위 확정). 확정수량과 함께 있거나 함께 없음 |
| | `confirm_qty`, `confirm_delivery_dt` | `numeric(15,2)`, `date` | NULL | 확정수량·확정납기일 |
| | `supplier_id` | `bigint` | NULL | 구매처 거래처 복합 FK |
| | `warehouse_id` | `bigint` | NULL | 입고창고 FK (단일 FK, 테넌트는 서비스 검증) |
| | `order_type` | `varchar(50)` | NULL | 발주구분 공통코드 `PURCHASE_ORDER_TYPE` |
| | `unit_price`, `currency_code` | `numeric(15,2)`, `varchar(10)` | NULL | 단가(빈값 허용)·통화 |
| | `tax_type`, `vat_included_at` | `varchar(30)`, `char(1)` | NULL, CHECK Y/N | 확정 시 설정한 부가세구분(공통코드 `PURCHASE_TAX_TYPE`)·포함 여부. NULL이면 과세·미포함 취급, `20261118_002` |
| | `amount` | `numeric(15,2)` | NOT NULL, `0` | 확정수량 × 단가 |
| | `confirm_remark` | `varchar(500)` | NULL | 비고(확정) |
| | `order_close_at` | `char(1)` | NOT NULL, `N` | 발주대기 마감 |
| | `sales_order_id`, `sales_order_detail_id` | `bigint` | NULL | 수주 연계 (없으면 직접 요청) |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 헤더와 동일 | | 감사 컬럼 |

- [생성 SQL](20261112/20261112_002_create_purchase_request_schema.sql), [롤백 SQL](20261112/20261112_002_rollback_purchase_request_schema.sql), [메뉴 seed](20261112/20261112_002_seed_purchase_request_menu.sql), [변경 이력](20261112/20261112_002_change_purchase_request_schema.md) 및 [backend 사본](../../backend/DATABASE/20261112) 참고.
- 공통코드 `PURCHASE_ORDER_TYPE`/`PURCHASE_USE_TYPE`: [20261112_001](20261112/20261112_001_change_purchase_common_codes.md).
- 품목 단위 확정: [20261112_006 변경 이력](20261112/20261112_006_change_purchase_confirm_item_schema.md).
- 확정 메인과 요청 헤더 변경: [20261112_005 변경 이력](20261112/20261112_005_change_purchase_confirm_schema.md), [적용 SQL](20261112/20261112_005_alter_purchase_confirm_schema.sql), [롤백 SQL](20261112/20261112_005_rollback_purchase_confirm_schema.sql).

---

### tb_purchase_order_hd / tb_purchase_order_dt (2026-11-13)

구매자재 모듈의 발주. MES TMA107(발주 메인)·TMA108(발주 상세)을 핵심 항목만 남겨 재설계했다. 발주서 1건은 구매처 1곳·통화 1종이며, 확정 품목 행을 불러오거나 품목을 직접 골라 발주한다(직접 발주는 MR·MC를 자동 생성). 확정 행 잔량은 `확정수량 − 유효 발주 행 수량 합`이다. 상태·공통코드 값은 영문 코드로 저장한다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_purchase_order_hd` | `purchase_order_id` | `bigserial` | NOT NULL, PK | 발주 ID |
| | `tenant_id` | `bigint` | NOT NULL | tenant FK |
| | `order_no` | `varchar(30)` | NOT NULL | tenant별 유일 번호 `PO-yyyyMMdd-NNNN` |
| | `order_dt` | `date` | NOT NULL | 발주일 |
| | `supplier_id` | `bigint` | NOT NULL | 구매처 거래처 복합 FK |
| | `orderer_id` | `bigint` | NOT NULL | 발주자 `tb_user` FK |
| | `order_dept_id` | `bigint` | NULL | 발주부서 `tb_department` FK |
| | `currency_code` | `varchar(10)` | NOT NULL, `KRW` | 통화 |
| | `source_type` | `varchar(10)` | NOT NULL | `CONFIRM` 확정 불러오기 / `DIRECT` 직접 발주 |
| | `tax_type` | `varchar(20)` | NOT NULL, `TAXABLE` | 부가세구분, 공통코드 `PURCHASE_TAX_TYPE` |
| | `vat_included_at` | `char(1)` | NOT NULL, `N` | 부가세 포함 여부, 과세만 `Y` 가능(CHECK) |
| | `supply_amt`, `vat_amt`, `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 행 합계 |
| | `print_at` | `char(1)` | NOT NULL, `N` | 발주서 출력 여부(`인쇄` 버튼 클릭 시 `Y`) |
| | `printed_at`, `printed_by` | `timestamp`, `varchar(100)` | NULL | 마지막 출력 일시·출력자 (20261113_006) |
| | `company_name`, `company_business_no`, `company_president_name` | `varchar` | NULL | 회사 상호·사업자번호·대표자 스냅샷 (발주 저장 시 `tb_tenant`에서 복사, 20261113_006) |
| | `company_post_code`, `company_address`, `company_telephone_no`, `company_facsimile_no` | `varchar` | NULL | 회사 우편번호·주소·전화·팩스 스냅샷 |
| | `company_stamp_image`, `company_logo_image` | `text` | NULL | 회사 직인·로고 이미지 스냅샷(데이터 URL) |
| | `vendor_name`, `vendor_business_no`, `vendor_president_name`, `vendor_post_code`, `vendor_address`, `vendor_telephone_no`, `vendor_facsimile_no`, `vendor_charge` | `varchar` | NULL | 구매처(수신) 정보 스냅샷(`tb_customer_info`에서 복사, `vendor_charge`=참조 담당자) |
| | `orderer_name`, `orderer_mobile_no` | `varchar` | NULL | 발주자 이름·휴대폰번호 스냅샷(`tb_user`에서 복사) |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `use_at` | `char(1)` | NOT NULL, `Y` | `N` = 발주 취소(이력 보존) |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 감사 컬럼 | | |
| `tb_purchase_order_dt` | `purchase_order_detail_id` | `bigserial` | NOT NULL, PK | 상세 ID |
| | `purchase_order_id`, `tenant_id` | `bigint` | NOT NULL | 헤더 복합 FK (cascade) |
| | `line_no` | `integer` | NOT NULL | 행 순번 (> 0) |
| | `purchase_request_detail_id` | `bigint` | NOT NULL | 확정(구매요청 상세) 행 FK, 분할발주 시 중복 가능 |
| | `material_id` | `bigint` | NOT NULL | 품목 복합 FK |
| | `order_qty` | `numeric(15,2)` | NOT NULL | 발주수량 (> 0) |
| | `unit_price` | `numeric(15,2)` | NULL | 발주단가(빈값 허용) |
| | `delivery_dt` | `date` | NOT NULL | 납기일 |
| | `warehouse_id` | `bigint` | NOT NULL | 입고창고 FK |
| | `order_type`, `use_type` | `varchar(50)` | NOT NULL | 발주구분 `PURCHASE_ORDER_TYPE`, 사용용도 `PURCHASE_USE_TYPE` |
| | `inspect_at` | `char(1)` | NOT NULL, `N` | 검사대상(기본값은 `tb_material_info.inspect_type`) |
| | `supply_amt`, `vat_amt`, `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 공급가·세액·합계(영업 수주와 같은 이름) |
| | `receipt_close_at` | `char(1)` | NOT NULL, `N` | 입고대기 마감(진행관리 작업에서 사용) |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 헤더와 동일 | | 감사 컬럼 |

- [생성 SQL](20261113/20261113_002_create_purchase_order_schema.sql), [롤백 SQL](20261113/20261113_002_rollback_purchase_order_schema.sql), [변경 이력](20261113/20261113_002_change_purchase_order_schema.md) 및 [backend 사본](../../backend/DATABASE/20261113) 참고.
- 메뉴: [20261113_003](20261113/20261113_003_change_purchase_order_menu.md). 부가세구분 공통코드: [20261113_001](20261113/20261113_001_change_purchase_tax_type_codes.md).

---

### tb_purchase_arrival_hd / tb_purchase_arrival_dt (2026-11-16, 미적용)

구매자재 모듈의 가입고(MP). MES TMA203(가입고 메인)·TMA204(가입고 상세)를 핵심 항목만 남겨 재설계했다(LOCATION·실가입고량·SCM 확정·수주 연계 제외). 가입고 1건은 구매처 1곳·통화 1종이며 발주 상세 행을 불러와 등록한다. 발주 행 가입고 잔량은 `발주수량 − 유효 가입고 행 수량 합`이며 조회 시 계산한다. 부가세는 발주와 같은 규칙으로 공급가·세액·합계를 저장한다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_purchase_arrival_hd` | `purchase_arrival_id` | `bigserial` | NOT NULL, PK | 가입고 ID |
| | `tenant_id` | `bigint` | NOT NULL | tenant FK |
| | `arrival_no` | `varchar(30)` | NOT NULL | tenant별 유일 번호 `MP-yyyyMMdd-NNNN` |
| | `arrival_dt` | `date` | NOT NULL | 가입고일 |
| | `supplier_id` | `bigint` | NOT NULL | 구매처 거래처 복합 FK |
| | `receiver_id` | `bigint` | NOT NULL | 가입고 담당자 `tb_user` FK |
| | `receiver_dept_id` | `bigint` | NULL | 담당 부서 `tb_department` FK |
| | `currency_code` | `varchar(10)` | NOT NULL, `KRW` | 통화 |
| | `tax_type` | `varchar(20)` | NOT NULL, `TAXABLE` | 부가세구분, 공통코드 `PURCHASE_TAX_TYPE` |
| | `vat_included_at` | `char(1)` | NOT NULL, `N` | 부가세 포함 여부, 과세만 `Y` 가능(CHECK) |
| | `supply_amt`, `vat_amt`, `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 행 합계 |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `use_at` | `char(1)` | NOT NULL, `Y` | `N` = 가입고 취소(이력 보존) |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 감사 컬럼 | | |
| `tb_purchase_arrival_dt` | `purchase_arrival_detail_id` | `bigserial` | NOT NULL, PK | 상세 ID |
| | `purchase_arrival_id`, `tenant_id` | `bigint` | NOT NULL | 헤더 복합 FK (cascade) |
| | `line_no` | `integer` | NOT NULL | 행 순번 (> 0) |
| | `purchase_order_detail_id` | `bigint` | NOT NULL | 발주 상세 행 FK, 분할 입고 시 중복 가능 |
| | `material_id` | `bigint` | NOT NULL | 품목 복합 FK |
| | `arrival_qty` | `numeric(15,2)` | NOT NULL | 가입고수량 (> 0) |
| | `unit_price` | `numeric(15,2)` | NOT NULL | 가입고단가(필수, 0 허용) |
| | `supply_amt`, `vat_amt`, `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 공급가·세액·합계 |
| | `warehouse_id` | `bigint` | NOT NULL | 입고창고 FK(기본값은 발주 행 창고) |
| | `location_code` | `varchar(50)` | NOT NULL, `''` | 입고 예정 Location(2026-12-04, 20261204_014). 미지정은 `''`. 무검사 자동 입고·수입검사 후 입고의 초기값. `(tenant_id, warehouse_id, location_code)` → tb_warehouse_location FK |
| | `manufacture_dt`, `expire_dt` | `date` | NULL | 제조일, 소비기한(소비기한 ≥ 제조일 CHECK) |
| | `lot_no` | `varchar(50)` | NULL | LOT번호(재고 연결 후 채움, 현재 빈값) |
| | `inspect_at` | `char(1)` | NOT NULL, `N` | 검사대상(발주 행 `inspect_at` 복사본, 후속 분기 기준) |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 헤더와 동일 | | 감사 컬럼 |

- [생성 SQL](20261116/20261116_002_create_purchase_arrival_schema.sql), [롤백 SQL](20261116/20261116_002_rollback_purchase_arrival_schema.sql), [변경 이력](20261116/20261116_002_change_purchase_arrival_schema.md) 및 [backend 사본](../../backend/DATABASE/20261116) 참고.
- 메뉴: 입고관리 그룹·가입고등록 [20261116_003](20261116/20261116_003_change_purchase_arrival_menu.md), 가입고현황 [20261116_004](20261116/20261116_004_change_purchase_arrival_status_menu.md).

---

### tb_purchase_receipt_hd / tb_purchase_receipt_dt (2026-11-17, 미적용)

구매자재 모듈의 입고(MI). MES TMA205(입고 메인)·TMA206(입고 상세)를 핵심 항목만 남겨 재설계했다(LOCATION·실입고량·사용용도·수주/생산 연계·도면·매입마감·재고/LOT 값 제외). 무검사 품목은 가입고 저장 시 입고가 자동 생성된다. 입고 상세는 가입고 상세 행을 참조하며 가입고 행이 삭제돼도 이력이 남도록 FK는 `ON DELETE SET NULL`이고 가입고번호를 복사해 둔다. 검사 여부는 연결된 가입고 행의 `inspect_at`으로 판단한다. 부가세는 발주·가입고와 같은 규칙이다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_purchase_receipt_hd` | `purchase_receipt_id` | `bigserial` | NOT NULL, PK | 입고 ID |
| | `tenant_id` | `bigint` | NOT NULL | tenant FK |
| | `receipt_no` | `varchar(30)` | NOT NULL | tenant별 유일 번호 `MI-yyyyMMdd-NNNN` |
| | `receipt_dt` | `date` | NOT NULL | 입고일 |
| | `supplier_id` | `bigint` | NOT NULL | 구매처 거래처 복합 FK |
| | `receiver_id` | `bigint` | NOT NULL | 입고 담당자 `tb_user` FK(자동 입고는 가입고 담당자) |
| | `receiver_dept_id` | `bigint` | NULL | 담당 부서 `tb_department` FK |
| | `currency_code` | `varchar(10)` | NOT NULL, `KRW` | 통화 |
| | `tax_type` | `varchar(20)` | NOT NULL, `TAXABLE` | 부가세구분, 공통코드 `PURCHASE_TAX_TYPE` |
| | `vat_included_at` | `char(1)` | NOT NULL, `N` | 부가세 포함 여부, 과세만 `Y` 가능(CHECK) |
| | `supply_amt`, `vat_amt`, `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 행 합계 |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `use_at` | `char(1)` | NOT NULL, `Y` | `N` = 입고 취소(이력 보존) |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 감사 컬럼 | | |
| `tb_purchase_receipt_dt` | `purchase_receipt_detail_id` | `bigserial` | NOT NULL, PK | 상세 ID |
| | `purchase_receipt_id`, `tenant_id` | `bigint` | NOT NULL | 헤더 복합 FK (cascade) |
| | `line_no` | `integer` | NOT NULL | 행 순번 (> 0) |
| | `purchase_arrival_detail_id` | `bigint` | NULL | 가입고 상세 행 FK(`ON DELETE SET NULL`), 분할 입고 시 중복 가능 |
| | `arrival_no` | `varchar(30)` | NOT NULL | 가입고번호 복사본(이력·화면 표시용) |
| | `quality_inspection_detail_id` | `bigint` | NULL | 입고한 수입검사 상세 행 FK(`ON DELETE SET NULL`, 분할 입고 시 중복 가능, 무검사 입고 행은 NULL) — `20261117_006` |
| | `inspection_no` | `varchar(30)` | NULL | 검사번호 복사본(이력·화면 표시용, 무검사 입고 행은 NULL) — `20261117_006` |
| | `closing_month` | `varchar(6)` | NULL | 매입마감월 `YYYYMM`(NULL이면 미마감) — `20261117_007` |
| | `closed_at` | `timestamp` | NULL | 매입마감 일시 |
| | `closed_by` | `varchar(100)` | NULL | 매입마감자(로그인 ID) |
| | `closing_unit_price` | `numeric(15,2)` | NULL | 마감 단가(마감 시 조정 가능, 입고 단가 `unit_price`는 유지) |
| | `closing_tax_type` | `varchar(20)` | NULL | 마감 세금 구분(`TAXABLE`/`ZERO_RATED`/`EXEMPT`) |
| | `closing_vat_included_at` | `char(1)` | NULL | 마감 부가세 포함 여부(`Y`/`N`, `Y`는 과세만) |
| | `closing_supply_amt` | `numeric(15,2)` | NULL | 마감 공급가액(서버 계산) |
| | `closing_vat_amt` | `numeric(15,2)` | NULL | 마감 부가세액(서버 계산) |
| | `closing_total_amt` | `numeric(15,2)` | NULL | 마감 합계금액(서버 계산). 마감월이 있으면 마감 컬럼 전부 필수(CHECK) |
| | `purchase_order_detail_id` | `bigint` | NOT NULL | 발주 상세 행 FK |
| | `material_id` | `bigint` | NOT NULL | 품목 복합 FK |
| | `receipt_qty` | `numeric(15,2)` | NOT NULL | 입고수량 (> 0) |
| | `unit_price` | `numeric(15,2)` | NOT NULL | 입고단가(0 허용) |
| | `supply_amt`, `vat_amt`, `total_amt` | `numeric(15,2)` | NOT NULL, `0` | 공급가·세액·합계 |
| | `warehouse_id` | `bigint` | NOT NULL | 입고창고 FK(기본값은 가입고 행 창고) |
| | `location_code` | `varchar(50)` | NOT NULL, `''` | 입고 Location(2026-12-04, 20261204_014). 미지정은 `''`. `(tenant_id, warehouse_id, location_code)` → tb_warehouse_location FK |
| | `manufacture_dt`, `expire_dt` | `date` | NULL | 제조일, 소비기한(소비기한 ≥ 제조일 CHECK) |
| | `lot_no` | `varchar(50)` | NULL | LOT번호(재고 연결 후 채움, 현재 빈값) |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 헤더와 동일 | | 감사 컬럼 |

- [생성 SQL](20261117/20261117_001_create_purchase_receipt_schema.sql), [롤백 SQL](20261117/20261117_001_rollback_purchase_receipt_schema.sql), [변경 이력](20261117/20261117_001_change_purchase_receipt_schema.md) 및 [backend 사본](../../backend/DATABASE/20261117) 참고.
- 메뉴: 입고등록 [20261117_002](20261117/20261117_002_change_purchase_receipt_menu.md), 입고현황 [20261117_003](20261117/20261117_003_change_purchase_receipt_status_menu.md).
- 수입검사 합격분 입고 연결 컬럼 추가 [20261117_006](20261117/20261117_006_change_receipt_inspection_link.md)([적용 SQL](20261117/20261117_006_add_receipt_inspection_link.sql), [롤백 SQL](20261117/20261117_006_rollback_receipt_inspection_link.sql)). 입고 가능량(검사 행) = 합격량 − 유효 입고 합이며 조회 시 계산한다.

---

### tb_quality_inspection_hd / tb_quality_inspection_dt (2026-11-17, 적용·MCP 확인 완료)

품질관리 모듈의 자재 수입검사(QI). MES TQC205(검사 메인)·TQC206(검사 상세)을 핵심 항목만 남겨 재설계했다(검사방법·시료·샘플·특채조건·부적합 처리·검사항목별 결과·사진·입고요청량 제외). 검사 1건(검사번호)에 가입고 행 여러 개를 불러와 묶고, 같은 가입고 행을 여러 번 나눠 검사할 수 있다(부분 검사). 검사량은 저장하지 않고 `pass_qty + fail_qty`로 계산한다. 불합격량은 가입고 수량을 바꾸지 않고 발주 잔량에 더해 계산한다. 검사 상세는 가입고 행을 참조하며 가입고 행이 삭제돼도 이력이 남도록 FK는 `ON DELETE SET NULL`이고 가입고번호를 복사해 둔다. 입고 연결 컬럼은 입고 수동 등록 단계에서 추가한다.

| 테이블 | 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|---|
| `tb_quality_inspection_hd` | `quality_inspection_id` | `bigserial` | NOT NULL, PK | 수입검사 ID |
| | `tenant_id` | `bigint` | NOT NULL | tenant FK |
| | `inspection_no` | `varchar(30)` | NOT NULL | tenant별 유일 번호 `QI-yyyyMMdd-NNNN` |
| | `inspection_dt` | `date` | NOT NULL | 검사일 |
| | `inspector_id` | `bigint` | NOT NULL | 검사자 `tb_user` FK |
| | `inspector_dept_id` | `bigint` | NULL | 검사자 부서 `tb_department` FK |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `use_at` | `char(1)` | NOT NULL, `Y` | `N` = 검사 취소(이력 보존) |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 감사 컬럼 | | |
| `tb_quality_inspection_dt` | `quality_inspection_detail_id` | `bigserial` | NOT NULL, PK | 상세 ID |
| | `quality_inspection_id`, `tenant_id` | `bigint` | NOT NULL | 헤더 복합 FK (cascade) |
| | `line_no` | `integer` | NOT NULL | 행 순번 (> 0) |
| | `purchase_arrival_detail_id` | `bigint` | NULL | 가입고 상세 행 FK(`ON DELETE SET NULL`), 부분 검사 시 중복 가능 |
| | `arrival_no` | `varchar(30)` | NOT NULL | 가입고번호 복사본(이력·화면 표시용) |
| | `purchase_order_detail_id` | `bigint` | NOT NULL | 발주 상세 행 FK(발주 잔량에 불합격량을 더할 때 사용) |
| | `material_id` | `bigint` | NOT NULL | 품목 복합 FK |
| | `pass_qty` | `numeric(15,2)` | NOT NULL, `0` | 합격량 (≥ 0) |
| | `fail_qty` | `numeric(15,2)` | NOT NULL, `0` | 불합격량 (≥ 0, 합격량 + 불합격량 > 0 CHECK) |
| | `remark` | `varchar(500)` | NULL | 비고 |
| | `created_by`, `created_at`, `updated_by`, `updated_at` | 헤더와 동일 | | 감사 컬럼 |

- [생성 SQL](20261117/20261117_004_create_quality_inspection_schema.sql), [롤백 SQL](20261117/20261117_004_rollback_quality_inspection_schema.sql), [변경 이력](20261117/20261117_004_change_quality_inspection_schema.md) 및 [backend 사본](../../backend/DATABASE/20261117) 참고.
- 모듈·메뉴: 품질관리 모듈 `QUALITY`(`/quality`, 정렬 5), 수입검사 그룹 `QUALITY_INSPECT`, 자재수입검사등록·현황 [20261117_005](20261117/20261117_005_change_quality_inspect_menu.md).

### tb_item_default_supplier (2026-11-20, 미적용)

품목별 매입 기본 거래처. 품목당 1행이며 가격은 `tb_item_partner_price`에 있다. 구매요청확정에서 요청을 불러올 때 구매처를 자동 설정하는 데 쓴다.

| 컬럼 | 타입 | NULL/기본값 | 설명 |
|---|---|---|---|
| `default_supplier_id` | `bigserial` | NOT NULL, PK | 기본 거래처 ID |
| `tenant_id` | `bigint` | NOT NULL | tenant FK |
| `material_id` | `bigint` | NOT NULL | 품목 복합 FK `(material_id, tenant_id)`. `(tenant_id, material_id)` 유일 |
| `customer_id` | `bigint` | NOT NULL | 기본 거래처 복합 FK `(customer_id, tenant_id)`. 그 품목에 사용 중 매입 단가가 있는 거래처(서비스가 검증) |
| `created_by`, `updated_by` | `varchar(100)` | NULL | 등록자·수정자. 초기 이전 데이터는 `migration` |
| `created_at` / `updated_at` | `timestamp` | NOT NULL `CURRENT_TIMESTAMP` / NULL | 등록·수정 일시 |

- 초기 데이터: 사용 중 매입 단가가 있는 사용 중 거래처가 정확히 1곳인 품목만 자동 지정한다.
- [적용 SQL](20261120/20261120_006_create_item_default_supplier.sql), [롤백 SQL](20261120/20261120_006_rollback_create_item_default_supplier.sql), [변경 이력](20261120/20261120_006_change_create_item_default_supplier.md), [backend 사본](../../backend/DATABASE/20261120)


### 그룹웨어 협업공간: tb_groupware_workspace_*

| 테이블 | 주요 컬럼 | 설명 |
| --- | --- | --- |
| tb_groupware_workspace_room | room_id, tenant_id, room_nm, default_view(kanban/feed/list/file), room_color(NULL=기본), deleted_yn, created_by, updated_at | 협업방. `updated_at`은 방 설정 동시 저장 검사(409)에 사용. 삭제는 숨김. `room_color`·`deleted_yn`은 20270101_002(미적용) |
| tb_groupware_workspace_column | column_id, tenant_id, room_id, column_nm, column_color, sort_order, deleted_yn | 칸반 컬럼(소프트 삭제) |
| tb_groupware_workspace_group | group_id, tenant_id, room_id, group_nm, access_level(read/write/admin), sort_order | 방 권한 그룹. 설정 저장 시 전체 교체 |
| tb_groupware_workspace_member | member_id, tenant_id, group_id, member_type(USER/DEPARTMENT), user_id, department_id | 그룹 구성원. 부서는 직속 소속만 조회 시점에 판정 |
| tb_groupware_workspace_favorite_dt | tenant_id, user_id, target_type(ROOM/APP), target_id, created_at (PK 앞 4개) | 사용자별 관심 방·업무 표(20270101_001, 미적용) |
| tb_groupware_workspace_post | post_id, tenant_id, room_id, column_id(NULL 허용), title, contents_html, values_json(키 f<field_id>), deleted_yn, writer_id, writer_name, doc_no(WS-YYYYMMDD-NNNN, NULL 허용, 부분 UNIQUE) | 글(칸반 카드). 삭제는 숨김. values_json·deleted_yn 은 20270101_003(미적용) |
| tb_groupware_workspace_field_dt | field_id, tenant_id, room_id, field_nm, field_type, required_yn, bulk_edit_yn, options_json, auto_from_field_id, sort_order, deleted_yn | 방의 항목 양식. room 의 assignee/start/end/progress_field_id 로 지정(20270101_003, 미적용) |

- 댓글은 `tb_common_comment`(owner_type `WORKSPACE`), 첨부는 `tb_common_file`(글 `WORKSPACE`, 댓글 `WORKSPACE_COMMENT`)을 재사용한다.
- 권한: 메뉴 read(진입)·create(방 만들기) 외 쓰기는 방 권한 그룹 수준(read<write<admin)으로 판정한다.
## 공통 문서 공유·메일 발송 이력 (20261130_003, 적용 전)

- `tb_common_share_link`: 공유 링크. `share_token`(UNIQUE), `code_hash`/`code_salt`(코드 평문 미저장), `doc_type`, `doc_ref_id`, `doc_title`, `payload`(jsonb 스냅샷), `expires_at`(생성+7일), `canceled_yn/at/by`, `fail_count`, `locked_until`, `created_by/at`
- `tb_common_share_link.link_scope`: 내부·외부 공유 구분. 내부 공유의 접근 코드·스냅샷·만료일은 NULL이며 외부 공유는 기존 필수 조건을 유지한다. 스크립트 `20261202_004`, 적용 전.
- `tb_common_share_access_log`: 열람 기록(추가만). `share_id`, `event_cd`(`LINK_OPEN`·`CODE_FAIL`·`CODE_OK`·`PRINT`·`EXPIRED_OPEN`·`CANCELED_OPEN`), `ip`, `user_agent`, `occurred_at`
- `tb_common_mail_log`: 메일 발송 이력(시스템 이력 2번째 탭 원천). `mail_type_cd`, `share_id`, `recipient_name/email`, `subject`, `status_cd`(`REQUESTED`·`SENT`·`FAILED`), `fail_reason`, `sent_at`, `track_token`(UNIQUE), `opened_est_at`
- 스크립트: [backend/DATABASE/20261130](../../backend/DATABASE/20261130) 및 [docs/database/20261130](20261130) 의 `20261130_003_*`

## 시스템 접속 이력: tb_system_access_log (20261130_004, 적용 전)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| access_log_id | BIGINT identity PK | 접속 이력 ID |
| tenant_id | BIGINT NOT NULL | 테넌트. FK 없음(이력 보존) |
| event_cd | VARCHAR(20) NOT NULL | `LOGIN_OK`·`LOGIN_FAIL`·`LOGOUT`·`MENU_OPEN` (CHECK) |
| login_account_id | BIGINT | 계정 ID. 로그인 실패는 NULL |
| login_code | VARCHAR(100) | 로그인 코드. 실패 시 입력값 |
| user_nm | VARCHAR(100) | 사용자 이름. 실패는 NULL |
| menu_code / menu_nm / menu_url | VARCHAR(100)/(200)/(300) | `MENU_OPEN`만. 당시 메뉴명 보존 |
| fail_reason | VARCHAR(30) | `LOGIN_FAIL`만. `ACCOUNT_LOCKED`·`INVALID_CREDENTIALS` (CHECK 없음) |
| ip / user_agent | VARCHAR(64)/(500) | 접속 IP, 브라우저 |
| occurred_at | TIMESTAMP NOT NULL | 발생 시각, 기본 `CURRENT_TIMESTAMP` |

- 추가만 하는 테이블(수정·삭제 없음). 인덱스: `idx_system_access_log_tenant_time (tenant_id, occurred_at DESC)`, `idx_system_access_log_tenant_event_time (tenant_id, event_cd, occurred_at DESC)`, `idx_system_access_log_tenant_login (tenant_id, login_code, event_cd, occurred_at DESC)`(20261215_004, 적용).
- 메뉴 `ST_SYSTEM_HISTORY`(`이력관리`, `/settings/system/history`, 부모 `ST_SYSTEM`)는 `READ` 권한만 정의하고 `PLATFORM_ADMIN`에만 `READ`를 부여한다(seed는 대상 테넌트 지정 필요).
- 스크립트: [backend/DATABASE/20261130](../../backend/DATABASE/20261130) 및 [docs/database/20261130](20261130) 의 `20261130_004_*`

## 업무 변경 이력: tb_system_change_history (20261201_005, 적용 전)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| change_history_id | BIGINT identity PK | 변경 이력 ID |
| tenant_id | BIGINT NOT NULL | 테넌트. FK 없음(이력 보존) |
| module_cd | VARCHAR(20) NOT NULL | 모듈(`SALES`, `PURCHASE` …). 서비스 `ChangeDoc`이 결정 |
| doc_type | VARCHAR(40) NOT NULL | 문서 종류(`SALES_ORDER` …). `ChangeDoc` 이름 |
| doc_id | BIGINT NOT NULL | 원본 문서 ID |
| doc_no | VARCHAR(50) | 화면 표시용 문서번호 |
| action_cd | VARCHAR(10) NOT NULL | `CREATE`·`UPDATE`·`DELETE` (CHECK) |
| before_snapshot / after_snapshot | JSONB | 헤더+상세 JSON. CREATE는 before 없음, DELETE는 after 없음, UPDATE는 둘 다 필수(CHECK) |
| changed_by | VARCHAR(100) | 변경자 로그인 코드 |
| changed_at | TIMESTAMP NOT NULL | 변경 시각, 기본 `CURRENT_TIMESTAMP` |

- 추가만 하는 테이블(수정·삭제 없음). 인덱스: `idx_system_change_history_tenant_time (tenant_id, changed_at DESC)`, `idx_system_change_history_tenant_doc (tenant_id, doc_type, doc_id, changed_at DESC)`.
- 스크립트: [backend/DATABASE/20261201](../../backend/DATABASE/20261201) 및 [docs/database/20261201](20261201) 의 `20261201_005_*`

### 기초재고: tb_stock_opening_hd / tb_stock_opening_dt (2026-12-05, 미적용)

재고 도입 시점의 실물 재고를 문서로 입력한다. 저장하면 상세 행마다 LOT를 발급하고 `StockLedgerService`가 `OPENING` 수불 이력·현재고를 늘린다. 수정·취소는 반대분개이며 취소는 헤더 `use_at='N'`이다. [상세사양서](../spec/20261205/20261205_001_기초재고입력_상세사양서.md), [변경 이력과 생성/롤백 SQL](20261205/20261205_001_change_stock_opening.md), [backend 사본](../../backend/DATABASE/20261205).

| 테이블 | 주요 컬럼 | 제약 |
| --- | --- | --- |
| `tb_stock_opening_hd` | `stock_opening_id`(PK), `tenant_id`, `opening_no`(SB-yyyyMMdd-NNNN), `opening_dt`(기준일=수불일자), `remark`, `use_at`(Y/N), 감사 4(`created_by/updated_by` varchar(100)) | `UNIQUE(tenant_id, opening_no)`, `UNIQUE(stock_opening_id, tenant_id)`, CHECK `use_at`, FK `tb_tenant`, 인덱스 `(tenant_id, opening_dt)` |
| `tb_stock_opening_dt` | `stock_opening_detail_id`(PK), 헤더 FK, `line_no`, `material_id`, `warehouse_id`, `location_code`(기본 `''`), `opening_qty`(>0), `manufacture_dt`, `expire_dt`, `lot_id`, `lot_no`, `remark`, 감사 4 | 헤더 복합 FK `ON DELETE CASCADE`, `UNIQUE(헤더, line_no)`, FK `tb_material_info (material_id, tenant_id)`·`tb_warehouse`·`tb_warehouse_location (tenant_id, warehouse_id, location_code)`·`tb_material_lot (tenant_id, lot_id)`, CHECK `line_no>0`·`opening_qty>0`·`location_code=btrim(...)`, 인덱스 `(tenant_id, material_id)`·`(tenant_id, warehouse_id)` |

- 수불 이력 연결: `source_type='STOCK_OPENING'`, `io_type='OPENING'`, `source_id`=헤더 ID, `source_detail_id`=상세 ID, `source_no`=`opening_no`.
- 품목·제조일은 저장 후 변경하지 않는다(서비스 규칙). 금액 컬럼은 없다(2단계 금액 관리에서 추가).

## 변경 이력

- 2026-12-04: 공통코드 그룹 잠금을 위해 `tb_common_code_group.code_lock_yn CHAR(1) NOT NULL DEFAULT 'N'`(CHECK `ck_common_code_group_code_lock` Y/N)을 추가하는 `20261204_001`을 정의했다. 작성 당시 컬럼 부재를 확인했고 이후 재조회에서 컬럼과 CHECK가 업무 DB에 존재함을 확인했다(적용 주체 미확인, 잠금 그룹 0건). [docs/database/20261204](20261204) 및 [backend 사본](../../backend/DATABASE/20261204) 참고.
- 2026-12-04: 수주 라인 진행상태 공통코드 그룹 `SALES_LINE_STATUS`(잠금 Y)·항목 6개 시드 `20261204_002`와 기존 `tb_sales_order_dt.line_status`·`tb_sales_order_hd.status` 보정 `20261204_003`을 정의했다(스키마 변경 없음, 데이터만). 업무 DB 미적용, 격리 DB(`s_erp_mcp_test`)에서 시드 멱등·롤백을 검증했다. 보정 SQL의 판정 규칙은 서버 `SalesLineStatusRule`과 이중화되어 있다. [docs/database/20261204](20261204) 및 [backend 사본](../../backend/DATABASE/20261204) 참고.
- 2026-12-05: 기초재고 문서 테이블 `tb_stock_opening_hd`/`tb_stock_opening_dt`, 구매자재 재고관리 메뉴(`MATERIALS_STOCK`, 기초재고등록·현황), 변경 이력 문서 종류 `STOCK_OPENING`을 추가하는 `20261205_001`을 정의했다. 읽기 전용 MCP로 대상 테이블이 없음, 참조 대상 UNIQUE(`tb_material_info`·`tb_material_lot`·`tb_warehouse_location`), 출고 메뉴 권한 구성(등록 READ·CREATE·UPDATE·DELETE, 현황 READ·EXCEL)을 확인했다. 오너 확인 전이라 실제 DB에는 적용하지 않았다. [docs/database/20261205](20261205) 및 [backend 사본](../../backend/DATABASE/20261205) 참고.
- 2026-12-04: 개발 DB 시험 데이터 `20261204_010`(스키마 변경 없음, `s-erp_central_dev` 전용)을 적용했다. 품목 LOT 관리 93/10, 기존 입고 54행 LOT 소급 생성, 창고별 Location 20개(200개), 사용 중 창고 4개에 품목 83개 기본 위치(332건). [변경 이력](20261204/20261204_010_change_location_lot_dev_data.md)
- 2026-12-04: 창고 Location을 도입하는 `20261204_014`을 정의했다(가입고 상세 `tb_purchase_arrival_dt.location_code` 포함).
  - 신규 테이블: Location 마스터 `tb_warehouse_location`, 품목 보관위치 `tb_warehouse_location_material`(품목+창고 기본 위치 1개, 보관위치 여러 개)
  - 모든 창고에 미지정(`''`) 시스템 행을 만든다.
  - `tb_purchase_arrival_dt.location_code`(75행)와 `tb_purchase_receipt_dt.location_code`(54행)를 추가한다.
  - 재고 3단·가입고·입고 상세에 Location FK를 추가한다.
  - Location관리 메뉴 `CO_LOCATION`과 변경 이력 문서 종류 `WAREHOUSE_LOCATION`을 추가한다.
  - 읽기 전용 MCP로 대상 테이블이 없음, 재고 3단 0행, 입고 상세 54행(테넌트 불일치 0)을 확인했다. 실제 DB에는 적용하지 않았다.
  - [docs/database/20261204](20261204) 및 [backend 사본](../../backend/DATABASE/20261204) 참고.
- 2026-12-02: 영업 상세 공통댓글을 위해 `tb_common_comment.chk_tb_common_comment_event_type`에 SYSTEM 이벤트 `DOC_CREATED`/`DOC_UPDATED`/`DOC_DELETED`를 추가하는 `20261202_002`, `tb_notification.chk_notification_event_source`에 (`SALES_COMMENT_MENTION`, `SALES_COMMENT`) 조합을 추가하는 `20261202_003`을 정의했다. 읽기 전용 MCP `pg_get_constraintdef`로 기존 정의(13종 이벤트, 4개 알림 조합)를 확인했고 행 데이터는 조회하지 않았다. 실제 DB에는 적용하지 않았다(사용자 반영). [docs/database/20261202](20261202) 및 [backend 사본](../../backend/DATABASE/20261202) 참고.
- 2026-12-01: 시스템 이력관리 2단계로 업무 변경 이력 `tb_system_change_history` 신규 1개를 추가하는 스크립트(20261201_005)를 작성했다. 적용 전. [backend/DATABASE/20261201](../../backend/DATABASE/20261201) 참고.
- 2026-12-01: 환경설정 메뉴별 권한 전환으로 `tb_menu.platform_only_at CHAR(1) NOT NULL DEFAULT 'N'`(CHECK Y/N) 추가 및 모듈관리 메뉴 `Y` 표시 `20261201_006`, `tb_system_policy` 제약 `ck_system_policy_builtin` 제거와 소수점 관리 8개·영업관리 3개 `system_policy_at='Y'`(소수점 `platform_only_at='N'`) `20261201_007`을 정의했다. 읽기 전용 MCP로 `tb_menu` 컬럼 부재, `system_policy_at='Y'` 2건, 제약 정의를 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261201](20261201) 및 [backend 사본](../../backend/DATABASE/20261201) 참고.
- 2026-12-02: 품목 상위 품목 여부로 `tb_material_info.parent_at VARCHAR(1) NOT NULL DEFAULT 'N'`(CHECK `ck_tb_material_info_parent_at` Y/N)을 추가하고 하위가 있는 상위 품목을 `Y`로 채우는 `20261202_009`를 정의했다(상위 품목은 반제품만 가능, 서버가 하위 등록 시 갱신). 읽기 전용 MCP로 `parent_at` 컬럼 부재와 상위 2건(모두 반제품)·하위 3건(모두 제품)을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261202](20261202), [backend 사본](../../backend/DATABASE/20261202) 참고.
- 2026-12-02: 품목 이미지 보관용 `tb_material_images`(품목당 여러 장, `bytea`, 형식·크기 CHECK, 복합 FK CASCADE)를 만드는 `20261202_011`을 정의했다. 읽기 전용 MCP로 `tb_material_info`의 UNIQUE `(material_id, tenant_id)`와 감사 컬럼 형식을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261202](20261202), [backend 사본](../../backend/DATABASE/20261202) 참고.
- 2026-12-02: 공통코드 상세에 약어 `tb_common_code_item.item_nm_abbr VARCHAR(100) NULL`을 추가하는 `20261202_013`을 적용했다(화면은 정렬순서-비고 사이에 노출, 물리 컬럼은 테이블 끝). 읽기 전용 MCP로 컬럼 존재를 확인했다. [docs/database/20261202](20261202), [backend 사본](../../backend/DATABASE/20261202) 참고.
- 2026-12-02: 변경 이력 문서 종류 공통코드(`tb_common_code_item`, 그룹 `CHANGE_DOC_TYPE`)에 구매요청·구매요청확정·발주·가입고·입고·출고의뢰·출고·수입검사·품목·매입단가·매출단가 11개 항목을 추가하는 데이터 시드 `20261202_002`를 정의했다(스키마 변경 없음, `20261202_001`의 그룹 시드 선행 필요). 읽기 전용 MCP로 테넌트 1개·그룹 1개(항목 SALES_ORDER 1건)와 유니크 키 `(group_id, item_code)`, 11개 모두 신규 추가임을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261202](20261202) 및 [backend 사본](../../backend/DATABASE/20261202) 참고.
- 2026-12-02: 변경 이력 문서 종류 공통코드(`tb_common_code_item`, 그룹 `CHANGE_DOC_TYPE`)에 사원(`EMPLOYEE`) 항목 1개를 추가하는 데이터 시드 `20261202_005`를 정의했다(스키마 변경 없음, `20261202_001`의 그룹 시드 선행 필요, `20261202_002`와 독립). 읽기 전용 MCP로 그룹 id 52와 `EMPLOYEE` 미등록, 최대 정렬 120을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261202](20261202) 및 [backend 사본](../../backend/DATABASE/20261202) 참고.
- 2026-12-03: `20261203_004` 시드는 모든 tenant의 `CHANGE_DOC_TYPE` 그룹에 `WORK_STANDARD` 항목을 `CHANGE_MODULE.COMMON`(기준정보, 40)의 자식으로 추가한다. `20261202_010` 계층 시드 선행이 필요하며 그룹·모듈 누락이나 상위 항목 등의 충돌은 변경하지 않고 실패한다. 롤백은 이 시드 표식이 있는 항목만 제거한다. DB에는 적용하지 않았다.
- 2026-12-04: 작업표준서 공정절차-배합비 투입원료 연결 테이블 `tb_co_work_standard_process_input_dt`와 기존 `input_materials`(`가 > 나`) 라벨을 같은 작업표준서의 `input_order`가 일치하는 배합비 행 연결로 옮기는 백필을 정의했다. 격리 테스트 DB에서 문장 단위로 검증했고 업무 DB에는 적용하지 않았다. [변경 이력](20261204/20261204_008_change_work_standard_process_input.md), [DDL·백필](20261204/20261204_008_create_work_standard_process_input.sql), [롤백](20261204/20261204_008_rollback.sql).
- 2026-12-01: 시스템 보호 규칙으로 `tb_module`/`tb_permission`/`tb_system_policy`에 `platform_only_at CHAR(1) NOT NULL DEFAULT 'N'`(CHECK Y/N) 추가 `20261201_002`, `tb_role` PLATFORM_ADMIN 유일 부분 인덱스 `uq_role_platform_admin` `20261201_003`, 소수점 관리 정책 8개 `platform_only_at='Y'` 표시 `20261201_004`를 정의했다. 읽기 전용 MCP로 컬럼 부재, PLATFORM_ADMIN 1건, 정책 8개 존재를 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261201](20261201) 및 [backend 사본](../../backend/DATABASE/20261201) 참고.

### tb_purchase_outbound_request_hd / _dt, tb_purchase_outbound_hd / _dt (2026-11-24, 적용·MCP 확인 완료)

구매자재 출고의뢰(MES TPR501·TPR502)와 출고(MES TMA502·TMA503). 취소는 헤더 `use_at`('Y'/'N'), 모든 테이블에 `tenant_id`와 감사 컬럼 4개(`created_by/at`, `updated_by/at`)를 둔다.

| 테이블 | 주요 컬럼 | 제약 |
| --- | --- | --- |
| `tb_purchase_outbound_request_hd` | `purchase_outbound_request_id`(PK), `request_no`(MQ-yyyyMMdd-NNNN), `request_dt`, `requester_id`, `request_dept_id`, `remark`, `use_at` | `UNIQUE(tenant_id, request_no)`, `UNIQUE(id, tenant_id)`, FK `tb_tenant`·`tb_user`·`tb_department` |
| `tb_purchase_outbound_request_dt` | `purchase_outbound_request_detail_id`(PK), 헤더 FK, `line_no`, `material_id`, `request_qty`(>0), `out_request_dt`, `warehouse_id`, `use_type`(`PURCHASE_USE_TYPE`), `request_remark`, `close_at`(기본 N) | 헤더 FK `ON DELETE CASCADE`, `UNIQUE(헤더, line_no)`, `UNIQUE(detail_id, tenant_id)`, FK `tb_material_info`·`tb_warehouse` |
| `tb_purchase_outbound_hd` | `purchase_outbound_id`(PK), `outbound_no`(MO-yyyyMMdd-NNNN), `outbound_dt`, `outbounder_id`, `remark`, `use_at` | `UNIQUE(tenant_id, outbound_no)`, `UNIQUE(id, tenant_id)`, FK `tb_tenant`·`tb_user` |
| `tb_purchase_outbound_dt` | `purchase_outbound_detail_id`(PK), 헤더 FK, `line_no`, `purchase_outbound_request_detail_id`(FK), `outbound_qty`(>0), `warehouse_id`, `location_code`·`lot_id`·`lot_no`(재고 연결, 기존 행 NULL, 20261205_002), `remark` | 헤더 FK `ON DELETE CASCADE`, `UNIQUE(헤더, line_no)`, `UNIQUE(헤더, 의뢰 상세, 창고, Location, LOT)`, LOT 복합 FK, 의뢰 상세 (id, tenant_id) 복합 FK |

- 출고 헤더에는 의뢰번호를 두지 않는다. 출고 상세가 의뢰 상세를 참조해 한 출고에 여러 의뢰 품목을 묶는다. 품목·의뢰량은 의뢰 상세 조인으로 읽는다.
- 재고·LOT 컬럼은 재고 설계 확정 후 출고 상세에 추가한다.
- [적용 SQL](20261124/20261124_001_create_purchase_outbound.sql), [롤백 SQL](20261124/20261124_001_rollback_purchase_outbound.sql), [메뉴 seed](20261124/20261124_001_seed_purchase_outbound_menu.sql), [메뉴 롤백](20261124/20261124_001_rollback_purchase_outbound_menu.sql), [변경 이력](20261124/20261124_001_change_purchase_outbound.md), [backend 사본](../../backend/DATABASE/20261124)

## 변경 이력

- 2026-11-30: 시스템 이력관리 1단계로 접속 이력 `tb_system_access_log` 신규 1개와 `ST_SYSTEM_HISTORY` 이력관리 메뉴 seed를 추가하는 스크립트(20261130_004)를 작성했다. 적용 전. [backend/DATABASE/20261130](../../backend/DATABASE/20261130) 참고.
- 2026-11-30: 공통 문서 공유(링크+코드)·메일 발송 이력으로 `tb_common_share_link`, `tb_common_share_access_log`, `tb_common_mail_log` 신규 3개를 추가하는 스크립트(20261130_003)를 작성했다. 적용 전. [backend/DATABASE/20261130](../../backend/DATABASE/20261130) 참고.
- 2026-11-30: 거래처 관리 분류 체계 정비로 `tb_cls_partner.system_code`(분류1 시스템 코드 HQ·BRANCH·PURCHASE·SALES·BOTH, 테넌트 내 유일, 분류1에만 허용)와 `tb_customer_info.telephone_no2`·`sales_manager_user_id`(`tb_user.user_id` FK)를 추가하는 `20261130_002`, 분류1 7개·분류2 시드와 테스트 분류 삭제 `20261130_003`을 정의했다. 거래처 분류는 화면에서 분류1/분류2로 부르며 컬럼명 `business_kind1/2`는 그대로다. 분류1이 본사(HQ)인 거래처는 테넌트당 1곳이며 회사정보(`tb_tenant`)와 겹치는 항목을 서로 맞춘다. 상세주소 `tb_customer_info.address_detail`(`20261130_004`)도 추가했다. 스크립트는 작성 완료 상태이며 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261130](../../backend/DATABASE/20261130) 및 [docs/database/20261130](20261130) 참고.
- 2026-11-24: 구매자재 출고 테이블 4개(`tb_purchase_outbound_request_hd/dt`, `tb_purchase_outbound_hd/dt`)와 `MATERIALS_OUTBOUND` 메뉴·권한 `20261124_001`을 정의했다. [docs/database/20261124](20261124) 및 [backend 사본](../../backend/DATABASE/20261124) 참고. 적용 후 MCP로 테이블·제약·메뉴를 확인했다.
- 2026-11-23: 단가 공통단가(거래처 없는 단가)를 폐지하는 `20261123_002`를 정의했다. 공통단가 행 백업·삭제, `tb_item_partner_price.customer_id` NOT NULL, 공통단가 전용 유니크 인덱스 삭제, 거래처 2곳 이상인데 기본 거래처가 없는 매입 품목의 기본 거래처 보정을 포함한다. [docs/database/20261123](20261123) 및 [backend 사본](../../backend/DATABASE/20261123) 참고. 적용 전, 격리된 PGlite에서 실행·재실행·롤백을 검증했다.
- 2026-11-20: 품목 기본 거래처 `tb_item_default_supplier` 신설, 단가 `tb_item_partner_price.order_type`(발주구분) 추가, 한 곳뿐인 품목의 기본 거래처 초기 지정 `20261120_006`을 정의했다. 읽기 전용 MCP로 `tb_material_info`·`tb_customer_info` 복합 유일 키와 단가 제약을 확인했고 실제 DB에는 적용하지 않았으며 격리된 PGlite에서 이전·제약·재실행·롤백 중단 조건을 검증했다. [docs/database/20261120](20261120) 참고.
- 2026-11-18: 확정 상세 `tb_purchase_request_dt`에 `tax_type`·`vat_included_at`(NULL 허용, CHECK Y/N)을 추가하는 `20261118_002`, 단가 `tb_item_partner_price.unit_price` NOT NULL 해제와 원화·외화 단가 중 하나 이상 CHECK `20261118_003`을 정의했다. [docs/database/20261118](20261118) 및 [backend 사본](../../backend/DATABASE/20261118) 참고. 적용 전.
- 2026-11-18: 단가 `tb_item_partner_price`에 기본단가(`customer_id` NULL 허용), `tax_type`·`vat_included_at`·`foreign_unit_price` 추가, `currency` 선택화(기존 KRW→NULL), 기본단가 부분 유니크 인덱스를 추가하는 `20261118_001`을 정의했다. [docs/database/20261118](20261118) 및 [backend 사본](../../backend/DATABASE/20261118) 참고. 적용 전.
- 2026-11-17: 입고 상세 `tb_purchase_receipt_dt`에 매입마감 컬럼 9개(`closing_month`, `closed_at`, `closed_by`, `closing_unit_price`, `closing_tax_type`, `closing_vat_included_at`, `closing_supply_amt`, `closing_vat_amt`, `closing_total_amt`)와 CHECK 4개, 인덱스 `ix_purchase_receipt_dt_closing_month`를 추가하는 `20261117_007`, 매입마감처리 메뉴 `20261117_008`을 정의했다. 읽기 전용 MCP로 컬럼이 아직 없음을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261117](20261117) 및 [backend 사본](../../backend/DATABASE/20261117) 참고.
- 2026-11-17: 입고 상세 `tb_purchase_receipt_dt`에 수입검사 연결 컬럼 `quality_inspection_detail_id`(FK `ON DELETE SET NULL`)·`inspection_no`와 인덱스를 추가하는 `20261117_006`을 정의했다. 읽기 전용 MCP로 두 컬럼이 아직 없음을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261117](20261117) 및 [backend 사본](../../backend/DATABASE/20261117) 참고.

- 2026-11-17: 자재 수입검사 테이블 `tb_quality_inspection_hd`/`tb_quality_inspection_dt` 생성 `20261117_004`, 품질관리 모듈·수입검사 그룹·자재수입검사등록/현황 메뉴 `20261117_005`를 정의했다. 읽기 전용 MCP로 수입검사 테이블과 `QUALITY` 모듈이 아직 없음, `tb_module`(`module_id` identity, `(tenant_id, module_code)` 유일)과 `tb_menu` 유일 제약, 입고등록·입고현황 역할 권한(각 4건)을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261117](20261117) 및 [backend 사본](../../backend/DATABASE/20261117) 참고.

- 2026-11-17: 입고 테이블 `tb_purchase_receipt_hd`/`tb_purchase_receipt_dt` 생성 `20261117_001`, 입고등록 메뉴 `20261117_002`, 입고현황 메뉴 `20261117_003`을 정의했다. 읽기 전용 MCP `list_tables`로 입고·수입검사·재고 테이블이 아직 없음을 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261117](20261117) 및 [backend 사본](../../backend/DATABASE/20261117) 참고.


- 2026-11-16: 가입고 테이블 `tb_purchase_arrival_hd`/`tb_purchase_arrival_dt` 생성 `20261116_002`, 입고관리 그룹·가입고등록 메뉴 `20261116_003`, 가입고현황 메뉴 `20261116_004`를 정의했다. 읽기 전용 MCP로 발주·거래처·창고 구조와 기존 `MATERIALS_*` 메뉴를 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261116](20261116) 및 [backend 사본](../../backend/DATABASE/20261116) 참고.

- 2026-11-16: 전자결재 워크플로 알림을 공통 알림 저장소에 연결하기 위해 `tb_notification.chk_notification_event_source`에 `APPROVAL_WORKFLOW` / `APPROVAL_STATUS_EVENT` 쌍을 추가하는 `20261116_001`을 정의했다. 기본 PostgreSQL MCP의 테이블/컬럼 metadata 조회는 성공했으나 CHECK 제약 조회는 실패했다. 저장소 DDL을 대체 근거로 사용했으며 실제 DB에는 적용하지 않았다. [docs/database/20261116](20261116) 및 [backend 사본](../../backend/DATABASE/20261116) 참고.
- 2026-11-16: 견적관리의 `quotation-create`/`quotation-status` 메뉴 seed와 기존 수주 메뉴 권한을 복사하는 `20261116_002`를 정의했다. `tb_menu`, `tb_module`, 메뉴/역할 권한 테이블 메타데이터를 MCP로 확인했고 tenant 행은 조회하지 않았다. 승인된 테넌트 ID를 지정해야 하며 이 작업에서는 스키마와 메뉴 seed를 DB에 적용하지 않았다. [docs/database/20261116](20261116) 및 [backend 사본](../../backend/DATABASE/20261116) 참고.
- 2026-11-12: 동일 거래처의 여러 수주를 한 출하 문서로 등록할 수 있도록 상세-헤더 대표 수주 복합 FK만 제거하는 `20261112_008`을 정의했다. 읽기 전용 PostgreSQL MCP로 상세 수주 컬럼과 관련 복합 FK를 확인했고, 상세별 수주/계획 외래키는 유지한다. 실제 DB에는 적용하지 않았다. [docs/database/20261112](20261112) 및 [backend 사본](../../backend/DATABASE/20261112) 참고.
- 2026-11-13: 발주서 출력용 스냅샷·출력 컬럼 `20261113_006`을 정의했다. `tb_purchase_order_hd`에 회사·구매처·발주자 스냅샷과 출력 일시·출력자를 추가한다(기존 발주는 NULL, 출력 시 현재 정보로 대체). 읽기 전용 MCP로 원본 컬럼 구조를 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261113](20261113) 참고.
- 2026-11-13: 구매자재 메뉴 그룹 재구성 `20261113_004`(구매관리 → 구매요청관리, 발주관리 그룹 신설·발주등록 이동)와 발주현황 메뉴 `MATERIALS_ORDER_STATUS` seed `20261113_005`를 정의했다. 테이블 변경은 없고 실제 DB에는 적용하지 않았다. [docs/database/20261113](20261113) 참고.
- 2026-11-13: 발주 테이블 `tb_purchase_order_hd`/`tb_purchase_order_dt` 생성 `20261113_002`, 발주등록 메뉴 `20261113_003`, 부가세구분 공통코드 `20261113_001`을 정의했다. 읽기 전용 MCP로 구매요청·확정·거래처·창고·단가 구조와 기존 메뉴를 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261113](20261113) 참고.
- 2026-11-12: 구매요청확정 품목 단위 확정 `20261112_006`을 정의했다. 확정 연결을 `tb_purchase_request_dt.purchase_confirm_id`로 옮기고 헤더 연결을 삭제, 요청 상태에 `PARTIALLY_CONFIRMED` 추가. 격리된 PGlite에서 002→005→006 적용·제약·롤백 중단 조건을 검증했다.
- 2026-11-12: 구매요청확정 묶음 확정 구조 `20261112_005`를 정의했다. `tb_purchase_confirm_hd`(확정번호 MC) 신설, `tb_purchase_request_hd`에 `purchase_confirm_id` 추가·`confirm_dt`/`confirmer_id` 이전 후 삭제, 기존 확정 데이터 이전(통화 혼합 시 중단). 격리된 PGlite에서 이전·제약·롤백을 검증했다.
- 2026-11-12: 구매자재 공통코드(발주구분·사용용도) seed `20261112_001`, 구매요청 헤더/상세 테이블과 `MATERIALS` 모듈·구매요청등록 메뉴 `20261112_002`, 구매요청현황 메뉴 `20261112_003`을 정의했다. 읽기 전용 MCP로 메타데이터만 확인했고 실제 DB에는 적용하지 않았으며 격리된 PGlite에서 생성·제약·재실행·롤백을 검증했다. [docs/database/20261112](20261112) 참고.
- 2026-11-11: 기준정보 모듈에 `CO_WORK_STD`(작업표준서 관리)와 `CO_WORK_STD_RECIPE`(작업표준서 등록(레시피), `/co/work-standard/work-standard-recipe`) 메뉴 seed와 가드형 롤백 `20261111_003`을 정의했다. 스키마 변경은 없으며 `CO_MATERIAL` 역할 권한을 복사한다. 읽기 전용 MCP로 `tb_menu` 구조·기준정보 메뉴 경로·권한 코드·신규 코드 미존재를 확인했고 실제 DB에는 적용하지 않았다. [docs/database/20261111](20261111) 및 [backend 사본](../../backend/DATABASE/20261111) 참고.
- 2026-11-05: PLATFORM_ADMIN 전용 시스템 정책 저장소 `tb_system_policy`/`tb_system_policy_history`, 기본 정책(납품계획 운영모드·초과납품 정책) 현재값 복제 seed, `ST_SYSTEM_POLICY` 메뉴 seed와 데이터 보존형 롤백 `20261105_004`를 정의했다. 읽기 전용 PostgreSQL MCP `list_tables`(정책 테이블 부재)와 `describe_table`(tb_tenant, tb_user, tb_menu, tb_module, tb_role, tb_permission, tb_menu_permission, tb_role_menu_permission, tb_sales_delivery_plan_hd, tb_user_menu_favorite)로 메타데이터만 확인했고 데이터 행은 조회하지 않았다. 본 작업에서 실제 DB에는 적용하지 않았으며 격리된 PGlite에서 검증했다. 후속 MCP `list_tables`/`describe_table`(tb_tenant, tb_sales_delivery_plan_hd, tb_sales_order_hd, tb_system_policy, tb_id_sequence) 재확인 시 정책 테이블이 기본 DB에 존재했으나 본 작업이 적용한 것은 아니다. [backend/DATABASE/20261105](../../backend/DATABASE/20261105) 및 [docs/database/20261105](20261105) 참고.
- 2026-11-03: 공통 알림의 추가 채널을 위한 Web Push subscription/outbox/delivery 저장 구조와 due/lease 인덱스 초안 `20261103_001`을 정의했다. 구현 후 검토에서 읽기 전용 PostgreSQL MCP `list_tables`와 `describe_table`로 `tb_notification`, `tb_user`, `tb_tenant`의 현재 메타데이터를 재확인했고 데이터 행은 조회하지 않았으며, 실제 DB에 DDL을 적용하지 않았다. [backend/DATABASE/20261103](../../backend/DATABASE/20261103) 및 [docs/database/20261103](20261103) 참고.
- 2026-11-02: 기안자 최종확인 도입 중 실제 결재선 participant unique 제약이 동일 기안자의 일반 결재 행/내부 최종확인 행 삽입을 막는 것을 MCP 메타데이터로 확인했다. 일반 participant 중복 제한과 문서당 최종확인 단일 행 제한으로 분리하고, 배포 전 진행 중 문서는 최종처리 시 확인 행을 생성하는 계약을 추가했다. [20261102_003 DDL/rollback/변경 이력](20261102/20261102_003_change_drafter_final_confirmation_schema.md) 참고.
- 2026-10-30: 공통 알림 및 1:1 쪽지 `tb_notification`, `tb_direct_message_thread`, `tb_direct_message` DDL/rollback 참고 초안 `20261030_005`를 정의했다. 읽기 전용 PostgreSQL MCP로 세 테이블의 컬럼, 제약 및 인덱스가 이미 존재하며 초안과 일치함을 확인했다. 행 데이터는 조회하지 않았고, 기존 DB에 적용하지 않았다. 초안은 현재 DB에 실행하지 않는다. [backend/DATABASE/20261030](../../backend/DATABASE/20261030) 및 [docs/database/20261030](20261030) 참고.
- 2026-10-29: 참조자별 확인을 위해 `tb_electronic_approval_line_info` 참조 행의 `CONFIRMED`/`action_at` 상태와 `tb_common_comment` SYSTEM `REFERENCE_CONFIRMED` 이벤트를 허용하는 `20261029_001` migration 초안을 정의했다. 읽기 전용 PostgreSQL MCP의 테이블/컬럼 및 CHECK 제약 메타데이터를 확인했고, 행 데이터는 조회하지 않았다. 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261029](../../backend/DATABASE/20261029) 및 [docs/database/20261029](20261029) 참고.
- 2026-10-30: `tb_common_comment` SYSTEM event CHECK 허용 목록에 참조자 추가 이력 `REFERENCE_ADDED`를 추가하는 `20261030_006` migration 초안을 정의했다. 읽기 전용 PostgreSQL MCP에서 기존 CHECK 제약을 확인했고, 행 데이터는 조회하지 않았다. 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261030](../../backend/DATABASE/20261030) 및 [docs/database/20261030](20261030) 참고.
- 2026-10-30: 알림 유형 필터와 사용자별 soft archive를 위해 `tb_notification.archived_at` 및 partial indexes를 추가하는 `20261030_008` migration 초안을 정의했다. 읽기 전용 PostgreSQL MCP의 `list_tables`와 `describe_table(tb_notification)`로 기존 `event_type`, `read_at`, `created_at` 및 `archived_at` 부재를 확인했고, 행 데이터는 조회하지 않았다. 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261030](../../backend/DATABASE/20261030) 및 [docs/database/20261030](20261030) 참고.
- 2026-10-30: 1:1 쪽지 대화방 참여자별 삭제(숨김)를 위해 `tb_direct_message_thread.participant_a_hidden_at`/`participant_b_hidden_at`을 추가하는 `20261030_009` migration 초안을 정의했다. 읽기 전용 PostgreSQL MCP의 `describe_table(tb_direct_message_thread)`로 현재 컬럼과 숨김 컬럼 부재를 확인했고, 행 데이터는 조회하지 않았다. 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261030](../../backend/DATABASE/20261030) 및 [docs/database/20261030](20261030) 참고.
- 2026-10-28: 전자결재 문서 식별을 내부 PK와 분리하기 위해 `tb_electronic_approval_main.document_no`를 추가하고 기존 행을 tenant/생성일 순서로 backfill하며 tenant별 unique와 `tb_id_sequence` 초기화를 정의했다. 기본 PostgreSQL MCP의 테이블 목록 및 컬럼 메타데이터를 확인했고 데이터 행은 조회하거나 변경하지 않았다. 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261028](../../backend/DATABASE/20261028) 및 [docs/database/20261028](20261028) 참고.

- 2026-10-27: 품목·거래처 분류 tenant schema DDL 초안 `20261027_002`를 정의했다. central DB `business_kind1/2` nonblank guard, tenant 복합 FK, 소분류-부모 일치 FK 및 데이터 존재 시 중단하는 rollback을 포함하며 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261027](../../backend/DATABASE/20261027) 및 [docs/database/20261027](20261027) 참고.
- 2026-10-26: 수주 헤더/상세 신규 테이블 DDL 초안 `20261026_008`을 정의했다. 테넌트 범위 FK와 별도 상세 ID, guarded rollback을 포함하며 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261026](../../backend/DATABASE/20261026) 및 [docs/database/20261026](20261026) 참고.

- 2026-10-22: 품목 테이블이 없는 환경의 DDL 누락을 보완했다. tenant MCP로 37개 컬럼과 기본값/주석/제약/인덱스를 재확인하고 `20261022_010_create_material_schema.sql`과 빈 신규 테이블 전용 롤백을 두 DB 이력 폴더에 추가했다. 기존 테이블 수정 및 실제 DB 적용은 수행하지 않았다.

- 2026-10-22: 지정 tenant MCP로 기존 `tb_material_info`의 타입/길이/주석/제약을 확인하고 품목관리와 IDS 초기화 `20261022_010`을 정의했다. DDL 변경과 SQL 적용은 수행하지 않았다.

- 2026-12-14: 공지·자료실·협업공간 글 문서번호를 위해 `tb_board_post.doc_no`, `tb_groupware_workspace_post.doc_no`(NULL 허용)와 부분 UNIQUE 인덱스를 추가하고 기존 글 번호를 채우는 `20261214_001` 스크립트를 작성했다. **상태: 미적용(오너 확인 대기)**. [backend/DATABASE/20261214](../../backend/DATABASE/20261214) 및 [docs/database/20261214](20261214) 참고.
- 2026-12-14: 그룹웨어 변경 이력을 위해 공통코드 `CHANGE_MODULE`(GROUPWARE)·`CHANGE_DOC_TYPE`(APPROVAL_DOCUMENT·NOTICE·BOARD_ARCHIVE·WORKSPACE_POST) seed `20261214_002`를 작성했다(데이터 seed, 스키마 변경 없음). **상태: 미적용(오너 확인 대기)**. [docs/database/20261214](20261214) 참고.
- 2026-10-22: 신규 환경용 그룹웨어 기준 DDL 및 공통코드 시드를 작성했다. MCP로 확인한 현행 그룹웨어 스키마 13개 테이블과 공통코드 5개 그룹/23개 항목을 반영했으며 현재 DB에는 적용하지 않았다. [backend/DATABASE/20261022](../../backend/DATABASE/20261022) 및 [docs/database/20261022](20261022) 참고.
- 2026-10-22: 기존 eGov `ids` 테이블의 `tb_customer_info` generator counter를 기존 거래처 코드 최댓값 기준으로 초기화하는 `20261022_005` migration을 정의했다. tenant 전용 PostgreSQL MCP에서 `tb_customer_info`/`ids` 컬럼과 제약 메타데이터를 확인했고 업무 데이터 및 ID 카운터 행은 조회하지 않았다. 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261022](../../backend/DATABASE/20261022) 및 [docs/database/20261022](20261022) 참고.

- 2026-10-20: 전자결재 문서의 개인별 고정 기능을 위해 `tb_electronic_approval_pin`과 사용자·tenant·문서 FK, 조회 인덱스를 추가하는 `20261020_007` migration 초안을 정의했다. 현재 MCP에서 테이블, FK 및 인덱스를 확인했으며 신규 기준선에도 반영했다. [backend/DATABASE/20261020](../../backend/DATABASE/20261020) 및 [docs/database/20261020](20261020) 참고.
- 2026-10-15: 사용자별 결재선 즐겨찾기 저장을 위해 `tb_electronic_approval_line_template` 및 `tb_electronic_approval_line_template_info` migration 초안을 정의했다. 현재 MCP에서 두 테이블과 제약/인덱스를 확인했으며 신규 기준선에도 반영했다. [backend/DATABASE/20261015](../../backend/DATABASE/20261015) 및 [docs/database/20261015](20261015) 참고.
- 2026-10-15: 커뮤니티 게시글의 tenant 격리 및 공유 분류 저장을 위해 `tb_board_post.tenant_id`와 `category_code` 전환 migration 초안을 정의했다. 현재 MCP에서 해당 컬럼을 확인했으며 신규 기준선에도 반영했다. [backend/DATABASE/20261015](../../backend/DATABASE/20261015) 및 [docs/database/20261015](20261015) 참고.
- 2026-10-14: 전자결재 기안 상신 취소 및 결재자 승인 취소 이력을 위해 `tb_common_comment` SYSTEM event CHECK에 `SUBMISSION_CANCELED`, `APPROVAL_CANCELED` 허용을 추가하는 `20261014_003` migration 초안을 정의했다. 읽기 전용 PostgreSQL MCP에서 기존 이벤트 계약을 확인했으며 USER NULL 조건과 기존 SYSTEM 이벤트를 보존했다. 실제 DB에는 적용하지 않았다. [backend/DATABASE/20261014](../../backend/DATABASE/20261014) 및 [docs/database/20261014](20261014) 참고.
- 2026-10-14: 전자결재 상세 사용자별 최초 조회 중복 방지를 위해 `tb_electronic_approval_main.view_count`와 `tb_electronic_approval_view_history`를 추가하는 `20261014_001` migration 초안을 정의했다. 현재 MCP에서 관련 컬럼, 테이블 및 제약을 확인했으며 신규 기준선에도 반영했다. [backend/DATABASE/20261014](../../backend/DATABASE/20261014) 및 [docs/database/20261014](20261014) 참고.
- 2026-10-12: 전자결재 상세의 기안자 제한 논리 삭제를 위해 `tb_electronic_approval_main.deleted_yn` 및 `tb_common_comment` SYSTEM `DELETED` 이벤트 허용을 `20261012_002` migration 초안으로 정의했다. 당시 메타데이터에는 main 논리 삭제 컬럼이 없었으나 현재 MCP에서 `deleted_yn`과 CHECK를 확인했으며 신규 기준선에 반영했다. [backend/DATABASE/20261012](../../backend/DATABASE/20261012) 및 [docs/database/20261012](20261012) 참고.
- 2026-10-08: `tb_common_comment` SYSTEM 이벤트 허용 목록에 `DRAFT_SAVED`를 추가하는 `20261008_004` migration 초안을 정의했다. 실제 DB 제약을 재확인하지 못했으며 적용하지 않았다. [backend/DATABASE/20261008](../../backend/DATABASE/20261008) 및 [docs/database/20261008](20261008) 참고.
- 2026-10-08: 문서 결재 본문/참여자 테이블, 공통 댓글 SYSTEM 이벤트 구분, 댓글 좋아요 테이블의 미적용 SQL 초안을 정의했다. [backend/DATABASE/20261008](../../backend/DATABASE/20261008) 및 [docs/database/20261008](20261008) 참고. 실제 DB에는 적용하지 않았다.
- 2026-10-01: HACCP 기안양식 기준정보 테이블 3종을 이관하고 `category_item_id`, `reg_term_id` 및 테넌트별 분류/주기 공통코드 seed를 정의했다. 적용 스크립트는 [backend/DATABASE/20261001](../../backend/DATABASE/20261001) 및 [docs/database/20261001](20261001) 참고. (미반영 SQL 초안)
- 2026-10-02: `tb_drafting_work_category`의 삭제되지 않은 양식 코드에 테넌트별 부분 unique index를 추가하는 SQL 초안을 정의했다. [backend/DATABASE/20261002](../../backend/DATABASE/20261002) 및 [docs/database/20261002](20261002) 참고. (미반영 SQL 초안)
- 2026-10-02: 조건별 숫자 발번을 위한 `tb_id_sequence`와 공통코드 그룹별 카운터 초기화를 추가했다. [backend/DATABASE/20261002](../../backend/DATABASE/20261002) 및 [docs/database/20261002](20261002) 참고.
- 2026-09-16: 공통 첨부/댓글 스키마 추가로 `tb_common_file`, `tb_common_comment` 신규 테이블 생성. 공통 서비스는 `owner_type + owner_id` 기준으로 notice, board, approval, feed를 모두 재사용할 수 있도록 정리. 적용 스크립트는 [backend/DATABASE/20260916](../../backend/DATABASE/20260916) 및 [docs/database/2026-09-16](2026-09-16) 참고.
- 2026-09-18: 공지사항 본문 이미지와 일반 첨부파일을 구분하기 위해 `tb_common_file.file_usage_type` 컬럼 및 허용값 제약을 추가. 적용 스크립트는 [backend/DATABASE/20260918](../../backend/DATABASE/20260918) 및 [docs/database/20260918](20260918) 참고.
- 2026-09-16: 공지사항 본문은 `contents_html`/`contents_json`/`contents_text` 3중 저장 구조로 정교화하고, MinIO 첨부 메타 연동을 위해 `tb_board_file` 및 `tb_board_post` 보강, NOTICE 타입 보장. 적용 스크립트는 [backend/DATABASE/20260916](../../backend/DATABASE/20260916) 및 [docs/database/2026-09-16](2026-09-16) 참고.
- 2026-11-30: 그룹웨어 협업공간 백엔드 연동으로 `tb_groupware_workspace_room/column/group/member/post` 5개 테이블을 추가했다(20261130_001, 사용자 적용 완료). [backend/DATABASE/20261130](../../backend/DATABASE/20261130) 참고.
- 2026-11-20: 인사관리 3단계 인사명령으로 `tb_hr_order_hd`(명령 1건: 명령일·유형·출처·비고·처리자)·`tb_hr_order_dt`(사원별 변경항목 명령 전/후 값) 2개 테이블을 추가하고 `HR_INFO_ORDER` 인사명령 메뉴를 등록했다(20261120_006). 스크립트 작성, 적용 전. [backend/DATABASE/20261120](../../backend/DATABASE/20261120) 참고.
- 2026-11-20: 인사관리 메뉴 `HR_INFO_EMPLOYEE`의 이름을 사원등록에서 사원관리로 변경했다(20261120_005, 스키마 변경 없음). 스크립트 작성, 적용 전. [backend/DATABASE/20261120](../../backend/DATABASE/20261120) 참고.
- 2026-11-20: 창고 미사용 관리로 `tb_warehouse`에 `use_at`(사용여부, 기본 Y, Y/N 제약)을 추가하고(20261120_003) 점검 창고 3건을 불용창고 해제·미사용으로 정리했다(20261120_004). 불용창고(`disuse_at`, 불용재고 보관·처분 창고)와는 다른 개념이다. 스크립트 작성, 적용 전. [backend/DATABASE/20261120](../../backend/DATABASE/20261120) 및 [docs/database/20261120](20261120) 참고.
- 2026-11-20: 인사관리 2-2단계(계정관리)로 `tb_login_account`에 `password_change_required`(기본 N)·`updated_by`를 추가하고 `ST_ACCOUNTS` 계정관리 메뉴를 등록했다(20261120_001). 모든 테넌트에 계정 보안 정책 `LOGIN_LOCK_ENABLED`·`LOGIN_LOCK_MAX_ATTEMPTS`·`PROFILE_PHOTO_EDIT_MODE`를 시드하고 사원 사진을 계정 사진으로 보정했다(20261120_002). 스크립트 작성, 적용 전. [backend/DATABASE/20261120](../../backend/DATABASE/20261120) 및 [docs/database/20261120](20261120) 참고.
- 2026-11-26: 그룹웨어 협업공간 프론트엔드에 맞춰 `GW_INFO_CENTER`(커뮤니티) 아래에 `GW_WORKSPACE` 협업공간 메뉴(`/groupware/community/workspace`)와 메뉴 권한 항목을 등록하는 seed(20261126_001)를 정의했다. 테이블 구조 변경 없음, 대상 테넌트는 실행 시 지정. 스크립트 작성 후 읽기 전용 조회로 `GW_WORKSPACE` 행(메뉴 권한 4행, 역할 권한 3행)이 DB에 이미 존재함을 확인했으며 적용 주체는 확인하지 못했다. [backend/DATABASE/20261126](../../backend/DATABASE/20261126) 및 [docs/database/20261126](20261126) 참고.
- 2026-11-19: 인사관리 2-1단계(사원등록)로 `tb_user`에 사번·직위·성별·근무형태·내외국인·국적·생일·입사/퇴사/휴직/복직일·외국인 체류·근로계약일·주민등록번호 암호문/해시·연락처·주소·실사용자·사진·감사 컬럼 31개와 사번·주민번호 해시 유일 인덱스를 추가하고 `HR_INFO_EMPLOYEE` 메뉴를 등록했다(20261119_004). 공통코드 `GENDER`·`NATIVE_TYPE`·`EMPLOYMENT_TYPE`·`BIRTH_CALENDAR`·`POSITION`과 `COUNTRY` ISO 249개국(alpha-3 코드, 기존 KR·JP는 KOR·JPN으로 변경)을 시드했다(20261119_005). 스크립트 작성, 적용 전. [backend/DATABASE/20261119](../../backend/DATABASE/20261119) 참고.
- 2026-11-19: 인사관리 1단계(부서관리)로 `tb_department`에 `manager_user_id`, `department_dc`, `created_by`, `updated_by`와 동일 상위 부서명 유일 인덱스를 추가하고 `HR` 모듈·메뉴를 등록하고(20261119_002 적용) 메뉴를 그룹 "인사정보"(`HR_INFO`) 아래 "부서관리"(`HR_INFO_DEPARTMENT`)로 이름 통합했다(20261119_003, 적용 전). 스크립트는 [backend/DATABASE/20261119](../../backend/DATABASE/20261119) 및 [docs/database/20261119](20261119) 참고.
- 2026-09-18: 공지사항 구분 코드와 게시글/댓글 최신 행위자 감사 컬럼을 추가했다. 적용 스크립트는 [backend/DATABASE/20260918](../../backend/DATABASE/20260918) 및 [docs/database/20260918](20260918) 참고.
- 2026-09-21: 공지사항 사용자별 최초 조회수 중복 방지를 위해 `tb_board_post_view_history`를 추가했다. 적용 스크립트는 [backend/DATABASE/20260921](../../backend/DATABASE/20260921) 및 [docs/database/20260921](20260921) 참고.
- 2026-09-15: 그룹웨어 커뮤니티 게시판 스키마 추가로 `tb_board_type`, `tb_board_post`, `tb_board_file` 신규 테이블 생성. 적용 스크립트는 [backend/DATABASE/20260915](../../backend/DATABASE/20260915) 및 [docs/database/2026-09-15](2026-09-15) 참고.
- 2026-09-11: 공통코드 관리 기능을 위한 `tb_common_code_group`, `tb_common_code_item` 신규 테이블 추가. 적용 스크립트는 [backend/DATABASE/20260911](../../backend/DATABASE/20260911) 및 [docs/database/2026-09-11](2026-09-11) 참고.
- 2026-09-01: 메뉴 설명 연동 작업으로 `tb_menu.menu_dc` 컬럼 추가. 적용 스크립트는 [backend/DATABASE/20260901](../../backend/DATABASE/20260901) 참고.
- 2026-08-31: 로그인/JWT 연동 작업(`docs/directions/20260831/20260831_001_로그인_JWT_백엔드_연동_작업지시서.md`)으로 `tb_department`, `tb_role`, `tb_login_account_role` 3개 테이블 추가. 적용 스크립트는 [backend/DATABASE/20260831](../../backend/DATABASE/20260831) 참고.
- 2026-08-31: 모듈/메뉴/권한관리 백엔드 연동 작업(`docs/directions/20260831/20260831_002_모듈_메뉴_권한관리_백엔드_연동_작업지시서.md`)으로 `tb_module`, `tb_menu` 2개 테이블 추가. 적용 스크립트는 [backend/DATABASE/20260831](../../backend/DATABASE/20260831) 참고.
- 2026-08-31: 모듈별 메뉴 버튼 권한 관리 작업으로 `tb_permission`, `tb_menu_permission` 2개 테이블과 `READ`/`CREATE`/`UPDATE`/`DELETE`/`EXCEL` 초기 권한을 추가. 적용 스크립트는 [20260831_004_create_menu_permission_schema.sql](../../backend/DATABASE/20260831/20260831_004_create_menu_permission_schema.sql) 참고.
- 2026-08-31: 역할별 메뉴-버튼 권한 매핑 생성 작업으로 `tb_role_menu_permission` 테이블을 별도 신규 추가. 적용 스크립트는 [20260831_005_create_role_menu_permission_schema.sql](../../backend/DATABASE/20260831/20260831_005_create_role_menu_permission_schema.sql) 참고.

### 재고입출마감: tb_stock_closing (2026-12-07, 미적용)

| 테이블 | 컬럼 | 제약·인덱스 |
|---|---|---|
| `tb_stock_closing` | `closing_id`(PK), `tenant_id`, `action_type`(CLOSE/RELEASE), `closing_type`(day/month/year), `closing_value`, `closing_dt`(제한 기준일, 포함), `remark`, `created_by`, `created_at` | CHECK `action_type`·`closing_type`·행 모양(CLOSE는 값 필수, RELEASE는 모두 NULL), FK `tb_tenant`, 인덱스 `(tenant_id, closing_id DESC)` |

- 2026-12-07: 재고 입출고 마감일 이력 `tb_stock_closing`과 메뉴 `MATERIALS_STOCK_CLOSING`을 정의했다. 현재 마감 = 테넌트의 최신 행. 개발 DB에는 오너 확인 후 적용한다. [docs/database/20261207](20261207) 참고.

- 2026-12-08: 견적 상세 단가 필수 해제 이력 `20261208_001`(db/migrations 1100)을 정의했다. `tb_sales_quotation_dt.unit_price`의 NOT NULL을 해제하며(CHECK `>= 0` 유지), 개발 DB에는 오너 확인 후 적용한다. [변경 이력](20261208/20261208_001_change_sales_quotation_unit_price_optional.md)

- 2026-12-08: 수주 헤더 접수방법·수주구분 컬럼 이력 `20261208_002`(db/migrations 1101, `tb_sales_order_hd.receipt_method`, `order_type`, 각 `varchar(30)` NULL)와 공통코드 그룹 `SALES_RECEIPT_METHOD`(sort 290)·`SALES_ORDER_TYPE`(sort 300) seed 이력 `20261208_003`(db/migrations 1102)을 정의했다. 개발 DB에는 오너 확인 후 적용한다. [변경 이력](20261208/20261208_002_change_sales_order_receipt_method_order_type.md), [공통코드](20261208/20261208_003_change_sales_order_receipt_order_type_codes.md)

- 2026-12-08: 수주 헤더 부가세구분·부가세포함 컬럼 이력 `20261208_004`(db/migrations 1103, `tb_sales_order_hd.tax_type varchar(20) NOT NULL DEFAULT 'TAXABLE'`, `vat_included_at char(1) NOT NULL DEFAULT 'N'` + CHECK)와 공통코드 그룹 `SALES_TAX_TYPE`(sort 310) seed 이력 `20261208_005`(db/migrations 1104)를 정의했다. 개발 DB에는 오너 확인 후 적용한다. [변경 이력](20261208/20261208_004_change_sales_order_tax_type_vat_included.md), [공통코드](20261208/20261208_005_change_sales_tax_type_codes.md)
- 2026-12-08: 위 다섯 건의 적용 순서는 db/migrations 1100 → 1101 → 1102 → 1103 → 1104(이력 번호 001 → 005)이며, 번호 대응과 확인 쿼리는 [적용 가이드](20261208/20261208_000_apply_guide.md)에 있다.

### 납품 재고 연계: tb_sales_delivery_dt 컬럼, tb_sales_delivery_lot_dt (2026-12-09, 적용 완료)

상태: **적용 완료** (2026-12-09, 대상 `s-erp_central`, db/migrations 1100 / 이력 `20261209_002`). 읽기 전용 MCP로 확인했다.

| 테이블 | 컬럼 | 제약·인덱스 |
|---|---|---|
| `tb_sales_delivery_dt` (추가) | `warehouse_id bigint NULL`, `stock_status varchar(10) NOT NULL DEFAULT 'NA'`, `stock_processed_at timestamp NULL`, `stock_processed_by varchar(100) NULL` | FK `fk_sales_delivery_dt_warehouse`, CHECK `ck_sales_delivery_dt_stock_status`(NA/APPLIED/PENDING), UNIQUE `uq_sales_delivery_dt_stock_ref (상세ID, 헤더ID, tenant_id, warehouse_id)`, 인덱스 `idx_sales_delivery_dt_warehouse` |
| `tb_sales_delivery_lot_dt` (신규) | `sales_delivery_lot_id`(PK), `sales_delivery_detail_id`, `sales_delivery_id`, `tenant_id`, `warehouse_id`, `lot_seq`, `location_code ''`, `lot_id NOT NULL`, `delivery_qty numeric(19,6) > 0`, `created_at` | `uq_sales_delivery_lot_dt_seq (상세ID, lot_seq)`, FK 상세(상세·헤더·tenant·창고), FK `tb_material_lot (tenant_id, lot_id)`, FK `tb_warehouse_location (tenant_id, warehouse_id, location_code)` |
| `tb_stock_ledger` (변경) | | `ck_stock_ledger_io_type`에 `SALES_DELIVERY` 추가(출고 부호 −1은 기존 규칙 ELSE) |

- 기존 납품 상세는 `stock_status='NA'`로 남는다. LOT 미관리 품목은 공용 고정 LOT 행을 `lot_id`로 쓴다. 롤백은 SALES_DELIVERY 수불·LOT 상세·재고 처리 행이 있으면 중단한다. [변경 이력](20261209/20261209_002_change_sales_delivery_stock_link.md)

### 공통 좋아요·북마크: tb_common_reaction (20261215_001, 적용 전)

| 컬럼 | 타입 | 설명 |
|---|---|---|
| reaction_id | bigserial PK | |
| tenant_id | bigint NOT NULL | |
| target_type | varchar(40) NOT NULL | DOCUMENT·NOTICE·WORKSPACE_POST |
| target_id | bigint NOT NULL | |
| reaction_type | varchar(10) NOT NULL | LIKE·BOOKMARK (CHECK) |
| user_id | varchar(100) NOT NULL | 로그인 ID |
| created_at | timestamp NOT NULL | 기본 now |

UNIQUE(tenant_id, target_type, target_id, reaction_type, user_id), 인덱스 idx_tb_common_reaction_user(tenant_id, user_id, reaction_type, created_at DESC).

## 업무일관리: tb_workdate, tb_week (20261228_004, 중앙 DB 존재 확인)

haccp-cloud와 같은 구조다(통합 목적, `tb_<모듈>_` 이름 규칙의 예외).

- `tb_workdate`: workdate_id PK, tenant_id FK, work_date, work_type(WORKDAY_TYPE), work_source(API/PATTERN/MANUAL), work_name(100), work_memo(100), 감사 컬럼. UNIQUE(tenant_id, work_date).
- `tb_week`: week_id PK, tenant_id FK, year, week(1~53), from_date, to_date, 감사 컬럼. UNIQUE(tenant_id, year, week), 인덱스 ix_week_tenant_date.

## 테넌트 DB 정보: tb_system_tenant_db (20261229_001, 중앙 DB, 적용 확인)

중앙 DB 전용. 서버와 접속 계정은 앱 설정을 공용으로 쓴다(비밀번호 저장 없음).

| 컬럼 | 타입 | 제약/설명 |
|---|---|---|
| tenant_id | BIGINT | PK. `tb_tenant` FK 없음(새 테넌트의 회사 행은 각자의 DB) |
| tenant_code | VARCHAR(50) | NOT NULL, UNIQUE |
| tenant_nm | VARCHAR(200) | NOT NULL, 목록 표시용 사본 |
| db_name | VARCHAR(63) | NOT NULL, UNIQUE |
| db_status | VARCHAR(20) | NOT NULL, `CREATING`/`NORMAL`/`FAILED` |
| applied_version | VARCHAR(50) | NULL 가능 |
| use_at | CHAR(1) | NOT NULL DEFAULT `Y` |
| created_at/by, updated_at/by | TIMESTAMP/BIGINT | 감사 컬럼 |
| failed_step | VARCHAR(20) | NULL, 생성이 멈춘 단계 (20261229_002, **미적용**) |
| db_created_at | TIMESTAMP | NULL, 이 등록이 DB를 만든 시각 (20261229_002) |
| register_payload | JSONB | NULL, 재시도용 입력값(비밀번호 제외). 성공하면 NULL (20261229_002) |

## Works 업무 표: tb_groupware_works_* (20261230_002, 중앙 적용 확인)

- 2026-12-30: 중앙 DB에 5개 테이블이 있음을 읽기 전용 조회로 확인했다. 적용 주체는 확인하지 못했다.
- 20261230_006(미적용): `app_hd.notify_yn/notify_user_column_id/notify_status_column_id`, `tb_groupware_works_notify_dt`, `tb_notification` 조합 (WORKS_ROW_CHANGED, WORKS_EVENT).
- 20261230_005(중앙 적용 확인): `tb_groupware_works_chart_dt(tenant_id, app_id, user_id, charts_json, updated_at)` — 사용자별 차트 설정, 행이 없으면 기본 차트.
- 20261230_004(중앙 적용 확인): `row_dt (tenant_id, app_id, created_at)` 부분 인덱스 — 작성일 기간 조회용.
- 20261230_003(중앙 적용 확인): `column_dt.bulk_edit_yn CHAR(1) NOT NULL DEFAULT 'N'` — 컬럼의 일괄 입력 사용 여부.

| 테이블 | 주요 컬럼 | 설명 |
|---|---|---|
| tb_groupware_works_app_hd | app_id PK, tenant_id, app_nm, deleted_yn, updated_at | 업무 표. `updated_at`은 설정 동시 저장 검사(409) |
| tb_groupware_works_column_dt | column_id PK, app_id, column_nm, column_type(TEXT/NUMBER/DATE/SELECT/USER/DEPARTMENT), required_yn, options_json, auto_from_column_id, sort_order, deleted_yn | 컬럼(소프트 삭제) |
| tb_groupware_works_group_dt | group_id PK, app_id, group_nm, access_level(read/write/admin), sort_order | 권한 그룹 |
| tb_groupware_works_member_dt | member_id PK, group_id, member_type(USER/DEPARTMENT), user_id, department_id | 그룹 구성원 |
| tb_groupware_works_row_dt | row_id PK, app_id, values_json JSONB, deleted_yn, updated_at | 행. 값 키는 `c<column_id>` |

## 할 일: tb_groupware_todo_* (20261230_007, 적용 전)

| 테이블 | 컬럼 |
| --- | --- |
| `tb_groupware_todo_hd` | `todo_id` PK, `tenant_id`, `user_id`, `parent_todo_id`, `list_id`, `title(300)`, `description(4000)`, `due_dt`, `priority(1~4)`, `sort_no`, `done_at`, `created_at`, `updated_at` |
| `tb_groupware_todo_list_hd` | `list_id` PK, `tenant_id`, `user_id`, `list_nm(50)`, `color`, `sort_no` — 사용자별 이름 유일(대소문자 무시) |
| `tb_groupware_todo_label_hd` | `label_id` PK, `tenant_id`, `user_id`, `label_nm(30)` — 사용자별 이름 유일(대소문자 무시) |
| `tb_groupware_todo_label_dt` | PK `(todo_id, label_id)`, `tenant_id` |

- 2026-12-30: 할 일 테이블이 중앙 DB에 있음을 읽기 전용 조회로 확인했다.
- 20261230_008(중앙 적용 확인): `tb_groupware_todo_hd.schedule_yn CHAR(1) NOT NULL DEFAULT 'N'` — 내 일정 달력 표시 여부.

### 2026-12-31 할 일 반복 (20261231_002, 중앙 적용 확인)

- `tb_groupware_todo_hd.repeat_type VARCHAR(10) NULL` (DAILY/WEEKDAY/WEEKLY/MONTHLY), `repeat_day SMALLINT NULL`(매월 기준일)

### 2026-12-31 할 일 알림 (20261231_003, 중앙 적용 확인)

- `tb_groupware_todo_hd.remind_type`, `remind_time`, `remind_at` (NULL 허용)
- `tb_groupware_todo_remind_dt(remind_id, tenant_id, todo_id, remind_at, created_at)`, unique(tenant_id, todo_id, remind_at)
- `tb_notification`: `TODO_REMINDER` 허용

## Works 방 차트·알림 (2027-01-01, 중앙 적용)

- `tb_groupware_workspace_chart_dt`: (tenant_id, room_id, user_id) PK, charts_json(jsonb 배열), updated_at
- `tb_groupware_workspace_notify_dt`: notify_id PK, tenant_id, room_id, post_id, created_at
- `tb_groupware_workspace_room`: notify_yn(Y/N), default_view 에 grid·gantt 추가
- `tb_notification`: (WORKSPACE_POST_CHANGED, WORKSPACE_EVENT) 조합 허용

## Works 업무 표 이전 대응 (2027-01-01, 중앙 적용)

- `tb_groupware_works_migration_dt`: (kind APP/COLUMN/GROUP/ROW, old_id) PK, new_id, tenant_id, created_at

## 방 항목 종류 (2027-01-01, 중앙 적용 전)

- `tb_groupware_workspace_field_dt.field_type` 에 `PROGRESS`(0~100) 추가

## Works 방 읽음 시각 (2027-01-01, 중앙 적용 전)

`tb_groupware_workspace_read_dt`: tenant_id, user_id, room_id(PK 3개), read_at

## Works 글 읽음 (2027-01-01, 중앙 적용 전)

`tb_groupware_workspace_post_view_dt`: tenant_id, post_id, user_id(PK 3개), viewed_at
## 에디터 투표·설문: tb_groupware_poll_* (20270101_008, 적용 전)

| 테이블 | 컬럼 |
| --- | --- |
| `tb_groupware_poll_hd` | `poll_id` PK, `tenant_id`, `owner_type(30)`(DOCUMENT/NOTICE), `owner_id`, `poll_type`(VOTE/SURVEY), `title(200)`, `anonymous_yn`, `end_at`, `sort_no`, `deleted_yn`, `created_by`, `created_at`, `updated_by`, `updated_at` — 부분 인덱스 `(tenant_id, owner_type, owner_id) WHERE deleted_yn='N'` |
| `tb_groupware_poll_question_dt` | `question_id` PK, `tenant_id`, `poll_id` FK(CASCADE), `question_order`, `question_type`(SINGLE/MULTIPLE/TEXT), `question_text(300)`, `required_yn` — unique(poll_id, question_order) |
| `tb_groupware_poll_option_dt` | `option_id` PK, `tenant_id`, `question_id` FK(CASCADE), `option_order`, `option_text(100)` — unique(question_id, option_order) |
| `tb_groupware_poll_response_hd` | `response_id` PK, `tenant_id`, `poll_id` FK(CASCADE), `respondent_user_id`(tb_user.user_id), `created_at`, `updated_at` — unique(poll_id, respondent_user_id) |
| `tb_groupware_poll_answer_dt` | `answer_id` PK, `tenant_id`, `response_id` FK(CASCADE), `question_id` FK, `option_id` FK NULL, `answer_text(1000)` NULL — 선택지 또는 주관식 중 하나만 |

- 대상 글과는 다형 연결이라 FK가 없다. 익명이어도 1인 1응답을 위해 응답자 ID를 저장하고, API가 이름을 내보내지 않는다.
- 테넌트 SQL: `V20__create_groupware_poll.sql`.
- 20270101_010(중앙 적용 확인): `tb_notification` 허용 조합 (`NOTICE_POSTED`, `NOTICE`) 추가. 공지 등록 시 전체 알림. 테넌트 V22.
