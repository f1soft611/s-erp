-- 영업 흐름(수주 > 출하계획 > 출하 > 거래명세서 > 매출마감) 점검용 격리 테스트 DB 스키마.
-- 출처: 2026-12-04 업무 DB 읽기 전용 MCP로 조회한 테이블 구조(컬럼·제약·인덱스). 행 데이터는 조회·복사하지 않았다.
-- 범위: 영업 11개 + 의존 마스터/지원 테이블. 범위 밖 테이블로 가는 FK(tb_user -> 부서 등)는 제외했다.
-- 업무 DB에는 절대 실행하지 않는다(날짜별 DB 변경 이력이 아니라 테스트 지원 스크립트).

-- ---------- 시퀀스 ----------
CREATE SEQUENCE public.tb_cls_item_item_cls_id_seq;
CREATE SEQUENCE public.tb_cls_partner_partner_cls_id_seq;
CREATE SEQUENCE public.tb_customer_info_customer_id_seq;
CREATE SEQUENCE public.tb_material_info_material_id_seq;
CREATE SEQUENCE public.tb_common_code_group_common_code_group_id_seq;
CREATE SEQUENCE public.tb_common_code_item_common_code_item_id_seq;
CREATE SEQUENCE public.tb_common_comment_comment_id_seq;
CREATE SEQUENCE public.tb_sales_destination_sales_destination_id_seq;
CREATE SEQUENCE public.tb_sales_quotation_hd_quotation_id_seq;
CREATE SEQUENCE public.tb_sales_quotation_dt_quotation_detail_id_seq;
CREATE SEQUENCE public.tb_sales_order_hd_sales_order_id_seq;
CREATE SEQUENCE public.tb_sales_order_dt_sales_order_detail_id_seq;
CREATE SEQUENCE public.tb_sales_delivery_plan_hd_sales_delivery_plan_id_seq;
CREATE SEQUENCE public.tb_sales_delivery_plan_dt_sales_delivery_plan_detail_id_seq;
CREATE SEQUENCE public.tb_sales_delivery_hd_sales_delivery_id_seq;
CREATE SEQUENCE public.tb_sales_delivery_dt_sales_delivery_detail_id_seq;
CREATE SEQUENCE public.tb_sales_statement_hd_sales_statement_id_seq;
CREATE SEQUENCE public.tb_sales_statement_dt_sales_statement_detail_id_seq;

-- ---------- 테이블 ----------
CREATE TABLE public.tb_tenant (
  tenant_id bigint NOT NULL, tenant_code varchar(50) NOT NULL, tenant_nm varchar(200) NOT NULL,
  admin_email varchar(100) NOT NULL, admin_name varchar(100), business_registration_number varchar(12),
  corporate_number varchar(14), business_type varchar(200), business_category varchar(200),
  registration_date date, logo_image text, onboarding_status varchar(50) NOT NULL DEFAULT 'EMAIL_QUEUED'::character varying,
  use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_at timestamp DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp DEFAULT CURRENT_TIMESTAMP, created_by bigint,
  delivery_plan_mode varchar(10) NOT NULL DEFAULT 'AUTO'::character varying,
  over_delivery_policy varchar(10) NOT NULL DEFAULT 'BLOCK'::character varying,
  president_name varchar(100), post_code varchar(20), address varchar(500), telephone_no varchar(50),
  facsimile_no varchar(50), stamp_image text);

CREATE TABLE public.tb_user (
  user_id bigint NOT NULL, tenant_id bigint NOT NULL, login_id bigint, user_nm varchar(100) NOT NULL,
  email_addr varchar(100), department_id bigint, mobile_no varchar(20), use_at char(1) NOT NULL DEFAULT 'Y'::bpchar,
  created_at timestamp DEFAULT CURRENT_TIMESTAMP, updated_at timestamp DEFAULT CURRENT_TIMESTAMP, level_id bigint,
  employee_no varchar(20), english_nm varchar(60), position_code varchar(30), gender_code varchar(30),
  employment_type_code varchar(30), native_type_code varchar(30), nationality_code varchar(30),
  birth_calendar_code varchar(30), birth_dt date, join_dt date, retire_dt date, suspend_dt date, back_dt date,
  work_end_dt date, admission_dt date, stay_from_dt date, stay_to_dt date, contract_from_dt date, contract_to_dt date,
  resident_no_enc bytea, resident_no_key_version varchar(40), resident_no_hash varchar(64), resident_no_masked varchar(14),
  home_phone_no varchar(30), postal_code varchar(10), address varchar(200), address_detail varchar(200),
  real_user_at char(1) NOT NULL DEFAULT 'N'::bpchar, photo_image text, created_by bigint, updated_by bigint);

CREATE TABLE public.tb_cls_partner (
  partner_cls_id bigint NOT NULL DEFAULT nextval('tb_cls_partner_partner_cls_id_seq'::regclass), tenant_id bigint NOT NULL,
  partner_cls_nm varchar(50) NOT NULL, partner_cls_lvl int2 NOT NULL, upper_partner_cls_id bigint,
  sort_seq int4 NOT NULL DEFAULT 0, use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_by varchar(10),
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(10), updated_at timestamp, system_code varchar(20));

CREATE TABLE public.tb_cls_item (
  item_cls_id bigint NOT NULL DEFAULT nextval('tb_cls_item_item_cls_id_seq'::regclass), tenant_id bigint NOT NULL,
  item_cls_nm varchar(50) NOT NULL, item_cls_lvl int2 NOT NULL, upper_item_cls_id bigint,
  sort_seq int4 NOT NULL DEFAULT 0, use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_by varchar(10),
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(10), updated_at timestamp);

CREATE TABLE public.tb_customer_info (
  customer_id bigint NOT NULL DEFAULT nextval('tb_customer_info_customer_id_seq'::regclass), tenant_id bigint NOT NULL,
  customer_code varchar(10) NOT NULL, customer_name varchar(200), cust_name_eng varchar(200), cust_name_abbr varchar(100),
  credit_grade varchar(6), business_no varchar(14), jurid_no varchar(13), president_name varchar(100),
  president_name_eng varchar(100), customer_charge varchar(14), customer_grade varchar(6), charge_code varchar(10),
  currency_unit varchar(6), app_method1 varchar(7), app_method2 varchar(7), business_bank varchar(6), account_no varchar(20),
  business_status_1 varchar(100), business_status_2 varchar(6), business_status_3 varchar(6), business_item_1 varchar(100),
  business_item_2 varchar(6), business_item_3 varchar(6), country_code varchar(6), local_code varchar(20), post_code varchar(7),
  address varchar(200), address_eng varchar(300), telephone_no varchar(50), telephone_no_eng varchar(50),
  facsimile_no varchar(50), facsimile_no_eng varchar(50), business_kind1 bigint, business_kind2 bigint,
  email_address varchar(100), homepage varchar(50), establishment_date varchar(8), handphone_no varchar(100),
  business_kind3 varchar(6), folder_type_code varchar(3), cust_memo varchar(3000) DEFAULT ''::character varying,
  payment_type varchar(10) DEFAULT ''::character varying, search_item_name varchar(200), use_at varchar(10),
  created_by varchar(10), created_at timestamp, updated_by varchar(10), updated_at timestamp, telephone_no2 varchar(50),
  sales_manager_user_id bigint, address_detail varchar(200));

CREATE TABLE public.tb_material_info (
  material_id bigint NOT NULL DEFAULT nextval('tb_material_info_material_id_seq'::regclass), tenant_id bigint NOT NULL,
  material_code varchar(20) NOT NULL, material_name varchar(200) NOT NULL, material_eng_name varchar(200),
  material_model_name varchar(200), material_spec varchar(100), material_weight numeric(19,6), unit varchar(6),
  material_type_code varchar(14) NOT NULL, customer_code varchar(10), safe_invoice float8, accounting_code varchar(7),
  warehouse_code varchar(10), drawing varchar(10), etc varchar(100), part_no varchar(30), manufactory varchar(100),
  deleted_at timestamp, mat_cata_type varchar(10) NOT NULL DEFAULT ''::character varying, location varchar(1000),
  material_spec2 varchar(100), item_type varchar(10), search_item_name varchar(200), material_quality varchar(6),
  item_barcode varchar(20), material_no varchar(20), delete_status varchar(10) NOT NULL DEFAULT 'N'::character varying,
  created_by varchar(10), created_at timestamp, updated_by varchar(10), updated_at timestamp, material_kind varchar(50),
  store_method varchar(50), expiryed_status varchar(10) NOT NULL DEFAULT 'NONE'::character varying, expiryed_count int4,
  kfda_report_no varchar(20), item_cls_id bigint, inspect_type varchar(10) DEFAULT 'N'::character varying,
  lot_management_at varchar(10) DEFAULT 'N'::character varying, parent_material_id bigint,
  use_at varchar(1) NOT NULL DEFAULT 'Y'::character varying, pkg_weight numeric(19,6), pkg_qty numeric(19,6),
  parent_at varchar(1) NOT NULL DEFAULT 'N'::character varying);

CREATE TABLE public.tb_sales_destination (
  sales_destination_id bigint NOT NULL DEFAULT nextval('tb_sales_destination_sales_destination_id_seq'::regclass),
  tenant_id bigint NOT NULL, customer_id bigint NOT NULL, destination_code varchar(30) NOT NULL,
  destination_name varchar(200) NOT NULL, business_no varchar(40), address varchar(500), contact_name varchar(100),
  mobile_no varchar(40), telephone_no varchar(40), facsimile_no varchar(40), remark varchar(1000),
  created_by varchar(100) NOT NULL, created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(100), updated_at timestamp);

CREATE TABLE public.tb_sales_quotation_hd (
  quotation_id bigint NOT NULL DEFAULT nextval('tb_sales_quotation_hd_quotation_id_seq'::regclass), tenant_id bigint NOT NULL,
  quotation_no varchar(30) NOT NULL, quotation_dt date NOT NULL, submit_dt date, customer_id bigint NOT NULL,
  customer_reference varchar(100), incoterms varchar(50), payment_term varchar(100), valid_term varchar(100),
  currency_code varchar(10), remark varchar(500), supply_amt numeric(19,6) NOT NULL DEFAULT 0, vat_amt numeric(19,6) NOT NULL DEFAULT 0,
  total_amt numeric(19,6) NOT NULL DEFAULT 0, use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_by varchar(100),
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(100), updated_at timestamp);

CREATE TABLE public.tb_sales_quotation_dt (
  quotation_detail_id bigint NOT NULL DEFAULT nextval('tb_sales_quotation_dt_quotation_detail_id_seq'::regclass),
  quotation_id bigint NOT NULL, tenant_id bigint NOT NULL, line_no int4 NOT NULL, material_id bigint, material_code varchar(20),
  material_name varchar(200) NOT NULL, material_spec varchar(100), unit varchar(6), quotation_qty numeric(19,6) NOT NULL,
  unit_price numeric(19,6) NOT NULL, line_amt numeric(19,6) NOT NULL, remark varchar(500));

CREATE TABLE public.tb_sales_order_hd (
  sales_order_id bigint NOT NULL DEFAULT nextval('tb_sales_order_hd_sales_order_id_seq'::regclass), tenant_id bigint NOT NULL,
  order_no varchar(30) NOT NULL, order_dt date NOT NULL, customer_id bigint NOT NULL, quot_no varchar(30), delivery_dt date,
  delivery_place varchar(200), delivery_method varchar(50), status varchar(20) NOT NULL DEFAULT '수주등록'::character varying,
  total_amt numeric(19,6) DEFAULT 0, remark varchar(500), use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_by varchar(100),
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(100), updated_at timestamp,
  sales_destination_id bigint, billing_customer_id bigint);

CREATE TABLE public.tb_sales_order_dt (
  sales_order_detail_id bigint NOT NULL DEFAULT nextval('tb_sales_order_dt_sales_order_detail_id_seq'::regclass),
  sales_order_id bigint NOT NULL, tenant_id bigint NOT NULL, line_no int4 NOT NULL, material_id bigint NOT NULL,
  order_qty numeric(19,6) NOT NULL, unit_price numeric(19,6) NOT NULL, supply_amt numeric(19,6) NOT NULL,
  vat_amt numeric(19,6) DEFAULT 0, total_amt numeric(19,6) NOT NULL, delivery_dt date, shipped_qty numeric(19,6) DEFAULT 0,
  line_status varchar(20) DEFAULT '대기'::character varying);

CREATE TABLE public.tb_sales_delivery_plan_hd (
  sales_delivery_plan_id bigint NOT NULL DEFAULT nextval('tb_sales_delivery_plan_hd_sales_delivery_plan_id_seq'::regclass),
  tenant_id bigint NOT NULL, plan_no varchar(30) NOT NULL, use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_by varchar(100),
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(100), updated_at timestamp);

CREATE TABLE public.tb_sales_delivery_plan_dt (
  sales_delivery_plan_detail_id bigint NOT NULL DEFAULT nextval('tb_sales_delivery_plan_dt_sales_delivery_plan_detail_id_seq'::regclass),
  sales_delivery_plan_id bigint NOT NULL, tenant_id bigint NOT NULL, sales_order_id bigint NOT NULL,
  sales_order_detail_id bigint NOT NULL, material_id bigint NOT NULL, line_no int4 NOT NULL, plan_dt date,
  planned_qty numeric(19,6) NOT NULL, delivered_qty numeric(19,6) NOT NULL DEFAULT 0, created_by varchar(100),
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(100), updated_at timestamp);

CREATE TABLE public.tb_sales_delivery_hd (
  sales_delivery_id bigint NOT NULL DEFAULT nextval('tb_sales_delivery_hd_sales_delivery_id_seq'::regclass), tenant_id bigint NOT NULL,
  delivery_no varchar(30) NOT NULL, delivery_dt date NOT NULL, delivery_type varchar(10) NOT NULL, customer_id bigint NOT NULL,
  sales_order_id bigint, delivery_place varchar(200), delivery_method varchar(50), total_amt numeric(19,6) NOT NULL DEFAULT 0,
  remark varchar(500), use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_by varchar(100),
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(100), updated_at timestamp);

CREATE TABLE public.tb_sales_delivery_dt (
  sales_delivery_detail_id bigint NOT NULL DEFAULT nextval('tb_sales_delivery_dt_sales_delivery_detail_id_seq'::regclass),
  sales_delivery_id bigint NOT NULL, tenant_id bigint NOT NULL, delivery_type varchar(10) NOT NULL, line_no int4 NOT NULL,
  material_id bigint NOT NULL, sales_order_id bigint, sales_order_detail_id bigint, delivery_qty numeric(19,6) NOT NULL,
  unit_price numeric(19,6) NOT NULL, supply_amt numeric(19,6) NOT NULL, vat_amt numeric(19,6) NOT NULL DEFAULT 0,
  total_amt numeric(19,6) NOT NULL, sales_delivery_plan_detail_id bigint, revenue_closed_at timestamp, revenue_closed_by varchar(100));

CREATE TABLE public.tb_sales_statement_hd (
  sales_statement_id bigint NOT NULL DEFAULT nextval('tb_sales_statement_hd_sales_statement_id_seq'::regclass), tenant_id bigint NOT NULL,
  sales_delivery_id bigint NOT NULL, statement_no varchar(30) NOT NULL, statement_dt date NOT NULL, delivery_no varchar(30) NOT NULL,
  delivery_dt date NOT NULL, delivery_type varchar(10) NOT NULL, order_no varchar(30), supplier_name varchar(200) NOT NULL,
  supplier_business_no varchar(20), supplier_president_name varchar(100), supplier_business_type varchar(200),
  supplier_business_category varchar(200), supplier_post_code varchar(20), supplier_address varchar(500),
  supplier_telephone_no varchar(50), supplier_facsimile_no varchar(50), customer_code varchar(50), customer_name varchar(200),
  customer_business_no varchar(20), customer_president_name varchar(100), customer_business_type varchar(200),
  customer_business_category varchar(200), customer_post_code varchar(20), customer_address varchar(500),
  customer_telephone_no varchar(50), customer_facsimile_no varchar(50), total_amt numeric(19,6) NOT NULL, remark varchar(500),
  use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_by varchar(100) NOT NULL,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar(100), updated_at timestamp, supplier_stamp_image text);

CREATE TABLE public.tb_sales_statement_dt (
  sales_statement_detail_id bigint NOT NULL DEFAULT nextval('tb_sales_statement_dt_sales_statement_detail_id_seq'::regclass),
  sales_statement_id bigint NOT NULL, tenant_id bigint NOT NULL, line_no int4 NOT NULL, material_code varchar(100),
  material_name varchar(300), material_spec varchar(500), unit varchar(50), delivery_qty numeric(19,6) NOT NULL,
  unit_price numeric(19,6) NOT NULL, supply_amt numeric(19,6) NOT NULL, vat_amt numeric(19,6) NOT NULL,
  total_amt numeric(19,6) NOT NULL, sales_delivery_detail_id bigint);

CREATE TABLE public.tb_common_code_group (
  common_code_group_id bigint NOT NULL DEFAULT nextval('tb_common_code_group_common_code_group_id_seq'::regclass),
  tenant_id bigint NOT NULL, group_code varchar(50) NOT NULL, group_nm varchar(200) NOT NULL, group_dc varchar(500),
  parent_group_id bigint, sort_order int4 NOT NULL DEFAULT 0, use_at char(1) NOT NULL DEFAULT 'Y'::bpchar,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at timestamp, created_by bigint, updated_by bigint,
  module_cd varchar(50), code_lock_yn char(1) NOT NULL DEFAULT 'N'::bpchar);

CREATE TABLE public.tb_common_code_item (
  common_code_item_id bigint NOT NULL DEFAULT nextval('tb_common_code_item_common_code_item_id_seq'::regclass),
  tenant_id bigint NOT NULL, group_id bigint NOT NULL, item_code varchar(50) NOT NULL, item_nm varchar(200) NOT NULL,
  item_dc varchar(500), parent_item_id bigint, sort_order int4 NOT NULL DEFAULT 0, use_at char(1) NOT NULL DEFAULT 'Y'::bpchar,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at timestamp, created_by bigint, updated_by bigint,
  item_nm_abbr varchar(100));

CREATE TABLE public.tb_id_sequence (
  generator_key varchar(100) NOT NULL, scope_key_1 varchar(100) NOT NULL, scope_key_2 varchar(100) NOT NULL DEFAULT ''::character varying,
  last_issued_value bigint NOT NULL DEFAULT 0, created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE public.tb_system_change_history (
  change_history_id bigint NOT NULL, tenant_id bigint NOT NULL, module_cd varchar(20) NOT NULL, doc_type varchar(40) NOT NULL,
  doc_id bigint NOT NULL, doc_no varchar(50), action_cd varchar(10) NOT NULL, before_snapshot jsonb, after_snapshot jsonb,
  changed_by varchar(100), changed_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE public.tb_common_comment (
  comment_id bigint NOT NULL DEFAULT nextval('tb_common_comment_comment_id_seq'::regclass), tenant_id bigint NOT NULL,
  owner_type varchar(30) NOT NULL, owner_id bigint NOT NULL, parent_comment_id bigint, content text NOT NULL,
  writer_id varchar(100), writer_name varchar(150), deleted_yn char(1) NOT NULL DEFAULT 'N'::bpchar,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_modified_by varchar(100), last_modified_by_name varchar(150), comment_type varchar(20) NOT NULL DEFAULT 'USER'::character varying,
  event_type varchar(50));

CREATE TABLE public.tb_system_policy (
  policy_id bigint NOT NULL, tenant_id bigint NOT NULL, policy_code varchar(80) NOT NULL, policy_nm varchar(100) NOT NULL,
  category_nm varchar(80) NOT NULL, policy_dc varchar(1000) NOT NULL DEFAULT ''::character varying, value_type varchar(20) NOT NULL,
  value_json jsonb NOT NULL, options_json jsonb NOT NULL DEFAULT '[]'::jsonb, min_value numeric, max_value numeric,
  unit_nm varchar(30) NOT NULL DEFAULT ''::character varying, version int4 NOT NULL DEFAULT 1,
  system_policy_at char(1) NOT NULL DEFAULT 'N'::bpchar, created_by bigint, created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by bigint, updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, platform_only_at char(1) NOT NULL DEFAULT 'N'::bpchar);

-- 수주 조회 매퍼가 작성자 이름·사진을 위해 조인한다(tb_user.login_id 연결).
CREATE TABLE public.tb_login_account (
  login_id bigint NOT NULL, tenant_id bigint NOT NULL, login_code varchar(100) NOT NULL, password_hash varchar(255) NOT NULL,
  profile_image text, stamp_image text, login_attempt_count int4 DEFAULT 0, locked_at timestamp, password_changed_at timestamp,
  use_at char(1) NOT NULL DEFAULT 'Y'::bpchar, created_at timestamp DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp DEFAULT CURRENT_TIMESTAMP, password_change_required char(1) NOT NULL DEFAULT 'N'::bpchar, updated_by bigint);

-- ---------- 기본키·유니크 ----------
ALTER TABLE public.tb_tenant ADD CONSTRAINT tb_tenant_pkey PRIMARY KEY (tenant_id);
ALTER TABLE public.tb_tenant ADD CONSTRAINT tb_tenant_admin_email_key UNIQUE (admin_email);
ALTER TABLE public.tb_tenant ADD CONSTRAINT tb_tenant_tenant_code_key UNIQUE (tenant_code);
ALTER TABLE public.tb_user ADD CONSTRAINT tb_user_pkey PRIMARY KEY (user_id);
ALTER TABLE public.tb_user ADD CONSTRAINT tb_user_tenant_id_email_addr_key UNIQUE (tenant_id, email_addr);
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT pk_tb_cls_partner PRIMARY KEY (partner_cls_id);
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT uq_tb_cls_partner_id_tenant UNIQUE (partner_cls_id, tenant_id);
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT uq_tb_cls_partner_id_upper_tenant UNIQUE (partner_cls_id, upper_partner_cls_id, tenant_id);
ALTER TABLE public.tb_cls_item ADD CONSTRAINT pk_tb_cls_item PRIMARY KEY (item_cls_id);
ALTER TABLE public.tb_cls_item ADD CONSTRAINT uq_tb_cls_item_id_tenant UNIQUE (item_cls_id, tenant_id);
ALTER TABLE public.tb_customer_info ADD CONSTRAINT tb_customer_info_pkey PRIMARY KEY (customer_id);
ALTER TABLE public.tb_customer_info ADD CONSTRAINT uq_customer_id_tenant_id UNIQUE (customer_id, tenant_id);
ALTER TABLE public.tb_customer_info ADD CONSTRAINT uq_tb_customer_info_factory_customer_code UNIQUE (tenant_id, customer_code);
ALTER TABLE public.tb_material_info ADD CONSTRAINT tb_material_info_pkey PRIMARY KEY (material_id);
ALTER TABLE public.tb_material_info ADD CONSTRAINT uq_material_id_tenant_id UNIQUE (material_id, tenant_id);
ALTER TABLE public.tb_material_info ADD CONSTRAINT uq_tb_material_info_tenant_material_code UNIQUE (tenant_id, material_code);
ALTER TABLE public.tb_sales_destination ADD CONSTRAINT tb_sales_destination_pkey PRIMARY KEY (sales_destination_id);
ALTER TABLE public.tb_sales_destination ADD CONSTRAINT uq_sales_destination_id_customer_tenant UNIQUE (sales_destination_id, customer_id, tenant_id);
ALTER TABLE public.tb_sales_destination ADD CONSTRAINT uq_sales_destination_tenant_code UNIQUE (tenant_id, destination_code);
ALTER TABLE public.tb_sales_quotation_hd ADD CONSTRAINT pk_sales_quotation_hd PRIMARY KEY (quotation_id);
ALTER TABLE public.tb_sales_quotation_hd ADD CONSTRAINT uq_sales_quotation_hd_id_tenant UNIQUE (quotation_id, tenant_id);
ALTER TABLE public.tb_sales_quotation_hd ADD CONSTRAINT uq_sales_quotation_hd_tenant_no UNIQUE (tenant_id, quotation_no);
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT pk_sales_quotation_dt PRIMARY KEY (quotation_detail_id);
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT uq_sales_quotation_dt_quotation_line UNIQUE (quotation_id, line_no);
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT pk_sales_order_hd PRIMARY KEY (sales_order_id);
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT uq_sales_order_hd_id_tenant UNIQUE (sales_order_id, tenant_id);
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT uq_sales_order_hd_tenant_order_no UNIQUE (tenant_id, order_no);
ALTER TABLE public.tb_sales_order_dt ADD CONSTRAINT pk_sales_order_dt PRIMARY KEY (sales_order_detail_id);
ALTER TABLE public.tb_sales_order_dt ADD CONSTRAINT uq_sales_order_dt_delivery_reference UNIQUE (sales_order_detail_id, sales_order_id, tenant_id, material_id);
ALTER TABLE public.tb_sales_order_dt ADD CONSTRAINT uq_sales_order_dt_order_line UNIQUE (sales_order_id, line_no);
ALTER TABLE public.tb_sales_delivery_plan_hd ADD CONSTRAINT pk_sales_delivery_plan_hd PRIMARY KEY (sales_delivery_plan_id);
ALTER TABLE public.tb_sales_delivery_plan_hd ADD CONSTRAINT uq_sales_delivery_plan_hd_no UNIQUE (tenant_id, plan_no);
ALTER TABLE public.tb_sales_delivery_plan_hd ADD CONSTRAINT uq_sales_delivery_plan_hd_plan_tenant UNIQUE (sales_delivery_plan_id, tenant_id);
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT pk_sales_delivery_plan_dt PRIMARY KEY (sales_delivery_plan_detail_id);
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT uq_sales_delivery_plan_dt_line UNIQUE (sales_delivery_plan_id, line_no);
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT uq_sales_delivery_plan_dt_reference UNIQUE (sales_delivery_plan_detail_id, tenant_id, sales_order_id, sales_order_detail_id);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT pk_sales_delivery_hd PRIMARY KEY (sales_delivery_id);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT uq_sales_delivery_hd_no UNIQUE (tenant_id, delivery_no);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT uq_sales_delivery_hd_order UNIQUE (sales_delivery_id, tenant_id, sales_order_id);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT uq_sales_delivery_hd_tenant UNIQUE (sales_delivery_id, tenant_id);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT uq_sales_delivery_hd_type UNIQUE (sales_delivery_id, tenant_id, delivery_type);
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT pk_sales_delivery_dt PRIMARY KEY (sales_delivery_detail_id);
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT uq_sales_delivery_dt_line UNIQUE (sales_delivery_id, line_no);
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT uq_sales_delivery_dt_plan_source UNIQUE (sales_delivery_id, sales_delivery_plan_detail_id);
ALTER TABLE public.tb_sales_statement_hd ADD CONSTRAINT tb_sales_statement_hd_pkey PRIMARY KEY (sales_statement_id);
ALTER TABLE public.tb_sales_statement_hd ADD CONSTRAINT uq_sales_statement_no UNIQUE (tenant_id, statement_no);
ALTER TABLE public.tb_sales_statement_hd ADD CONSTRAINT uq_sales_statement_tenant UNIQUE (sales_statement_id, tenant_id);
ALTER TABLE public.tb_sales_statement_dt ADD CONSTRAINT tb_sales_statement_dt_pkey PRIMARY KEY (sales_statement_detail_id);
ALTER TABLE public.tb_sales_statement_dt ADD CONSTRAINT uq_sales_statement_line UNIQUE (sales_statement_id, line_no);
ALTER TABLE public.tb_common_code_group ADD CONSTRAINT tb_common_code_group_pkey PRIMARY KEY (common_code_group_id);
ALTER TABLE public.tb_common_code_group ADD CONSTRAINT uk_common_code_group_tenant_code UNIQUE (tenant_id, group_code);
ALTER TABLE public.tb_common_code_item ADD CONSTRAINT tb_common_code_item_pkey PRIMARY KEY (common_code_item_id);
ALTER TABLE public.tb_common_code_item ADD CONSTRAINT uk_common_code_item_group_code UNIQUE (group_id, item_code);
ALTER TABLE public.tb_id_sequence ADD CONSTRAINT pk_id_sequence PRIMARY KEY (generator_key, scope_key_1, scope_key_2);
ALTER TABLE public.tb_system_change_history ADD CONSTRAINT tb_system_change_history_pkey PRIMARY KEY (change_history_id);
ALTER TABLE public.tb_common_comment ADD CONSTRAINT tb_common_comment_pkey PRIMARY KEY (comment_id);
ALTER TABLE public.tb_common_comment ADD CONSTRAINT uq_tb_common_comment_tenant_comment UNIQUE (tenant_id, comment_id);
ALTER TABLE public.tb_system_policy ADD CONSTRAINT tb_system_policy_pkey PRIMARY KEY (policy_id);
ALTER TABLE public.tb_system_policy ADD CONSTRAINT uq_system_policy_tenant_code UNIQUE (tenant_id, policy_code);
ALTER TABLE public.tb_login_account ADD CONSTRAINT tb_login_account_pkey PRIMARY KEY (login_id);
ALTER TABLE public.tb_login_account ADD CONSTRAINT tb_login_account_tenant_id_login_code_key UNIQUE (tenant_id, login_code);

-- ---------- CHECK ----------
ALTER TABLE public.tb_tenant ADD CONSTRAINT ck_tenant_delivery_plan_mode CHECK (((delivery_plan_mode)::text = ANY ((ARRAY['AUTO'::character varying, 'MANUAL'::character varying])::text[])));
ALTER TABLE public.tb_tenant ADD CONSTRAINT ck_tenant_over_delivery_policy CHECK (((over_delivery_policy)::text = ANY ((ARRAY['BLOCK'::character varying, 'WARN'::character varying])::text[])));
ALTER TABLE public.tb_user ADD CONSTRAINT ck_user_back_after_suspend CHECK (((back_dt IS NULL) OR (suspend_dt IS NULL) OR (back_dt >= suspend_dt)));
ALTER TABLE public.tb_user ADD CONSTRAINT ck_user_real_user_at CHECK ((real_user_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_user ADD CONSTRAINT ck_user_retire_after_join CHECK (((retire_dt IS NULL) OR (join_dt IS NULL) OR (retire_dt >= join_dt)));
ALTER TABLE public.tb_cls_item ADD CONSTRAINT ck_tb_cls_item_level CHECK ((item_cls_lvl = ANY (ARRAY[1, 2, 3])));
ALTER TABLE public.tb_cls_item ADD CONSTRAINT ck_tb_cls_item_parent CHECK ((((item_cls_lvl = 1) AND (upper_item_cls_id IS NULL)) OR ((item_cls_lvl = ANY (ARRAY[2, 3])) AND (upper_item_cls_id IS NOT NULL))));
ALTER TABLE public.tb_cls_item ADD CONSTRAINT ck_tb_cls_item_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT ck_tb_cls_partner_level CHECK ((partner_cls_lvl = ANY (ARRAY[1, 2])));
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT ck_tb_cls_partner_parent CHECK ((((partner_cls_lvl = 1) AND (upper_partner_cls_id IS NULL)) OR ((partner_cls_lvl = 2) AND (upper_partner_cls_id IS NOT NULL))));
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT ck_tb_cls_partner_system_code CHECK (((system_code IS NULL) OR ((partner_cls_lvl = 1) AND ((system_code)::text = ANY ((ARRAY['HQ'::character varying, 'BRANCH'::character varying, 'PURCHASE'::character varying, 'SALES'::character varying, 'BOTH'::character varying])::text[])))));
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT ck_tb_cls_partner_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_customer_info ADD CONSTRAINT ck_tb_customer_info_business_kind_pair CHECK (((business_kind2 IS NULL) OR (business_kind1 IS NOT NULL)));
ALTER TABLE public.tb_material_info ADD CONSTRAINT ck_tb_material_info_expiryed_count CHECK (((expiryed_count IS NULL) OR (expiryed_count > 0)));
ALTER TABLE public.tb_material_info ADD CONSTRAINT ck_tb_material_info_expiryed_pair CHECK (((((expiryed_status)::text = 'NONE'::text) AND (expiryed_count IS NULL)) OR (((expiryed_status)::text = ANY ((ARRAY['DAY'::character varying, 'MONTH'::character varying, 'YEAR'::character varying])::text[])) AND (expiryed_count > 0))));
ALTER TABLE public.tb_material_info ADD CONSTRAINT ck_tb_material_info_expiryed_status CHECK (((expiryed_status)::text = ANY ((ARRAY['NONE'::character varying, 'DAY'::character varying, 'MONTH'::character varying, 'YEAR'::character varying])::text[])));
ALTER TABLE public.tb_material_info ADD CONSTRAINT ck_tb_material_info_parent_at CHECK (((parent_at)::text = ANY ((ARRAY['Y'::character varying, 'N'::character varying])::text[])));
ALTER TABLE public.tb_material_info ADD CONSTRAINT ck_tb_material_info_parent_not_self CHECK (((parent_material_id IS NULL) OR (parent_material_id <> material_id)));
ALTER TABLE public.tb_material_info ADD CONSTRAINT ck_tb_material_info_use_at CHECK (((use_at)::text = ANY ((ARRAY['Y'::character varying, 'N'::character varying])::text[])));
ALTER TABLE public.tb_material_info ADD CONSTRAINT ck_tb_material_info_weights_nonneg CHECK ((((material_weight IS NULL) OR (material_weight >= (0)::numeric)) AND ((pkg_weight IS NULL) OR (pkg_weight >= (0)::numeric)) AND ((pkg_qty IS NULL) OR (pkg_qty >= (0)::numeric))));
ALTER TABLE public.tb_sales_quotation_hd ADD CONSTRAINT ck_sales_quotation_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT ck_sales_quotation_dt_line_amt CHECK ((line_amt >= (0)::numeric));
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT ck_sales_quotation_dt_line_no CHECK ((line_no > 0));
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT ck_sales_quotation_dt_qty CHECK ((quotation_qty > (0)::numeric));
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT ck_sales_quotation_dt_unit_price CHECK ((unit_price >= (0)::numeric));
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT ck_sales_order_hd_status CHECK (((status)::text = ANY ((ARRAY['수주등록'::character varying, '생산대기'::character varying, '생산중'::character varying, '출하완료'::character varying, '취소'::character varying])::text[])));
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT ck_sales_order_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_sales_order_dt ADD CONSTRAINT ck_sales_order_dt_shipped_nonnegative CHECK (((shipped_qty IS NULL) OR ((shipped_qty >= (0)::numeric) AND (shipped_qty <> 'NaN'::numeric))));
ALTER TABLE public.tb_sales_delivery_plan_hd ADD CONSTRAINT ck_sales_delivery_plan_hd_use CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT ck_sales_delivery_plan_dt_delivered CHECK (((delivered_qty >= (0)::numeric) AND (delivered_qty <> 'NaN'::numeric)));
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT ck_sales_delivery_plan_dt_line CHECK ((line_no > 0));
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT ck_sales_delivery_plan_dt_planned CHECK (((planned_qty > (0)::numeric) AND (planned_qty <> 'NaN'::numeric)));
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT ck_sales_delivery_hd_source CHECK (((((delivery_type)::text = 'DIRECT'::text) AND (sales_order_id IS NULL)) OR (((delivery_type)::text = 'ORDER'::text) AND (sales_order_id IS NOT NULL))));
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT ck_sales_delivery_hd_total CHECK (((total_amt >= (0)::numeric) AND (total_amt <> 'NaN'::numeric)));
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT ck_sales_delivery_hd_use CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT ck_sales_delivery_dt_amounts CHECK (((unit_price >= (0)::numeric) AND (unit_price <> 'NaN'::numeric) AND (supply_amt >= (0)::numeric) AND (supply_amt <> 'NaN'::numeric) AND (vat_amt >= (0)::numeric) AND (vat_amt <> 'NaN'::numeric) AND (total_amt = (supply_amt + vat_amt))));
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT ck_sales_delivery_dt_line CHECK ((line_no > 0));
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT ck_sales_delivery_dt_qty CHECK (((delivery_qty > (0)::numeric) AND (delivery_qty <> 'NaN'::numeric)));
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT ck_sales_delivery_dt_source CHECK (((((delivery_type)::text = 'DIRECT'::text) AND (sales_order_id IS NULL) AND (sales_order_detail_id IS NULL) AND (sales_delivery_plan_detail_id IS NULL)) OR (((delivery_type)::text = 'ORDER'::text) AND (sales_order_id IS NOT NULL) AND (sales_order_detail_id IS NOT NULL) AND (sales_delivery_plan_detail_id IS NOT NULL))));
ALTER TABLE public.tb_sales_statement_hd ADD CONSTRAINT tb_sales_statement_hd_use_at_check CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_sales_statement_dt ADD CONSTRAINT tb_sales_statement_dt_line_no_check CHECK ((line_no > 0));
ALTER TABLE public.tb_common_code_group ADD CONSTRAINT chk_common_code_group_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_common_code_group ADD CONSTRAINT ck_common_code_group_code_lock CHECK ((code_lock_yn = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_common_code_item ADD CONSTRAINT chk_common_code_item_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_id_sequence ADD CONSTRAINT chk_id_sequence_last_issued_value CHECK ((last_issued_value >= 0));
ALTER TABLE public.tb_system_change_history ADD CONSTRAINT ck_system_change_history_action CHECK (((action_cd)::text = ANY ((ARRAY['CREATE'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying])::text[])));
ALTER TABLE public.tb_system_change_history ADD CONSTRAINT ck_system_change_history_snapshot CHECK (((((action_cd)::text = 'CREATE'::text) AND (after_snapshot IS NOT NULL)) OR (((action_cd)::text = 'DELETE'::text) AND (before_snapshot IS NOT NULL)) OR (((action_cd)::text = 'UPDATE'::text) AND (before_snapshot IS NOT NULL) AND (after_snapshot IS NOT NULL))));
ALTER TABLE public.tb_common_comment ADD CONSTRAINT chk_tb_common_comment_event_type CHECK (((((comment_type)::text = 'USER'::text) AND (event_type IS NULL)) OR (((comment_type)::text = 'SYSTEM'::text) AND (event_type IS NOT NULL) AND (length(btrim((event_type)::text)) > 0) AND ((event_type)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying, 'RETURNED'::character varying, 'DRAFT_SAVED'::character varying, 'SUBMITTED'::character varying, 'RESUBMITTED'::character varying, 'COMPLETED'::character varying, 'DELETED'::character varying, 'SUBMISSION_CANCELED'::character varying, 'APPROVAL_CANCELED'::character varying, 'REFERENCE_CONFIRMED'::character varying, 'REFERENCE_ADDED'::character varying, 'FINAL_CONFIRMATION_CONFIRMED'::character varying, 'DOC_CREATED'::character varying, 'DOC_UPDATED'::character varying, 'DOC_DELETED'::character varying])::text[])))));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_code CHECK (((policy_code)::text ~ '^[A-Z0-9_]{2,80}$'::text));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_options_array CHECK ((jsonb_typeof(options_json) = 'array'::text));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_platform_only_at CHECK ((platform_only_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_range CHECK (((min_value IS NULL) OR (max_value IS NULL) OR (min_value <= max_value)));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_required_text CHECK (((btrim((policy_nm)::text) <> ''::text) AND (btrim((category_nm)::text) <> ''::text)));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_system_at CHECK ((system_policy_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_value_shape CHECK (((((value_type)::text = 'BOOLEAN'::text) AND (jsonb_typeof(value_json) = 'boolean'::text)) OR (((value_type)::text = 'NUMBER'::text) AND (jsonb_typeof(value_json) = 'number'::text)) OR (((value_type)::text = 'NUMBER'::text) AND ((policy_code)::text ~~ 'GRID\_DECIMAL\_%'::text) AND (jsonb_typeof(value_json) = 'object'::text)) OR (((value_type)::text = ANY ((ARRAY['SELECT'::character varying, 'TEXT'::character varying, 'DATE'::character varying])::text[])) AND (jsonb_typeof(value_json) = 'string'::text)) OR (((value_type)::text = 'USER_LIST'::text) AND (jsonb_typeof(value_json) = 'array'::text))));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_value_type CHECK (((value_type)::text = ANY ((ARRAY['BOOLEAN'::character varying, 'NUMBER'::character varying, 'SELECT'::character varying, 'TEXT'::character varying, 'DATE'::character varying, 'USER_LIST'::character varying])::text[])));
ALTER TABLE public.tb_system_policy ADD CONSTRAINT ck_system_policy_version CHECK ((version >= 1));
ALTER TABLE public.tb_login_account ADD CONSTRAINT ck_login_account_pwd_change_required CHECK ((password_change_required = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])));

-- ---------- 외래키 ----------
-- tb_user -> tb_department / tb_login_account FK는 의도적으로 제외한다(tb_department는 범위 밖, 계정 연결은 조인으로만 쓴다).
ALTER TABLE public.tb_login_account ADD CONSTRAINT tb_login_account_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id) ON DELETE CASCADE;
ALTER TABLE public.tb_user ADD CONSTRAINT tb_user_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id) ON DELETE CASCADE;
ALTER TABLE public.tb_user ADD CONSTRAINT fk_tb_user_level FOREIGN KEY (level_id) REFERENCES tb_common_code_item(common_code_item_id) ON DELETE RESTRICT;
ALTER TABLE public.tb_cls_item ADD CONSTRAINT fk_tb_cls_item_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);
ALTER TABLE public.tb_cls_item ADD CONSTRAINT fk_tb_cls_item_upper FOREIGN KEY (upper_item_cls_id, tenant_id) REFERENCES tb_cls_item(item_cls_id, tenant_id);
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT fk_tb_cls_partner_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);
ALTER TABLE public.tb_cls_partner ADD CONSTRAINT fk_tb_cls_partner_upper FOREIGN KEY (upper_partner_cls_id, tenant_id) REFERENCES tb_cls_partner(partner_cls_id, tenant_id);
ALTER TABLE public.tb_customer_info ADD CONSTRAINT fk_tb_customer_info_business_kind1 FOREIGN KEY (business_kind1, tenant_id) REFERENCES tb_cls_partner(partner_cls_id, tenant_id);
ALTER TABLE public.tb_customer_info ADD CONSTRAINT fk_tb_customer_info_business_kind2_parent FOREIGN KEY (business_kind2, business_kind1, tenant_id) REFERENCES tb_cls_partner(partner_cls_id, upper_partner_cls_id, tenant_id);
ALTER TABLE public.tb_customer_info ADD CONSTRAINT fk_tb_customer_info_sales_manager_user FOREIGN KEY (sales_manager_user_id) REFERENCES tb_user(user_id);
ALTER TABLE public.tb_material_info ADD CONSTRAINT fk_tb_material_info_item_cls FOREIGN KEY (item_cls_id, tenant_id) REFERENCES tb_cls_item(item_cls_id, tenant_id);
ALTER TABLE public.tb_material_info ADD CONSTRAINT fk_tb_material_info_parent FOREIGN KEY (parent_material_id, tenant_id) REFERENCES tb_material_info(material_id, tenant_id);
ALTER TABLE public.tb_material_info ADD CONSTRAINT fk_tb_material_info_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);
ALTER TABLE public.tb_sales_destination ADD CONSTRAINT fk_sales_destination_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES tb_customer_info(customer_id, tenant_id);
ALTER TABLE public.tb_sales_quotation_hd ADD CONSTRAINT fk_sales_quotation_hd_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES tb_customer_info(customer_id, tenant_id);
ALTER TABLE public.tb_sales_quotation_hd ADD CONSTRAINT fk_sales_quotation_hd_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT fk_sales_quotation_dt_hd FOREIGN KEY (quotation_id, tenant_id) REFERENCES tb_sales_quotation_hd(quotation_id, tenant_id) ON DELETE CASCADE;
ALTER TABLE public.tb_sales_quotation_dt ADD CONSTRAINT fk_sales_quotation_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES tb_material_info(material_id, tenant_id);
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT fk_sales_order_billing_customer FOREIGN KEY (billing_customer_id, tenant_id) REFERENCES tb_customer_info(customer_id, tenant_id);
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT fk_sales_order_destination FOREIGN KEY (sales_destination_id, customer_id, tenant_id) REFERENCES tb_sales_destination(sales_destination_id, customer_id, tenant_id);
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT fk_sales_order_hd_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES tb_customer_info(customer_id, tenant_id);
ALTER TABLE public.tb_sales_order_hd ADD CONSTRAINT fk_sales_order_hd_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);
ALTER TABLE public.tb_sales_order_dt ADD CONSTRAINT fk_sales_order_dt_hd FOREIGN KEY (sales_order_id, tenant_id) REFERENCES tb_sales_order_hd(sales_order_id, tenant_id) ON DELETE CASCADE;
ALTER TABLE public.tb_sales_order_dt ADD CONSTRAINT fk_sales_order_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES tb_material_info(material_id, tenant_id);
ALTER TABLE public.tb_sales_delivery_plan_hd ADD CONSTRAINT fk_sales_delivery_plan_hd_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT fk_sales_delivery_plan_dt_hd FOREIGN KEY (sales_delivery_plan_id, tenant_id) REFERENCES tb_sales_delivery_plan_hd(sales_delivery_plan_id, tenant_id);
ALTER TABLE public.tb_sales_delivery_plan_dt ADD CONSTRAINT fk_sales_delivery_plan_dt_order_line FOREIGN KEY (sales_order_detail_id, sales_order_id, tenant_id, material_id) REFERENCES tb_sales_order_dt(sales_order_detail_id, sales_order_id, tenant_id, material_id);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT fk_sales_delivery_hd_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES tb_customer_info(customer_id, tenant_id);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT fk_sales_delivery_hd_order FOREIGN KEY (sales_order_id, tenant_id) REFERENCES tb_sales_order_hd(sales_order_id, tenant_id);
ALTER TABLE public.tb_sales_delivery_hd ADD CONSTRAINT fk_sales_delivery_hd_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT fk_sales_delivery_dt_hd_type FOREIGN KEY (sales_delivery_id, tenant_id, delivery_type) REFERENCES tb_sales_delivery_hd(sales_delivery_id, tenant_id, delivery_type);
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT fk_sales_delivery_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES tb_material_info(material_id, tenant_id);
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT fk_sales_delivery_dt_plan_source FOREIGN KEY (sales_delivery_plan_detail_id, tenant_id, sales_order_id, sales_order_detail_id) REFERENCES tb_sales_delivery_plan_dt(sales_delivery_plan_detail_id, tenant_id, sales_order_id, sales_order_detail_id);
ALTER TABLE public.tb_sales_delivery_dt ADD CONSTRAINT fk_sales_delivery_dt_source FOREIGN KEY (sales_order_detail_id, sales_order_id, tenant_id, material_id) REFERENCES tb_sales_order_dt(sales_order_detail_id, sales_order_id, tenant_id, material_id);
ALTER TABLE public.tb_sales_statement_hd ADD CONSTRAINT fk_sales_statement_delivery FOREIGN KEY (sales_delivery_id, tenant_id) REFERENCES tb_sales_delivery_hd(sales_delivery_id, tenant_id);
ALTER TABLE public.tb_sales_statement_dt ADD CONSTRAINT fk_sales_statement_detail_header FOREIGN KEY (sales_statement_id, tenant_id) REFERENCES tb_sales_statement_hd(sales_statement_id, tenant_id);
ALTER TABLE public.tb_common_code_group ADD CONSTRAINT fk_common_code_group_parent FOREIGN KEY (parent_group_id) REFERENCES tb_common_code_group(common_code_group_id) ON DELETE RESTRICT;
ALTER TABLE public.tb_common_code_group ADD CONSTRAINT fk_common_code_group_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id) ON DELETE CASCADE;
ALTER TABLE public.tb_common_code_item ADD CONSTRAINT fk_common_code_item_group FOREIGN KEY (group_id) REFERENCES tb_common_code_group(common_code_group_id) ON DELETE RESTRICT;
ALTER TABLE public.tb_common_code_item ADD CONSTRAINT fk_common_code_item_parent FOREIGN KEY (parent_item_id) REFERENCES tb_common_code_item(common_code_item_id) ON DELETE RESTRICT;
ALTER TABLE public.tb_common_code_item ADD CONSTRAINT fk_common_code_item_tenant FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id) ON DELETE CASCADE;
ALTER TABLE public.tb_common_comment ADD CONSTRAINT fk_tb_common_comment_parent FOREIGN KEY (parent_comment_id) REFERENCES tb_common_comment(comment_id) ON DELETE SET NULL;
ALTER TABLE public.tb_system_policy ADD CONSTRAINT tb_system_policy_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tb_tenant(tenant_id);

-- ---------- 인덱스 ----------
CREATE INDEX ix_tb_cls_item_tenant_parent_sort ON public.tb_cls_item USING btree (tenant_id, upper_item_cls_id, sort_seq, item_cls_id);
CREATE INDEX ix_tb_cls_partner_tenant_parent_sort ON public.tb_cls_partner USING btree (tenant_id, upper_partner_cls_id, sort_seq, partner_cls_id);
CREATE UNIQUE INDEX ux_tb_cls_partner_tenant_system_code ON public.tb_cls_partner USING btree (tenant_id, system_code) WHERE (system_code IS NOT NULL);
CREATE INDEX idx_common_code_group_module ON public.tb_common_code_group USING btree (tenant_id, module_cd);
CREATE INDEX ix_common_code_group_tenant_parent ON public.tb_common_code_group USING btree (tenant_id, parent_group_id, sort_order);
CREATE INDEX ix_common_code_item_group_parent ON public.tb_common_code_item USING btree (group_id, parent_item_id, sort_order);
CREATE INDEX idx_tb_common_comment_owner ON public.tb_common_comment USING btree (tenant_id, owner_type, owner_id, deleted_yn);
CREATE INDEX ix_tb_customer_info_tenant_business_kind1 ON public.tb_customer_info USING btree (tenant_id, business_kind1);
CREATE INDEX ix_tb_customer_info_tenant_business_kind2 ON public.tb_customer_info USING btree (tenant_id, business_kind2);
CREATE INDEX ix_tb_customer_info_tenant_id ON public.tb_customer_info USING btree (tenant_id);
CREATE INDEX ix_tb_material_info_material_name ON public.tb_material_info USING btree (material_name);
CREATE INDEX ix_tb_material_info_tenant_id ON public.tb_material_info USING btree (tenant_id);
CREATE INDEX ix_tb_material_info_tenant_item_cls ON public.tb_material_info USING btree (tenant_id, item_cls_id);
CREATE INDEX ix_tb_material_info_tenant_parent ON public.tb_material_info USING btree (tenant_id, parent_material_id) WHERE (parent_material_id IS NOT NULL);
CREATE INDEX ix_sales_delivery_dt_material ON public.tb_sales_delivery_dt USING btree (tenant_id, material_id);
CREATE INDEX ix_sales_delivery_dt_order ON public.tb_sales_delivery_dt USING btree (tenant_id, sales_order_id, sales_order_detail_id) WHERE (sales_order_id IS NOT NULL);
CREATE INDEX ix_sales_delivery_dt_plan ON public.tb_sales_delivery_dt USING btree (tenant_id, sales_delivery_plan_detail_id) WHERE (sales_delivery_plan_detail_id IS NOT NULL);
CREATE INDEX ix_sales_delivery_hd_customer ON public.tb_sales_delivery_hd USING btree (tenant_id, customer_id);
CREATE INDEX ix_sales_delivery_hd_date ON public.tb_sales_delivery_hd USING btree (tenant_id, delivery_dt);
CREATE INDEX ix_sales_delivery_hd_order ON public.tb_sales_delivery_hd USING btree (tenant_id, sales_order_id) WHERE (sales_order_id IS NOT NULL);
CREATE INDEX ix_sales_delivery_plan_dt_date ON public.tb_sales_delivery_plan_dt USING btree (tenant_id, plan_dt);
CREATE INDEX ix_sales_delivery_plan_dt_order_line ON public.tb_sales_delivery_plan_dt USING btree (tenant_id, sales_order_id, sales_order_detail_id);
CREATE INDEX idx_sales_destination_customer ON public.tb_sales_destination USING btree (tenant_id, customer_id);
CREATE INDEX ix_sales_order_dt_material_id ON public.tb_sales_order_dt USING btree (material_id);
CREATE INDEX ix_sales_order_hd_tenant_customer ON public.tb_sales_order_hd USING btree (tenant_id, customer_id);
CREATE INDEX ix_sales_order_hd_tenant_order_dt ON public.tb_sales_order_hd USING btree (tenant_id, order_dt);
CREATE INDEX ix_sales_quotation_dt_material_id ON public.tb_sales_quotation_dt USING btree (material_id);
CREATE INDEX ix_sales_quotation_hd_tenant_customer ON public.tb_sales_quotation_hd USING btree (tenant_id, customer_id);
CREATE INDEX ix_sales_quotation_hd_tenant_dt ON public.tb_sales_quotation_hd USING btree (tenant_id, quotation_dt);
CREATE UNIQUE INDEX uq_sales_statement_source_detail ON public.tb_sales_statement_dt USING btree (tenant_id, sales_delivery_detail_id) WHERE (sales_delivery_detail_id IS NOT NULL);
CREATE INDEX ix_sales_statement_date ON public.tb_sales_statement_hd USING btree (tenant_id, statement_dt);
CREATE INDEX idx_system_change_history_tenant_doc ON public.tb_system_change_history USING btree (tenant_id, doc_type, doc_id, changed_at DESC);
CREATE INDEX idx_system_change_history_tenant_time ON public.tb_system_change_history USING btree (tenant_id, changed_at DESC);
CREATE UNIQUE INDEX uq_tb_tenant_business_registration_number_active ON public.tb_tenant USING btree (business_registration_number) WHERE ((business_registration_number IS NOT NULL) AND (use_at = 'Y'::bpchar));
CREATE UNIQUE INDEX uq_tb_tenant_corporate_number_active ON public.tb_tenant USING btree (corporate_number) WHERE ((corporate_number IS NOT NULL) AND (use_at = 'Y'::bpchar));
CREATE INDEX idx_tenant_user ON public.tb_user USING btree (tenant_id);
CREATE INDEX idx_user_department ON public.tb_user USING btree (department_id);
CREATE INDEX idx_user_login_id ON public.tb_user USING btree (login_id);
CREATE UNIQUE INDEX uq_work_standard_tb_user_user_id_tenant_id_unique ON public.tb_user USING btree (user_id, tenant_id);
CREATE UNIQUE INDEX ux_user_employee_no ON public.tb_user USING btree (tenant_id, employee_no) WHERE (employee_no IS NOT NULL);
CREATE UNIQUE INDEX ux_user_resident_no_hash ON public.tb_user USING btree (tenant_id, resident_no_hash) WHERE (resident_no_hash IS NOT NULL);
CREATE INDEX idx_login_code ON public.tb_login_account USING btree (login_code);
CREATE INDEX idx_tenant_login_account ON public.tb_login_account USING btree (tenant_id);
