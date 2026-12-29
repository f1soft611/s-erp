--
-- PostgreSQL database dump
--


-- Dumped from database version 18.4
-- Dumped by pg_dump version 18.4

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--



SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: ids; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ids (
    table_name character varying(50) NOT NULL,
    next_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: tb_board_post; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_board_post (
    post_id bigint NOT NULL,
    board_type_code character varying(30) NOT NULL,
    title character varying(200) NOT NULL,
    contents text,
    writer_id character varying(50) NOT NULL,
    writer_name character varying(100),
    view_count integer DEFAULT 0 NOT NULL,
    is_pinned character(1) DEFAULT 'N'::bpchar CONSTRAINT tb_board_post_is_notice_not_null NOT NULL,
    is_deleted character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    contents_html text,
    contents_json json,
    contents_text text,
    last_modified_by character varying(50),
    last_comment_count integer DEFAULT 0 NOT NULL,
    category_code character varying(50),
    last_modified_by_name character varying(150),
    tenant_id bigint NOT NULL,
    login_popup_yn character(1) DEFAULT 'N'::bpchar NOT NULL,
    popup_end_date date,
    doc_no character varying(30),
    CONSTRAINT chk_board_post_login_popup CHECK (((login_popup_yn = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])) AND ((login_popup_yn = 'N'::bpchar) OR (popup_end_date IS NOT NULL))))
);


--
-- Name: COLUMN tb_board_post.is_pinned; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_board_post.is_pinned IS '상단 고정 여부 (Y/N)';


--
-- Name: COLUMN tb_board_post.doc_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_board_post.doc_no IS '문서번호(NT-/AR-YYYYMMDD-NNNN). 한 번 부여하면 바꾸지 않는다';


--
-- Name: tb_board_post_post_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_board_post_post_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_board_post_post_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_board_post_post_id_seq OWNED BY public.tb_board_post.post_id;


--
-- Name: tb_board_post_view_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_board_post_view_history (
    view_history_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    post_id bigint NOT NULL,
    login_id bigint NOT NULL,
    viewed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: tb_board_post_view_history_view_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_board_post_view_history_view_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_board_post_view_history_view_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_board_post_view_history_view_history_id_seq OWNED BY public.tb_board_post_view_history.view_history_id;


--
-- Name: tb_board_type; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_board_type (
    board_type_code character varying(30) NOT NULL,
    board_name character varying(100) NOT NULL,
    menu_id bigint NOT NULL,
    board_kind character varying(20) NOT NULL,
    read_auth_level character varying(20) DEFAULT 'ALL'::character varying NOT NULL,
    write_auth_level character varying(20) DEFAULT 'MEMBER'::character varying NOT NULL,
    file_upload_yn character(1) DEFAULT 'N'::bpchar NOT NULL,
    use_yn character(1) DEFAULT 'Y'::bpchar NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT tb_board_type_board_kind_check CHECK (((board_kind)::text = ANY ((ARRAY['notice'::character varying, 'board'::character varying, 'archive'::character varying])::text[])))
);


--
-- Name: tb_cls_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_cls_item (
    item_cls_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    item_cls_nm character varying(50) NOT NULL,
    item_cls_lvl smallint NOT NULL,
    upper_item_cls_id bigint,
    sort_seq integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(10),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(10),
    updated_at timestamp without time zone,
    CONSTRAINT ck_tb_cls_item_level CHECK ((item_cls_lvl = ANY (ARRAY[1, 2, 3]))),
    CONSTRAINT ck_tb_cls_item_parent CHECK ((((item_cls_lvl = 1) AND (upper_item_cls_id IS NULL)) OR ((item_cls_lvl = ANY (ARRAY[2, 3])) AND (upper_item_cls_id IS NOT NULL)))),
    CONSTRAINT ck_tb_cls_item_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_cls_item; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_cls_item IS '품목분류마스터(테넌트별 대/중/소 계층)';


--
-- Name: COLUMN tb_cls_item.item_cls_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.item_cls_id IS '품목분류 내부 ID(PK)';


--
-- Name: COLUMN tb_cls_item.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.tenant_id IS '소속 테넌트 ID(FK)';


--
-- Name: COLUMN tb_cls_item.item_cls_nm; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.item_cls_nm IS '품목분류명';


--
-- Name: COLUMN tb_cls_item.item_cls_lvl; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.item_cls_lvl IS '분류레벨(1:대, 2:중, 3:소)';


--
-- Name: COLUMN tb_cls_item.upper_item_cls_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.upper_item_cls_id IS '상위 품목분류 내부 ID';


--
-- Name: COLUMN tb_cls_item.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.sort_seq IS '동일 계층 내 정렬순서';


--
-- Name: COLUMN tb_cls_item.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.use_at IS '사용여부(Y/N)';


--
-- Name: COLUMN tb_cls_item.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.created_by IS '등록자 ID';


--
-- Name: COLUMN tb_cls_item.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.created_at IS '등록일시';


--
-- Name: COLUMN tb_cls_item.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.updated_by IS '수정자 ID';


--
-- Name: COLUMN tb_cls_item.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_item.updated_at IS '수정일시';


--
-- Name: tb_cls_item_item_cls_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_cls_item_item_cls_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_cls_item_item_cls_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_cls_item_item_cls_id_seq OWNED BY public.tb_cls_item.item_cls_id;


--
-- Name: tb_cls_partner; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_cls_partner (
    partner_cls_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    partner_cls_nm character varying(50) NOT NULL,
    partner_cls_lvl smallint NOT NULL,
    upper_partner_cls_id bigint,
    sort_seq integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(10),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(10),
    updated_at timestamp without time zone,
    system_code character varying(20),
    CONSTRAINT ck_tb_cls_partner_level CHECK ((partner_cls_lvl = ANY (ARRAY[1, 2]))),
    CONSTRAINT ck_tb_cls_partner_parent CHECK ((((partner_cls_lvl = 1) AND (upper_partner_cls_id IS NULL)) OR ((partner_cls_lvl = 2) AND (upper_partner_cls_id IS NOT NULL)))),
    CONSTRAINT ck_tb_cls_partner_system_code CHECK (((system_code IS NULL) OR ((partner_cls_lvl = 1) AND ((system_code)::text = ANY ((ARRAY['HQ'::character varying, 'BRANCH'::character varying, 'PURCHASE'::character varying, 'SALES'::character varying, 'BOTH'::character varying])::text[]))))),
    CONSTRAINT ck_tb_cls_partner_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_cls_partner; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_cls_partner IS '거래처분류마스터(테넌트별 대/소 계층)';


--
-- Name: COLUMN tb_cls_partner.partner_cls_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.partner_cls_id IS '거래처분류 내부 ID(PK)';


--
-- Name: COLUMN tb_cls_partner.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.tenant_id IS '소속 테넌트 ID(FK)';


--
-- Name: COLUMN tb_cls_partner.partner_cls_nm; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.partner_cls_nm IS '거래처분류명';


--
-- Name: COLUMN tb_cls_partner.partner_cls_lvl; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.partner_cls_lvl IS '분류레벨(1:대, 2:소)';


--
-- Name: COLUMN tb_cls_partner.upper_partner_cls_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.upper_partner_cls_id IS '상위 거래처분류 내부 ID';


--
-- Name: COLUMN tb_cls_partner.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.sort_seq IS '동일 계층 내 정렬순서';


--
-- Name: COLUMN tb_cls_partner.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.use_at IS '사용여부(Y/N)';


--
-- Name: COLUMN tb_cls_partner.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.created_by IS '등록자 ID';


--
-- Name: COLUMN tb_cls_partner.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.created_at IS '등록일시';


--
-- Name: COLUMN tb_cls_partner.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.updated_by IS '수정자 ID';


--
-- Name: COLUMN tb_cls_partner.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.updated_at IS '수정일시';


--
-- Name: COLUMN tb_cls_partner.system_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_cls_partner.system_code IS '시스템 분류 코드(HQ=본사, BRANCH=지사, PURCHASE=매입처, SALES=매출처, BOTH=매입/매출). 분류1에만 지정하며 이름 변경·미사용 전환 불가';


--
-- Name: tb_cls_partner_partner_cls_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_cls_partner_partner_cls_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_cls_partner_partner_cls_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_cls_partner_partner_cls_id_seq OWNED BY public.tb_cls_partner.partner_cls_id;


--
-- Name: tb_co_work_standard_change_type_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_co_work_standard_change_type_dt (
    tenant_id bigint NOT NULL,
    work_standard_id bigint NOT NULL,
    change_type_code character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint NOT NULL
);


--
-- Name: tb_co_work_standard_formula_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_co_work_standard_formula_dt (
    formula_detail_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    work_standard_id bigint NOT NULL,
    sort_seq integer NOT NULL,
    material_id bigint NOT NULL,
    unit text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint NOT NULL,
    input_order character varying(100) NOT NULL,
    content_percent numeric DEFAULT 0 NOT NULL,
    consume_process text DEFAULT ''::text NOT NULL,
    bom_type text DEFAULT ''::text NOT NULL,
    material_dissolving boolean DEFAULT false NOT NULL,
    valid_from date,
    valid_to date,
    content_weight numeric,
    CONSTRAINT ck_co_work_standard_formula_content_percent CHECK (((content_percent >= (0)::numeric) AND (content_percent <= (100)::numeric))),
    CONSTRAINT ck_co_work_standard_formula_valid_dates CHECK (((valid_to IS NULL) OR (valid_from IS NULL) OR (valid_to >= valid_from)))
);


--
-- Name: COLUMN tb_co_work_standard_formula_dt.content_weight; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_formula_dt.content_weight IS '1판 기준 이 원료의 투입중량. 단위는 같은 행의 unit 컬럼을 따른다. 생산지시 공정계획 소요량 계산에 사용, NULL이면 계산 불가';


--
-- Name: tb_co_work_standard_formula_dt_formula_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_co_work_standard_formula_dt_formula_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_co_work_standard_formula_dt_formula_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_co_work_standard_formula_dt_formula_detail_id_seq OWNED BY public.tb_co_work_standard_formula_dt.formula_detail_id;


--
-- Name: tb_co_work_standard_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_co_work_standard_hd (
    work_standard_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    material_id bigint NOT NULL,
    revision smallint DEFAULT 1 NOT NULL,
    item_kind character varying(10) NOT NULL,
    group_material_id bigint,
    group_revision smallint,
    material_type_code character varying(100),
    change_type_code character varying(100) NOT NULL,
    management_no text NOT NULL,
    apply_start_dt date NOT NULL,
    apply_end_dt date,
    established_dt date,
    revised_dt date,
    production_manager_id bigint,
    researcher_id bigint,
    sales_manager_id bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint NOT NULL,
    work_standard_no text NOT NULL,
    change_reason text DEFAULT ''::text NOT NULL,
    CONSTRAINT ck_co_work_standard_hd_revision_positive CHECK ((revision >= 1)),
    CONSTRAINT tb_co_work_standard_hd_item_kind_check CHECK (((item_kind)::text = ANY ((ARRAY['group'::character varying, 'child'::character varying, 'single'::character varying])::text[])))
);


--
-- Name: COLUMN tb_co_work_standard_hd.revision; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_hd.revision IS '개정차수(1 이상). 품목+개정차수당 1건';


--
-- Name: COLUMN tb_co_work_standard_hd.material_type_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_hd.material_type_code IS '미사용(호환 유지용, nullable)';


--
-- Name: COLUMN tb_co_work_standard_hd.work_standard_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_hd.work_standard_no IS '작업표준서 번호(tenant 내 유일). 개정마다 새로 발급한다';


--
-- Name: COLUMN tb_co_work_standard_hd.change_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_hd.change_reason IS '변경사유';


--
-- Name: tb_co_work_standard_hd_work_standard_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_co_work_standard_hd_work_standard_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_co_work_standard_hd_work_standard_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_co_work_standard_hd_work_standard_id_seq OWNED BY public.tb_co_work_standard_hd.work_standard_id;


--
-- Name: tb_co_work_standard_process_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_co_work_standard_process_dt (
    process_detail_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    work_standard_id bigint NOT NULL,
    sort_seq integer NOT NULL,
    process_map_id bigint NOT NULL,
    input_materials text DEFAULT ''::text NOT NULL,
    description text NOT NULL,
    important boolean DEFAULT false NOT NULL,
    place text DEFAULT ''::text NOT NULL,
    equipment text DEFAULT ''::text NOT NULL,
    container text DEFAULT ''::text NOT NULL,
    method text DEFAULT ''::text NOT NULL,
    temp_from numeric DEFAULT 0 NOT NULL,
    temp_to numeric DEFAULT 0 NOT NULL,
    temp_tol numeric DEFAULT 0 NOT NULL,
    duration_from numeric DEFAULT 0 NOT NULL,
    duration_to numeric DEFAULT 0 NOT NULL,
    duration_tol numeric DEFAULT 0 NOT NULL,
    rpm_from numeric DEFAULT 0 NOT NULL,
    rpm_to numeric DEFAULT 0 NOT NULL,
    rpm_tol numeric DEFAULT 0 NOT NULL,
    filter_tool text DEFAULT ''::text NOT NULL,
    filter_value numeric DEFAULT 0 NOT NULL,
    filter_unit text DEFAULT ''::text NOT NULL,
    item_name text DEFAULT ''::text NOT NULL,
    box text DEFAULT ''::text NOT NULL,
    qty numeric DEFAULT 0 NOT NULL,
    area numeric DEFAULT 0 NOT NULL,
    work_minutes numeric DEFAULT 0 NOT NULL,
    remark text DEFAULT ''::text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint NOT NULL,
    CONSTRAINT ck_co_work_standard_process_qty_integer CHECK ((qty = trunc(qty))),
    CONSTRAINT ck_co_work_standard_process_work_minutes_integer CHECK ((work_minutes = trunc(work_minutes)))
);


--
-- Name: tb_co_work_standard_process_dt_process_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_co_work_standard_process_dt_process_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_co_work_standard_process_dt_process_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_co_work_standard_process_dt_process_detail_id_seq OWNED BY public.tb_co_work_standard_process_dt.process_detail_id;


--
-- Name: tb_co_work_standard_process_input_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_co_work_standard_process_input_dt (
    process_input_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    work_standard_id bigint NOT NULL,
    process_detail_id bigint NOT NULL,
    formula_detail_id bigint NOT NULL,
    sort_seq integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint NOT NULL,
    CONSTRAINT ck_co_ws_process_input_seq_positive CHECK ((sort_seq >= 1))
);


--
-- Name: TABLE tb_co_work_standard_process_input_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_co_work_standard_process_input_dt IS '작업표준서 공정절차 행과 배합비 행의 투입원료 연결. 연결(ID)이 기준이며 투입순서 라벨은 선택 보조값이다';


--
-- Name: COLUMN tb_co_work_standard_process_input_dt.process_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_process_input_dt.process_detail_id IS '공정절차 행(tb_co_work_standard_process_dt)';


--
-- Name: COLUMN tb_co_work_standard_process_input_dt.formula_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_process_input_dt.formula_detail_id IS '배합비 행(tb_co_work_standard_formula_dt). 한 배합비 행은 한 공정에만 연결된다';


--
-- Name: COLUMN tb_co_work_standard_process_input_dt.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_co_work_standard_process_input_dt.sort_seq IS '공정 행 내 투입 순서(1부터)';


--
-- Name: tb_co_work_standard_process_input_dt_process_input_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_co_work_standard_process_input_dt_process_input_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_co_work_standard_process_input_dt_process_input_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_co_work_standard_process_input_dt_process_input_id_seq OWNED BY public.tb_co_work_standard_process_input_dt.process_input_id;


--
-- Name: tb_co_work_standard_set_product_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_co_work_standard_set_product_dt (
    set_product_detail_id bigint CONSTRAINT tb_co_work_standard_set_product__set_product_detail_id_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    work_standard_id bigint NOT NULL,
    sort_seq integer NOT NULL,
    material_id bigint NOT NULL,
    qty numeric NOT NULL,
    remark text DEFAULT ''::text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint NOT NULL,
    consume_process text DEFAULT ''::text NOT NULL,
    bom_type text DEFAULT ''::text NOT NULL,
    CONSTRAINT tb_co_work_standard_set_product_dt_qty_check CHECK ((qty > (0)::numeric))
);


--
-- Name: tb_co_work_standard_set_product_dt_set_product_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_co_work_standard_set_product_dt_set_product_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_co_work_standard_set_product_dt_set_product_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_co_work_standard_set_product_dt_set_product_detail_id_seq OWNED BY public.tb_co_work_standard_set_product_dt.set_product_detail_id;


--
-- Name: tb_co_work_standard_sub_material_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_co_work_standard_sub_material_dt (
    sub_material_detail_id bigint CONSTRAINT tb_co_work_standard_sub_materia_sub_material_detail_id_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    work_standard_id bigint NOT NULL,
    sort_seq integer NOT NULL,
    material_id bigint NOT NULL,
    required_qty numeric NOT NULL,
    consume_process text DEFAULT ''::text NOT NULL,
    bom_type text DEFAULT ''::text NOT NULL,
    valid_from date,
    valid_to date,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint NOT NULL,
    CONSTRAINT tb_co_work_standard_sub_material_dt_required_qty_check CHECK ((required_qty > (0)::numeric))
);


--
-- Name: tb_co_work_standard_sub_material_dt_sub_material_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_co_work_standard_sub_material_dt_sub_material_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_co_work_standard_sub_material_dt_sub_material_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_co_work_standard_sub_material_dt_sub_material_detail_id_seq OWNED BY public.tb_co_work_standard_sub_material_dt.sub_material_detail_id;


--
-- Name: tb_common_code_group; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_code_group (
    common_code_group_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    group_code character varying(50) NOT NULL,
    group_nm character varying(200) NOT NULL,
    group_dc character varying(500),
    parent_group_id bigint,
    sort_order integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone,
    created_by bigint,
    updated_by bigint,
    module_cd character varying(50),
    code_lock_yn character(1) DEFAULT 'N'::bpchar NOT NULL,
    CONSTRAINT chk_common_code_group_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_common_code_group_code_lock CHECK ((code_lock_yn = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: COLUMN tb_common_code_group.module_cd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_common_code_group.module_cd IS '업무 모듈 구분(tb_module.module_code 참조, NULL=공통)';


--
-- Name: COLUMN tb_common_code_group.code_lock_yn; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_common_code_group.code_lock_yn IS '상세코드 잠금 여부(Y/N). Y면 서버가 상세코드·그룹 구조 변경을 거부한다. 화면·API로 변경 불가, 날짜별 SQL로만 변경';


--
-- Name: tb_common_code_group_common_code_group_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_common_code_group_common_code_group_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_common_code_group_common_code_group_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_common_code_group_common_code_group_id_seq OWNED BY public.tb_common_code_group.common_code_group_id;


--
-- Name: tb_common_code_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_code_item (
    common_code_item_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    group_id bigint NOT NULL,
    item_code character varying(50) NOT NULL,
    item_nm character varying(200) NOT NULL,
    item_dc character varying(500),
    parent_item_id bigint,
    sort_order integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone,
    created_by bigint,
    updated_by bigint,
    item_nm_abbr character varying(100),
    CONSTRAINT chk_common_code_item_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: COLUMN tb_common_code_item.item_nm_abbr; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_common_code_item.item_nm_abbr IS '상세 코드명 약어(선택)';


--
-- Name: tb_common_code_item_common_code_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_common_code_item_common_code_item_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_common_code_item_common_code_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_common_code_item_common_code_item_id_seq OWNED BY public.tb_common_code_item.common_code_item_id;


--
-- Name: tb_common_comment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_comment (
    comment_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    owner_type character varying(30) NOT NULL,
    owner_id bigint NOT NULL,
    parent_comment_id bigint,
    content text NOT NULL,
    writer_id character varying(100),
    writer_name character varying(150),
    deleted_yn character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_modified_by character varying(100),
    last_modified_by_name character varying(150),
    comment_type character varying(20) DEFAULT 'USER'::character varying NOT NULL,
    event_type character varying(50),
    CONSTRAINT chk_tb_common_comment_event_type CHECK (((((comment_type)::text = 'USER'::text) AND (event_type IS NULL)) OR (((comment_type)::text = 'SYSTEM'::text) AND (event_type IS NOT NULL) AND (length(btrim((event_type)::text)) > 0) AND ((event_type)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying, 'RETURNED'::character varying, 'DRAFT_SAVED'::character varying, 'SUBMITTED'::character varying, 'RESUBMITTED'::character varying, 'COMPLETED'::character varying, 'DELETED'::character varying, 'SUBMISSION_CANCELED'::character varying, 'APPROVAL_CANCELED'::character varying, 'REFERENCE_CONFIRMED'::character varying, 'REFERENCE_ADDED'::character varying, 'FINAL_CONFIRMATION_CONFIRMED'::character varying, 'DOC_CREATED'::character varying, 'DOC_UPDATED'::character varying, 'DOC_DELETED'::character varying])::text[])))))
);


--
-- Name: tb_common_comment_comment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_common_comment_comment_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_common_comment_comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_common_comment_comment_id_seq OWNED BY public.tb_common_comment.comment_id;


--
-- Name: tb_common_comment_like; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_comment_like (
    comment_like_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    comment_id bigint NOT NULL,
    user_id character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: tb_common_comment_like_comment_like_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_common_comment_like_comment_like_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_common_comment_like_comment_like_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_common_comment_like_comment_like_id_seq OWNED BY public.tb_common_comment_like.comment_like_id;


--
-- Name: tb_common_file; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_file (
    file_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    owner_type character varying(30) NOT NULL,
    owner_id bigint NOT NULL,
    file_name character varying(255) NOT NULL,
    file_path character varying(500),
    object_key character varying(500),
    bucket_name character varying(100),
    storage_provider character varying(50) DEFAULT 'minio'::character varying,
    file_size bigint DEFAULT 0 NOT NULL,
    mime_type character varying(150),
    checksum_sha256 character varying(128),
    content_type character varying(150),
    uploaded_by character varying(100),
    deleted_yn character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    file_usage_type character varying(20) DEFAULT 'ATTACHMENT'::character varying NOT NULL,
    CONSTRAINT ck_tb_common_file_usage_type CHECK (((file_usage_type)::text = ANY ((ARRAY['ATTACHMENT'::character varying, 'EMBEDDED'::character varying])::text[])))
);


--
-- Name: COLUMN tb_common_file.file_usage_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_common_file.file_usage_type IS '파일 사용 용도: ATTACHMENT 일반 첨부, EMBEDDED 본문 임베드 이미지';


--
-- Name: tb_common_file_file_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_common_file_file_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_common_file_file_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_common_file_file_id_seq OWNED BY public.tb_common_file.file_id;


--
-- Name: tb_common_mail_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_mail_log (
    mail_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    mail_type_cd character varying(40) NOT NULL,
    share_id bigint,
    recipient_name character varying(150),
    recipient_email character varying(254) NOT NULL,
    subject character varying(300) NOT NULL,
    status_cd character varying(20) DEFAULT 'REQUESTED'::character varying NOT NULL,
    fail_reason character varying(150),
    sent_at timestamp without time zone,
    track_token character varying(64) NOT NULL,
    opened_est_at timestamp without time zone,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_common_mail_log_status CHECK (((status_cd)::text = ANY ((ARRAY['REQUESTED'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))
);


--
-- Name: TABLE tb_common_mail_log; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_common_mail_log IS '시스템 메일 발송 이력. 수신 여부는 share 접속 기록과 opened_est_at으로 계산';


--
-- Name: tb_common_mail_log_mail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_common_mail_log ALTER COLUMN mail_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_common_mail_log_mail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_common_reaction; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_reaction (
    reaction_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    target_type character varying(40) NOT NULL,
    target_id bigint NOT NULL,
    reaction_type character varying(10) NOT NULL,
    user_id character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_tb_common_reaction_type CHECK (((reaction_type)::text = ANY ((ARRAY['LIKE'::character varying, 'BOOKMARK'::character varying])::text[])))
);


--
-- Name: TABLE tb_common_reaction; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_common_reaction IS '공통 좋아요·북마크(대상 종류+대상 ID+사용자별 1건, 해제 시 행 삭제)';


--
-- Name: COLUMN tb_common_reaction.target_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_common_reaction.target_type IS 'DOCUMENT(전자결재 문서)·NOTICE·WORKSPACE_POST';


--
-- Name: COLUMN tb_common_reaction.reaction_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_common_reaction.reaction_type IS 'LIKE 또는 BOOKMARK';


--
-- Name: COLUMN tb_common_reaction.user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_common_reaction.user_id IS '로그인 ID(LoginVO.getId())';


--
-- Name: tb_common_reaction_reaction_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_common_reaction_reaction_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_common_reaction_reaction_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_common_reaction_reaction_id_seq OWNED BY public.tb_common_reaction.reaction_id;


--
-- Name: tb_common_share_access_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_share_access_log (
    access_id bigint NOT NULL,
    share_id bigint NOT NULL,
    event_cd character varying(30) NOT NULL,
    ip character varying(64),
    user_agent character varying(300),
    occurred_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_common_share_access_event CHECK (((event_cd)::text = ANY ((ARRAY['LINK_OPEN'::character varying, 'CODE_FAIL'::character varying, 'CODE_OK'::character varying, 'PRINT'::character varying, 'EXPIRED_OPEN'::character varying, 'CANCELED_OPEN'::character varying])::text[])))
);


--
-- Name: TABLE tb_common_share_access_log; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_common_share_access_log IS '공통 문서 공유 열람 기록(추가만)';


--
-- Name: tb_common_share_access_log_access_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_common_share_access_log ALTER COLUMN access_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_common_share_access_log_access_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_common_share_link; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_common_share_link (
    share_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    share_token character varying(64) NOT NULL,
    code_hash character varying(128),
    code_salt character varying(64),
    doc_type character varying(40) NOT NULL,
    doc_ref_id bigint,
    doc_title character varying(200),
    payload jsonb,
    expires_at timestamp without time zone,
    canceled_yn character(1) DEFAULT 'N'::bpchar NOT NULL,
    canceled_at timestamp without time zone,
    canceled_by character varying(100),
    fail_count integer DEFAULT 0 NOT NULL,
    locked_until timestamp without time zone,
    created_by character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    link_scope character varying(8) DEFAULT 'EXTERNAL'::character varying NOT NULL,
    CONSTRAINT ck_common_share_link_canceled CHECK ((canceled_yn = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_common_share_link_scope_fields CHECK (((((link_scope)::text = 'EXTERNAL'::text) AND (code_hash IS NOT NULL) AND (code_salt IS NOT NULL) AND (doc_title IS NOT NULL) AND (payload IS NOT NULL) AND (expires_at IS NOT NULL)) OR (((link_scope)::text = 'INTERNAL'::text) AND (doc_ref_id IS NOT NULL) AND (doc_ref_id > 0) AND (code_hash IS NULL) AND (code_salt IS NULL) AND (doc_title IS NULL) AND (payload IS NULL) AND (expires_at IS NULL))))
);


--
-- Name: TABLE tb_common_share_link; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_common_share_link IS '공통 문서 공유 링크. 공유 시점 내용 스냅샷(payload), 코드는 솔트 해시';


--
-- Name: tb_common_share_link_share_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_common_share_link ALTER COLUMN share_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_common_share_link_share_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_customer_contact; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_customer_contact (
    contact_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    use_at character varying(1) DEFAULT 'Y'::character varying NOT NULL,
    contact_name character varying(100) NOT NULL,
    gender character varying(1) NOT NULL,
    position_title character varying(100),
    duty_type character varying(100),
    dept_position character varying(100),
    mobile_phone character varying(50) NOT NULL,
    email character varying(100),
    phone1 character varying(50),
    phone2 character varying(50),
    fax character varying(50),
    remark character varying(500),
    card_image text,
    sort_seq integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone,
    created_by character varying(100),
    updated_by character varying(100),
    CONSTRAINT ck_customer_contact_gender CHECK (((gender)::text = ANY ((ARRAY['M'::character varying, 'F'::character varying])::text[]))),
    CONSTRAINT ck_customer_contact_use_at CHECK (((use_at)::text = ANY ((ARRAY['Y'::character varying, 'N'::character varying])::text[])))
);


--
-- Name: TABLE tb_customer_contact; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_customer_contact IS '거래처담당자. 거래처(tb_customer_info) 1건에 담당자 여러 명';


--
-- Name: COLUMN tb_customer_contact.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_contact.use_at IS '기본사용 여부(Y/N)';


--
-- Name: COLUMN tb_customer_contact.gender; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_contact.gender IS '성별(M/F)';


--
-- Name: COLUMN tb_customer_contact.duty_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_contact.duty_type IS '담당구분(자유 텍스트, 예: 구매담당·영업담당)';


--
-- Name: COLUMN tb_customer_contact.dept_position; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_contact.dept_position IS '소속및직위';


--
-- Name: COLUMN tb_customer_contact.card_image; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_contact.card_image IS '명함사진(1장). F1Grid 이미지 컬럼과 동일하게 data:image/...;base64,... 전체 문자열로 저장. 없으면 NULL';


--
-- Name: COLUMN tb_customer_contact.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_contact.sort_seq IS '화면 표시 순서';


--
-- Name: tb_customer_contact_contact_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_customer_contact ALTER COLUMN contact_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_customer_contact_contact_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_customer_info; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_customer_info (
    customer_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    customer_code character varying(10) NOT NULL,
    customer_name character varying(200),
    cust_name_eng character varying(200),
    cust_name_abbr character varying(100),
    credit_grade character varying(6),
    business_no character varying(14),
    jurid_no character varying(13),
    president_name character varying(100),
    president_name_eng character varying(100),
    customer_charge character varying(14),
    customer_grade character varying(6),
    charge_code character varying(10),
    currency_unit character varying(6),
    app_method1 character varying(7),
    app_method2 character varying(7),
    business_bank character varying(6),
    account_no character varying(20),
    business_status_1 character varying(100),
    business_status_2 character varying(6),
    business_status_3 character varying(6),
    business_item_1 character varying(100),
    business_item_2 character varying(6),
    business_item_3 character varying(6),
    country_code character varying(6),
    local_code character varying(20),
    post_code character varying(7),
    address character varying(200),
    address_eng character varying(300),
    telephone_no character varying(50),
    telephone_no_eng character varying(50),
    facsimile_no character varying(50),
    facsimile_no_eng character varying(50),
    business_kind1 bigint,
    business_kind2 bigint,
    email_address character varying(100),
    homepage character varying(50),
    establishment_date character varying(8),
    handphone_no character varying(100),
    business_kind3 character varying(6),
    folder_type_code character varying(3),
    cust_memo character varying(3000) DEFAULT ''::character varying,
    payment_type character varying(10) DEFAULT ''::character varying,
    search_item_name character varying(200),
    use_at character varying(10),
    created_by character varying(10),
    created_at timestamp without time zone,
    updated_by character varying(10),
    updated_at timestamp without time zone,
    telephone_no2 character varying(50),
    sales_manager_user_id bigint,
    address_detail character varying(200),
    tax_invoice_email character varying(100),
    CONSTRAINT ck_tb_customer_info_business_kind_pair CHECK (((business_kind2 IS NULL) OR (business_kind1 IS NOT NULL)))
);


--
-- Name: TABLE tb_customer_info; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_customer_info IS '고객사정보';


--
-- Name: COLUMN tb_customer_info.customer_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.customer_code IS '고객사코드';


--
-- Name: COLUMN tb_customer_info.customer_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.customer_name IS '고객사명';


--
-- Name: COLUMN tb_customer_info.cust_name_eng; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.cust_name_eng IS '고객사영문명';


--
-- Name: COLUMN tb_customer_info.cust_name_abbr; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.cust_name_abbr IS '고객사약어명';


--
-- Name: COLUMN tb_customer_info.credit_grade; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.credit_grade IS '신용등급';


--
-- Name: COLUMN tb_customer_info.business_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_no IS '사업자번호';


--
-- Name: COLUMN tb_customer_info.jurid_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.jurid_no IS '법인번호';


--
-- Name: COLUMN tb_customer_info.president_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.president_name IS '대표자명';


--
-- Name: COLUMN tb_customer_info.president_name_eng; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.president_name_eng IS '대표자영문명';


--
-- Name: COLUMN tb_customer_info.customer_charge; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.customer_charge IS '고객사담당자';


--
-- Name: COLUMN tb_customer_info.customer_grade; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.customer_grade IS '고객사담당자직위';


--
-- Name: COLUMN tb_customer_info.charge_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.charge_code IS '고객사담당자코드';


--
-- Name: COLUMN tb_customer_info.currency_unit; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.currency_unit IS '통화단위';


--
-- Name: COLUMN tb_customer_info.app_method1; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.app_method1 IS '결제방법1';


--
-- Name: COLUMN tb_customer_info.app_method2; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.app_method2 IS '결제방법2';


--
-- Name: COLUMN tb_customer_info.business_bank; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_bank IS '거래은행';


--
-- Name: COLUMN tb_customer_info.account_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.account_no IS '계좌번호';


--
-- Name: COLUMN tb_customer_info.business_status_1; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_status_1 IS '업태1';


--
-- Name: COLUMN tb_customer_info.business_status_2; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_status_2 IS '업태2';


--
-- Name: COLUMN tb_customer_info.business_status_3; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_status_3 IS '업태3';


--
-- Name: COLUMN tb_customer_info.business_item_1; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_item_1 IS '종목1';


--
-- Name: COLUMN tb_customer_info.business_item_2; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_item_2 IS '종목2';


--
-- Name: COLUMN tb_customer_info.business_item_3; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_item_3 IS '종목3';


--
-- Name: COLUMN tb_customer_info.country_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.country_code IS '국가코드';


--
-- Name: COLUMN tb_customer_info.local_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.local_code IS '지역명';


--
-- Name: COLUMN tb_customer_info.post_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.post_code IS '우편번호';


--
-- Name: COLUMN tb_customer_info.address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.address IS '주소';


--
-- Name: COLUMN tb_customer_info.address_eng; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.address_eng IS '영문주소';


--
-- Name: COLUMN tb_customer_info.telephone_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.telephone_no IS '전화번호';


--
-- Name: COLUMN tb_customer_info.telephone_no_eng; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.telephone_no_eng IS '영문전화번호';


--
-- Name: COLUMN tb_customer_info.facsimile_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.facsimile_no IS '팩스번호';


--
-- Name: COLUMN tb_customer_info.facsimile_no_eng; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.facsimile_no_eng IS '영문팩스번호';


--
-- Name: COLUMN tb_customer_info.business_kind1; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_kind1 IS '거래처 대분류 내부 ID(FK)';


--
-- Name: COLUMN tb_customer_info.business_kind2; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_kind2 IS '거래처 소분류 내부 ID(FK; business_kind1의 하위)';


--
-- Name: COLUMN tb_customer_info.email_address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.email_address IS '이메일주소';


--
-- Name: COLUMN tb_customer_info.homepage; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.homepage IS '홈페이지';


--
-- Name: COLUMN tb_customer_info.establishment_date; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.establishment_date IS '설립일';


--
-- Name: COLUMN tb_customer_info.handphone_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.handphone_no IS '휴대폰번호';


--
-- Name: COLUMN tb_customer_info.business_kind3; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.business_kind3 IS '소분류';


--
-- Name: COLUMN tb_customer_info.folder_type_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.folder_type_code IS '첨부문서관리유형';


--
-- Name: COLUMN tb_customer_info.cust_memo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.cust_memo IS '거래처메모';


--
-- Name: COLUMN tb_customer_info.payment_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.payment_type IS '결제방법';


--
-- Name: COLUMN tb_customer_info.search_item_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.search_item_name IS '통합검색명칭';


--
-- Name: COLUMN tb_customer_info.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.use_at IS '삭제여부';


--
-- Name: COLUMN tb_customer_info.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.created_by IS '등록자';


--
-- Name: COLUMN tb_customer_info.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.created_at IS '등록일시';


--
-- Name: COLUMN tb_customer_info.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.updated_by IS '수정자';


--
-- Name: COLUMN tb_customer_info.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.updated_at IS '수정일시';


--
-- Name: COLUMN tb_customer_info.telephone_no2; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.telephone_no2 IS '전화번호2';


--
-- Name: COLUMN tb_customer_info.sales_manager_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.sales_manager_user_id IS '영업담당자 사원(tb_user.user_id). 퇴사해도 값은 유지';


--
-- Name: COLUMN tb_customer_info.address_detail; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.address_detail IS '상세주소(우편번호 검색 주소 뒤의 동·호수 등). 회사정보와 연동하지 않는다';


--
-- Name: COLUMN tb_customer_info.tax_invoice_email; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_customer_info.tax_invoice_email IS '세금계산서이메일. 연락처의 email_address와 별개';


--
-- Name: tb_customer_info_customer_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_customer_info_customer_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_customer_info_customer_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_customer_info_customer_id_seq OWNED BY public.tb_customer_info.customer_id;


--
-- Name: tb_defect_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_defect_item (
    defect_item_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    name character varying(100) NOT NULL,
    unit_code character varying(20) NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint,
    updated_by bigint,
    CONSTRAINT ck_defect_item_name CHECK ((length(TRIM(BOTH FROM name)) > 0)),
    CONSTRAINT ck_defect_item_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_defect_item; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_defect_item IS '불량항목 마스터(이름·단위). 공정 연결은 tb_process_defect_item';


--
-- Name: COLUMN tb_defect_item.unit_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_defect_item.unit_code IS '공통코드 ITEM_UNIT의 item_code 값(FK 없음, 품목 단위와 같은 저장 방식)';


--
-- Name: COLUMN tb_defect_item.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_defect_item.use_at IS '사용여부. N이어도 기존 연결(tb_process_defect_item)은 유지되고 신규 연결만 막는다';


--
-- Name: tb_defect_item_defect_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_defect_item ALTER COLUMN defect_item_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_defect_item_defect_item_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_department; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_department (
    department_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    department_nm character varying(100) NOT NULL,
    parent_department_id bigint,
    sort_order integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    manager_user_id bigint,
    department_dc character varying(500),
    created_by bigint,
    updated_by bigint
);


--
-- Name: COLUMN tb_department.manager_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_department.manager_user_id IS '부서장(tb_user.user_id)';


--
-- Name: COLUMN tb_department.department_dc; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_department.department_dc IS '부서 설명';


--
-- Name: COLUMN tb_department.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_department.created_by IS '등록자(tb_user.user_id)';


--
-- Name: COLUMN tb_department.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_department.updated_by IS '수정자(tb_user.user_id)';


--
-- Name: tb_department_department_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_department ALTER COLUMN department_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_department_department_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_direct_message; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_direct_message (
    message_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    thread_id bigint NOT NULL,
    sender_user_id bigint NOT NULL,
    recipient_user_id bigint NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    read_at timestamp without time zone,
    CONSTRAINT chk_direct_message_content CHECK (((length(btrim(content)) >= 1) AND (length(btrim(content)) <= 5000))),
    CONSTRAINT chk_direct_message_distinct_users CHECK ((sender_user_id <> recipient_user_id))
);


--
-- Name: tb_direct_message_message_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_direct_message_message_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_direct_message_message_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_direct_message_message_id_seq OWNED BY public.tb_direct_message.message_id;


--
-- Name: tb_direct_message_thread; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_direct_message_thread (
    thread_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    participant_a_user_id bigint NOT NULL,
    participant_b_user_id bigint NOT NULL,
    subject character varying(120),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    participant_a_hidden_at timestamp without time zone,
    participant_b_hidden_at timestamp without time zone,
    CONSTRAINT chk_direct_message_thread_participants CHECK ((participant_a_user_id < participant_b_user_id)),
    CONSTRAINT chk_direct_message_thread_subject CHECK (((subject IS NULL) OR (length((subject)::text) <= 120)))
);


--
-- Name: COLUMN tb_direct_message_thread.participant_a_hidden_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_direct_message_thread.participant_a_hidden_at IS 'participant_a 사용자가 대화방을 삭제(숨김)한 시각. 이 시각 이전 메시지는 해당 사용자에게 표시하지 않는다.';


--
-- Name: COLUMN tb_direct_message_thread.participant_b_hidden_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_direct_message_thread.participant_b_hidden_at IS 'participant_b 사용자가 대화방을 삭제(숨김)한 시각. 이 시각 이전 메시지는 해당 사용자에게 표시하지 않는다.';


--
-- Name: tb_direct_message_thread_thread_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_direct_message_thread_thread_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_direct_message_thread_thread_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_direct_message_thread_thread_id_seq OWNED BY public.tb_direct_message_thread.thread_id;


--
-- Name: tb_drafting_work_category; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_drafting_work_category (
    drafting_work_category_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    drafting_work_category_group_id bigint,
    category_item_id bigint,
    cata_type_code character varying(3) NOT NULL,
    code_name character varying(50),
    view_seq integer DEFAULT 0,
    type_cnt text,
    reviewer_id bigint,
    approver_id bigint,
    user_type character varying(10) DEFAULT '0'::character varying,
    haccp_cp_status character varying(10),
    reg_term character varying(6),
    reg_term_id bigint,
    drafting_work_template_json jsonb,
    drafting_work_template_html text,
    duty_charge_code character varying(10),
    cata_code character varying(3),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    delete_status character varying(10) DEFAULT 'N'::character varying,
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by bigint,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: tb_drafting_work_category_authority; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_drafting_work_category_authority (
    drafting_work_category_authority_id bigint CONSTRAINT tb_drafting_work_category_a_drafting_work_category_aut_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    drafting_work_category_id bigint CONSTRAINT tb_drafting_work_category_au_drafting_work_category_id_not_null NOT NULL,
    cata_type_code character varying(3) NOT NULL,
    employee_no character varying(10) NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    delete_status character varying(10) DEFAULT 'N'::character varying NOT NULL,
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: tb_drafting_work_category_aut_drafting_work_category_author_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_drafting_work_category_aut_drafting_work_category_author_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_drafting_work_category_aut_drafting_work_category_author_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_drafting_work_category_aut_drafting_work_category_author_seq OWNED BY public.tb_drafting_work_category_authority.drafting_work_category_authority_id;


--
-- Name: tb_drafting_work_category_drafting_work_category_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_drafting_work_category_drafting_work_category_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_drafting_work_category_drafting_work_category_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_drafting_work_category_drafting_work_category_id_seq OWNED BY public.tb_drafting_work_category.drafting_work_category_id;


--
-- Name: tb_drafting_work_category_group; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_drafting_work_category_group (
    drafting_work_category_group_id bigint CONSTRAINT tb_drafting_work_category_g_drafting_work_category_gro_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    cata_code character varying(3) NOT NULL,
    cata_name character varying(20) NOT NULL,
    view_seq integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    delete_status character varying(10) DEFAULT 'N'::character varying NOT NULL,
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: tb_drafting_work_category_gro_drafting_work_category_group__seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_drafting_work_category_gro_drafting_work_category_group__seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_drafting_work_category_gro_drafting_work_category_group__seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_drafting_work_category_gro_drafting_work_category_group__seq OWNED BY public.tb_drafting_work_category_group.drafting_work_category_group_id;


--
-- Name: tb_electronic_approval_line_info; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_electronic_approval_line_info (
    electronic_approval_line_id bigint CONSTRAINT tb_electronic_approval_line_electronic_approval_line_i_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    electronic_approval_id bigint CONSTRAINT tb_electronic_approval_line_inf_electronic_approval_id_not_null NOT NULL,
    stage_order integer NOT NULL,
    participant_order integer NOT NULL,
    participant_type character varying(20) NOT NULL,
    participant_user_id character varying(100) NOT NULL,
    participant_name character varying(150) NOT NULL,
    participant_department_name character varying(150),
    action_status character varying(20),
    action_at timestamp without time zone,
    action_comment text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    pending_at timestamp without time zone,
    CONSTRAINT chk_electronic_approval_line_action CHECK (((((participant_type)::text = 'REFERENCE'::text) AND (((action_status IS NULL) AND (pending_at IS NULL) AND (action_at IS NULL) AND (action_comment IS NULL)) OR (((action_status)::text = 'CONFIRMED'::text) AND (pending_at IS NULL) AND (action_at IS NOT NULL) AND (action_comment IS NULL)))) OR (((participant_type)::text = ANY ((ARRAY['APPROVAL'::character varying, 'AGREEMENT'::character varying])::text[])) AND (action_status IS NOT NULL) AND ((((action_status)::text = 'WAITING'::text) AND (pending_at IS NULL) AND (action_at IS NULL) AND (action_comment IS NULL)) OR (((action_status)::text = 'PENDING'::text) AND (pending_at IS NOT NULL) AND (action_at IS NULL) AND (action_comment IS NULL)) OR (((action_status)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying, 'RETURNED'::character varying])::text[])) AND (action_at IS NOT NULL)))) OR (((participant_type)::text = 'FINAL_CONFIRMATION'::text) AND (action_status IS NOT NULL) AND ((((action_status)::text = 'WAITING'::text) AND (pending_at IS NULL) AND (action_at IS NULL) AND (action_comment IS NULL)) OR (((action_status)::text = 'PENDING'::text) AND (pending_at IS NOT NULL) AND (action_at IS NULL) AND (action_comment IS NULL)) OR (((action_status)::text = 'CONFIRMED'::text) AND (pending_at IS NOT NULL) AND (action_at IS NOT NULL) AND (action_comment IS NULL)))))),
    CONSTRAINT chk_electronic_approval_line_order CHECK (((stage_order > 0) AND (participant_order > 0))),
    CONSTRAINT chk_electronic_approval_line_participant_type CHECK (((participant_type)::text = ANY ((ARRAY['APPROVAL'::character varying, 'AGREEMENT'::character varying, 'REFERENCE'::character varying, 'FINAL_CONFIRMATION'::character varying])::text[])))
);


--
-- Name: tb_electronic_approval_line_inf_electronic_approval_line_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_electronic_approval_line_inf_electronic_approval_line_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_electronic_approval_line_inf_electronic_approval_line_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_electronic_approval_line_inf_electronic_approval_line_id_seq OWNED BY public.tb_electronic_approval_line_info.electronic_approval_line_id;


--
-- Name: tb_electronic_approval_line_template; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_electronic_approval_line_template (
    template_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    owner_user_id character varying(100) NOT NULL,
    eabus_no character varying(3) NOT NULL,
    template_name character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_electronic_approval_line_template_eabus_no CHECK (((eabus_no)::text = ANY ((ARRAY['001'::character varying, '008'::character varying, '004'::character varying, '031'::character varying])::text[]))),
    CONSTRAINT chk_electronic_approval_line_template_name CHECK (((char_length(btrim((template_name)::text)) >= 1) AND (char_length(btrim((template_name)::text)) <= 100)))
);


--
-- Name: tb_electronic_approval_line_template_info; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_electronic_approval_line_template_info (
    template_line_id bigint CONSTRAINT tb_electronic_approval_line_template__template_line_id_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    template_id bigint NOT NULL,
    stage_order integer NOT NULL,
    participant_order integer CONSTRAINT tb_electronic_approval_line_template_participant_order_not_null NOT NULL,
    participant_type character varying(20) CONSTRAINT tb_electronic_approval_line_template__participant_type_not_null NOT NULL,
    participant_user_id character varying(100) CONSTRAINT tb_electronic_approval_line_templa_participant_user_id_not_null NOT NULL,
    CONSTRAINT chk_electronic_approval_line_template_info_order CHECK (((stage_order > 0) AND (participant_order > 0))),
    CONSTRAINT chk_electronic_approval_line_template_info_type CHECK (((participant_type)::text = ANY ((ARRAY['APPROVAL'::character varying, 'AGREEMENT'::character varying, 'REFERENCE'::character varying])::text[])))
);


--
-- Name: tb_electronic_approval_line_template_info_template_line_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_electronic_approval_line_template_info_template_line_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_electronic_approval_line_template_info_template_line_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_electronic_approval_line_template_info_template_line_id_seq OWNED BY public.tb_electronic_approval_line_template_info.template_line_id;


--
-- Name: tb_electronic_approval_line_template_template_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_electronic_approval_line_template_template_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_electronic_approval_line_template_template_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_electronic_approval_line_template_template_id_seq OWNED BY public.tb_electronic_approval_line_template.template_id;


--
-- Name: tb_electronic_approval_main; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_electronic_approval_main (
    electronic_approval_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    drafting_work_category_id bigint,
    document_type character varying(40) NOT NULL,
    document_status character varying(30) DEFAULT 'DRAFT'::character varying NOT NULL,
    title character varying(300) NOT NULL,
    contents_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    contents_html text,
    contents_text text,
    drafter_id character varying(100) NOT NULL,
    drafter_name character varying(150) NOT NULL,
    drafter_department_name character varying(150),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    submitted_at timestamp without time zone,
    eabus_no character varying(3) NOT NULL,
    deleted_yn character varying(1) DEFAULT 'N'::character varying NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    document_no character varying(40) NOT NULL,
    CONSTRAINT chk_electronic_approval_main_deleted_yn CHECK (((deleted_yn)::text = ANY ((ARRAY['Y'::character varying, 'N'::character varying])::text[]))),
    CONSTRAINT chk_electronic_approval_main_document_status CHECK (((document_status)::text = ANY ((ARRAY['DRAFT'::character varying, 'PENDING'::character varying, 'IN_PROGRESS'::character varying, 'REVISION_REQUESTED'::character varying, 'COMPLETED'::character varying, 'REJECTED'::character varying])::text[]))),
    CONSTRAINT chk_electronic_approval_main_document_type CHECK (((document_type)::text = ANY ((ARRAY['DRAFTING'::character varying, 'BUSINESS_CONTACT'::character varying, 'EXPENSE_RESOLUTION'::character varying, 'ATTENDANCE_APPLICATION'::character varying])::text[]))),
    CONSTRAINT chk_electronic_approval_main_eabus_no CHECK (((((document_type)::text = 'DRAFTING'::text) AND ((eabus_no)::text = '001'::text)) OR (((document_type)::text = 'BUSINESS_CONTACT'::text) AND ((eabus_no)::text = '008'::text)) OR (((document_type)::text = 'EXPENSE_RESOLUTION'::text) AND ((eabus_no)::text = '004'::text)) OR (((document_type)::text = 'ATTENDANCE_APPLICATION'::text) AND ((eabus_no)::text = '031'::text)))),
    CONSTRAINT chk_electronic_approval_main_view_count CHECK ((view_count >= 0))
);


--
-- Name: tb_electronic_approval_main_electronic_approval_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_electronic_approval_main_electronic_approval_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_electronic_approval_main_electronic_approval_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_electronic_approval_main_electronic_approval_id_seq OWNED BY public.tb_electronic_approval_main.electronic_approval_id;


--
-- Name: tb_electronic_approval_pin; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_electronic_approval_pin (
    tenant_id bigint NOT NULL,
    user_id bigint NOT NULL,
    electronic_approval_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: tb_electronic_approval_view_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_electronic_approval_view_history (
    view_history_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    electronic_approval_id bigint CONSTRAINT tb_electronic_approval_view_his_electronic_approval_id_not_null NOT NULL,
    login_id bigint NOT NULL,
    viewed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: tb_electronic_approval_view_history_view_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_electronic_approval_view_history_view_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_electronic_approval_view_history_view_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_electronic_approval_view_history_view_history_id_seq OWNED BY public.tb_electronic_approval_view_history.view_history_id;


--
-- Name: tb_equipment_cleaning_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_equipment_cleaning_dt (
    equipment_cleaning_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    equipment_id bigint NOT NULL,
    work_dt date NOT NULL,
    from_location character varying(200) NOT NULL,
    to_location character varying(200) NOT NULL,
    reason_remark character varying(200),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone
);


--
-- Name: TABLE tb_equipment_cleaning_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_equipment_cleaning_dt IS '설비 세척,수리/폐기이력(기존 MES TPR153)';


--
-- Name: COLUMN tb_equipment_cleaning_dt.work_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_cleaning_dt.work_dt IS '세척/수리일';


--
-- Name: COLUMN tb_equipment_cleaning_dt.from_location; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_cleaning_dt.from_location IS '세척/수리 전 장소';


--
-- Name: COLUMN tb_equipment_cleaning_dt.to_location; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_cleaning_dt.to_location IS '세척/수리 후 장소';


--
-- Name: COLUMN tb_equipment_cleaning_dt.reason_remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_cleaning_dt.reason_remark IS '세척/수리 사유';


--
-- Name: tb_equipment_cleaning_dt_equipment_cleaning_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_equipment_cleaning_dt_equipment_cleaning_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_equipment_cleaning_dt_equipment_cleaning_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_equipment_cleaning_dt_equipment_cleaning_id_seq OWNED BY public.tb_equipment_cleaning_dt.equipment_cleaning_id;


--
-- Name: tb_equipment_info; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_equipment_info (
    equipment_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    equip_sys_cd character varying(10) NOT NULL,
    equip_cd character varying(20),
    equip_nm character varying(255) NOT NULL,
    equip_kind character varying(50) NOT NULL,
    purchase_dt date,
    purchase_amt numeric(19,0),
    supplier_name character varying(100),
    maker_name character varying(100),
    manager_id bigint,
    sub_manager_id bigint,
    location character varying(1000),
    disuse_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    disuse_dt date,
    disuse_user_id bigint,
    equip_status character varying(50) NOT NULL,
    equip_spec character varying(99),
    vc_kind character varying(50),
    vc_cycle integer,
    remark character varying(1000),
    use_status character varying(10),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    model_name character varying(255),
    unit_no character varying(50),
    equip_qty numeric(19,4),
    manage_dept_id bigint NOT NULL,
    use_dept_id bigint,
    account_type character varying(50) NOT NULL,
    importance_type character(1) NOT NULL,
    subsidy_amt numeric(19,0),
    account_amt numeric(19,0),
    CONSTRAINT ck_equipment_info_amounts CHECK (((COALESCE(purchase_amt, (0)::numeric) >= (0)::numeric) AND (COALESCE(subsidy_amt, (0)::numeric) >= (0)::numeric) AND (COALESCE(account_amt, (0)::numeric) >= (0)::numeric) AND (COALESCE(equip_qty, (0)::numeric) >= (0)::numeric))),
    CONSTRAINT ck_equipment_info_disuse_at CHECK ((disuse_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_equipment_info_importance_type CHECK ((importance_type = ANY (ARRAY['0'::bpchar, '1'::bpchar, '2'::bpchar]))),
    CONSTRAINT ck_tb_equipment_info_vc_cycle CHECK (((vc_cycle IS NULL) OR (vc_cycle > 0)))
);


--
-- Name: TABLE tb_equipment_info; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_equipment_info IS '설비 자산 기본정보(기존 MES TPR151)';


--
-- Name: COLUMN tb_equipment_info.equip_sys_cd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.equip_sys_cd IS '관리코드. 저장할 때 회사별 6자리 자동 채번';


--
-- Name: COLUMN tb_equipment_info.equip_cd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.equip_cd IS '관리번호';


--
-- Name: COLUMN tb_equipment_info.equip_nm; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.equip_nm IS '품명';


--
-- Name: COLUMN tb_equipment_info.equip_kind; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.equip_kind IS '구분(기존 대분류). 공통코드 EQUIPMENT_KIND';


--
-- Name: COLUMN tb_equipment_info.purchase_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.purchase_dt IS '구매일';


--
-- Name: COLUMN tb_equipment_info.purchase_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.purchase_amt IS '구매가격(원 단위)';


--
-- Name: COLUMN tb_equipment_info.supplier_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.supplier_name IS '구매처(기존 MES도 글자로 저장)';


--
-- Name: COLUMN tb_equipment_info.maker_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.maker_name IS '제조사';


--
-- Name: COLUMN tb_equipment_info.manager_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.manager_id IS '관리담당자(정)';


--
-- Name: COLUMN tb_equipment_info.sub_manager_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.sub_manager_id IS '관리담당자(부)';


--
-- Name: COLUMN tb_equipment_info.location; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.location IS '생산위치';


--
-- Name: COLUMN tb_equipment_info.disuse_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.disuse_at IS '폐기여부 Y/N';


--
-- Name: COLUMN tb_equipment_info.disuse_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.disuse_dt IS '폐기일';


--
-- Name: COLUMN tb_equipment_info.disuse_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.disuse_user_id IS '폐기등록자';


--
-- Name: COLUMN tb_equipment_info.equip_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.equip_status IS '상태. 공통코드 EQUIPMENT_STATUS';


--
-- Name: COLUMN tb_equipment_info.equip_spec; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.equip_spec IS '규격';


--
-- Name: COLUMN tb_equipment_info.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.remark IS '비고';


--
-- Name: COLUMN tb_equipment_info.model_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.model_name IS '모델';


--
-- Name: COLUMN tb_equipment_info.unit_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.unit_no IS '호기';


--
-- Name: COLUMN tb_equipment_info.equip_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.equip_qty IS '수량';


--
-- Name: COLUMN tb_equipment_info.manage_dept_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.manage_dept_id IS '관리부서';


--
-- Name: COLUMN tb_equipment_info.use_dept_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.use_dept_id IS '사용부서';


--
-- Name: COLUMN tb_equipment_info.account_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.account_type IS '회계자산구분. 공통코드 EQUIPMENT_ACCOUNT_TYPE';


--
-- Name: COLUMN tb_equipment_info.importance_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.importance_type IS '중요도: 0 상, 1 중, 2 하';


--
-- Name: COLUMN tb_equipment_info.subsidy_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.subsidy_amt IS '국고보조금(원 단위)';


--
-- Name: COLUMN tb_equipment_info.account_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_info.account_amt IS '회계금액(원 단위)';


--
-- Name: tb_equipment_info_equipment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_equipment_info_equipment_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_equipment_info_equipment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_equipment_info_equipment_id_seq OWNED BY public.tb_equipment_info.equipment_id;


--
-- Name: tb_equipment_inspection_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_equipment_inspection_dt (
    equipment_inspection_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    equipment_id bigint NOT NULL,
    inspection_dt date NOT NULL,
    inspection_seq integer NOT NULL,
    line_no integer NOT NULL,
    part_name character varying(200) NOT NULL,
    item_name character varying(200) NOT NULL,
    inspection_result character varying(200) NOT NULL,
    action_remark character varying(200),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_equipment_inspection_dt_seq CHECK (((inspection_seq > 0) AND (line_no > 0)))
);


--
-- Name: TABLE tb_equipment_inspection_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_equipment_inspection_dt IS '설비 점검이력(기존 MES TPR156)';


--
-- Name: COLUMN tb_equipment_inspection_dt.inspection_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_inspection_dt.inspection_seq IS '점검 차수. 설비별 최대값 + 1(기존 SP_WPR152_03_IUD)';


--
-- Name: COLUMN tb_equipment_inspection_dt.inspection_result; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_inspection_dt.inspection_result IS '점검결과';


--
-- Name: COLUMN tb_equipment_inspection_dt.action_remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_inspection_dt.action_remark IS '조치사항';


--
-- Name: tb_equipment_inspection_dt_equipment_inspection_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_equipment_inspection_dt_equipment_inspection_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_equipment_inspection_dt_equipment_inspection_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_equipment_inspection_dt_equipment_inspection_id_seq OWNED BY public.tb_equipment_inspection_dt.equipment_inspection_id;


--
-- Name: tb_equipment_inspection_item_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_equipment_inspection_item_dt (
    inspection_item_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    equipment_id bigint NOT NULL,
    line_no integer NOT NULL,
    part_name character varying(200) NOT NULL,
    item_name character varying(200) NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_equipment_inspection_item_dt_line_no CHECK ((line_no > 0))
);


--
-- Name: TABLE tb_equipment_inspection_item_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_equipment_inspection_item_dt IS '설비 점검항목 설정(기존 MES TPR151D)';


--
-- Name: COLUMN tb_equipment_inspection_item_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_inspection_item_dt.line_no IS '항목 순서';


--
-- Name: COLUMN tb_equipment_inspection_item_dt.part_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_inspection_item_dt.part_name IS '점검부분';


--
-- Name: COLUMN tb_equipment_inspection_item_dt.item_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_inspection_item_dt.item_name IS '점검항목';


--
-- Name: tb_equipment_inspection_item_dt_inspection_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_equipment_inspection_item_dt_inspection_item_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_equipment_inspection_item_dt_inspection_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_equipment_inspection_item_dt_inspection_item_id_seq OWNED BY public.tb_equipment_inspection_item_dt.inspection_item_id;


--
-- Name: tb_equipment_material_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_equipment_material_dt (
    equipment_material_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    equipment_id bigint NOT NULL,
    used_dt date NOT NULL,
    material_id bigint NOT NULL,
    used_qty numeric(19,4) NOT NULL,
    unit_price numeric(19,0) NOT NULL,
    used_amt numeric(19,0) NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_equipment_material_dt_nonneg CHECK (((used_qty >= (0)::numeric) AND (unit_price >= (0)::numeric) AND (used_amt >= (0)::numeric)))
);


--
-- Name: TABLE tb_equipment_material_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_equipment_material_dt IS '설비 소요자재이력(기존 MES TPR154)';


--
-- Name: COLUMN tb_equipment_material_dt.used_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_material_dt.used_dt IS '소요일';


--
-- Name: COLUMN tb_equipment_material_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_material_dt.unit_price IS '단가(원 단위)';


--
-- Name: COLUMN tb_equipment_material_dt.used_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_material_dt.used_amt IS '금액 = 수량 × 단가, 원 단위 반올림';


--
-- Name: tb_equipment_material_dt_equipment_material_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_equipment_material_dt_equipment_material_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_equipment_material_dt_equipment_material_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_equipment_material_dt_equipment_material_id_seq OWNED BY public.tb_equipment_material_dt.equipment_material_id;


--
-- Name: tb_equipment_repair_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_equipment_repair_dt (
    equipment_repair_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    equipment_id bigint NOT NULL,
    request_dt date NOT NULL,
    requester_id bigint NOT NULL,
    request_dept_id bigint,
    request_remark character varying(1000) NOT NULL,
    due_dt date,
    receiver_id bigint,
    complete_dt date,
    repairer_id bigint,
    repair_type character varying(50),
    work_hours numeric(9,1),
    worker_cnt integer,
    labor_amt numeric(19,0),
    repair_remark character varying(1000),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_equipment_repair_dt_nonneg CHECK (((COALESCE(work_hours, (0)::numeric) >= (0)::numeric) AND (COALESCE(worker_cnt, 0) >= 0) AND (COALESCE(labor_amt, (0)::numeric) >= (0)::numeric)))
);


--
-- Name: TABLE tb_equipment_repair_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_equipment_repair_dt IS '설비 수리이력(기존 MES TPR152)';


--
-- Name: COLUMN tb_equipment_repair_dt.request_remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.request_remark IS '의뢰내용';


--
-- Name: COLUMN tb_equipment_repair_dt.due_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.due_dt IS '처리요구일';


--
-- Name: COLUMN tb_equipment_repair_dt.complete_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.complete_dt IS '수리(조치)완료일';


--
-- Name: COLUMN tb_equipment_repair_dt.repair_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.repair_type IS '구분. 공통코드 EQUIPMENT_REPAIR_TYPE';


--
-- Name: COLUMN tb_equipment_repair_dt.work_hours; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.work_hours IS '소요시간';


--
-- Name: COLUMN tb_equipment_repair_dt.worker_cnt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.worker_cnt IS '투입인원';


--
-- Name: COLUMN tb_equipment_repair_dt.labor_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.labor_amt IS '투입금액 인건비(원 단위)';


--
-- Name: COLUMN tb_equipment_repair_dt.repair_remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_equipment_repair_dt.repair_remark IS '수리(조치)내용';


--
-- Name: tb_equipment_repair_dt_equipment_repair_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_equipment_repair_dt_equipment_repair_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_equipment_repair_dt_equipment_repair_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_equipment_repair_dt_equipment_repair_id_seq OWNED BY public.tb_equipment_repair_dt.equipment_repair_id;


--
-- Name: tb_groupware_schedule_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_groupware_schedule_hd (
    schedule_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    scope_code character varying(10) NOT NULL,
    title character varying(200) NOT NULL,
    schedule_dt date NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    place character varying(200),
    content character varying(2000),
    created_by bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_tb_groupware_schedule_hd_scope CHECK (((scope_code)::text = ANY ((ARRAY['PERSONAL'::character varying, 'COMPANY'::character varying, 'SHARED'::character varying])::text[]))),
    CONSTRAINT chk_tb_groupware_schedule_hd_time CHECK ((((start_time IS NULL) AND (end_time IS NULL)) OR ((start_time IS NOT NULL) AND (end_time > start_time))))
);


--
-- Name: TABLE tb_groupware_schedule_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_groupware_schedule_hd IS '일정(개인·전사·공유)';


--
-- Name: tb_groupware_schedule_hd_schedule_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_groupware_schedule_hd ALTER COLUMN schedule_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_groupware_schedule_hd_schedule_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_groupware_schedule_share_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_groupware_schedule_share_dt (
    schedule_id bigint NOT NULL,
    user_id bigint NOT NULL,
    tenant_id bigint NOT NULL
);


--
-- Name: TABLE tb_groupware_schedule_share_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_groupware_schedule_share_dt IS '공유일정의 공유 대상 사용자';


--
-- Name: tb_groupware_workspace_column; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_groupware_workspace_column (
    column_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    room_id bigint NOT NULL,
    column_nm character varying(50) NOT NULL,
    column_color character varying(7),
    sort_order integer DEFAULT 0 NOT NULL,
    deleted_yn character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_by character varying(100) NOT NULL,
    last_modified_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_gw_workspace_column_color CHECK (((column_color IS NULL) OR ((column_color)::text ~ '^#[0-9a-fA-F]{6}$'::text))),
    CONSTRAINT ck_gw_workspace_column_deleted CHECK ((deleted_yn = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_groupware_workspace_column; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_groupware_workspace_column IS '협업방 칸반 컬럼(방 공통 상태). 삭제는 deleted_yn 소프트 삭제';


--
-- Name: COLUMN tb_groupware_workspace_column.column_color; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_column.column_color IS '방 공통 컬럼 색(#rrggbb). 사용자별 색은 화면 개인 설정';


--
-- Name: COLUMN tb_groupware_workspace_column.sort_order; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_column.sort_order IS '방 설정의 컬럼 순서(0부터)';


--
-- Name: tb_groupware_workspace_column_column_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_groupware_workspace_column ALTER COLUMN column_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_groupware_workspace_column_column_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_groupware_workspace_group; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_groupware_workspace_group (
    group_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    room_id bigint NOT NULL,
    group_nm character varying(50) NOT NULL,
    access_level character varying(10) NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_gw_workspace_group_level CHECK (((access_level)::text = ANY ((ARRAY['read'::character varying, 'write'::character varying, 'admin'::character varying])::text[])))
);


--
-- Name: TABLE tb_groupware_workspace_group; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_groupware_workspace_group IS '협업방 권한 그룹. 방 설정 저장 시 전체 교체';


--
-- Name: COLUMN tb_groupware_workspace_group.access_level; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_group.access_level IS '권한 수준(read<write<admin, 누적)';


--
-- Name: tb_groupware_workspace_group_group_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_groupware_workspace_group ALTER COLUMN group_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_groupware_workspace_group_group_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_groupware_workspace_member; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_groupware_workspace_member (
    member_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    group_id bigint NOT NULL,
    member_type character varying(10) NOT NULL,
    user_id bigint,
    department_id bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_gw_workspace_member_type CHECK (((((member_type)::text = 'USER'::text) AND (user_id IS NOT NULL) AND (department_id IS NULL)) OR (((member_type)::text = 'DEPARTMENT'::text) AND (department_id IS NOT NULL) AND (user_id IS NULL))))
);


--
-- Name: TABLE tb_groupware_workspace_member; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_groupware_workspace_member IS '협업방 권한 그룹 구성원(사용자 또는 부서 직속 소속)';


--
-- Name: COLUMN tb_groupware_workspace_member.member_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_member.member_type IS 'USER: user_id 사용, DEPARTMENT: department_id 사용';


--
-- Name: tb_groupware_workspace_member_member_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_groupware_workspace_member ALTER COLUMN member_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_groupware_workspace_member_member_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_groupware_workspace_post; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_groupware_workspace_post (
    post_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    room_id bigint NOT NULL,
    column_id bigint,
    title character varying(200) NOT NULL,
    contents_html text,
    writer_id character varying(100) NOT NULL,
    writer_name character varying(150),
    last_modified_by character varying(100),
    last_modified_by_name character varying(150),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    doc_no character varying(30)
);


--
-- Name: TABLE tb_groupware_workspace_post; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_groupware_workspace_post IS '협업방 글(칸반 카드). 댓글은 tb_common_comment(owner_type WORKSPACE), 첨부는 tb_common_file(WORKSPACE, 댓글 첨부 WORKSPACE_COMMENT)';


--
-- Name: COLUMN tb_groupware_workspace_post.column_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_post.column_id IS '칸반 컬럼. 컬럼 없는 방은 NULL';


--
-- Name: COLUMN tb_groupware_workspace_post.writer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_post.writer_id IS '작성자 로그인 코드(tb_login_account.login_code)';


--
-- Name: COLUMN tb_groupware_workspace_post.doc_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_post.doc_no IS '문서번호(WS-YYYYMMDD-NNNN). 한 번 부여하면 바꾸지 않는다';


--
-- Name: tb_groupware_workspace_post_post_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_groupware_workspace_post ALTER COLUMN post_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_groupware_workspace_post_post_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_groupware_workspace_room; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_groupware_workspace_room (
    room_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    room_nm character varying(100) NOT NULL,
    default_view character varying(10) DEFAULT 'feed'::character varying NOT NULL,
    created_by character varying(100) NOT NULL,
    created_by_name character varying(150),
    last_modified_by character varying(100),
    last_modified_by_name character varying(150),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_gw_workspace_room_view CHECK (((default_view)::text = ANY ((ARRAY['kanban'::character varying, 'feed'::character varying, 'list'::character varying, 'file'::character varying])::text[])))
);


--
-- Name: TABLE tb_groupware_workspace_room; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_groupware_workspace_room IS '그룹웨어 협업공간 협업방';


--
-- Name: COLUMN tb_groupware_workspace_room.default_view; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_groupware_workspace_room.default_view IS '기본 보기(kanban/feed/list/file). 컬럼이 없으면 feed';


--
-- Name: tb_groupware_workspace_room_room_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_groupware_workspace_room ALTER COLUMN room_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_groupware_workspace_room_room_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_hr_order_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_hr_order_dt (
    order_dt_id bigint NOT NULL,
    order_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    user_id bigint NOT NULL,
    field_code character varying(30) NOT NULL,
    pre_value character varying(100),
    pre_name character varying(200),
    post_value character varying(100),
    post_name character varying(200),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: TABLE tb_hr_order_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_hr_order_dt IS '인사명령 이력 상세(사원별 변경항목의 명령 전/후 값)';


--
-- Name: COLUMN tb_hr_order_dt.field_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_hr_order_dt.field_code IS '변경항목: DEPARTMENT·POSITION·LEVEL·EMPLOYMENT_TYPE·JOIN_DT·RETIRE_DT·SUSPEND_DT·BACK_DT';


--
-- Name: tb_hr_order_dt_order_dt_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_hr_order_dt_order_dt_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_hr_order_dt_order_dt_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_hr_order_dt_order_dt_id_seq OWNED BY public.tb_hr_order_dt.order_dt_id;


--
-- Name: tb_hr_order_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_hr_order_hd (
    order_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    order_dt date NOT NULL,
    order_type character varying(30) NOT NULL,
    order_source character varying(10) NOT NULL,
    remark character varying(500),
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_tb_hr_order_hd_source CHECK (((order_source)::text = ANY ((ARRAY['ORDER'::character varying, 'DIRECT'::character varying, 'JOIN'::character varying])::text[])))
);


--
-- Name: TABLE tb_hr_order_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_hr_order_hd IS '인사명령 이력 헤더(명령 1건). 추가만 하고 수정·삭제하지 않는다';


--
-- Name: COLUMN tb_hr_order_hd.order_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_hr_order_hd.order_dt IS '명령일(기록용, 오늘 이하)';


--
-- Name: COLUMN tb_hr_order_hd.order_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_hr_order_hd.order_type IS '명령 유형: TRANSFER·PROMOTION·GRADE_UP·EMPLOYMENT_TYPE_CHANGE·LEAVE·RETURN·RETIRE·JOIN·DIRECT_EDIT';


--
-- Name: COLUMN tb_hr_order_hd.order_source; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_hr_order_hd.order_source IS '출처: ORDER(인사명령 처리)·DIRECT(사원관리 직접 수정)·JOIN(신규 등록)';


--
-- Name: tb_hr_order_hd_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_hr_order_hd_order_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_hr_order_hd_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_hr_order_hd_order_id_seq OWNED BY public.tb_hr_order_hd.order_id;


--
-- Name: tb_id_sequence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_id_sequence (
    generator_key character varying(100) NOT NULL,
    scope_key_1 character varying(100) NOT NULL,
    scope_key_2 character varying(100) DEFAULT ''::character varying NOT NULL,
    last_issued_value bigint DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_id_sequence_last_issued_value CHECK ((last_issued_value >= 0))
);


--
-- Name: tb_item_default_supplier; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_item_default_supplier (
    default_supplier_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    material_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone
);


--
-- Name: TABLE tb_item_default_supplier; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_item_default_supplier IS '품목 기본 거래처(매입). 품목당 1행, 가격은 tb_item_partner_price에 있다';


--
-- Name: COLUMN tb_item_default_supplier.customer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_default_supplier.customer_id IS '기본 거래처. 그 품목에 사용 중 매입 단가가 있는 거래처여야 한다(서비스가 검증)';


--
-- Name: COLUMN tb_item_default_supplier.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_default_supplier.created_by IS '등록자. 초기 이전 데이터는 migration';


--
-- Name: tb_item_default_supplier_default_supplier_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_item_default_supplier_default_supplier_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_item_default_supplier_default_supplier_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_item_default_supplier_default_supplier_id_seq OWNED BY public.tb_item_default_supplier.default_supplier_id;


--
-- Name: tb_item_partner_price; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_item_partner_price (
    price_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    material_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    trade_type character varying(10) NOT NULL,
    unit_price numeric(15,2),
    currency character varying(10),
    start_dt date NOT NULL,
    end_dt date,
    moq numeric(15,2),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(10),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(10),
    updated_at timestamp without time zone,
    tax_type character varying(30) DEFAULT 'TAXABLE'::character varying NOT NULL,
    vat_included_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    foreign_unit_price numeric(15,2),
    order_type character varying(50),
    CONSTRAINT ck_tb_item_partner_price_any_price CHECK (((unit_price IS NOT NULL) OR (foreign_unit_price IS NOT NULL))),
    CONSTRAINT ck_tb_item_partner_price_date_range CHECK (((end_dt IS NULL) OR (end_dt >= start_dt))),
    CONSTRAINT ck_tb_item_partner_price_foreign_unit_price CHECK (((foreign_unit_price IS NULL) OR (foreign_unit_price >= (0)::numeric))),
    CONSTRAINT ck_tb_item_partner_price_moq CHECK (((moq IS NULL) OR (moq >= (0)::numeric))),
    CONSTRAINT ck_tb_item_partner_price_trade_type CHECK (((trade_type)::text = ANY ((ARRAY['매입'::character varying, '매출'::character varying])::text[]))),
    CONSTRAINT ck_tb_item_partner_price_unit_price CHECK ((unit_price >= (0)::numeric)),
    CONSTRAINT ck_tb_item_partner_price_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_tb_item_partner_price_vat_included_at CHECK ((vat_included_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_item_partner_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_item_partner_price IS '테넌트별 품목·거래처 단가';


--
-- Name: COLUMN tb_item_partner_price.price_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.price_id IS '단가 내부 ID(PK)';


--
-- Name: COLUMN tb_item_partner_price.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.tenant_id IS '소속 테넌트 ID(FK)';


--
-- Name: COLUMN tb_item_partner_price.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.material_id IS '품목 내부 ID(FK)';


--
-- Name: COLUMN tb_item_partner_price.customer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.customer_id IS '거래처 ID(필수). 매입은 구매처, 매출은 수주처. 거래처 없는 공통단가는 20261123_002에서 폐지';


--
-- Name: COLUMN tb_item_partner_price.trade_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.trade_type IS '거래구분(매입/매출)';


--
-- Name: COLUMN tb_item_partner_price.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.unit_price IS '원화단가. 외화단가만 관리하면 NULL(원화·외화 중 하나 이상 필수)';


--
-- Name: COLUMN tb_item_partner_price.currency; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.currency IS '외화단가의 통화(공통코드 CURRENCY). 외화단가가 없으면 NULL';


--
-- Name: COLUMN tb_item_partner_price.start_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.start_dt IS '단가 적용 시작일';


--
-- Name: COLUMN tb_item_partner_price.end_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.end_dt IS '단가 적용 종료일(NULL이면 종료일 없음)';


--
-- Name: COLUMN tb_item_partner_price.moq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.moq IS '최소주문수량';


--
-- Name: COLUMN tb_item_partner_price.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.use_at IS '사용여부(Y/N)';


--
-- Name: COLUMN tb_item_partner_price.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.created_by IS '등록자 ID';


--
-- Name: COLUMN tb_item_partner_price.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.created_at IS '등록일시';


--
-- Name: COLUMN tb_item_partner_price.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.updated_by IS '수정자 ID';


--
-- Name: COLUMN tb_item_partner_price.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.updated_at IS '수정일시';


--
-- Name: COLUMN tb_item_partner_price.tax_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.tax_type IS '부가세구분(공통코드 PURCHASE_TAX_TYPE)';


--
-- Name: COLUMN tb_item_partner_price.vat_included_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.vat_included_at IS '부가세 포함 여부 Y/N';


--
-- Name: COLUMN tb_item_partner_price.foreign_unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.foreign_unit_price IS '외화단가(선택). 통화는 currency';


--
-- Name: COLUMN tb_item_partner_price.order_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_item_partner_price.order_type IS '발주구분(공통코드 PURCHASE_ORDER_TYPE 코드값). 매입 행에서만 사용, 비워도 됨';


--
-- Name: tb_item_partner_price_price_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_item_partner_price_price_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_item_partner_price_price_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_item_partner_price_price_id_seq OWNED BY public.tb_item_partner_price.price_id;


--
-- Name: tb_login_account; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_login_account (
    login_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    login_code character varying(100) NOT NULL,
    password_hash character varying(255) NOT NULL,
    profile_image text,
    stamp_image text,
    login_attempt_count integer DEFAULT 0,
    locked_at timestamp without time zone,
    password_changed_at timestamp without time zone,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    password_change_required character(1) DEFAULT 'N'::bpchar NOT NULL,
    updated_by bigint,
    CONSTRAINT ck_login_account_pwd_change_required CHECK ((password_change_required = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: COLUMN tb_login_account.password_change_required; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_login_account.password_change_required IS '최초 로그인 시 비밀번호 변경 강제 여부(Y이면 변경 전까지 비밀번호 변경 외 API 사용 불가). 관리자 초기화·사원등록 계정 발급이 Y로 설정';


--
-- Name: COLUMN tb_login_account.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_login_account.updated_by IS '관리자 처리(허용/미허용·초기화·잠금 해제·역할 변경)를 한 사용자(tb_user.user_id)';


--
-- Name: tb_login_account_login_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_login_account ALTER COLUMN login_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_login_account_login_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_login_account_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_login_account_role (
    login_account_role_id bigint NOT NULL,
    login_id bigint NOT NULL,
    role_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: tb_login_account_role_login_account_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_login_account_role ALTER COLUMN login_account_role_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_login_account_role_login_account_role_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_material_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_material_images (
    image_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    material_id bigint NOT NULL,
    file_name character varying(200) NOT NULL,
    content_type character varying(30) NOT NULL,
    file_size integer NOT NULL,
    sort_seq integer DEFAULT 0 NOT NULL,
    image_data bytea NOT NULL,
    created_by character varying(10),
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_by character varying(10),
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_tb_material_images_content_type CHECK (((content_type)::text = ANY ((ARRAY['image/png'::character varying, 'image/jpeg'::character varying, 'image/webp'::character varying])::text[]))),
    CONSTRAINT ck_tb_material_images_file_size CHECK (((file_size > 0) AND (file_size <= 3145728)))
);
ALTER TABLE ONLY public.tb_material_images ALTER COLUMN image_data SET STORAGE EXTERNAL;


--
-- Name: TABLE tb_material_images; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_material_images IS '품목 이미지(품목당 여러 장, 최대 5장·장당 3MB는 서버가 검증)';


--
-- Name: COLUMN tb_material_images.image_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.image_id IS '이미지 ID';


--
-- Name: COLUMN tb_material_images.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_material_images.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.material_id IS '품목 ID(tb_material_info)';


--
-- Name: COLUMN tb_material_images.file_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.file_name IS '원본 파일명(경로 제거, 200자)';


--
-- Name: COLUMN tb_material_images.content_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.content_type IS '이미지 형식 image/png, image/jpeg, image/webp';


--
-- Name: COLUMN tb_material_images.file_size; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.file_size IS '이미지 크기(바이트, 1 이상 3145728 이하)';


--
-- Name: COLUMN tb_material_images.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.sort_seq IS '표시 순서(등록 시 현재 최대+1)';


--
-- Name: COLUMN tb_material_images.image_data; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.image_data IS '이미지 내용(바이너리)';


--
-- Name: COLUMN tb_material_images.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.created_by IS '등록자 사용자 ID 문자열';


--
-- Name: COLUMN tb_material_images.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.created_at IS '등록일시';


--
-- Name: COLUMN tb_material_images.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.updated_by IS '수정자 사용자 ID 문자열';


--
-- Name: COLUMN tb_material_images.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_images.updated_at IS '수정일시';


--
-- Name: tb_material_images_image_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_material_images_image_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_material_images_image_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_material_images_image_id_seq OWNED BY public.tb_material_images.image_id;


--
-- Name: tb_material_info; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_material_info (
    material_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    material_code character varying(20) NOT NULL,
    material_name character varying(200) NOT NULL,
    material_eng_name character varying(200),
    material_model_name character varying(200),
    material_spec character varying(100),
    material_weight numeric(19,6),
    unit character varying(6),
    material_type_code character varying(14) NOT NULL,
    customer_code character varying(10),
    safe_invoice double precision,
    accounting_code character varying(7),
    warehouse_code character varying(10),
    drawing character varying(10),
    etc character varying(100),
    part_no character varying(30),
    manufactory character varying(100),
    deleted_at timestamp without time zone,
    mat_cata_type character varying(10) DEFAULT ''::character varying NOT NULL,
    location character varying(1000),
    material_spec2 character varying(100),
    item_type character varying(10),
    search_item_name character varying(200),
    material_quality character varying(6),
    item_barcode character varying(20),
    material_no character varying(20),
    delete_status character varying(10) DEFAULT 'N'::character varying NOT NULL,
    created_by character varying(10),
    created_at timestamp without time zone,
    updated_by character varying(10),
    updated_at timestamp without time zone,
    material_kind character varying(50),
    store_method character varying(50),
    expiryed_status character varying(10) DEFAULT 'NONE'::character varying NOT NULL,
    expiryed_count integer,
    kfda_report_no character varying(20),
    item_cls_id bigint,
    inspect_type character varying(10) DEFAULT 'N'::character varying,
    lot_management_at character varying(10) DEFAULT 'N'::character varying,
    parent_material_id bigint,
    use_at character varying(1) DEFAULT 'Y'::character varying NOT NULL,
    pkg_weight numeric(19,6),
    pkg_qty numeric(19,6),
    parent_at character varying(1) DEFAULT 'N'::character varying NOT NULL,
    material_division_code character varying(10),
    plate_qty numeric,
    box_type_code character varying(10),
    legacy_inner_qty integer,
    CONSTRAINT ck_tb_material_info_expiryed_count CHECK (((expiryed_count IS NULL) OR (expiryed_count > 0))),
    CONSTRAINT ck_tb_material_info_expiryed_pair CHECK (((((expiryed_status)::text = 'NONE'::text) AND (expiryed_count IS NULL)) OR (((expiryed_status)::text = ANY ((ARRAY['DAY'::character varying, 'MONTH'::character varying, 'YEAR'::character varying])::text[])) AND (expiryed_count > 0)))),
    CONSTRAINT ck_tb_material_info_expiryed_status CHECK (((expiryed_status)::text = ANY ((ARRAY['NONE'::character varying, 'DAY'::character varying, 'MONTH'::character varying, 'YEAR'::character varying])::text[]))),
    CONSTRAINT ck_tb_material_info_parent_at CHECK (((parent_at)::text = ANY ((ARRAY['Y'::character varying, 'N'::character varying])::text[]))),
    CONSTRAINT ck_tb_material_info_parent_not_self CHECK (((parent_material_id IS NULL) OR (parent_material_id <> material_id))),
    CONSTRAINT ck_tb_material_info_use_at CHECK (((use_at)::text = ANY ((ARRAY['Y'::character varying, 'N'::character varying])::text[]))),
    CONSTRAINT ck_tb_material_info_weights_nonneg CHECK ((((material_weight IS NULL) OR (material_weight >= (0)::numeric)) AND ((pkg_weight IS NULL) OR (pkg_weight >= (0)::numeric)) AND ((pkg_qty IS NULL) OR (pkg_qty >= (0)::numeric))))
);


--
-- Name: TABLE tb_material_info; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_material_info IS '품목 정보';


--
-- Name: COLUMN tb_material_info.material_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_code IS '품목코드';


--
-- Name: COLUMN tb_material_info.material_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_name IS '품목명';


--
-- Name: COLUMN tb_material_info.material_eng_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_eng_name IS '품목영문명';


--
-- Name: COLUMN tb_material_info.material_model_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_model_name IS '품목모델명';


--
-- Name: COLUMN tb_material_info.material_spec; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_spec IS '품목규격';


--
-- Name: COLUMN tb_material_info.material_weight; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_weight IS '단위중량: 낱개(EA) 1개의 무게(기본단위당). 소수 허용(numeric 19,6), 소수 자릿수는 소수점 정책이 정한다';


--
-- Name: COLUMN tb_material_info.unit; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.unit IS '단위';


--
-- Name: COLUMN tb_material_info.material_type_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_type_code IS '품목계정코드';


--
-- Name: COLUMN tb_material_info.customer_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.customer_code IS '제조사';


--
-- Name: COLUMN tb_material_info.safe_invoice; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.safe_invoice IS '안전재고';


--
-- Name: COLUMN tb_material_info.accounting_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.accounting_code IS '회계코드';


--
-- Name: COLUMN tb_material_info.warehouse_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.warehouse_code IS '창고코드';


--
-- Name: COLUMN tb_material_info.drawing; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.drawing IS '도면번호';


--
-- Name: COLUMN tb_material_info.etc; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.etc IS '비고';


--
-- Name: COLUMN tb_material_info.part_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.part_no IS 'Part No';


--
-- Name: COLUMN tb_material_info.manufactory; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.manufactory IS '제조';


--
-- Name: COLUMN tb_material_info.deleted_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.deleted_at IS '삭제일자';


--
-- Name: COLUMN tb_material_info.mat_cata_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.mat_cata_type IS '품목분류';


--
-- Name: COLUMN tb_material_info.location; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.location IS '위치정보';


--
-- Name: COLUMN tb_material_info.material_spec2; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_spec2 IS '품목규격2';


--
-- Name: COLUMN tb_material_info.item_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.item_type IS '품목계정(제품/상품/원재료/부재료/소모품)';


--
-- Name: COLUMN tb_material_info.search_item_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.search_item_name IS '통합검색명칭';


--
-- Name: COLUMN tb_material_info.material_quality; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_quality IS '품목재질';


--
-- Name: COLUMN tb_material_info.item_barcode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.item_barcode IS '품목바코드';


--
-- Name: COLUMN tb_material_info.material_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_no IS '품목번호';


--
-- Name: COLUMN tb_material_info.delete_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.delete_status IS '삭제여부';


--
-- Name: COLUMN tb_material_info.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.created_by IS '등록자';


--
-- Name: COLUMN tb_material_info.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.created_at IS '등록일시';


--
-- Name: COLUMN tb_material_info.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.updated_by IS '수정자';


--
-- Name: COLUMN tb_material_info.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.updated_at IS '수정일시';


--
-- Name: COLUMN tb_material_info.material_kind; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_kind IS '품목유형(공통코드 MATERIAL_TYPE)';


--
-- Name: COLUMN tb_material_info.store_method; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.store_method IS '보관방법(공통코드 STORE_METHOD)';


--
-- Name: COLUMN tb_material_info.expiryed_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.expiryed_status IS '소비기한기준(공통코드 EXPIRY_STATUS: NONE/DAY/MONTH/YEAR)';


--
-- Name: COLUMN tb_material_info.expiryed_count; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.expiryed_count IS '소비기한계산숫자';


--
-- Name: COLUMN tb_material_info.kfda_report_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.kfda_report_no IS '품목보고번호';


--
-- Name: COLUMN tb_material_info.item_cls_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.item_cls_id IS '품목 소분류 내부 ID(FK)';


--
-- Name: COLUMN tb_material_info.inspect_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.inspect_type IS '검사대상여부';


--
-- Name: COLUMN tb_material_info.lot_management_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.lot_management_at IS 'LOT관리여부';


--
-- Name: COLUMN tb_material_info.parent_material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.parent_material_id IS '상위 품목 ID(같은 테넌트의 tb_material_info.material_id). NULL이면 독립 품목 또는 상위 품목. 2단계까지, 등록 후 변경하지 않는다';


--
-- Name: COLUMN tb_material_info.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.use_at IS '사용 여부 Y/N. N이면 단종·미사용 품목. 사용 중인 하위 품목이 있는 상위 품목은 N으로 바꿀 수 없다';


--
-- Name: COLUMN tb_material_info.pkg_weight; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.pkg_weight IS 'PKG중량: 한 포장(BOX)의 무게. PKG수량 × 단위중량';


--
-- Name: COLUMN tb_material_info.pkg_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.pkg_qty IS 'PKG수량: 한 포장(BOX)에 든 낱개(EA) 수. PKG중량 ÷ 단위중량';


--
-- Name: COLUMN tb_material_info.parent_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.parent_at IS '상위 품목 여부 Y/N. 하위 품목이 한 번이라도 지정된 상위 품목은 Y(반제품만 가능). 서버가 하위 품목 등록 시 자동으로 갱신한다';


--
-- Name: COLUMN tb_material_info.material_division_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.material_division_code IS '품목구분(공통코드 MATERIAL_DIVISION: GROUP=품군/SPEC=품규/SET=셋트/ETC=기타). 품목계정=SEMI이면 GROUP·ETC만, PRODUCT이면 SPEC·SET·ETC만 허용';


--
-- Name: COLUMN tb_material_info.plate_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.plate_qty IS '판당수량(제품 1판에 구성되는 수량). 소수 2자리, 생산 공정 참고용';


--
-- Name: COLUMN tb_material_info.box_type_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.box_type_code IS '박스종류. 공통코드 BOX_TYPE';


--
-- Name: COLUMN tb_material_info.legacy_inner_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_info.legacy_inner_qty IS '내입수량(구). 레거시 참고용 정수, 계산식과 무관';


--
-- Name: tb_material_info_material_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_material_info_material_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_material_info_material_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_material_info_material_id_seq OWNED BY public.tb_material_info.material_id;


--
-- Name: tb_material_lot; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_material_lot (
    lot_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    material_id bigint NOT NULL,
    lot_no character varying(50) NOT NULL,
    manufacture_dt date,
    expire_dt date,
    receipt_dt date,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_material_lot_expire CHECK (((manufacture_dt IS NULL) OR (expire_dt IS NULL) OR (expire_dt >= manufacture_dt))),
    CONSTRAINT ck_material_lot_no CHECK ((((lot_no)::text <> ''::text) AND ((lot_no)::text = btrim((lot_no)::text)))),
    CONSTRAINT ck_material_lot_use CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_material_lot; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_material_lot IS '품목별 LOT 마스터(제조일·유효기간·최초 입고일 관리)';


--
-- Name: COLUMN tb_material_lot.lot_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.lot_id IS 'LOT 내부 식별자(PK, 자동 부여)';


--
-- Name: COLUMN tb_material_lot.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.tenant_id IS '테넌트 ID. LOT 참조는 tenant_id와 lot_id를 함께 사용';


--
-- Name: COLUMN tb_material_lot.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.material_id IS '품목 내부 ID. tenant_id와 함께 품목 마스터 참조';


--
-- Name: COLUMN tb_material_lot.lot_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.lot_no IS '테넌트 내 고유 LOT번호. 관리품목(lot_management_at=Y)은 품목계정 약어+입고년4+월1(1~9,A~C)+일1(1~9,A~V)+36진수 순번4(0001~ZZZZ, 약어+입고일 단위), 미관리 품목은 X+품목코드(품목당 1회 생성)';


--
-- Name: COLUMN tb_material_lot.manufacture_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.manufacture_dt IS 'LOT 제조일. LOT 미사용 고정번호는 여러 제조분이 섞일 수 있으므로 NULL로 두고 업무 행의 실제 날짜를 사용';


--
-- Name: COLUMN tb_material_lot.expire_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.expire_dt IS 'LOT 유효기간 종료일(소비기한). 제조일이 있으면 제조일 이상. 미사용 고정번호의 실제 기한은 업무 행에서 관리';


--
-- Name: COLUMN tb_material_lot.receipt_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.receipt_dt IS '최초 유효 입고일. 채번/예약만 한 LOT는 NULL. 개별 입고일은 입고 원본에 보존';


--
-- Name: COLUMN tb_material_lot.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.use_at IS '사용 여부(Y/N). 미사용은 삭제가 아니며 과거 LOT 참조와 이력을 보존';


--
-- Name: COLUMN tb_material_lot.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.remark IS 'LOT 비고';


--
-- Name: COLUMN tb_material_lot.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.created_by IS '등록자 로그인 ID. 입고 업무 테이블과 같은 varchar(100) 사용';


--
-- Name: COLUMN tb_material_lot.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.created_at IS '등록일시. LOT 채번/예약 시점이며 최초 입고일과 구분';


--
-- Name: COLUMN tb_material_lot.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.updated_by IS '최종 수정자 로그인 ID';


--
-- Name: COLUMN tb_material_lot.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_material_lot.updated_at IS '최종 수정일시. 업무 Service/SP가 수정 시 설정';


--
-- Name: tb_material_lot_lot_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_material_lot_lot_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_material_lot_lot_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_material_lot_lot_id_seq OWNED BY public.tb_material_lot.lot_id;


--
-- Name: tb_menu; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_menu (
    menu_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    module_id bigint NOT NULL,
    parent_menu_id bigint,
    menu_code character varying(50) NOT NULL,
    menu_nm character varying(100) NOT NULL,
    menu_url character varying(200),
    icon_nm character varying(50),
    sort_order integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    menu_dc character varying(500),
    platform_only_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    CONSTRAINT ck_menu_platform_only_at CHECK ((platform_only_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: tb_menu_menu_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_menu ALTER COLUMN menu_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_menu_menu_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_menu_permission; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_menu_permission (
    menu_id bigint NOT NULL,
    permission_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: tb_module; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_module (
    module_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    module_code character varying(50) NOT NULL,
    module_nm character varying(100) NOT NULL,
    icon_nm character varying(50),
    module_url character varying(200),
    sort_order integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    platform_only_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    CONSTRAINT ck_module_platform_only_at CHECK ((platform_only_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: COLUMN tb_module.platform_only_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_module.platform_only_at IS 'PLATFORM_ADMIN 전용 모듈 여부(Y/N). Y이면 테넌트 관리자는 보기·수정·권한 부여를 할 수 없다';


--
-- Name: tb_module_module_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_module ALTER COLUMN module_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_module_module_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_notice_popup_dismissal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_notice_popup_dismissal (
    tenant_id bigint NOT NULL,
    post_id bigint NOT NULL,
    login_id bigint NOT NULL,
    dismissed_on date NOT NULL
);


--
-- Name: tb_notification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_notification (
    notification_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    recipient_user_id bigint NOT NULL,
    event_type character varying(40) NOT NULL,
    source_type character varying(30) NOT NULL,
    source_id bigint NOT NULL,
    title character varying(200) NOT NULL,
    summary character varying(500) NOT NULL,
    read_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    archived_at timestamp without time zone,
    CONSTRAINT chk_notification_event_source CHECK (((((event_type)::text = 'APPROVAL_COMMENT_MENTION'::text) AND ((source_type)::text = 'APPROVAL_COMMENT'::text)) OR (((event_type)::text = 'DIRECT_MESSAGE_RECEIVED'::text) AND ((source_type)::text = 'DIRECT_MESSAGE'::text)) OR (((event_type)::text = 'APPROVAL_WORKFLOW'::text) AND ((source_type)::text = 'APPROVAL_STATUS_EVENT'::text)) OR (((event_type)::text = 'WORKSPACE_COMMENT_MENTION'::text) AND ((source_type)::text = 'WORKSPACE_COMMENT'::text)) OR (((event_type)::text = 'SALES_COMMENT_MENTION'::text) AND ((source_type)::text = 'SALES_COMMENT'::text)) OR (((event_type)::text = 'SCHEDULE_SHARED'::text) AND ((source_type)::text = 'SCHEDULE'::text)))),
    CONSTRAINT chk_notification_summary CHECK ((length(btrim((summary)::text)) > 0)),
    CONSTRAINT chk_notification_title CHECK ((length(btrim((title)::text)) > 0))
);


--
-- Name: tb_notification_notification_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_notification_notification_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_notification_notification_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_notification_notification_id_seq OWNED BY public.tb_notification.notification_id;


--
-- Name: tb_permission; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_permission (
    permission_id bigint NOT NULL,
    permission_code character varying(50) NOT NULL,
    permission_nm character varying(100) NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    platform_only_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    CONSTRAINT ck_permission_platform_only_at CHECK ((platform_only_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: COLUMN tb_permission.platform_only_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_permission.platform_only_at IS 'PLATFORM_ADMIN 전용 권한 코드 여부(Y/N). Y이면 테넌트 관리자는 보기·수정·권한 부여를 할 수 없다';


--
-- Name: tb_permission_permission_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_permission_permission_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_permission_permission_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_permission_permission_id_seq OWNED BY public.tb_permission.permission_id;


--
-- Name: tb_process; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_process (
    process_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    name character varying(100) NOT NULL,
    description character varying(255),
    image text,
    inactive boolean DEFAULT false NOT NULL,
    production_outsource boolean DEFAULT false NOT NULL,
    purchase_outsource boolean DEFAULT false NOT NULL,
    inspection boolean DEFAULT false NOT NULL,
    packing boolean DEFAULT false NOT NULL,
    stock_management boolean DEFAULT false NOT NULL,
    previous_stock_out boolean DEFAULT false NOT NULL,
    final_process boolean DEFAULT false NOT NULL,
    planned_equipment boolean DEFAULT false NOT NULL,
    actual_equipment_required boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT tb_process_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0))
);


--
-- Name: TABLE tb_process; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_process IS '테넌트별 공정 마스터. 작업장 연결은 tb_process_group_process';


--
-- Name: tb_process_defect_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_process_defect_item (
    map_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    process_id bigint NOT NULL,
    defect_item_id bigint NOT NULL,
    sort_seq integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint,
    updated_by bigint
);


--
-- Name: TABLE tb_process_defect_item; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_process_defect_item IS '공정(tb_process)-불량항목(tb_defect_item) 연결';


--
-- Name: COLUMN tb_process_defect_item.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_defect_item.sort_seq IS '공정 안 표시 순서';


--
-- Name: tb_process_defect_item_map_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_process_defect_item ALTER COLUMN map_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_process_defect_item_map_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_process_group; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_process_group (
    group_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    name character varying(100) NOT NULL,
    description character varying(255),
    inactive boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT tb_process_group_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0))
);


--
-- Name: TABLE tb_process_group; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_process_group IS '테넌트별 작업장(구 공정그룹)';


--
-- Name: tb_process_group_group_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_process_group ALTER COLUMN group_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_process_group_group_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_process_group_process; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_process_group_process (
    map_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    group_id bigint NOT NULL,
    process_id bigint NOT NULL,
    sort_seq integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: TABLE tb_process_group_process; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_process_group_process IS '작업장(공정그룹)-공정 연결. 공정 마스터를 여러 작업장에서 재사용한다';


--
-- Name: COLUMN tb_process_group_process.group_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_group_process.group_id IS '작업장(tb_process_group) ID';


--
-- Name: COLUMN tb_process_group_process.process_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_group_process.process_id IS '공정 마스터(tb_process) ID';


--
-- Name: COLUMN tb_process_group_process.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_group_process.sort_seq IS '작업장 안 표시 순서';


--
-- Name: tb_process_group_process_map_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_process_group_process ALTER COLUMN map_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_process_group_process_map_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_process_group_worker; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_process_group_worker (
    map_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    group_id bigint NOT NULL,
    user_id bigint NOT NULL,
    team_leader boolean DEFAULT false NOT NULL,
    sort_seq integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by bigint,
    updated_by bigint
);


--
-- Name: TABLE tb_process_group_worker; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_process_group_worker IS '작업장(tb_process_group)별 소속 작업자(tb_user) 등록. team_leader는 조장 표시, 한 작업장에 여러 명 가능';


--
-- Name: COLUMN tb_process_group_worker.group_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_group_worker.group_id IS '작업장(tb_process_group) ID';


--
-- Name: COLUMN tb_process_group_worker.user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_group_worker.user_id IS '작업자(tb_user) ID';


--
-- Name: COLUMN tb_process_group_worker.team_leader; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_group_worker.team_leader IS '조장 여부(제한 없음)';


--
-- Name: COLUMN tb_process_group_worker.sort_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_process_group_worker.sort_seq IS '작업장 안 표시 순서';


--
-- Name: tb_process_group_worker_map_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_process_group_worker ALTER COLUMN map_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_process_group_worker_map_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_process_process_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_process ALTER COLUMN process_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_process_process_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_production_batch_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_production_batch_dt (
    production_batch_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    batch_no character varying(30) NOT NULL,
    production_dt date NOT NULL,
    group_material_id bigint NOT NULL,
    batch_seq integer NOT NULL,
    batch_qty numeric(19,4) CONSTRAINT tb_production_batch_dt_plate_count_not_null NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    cancel_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    qty_basis character varying(10) NOT NULL,
    qty_unit character varying(10),
    weighing_dt date NOT NULL,
    CONSTRAINT ck_production_batch_dt_batch_seq CHECK ((batch_seq > 0)),
    CONSTRAINT ck_production_batch_dt_plate_count CHECK ((batch_qty > (0)::numeric)),
    CONSTRAINT ck_production_batch_dt_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT tb_production_batch_dt_cancel_at_chk CHECK ((cancel_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT tb_production_batch_dt_qty_basis_chk CHECK (((qty_basis)::text = ANY ((ARRAY['PLATE'::character varying, 'COUNT'::character varying, 'WEIGHT'::character varying])::text[]))),
    CONSTRAINT tb_production_batch_dt_weighing_dt_chk CHECK ((weighing_dt <= production_dt))
);


--
-- Name: TABLE tb_production_batch_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_production_batch_dt IS '생산지시 배합(공정)계획/배치(품군=반제품, 판 단위). 행마다 독립 문서번호(PB)';


--
-- Name: COLUMN tb_production_batch_dt.production_batch_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.production_batch_id IS '배치 ID(PK)';


--
-- Name: COLUMN tb_production_batch_dt.batch_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.batch_no IS '문서번호 PB-YYYYMMDD-NNNN';


--
-- Name: COLUMN tb_production_batch_dt.production_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.production_dt IS '생산일자';


--
-- Name: COLUMN tb_production_batch_dt.group_material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.group_material_id IS '품군(반제품) ID';


--
-- Name: COLUMN tb_production_batch_dt.batch_seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.batch_seq IS '같은 생성 작업에서 나온 배치 순번(표시용, 1부터)';


--
-- Name: COLUMN tb_production_batch_dt.batch_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.batch_qty IS '이 배치의 판수';


--
-- Name: COLUMN tb_production_batch_dt.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.use_at IS 'Y 정상 / N 취소(취소 시 링크·소요량도 함께 정리)';


--
-- Name: COLUMN tb_production_batch_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_production_batch_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_production_batch_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.updated_by IS '최종 수정자 로그인 ID';


--
-- Name: COLUMN tb_production_batch_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_dt.updated_at IS '최종 수정일시';


--
-- Name: tb_production_batch_dt_production_batch_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_production_batch_dt_production_batch_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_production_batch_dt_production_batch_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_production_batch_dt_production_batch_id_seq OWNED BY public.tb_production_batch_dt.production_batch_id;


--
-- Name: tb_production_batch_material_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_production_batch_material_dt (
    production_batch_material_id bigint CONSTRAINT tb_production_batch_materia_production_batch_material__not_null NOT NULL,
    tenant_id bigint NOT NULL,
    production_batch_id bigint NOT NULL,
    material_id bigint NOT NULL,
    bom_type character varying(20) DEFAULT ''::character varying NOT NULL,
    content_percent numeric(10,4) DEFAULT 0 NOT NULL,
    content_weight numeric(19,4) NOT NULL,
    planned_qty numeric(19,4) NOT NULL,
    unit character varying(20) DEFAULT ''::character varying NOT NULL,
    input_order character varying(10),
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_production_batch_material_dt_content_weight CHECK ((content_weight > (0)::numeric)),
    CONSTRAINT ck_production_batch_material_dt_planned_qty CHECK ((planned_qty >= (0)::numeric))
);


--
-- Name: TABLE tb_production_batch_material_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_production_batch_material_dt IS '원자재 계량계획(배치 기준). 작업표준서 formula_dt 스냅샷, planned_qty = content_weight × 배치 판수';


--
-- Name: COLUMN tb_production_batch_material_dt.production_batch_material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.production_batch_material_id IS '원자재 계획 ID(PK)';


--
-- Name: COLUMN tb_production_batch_material_dt.production_batch_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.production_batch_id IS '배치 ID';


--
-- Name: COLUMN tb_production_batch_material_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.material_id IS '원자재 ID(작업표준서 formula_dt.material_id 복사)';


--
-- Name: COLUMN tb_production_batch_material_dt.bom_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.bom_type IS '작업표준서 bom_type 값 복사(예: PURCHASE, SEMI)';


--
-- Name: COLUMN tb_production_batch_material_dt.content_percent; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.content_percent IS '작업표준서 content_percent(함량%) 값 복사, 참고용 표시';


--
-- Name: COLUMN tb_production_batch_material_dt.content_weight; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.content_weight IS '작업표준서 content_weight(1판 기준 중량) 값 복사';


--
-- Name: COLUMN tb_production_batch_material_dt.planned_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.planned_qty IS '계획소요량 = content_weight × 배치 판수(저장 시점 스냅샷)';


--
-- Name: COLUMN tb_production_batch_material_dt.unit; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.unit IS '작업표준서 formula_dt.unit 값 복사';


--
-- Name: COLUMN tb_production_batch_material_dt.input_order; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.input_order IS '작업표준서 투입순서 값 복사(표시용)';


--
-- Name: COLUMN tb_production_batch_material_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_production_batch_material_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_production_batch_material_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.updated_by IS '최종 수정자 로그인 ID';


--
-- Name: COLUMN tb_production_batch_material_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_batch_material_dt.updated_at IS '최종 수정일시';


--
-- Name: tb_production_batch_material_d_production_batch_material_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_production_batch_material_d_production_batch_material_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_production_batch_material_d_production_batch_material_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_production_batch_material_d_production_batch_material_id_seq OWNED BY public.tb_production_batch_material_dt.production_batch_material_id;


--
-- Name: tb_production_package_batch_link_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_production_package_batch_link_dt (
    production_package_id bigint CONSTRAINT tb_production_package_batch_link_production_package_id_not_null NOT NULL,
    production_batch_id bigint CONSTRAINT tb_production_package_batch_link_d_production_batch_id_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: TABLE tb_production_package_batch_link_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_production_package_batch_link_dt IS '포장계획↔배치 M:N 연결. 생성·삭제만 하고 수정하지 않는다';


--
-- Name: COLUMN tb_production_package_batch_link_dt.production_package_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_batch_link_dt.production_package_id IS '포장계획 ID';


--
-- Name: COLUMN tb_production_package_batch_link_dt.production_batch_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_batch_link_dt.production_batch_id IS '배치 ID';


--
-- Name: COLUMN tb_production_package_batch_link_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_batch_link_dt.created_by IS '연결 생성자 로그인 ID';


--
-- Name: COLUMN tb_production_package_batch_link_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_batch_link_dt.created_at IS '연결 생성일시';


--
-- Name: tb_production_package_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_production_package_dt (
    production_package_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    package_no character varying(30) NOT NULL,
    production_dt date NOT NULL,
    material_id bigint NOT NULL,
    group_material_id bigint,
    source_type character varying(20) NOT NULL,
    sales_order_id bigint,
    sales_order_detail_id bigint,
    customer_id bigint,
    qty_ea numeric(19,4) NOT NULL,
    delivery_dt date,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    cancel_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    outsourced_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    equipment_id bigint,
    CONSTRAINT ck_production_package_dt_qty_ea CHECK ((qty_ea > (0)::numeric)),
    CONSTRAINT ck_production_package_dt_source_consistency CHECK (((((source_type)::text = 'SALES_ORDER'::text) AND (sales_order_id IS NOT NULL) AND (sales_order_detail_id IS NOT NULL)) OR (((source_type)::text = 'DIRECT'::text) AND (sales_order_id IS NULL) AND (sales_order_detail_id IS NULL)))),
    CONSTRAINT ck_production_package_dt_source_type CHECK (((source_type)::text = ANY ((ARRAY['SALES_ORDER'::character varying, 'DIRECT'::character varying])::text[]))),
    CONSTRAINT ck_production_package_dt_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT tb_production_package_dt_cancel_at_chk CHECK ((cancel_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT tb_production_package_dt_outsourced_at_chk CHECK ((outsourced_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_production_package_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_production_package_dt IS '생산지시 포장계획(완제품, EA). 수주참조 또는 직접선택, 행마다 독립 문서번호(PP)';


--
-- Name: COLUMN tb_production_package_dt.production_package_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.production_package_id IS '포장계획 ID(PK)';


--
-- Name: COLUMN tb_production_package_dt.package_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.package_no IS '문서번호 PP-YYYYMMDD-NNNN';


--
-- Name: COLUMN tb_production_package_dt.production_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.production_dt IS '생산일자';


--
-- Name: COLUMN tb_production_package_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.material_id IS '완제품(품규) ID';


--
-- Name: COLUMN tb_production_package_dt.group_material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.group_material_id IS '품군(반제품) ID. material_id.parent_material_id를 저장 시 복사(그리드 그룹핑용 비정규화)';


--
-- Name: COLUMN tb_production_package_dt.source_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.source_type IS '출처: SALES_ORDER(수주참조) / DIRECT(직접선택)';


--
-- Name: COLUMN tb_production_package_dt.sales_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.sales_order_id IS '수주참조일 때 수주 헤더 ID(영업 모듈 테이블 읽기 전용 참조)';


--
-- Name: COLUMN tb_production_package_dt.sales_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.sales_order_detail_id IS '수주참조일 때 수주 상세 ID';


--
-- Name: COLUMN tb_production_package_dt.customer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.customer_id IS '고객명 표시용(수주참조 시 수주의 거래처 복사)';


--
-- Name: COLUMN tb_production_package_dt.qty_ea; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.qty_ea IS '생산량(EA)';


--
-- Name: COLUMN tb_production_package_dt.delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.delivery_dt IS '납기일';


--
-- Name: COLUMN tb_production_package_dt.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.use_at IS 'Y 정상 / N 취소. 연결된 배치가 있으면 N 처리 불가(서비스에서 검증)';


--
-- Name: COLUMN tb_production_package_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_production_package_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_production_package_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.updated_by IS '최종 수정자 로그인 ID';


--
-- Name: COLUMN tb_production_package_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_dt.updated_at IS '최종 수정일시';


--
-- Name: tb_production_package_dt_production_package_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_production_package_dt_production_package_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_production_package_dt_production_package_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_production_package_dt_production_package_id_seq OWNED BY public.tb_production_package_dt.production_package_id;


--
-- Name: tb_production_package_material_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_production_package_material_dt (
    production_package_material_id bigint CONSTRAINT tb_production_package_mater_production_package_materia_not_null NOT NULL,
    tenant_id bigint NOT NULL,
    production_package_id bigint CONSTRAINT tb_production_package_material_d_production_package_id_not_null NOT NULL,
    material_id bigint NOT NULL,
    bom_type character varying(20) DEFAULT ''::character varying NOT NULL,
    required_qty numeric(19,4) NOT NULL,
    planned_qty numeric(19,4) NOT NULL,
    unit character varying(20) DEFAULT ''::character varying NOT NULL,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_production_package_material_dt_planned_qty CHECK ((planned_qty >= (0)::numeric)),
    CONSTRAINT ck_production_package_material_dt_required_qty CHECK ((required_qty > (0)::numeric))
);


--
-- Name: TABLE tb_production_package_material_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_production_package_material_dt IS '포장재 소요량(포장계획 기준). 작업표준서 sub_material_dt 스냅샷, planned_qty = required_qty × 포장계획 EA수량';


--
-- Name: COLUMN tb_production_package_material_dt.production_package_material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.production_package_material_id IS '포장재 계획 ID(PK)';


--
-- Name: COLUMN tb_production_package_material_dt.production_package_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.production_package_id IS '포장계획 ID';


--
-- Name: COLUMN tb_production_package_material_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.material_id IS '포장재 ID(작업표준서 sub_material_dt.material_id 복사)';


--
-- Name: COLUMN tb_production_package_material_dt.bom_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.bom_type IS '작업표준서 bom_type 값 복사';


--
-- Name: COLUMN tb_production_package_material_dt.required_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.required_qty IS '작업표준서 required_qty(EA당 수량) 값 복사';


--
-- Name: COLUMN tb_production_package_material_dt.planned_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.planned_qty IS '계획소요량 = required_qty × 포장계획 EA수량(저장 시점 스냅샷)';


--
-- Name: COLUMN tb_production_package_material_dt.unit; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.unit IS '작업표준서 sub_material_dt 단위(품목 unit) 복사';


--
-- Name: COLUMN tb_production_package_material_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_production_package_material_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_production_package_material_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.updated_by IS '최종 수정자 로그인 ID';


--
-- Name: COLUMN tb_production_package_material_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_production_package_material_dt.updated_at IS '최종 수정일시';


--
-- Name: tb_production_package_materia_production_package_material_i_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_production_package_materia_production_package_material_i_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_production_package_materia_production_package_material_i_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_production_package_materia_production_package_material_i_seq OWNED BY public.tb_production_package_material_dt.production_package_material_id;


--
-- Name: tb_purchase_arrival_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_arrival_dt (
    purchase_arrival_detail_id bigint NOT NULL,
    purchase_arrival_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    purchase_order_detail_id bigint NOT NULL,
    material_id bigint NOT NULL,
    arrival_qty numeric(15,2) NOT NULL,
    unit_price numeric(15,2) NOT NULL,
    supply_amt numeric(15,2) DEFAULT 0 NOT NULL,
    vat_amt numeric(15,2) DEFAULT 0 NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    warehouse_id bigint NOT NULL,
    manufacture_dt date,
    expire_dt date,
    lot_no character varying(50),
    inspect_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    location_code character varying(50) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_purchase_arrival_dt_arrival_qty CHECK ((arrival_qty > (0)::numeric)),
    CONSTRAINT ck_purchase_arrival_dt_expire_dt CHECK (((manufacture_dt IS NULL) OR (expire_dt IS NULL) OR (expire_dt >= manufacture_dt))),
    CONSTRAINT ck_purchase_arrival_dt_inspect_at CHECK ((inspect_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_arrival_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_purchase_arrival_dt_location CHECK (((location_code)::text = btrim((location_code)::text))),
    CONSTRAINT ck_purchase_arrival_dt_unit_price CHECK ((unit_price >= (0)::numeric))
);


--
-- Name: TABLE tb_purchase_arrival_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_arrival_dt IS '가입고 상세(품목별)';


--
-- Name: COLUMN tb_purchase_arrival_dt.purchase_arrival_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.purchase_arrival_detail_id IS '가입고 상세 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_arrival_dt.purchase_arrival_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.purchase_arrival_id IS '가입고 내부 식별자(FK)';


--
-- Name: COLUMN tb_purchase_arrival_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.tenant_id IS '테넌트 ID(헤더 FK 범위)';


--
-- Name: COLUMN tb_purchase_arrival_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.line_no IS '행 순번';


--
-- Name: COLUMN tb_purchase_arrival_dt.purchase_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.purchase_order_detail_id IS '연결 발주 상세 ID(FK, 분할 입고 시 중복 가능)';


--
-- Name: COLUMN tb_purchase_arrival_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.material_id IS '품목 ID(FK)';


--
-- Name: COLUMN tb_purchase_arrival_dt.arrival_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.arrival_qty IS '가입고수량';


--
-- Name: COLUMN tb_purchase_arrival_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.unit_price IS '가입고단가(필수, 0 허용)';


--
-- Name: COLUMN tb_purchase_arrival_dt.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.supply_amt IS '공급가액';


--
-- Name: COLUMN tb_purchase_arrival_dt.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.vat_amt IS '부가세액';


--
-- Name: COLUMN tb_purchase_arrival_dt.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.total_amt IS '합계금액';


--
-- Name: COLUMN tb_purchase_arrival_dt.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.warehouse_id IS '입고창고 ID(FK, 기본값은 발주 행 창고)';


--
-- Name: COLUMN tb_purchase_arrival_dt.manufacture_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.manufacture_dt IS '제조일';


--
-- Name: COLUMN tb_purchase_arrival_dt.expire_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.expire_dt IS '소비기한';


--
-- Name: COLUMN tb_purchase_arrival_dt.lot_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.lot_no IS 'LOT번호(재고 연결 후 채움, 현재 빈값)';


--
-- Name: COLUMN tb_purchase_arrival_dt.inspect_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.inspect_at IS '검사대상 여부(Y/N, 발주 행 inspect_at 복사본)';


--
-- Name: COLUMN tb_purchase_arrival_dt.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.remark IS '비고';


--
-- Name: COLUMN tb_purchase_arrival_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_arrival_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_arrival_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_arrival_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.updated_at IS '수정일시';


--
-- Name: COLUMN tb_purchase_arrival_dt.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_dt.location_code IS '입고 예정 Location 코드. 미지정은 빈 문자열(tb_warehouse_location FK). 무검사 자동 입고·수입검사 후 입고의 초기값';


--
-- Name: tb_purchase_arrival_dt_purchase_arrival_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_arrival_dt_purchase_arrival_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_arrival_dt_purchase_arrival_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_arrival_dt_purchase_arrival_detail_id_seq OWNED BY public.tb_purchase_arrival_dt.purchase_arrival_detail_id;


--
-- Name: tb_purchase_arrival_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_arrival_hd (
    purchase_arrival_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    arrival_no character varying(30) NOT NULL,
    arrival_dt date NOT NULL,
    supplier_id bigint NOT NULL,
    receiver_id bigint NOT NULL,
    receiver_dept_id bigint,
    currency_code character varying(10) DEFAULT 'KRW'::character varying NOT NULL,
    tax_type character varying(20) DEFAULT 'TAXABLE'::character varying NOT NULL,
    vat_included_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    supply_amt numeric(15,2) DEFAULT 0 NOT NULL,
    vat_amt numeric(15,2) DEFAULT 0 NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_arrival_hd_tax_vat CHECK ((((tax_type)::text = 'TAXABLE'::text) OR (vat_included_at = 'N'::bpchar))),
    CONSTRAINT ck_purchase_arrival_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_arrival_hd_vat_included_at CHECK ((vat_included_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_purchase_arrival_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_arrival_hd IS '가입고 헤더(구매처 1곳, 통화 1종)';


--
-- Name: COLUMN tb_purchase_arrival_hd.purchase_arrival_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.purchase_arrival_id IS '가입고 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_arrival_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.tenant_id IS '테넌트 ID(FK)';


--
-- Name: COLUMN tb_purchase_arrival_hd.arrival_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.arrival_no IS '가입고번호(MP-yyyyMMdd-NNNN)';


--
-- Name: COLUMN tb_purchase_arrival_hd.arrival_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.arrival_dt IS '가입고일';


--
-- Name: COLUMN tb_purchase_arrival_hd.supplier_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.supplier_id IS '구매처 거래처 ID(FK)';


--
-- Name: COLUMN tb_purchase_arrival_hd.receiver_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.receiver_id IS '가입고 담당자 사용자 ID(FK)';


--
-- Name: COLUMN tb_purchase_arrival_hd.receiver_dept_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.receiver_dept_id IS '가입고 담당 부서 ID(FK)';


--
-- Name: COLUMN tb_purchase_arrival_hd.currency_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.currency_code IS '통화';


--
-- Name: COLUMN tb_purchase_arrival_hd.tax_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.tax_type IS '부가세구분(공통코드 PURCHASE_TAX_TYPE)';


--
-- Name: COLUMN tb_purchase_arrival_hd.vat_included_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.vat_included_at IS '부가세 포함 여부(Y 포함/N 미포함, 과세만 Y 가능)';


--
-- Name: COLUMN tb_purchase_arrival_hd.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.supply_amt IS '공급가액 합계';


--
-- Name: COLUMN tb_purchase_arrival_hd.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.vat_amt IS '부가세액 합계';


--
-- Name: COLUMN tb_purchase_arrival_hd.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.total_amt IS '합계금액';


--
-- Name: COLUMN tb_purchase_arrival_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.remark IS '비고';


--
-- Name: COLUMN tb_purchase_arrival_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.use_at IS '사용여부(Y/N, N이면 취소)';


--
-- Name: COLUMN tb_purchase_arrival_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_arrival_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_arrival_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_arrival_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_arrival_hd.updated_at IS '수정일시';


--
-- Name: tb_purchase_arrival_hd_purchase_arrival_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_arrival_hd_purchase_arrival_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_arrival_hd_purchase_arrival_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_arrival_hd_purchase_arrival_id_seq OWNED BY public.tb_purchase_arrival_hd.purchase_arrival_id;


--
-- Name: tb_purchase_confirm_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_confirm_hd (
    purchase_confirm_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    confirm_no character varying(30) NOT NULL,
    confirm_dt date NOT NULL,
    confirmer_id bigint NOT NULL,
    currency_code character varying(3) DEFAULT 'KRW'::character varying NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_confirm_hd_currency CHECK (((currency_code)::text ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT ck_purchase_confirm_hd_total_amt CHECK ((total_amt >= (0)::numeric)),
    CONSTRAINT ck_purchase_confirm_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_purchase_confirm_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_confirm_hd IS '구매요청확정 메인 (여러 구매요청을 묶어 확정)';


--
-- Name: COLUMN tb_purchase_confirm_hd.confirm_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_confirm_hd.confirm_no IS '구매요청확정번호 MC-yyyyMMdd-NNNN';


--
-- Name: COLUMN tb_purchase_confirm_hd.currency_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_confirm_hd.currency_code IS '묶음 통화 (한 확정의 모든 행은 같은 통화)';


--
-- Name: COLUMN tb_purchase_confirm_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_confirm_hd.use_at IS 'Y 사용, N 확정 취소됨 (이력 보존)';


--
-- Name: tb_purchase_confirm_hd_purchase_confirm_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_confirm_hd_purchase_confirm_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_confirm_hd_purchase_confirm_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_confirm_hd_purchase_confirm_id_seq OWNED BY public.tb_purchase_confirm_hd.purchase_confirm_id;


--
-- Name: tb_purchase_order_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_order_dt (
    purchase_order_detail_id bigint NOT NULL,
    purchase_order_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    purchase_request_detail_id bigint NOT NULL,
    material_id bigint NOT NULL,
    order_qty numeric(15,2) NOT NULL,
    unit_price numeric(15,2),
    delivery_dt date NOT NULL,
    warehouse_id bigint NOT NULL,
    order_type character varying(50) NOT NULL,
    use_type character varying(50) NOT NULL,
    inspect_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    supply_amt numeric(15,2) DEFAULT 0 NOT NULL,
    vat_amt numeric(15,2) DEFAULT 0 NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    receipt_close_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_order_dt_inspect_at CHECK ((inspect_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_order_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_purchase_order_dt_order_qty CHECK ((order_qty > (0)::numeric)),
    CONSTRAINT ck_purchase_order_dt_receipt_close_at CHECK ((receipt_close_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_order_dt_unit_price CHECK (((unit_price IS NULL) OR (unit_price >= (0)::numeric)))
);


--
-- Name: TABLE tb_purchase_order_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_order_dt IS '발주 상세(품목별)';


--
-- Name: COLUMN tb_purchase_order_dt.purchase_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.purchase_order_detail_id IS '발주 상세 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_order_dt.purchase_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.purchase_order_id IS '발주 내부 식별자(FK)';


--
-- Name: COLUMN tb_purchase_order_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.tenant_id IS '테넌트 ID(헤더 FK 범위)';


--
-- Name: COLUMN tb_purchase_order_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.line_no IS '행 순번';


--
-- Name: COLUMN tb_purchase_order_dt.purchase_request_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.purchase_request_detail_id IS '연결 구매요청(확정) 상세 ID(FK, 분할발주 시 중복 가능)';


--
-- Name: COLUMN tb_purchase_order_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.material_id IS '품목 ID(FK)';


--
-- Name: COLUMN tb_purchase_order_dt.order_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.order_qty IS '발주수량';


--
-- Name: COLUMN tb_purchase_order_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.unit_price IS '발주단가(빈값 허용)';


--
-- Name: COLUMN tb_purchase_order_dt.delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.delivery_dt IS '납기일';


--
-- Name: COLUMN tb_purchase_order_dt.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.warehouse_id IS '입고창고 ID(FK)';


--
-- Name: COLUMN tb_purchase_order_dt.order_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.order_type IS '발주구분(공통코드 PURCHASE_ORDER_TYPE)';


--
-- Name: COLUMN tb_purchase_order_dt.use_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.use_type IS '사용용도(공통코드 PURCHASE_USE_TYPE)';


--
-- Name: COLUMN tb_purchase_order_dt.inspect_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.inspect_at IS '검사대상 여부(Y/N, 기본값은 품목 inspect_type)';


--
-- Name: COLUMN tb_purchase_order_dt.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.supply_amt IS '공급가액';


--
-- Name: COLUMN tb_purchase_order_dt.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.vat_amt IS '부가세액';


--
-- Name: COLUMN tb_purchase_order_dt.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.total_amt IS '합계금액';


--
-- Name: COLUMN tb_purchase_order_dt.receipt_close_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.receipt_close_at IS '입고대기 마감 여부(Y/N)';


--
-- Name: COLUMN tb_purchase_order_dt.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.remark IS '비고';


--
-- Name: COLUMN tb_purchase_order_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_order_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_order_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_order_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_dt.updated_at IS '수정일시';


--
-- Name: tb_purchase_order_dt_purchase_order_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_order_dt_purchase_order_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_order_dt_purchase_order_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_order_dt_purchase_order_detail_id_seq OWNED BY public.tb_purchase_order_dt.purchase_order_detail_id;


--
-- Name: tb_purchase_order_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_order_hd (
    purchase_order_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    order_no character varying(30) NOT NULL,
    order_dt date NOT NULL,
    supplier_id bigint NOT NULL,
    orderer_id bigint NOT NULL,
    order_dept_id bigint,
    currency_code character varying(10) DEFAULT 'KRW'::character varying NOT NULL,
    source_type character varying(10) NOT NULL,
    tax_type character varying(20) DEFAULT 'TAXABLE'::character varying NOT NULL,
    vat_included_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    supply_amt numeric(15,2) DEFAULT 0 NOT NULL,
    vat_amt numeric(15,2) DEFAULT 0 NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    print_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    company_name character varying(200),
    company_business_no character varying(12),
    company_president_name character varying(100),
    company_post_code character varying(20),
    company_address character varying(500),
    company_telephone_no character varying(50),
    company_facsimile_no character varying(50),
    company_stamp_image text,
    company_logo_image text,
    vendor_name character varying(200),
    vendor_business_no character varying(14),
    vendor_president_name character varying(100),
    vendor_post_code character varying(7),
    vendor_address character varying(200),
    vendor_telephone_no character varying(50),
    vendor_facsimile_no character varying(50),
    vendor_charge character varying(14),
    orderer_name character varying(100),
    orderer_mobile_no character varying(20),
    printed_at timestamp without time zone,
    printed_by character varying(100),
    CONSTRAINT ck_purchase_order_hd_print_at CHECK ((print_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_order_hd_source_type CHECK (((source_type)::text = ANY ((ARRAY['CONFIRM'::character varying, 'DIRECT'::character varying])::text[]))),
    CONSTRAINT ck_purchase_order_hd_tax_vat CHECK ((((tax_type)::text = 'TAXABLE'::text) OR (vat_included_at = 'N'::bpchar))),
    CONSTRAINT ck_purchase_order_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_order_hd_vat_included_at CHECK ((vat_included_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_purchase_order_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_order_hd IS '발주 헤더(구매처 1곳, 통화 1종)';


--
-- Name: COLUMN tb_purchase_order_hd.purchase_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.purchase_order_id IS '발주 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_order_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.tenant_id IS '테넌트 ID(FK)';


--
-- Name: COLUMN tb_purchase_order_hd.order_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.order_no IS '발주번호(PO-yyyyMMdd-NNNN)';


--
-- Name: COLUMN tb_purchase_order_hd.order_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.order_dt IS '발주일';


--
-- Name: COLUMN tb_purchase_order_hd.supplier_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.supplier_id IS '구매처 거래처 ID(FK)';


--
-- Name: COLUMN tb_purchase_order_hd.orderer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.orderer_id IS '발주자 사용자 ID(FK)';


--
-- Name: COLUMN tb_purchase_order_hd.order_dept_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.order_dept_id IS '발주부서 ID(FK)';


--
-- Name: COLUMN tb_purchase_order_hd.currency_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.currency_code IS '통화';


--
-- Name: COLUMN tb_purchase_order_hd.source_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.source_type IS '출처(CONFIRM 확정 불러오기/DIRECT 직접 발주)';


--
-- Name: COLUMN tb_purchase_order_hd.tax_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.tax_type IS '부가세구분(공통코드 PURCHASE_TAX_TYPE)';


--
-- Name: COLUMN tb_purchase_order_hd.vat_included_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vat_included_at IS '부가세 포함 여부(Y 포함/N 미포함, 과세만 Y 가능)';


--
-- Name: COLUMN tb_purchase_order_hd.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.supply_amt IS '공급가액 합계';


--
-- Name: COLUMN tb_purchase_order_hd.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vat_amt IS '부가세액 합계';


--
-- Name: COLUMN tb_purchase_order_hd.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.total_amt IS '합계금액';


--
-- Name: COLUMN tb_purchase_order_hd.print_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.print_at IS '발주서 출력 여부(Y/N)';


--
-- Name: COLUMN tb_purchase_order_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.remark IS '비고';


--
-- Name: COLUMN tb_purchase_order_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.use_at IS '사용여부(Y/N, N이면 취소)';


--
-- Name: COLUMN tb_purchase_order_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_order_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_order_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_order_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.updated_at IS '수정일시';


--
-- Name: COLUMN tb_purchase_order_hd.company_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_name IS '발주처(회사) 상호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.company_business_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_business_no IS '회사 사업자등록번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.company_president_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_president_name IS '회사 대표자명 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.company_post_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_post_code IS '회사 우편번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.company_address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_address IS '회사 주소 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.company_telephone_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_telephone_no IS '회사 전화번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.company_facsimile_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_facsimile_no IS '회사 팩스번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.company_stamp_image; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_stamp_image IS '회사 직인 이미지 스냅샷(데이터 URL)';


--
-- Name: COLUMN tb_purchase_order_hd.company_logo_image; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.company_logo_image IS '회사 로고 이미지 스냅샷(데이터 URL)';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_name IS '구매처(수신) 상호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_business_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_business_no IS '구매처 사업자번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_president_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_president_name IS '구매처 대표자명 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_post_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_post_code IS '구매처 우편번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_address IS '구매처 주소 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_telephone_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_telephone_no IS '구매처 전화번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_facsimile_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_facsimile_no IS '구매처 팩스번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.vendor_charge; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.vendor_charge IS '구매처 담당자(참조) 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.orderer_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.orderer_name IS '발주자 이름 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.orderer_mobile_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.orderer_mobile_no IS '발주자 휴대폰번호 스냅샷';


--
-- Name: COLUMN tb_purchase_order_hd.printed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.printed_at IS '마지막 출력(인쇄) 일시';


--
-- Name: COLUMN tb_purchase_order_hd.printed_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_order_hd.printed_by IS '마지막 출력자 로그인 코드';


--
-- Name: tb_purchase_order_hd_purchase_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_order_hd_purchase_order_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_order_hd_purchase_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_order_hd_purchase_order_id_seq OWNED BY public.tb_purchase_order_hd.purchase_order_id;


--
-- Name: tb_purchase_outbound_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_outbound_dt (
    purchase_outbound_detail_id bigint NOT NULL,
    purchase_outbound_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    purchase_outbound_request_detail_id bigint CONSTRAINT tb_purchase_outbound_dt_purchase_outbound_request_deta_not_null NOT NULL,
    outbound_qty numeric NOT NULL,
    warehouse_id bigint,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    location_code character varying(50),
    lot_id bigint,
    lot_no character varying(50),
    CONSTRAINT ck_purchase_outbound_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_purchase_outbound_dt_location CHECK (((location_code IS NULL) OR ((location_code)::text = btrim((location_code)::text)))),
    CONSTRAINT ck_purchase_outbound_dt_lot_location CHECK (((lot_id IS NULL) OR (location_code IS NOT NULL))),
    CONSTRAINT ck_purchase_outbound_dt_outbound_qty CHECK ((outbound_qty > (0)::numeric))
);


--
-- Name: COLUMN tb_purchase_outbound_dt.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_outbound_dt.location_code IS '출고 Location. 재고 연결 행은 코드 또는 빈 문자열(미지정), 재고 연결 이전 행은 NULL';


--
-- Name: COLUMN tb_purchase_outbound_dt.lot_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_outbound_dt.lot_id IS '출고 LOT. 재고 연결 이전 행은 NULL';


--
-- Name: COLUMN tb_purchase_outbound_dt.lot_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_outbound_dt.lot_no IS 'LOT번호 사본(화면 표시용)';


--
-- Name: tb_purchase_outbound_dt_purchase_outbound_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_outbound_dt_purchase_outbound_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_outbound_dt_purchase_outbound_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_outbound_dt_purchase_outbound_detail_id_seq OWNED BY public.tb_purchase_outbound_dt.purchase_outbound_detail_id;


--
-- Name: tb_purchase_outbound_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_outbound_hd (
    purchase_outbound_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    outbound_no character varying(30) NOT NULL,
    outbound_dt date NOT NULL,
    outbounder_id bigint NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_outbound_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: tb_purchase_outbound_hd_purchase_outbound_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_outbound_hd_purchase_outbound_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_outbound_hd_purchase_outbound_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_outbound_hd_purchase_outbound_id_seq OWNED BY public.tb_purchase_outbound_hd.purchase_outbound_id;


--
-- Name: tb_purchase_outbound_request_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_outbound_request_dt (
    purchase_outbound_request_detail_id bigint CONSTRAINT tb_purchase_outbound_reque_purchase_outbound_request__not_null1 NOT NULL,
    purchase_outbound_request_id bigint CONSTRAINT tb_purchase_outbound_reque_purchase_outbound_request__not_null2 NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    material_id bigint NOT NULL,
    request_qty numeric NOT NULL,
    out_request_dt date NOT NULL,
    warehouse_id bigint,
    use_type character varying(50) NOT NULL,
    request_remark character varying(500),
    close_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_outbound_request_dt_close_at CHECK ((close_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_outbound_request_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_purchase_outbound_request_dt_request_qty CHECK ((request_qty > (0)::numeric))
);


--
-- Name: tb_purchase_outbound_request__purchase_outbound_request_det_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_outbound_request__purchase_outbound_request_det_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_outbound_request__purchase_outbound_request_det_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_outbound_request__purchase_outbound_request_det_seq OWNED BY public.tb_purchase_outbound_request_dt.purchase_outbound_request_detail_id;


--
-- Name: tb_purchase_outbound_request_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_outbound_request_hd (
    purchase_outbound_request_id bigint CONSTRAINT tb_purchase_outbound_reques_purchase_outbound_request__not_null NOT NULL,
    tenant_id bigint NOT NULL,
    request_no character varying(30) NOT NULL,
    request_dt date NOT NULL,
    requester_id bigint NOT NULL,
    request_dept_id bigint,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_outbound_request_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: tb_purchase_outbound_request_h_purchase_outbound_request_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_outbound_request_h_purchase_outbound_request_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_outbound_request_h_purchase_outbound_request_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_outbound_request_h_purchase_outbound_request_id_seq OWNED BY public.tb_purchase_outbound_request_hd.purchase_outbound_request_id;


--
-- Name: tb_purchase_receipt_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_receipt_dt (
    purchase_receipt_detail_id bigint NOT NULL,
    purchase_receipt_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    purchase_arrival_detail_id bigint,
    arrival_no character varying(30) NOT NULL,
    purchase_order_detail_id bigint NOT NULL,
    material_id bigint NOT NULL,
    receipt_qty numeric(15,2) NOT NULL,
    unit_price numeric(15,2) NOT NULL,
    supply_amt numeric(15,2) DEFAULT 0 NOT NULL,
    vat_amt numeric(15,2) DEFAULT 0 NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    warehouse_id bigint NOT NULL,
    manufacture_dt date,
    expire_dt date,
    lot_no character varying(50),
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    quality_inspection_detail_id bigint,
    inspection_no character varying(30),
    closing_month character varying(6),
    closed_at timestamp without time zone,
    closed_by character varying(100),
    closing_unit_price numeric(15,2),
    closing_tax_type character varying(20),
    closing_vat_included_at character(1),
    closing_supply_amt numeric(15,2),
    closing_vat_amt numeric(15,2),
    closing_total_amt numeric(15,2),
    location_code character varying(50) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_purchase_receipt_dt_closing_complete CHECK (((closing_month IS NULL) OR ((closed_at IS NOT NULL) AND (closing_unit_price IS NOT NULL) AND (closing_tax_type IS NOT NULL) AND (closing_vat_included_at IS NOT NULL) AND (closing_supply_amt IS NOT NULL) AND (closing_vat_amt IS NOT NULL) AND (closing_total_amt IS NOT NULL)))),
    CONSTRAINT ck_purchase_receipt_dt_closing_month CHECK (((closing_month IS NULL) OR ((closing_month)::text ~ '^[0-9]{4}(0[1-9]|1[0-2])$'::text))),
    CONSTRAINT ck_purchase_receipt_dt_closing_tax_type CHECK (((closing_tax_type IS NULL) OR ((closing_tax_type)::text = ANY ((ARRAY['TAXABLE'::character varying, 'ZERO_RATED'::character varying, 'EXEMPT'::character varying])::text[])))),
    CONSTRAINT ck_purchase_receipt_dt_closing_vat_included CHECK (((closing_vat_included_at IS NULL) OR (closing_vat_included_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))),
    CONSTRAINT ck_purchase_receipt_dt_expire_dt CHECK (((manufacture_dt IS NULL) OR (expire_dt IS NULL) OR (expire_dt >= manufacture_dt))),
    CONSTRAINT ck_purchase_receipt_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_purchase_receipt_dt_location CHECK (((location_code)::text = btrim((location_code)::text))),
    CONSTRAINT ck_purchase_receipt_dt_receipt_qty CHECK ((receipt_qty > (0)::numeric)),
    CONSTRAINT ck_purchase_receipt_dt_unit_price CHECK ((unit_price >= (0)::numeric))
);


--
-- Name: TABLE tb_purchase_receipt_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_receipt_dt IS '입고 상세(품목별)';


--
-- Name: COLUMN tb_purchase_receipt_dt.purchase_receipt_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.purchase_receipt_detail_id IS '입고 상세 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_receipt_dt.purchase_receipt_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.purchase_receipt_id IS '입고 내부 식별자(FK)';


--
-- Name: COLUMN tb_purchase_receipt_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.tenant_id IS '테넌트 ID(헤더 FK 범위)';


--
-- Name: COLUMN tb_purchase_receipt_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.line_no IS '행 순번';


--
-- Name: COLUMN tb_purchase_receipt_dt.purchase_arrival_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.purchase_arrival_detail_id IS '연결 가입고 상세 ID(FK, 가입고 행이 삭제되면 NULL로 남아 입고 이력만 보존, 분할 입고 시 중복 가능)';


--
-- Name: COLUMN tb_purchase_receipt_dt.arrival_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.arrival_no IS '가입고번호 복사본(이력·화면 표시용)';


--
-- Name: COLUMN tb_purchase_receipt_dt.purchase_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.purchase_order_detail_id IS '연결 발주 상세 ID(FK)';


--
-- Name: COLUMN tb_purchase_receipt_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.material_id IS '품목 ID(FK)';


--
-- Name: COLUMN tb_purchase_receipt_dt.receipt_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.receipt_qty IS '입고수량';


--
-- Name: COLUMN tb_purchase_receipt_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.unit_price IS '입고단가(0 허용)';


--
-- Name: COLUMN tb_purchase_receipt_dt.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.supply_amt IS '공급가액';


--
-- Name: COLUMN tb_purchase_receipt_dt.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.vat_amt IS '부가세액';


--
-- Name: COLUMN tb_purchase_receipt_dt.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.total_amt IS '합계금액';


--
-- Name: COLUMN tb_purchase_receipt_dt.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.warehouse_id IS '입고창고 ID(FK, 기본값은 가입고 행 창고)';


--
-- Name: COLUMN tb_purchase_receipt_dt.manufacture_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.manufacture_dt IS '제조일';


--
-- Name: COLUMN tb_purchase_receipt_dt.expire_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.expire_dt IS '소비기한';


--
-- Name: COLUMN tb_purchase_receipt_dt.lot_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.lot_no IS 'LOT번호(재고 연결 후 채움, 현재 빈값)';


--
-- Name: COLUMN tb_purchase_receipt_dt.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.remark IS '비고';


--
-- Name: COLUMN tb_purchase_receipt_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_receipt_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_receipt_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_receipt_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.updated_at IS '수정일시';


--
-- Name: COLUMN tb_purchase_receipt_dt.quality_inspection_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.quality_inspection_detail_id IS '입고한 수입검사 상세 ID(FK, 검사 행이 삭제되면 NULL로 남아 입고 이력만 보존, 분할 입고 시 중복 가능, 무검사 입고 행은 NULL)';


--
-- Name: COLUMN tb_purchase_receipt_dt.inspection_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.inspection_no IS '검사번호 복사본(이력·화면 표시용, 무검사 입고 행은 NULL)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closing_month; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closing_month IS '매입마감월 YYYYMM(NULL이면 미마감)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closed_at IS '매입마감 일시';


--
-- Name: COLUMN tb_purchase_receipt_dt.closed_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closed_by IS '매입마감자(로그인 ID)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closing_unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closing_unit_price IS '마감 단가(마감 시 조정 가능, 입고 단가 unit_price는 유지)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closing_tax_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closing_tax_type IS '마감 세금 구분(TAXABLE 과세/ZERO_RATED 영세/EXEMPT 면세)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closing_vat_included_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closing_vat_included_at IS '마감 부가세 포함 여부(Y 포함/N 별도, Y는 과세만 허용)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closing_supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closing_supply_amt IS '마감 공급가액(서버 계산)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closing_vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closing_vat_amt IS '마감 부가세액(서버 계산)';


--
-- Name: COLUMN tb_purchase_receipt_dt.closing_total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.closing_total_amt IS '마감 합계금액(서버 계산)';


--
-- Name: COLUMN tb_purchase_receipt_dt.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_dt.location_code IS '입고 Location 코드. 미지정은 빈 문자열(tb_warehouse_location FK)';


--
-- Name: tb_purchase_receipt_dt_purchase_receipt_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_receipt_dt_purchase_receipt_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_receipt_dt_purchase_receipt_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_receipt_dt_purchase_receipt_detail_id_seq OWNED BY public.tb_purchase_receipt_dt.purchase_receipt_detail_id;


--
-- Name: tb_purchase_receipt_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_receipt_hd (
    purchase_receipt_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    receipt_no character varying(30) NOT NULL,
    receipt_dt date NOT NULL,
    supplier_id bigint NOT NULL,
    receiver_id bigint NOT NULL,
    receiver_dept_id bigint,
    currency_code character varying(10) DEFAULT 'KRW'::character varying NOT NULL,
    tax_type character varying(20) DEFAULT 'TAXABLE'::character varying NOT NULL,
    vat_included_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    supply_amt numeric(15,2) DEFAULT 0 NOT NULL,
    vat_amt numeric(15,2) DEFAULT 0 NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_receipt_hd_tax_vat CHECK ((((tax_type)::text = 'TAXABLE'::text) OR (vat_included_at = 'N'::bpchar))),
    CONSTRAINT ck_purchase_receipt_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_receipt_hd_vat_included_at CHECK ((vat_included_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_purchase_receipt_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_receipt_hd IS '입고 헤더(구매처 1곳, 통화 1종)';


--
-- Name: COLUMN tb_purchase_receipt_hd.purchase_receipt_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.purchase_receipt_id IS '입고 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_receipt_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.tenant_id IS '테넌트 ID(FK)';


--
-- Name: COLUMN tb_purchase_receipt_hd.receipt_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.receipt_no IS '입고번호(MI-yyyyMMdd-NNNN)';


--
-- Name: COLUMN tb_purchase_receipt_hd.receipt_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.receipt_dt IS '입고일';


--
-- Name: COLUMN tb_purchase_receipt_hd.supplier_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.supplier_id IS '구매처 거래처 ID(FK)';


--
-- Name: COLUMN tb_purchase_receipt_hd.receiver_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.receiver_id IS '입고 담당자 사용자 ID(FK, 무검사 자동 입고는 가입고 담당자)';


--
-- Name: COLUMN tb_purchase_receipt_hd.receiver_dept_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.receiver_dept_id IS '입고 담당 부서 ID(FK)';


--
-- Name: COLUMN tb_purchase_receipt_hd.currency_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.currency_code IS '통화';


--
-- Name: COLUMN tb_purchase_receipt_hd.tax_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.tax_type IS '부가세구분(공통코드 PURCHASE_TAX_TYPE)';


--
-- Name: COLUMN tb_purchase_receipt_hd.vat_included_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.vat_included_at IS '부가세 포함 여부(Y 포함/N 미포함, 과세만 Y 가능)';


--
-- Name: COLUMN tb_purchase_receipt_hd.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.supply_amt IS '공급가액 합계';


--
-- Name: COLUMN tb_purchase_receipt_hd.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.vat_amt IS '부가세액 합계';


--
-- Name: COLUMN tb_purchase_receipt_hd.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.total_amt IS '합계금액';


--
-- Name: COLUMN tb_purchase_receipt_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.remark IS '비고';


--
-- Name: COLUMN tb_purchase_receipt_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.use_at IS '사용여부(Y/N, N이면 취소)';


--
-- Name: COLUMN tb_purchase_receipt_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_receipt_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_receipt_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_receipt_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_receipt_hd.updated_at IS '수정일시';


--
-- Name: tb_purchase_receipt_hd_purchase_receipt_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_receipt_hd_purchase_receipt_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_receipt_hd_purchase_receipt_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_receipt_hd_purchase_receipt_id_seq OWNED BY public.tb_purchase_receipt_hd.purchase_receipt_id;


--
-- Name: tb_purchase_request_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_request_dt (
    purchase_request_detail_id bigint NOT NULL,
    purchase_request_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    material_id bigint NOT NULL,
    request_qty numeric(15,2) NOT NULL,
    request_delivery_dt date NOT NULL,
    use_type character varying(50) NOT NULL,
    request_remark character varying(500),
    confirm_qty numeric(15,2),
    confirm_delivery_dt date,
    supplier_id bigint,
    warehouse_id bigint,
    order_type character varying(50),
    unit_price numeric(15,2),
    currency_code character varying(10),
    amount numeric(15,2) DEFAULT 0 NOT NULL,
    confirm_remark character varying(500),
    order_close_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    sales_order_id bigint,
    sales_order_detail_id bigint,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    purchase_confirm_id bigint,
    tax_type character varying(30),
    vat_included_at character(1),
    CONSTRAINT ck_purchase_request_dt_confirm_link CHECK (((purchase_confirm_id IS NULL) = (confirm_qty IS NULL))),
    CONSTRAINT ck_purchase_request_dt_confirm_qty CHECK (((confirm_qty IS NULL) OR (confirm_qty >= (0)::numeric))),
    CONSTRAINT ck_purchase_request_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_purchase_request_dt_order_close_at CHECK ((order_close_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_purchase_request_dt_request_qty CHECK ((request_qty > (0)::numeric)),
    CONSTRAINT ck_purchase_request_dt_unit_price CHECK (((unit_price IS NULL) OR (unit_price >= (0)::numeric))),
    CONSTRAINT ck_tb_purchase_request_dt_vat_included_at CHECK (((vat_included_at IS NULL) OR (vat_included_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))))
);


--
-- Name: TABLE tb_purchase_request_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_request_dt IS '구매요청 상세(품목별, 확정 정보 포함)';


--
-- Name: COLUMN tb_purchase_request_dt.purchase_request_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.purchase_request_detail_id IS '구매요청 상세 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_request_dt.purchase_request_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.purchase_request_id IS '구매요청 내부 식별자(FK)';


--
-- Name: COLUMN tb_purchase_request_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.tenant_id IS '테넌트 ID(헤더 FK 범위)';


--
-- Name: COLUMN tb_purchase_request_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.line_no IS '행 순번';


--
-- Name: COLUMN tb_purchase_request_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.material_id IS '품목 ID(FK)';


--
-- Name: COLUMN tb_purchase_request_dt.request_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.request_qty IS '요청수량';


--
-- Name: COLUMN tb_purchase_request_dt.request_delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.request_delivery_dt IS '요청납기일';


--
-- Name: COLUMN tb_purchase_request_dt.use_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.use_type IS '사용용도(공통코드 PURCHASE_USE_TYPE)';


--
-- Name: COLUMN tb_purchase_request_dt.request_remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.request_remark IS '비고(요청)';


--
-- Name: COLUMN tb_purchase_request_dt.confirm_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.confirm_qty IS '확정수량';


--
-- Name: COLUMN tb_purchase_request_dt.confirm_delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.confirm_delivery_dt IS '확정납기일';


--
-- Name: COLUMN tb_purchase_request_dt.supplier_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.supplier_id IS '구매처 거래처 ID(FK)';


--
-- Name: COLUMN tb_purchase_request_dt.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.warehouse_id IS '입고창고 ID(FK)';


--
-- Name: COLUMN tb_purchase_request_dt.order_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.order_type IS '발주구분(공통코드 PURCHASE_ORDER_TYPE)';


--
-- Name: COLUMN tb_purchase_request_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.unit_price IS '단가(빈값 허용)';


--
-- Name: COLUMN tb_purchase_request_dt.currency_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.currency_code IS '통화';


--
-- Name: COLUMN tb_purchase_request_dt.amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.amount IS '금액(확정수량 x 단가)';


--
-- Name: COLUMN tb_purchase_request_dt.confirm_remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.confirm_remark IS '비고(확정)';


--
-- Name: COLUMN tb_purchase_request_dt.order_close_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.order_close_at IS '발주대기 마감 여부(Y/N)';


--
-- Name: COLUMN tb_purchase_request_dt.sales_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.sales_order_id IS '연결 수주 ID(없으면 직접 요청)';


--
-- Name: COLUMN tb_purchase_request_dt.sales_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.sales_order_detail_id IS '연결 수주 상세 ID';


--
-- Name: COLUMN tb_purchase_request_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_request_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_request_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_request_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.updated_at IS '수정일시';


--
-- Name: COLUMN tb_purchase_request_dt.purchase_confirm_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.purchase_confirm_id IS '구매요청확정 메인 ID (확정된 품목 행)';


--
-- Name: COLUMN tb_purchase_request_dt.tax_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.tax_type IS '확정 시 설정한 부가세구분(공통코드 PURCHASE_TAX_TYPE). NULL이면 과세로 취급(기존 데이터)';


--
-- Name: COLUMN tb_purchase_request_dt.vat_included_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_dt.vat_included_at IS '확정 시 설정한 부가세 포함 여부 Y/N. NULL이면 미포함으로 취급(기존 데이터)';


--
-- Name: tb_purchase_request_dt_purchase_request_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_request_dt_purchase_request_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_request_dt_purchase_request_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_request_dt_purchase_request_detail_id_seq OWNED BY public.tb_purchase_request_dt.purchase_request_detail_id;


--
-- Name: tb_purchase_request_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_purchase_request_hd (
    purchase_request_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    request_no character varying(30) NOT NULL,
    request_dt date NOT NULL,
    requester_id bigint NOT NULL,
    request_dept_id bigint,
    status character varying(20) DEFAULT 'REQUESTED'::character varying NOT NULL,
    total_amt numeric(15,2) DEFAULT 0 NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_purchase_request_hd_status CHECK (((status)::text = ANY ((ARRAY['REQUESTED'::character varying, 'PARTIALLY_CONFIRMED'::character varying, 'CONFIRMED'::character varying])::text[]))),
    CONSTRAINT ck_purchase_request_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_purchase_request_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_purchase_request_hd IS '구매요청 헤더(확정 정보 포함)';


--
-- Name: COLUMN tb_purchase_request_hd.purchase_request_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.purchase_request_id IS '구매요청 내부 식별자(PK)';


--
-- Name: COLUMN tb_purchase_request_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.tenant_id IS '테넌트 ID(FK)';


--
-- Name: COLUMN tb_purchase_request_hd.request_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.request_no IS '구매요청번호(MR-yyyyMMdd-NNNN)';


--
-- Name: COLUMN tb_purchase_request_hd.request_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.request_dt IS '요청일';


--
-- Name: COLUMN tb_purchase_request_hd.requester_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.requester_id IS '요청자 사용자 ID(FK)';


--
-- Name: COLUMN tb_purchase_request_hd.request_dept_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.request_dept_id IS '요청부서 ID(FK)';


--
-- Name: COLUMN tb_purchase_request_hd.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.status IS 'REQUESTED 요청 / PARTIALLY_CONFIRMED 부분확정 / CONFIRMED 확정 (상세 확정 여부로 계산)';


--
-- Name: COLUMN tb_purchase_request_hd.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.total_amt IS '상세 금액 합계';


--
-- Name: COLUMN tb_purchase_request_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.remark IS '비고';


--
-- Name: COLUMN tb_purchase_request_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.use_at IS '사용여부(Y/N)';


--
-- Name: COLUMN tb_purchase_request_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.created_by IS '등록자';


--
-- Name: COLUMN tb_purchase_request_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_purchase_request_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.updated_by IS '수정자';


--
-- Name: COLUMN tb_purchase_request_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_purchase_request_hd.updated_at IS '수정일시';


--
-- Name: tb_purchase_request_hd_purchase_request_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_purchase_request_hd_purchase_request_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_purchase_request_hd_purchase_request_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_purchase_request_hd_purchase_request_id_seq OWNED BY public.tb_purchase_request_hd.purchase_request_id;


--
-- Name: tb_push_delivery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_push_delivery (
    delivery_id bigint NOT NULL,
    outbox_id bigint NOT NULL,
    subscription_id bigint NOT NULL,
    status character varying(24) DEFAULT 'PENDING'::character varying NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    next_attempt_at timestamp without time zone,
    lease_token uuid,
    lease_until timestamp without time zone,
    last_error_code character varying(40),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at timestamp without time zone,
    CONSTRAINT chk_push_delivery_attempt_count CHECK ((attempt_count >= 0)),
    CONSTRAINT chk_push_delivery_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying, 'RETRY_WAIT'::character varying, 'SENT'::character varying, 'PERMANENT_FAILURE'::character varying, 'EXHAUSTED'::character varying, 'SUPPRESSED'::character varying])::text[])))
);


--
-- Name: tb_push_delivery_delivery_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_push_delivery_delivery_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_push_delivery_delivery_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_push_delivery_delivery_id_seq OWNED BY public.tb_push_delivery.delivery_id;


--
-- Name: tb_push_outbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_push_outbox (
    outbox_id bigint NOT NULL,
    notification_id bigint NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    lease_token uuid,
    lease_until timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at timestamp without time zone,
    CONSTRAINT chk_push_outbox_attempt_count CHECK ((attempt_count >= 0)),
    CONSTRAINT chk_push_outbox_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying, 'EXPANDED'::character varying, 'NO_RECIPIENT'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying])::text[])))
);


--
-- Name: tb_push_outbox_outbox_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_push_outbox_outbox_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_push_outbox_outbox_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_push_outbox_outbox_id_seq OWNED BY public.tb_push_outbox.outbox_id;


--
-- Name: tb_push_subscription; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_push_subscription (
    subscription_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    user_id bigint NOT NULL,
    endpoint_hash bytea NOT NULL,
    endpoint_ciphertext bytea NOT NULL,
    keys_ciphertext bytea NOT NULL,
    encryption_key_version character varying(40) NOT NULL,
    status character varying(10) DEFAULT 'ACTIVE'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    inactive_at timestamp without time zone,
    CONSTRAINT chk_push_subscription_status CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'INACTIVE'::character varying])::text[])))
);


--
-- Name: tb_push_subscription_subscription_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_push_subscription_subscription_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_push_subscription_subscription_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_push_subscription_subscription_id_seq OWNED BY public.tb_push_subscription.subscription_id;


--
-- Name: tb_quality_inspection_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_quality_inspection_dt (
    quality_inspection_detail_id bigint CONSTRAINT tb_quality_inspection_dt_quality_inspection_detail_i_not_null NOT NULL,
    quality_inspection_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    purchase_arrival_detail_id bigint,
    arrival_no character varying(30) NOT NULL,
    purchase_order_detail_id bigint NOT NULL,
    material_id bigint NOT NULL,
    pass_qty numeric(15,2) DEFAULT 0 NOT NULL,
    fail_qty numeric(15,2) DEFAULT 0 NOT NULL,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_quality_inspection_dt_fail_qty CHECK ((fail_qty >= (0)::numeric)),
    CONSTRAINT ck_quality_inspection_dt_inspect_qty CHECK (((pass_qty + fail_qty) > (0)::numeric)),
    CONSTRAINT ck_quality_inspection_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_quality_inspection_dt_pass_qty CHECK ((pass_qty >= (0)::numeric))
);


--
-- Name: TABLE tb_quality_inspection_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_quality_inspection_dt IS '자재 수입검사 상세(가입고 행별 합격/불합격 수량)';


--
-- Name: COLUMN tb_quality_inspection_dt.quality_inspection_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.quality_inspection_detail_id IS '수입검사 상세 내부 식별자(PK)';


--
-- Name: COLUMN tb_quality_inspection_dt.quality_inspection_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.quality_inspection_id IS '수입검사 내부 식별자(FK)';


--
-- Name: COLUMN tb_quality_inspection_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.tenant_id IS '테넌트 ID(헤더 FK 범위)';


--
-- Name: COLUMN tb_quality_inspection_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.line_no IS '행 순번';


--
-- Name: COLUMN tb_quality_inspection_dt.purchase_arrival_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.purchase_arrival_detail_id IS '검사한 가입고 상세 ID(FK, 가입고 행이 삭제되면 NULL로 남아 검사 이력만 보존, 부분 검사로 같은 행에 여러 검사 가능)';


--
-- Name: COLUMN tb_quality_inspection_dt.arrival_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.arrival_no IS '가입고번호 복사본(이력·화면 표시용)';


--
-- Name: COLUMN tb_quality_inspection_dt.purchase_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.purchase_order_detail_id IS '연결 발주 상세 ID(FK, 발주 잔량에 불합격량을 더할 때 사용)';


--
-- Name: COLUMN tb_quality_inspection_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.material_id IS '품목 ID(FK)';


--
-- Name: COLUMN tb_quality_inspection_dt.pass_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.pass_qty IS '합격량(검사량 = 합격량 + 불합격량)';


--
-- Name: COLUMN tb_quality_inspection_dt.fail_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.fail_qty IS '불합격량(가입고 수량은 바꾸지 않고 발주 잔량에 더해 계산)';


--
-- Name: COLUMN tb_quality_inspection_dt.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.remark IS '비고';


--
-- Name: COLUMN tb_quality_inspection_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.created_by IS '등록자';


--
-- Name: COLUMN tb_quality_inspection_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_quality_inspection_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.updated_by IS '수정자';


--
-- Name: COLUMN tb_quality_inspection_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_dt.updated_at IS '수정일시';


--
-- Name: tb_quality_inspection_dt_quality_inspection_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_quality_inspection_dt_quality_inspection_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_quality_inspection_dt_quality_inspection_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_quality_inspection_dt_quality_inspection_detail_id_seq OWNED BY public.tb_quality_inspection_dt.quality_inspection_detail_id;


--
-- Name: tb_quality_inspection_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_quality_inspection_hd (
    quality_inspection_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    inspection_no character varying(30) NOT NULL,
    inspection_dt date NOT NULL,
    inspector_id bigint NOT NULL,
    inspector_dept_id bigint,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_quality_inspection_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_quality_inspection_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_quality_inspection_hd IS '자재 수입검사 헤더(검사번호 1건에 가입고 행 여러 개를 묶음)';


--
-- Name: COLUMN tb_quality_inspection_hd.quality_inspection_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.quality_inspection_id IS '수입검사 내부 식별자(PK)';


--
-- Name: COLUMN tb_quality_inspection_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.tenant_id IS '테넌트 ID(FK)';


--
-- Name: COLUMN tb_quality_inspection_hd.inspection_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.inspection_no IS '검사번호(QI-yyyyMMdd-NNNN)';


--
-- Name: COLUMN tb_quality_inspection_hd.inspection_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.inspection_dt IS '검사일';


--
-- Name: COLUMN tb_quality_inspection_hd.inspector_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.inspector_id IS '검사자 사용자 ID(FK)';


--
-- Name: COLUMN tb_quality_inspection_hd.inspector_dept_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.inspector_dept_id IS '검사자 부서 ID(FK)';


--
-- Name: COLUMN tb_quality_inspection_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.remark IS '비고';


--
-- Name: COLUMN tb_quality_inspection_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.use_at IS '사용여부(Y/N, N이면 검사 취소)';


--
-- Name: COLUMN tb_quality_inspection_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.created_by IS '등록자';


--
-- Name: COLUMN tb_quality_inspection_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_quality_inspection_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.updated_by IS '수정자';


--
-- Name: COLUMN tb_quality_inspection_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_quality_inspection_hd.updated_at IS '수정일시';


--
-- Name: tb_quality_inspection_hd_quality_inspection_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_quality_inspection_hd_quality_inspection_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_quality_inspection_hd_quality_inspection_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_quality_inspection_hd_quality_inspection_id_seq OWNED BY public.tb_quality_inspection_hd.quality_inspection_id;


--
-- Name: tb_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_role (
    role_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    role_code character varying(50) NOT NULL,
    role_nm character varying(100) NOT NULL,
    role_dc character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    is_system_role character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: tb_role_menu_permission; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_role_menu_permission (
    role_id bigint NOT NULL,
    menu_id bigint NOT NULL,
    permission_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: tb_role_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_role ALTER COLUMN role_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_role_role_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_sales_delivery_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_delivery_dt (
    sales_delivery_detail_id bigint NOT NULL,
    sales_delivery_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    delivery_type character varying(10) NOT NULL,
    line_no integer NOT NULL,
    material_id bigint NOT NULL,
    sales_order_id bigint,
    sales_order_detail_id bigint,
    delivery_qty numeric(19,6) NOT NULL,
    unit_price numeric(19,6) NOT NULL,
    supply_amt numeric(19,6) NOT NULL,
    vat_amt numeric(19,6) DEFAULT 0 NOT NULL,
    total_amt numeric(19,6) NOT NULL,
    sales_delivery_plan_detail_id bigint,
    revenue_closed_at timestamp without time zone,
    revenue_closed_by character varying(100),
    warehouse_id bigint,
    stock_status character varying(10) DEFAULT 'NA'::character varying NOT NULL,
    stock_processed_at timestamp without time zone,
    stock_processed_by character varying(100),
    CONSTRAINT ck_sales_delivery_dt_amounts CHECK (((unit_price >= (0)::numeric) AND (unit_price <> 'NaN'::numeric) AND (supply_amt >= (0)::numeric) AND (supply_amt <> 'NaN'::numeric) AND (vat_amt >= (0)::numeric) AND (vat_amt <> 'NaN'::numeric) AND (total_amt = (supply_amt + vat_amt)))),
    CONSTRAINT ck_sales_delivery_dt_line CHECK ((line_no > 0)),
    CONSTRAINT ck_sales_delivery_dt_qty CHECK (((delivery_qty > (0)::numeric) AND (delivery_qty <> 'NaN'::numeric))),
    CONSTRAINT ck_sales_delivery_dt_source CHECK (((((delivery_type)::text = 'DIRECT'::text) AND (sales_order_id IS NULL) AND (sales_order_detail_id IS NULL) AND (sales_delivery_plan_detail_id IS NULL)) OR (((delivery_type)::text = 'ORDER'::text) AND (sales_order_id IS NOT NULL) AND (sales_order_detail_id IS NOT NULL) AND (sales_delivery_plan_detail_id IS NOT NULL)))),
    CONSTRAINT ck_sales_delivery_dt_stock_status CHECK (((stock_status)::text = ANY ((ARRAY['NA'::character varying, 'APPLIED'::character varying, 'PENDING'::character varying])::text[])))
);


--
-- Name: TABLE tb_sales_delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_delivery_dt IS '납품등록 상세(품목별)';


--
-- Name: COLUMN tb_sales_delivery_dt.sales_delivery_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.sales_delivery_detail_id IS '납품 상세 식별자(PK)';


--
-- Name: COLUMN tb_sales_delivery_dt.sales_delivery_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.sales_delivery_id IS '납품 ID';


--
-- Name: COLUMN tb_sales_delivery_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.tenant_id IS '테넌트 ID(헤더/품목/수주 복합 FK)';


--
-- Name: COLUMN tb_sales_delivery_dt.delivery_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.delivery_type IS '헤더와 동일한 납품구분(복합 FK)';


--
-- Name: COLUMN tb_sales_delivery_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.line_no IS '납품서 내 상세 순번';


--
-- Name: COLUMN tb_sales_delivery_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.material_id IS '품목 ID';


--
-- Name: COLUMN tb_sales_delivery_dt.sales_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.sales_order_id IS '연결 수주 ID(직납품은 NULL)';


--
-- Name: COLUMN tb_sales_delivery_dt.sales_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.sales_order_detail_id IS '연결 수주 상세 ID(직납품은 NULL)';


--
-- Name: COLUMN tb_sales_delivery_dt.delivery_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.delivery_qty IS '납품수량(양수, 연결 수주 출하수량 반영)';


--
-- Name: COLUMN tb_sales_delivery_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.unit_price IS '납품단가';


--
-- Name: COLUMN tb_sales_delivery_dt.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.supply_amt IS '공급가액(수량 곱하기 단가, 소수 둘째 자리 반올림)';


--
-- Name: COLUMN tb_sales_delivery_dt.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.vat_amt IS '부가세액';


--
-- Name: COLUMN tb_sales_delivery_dt.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.total_amt IS '공급가액과 부가세액 합계';


--
-- Name: COLUMN tb_sales_delivery_dt.sales_delivery_plan_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.sales_delivery_plan_detail_id IS '연결 납품계획 상세 ID(ORDER 필수, DIRECT NULL)';


--
-- Name: COLUMN tb_sales_delivery_dt.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.warehouse_id IS '출고 창고. 재고 연계 이전 행은 NULL';


--
-- Name: COLUMN tb_sales_delivery_dt.stock_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.stock_status IS '재고 처리 상태: NA(재고 비대상·연계 이전), APPLIED(수불 반영), PENDING(반영 대기)';


--
-- Name: COLUMN tb_sales_delivery_dt.stock_processed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.stock_processed_at IS '재고 처리 일시';


--
-- Name: COLUMN tb_sales_delivery_dt.stock_processed_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_dt.stock_processed_by IS '재고 처리자';


--
-- Name: tb_sales_delivery_dt_sales_delivery_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_delivery_dt_sales_delivery_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_delivery_dt_sales_delivery_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_delivery_dt_sales_delivery_detail_id_seq OWNED BY public.tb_sales_delivery_dt.sales_delivery_detail_id;


--
-- Name: tb_sales_delivery_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_delivery_hd (
    sales_delivery_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    delivery_no character varying(30) NOT NULL,
    delivery_dt date NOT NULL,
    delivery_type character varying(10) NOT NULL,
    customer_id bigint NOT NULL,
    sales_order_id bigint,
    delivery_place character varying(200),
    delivery_method character varying(50),
    total_amt numeric(19,6) DEFAULT 0 NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_sales_delivery_hd_source CHECK (((((delivery_type)::text = 'DIRECT'::text) AND (sales_order_id IS NULL)) OR (((delivery_type)::text = 'ORDER'::text) AND (sales_order_id IS NOT NULL)))),
    CONSTRAINT ck_sales_delivery_hd_total CHECK (((total_amt >= (0)::numeric) AND (total_amt <> 'NaN'::numeric))),
    CONSTRAINT ck_sales_delivery_hd_use CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_sales_delivery_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_delivery_hd IS '납품등록 헤더(수주납품/직납품)';


--
-- Name: COLUMN tb_sales_delivery_hd.sales_delivery_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.sales_delivery_id IS '납품 내부 식별자(PK)';


--
-- Name: COLUMN tb_sales_delivery_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_sales_delivery_hd.delivery_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.delivery_no IS '테넌트별 유일 납품번호';


--
-- Name: COLUMN tb_sales_delivery_hd.delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.delivery_dt IS '납품일자';


--
-- Name: COLUMN tb_sales_delivery_hd.delivery_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.delivery_type IS '납품구분(ORDER 수주납품, DIRECT 직납품)';


--
-- Name: COLUMN tb_sales_delivery_hd.customer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.customer_id IS '거래처 ID(테넌트 복합 FK)';


--
-- Name: COLUMN tb_sales_delivery_hd.sales_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.sales_order_id IS '연결 수주 ID(직납품은 NULL)';


--
-- Name: COLUMN tb_sales_delivery_hd.delivery_place; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.delivery_place IS '납품장소';


--
-- Name: COLUMN tb_sales_delivery_hd.delivery_method; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.delivery_method IS '배송방법';


--
-- Name: COLUMN tb_sales_delivery_hd.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.total_amt IS '납품 상세 합계금액 합산';


--
-- Name: COLUMN tb_sales_delivery_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.remark IS '비고';


--
-- Name: COLUMN tb_sales_delivery_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.use_at IS '사용여부(Y/N), 삭제는 N';


--
-- Name: COLUMN tb_sales_delivery_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.created_by IS '등록자 로그인 코드';


--
-- Name: COLUMN tb_sales_delivery_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_sales_delivery_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.updated_by IS '수정자 로그인 코드';


--
-- Name: COLUMN tb_sales_delivery_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_hd.updated_at IS '수정일시';


--
-- Name: tb_sales_delivery_hd_sales_delivery_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_delivery_hd_sales_delivery_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_delivery_hd_sales_delivery_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_delivery_hd_sales_delivery_id_seq OWNED BY public.tb_sales_delivery_hd.sales_delivery_id;


--
-- Name: tb_sales_delivery_lot_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_delivery_lot_dt (
    sales_delivery_lot_id bigint NOT NULL,
    sales_delivery_detail_id bigint NOT NULL,
    sales_delivery_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    warehouse_id bigint NOT NULL,
    lot_seq integer NOT NULL,
    location_code character varying(50) DEFAULT ''::character varying NOT NULL,
    lot_id bigint NOT NULL,
    delivery_qty numeric(19,6) NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_sales_delivery_lot_dt_location CHECK (((location_code)::text = btrim((location_code)::text))),
    CONSTRAINT ck_sales_delivery_lot_dt_qty CHECK (((delivery_qty > (0)::numeric) AND (delivery_qty <> 'NaN'::numeric))),
    CONSTRAINT ck_sales_delivery_lot_dt_seq CHECK ((lot_seq > 0))
);


--
-- Name: TABLE tb_sales_delivery_lot_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_delivery_lot_dt IS '납품 상세 LOT·Location 분할 행(수불 이력 SALES_DELIVERY의 원천 상세)';


--
-- Name: COLUMN tb_sales_delivery_lot_dt.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_lot_dt.location_code IS '출고 Location(WMS 미사용 빈 문자열)';


--
-- Name: COLUMN tb_sales_delivery_lot_dt.lot_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_lot_dt.lot_id IS '출고 LOT. LOT 미관리 품목은 tb_material_lot의 공용 고정 LOT 행을 쓴다';


--
-- Name: tb_sales_delivery_lot_dt_sales_delivery_lot_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_delivery_lot_dt_sales_delivery_lot_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_delivery_lot_dt_sales_delivery_lot_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_delivery_lot_dt_sales_delivery_lot_id_seq OWNED BY public.tb_sales_delivery_lot_dt.sales_delivery_lot_id;


--
-- Name: tb_sales_delivery_plan_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_delivery_plan_dt (
    sales_delivery_plan_detail_id bigint CONSTRAINT tb_sales_delivery_plan_dt_sales_delivery_plan_detail_i_not_null NOT NULL,
    sales_delivery_plan_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    sales_order_id bigint NOT NULL,
    sales_order_detail_id bigint NOT NULL,
    material_id bigint NOT NULL,
    line_no integer NOT NULL,
    plan_dt date,
    planned_qty numeric(19,6) NOT NULL,
    delivered_qty numeric(19,6) DEFAULT 0 NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_sales_delivery_plan_dt_delivered CHECK (((delivered_qty >= (0)::numeric) AND (delivered_qty <> 'NaN'::numeric))),
    CONSTRAINT ck_sales_delivery_plan_dt_line CHECK ((line_no > 0)),
    CONSTRAINT ck_sales_delivery_plan_dt_planned CHECK (((planned_qty > (0)::numeric) AND (planned_qty <> 'NaN'::numeric)))
);


--
-- Name: TABLE tb_sales_delivery_plan_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_delivery_plan_dt IS '수주상세별 납품예정일/계획수량(분할계획 가능)';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.sales_delivery_plan_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.sales_delivery_plan_detail_id IS '납품계획 상세 식별자(PK)';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.sales_delivery_plan_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.sales_delivery_plan_id IS '납품계획 헤더 ID';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.sales_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.sales_order_id IS '원 수주 ID';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.sales_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.sales_order_detail_id IS '원 수주상세 ID';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.material_id IS '수주상세의 품목 ID';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.line_no IS '계획상세 순번';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.plan_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.plan_dt IS '납품 예정일(NULL은 미정)';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.planned_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.planned_qty IS '계획 수량';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.delivered_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.delivered_qty IS '실제 누적납품수량. WARN 정책에서는 계획수량 초과 가능, 기준수량은 유지';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.created_by IS '등록자 로그인 코드';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.created_at IS '등록 일시';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.updated_by IS '수정자 로그인 코드';


--
-- Name: COLUMN tb_sales_delivery_plan_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_dt.updated_at IS '수정 일시';


--
-- Name: tb_sales_delivery_plan_dt_sales_delivery_plan_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_delivery_plan_dt_sales_delivery_plan_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_delivery_plan_dt_sales_delivery_plan_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_delivery_plan_dt_sales_delivery_plan_detail_id_seq OWNED BY public.tb_sales_delivery_plan_dt.sales_delivery_plan_detail_id;


--
-- Name: tb_sales_delivery_plan_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_delivery_plan_hd (
    sales_delivery_plan_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    plan_no character varying(30) NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_sales_delivery_plan_hd_use CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_sales_delivery_plan_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_delivery_plan_hd IS '수주별 납품계획 헤더(수주당 하나)';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.sales_delivery_plan_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.sales_delivery_plan_id IS '납품계획 내부 식별자(PK)';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.plan_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.plan_no IS '테넌트별 유일 납품계획번호';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.use_at IS '사용 여부(Y/N)';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.created_by IS '등록자 로그인 코드';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.created_at IS '등록 일시';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.updated_by IS '수정자 로그인 코드';


--
-- Name: COLUMN tb_sales_delivery_plan_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_delivery_plan_hd.updated_at IS '수정 일시';


--
-- Name: tb_sales_delivery_plan_hd_sales_delivery_plan_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_delivery_plan_hd_sales_delivery_plan_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_delivery_plan_hd_sales_delivery_plan_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_delivery_plan_hd_sales_delivery_plan_id_seq OWNED BY public.tb_sales_delivery_plan_hd.sales_delivery_plan_id;


--
-- Name: tb_sales_destination; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_destination (
    sales_destination_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    destination_code character varying(30) NOT NULL,
    destination_name character varying(200) NOT NULL,
    business_no character varying(40),
    address character varying(500),
    contact_name character varying(100),
    mobile_no character varying(40),
    telephone_no character varying(40),
    facsimile_no character varying(40),
    remark character varying(1000),
    created_by character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone
);


--
-- Name: tb_sales_destination_sales_destination_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_destination_sales_destination_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_destination_sales_destination_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_destination_sales_destination_id_seq OWNED BY public.tb_sales_destination.sales_destination_id;


--
-- Name: tb_sales_order_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_order_dt (
    sales_order_detail_id bigint NOT NULL,
    sales_order_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    material_id bigint NOT NULL,
    order_qty numeric(19,6) NOT NULL,
    unit_price numeric(19,6) NOT NULL,
    supply_amt numeric(19,6) NOT NULL,
    vat_amt numeric(19,6) DEFAULT 0,
    total_amt numeric(19,6) NOT NULL,
    delivery_dt date,
    shipped_qty numeric(19,6) DEFAULT 0,
    line_status character varying(20) DEFAULT '대기'::character varying,
    CONSTRAINT ck_sales_order_dt_shipped_nonnegative CHECK (((shipped_qty IS NULL) OR ((shipped_qty >= (0)::numeric) AND (shipped_qty <> 'NaN'::numeric))))
);


--
-- Name: TABLE tb_sales_order_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_order_dt IS '수주등록 상세(품목별)';


--
-- Name: COLUMN tb_sales_order_dt.sales_order_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.sales_order_detail_id IS '수주상세 내부 식별자(PK)';


--
-- Name: COLUMN tb_sales_order_dt.sales_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.sales_order_id IS '수주 내부 식별자(FK)';


--
-- Name: COLUMN tb_sales_order_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.tenant_id IS '테넌트 ID(헤더 FK 범위)';


--
-- Name: COLUMN tb_sales_order_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.line_no IS '수주라인번호';


--
-- Name: COLUMN tb_sales_order_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.material_id IS '품목 ID(FK)';


--
-- Name: COLUMN tb_sales_order_dt.order_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.order_qty IS '수주수량';


--
-- Name: COLUMN tb_sales_order_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.unit_price IS '수주단가';


--
-- Name: COLUMN tb_sales_order_dt.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.supply_amt IS '공급가액';


--
-- Name: COLUMN tb_sales_order_dt.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.vat_amt IS '부가세액';


--
-- Name: COLUMN tb_sales_order_dt.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.total_amt IS '라인 합계금액(공급가액+부가세)';


--
-- Name: COLUMN tb_sales_order_dt.delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.delivery_dt IS '라인 납기일자';


--
-- Name: COLUMN tb_sales_order_dt.shipped_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.shipped_qty IS '출하완료수량';


--
-- Name: COLUMN tb_sales_order_dt.line_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_dt.line_status IS '라인상태';


--
-- Name: tb_sales_order_dt_sales_order_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_order_dt_sales_order_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_order_dt_sales_order_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_order_dt_sales_order_detail_id_seq OWNED BY public.tb_sales_order_dt.sales_order_detail_id;


--
-- Name: tb_sales_order_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_order_hd (
    sales_order_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    order_no character varying(30) NOT NULL,
    order_dt date NOT NULL,
    customer_id bigint NOT NULL,
    quot_no character varying(30),
    delivery_dt date,
    delivery_place character varying(200),
    delivery_method character varying(50),
    status character varying(20) DEFAULT '수주등록'::character varying NOT NULL,
    total_amt numeric(19,6) DEFAULT 0,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    sales_destination_id bigint,
    billing_customer_id bigint,
    receipt_method character varying(30),
    order_type character varying(30),
    tax_type character varying(20) DEFAULT 'TAXABLE'::character varying NOT NULL,
    vat_included_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    CONSTRAINT ck_sales_order_hd_status CHECK (((status)::text = ANY ((ARRAY['수주등록'::character varying, '생산대기'::character varying, '생산중'::character varying, '출하완료'::character varying, '취소'::character varying])::text[]))),
    CONSTRAINT ck_sales_order_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_sales_order_hd_vat_included_at CHECK ((vat_included_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_sales_order_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_order_hd IS '수주등록 헤더';


--
-- Name: COLUMN tb_sales_order_hd.sales_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.sales_order_id IS '수주 내부 식별자(PK)';


--
-- Name: COLUMN tb_sales_order_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.tenant_id IS '테넌트 ID(FK)';


--
-- Name: COLUMN tb_sales_order_hd.order_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.order_no IS '테넌트별 유일 수주번호';


--
-- Name: COLUMN tb_sales_order_hd.order_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.order_dt IS '수주일자';


--
-- Name: COLUMN tb_sales_order_hd.customer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.customer_id IS '거래처 ID(FK)';


--
-- Name: COLUMN tb_sales_order_hd.quot_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.quot_no IS '견적번호(현재 견적 테이블 FK 없음)';


--
-- Name: COLUMN tb_sales_order_hd.delivery_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.delivery_dt IS '헤더 납기일자';


--
-- Name: COLUMN tb_sales_order_hd.delivery_place; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.delivery_place IS '납품장소';


--
-- Name: COLUMN tb_sales_order_hd.delivery_method; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.delivery_method IS '배송방법';


--
-- Name: COLUMN tb_sales_order_hd.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.status IS '수주상태';


--
-- Name: COLUMN tb_sales_order_hd.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.total_amt IS '수주 총금액';


--
-- Name: COLUMN tb_sales_order_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.remark IS '비고';


--
-- Name: COLUMN tb_sales_order_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.use_at IS '사용여부(Y/N)';


--
-- Name: COLUMN tb_sales_order_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.created_by IS '등록자';


--
-- Name: COLUMN tb_sales_order_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_sales_order_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.updated_by IS '수정자';


--
-- Name: COLUMN tb_sales_order_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.updated_at IS '수정일시';


--
-- Name: COLUMN tb_sales_order_hd.receipt_method; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.receipt_method IS '접수방법 (공통코드 SALES_RECEIPT_METHOD의 item_code)';


--
-- Name: COLUMN tb_sales_order_hd.order_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.order_type IS '수주구분 (공통코드 SALES_ORDER_TYPE의 item_code)';


--
-- Name: COLUMN tb_sales_order_hd.tax_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.tax_type IS '부가세구분 (공통코드 SALES_TAX_TYPE의 item_code: TAXABLE 과세, ZERO_RATED 영세, EXEMPT 면세)';


--
-- Name: COLUMN tb_sales_order_hd.vat_included_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_order_hd.vat_included_at IS '부가세 포함 여부 (Y/N). 과세(TAXABLE)에서만 Y 허용은 서비스에서 검증';


--
-- Name: tb_sales_order_hd_sales_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_order_hd_sales_order_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_order_hd_sales_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_order_hd_sales_order_id_seq OWNED BY public.tb_sales_order_hd.sales_order_id;


--
-- Name: tb_sales_quotation_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_quotation_dt (
    quotation_detail_id bigint NOT NULL,
    quotation_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    material_id bigint,
    material_code character varying(20),
    material_name character varying(200) NOT NULL,
    material_spec character varying(100),
    unit character varying(6),
    quotation_qty numeric(19,6) NOT NULL,
    unit_price numeric(19,6),
    line_amt numeric(19,6) NOT NULL,
    remark character varying(500),
    CONSTRAINT ck_sales_quotation_dt_line_amt CHECK ((line_amt >= (0)::numeric)),
    CONSTRAINT ck_sales_quotation_dt_line_no CHECK ((line_no > 0)),
    CONSTRAINT ck_sales_quotation_dt_qty CHECK ((quotation_qty > (0)::numeric)),
    CONSTRAINT ck_sales_quotation_dt_unit_price CHECK ((unit_price >= (0)::numeric))
);


--
-- Name: TABLE tb_sales_quotation_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_quotation_dt IS '견적서 상세(품목별)';


--
-- Name: COLUMN tb_sales_quotation_dt.quotation_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.quotation_detail_id IS '견적 상세 내부 식별자(PK)';


--
-- Name: COLUMN tb_sales_quotation_dt.quotation_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.quotation_id IS '견적 내부 식별자(FK)';


--
-- Name: COLUMN tb_sales_quotation_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.tenant_id IS '테넌트 ID(헤더와 동일 범위)';


--
-- Name: COLUMN tb_sales_quotation_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.line_no IS '견적 라인 번호';


--
-- Name: COLUMN tb_sales_quotation_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.material_id IS '선택한 마스터 품목 ID; 직접 입력 시 NULL';


--
-- Name: COLUMN tb_sales_quotation_dt.material_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.material_code IS '품목코드 스냅샷';


--
-- Name: COLUMN tb_sales_quotation_dt.material_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.material_name IS '품목명 스냅샷';


--
-- Name: COLUMN tb_sales_quotation_dt.material_spec; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.material_spec IS '품목규격 스냅샷';


--
-- Name: COLUMN tb_sales_quotation_dt.unit; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.unit IS '단위 스냅샷';


--
-- Name: COLUMN tb_sales_quotation_dt.quotation_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.quotation_qty IS '견적수량';


--
-- Name: COLUMN tb_sales_quotation_dt.unit_price; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.unit_price IS '견적단가';


--
-- Name: COLUMN tb_sales_quotation_dt.line_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.line_amt IS '견적 상세 금액';


--
-- Name: COLUMN tb_sales_quotation_dt.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_dt.remark IS '상세 비고';


--
-- Name: tb_sales_quotation_dt_quotation_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_quotation_dt_quotation_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_quotation_dt_quotation_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_quotation_dt_quotation_detail_id_seq OWNED BY public.tb_sales_quotation_dt.quotation_detail_id;


--
-- Name: tb_sales_quotation_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_quotation_hd (
    quotation_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    quotation_no character varying(30) NOT NULL,
    quotation_dt date NOT NULL,
    submit_dt date,
    customer_id bigint NOT NULL,
    customer_reference character varying(100),
    incoterms character varying(50),
    payment_term character varying(100),
    valid_term character varying(100),
    currency_code character varying(10),
    remark character varying(500),
    supply_amt numeric(19,6) DEFAULT 0 NOT NULL,
    vat_amt numeric(19,6) DEFAULT 0 NOT NULL,
    total_amt numeric(19,6) DEFAULT 0 NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_sales_quotation_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_sales_quotation_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_sales_quotation_hd IS '견적서 헤더';


--
-- Name: COLUMN tb_sales_quotation_hd.quotation_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.quotation_id IS '견적 내부 식별자(PK)';


--
-- Name: COLUMN tb_sales_quotation_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.tenant_id IS '테넌트 ID(FK)';


--
-- Name: COLUMN tb_sales_quotation_hd.quotation_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.quotation_no IS '테넌트별 견적번호';


--
-- Name: COLUMN tb_sales_quotation_hd.quotation_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.quotation_dt IS '견적작성일';


--
-- Name: COLUMN tb_sales_quotation_hd.submit_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.submit_dt IS '견적제출일';


--
-- Name: COLUMN tb_sales_quotation_hd.customer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.customer_id IS '거래처 ID(FK)';


--
-- Name: COLUMN tb_sales_quotation_hd.customer_reference; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.customer_reference IS '거래처 참조';


--
-- Name: COLUMN tb_sales_quotation_hd.incoterms; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.incoterms IS '인코텀즈';


--
-- Name: COLUMN tb_sales_quotation_hd.payment_term; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.payment_term IS '결제조건';


--
-- Name: COLUMN tb_sales_quotation_hd.valid_term; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.valid_term IS '견적유효기간';


--
-- Name: COLUMN tb_sales_quotation_hd.currency_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.currency_code IS '화폐단위';


--
-- Name: COLUMN tb_sales_quotation_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.remark IS '비고';


--
-- Name: COLUMN tb_sales_quotation_hd.supply_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.supply_amt IS '공급가액 합계';


--
-- Name: COLUMN tb_sales_quotation_hd.vat_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.vat_amt IS '부가세 합계';


--
-- Name: COLUMN tb_sales_quotation_hd.total_amt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.total_amt IS '견적 총액';


--
-- Name: COLUMN tb_sales_quotation_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.use_at IS '사용여부(Y/N)';


--
-- Name: COLUMN tb_sales_quotation_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.created_by IS '등록자 로그인 코드';


--
-- Name: COLUMN tb_sales_quotation_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_sales_quotation_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.updated_by IS '수정자 로그인 코드';


--
-- Name: COLUMN tb_sales_quotation_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_quotation_hd.updated_at IS '수정일시';


--
-- Name: tb_sales_quotation_hd_quotation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_quotation_hd_quotation_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_quotation_hd_quotation_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_quotation_hd_quotation_id_seq OWNED BY public.tb_sales_quotation_hd.quotation_id;


--
-- Name: tb_sales_statement_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_statement_dt (
    sales_statement_detail_id bigint NOT NULL,
    sales_statement_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    material_code character varying(100),
    material_name character varying(300),
    material_spec character varying(500),
    unit character varying(50),
    delivery_qty numeric(19,6) NOT NULL,
    unit_price numeric(19,6) NOT NULL,
    supply_amt numeric(19,6) NOT NULL,
    vat_amt numeric(19,6) NOT NULL,
    total_amt numeric(19,6) NOT NULL,
    sales_delivery_detail_id bigint,
    CONSTRAINT tb_sales_statement_dt_line_no_check CHECK ((line_no > 0))
);


--
-- Name: tb_sales_statement_dt_sales_statement_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_statement_dt_sales_statement_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_statement_dt_sales_statement_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_statement_dt_sales_statement_detail_id_seq OWNED BY public.tb_sales_statement_dt.sales_statement_detail_id;


--
-- Name: tb_sales_statement_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_sales_statement_hd (
    sales_statement_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    sales_delivery_id bigint NOT NULL,
    statement_no character varying(30) NOT NULL,
    statement_dt date NOT NULL,
    delivery_no character varying(30) NOT NULL,
    delivery_dt date NOT NULL,
    delivery_type character varying(10) NOT NULL,
    order_no character varying(30),
    supplier_name character varying(200) NOT NULL,
    supplier_business_no character varying(20),
    supplier_president_name character varying(100),
    supplier_business_type character varying(200),
    supplier_business_category character varying(200),
    supplier_post_code character varying(20),
    supplier_address character varying(500),
    supplier_telephone_no character varying(50),
    supplier_facsimile_no character varying(50),
    customer_code character varying(50),
    customer_name character varying(200),
    customer_business_no character varying(20),
    customer_president_name character varying(100),
    customer_business_type character varying(200),
    customer_business_category character varying(200),
    customer_post_code character varying(20),
    customer_address character varying(500),
    customer_telephone_no character varying(50),
    customer_facsimile_no character varying(50),
    total_amt numeric(19,6) NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    supplier_stamp_image text,
    issue_source character varying(10) DEFAULT 'MANUAL'::character varying NOT NULL,
    CONSTRAINT ck_sales_statement_hd_issue_source CHECK (((issue_source)::text = ANY ((ARRAY['AUTO'::character varying, 'MANUAL'::character varying])::text[]))),
    CONSTRAINT tb_sales_statement_hd_use_at_check CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: COLUMN tb_sales_statement_hd.issue_source; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_sales_statement_hd.issue_source IS '발행 구분: AUTO=출하등록 시 시스템 자동 발행, MANUAL=사용자 발행. 출하 삭제 시 AUTO만 연쇄 삭제한다';


--
-- Name: tb_sales_statement_hd_sales_statement_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_sales_statement_hd_sales_statement_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_sales_statement_hd_sales_statement_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_sales_statement_hd_sales_statement_id_seq OWNED BY public.tb_sales_statement_hd.sales_statement_id;


--
-- Name: tb_stock_closing; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_stock_closing (
    closing_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    action_type character varying(10) NOT NULL,
    closing_type character varying(10),
    closing_value character varying(10),
    closing_dt date,
    remark character varying(500),
    created_by character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_stock_closing_action CHECK (((action_type)::text = ANY ((ARRAY['CLOSE'::character varying, 'RELEASE'::character varying])::text[]))),
    CONSTRAINT ck_stock_closing_shape CHECK (((((action_type)::text = 'CLOSE'::text) AND (closing_type IS NOT NULL) AND (closing_value IS NOT NULL) AND (closing_dt IS NOT NULL)) OR (((action_type)::text = 'RELEASE'::text) AND (closing_type IS NULL) AND (closing_value IS NULL) AND (closing_dt IS NULL)))),
    CONSTRAINT ck_stock_closing_type CHECK (((closing_type IS NULL) OR ((closing_type)::text = ANY ((ARRAY['day'::character varying, 'month'::character varying, 'year'::character varying])::text[]))))
);


--
-- Name: TABLE tb_stock_closing; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_stock_closing IS '재고 입출마감 이력(추가 전용). 최신 행의 closing_dt 이하 일자는 입출고 등록·수정·취소가 제한된다';


--
-- Name: COLUMN tb_stock_closing.closing_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.closing_id IS '마감 이력 ID(PK)';


--
-- Name: COLUMN tb_stock_closing.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_stock_closing.action_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.action_type IS 'CLOSE 마감 지정 / RELEASE 마감 해제';


--
-- Name: COLUMN tb_stock_closing.closing_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.closing_type IS '지정 당시 정책(STOCK_CLOSING_TYPE) 값: day/month/year';


--
-- Name: COLUMN tb_stock_closing.closing_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.closing_value IS '입력 값(yyyy-MM-dd / yyyy-MM / yyyy)';


--
-- Name: COLUMN tb_stock_closing.closing_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.closing_dt IS '제한 기준일(포함). 이 일자 이하의 입출고가 제한된다';


--
-- Name: COLUMN tb_stock_closing.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.remark IS '비고';


--
-- Name: COLUMN tb_stock_closing.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.created_by IS '처리자 로그인 ID';


--
-- Name: COLUMN tb_stock_closing.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_closing.created_at IS '처리일시';


--
-- Name: tb_stock_closing_closing_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_stock_closing_closing_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_stock_closing_closing_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_stock_closing_closing_id_seq OWNED BY public.tb_stock_closing.closing_id;


--
-- Name: tb_stock_ledger; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_stock_ledger (
    stock_ledger_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    posting_dt date NOT NULL,
    io_type character varying(50) NOT NULL,
    io_sign smallint NOT NULL,
    io_qty numeric(19,6) NOT NULL,
    warehouse_id bigint NOT NULL,
    location_code character varying(50) DEFAULT ''::character varying NOT NULL,
    material_id bigint NOT NULL,
    lot_id bigint NOT NULL,
    source_type character varying(50),
    source_id bigint,
    source_detail_id bigint,
    source_no character varying(50),
    reverse_ledger_id bigint,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_stock_ledger_io_qty CHECK ((io_qty > (0)::numeric)),
    CONSTRAINT ck_stock_ledger_io_sign CHECK ((io_sign = ANY (ARRAY[1, '-1'::integer]))),
    CONSTRAINT ck_stock_ledger_io_type CHECK (((io_type)::text = ANY ((ARRAY['OPENING'::character varying, 'PURCHASE_RECEIPT'::character varying, 'PURCHASE_OUTBOUND'::character varying, 'TRANSFER_IN'::character varying, 'TRANSFER_OUT'::character varying, 'ADJUST_IN'::character varying, 'ADJUST_OUT'::character varying, 'RETURN_OUT'::character varying, 'SALES_DELIVERY'::character varying])::text[]))),
    CONSTRAINT ck_stock_ledger_location CHECK (((location_code)::text = btrim((location_code)::text))),
    CONSTRAINT ck_stock_ledger_not_self_reverse CHECK (((reverse_ledger_id IS NULL) OR (reverse_ledger_id <> stock_ledger_id))),
    CONSTRAINT ck_stock_ledger_sign_rule CHECK ((io_sign = (
CASE
    WHEN ((io_type)::text = ANY ((ARRAY['OPENING'::character varying, 'PURCHASE_RECEIPT'::character varying, 'TRANSFER_IN'::character varying, 'ADJUST_IN'::character varying])::text[])) THEN 1
    ELSE '-1'::integer
END *
CASE
    WHEN (reverse_ledger_id IS NULL) THEN 1
    ELSE '-1'::integer
END)))
);


--
-- Name: TABLE tb_stock_ledger; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_stock_ledger IS '재고 수불 이력(원장). 추가만 하며 취소·수정은 반대분개 행으로 기록';


--
-- Name: COLUMN tb_stock_ledger.stock_ledger_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.stock_ledger_id IS '수불 이력 ID(PK)';


--
-- Name: COLUMN tb_stock_ledger.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_stock_ledger.posting_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.posting_dt IS '수불일자. 년월별 재고의 귀속 월 기준';


--
-- Name: COLUMN tb_stock_ledger.io_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.io_type IS '입출 유형(OPENING 기초, PURCHASE_RECEIPT 구매입고, PURCHASE_OUTBOUND 출고, TRANSFER_IN/OUT 이동, ADJUST_IN/OUT 조정, RETURN_OUT 반품)';


--
-- Name: COLUMN tb_stock_ledger.io_sign; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.io_sign IS '방향(+1 증가, -1 감소). 반대분개는 원 유형의 반대 부호';


--
-- Name: COLUMN tb_stock_ledger.io_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.io_qty IS '수불 수량(항상 양수)';


--
-- Name: COLUMN tb_stock_ledger.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.warehouse_id IS '창고 ID';


--
-- Name: COLUMN tb_stock_ledger.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.location_code IS 'Location 코드. WMS 정책(WAREHOUSE_MANAGE_LOCATION) 미사용이면 빈 문자열';


--
-- Name: COLUMN tb_stock_ledger.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.material_id IS '품목 ID';


--
-- Name: COLUMN tb_stock_ledger.lot_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.lot_id IS 'LOT ID(tb_material_lot)';


--
-- Name: COLUMN tb_stock_ledger.source_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.source_type IS '원천 문서 종류(PURCHASE_RECEIPT, PURCHASE_OUTBOUND 등)';


--
-- Name: COLUMN tb_stock_ledger.source_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.source_id IS '원천 문서 헤더 ID';


--
-- Name: COLUMN tb_stock_ledger.source_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.source_detail_id IS '원천 문서 상세 ID';


--
-- Name: COLUMN tb_stock_ledger.source_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.source_no IS '원천 문서번호(MI-…, MO-…)';


--
-- Name: COLUMN tb_stock_ledger.reverse_ledger_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.reverse_ledger_id IS '반대분개일 때 취소 대상 수불 이력 ID. 원 이력당 1건';


--
-- Name: COLUMN tb_stock_ledger.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.remark IS '비고';


--
-- Name: COLUMN tb_stock_ledger.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_stock_ledger.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_ledger.created_at IS '등록일시';


--
-- Name: tb_stock_ledger_stock_ledger_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_stock_ledger_stock_ledger_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_stock_ledger_stock_ledger_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_stock_ledger_stock_ledger_id_seq OWNED BY public.tb_stock_ledger.stock_ledger_id;


--
-- Name: tb_stock_monthly; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_stock_monthly (
    stock_monthly_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    stock_month character varying(6) NOT NULL,
    warehouse_id bigint NOT NULL,
    location_code character varying(50) DEFAULT ''::character varying NOT NULL,
    material_id bigint NOT NULL,
    lot_id bigint NOT NULL,
    begin_qty numeric(19,6) DEFAULT 0 NOT NULL,
    in_qty numeric(19,6) DEFAULT 0 NOT NULL,
    out_qty numeric(19,6) DEFAULT 0 NOT NULL,
    end_qty numeric(19,6) DEFAULT 0 NOT NULL,
    closed_at timestamp without time zone,
    closed_by character varying(100),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_stock_monthly_balance CHECK ((end_qty = ((begin_qty + in_qty) - out_qty))),
    CONSTRAINT ck_stock_monthly_closed CHECK (((closed_at IS NULL) = (closed_by IS NULL))),
    CONSTRAINT ck_stock_monthly_in_out CHECK (((in_qty >= (0)::numeric) AND (out_qty >= (0)::numeric))),
    CONSTRAINT ck_stock_monthly_location CHECK (((location_code)::text = btrim((location_code)::text))),
    CONSTRAINT ck_stock_monthly_stock_month CHECK (((stock_month)::text ~ '^[0-9]{4}(0[1-9]|1[0-2])$'::text))
);


--
-- Name: TABLE tb_stock_monthly; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_stock_monthly IS '년월별 재고(기초·입고·출고·기말). 기초재고 입력, 월보고, 월 마감에 사용';


--
-- Name: COLUMN tb_stock_monthly.stock_monthly_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.stock_monthly_id IS '년월별 재고 ID(PK)';


--
-- Name: COLUMN tb_stock_monthly.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_stock_monthly.stock_month; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.stock_month IS '재고 년월(YYYYMM)';


--
-- Name: COLUMN tb_stock_monthly.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.warehouse_id IS '창고 ID';


--
-- Name: COLUMN tb_stock_monthly.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.location_code IS 'Location 코드. WMS 정책 미사용이면 빈 문자열';


--
-- Name: COLUMN tb_stock_monthly.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.material_id IS '품목 ID';


--
-- Name: COLUMN tb_stock_monthly.lot_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.lot_id IS 'LOT ID(tb_material_lot)';


--
-- Name: COLUMN tb_stock_monthly.begin_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.begin_qty IS '월 기초 수량(전월 기말 또는 기초재고 입력)';


--
-- Name: COLUMN tb_stock_monthly.in_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.in_qty IS '월 입고 수량 합계(증가 유형)';


--
-- Name: COLUMN tb_stock_monthly.out_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.out_qty IS '월 출고 수량 합계(감소 유형)';


--
-- Name: COLUMN tb_stock_monthly.end_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.end_qty IS '월 기말 수량 = 기초 + 입고 - 출고';


--
-- Name: COLUMN tb_stock_monthly.closed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.closed_at IS '월 마감 일시. 마감된 월의 수불일자로는 입출 불가';


--
-- Name: COLUMN tb_stock_monthly.closed_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.closed_by IS '월 마감자 로그인 ID';


--
-- Name: COLUMN tb_stock_monthly.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_stock_monthly.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.created_at IS '등록일시';


--
-- Name: COLUMN tb_stock_monthly.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.updated_by IS '최종 수정자 로그인 ID';


--
-- Name: COLUMN tb_stock_monthly.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_monthly.updated_at IS '최종 수정일시';


--
-- Name: tb_stock_monthly_stock_monthly_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_stock_monthly_stock_monthly_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_stock_monthly_stock_monthly_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_stock_monthly_stock_monthly_id_seq OWNED BY public.tb_stock_monthly.stock_monthly_id;


--
-- Name: tb_stock_onhand; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_stock_onhand (
    stock_onhand_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    warehouse_id bigint NOT NULL,
    location_code character varying(50) DEFAULT ''::character varying NOT NULL,
    material_id bigint NOT NULL,
    lot_id bigint NOT NULL,
    stock_qty numeric(19,6) DEFAULT 0 NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_stock_onhand_location CHECK (((location_code)::text = btrim((location_code)::text)))
);


--
-- Name: TABLE tb_stock_onhand; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_stock_onhand IS '현재고(창고+Location+품목+LOT 단위). 수불 이력과 같은 트랜잭션에서 증감';


--
-- Name: COLUMN tb_stock_onhand.stock_onhand_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.stock_onhand_id IS '현재고 ID(PK)';


--
-- Name: COLUMN tb_stock_onhand.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_stock_onhand.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.warehouse_id IS '창고 ID';


--
-- Name: COLUMN tb_stock_onhand.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.location_code IS 'Location 코드. WMS 정책 미사용이면 빈 문자열';


--
-- Name: COLUMN tb_stock_onhand.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.material_id IS '품목 ID';


--
-- Name: COLUMN tb_stock_onhand.lot_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.lot_id IS 'LOT ID(tb_material_lot)';


--
-- Name: COLUMN tb_stock_onhand.stock_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.stock_qty IS '현재 재고 수량. 마이너스 허용 여부는 서비스·정책에서 판단';


--
-- Name: COLUMN tb_stock_onhand.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.created_by IS '최초 등록자 로그인 ID';


--
-- Name: COLUMN tb_stock_onhand.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.created_at IS '최초 등록일시';


--
-- Name: COLUMN tb_stock_onhand.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.updated_by IS '최종 반영자 로그인 ID';


--
-- Name: COLUMN tb_stock_onhand.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_onhand.updated_at IS '최종 반영일시';


--
-- Name: tb_stock_onhand_stock_onhand_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_stock_onhand_stock_onhand_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_stock_onhand_stock_onhand_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_stock_onhand_stock_onhand_id_seq OWNED BY public.tb_stock_onhand.stock_onhand_id;


--
-- Name: tb_stock_opening_dt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_stock_opening_dt (
    stock_opening_detail_id bigint NOT NULL,
    stock_opening_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    line_no integer NOT NULL,
    material_id bigint NOT NULL,
    warehouse_id bigint NOT NULL,
    location_code character varying(50) DEFAULT ''::character varying NOT NULL,
    opening_qty numeric NOT NULL,
    manufacture_dt date,
    expire_dt date,
    lot_id bigint NOT NULL,
    lot_no character varying(50) NOT NULL,
    remark character varying(500),
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_stock_opening_dt_line CHECK ((line_no > 0)),
    CONSTRAINT ck_stock_opening_dt_location CHECK (((location_code)::text = btrim((location_code)::text))),
    CONSTRAINT ck_stock_opening_dt_qty CHECK ((opening_qty > (0)::numeric))
);


--
-- Name: TABLE tb_stock_opening_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_stock_opening_dt IS '기초재고 상세(품목·창고·Location·LOT별 수량). 행마다 OPENING 수불 이력이 하나씩 대응';


--
-- Name: COLUMN tb_stock_opening_dt.stock_opening_detail_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.stock_opening_detail_id IS '기초재고 상세 ID(PK). 수불 이력의 source_detail_id';


--
-- Name: COLUMN tb_stock_opening_dt.stock_opening_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.stock_opening_id IS '기초재고 헤더 ID';


--
-- Name: COLUMN tb_stock_opening_dt.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_stock_opening_dt.line_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.line_no IS '순번(1부터)';


--
-- Name: COLUMN tb_stock_opening_dt.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.material_id IS '품목 ID. 저장 후 변경 불가(서비스 규칙)';


--
-- Name: COLUMN tb_stock_opening_dt.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.warehouse_id IS '창고 ID';


--
-- Name: COLUMN tb_stock_opening_dt.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.location_code IS 'Location 코드. 미지정은 빈 문자열(tb_warehouse_location FK)';


--
-- Name: COLUMN tb_stock_opening_dt.opening_qty; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.opening_qty IS '기초재고 수량(0보다 큼)';


--
-- Name: COLUMN tb_stock_opening_dt.manufacture_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.manufacture_dt IS '제조일. LOT 관리 품목의 소비기한 계산에 사용. 저장 후 변경 불가(서비스 규칙)';


--
-- Name: COLUMN tb_stock_opening_dt.expire_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.expire_dt IS '발급된 LOT의 소비기한(조회용 사본)';


--
-- Name: COLUMN tb_stock_opening_dt.lot_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.lot_id IS '발급된 LOT ID';


--
-- Name: COLUMN tb_stock_opening_dt.lot_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.lot_no IS '발급된 LOT 번호(조회용 사본)';


--
-- Name: COLUMN tb_stock_opening_dt.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.remark IS '비고';


--
-- Name: COLUMN tb_stock_opening_dt.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_stock_opening_dt.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.created_at IS '등록일시';


--
-- Name: COLUMN tb_stock_opening_dt.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.updated_by IS '수정자 로그인 ID';


--
-- Name: COLUMN tb_stock_opening_dt.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_dt.updated_at IS '수정일시';


--
-- Name: tb_stock_opening_dt_stock_opening_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_stock_opening_dt_stock_opening_detail_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_stock_opening_dt_stock_opening_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_stock_opening_dt_stock_opening_detail_id_seq OWNED BY public.tb_stock_opening_dt.stock_opening_detail_id;


--
-- Name: tb_stock_opening_hd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_stock_opening_hd (
    stock_opening_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    opening_no character varying(30) NOT NULL,
    opening_dt date NOT NULL,
    remark character varying(500),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_by character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by character varying(100),
    updated_at timestamp without time zone,
    CONSTRAINT ck_stock_opening_hd_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])))
);


--
-- Name: TABLE tb_stock_opening_hd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_stock_opening_hd IS '기초재고 문서 헤더. 저장 시 상세 행마다 OPENING 수불 이력·현재고를 늘리고, 수정·취소는 반대분개로 처리한다';


--
-- Name: COLUMN tb_stock_opening_hd.stock_opening_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.stock_opening_id IS '기초재고 ID(PK)';


--
-- Name: COLUMN tb_stock_opening_hd.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_stock_opening_hd.opening_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.opening_no IS '기초재고 번호(SB-YYYYMMDD-NNNN). 수불 이력의 source_no';


--
-- Name: COLUMN tb_stock_opening_hd.opening_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.opening_dt IS '기준일. 수불 이력의 수불일자';


--
-- Name: COLUMN tb_stock_opening_hd.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.remark IS '비고';


--
-- Name: COLUMN tb_stock_opening_hd.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.use_at IS '사용 여부(Y 정상 / N 취소)';


--
-- Name: COLUMN tb_stock_opening_hd.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.created_by IS '등록자 로그인 ID';


--
-- Name: COLUMN tb_stock_opening_hd.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.created_at IS '등록일시';


--
-- Name: COLUMN tb_stock_opening_hd.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.updated_by IS '수정자 로그인 ID';


--
-- Name: COLUMN tb_stock_opening_hd.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_stock_opening_hd.updated_at IS '수정일시';


--
-- Name: tb_stock_opening_hd_stock_opening_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_stock_opening_hd_stock_opening_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_stock_opening_hd_stock_opening_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_stock_opening_hd_stock_opening_id_seq OWNED BY public.tb_stock_opening_hd.stock_opening_id;


--
-- Name: tb_system_access_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_system_access_log (
    access_log_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    event_cd character varying(20) NOT NULL,
    login_account_id bigint,
    login_code character varying(100),
    user_nm character varying(100),
    menu_code character varying(100),
    menu_nm character varying(200),
    menu_url character varying(300),
    fail_reason character varying(30),
    ip character varying(64),
    user_agent character varying(500),
    occurred_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_system_access_log_event CHECK (((event_cd)::text = ANY ((ARRAY['LOGIN_OK'::character varying, 'LOGIN_FAIL'::character varying, 'LOGOUT'::character varying, 'MENU_OPEN'::character varying])::text[])))
);


--
-- Name: TABLE tb_system_access_log; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_system_access_log IS '시스템 접속 이력(로그인 성공·실패, 로그아웃, 메뉴 진입). 추가만 한다';


--
-- Name: COLUMN tb_system_access_log.event_cd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_access_log.event_cd IS 'LOGIN_OK, LOGIN_FAIL, LOGOUT, MENU_OPEN';


--
-- Name: COLUMN tb_system_access_log.login_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_access_log.login_code IS '로그인 코드. 로그인 실패는 입력값(최대 100자)';


--
-- Name: COLUMN tb_system_access_log.menu_nm; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_access_log.menu_nm IS 'MENU_OPEN 당시 메뉴명(이름이 바뀌어도 당시 이름 유지)';


--
-- Name: COLUMN tb_system_access_log.fail_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_access_log.fail_reason IS 'LOGIN_FAIL 사유: ACCOUNT_LOCKED, INVALID_CREDENTIALS (CHECK 없음)';


--
-- Name: tb_system_access_log_access_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_system_access_log ALTER COLUMN access_log_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_system_access_log_access_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_system_change_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_system_change_history (
    change_history_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    module_cd character varying(20) NOT NULL,
    doc_type character varying(40) NOT NULL,
    doc_id bigint NOT NULL,
    doc_no character varying(50),
    action_cd character varying(10) NOT NULL,
    before_snapshot jsonb,
    after_snapshot jsonb,
    changed_by character varying(100),
    changed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_system_change_history_action CHECK (((action_cd)::text = ANY ((ARRAY['CREATE'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying])::text[]))),
    CONSTRAINT ck_system_change_history_snapshot CHECK (((((action_cd)::text = 'CREATE'::text) AND (after_snapshot IS NOT NULL)) OR (((action_cd)::text = 'DELETE'::text) AND (before_snapshot IS NOT NULL)) OR (((action_cd)::text = 'UPDATE'::text) AND (before_snapshot IS NOT NULL) AND (after_snapshot IS NOT NULL))))
);


--
-- Name: TABLE tb_system_change_history; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_system_change_history IS '업무 문서 등록·변경·삭제 전후 이력(공통). 추가만 한다';


--
-- Name: COLUMN tb_system_change_history.module_cd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.module_cd IS '모듈 코드(SALES, PURCHASE …). 서비스의 ChangeDoc 이 결정';


--
-- Name: COLUMN tb_system_change_history.doc_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.doc_type IS '문서 종류(SALES_ORDER …). 서비스의 ChangeDoc 이름';


--
-- Name: COLUMN tb_system_change_history.doc_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.doc_id IS '원본 문서 ID(수주는 sales_order_id)';


--
-- Name: COLUMN tb_system_change_history.doc_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.doc_no IS '화면 표시용 문서번호(수주번호)';


--
-- Name: COLUMN tb_system_change_history.action_cd; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.action_cd IS 'CREATE, UPDATE, DELETE';


--
-- Name: COLUMN tb_system_change_history.before_snapshot; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.before_snapshot IS '변경 전 JSON(헤더+상세). CREATE 는 NULL';


--
-- Name: COLUMN tb_system_change_history.after_snapshot; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.after_snapshot IS '변경 후 JSON(헤더+상세). DELETE 는 NULL';


--
-- Name: COLUMN tb_system_change_history.changed_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_change_history.changed_by IS '변경자 로그인 코드';


--
-- Name: tb_system_change_history_change_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_system_change_history ALTER COLUMN change_history_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_system_change_history_change_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_system_policy; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_system_policy (
    policy_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    policy_code character varying(80) NOT NULL,
    policy_nm character varying(100) NOT NULL,
    category_nm character varying(80) NOT NULL,
    policy_dc character varying(1000) DEFAULT ''::character varying NOT NULL,
    value_type character varying(20) NOT NULL,
    value_json jsonb NOT NULL,
    options_json jsonb DEFAULT '[]'::jsonb NOT NULL,
    min_value numeric,
    max_value numeric,
    unit_nm character varying(30) DEFAULT ''::character varying NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    system_policy_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    platform_only_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    CONSTRAINT ck_system_policy_code CHECK (((policy_code)::text ~ '^[A-Z0-9_]{2,80}$'::text)),
    CONSTRAINT ck_system_policy_options_array CHECK ((jsonb_typeof(options_json) = 'array'::text)),
    CONSTRAINT ck_system_policy_platform_only_at CHECK ((platform_only_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_system_policy_range CHECK (((min_value IS NULL) OR (max_value IS NULL) OR (min_value <= max_value))),
    CONSTRAINT ck_system_policy_required_text CHECK (((btrim((policy_nm)::text) <> ''::text) AND (btrim((category_nm)::text) <> ''::text))),
    CONSTRAINT ck_system_policy_system_at CHECK ((system_policy_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_system_policy_value_shape CHECK (((((value_type)::text = 'BOOLEAN'::text) AND (jsonb_typeof(value_json) = 'boolean'::text)) OR (((value_type)::text = 'NUMBER'::text) AND (jsonb_typeof(value_json) = 'number'::text)) OR (((value_type)::text = 'NUMBER'::text) AND ((policy_code)::text ~~ 'GRID\_DECIMAL\_%'::text) AND (jsonb_typeof(value_json) = 'object'::text)) OR (((value_type)::text = ANY ((ARRAY['SELECT'::character varying, 'TEXT'::character varying, 'DATE'::character varying])::text[])) AND (jsonb_typeof(value_json) = 'string'::text)) OR (((value_type)::text = 'USER_LIST'::text) AND (jsonb_typeof(value_json) = 'array'::text)))),
    CONSTRAINT ck_system_policy_value_type CHECK (((value_type)::text = ANY ((ARRAY['BOOLEAN'::character varying, 'NUMBER'::character varying, 'SELECT'::character varying, 'TEXT'::character varying, 'DATE'::character varying, 'USER_LIST'::character varying])::text[]))),
    CONSTRAINT ck_system_policy_version CHECK ((version >= 1))
);


--
-- Name: TABLE tb_system_policy; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_system_policy IS '테넌트별 시스템 정책 정의와 값';


--
-- Name: COLUMN tb_system_policy.value_json; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_policy.value_json IS '정책 값 raw JSON. 기본 정책은 tb_tenant 컬럼이 실제 원천이며 이 값은 복제본';


--
-- Name: COLUMN tb_system_policy.options_json; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_policy.options_json IS 'SELECT 선택지 [{value,label}] 배열';


--
-- Name: COLUMN tb_system_policy.version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_policy.version IS '낙관적 잠금 버전';


--
-- Name: COLUMN tb_system_policy.system_policy_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_policy.system_policy_at IS '시스템 기본 정책 여부(Y: 삭제/타입/선택지 변경 불가)';


--
-- Name: COLUMN tb_system_policy.platform_only_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_system_policy.platform_only_at IS 'PLATFORM_ADMIN 전용 정책 여부(Y/N). system_policy_at(기본 정책 여부)과 독립이다. Y이면 테넌트 관리자는 조회·수정할 수 없다';


--
-- Name: tb_system_policy_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_system_policy_history (
    history_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    policy_id bigint NOT NULL,
    policy_code character varying(80) NOT NULL,
    action_cd character varying(10) NOT NULL,
    before_value jsonb,
    after_value jsonb,
    before_snapshot jsonb,
    after_snapshot jsonb,
    changed_by bigint,
    changed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_system_policy_history_action CHECK (((action_cd)::text = ANY ((ARRAY['CREATE'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying])::text[]))),
    CONSTRAINT ck_system_policy_history_snapshot CHECK (((((action_cd)::text = 'CREATE'::text) AND (before_snapshot IS NULL) AND (after_snapshot IS NOT NULL)) OR (((action_cd)::text = 'UPDATE'::text) AND (before_snapshot IS NOT NULL) AND (after_snapshot IS NOT NULL)) OR (((action_cd)::text = 'DELETE'::text) AND (before_snapshot IS NOT NULL) AND (after_snapshot IS NULL))))
);


--
-- Name: TABLE tb_system_policy_history; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_system_policy_history IS '시스템 정책 생성/수정/삭제 전후 이력';


--
-- Name: tb_system_policy_history_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_system_policy_history ALTER COLUMN history_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_system_policy_history_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_system_policy_policy_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_system_policy ALTER COLUMN policy_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_system_policy_policy_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_tenant; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_tenant (
    tenant_id bigint NOT NULL,
    tenant_code character varying(50) NOT NULL,
    tenant_nm character varying(200) NOT NULL,
    admin_email character varying(100) NOT NULL,
    admin_name character varying(100),
    business_registration_number character varying(12),
    corporate_number character varying(14),
    business_type character varying(200),
    business_category character varying(200),
    registration_date date,
    logo_image text,
    onboarding_status character varying(50) DEFAULT 'EMAIL_QUEUED'::character varying NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    created_by bigint,
    delivery_plan_mode character varying(10) DEFAULT 'AUTO'::character varying NOT NULL,
    over_delivery_policy character varying(10) DEFAULT 'BLOCK'::character varying NOT NULL,
    president_name character varying(100),
    post_code character varying(20),
    address character varying(500),
    telephone_no character varying(50),
    facsimile_no character varying(50),
    stamp_image text,
    CONSTRAINT ck_tenant_delivery_plan_mode CHECK (((delivery_plan_mode)::text = ANY ((ARRAY['AUTO'::character varying, 'MANUAL'::character varying])::text[]))),
    CONSTRAINT ck_tenant_over_delivery_policy CHECK (((over_delivery_policy)::text = ANY ((ARRAY['BLOCK'::character varying, 'WARN'::character varying])::text[])))
);


--
-- Name: COLUMN tb_tenant.delivery_plan_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_tenant.delivery_plan_mode IS '납품계획 운영모드(AUTO 자동생성, MANUAL 수동관리)';


--
-- Name: COLUMN tb_tenant.over_delivery_policy; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_tenant.over_delivery_policy IS '초과납품 정책: BLOCK 차단(기본), WARN 사용자 경고 확인 후 허용';


--
-- Name: tb_tenant_tenant_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_tenant ALTER COLUMN tenant_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_tenant_tenant_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_user; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_user (
    user_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    login_id bigint,
    user_nm character varying(100) NOT NULL,
    email_addr character varying(100),
    department_id bigint,
    mobile_no character varying(20),
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    level_id bigint,
    employee_no character varying(20),
    english_nm character varying(60),
    position_code character varying(30),
    gender_code character varying(30),
    employment_type_code character varying(30),
    native_type_code character varying(30),
    nationality_code character varying(30),
    birth_calendar_code character varying(30),
    birth_dt date,
    join_dt date,
    retire_dt date,
    suspend_dt date,
    back_dt date,
    work_end_dt date,
    admission_dt date,
    stay_from_dt date,
    stay_to_dt date,
    contract_from_dt date,
    contract_to_dt date,
    resident_no_enc bytea,
    resident_no_key_version character varying(40),
    resident_no_hash character varying(64),
    resident_no_masked character varying(14),
    home_phone_no character varying(30),
    postal_code character varying(10),
    address character varying(200),
    address_detail character varying(200),
    real_user_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    photo_image text,
    created_by bigint,
    updated_by bigint,
    CONSTRAINT ck_user_back_after_suspend CHECK (((back_dt IS NULL) OR (suspend_dt IS NULL) OR (back_dt >= suspend_dt))),
    CONSTRAINT ck_user_real_user_at CHECK ((real_user_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_user_retire_after_join CHECK (((retire_dt IS NULL) OR (join_dt IS NULL) OR (retire_dt >= join_dt)))
);


--
-- Name: COLUMN tb_user.employee_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.employee_no IS '사번(직접 입력 또는 입사년월 YYMM + 순번 자동, 등록 후 수정 불가)';


--
-- Name: COLUMN tb_user.position_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.position_code IS '직위(공통코드 POSITION item_code)';


--
-- Name: COLUMN tb_user.nationality_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.nationality_code IS '국적(공통코드 COUNTRY item_code, ISO alpha-3)';


--
-- Name: COLUMN tb_user.suspend_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.suspend_dt IS '휴직일(최신 값만 보관, 이력은 인사명령 이력)';


--
-- Name: COLUMN tb_user.back_dt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.back_dt IS '복직일(최신 값만 보관)';


--
-- Name: COLUMN tb_user.resident_no_enc; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.resident_no_enc IS '주민등록번호 AES-GCM 암호문(nonce+암호문), 평문 저장 금지';


--
-- Name: COLUMN tb_user.resident_no_key_version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.resident_no_key_version IS '주민등록번호 암호화 키 버전';


--
-- Name: COLUMN tb_user.resident_no_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.resident_no_hash IS '주민등록번호 HMAC-SHA256(hex), 중복 등록 검사용';


--
-- Name: COLUMN tb_user.resident_no_masked; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.resident_no_masked IS '주민등록번호 마스킹 표시값(생년월일6-성별1******). 복호화 없이 화면에 보여 주기 위한 값이며 뒷자리는 저장하지 않는다';


--
-- Name: COLUMN tb_user.real_user_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.real_user_at IS '실사용자(시스템 사용) 여부, Y이면 로그인 계정 발급 대상';


--
-- Name: COLUMN tb_user.photo_image; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user.photo_image IS '사원 사진(데이터 URL). 계정이 있으면 tb_login_account.profile_image에도 같이 기록';


--
-- Name: tb_user_dashboard_widget; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_user_dashboard_widget (
    tenant_id bigint NOT NULL,
    user_id bigint NOT NULL,
    widget_key character varying(60) NOT NULL,
    pos_x smallint NOT NULL,
    pos_y smallint NOT NULL,
    enabled_yn character(1) DEFAULT 'Y'::bpchar NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_tb_user_dashboard_widget_enabled CHECK ((enabled_yn = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT chk_tb_user_dashboard_widget_pos CHECK ((((pos_x >= 0) AND (pos_x <= 2)) AND ((pos_y >= 0) AND (pos_y <= 199))))
);


--
-- Name: TABLE tb_user_dashboard_widget; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_user_dashboard_widget IS '사용자별 나의 담당업무 위젯 설정(활성 여부·배치)';


--
-- Name: COLUMN tb_user_dashboard_widget.user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user_dashboard_widget.user_id IS '사용자 PK(LoginVO.getUniqId())';


--
-- Name: COLUMN tb_user_dashboard_widget.widget_key; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user_dashboard_widget.widget_key IS '프론트 위젯 목록의 키';


--
-- Name: COLUMN tb_user_dashboard_widget.pos_x; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user_dashboard_widget.pos_x IS '3칸 격자의 가로 위치(0~2)';


--
-- Name: COLUMN tb_user_dashboard_widget.pos_y; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_user_dashboard_widget.pos_y IS '격자의 세로 위치(0부터)';


--
-- Name: tb_user_menu_favorite; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_user_menu_favorite (
    favorite_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    user_id bigint NOT NULL,
    menu_id bigint NOT NULL,
    favorite_folder_id bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    favorite_nm character varying(100)
);


--
-- Name: tb_user_menu_favorite_favorite_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_user_menu_favorite_favorite_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_user_menu_favorite_favorite_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_user_menu_favorite_favorite_id_seq OWNED BY public.tb_user_menu_favorite.favorite_id;


--
-- Name: tb_user_menu_favorite_folder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_user_menu_favorite_folder (
    favorite_folder_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    user_id bigint NOT NULL,
    folder_nm character varying(40) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_user_menu_favorite_folder_name CHECK (((length(btrim((folder_nm)::text)) >= 1) AND (length(btrim((folder_nm)::text)) <= 40)))
);


--
-- Name: tb_user_menu_favorite_folder_favorite_folder_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_user_menu_favorite_folder_favorite_folder_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_user_menu_favorite_folder_favorite_folder_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_user_menu_favorite_folder_favorite_folder_id_seq OWNED BY public.tb_user_menu_favorite_folder.favorite_folder_id;


--
-- Name: tb_user_user_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_user ALTER COLUMN user_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_user_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_warehouse; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_warehouse (
    warehouse_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    warehouse_code character varying(10) NOT NULL,
    warehouse_name character varying(100) NOT NULL,
    warehouse_type character varying(50),
    delete_lock_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    disuse_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    stock_qty_disp_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    stock_io_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    safety_stock_alert_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    stock_default_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    plant_id bigint,
    customer_id bigint,
    manager_user_id bigint,
    department_id bigint,
    tel_no character varying(20),
    fax_no character varying(20),
    address character varying(300),
    remark character varying(1000),
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    CONSTRAINT ck_tb_warehouse_use_at CHECK ((use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_tb_warehouse_yn CHECK (((delete_lock_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])) AND (disuse_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])) AND (stock_qty_disp_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])) AND (stock_io_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])) AND (safety_stock_alert_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])) AND (stock_default_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))))
);


--
-- Name: TABLE tb_warehouse; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_warehouse IS '창고';


--
-- Name: COLUMN tb_warehouse.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.warehouse_id IS '창고ID';


--
-- Name: COLUMN tb_warehouse.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.tenant_id IS '테넌트ID';


--
-- Name: COLUMN tb_warehouse.warehouse_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.warehouse_code IS '창고코드';


--
-- Name: COLUMN tb_warehouse.warehouse_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.warehouse_name IS '창고명';


--
-- Name: COLUMN tb_warehouse.warehouse_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.warehouse_type IS '창고구분(공통코드 WAREHOUSE_TYPE)';


--
-- Name: COLUMN tb_warehouse.delete_lock_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.delete_lock_at IS '삭제불가여부(Y/N)';


--
-- Name: COLUMN tb_warehouse.disuse_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.disuse_at IS '불용창고여부(Y=불용, N=사용)';


--
-- Name: COLUMN tb_warehouse.stock_qty_disp_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.stock_qty_disp_at IS '현재고표시여부(Y/N)';


--
-- Name: COLUMN tb_warehouse.stock_io_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.stock_io_at IS '수불처리여부(Y/N)';


--
-- Name: COLUMN tb_warehouse.safety_stock_alert_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.safety_stock_alert_at IS '안전재고미달알림여부(Y/N)';


--
-- Name: COLUMN tb_warehouse.stock_default_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.stock_default_at IS '재고현황기본조회포함여부(Y/N)';


--
-- Name: COLUMN tb_warehouse.plant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.plant_id IS '사업장ID';


--
-- Name: COLUMN tb_warehouse.customer_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.customer_id IS '거래처ID';


--
-- Name: COLUMN tb_warehouse.manager_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.manager_user_id IS '담당자 사용자ID';


--
-- Name: COLUMN tb_warehouse.department_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.department_id IS '담당부서ID';


--
-- Name: COLUMN tb_warehouse.tel_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.tel_no IS '전화번호';


--
-- Name: COLUMN tb_warehouse.fax_no; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.fax_no IS '팩스번호';


--
-- Name: COLUMN tb_warehouse.address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.address IS '주소';


--
-- Name: COLUMN tb_warehouse.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.remark IS '비고';


--
-- Name: COLUMN tb_warehouse.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.created_by IS '등록자';


--
-- Name: COLUMN tb_warehouse.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.created_at IS '등록일시';


--
-- Name: COLUMN tb_warehouse.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.updated_by IS '수정자';


--
-- Name: COLUMN tb_warehouse.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.updated_at IS '수정일시';


--
-- Name: COLUMN tb_warehouse.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse.use_at IS '사용여부(Y=사용, N=미사용). 미사용은 삭제가 아니라 상태 변경';


--
-- Name: tb_warehouse_location; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_warehouse_location (
    location_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    warehouse_id bigint NOT NULL,
    location_code character varying(50) NOT NULL,
    location_name character varying(100) NOT NULL,
    system_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    use_at character(1) DEFAULT 'Y'::bpchar NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    remark character varying(500),
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone,
    CONSTRAINT ck_warehouse_location_code_trim CHECK (((location_code)::text = btrim((location_code)::text))),
    CONSTRAINT ck_warehouse_location_system CHECK (((system_at = 'Y'::bpchar) = ((location_code)::text = ''::text))),
    CONSTRAINT ck_warehouse_location_system_use CHECK (((system_at = 'N'::bpchar) OR (use_at = 'Y'::bpchar))),
    CONSTRAINT ck_warehouse_location_yn CHECK (((system_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar])) AND (use_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))))
);


--
-- Name: TABLE tb_warehouse_location; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_warehouse_location IS '창고 Location 마스터. 창고별 단일 코드, location_code=''''는 창고별 미지정 시스템 행';


--
-- Name: COLUMN tb_warehouse_location.location_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.location_id IS 'Location ID(PK)';


--
-- Name: COLUMN tb_warehouse_location.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_warehouse_location.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.warehouse_id IS '창고 ID. 테넌트 일치는 서비스가 검증';


--
-- Name: COLUMN tb_warehouse_location.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.location_code IS 'Location 코드(창고 안 고유). 미지정 시스템 행은 빈 문자열. 생성 후 변경 불가(재고·입고 FK 대상)';


--
-- Name: COLUMN tb_warehouse_location.location_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.location_name IS 'Location 이름. 미지정 시스템 행은 "미지정"';


--
-- Name: COLUMN tb_warehouse_location.system_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.system_at IS '미지정 시스템 행 여부(Y/N). Y는 수정·삭제·품목 지정 불가';


--
-- Name: COLUMN tb_warehouse_location.use_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.use_at IS '사용 여부(Y/N). N은 추가 입고만 불가하고 재고 조회·사용은 가능';


--
-- Name: COLUMN tb_warehouse_location.sort_order; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.sort_order IS '정렬 순서';


--
-- Name: COLUMN tb_warehouse_location.remark; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.remark IS '비고';


--
-- Name: COLUMN tb_warehouse_location.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.created_by IS '등록자 사용자 ID(tb_warehouse와 같은 방식)';


--
-- Name: COLUMN tb_warehouse_location.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.created_at IS '등록일시';


--
-- Name: COLUMN tb_warehouse_location.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.updated_by IS '수정자 사용자 ID';


--
-- Name: COLUMN tb_warehouse_location.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location.updated_at IS '수정일시';


--
-- Name: tb_warehouse_location_location_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_warehouse_location_location_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_warehouse_location_location_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_warehouse_location_location_id_seq OWNED BY public.tb_warehouse_location.location_id;


--
-- Name: tb_warehouse_location_material; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_warehouse_location_material (
    location_material_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    warehouse_id bigint NOT NULL,
    location_code character varying(50) NOT NULL,
    material_id bigint NOT NULL,
    default_at character(1) DEFAULT 'N'::bpchar NOT NULL,
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone,
    CONSTRAINT ck_location_material_default_yn CHECK ((default_at = ANY (ARRAY['Y'::bpchar, 'N'::bpchar]))),
    CONSTRAINT ck_location_material_not_unassigned CHECK (((location_code)::text <> ''::text))
);


--
-- Name: TABLE tb_warehouse_location_material; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_warehouse_location_material IS '품목 보관위치 지정. 품목+창고당 기본 위치 1개(부분 UNIQUE), 보관위치는 여러 개';


--
-- Name: COLUMN tb_warehouse_location_material.location_material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.location_material_id IS '품목 지정 ID(PK)';


--
-- Name: COLUMN tb_warehouse_location_material.tenant_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.tenant_id IS '테넌트 ID';


--
-- Name: COLUMN tb_warehouse_location_material.warehouse_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.warehouse_id IS '창고 ID';


--
-- Name: COLUMN tb_warehouse_location_material.location_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.location_code IS 'Location 코드. 미지정('''')은 지정 불가';


--
-- Name: COLUMN tb_warehouse_location_material.material_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.material_id IS '품목 ID';


--
-- Name: COLUMN tb_warehouse_location_material.default_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.default_at IS '기본 위치 여부(Y/N). 입고 시 자동 설정';


--
-- Name: COLUMN tb_warehouse_location_material.created_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.created_by IS '등록자 사용자 ID';


--
-- Name: COLUMN tb_warehouse_location_material.created_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.created_at IS '등록일시';


--
-- Name: COLUMN tb_warehouse_location_material.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.updated_by IS '수정자 사용자 ID';


--
-- Name: COLUMN tb_warehouse_location_material.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tb_warehouse_location_material.updated_at IS '수정일시';


--
-- Name: tb_warehouse_location_material_location_material_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_warehouse_location_material_location_material_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_warehouse_location_material_location_material_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_warehouse_location_material_location_material_id_seq OWNED BY public.tb_warehouse_location_material.location_material_id;


--
-- Name: tb_warehouse_warehouse_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tb_warehouse ALTER COLUMN warehouse_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tb_warehouse_warehouse_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tb_week; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_week (
    week_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    year integer NOT NULL,
    from_date date NOT NULL,
    to_date date NOT NULL,
    week integer NOT NULL,
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone,
    CONSTRAINT chk_week_date_range CHECK ((from_date <= to_date)),
    CONSTRAINT chk_week_no CHECK (((week >= 1) AND (week <= 53)))
);


--
-- Name: TABLE tb_week; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_week IS '업무 주차(ISO 8601, 월요일 시작)';


--
-- Name: tb_week_week_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_week_week_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_week_week_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_week_week_id_seq OWNED BY public.tb_week.week_id;


--
-- Name: tb_workdate; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tb_workdate (
    workdate_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    work_date date NOT NULL,
    work_type character varying(50) NOT NULL,
    created_by bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_by bigint,
    updated_at timestamp without time zone,
    work_source character varying(20),
    work_name character varying(100),
    work_memo character varying(100)
);


--
-- Name: TABLE tb_workdate; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tb_workdate IS '업무일(테넌트별 날짜 1행). work_source: API/PATTERN/MANUAL';


--
-- Name: tb_workdate_workdate_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tb_workdate_workdate_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tb_workdate_workdate_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tb_workdate_workdate_id_seq OWNED BY public.tb_workdate.workdate_id;


--
-- Name: tb_board_post post_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post ALTER COLUMN post_id SET DEFAULT nextval('public.tb_board_post_post_id_seq'::regclass);


--
-- Name: tb_board_post_view_history view_history_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post_view_history ALTER COLUMN view_history_id SET DEFAULT nextval('public.tb_board_post_view_history_view_history_id_seq'::regclass);


--
-- Name: tb_cls_item item_cls_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_item ALTER COLUMN item_cls_id SET DEFAULT nextval('public.tb_cls_item_item_cls_id_seq'::regclass);


--
-- Name: tb_cls_partner partner_cls_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_partner ALTER COLUMN partner_cls_id SET DEFAULT nextval('public.tb_cls_partner_partner_cls_id_seq'::regclass);


--
-- Name: tb_co_work_standard_formula_dt formula_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_formula_dt ALTER COLUMN formula_detail_id SET DEFAULT nextval('public.tb_co_work_standard_formula_dt_formula_detail_id_seq'::regclass);


--
-- Name: tb_co_work_standard_hd work_standard_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd ALTER COLUMN work_standard_id SET DEFAULT nextval('public.tb_co_work_standard_hd_work_standard_id_seq'::regclass);


--
-- Name: tb_co_work_standard_process_dt process_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_dt ALTER COLUMN process_detail_id SET DEFAULT nextval('public.tb_co_work_standard_process_dt_process_detail_id_seq'::regclass);


--
-- Name: tb_co_work_standard_process_input_dt process_input_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_input_dt ALTER COLUMN process_input_id SET DEFAULT nextval('public.tb_co_work_standard_process_input_dt_process_input_id_seq'::regclass);


--
-- Name: tb_co_work_standard_set_product_dt set_product_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_set_product_dt ALTER COLUMN set_product_detail_id SET DEFAULT nextval('public.tb_co_work_standard_set_product_dt_set_product_detail_id_seq'::regclass);


--
-- Name: tb_co_work_standard_sub_material_dt sub_material_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_sub_material_dt ALTER COLUMN sub_material_detail_id SET DEFAULT nextval('public.tb_co_work_standard_sub_material_dt_sub_material_detail_id_seq'::regclass);


--
-- Name: tb_common_code_group common_code_group_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_group ALTER COLUMN common_code_group_id SET DEFAULT nextval('public.tb_common_code_group_common_code_group_id_seq'::regclass);


--
-- Name: tb_common_code_item common_code_item_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_item ALTER COLUMN common_code_item_id SET DEFAULT nextval('public.tb_common_code_item_common_code_item_id_seq'::regclass);


--
-- Name: tb_common_comment comment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment ALTER COLUMN comment_id SET DEFAULT nextval('public.tb_common_comment_comment_id_seq'::regclass);


--
-- Name: tb_common_comment_like comment_like_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment_like ALTER COLUMN comment_like_id SET DEFAULT nextval('public.tb_common_comment_like_comment_like_id_seq'::regclass);


--
-- Name: tb_common_file file_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_file ALTER COLUMN file_id SET DEFAULT nextval('public.tb_common_file_file_id_seq'::regclass);


--
-- Name: tb_common_reaction reaction_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_reaction ALTER COLUMN reaction_id SET DEFAULT nextval('public.tb_common_reaction_reaction_id_seq'::regclass);


--
-- Name: tb_customer_info customer_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_info ALTER COLUMN customer_id SET DEFAULT nextval('public.tb_customer_info_customer_id_seq'::regclass);


--
-- Name: tb_direct_message message_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message ALTER COLUMN message_id SET DEFAULT nextval('public.tb_direct_message_message_id_seq'::regclass);


--
-- Name: tb_direct_message_thread thread_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message_thread ALTER COLUMN thread_id SET DEFAULT nextval('public.tb_direct_message_thread_thread_id_seq'::regclass);


--
-- Name: tb_drafting_work_category drafting_work_category_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category ALTER COLUMN drafting_work_category_id SET DEFAULT nextval('public.tb_drafting_work_category_drafting_work_category_id_seq'::regclass);


--
-- Name: tb_drafting_work_category_authority drafting_work_category_authority_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_authority ALTER COLUMN drafting_work_category_authority_id SET DEFAULT nextval('public.tb_drafting_work_category_aut_drafting_work_category_author_seq'::regclass);


--
-- Name: tb_drafting_work_category_group drafting_work_category_group_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_group ALTER COLUMN drafting_work_category_group_id SET DEFAULT nextval('public.tb_drafting_work_category_gro_drafting_work_category_group__seq'::regclass);


--
-- Name: tb_electronic_approval_line_info electronic_approval_line_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_info ALTER COLUMN electronic_approval_line_id SET DEFAULT nextval('public.tb_electronic_approval_line_inf_electronic_approval_line_id_seq'::regclass);


--
-- Name: tb_electronic_approval_line_template template_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template ALTER COLUMN template_id SET DEFAULT nextval('public.tb_electronic_approval_line_template_template_id_seq'::regclass);


--
-- Name: tb_electronic_approval_line_template_info template_line_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template_info ALTER COLUMN template_line_id SET DEFAULT nextval('public.tb_electronic_approval_line_template_info_template_line_id_seq'::regclass);


--
-- Name: tb_electronic_approval_main electronic_approval_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_main ALTER COLUMN electronic_approval_id SET DEFAULT nextval('public.tb_electronic_approval_main_electronic_approval_id_seq'::regclass);


--
-- Name: tb_electronic_approval_view_history view_history_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_view_history ALTER COLUMN view_history_id SET DEFAULT nextval('public.tb_electronic_approval_view_history_view_history_id_seq'::regclass);


--
-- Name: tb_equipment_cleaning_dt equipment_cleaning_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_cleaning_dt ALTER COLUMN equipment_cleaning_id SET DEFAULT nextval('public.tb_equipment_cleaning_dt_equipment_cleaning_id_seq'::regclass);


--
-- Name: tb_equipment_info equipment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info ALTER COLUMN equipment_id SET DEFAULT nextval('public.tb_equipment_info_equipment_id_seq'::regclass);


--
-- Name: tb_equipment_inspection_dt equipment_inspection_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_dt ALTER COLUMN equipment_inspection_id SET DEFAULT nextval('public.tb_equipment_inspection_dt_equipment_inspection_id_seq'::regclass);


--
-- Name: tb_equipment_inspection_item_dt inspection_item_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_item_dt ALTER COLUMN inspection_item_id SET DEFAULT nextval('public.tb_equipment_inspection_item_dt_inspection_item_id_seq'::regclass);


--
-- Name: tb_equipment_material_dt equipment_material_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_material_dt ALTER COLUMN equipment_material_id SET DEFAULT nextval('public.tb_equipment_material_dt_equipment_material_id_seq'::regclass);


--
-- Name: tb_equipment_repair_dt equipment_repair_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_repair_dt ALTER COLUMN equipment_repair_id SET DEFAULT nextval('public.tb_equipment_repair_dt_equipment_repair_id_seq'::regclass);


--
-- Name: tb_hr_order_dt order_dt_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_hr_order_dt ALTER COLUMN order_dt_id SET DEFAULT nextval('public.tb_hr_order_dt_order_dt_id_seq'::regclass);


--
-- Name: tb_hr_order_hd order_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_hr_order_hd ALTER COLUMN order_id SET DEFAULT nextval('public.tb_hr_order_hd_order_id_seq'::regclass);


--
-- Name: tb_item_default_supplier default_supplier_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_default_supplier ALTER COLUMN default_supplier_id SET DEFAULT nextval('public.tb_item_default_supplier_default_supplier_id_seq'::regclass);


--
-- Name: tb_item_partner_price price_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_partner_price ALTER COLUMN price_id SET DEFAULT nextval('public.tb_item_partner_price_price_id_seq'::regclass);


--
-- Name: tb_material_images image_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_images ALTER COLUMN image_id SET DEFAULT nextval('public.tb_material_images_image_id_seq'::regclass);


--
-- Name: tb_material_info material_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_info ALTER COLUMN material_id SET DEFAULT nextval('public.tb_material_info_material_id_seq'::regclass);


--
-- Name: tb_material_lot lot_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_lot ALTER COLUMN lot_id SET DEFAULT nextval('public.tb_material_lot_lot_id_seq'::regclass);


--
-- Name: tb_notification notification_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notification ALTER COLUMN notification_id SET DEFAULT nextval('public.tb_notification_notification_id_seq'::regclass);


--
-- Name: tb_permission permission_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_permission ALTER COLUMN permission_id SET DEFAULT nextval('public.tb_permission_permission_id_seq'::regclass);


--
-- Name: tb_production_batch_dt production_batch_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_dt ALTER COLUMN production_batch_id SET DEFAULT nextval('public.tb_production_batch_dt_production_batch_id_seq'::regclass);


--
-- Name: tb_production_batch_material_dt production_batch_material_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_material_dt ALTER COLUMN production_batch_material_id SET DEFAULT nextval('public.tb_production_batch_material_d_production_batch_material_id_seq'::regclass);


--
-- Name: tb_production_package_dt production_package_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt ALTER COLUMN production_package_id SET DEFAULT nextval('public.tb_production_package_dt_production_package_id_seq'::regclass);


--
-- Name: tb_production_package_material_dt production_package_material_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_material_dt ALTER COLUMN production_package_material_id SET DEFAULT nextval('public.tb_production_package_materia_production_package_material_i_seq'::regclass);


--
-- Name: tb_purchase_arrival_dt purchase_arrival_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt ALTER COLUMN purchase_arrival_detail_id SET DEFAULT nextval('public.tb_purchase_arrival_dt_purchase_arrival_detail_id_seq'::regclass);


--
-- Name: tb_purchase_arrival_hd purchase_arrival_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd ALTER COLUMN purchase_arrival_id SET DEFAULT nextval('public.tb_purchase_arrival_hd_purchase_arrival_id_seq'::regclass);


--
-- Name: tb_purchase_confirm_hd purchase_confirm_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_confirm_hd ALTER COLUMN purchase_confirm_id SET DEFAULT nextval('public.tb_purchase_confirm_hd_purchase_confirm_id_seq'::regclass);


--
-- Name: tb_purchase_order_dt purchase_order_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_dt ALTER COLUMN purchase_order_detail_id SET DEFAULT nextval('public.tb_purchase_order_dt_purchase_order_detail_id_seq'::regclass);


--
-- Name: tb_purchase_order_hd purchase_order_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd ALTER COLUMN purchase_order_id SET DEFAULT nextval('public.tb_purchase_order_hd_purchase_order_id_seq'::regclass);


--
-- Name: tb_purchase_outbound_dt purchase_outbound_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt ALTER COLUMN purchase_outbound_detail_id SET DEFAULT nextval('public.tb_purchase_outbound_dt_purchase_outbound_detail_id_seq'::regclass);


--
-- Name: tb_purchase_outbound_hd purchase_outbound_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_hd ALTER COLUMN purchase_outbound_id SET DEFAULT nextval('public.tb_purchase_outbound_hd_purchase_outbound_id_seq'::regclass);


--
-- Name: tb_purchase_outbound_request_dt purchase_outbound_request_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_dt ALTER COLUMN purchase_outbound_request_detail_id SET DEFAULT nextval('public.tb_purchase_outbound_request__purchase_outbound_request_det_seq'::regclass);


--
-- Name: tb_purchase_outbound_request_hd purchase_outbound_request_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_hd ALTER COLUMN purchase_outbound_request_id SET DEFAULT nextval('public.tb_purchase_outbound_request_h_purchase_outbound_request_id_seq'::regclass);


--
-- Name: tb_purchase_receipt_dt purchase_receipt_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt ALTER COLUMN purchase_receipt_detail_id SET DEFAULT nextval('public.tb_purchase_receipt_dt_purchase_receipt_detail_id_seq'::regclass);


--
-- Name: tb_purchase_receipt_hd purchase_receipt_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd ALTER COLUMN purchase_receipt_id SET DEFAULT nextval('public.tb_purchase_receipt_hd_purchase_receipt_id_seq'::regclass);


--
-- Name: tb_purchase_request_dt purchase_request_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt ALTER COLUMN purchase_request_detail_id SET DEFAULT nextval('public.tb_purchase_request_dt_purchase_request_detail_id_seq'::regclass);


--
-- Name: tb_purchase_request_hd purchase_request_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_hd ALTER COLUMN purchase_request_id SET DEFAULT nextval('public.tb_purchase_request_hd_purchase_request_id_seq'::regclass);


--
-- Name: tb_push_delivery delivery_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_delivery ALTER COLUMN delivery_id SET DEFAULT nextval('public.tb_push_delivery_delivery_id_seq'::regclass);


--
-- Name: tb_push_outbox outbox_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_outbox ALTER COLUMN outbox_id SET DEFAULT nextval('public.tb_push_outbox_outbox_id_seq'::regclass);


--
-- Name: tb_push_subscription subscription_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_subscription ALTER COLUMN subscription_id SET DEFAULT nextval('public.tb_push_subscription_subscription_id_seq'::regclass);


--
-- Name: tb_quality_inspection_dt quality_inspection_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_dt ALTER COLUMN quality_inspection_detail_id SET DEFAULT nextval('public.tb_quality_inspection_dt_quality_inspection_detail_id_seq'::regclass);


--
-- Name: tb_quality_inspection_hd quality_inspection_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_hd ALTER COLUMN quality_inspection_id SET DEFAULT nextval('public.tb_quality_inspection_hd_quality_inspection_id_seq'::regclass);


--
-- Name: tb_sales_delivery_dt sales_delivery_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt ALTER COLUMN sales_delivery_detail_id SET DEFAULT nextval('public.tb_sales_delivery_dt_sales_delivery_detail_id_seq'::regclass);


--
-- Name: tb_sales_delivery_hd sales_delivery_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd ALTER COLUMN sales_delivery_id SET DEFAULT nextval('public.tb_sales_delivery_hd_sales_delivery_id_seq'::regclass);


--
-- Name: tb_sales_delivery_lot_dt sales_delivery_lot_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_lot_dt ALTER COLUMN sales_delivery_lot_id SET DEFAULT nextval('public.tb_sales_delivery_lot_dt_sales_delivery_lot_id_seq'::regclass);


--
-- Name: tb_sales_delivery_plan_dt sales_delivery_plan_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_dt ALTER COLUMN sales_delivery_plan_detail_id SET DEFAULT nextval('public.tb_sales_delivery_plan_dt_sales_delivery_plan_detail_id_seq'::regclass);


--
-- Name: tb_sales_delivery_plan_hd sales_delivery_plan_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_hd ALTER COLUMN sales_delivery_plan_id SET DEFAULT nextval('public.tb_sales_delivery_plan_hd_sales_delivery_plan_id_seq'::regclass);


--
-- Name: tb_sales_destination sales_destination_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_destination ALTER COLUMN sales_destination_id SET DEFAULT nextval('public.tb_sales_destination_sales_destination_id_seq'::regclass);


--
-- Name: tb_sales_order_dt sales_order_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_dt ALTER COLUMN sales_order_detail_id SET DEFAULT nextval('public.tb_sales_order_dt_sales_order_detail_id_seq'::regclass);


--
-- Name: tb_sales_order_hd sales_order_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd ALTER COLUMN sales_order_id SET DEFAULT nextval('public.tb_sales_order_hd_sales_order_id_seq'::regclass);


--
-- Name: tb_sales_quotation_dt quotation_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_dt ALTER COLUMN quotation_detail_id SET DEFAULT nextval('public.tb_sales_quotation_dt_quotation_detail_id_seq'::regclass);


--
-- Name: tb_sales_quotation_hd quotation_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_hd ALTER COLUMN quotation_id SET DEFAULT nextval('public.tb_sales_quotation_hd_quotation_id_seq'::regclass);


--
-- Name: tb_sales_statement_dt sales_statement_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_dt ALTER COLUMN sales_statement_detail_id SET DEFAULT nextval('public.tb_sales_statement_dt_sales_statement_detail_id_seq'::regclass);


--
-- Name: tb_sales_statement_hd sales_statement_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_hd ALTER COLUMN sales_statement_id SET DEFAULT nextval('public.tb_sales_statement_hd_sales_statement_id_seq'::regclass);


--
-- Name: tb_stock_closing closing_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_closing ALTER COLUMN closing_id SET DEFAULT nextval('public.tb_stock_closing_closing_id_seq'::regclass);


--
-- Name: tb_stock_ledger stock_ledger_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger ALTER COLUMN stock_ledger_id SET DEFAULT nextval('public.tb_stock_ledger_stock_ledger_id_seq'::regclass);


--
-- Name: tb_stock_monthly stock_monthly_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly ALTER COLUMN stock_monthly_id SET DEFAULT nextval('public.tb_stock_monthly_stock_monthly_id_seq'::regclass);


--
-- Name: tb_stock_onhand stock_onhand_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand ALTER COLUMN stock_onhand_id SET DEFAULT nextval('public.tb_stock_onhand_stock_onhand_id_seq'::regclass);


--
-- Name: tb_stock_opening_dt stock_opening_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt ALTER COLUMN stock_opening_detail_id SET DEFAULT nextval('public.tb_stock_opening_dt_stock_opening_detail_id_seq'::regclass);


--
-- Name: tb_stock_opening_hd stock_opening_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_hd ALTER COLUMN stock_opening_id SET DEFAULT nextval('public.tb_stock_opening_hd_stock_opening_id_seq'::regclass);


--
-- Name: tb_user_menu_favorite favorite_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite ALTER COLUMN favorite_id SET DEFAULT nextval('public.tb_user_menu_favorite_favorite_id_seq'::regclass);


--
-- Name: tb_user_menu_favorite_folder favorite_folder_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite_folder ALTER COLUMN favorite_folder_id SET DEFAULT nextval('public.tb_user_menu_favorite_folder_favorite_folder_id_seq'::regclass);


--
-- Name: tb_warehouse_location location_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location ALTER COLUMN location_id SET DEFAULT nextval('public.tb_warehouse_location_location_id_seq'::regclass);


--
-- Name: tb_warehouse_location_material location_material_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location_material ALTER COLUMN location_material_id SET DEFAULT nextval('public.tb_warehouse_location_material_location_material_id_seq'::regclass);


--
-- Name: tb_week week_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_week ALTER COLUMN week_id SET DEFAULT nextval('public.tb_week_week_id_seq'::regclass);


--
-- Name: tb_workdate workdate_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_workdate ALTER COLUMN workdate_id SET DEFAULT nextval('public.tb_workdate_workdate_id_seq'::regclass);


--
-- Name: ids ids_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ids
    ADD CONSTRAINT ids_pkey PRIMARY KEY (table_name);


--
-- Name: tb_electronic_approval_pin pk_electronic_approval_pin; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_pin
    ADD CONSTRAINT pk_electronic_approval_pin PRIMARY KEY (tenant_id, user_id, electronic_approval_id);


--
-- Name: tb_equipment_cleaning_dt pk_equipment_cleaning_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_cleaning_dt
    ADD CONSTRAINT pk_equipment_cleaning_dt PRIMARY KEY (equipment_cleaning_id);


--
-- Name: tb_equipment_inspection_dt pk_equipment_inspection_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_dt
    ADD CONSTRAINT pk_equipment_inspection_dt PRIMARY KEY (equipment_inspection_id);


--
-- Name: tb_equipment_inspection_item_dt pk_equipment_inspection_item_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_item_dt
    ADD CONSTRAINT pk_equipment_inspection_item_dt PRIMARY KEY (inspection_item_id);


--
-- Name: tb_equipment_material_dt pk_equipment_material_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_material_dt
    ADD CONSTRAINT pk_equipment_material_dt PRIMARY KEY (equipment_material_id);


--
-- Name: tb_equipment_repair_dt pk_equipment_repair_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_repair_dt
    ADD CONSTRAINT pk_equipment_repair_dt PRIMARY KEY (equipment_repair_id);


--
-- Name: tb_id_sequence pk_id_sequence; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_id_sequence
    ADD CONSTRAINT pk_id_sequence PRIMARY KEY (generator_key, scope_key_1, scope_key_2);


--
-- Name: tb_item_default_supplier pk_item_default_supplier; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_default_supplier
    ADD CONSTRAINT pk_item_default_supplier PRIMARY KEY (default_supplier_id);


--
-- Name: tb_production_batch_dt pk_production_batch_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_dt
    ADD CONSTRAINT pk_production_batch_dt PRIMARY KEY (production_batch_id);


--
-- Name: tb_production_batch_material_dt pk_production_batch_material_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_material_dt
    ADD CONSTRAINT pk_production_batch_material_dt PRIMARY KEY (production_batch_material_id);


--
-- Name: tb_production_package_batch_link_dt pk_production_package_batch_link_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_batch_link_dt
    ADD CONSTRAINT pk_production_package_batch_link_dt PRIMARY KEY (production_package_id, production_batch_id);


--
-- Name: tb_production_package_dt pk_production_package_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT pk_production_package_dt PRIMARY KEY (production_package_id);


--
-- Name: tb_production_package_material_dt pk_production_package_material_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_material_dt
    ADD CONSTRAINT pk_production_package_material_dt PRIMARY KEY (production_package_material_id);


--
-- Name: tb_purchase_arrival_dt pk_purchase_arrival_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt
    ADD CONSTRAINT pk_purchase_arrival_dt PRIMARY KEY (purchase_arrival_detail_id);


--
-- Name: tb_purchase_arrival_hd pk_purchase_arrival_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd
    ADD CONSTRAINT pk_purchase_arrival_hd PRIMARY KEY (purchase_arrival_id);


--
-- Name: tb_purchase_confirm_hd pk_purchase_confirm_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_confirm_hd
    ADD CONSTRAINT pk_purchase_confirm_hd PRIMARY KEY (purchase_confirm_id);


--
-- Name: tb_purchase_order_dt pk_purchase_order_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_dt
    ADD CONSTRAINT pk_purchase_order_dt PRIMARY KEY (purchase_order_detail_id);


--
-- Name: tb_purchase_order_hd pk_purchase_order_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd
    ADD CONSTRAINT pk_purchase_order_hd PRIMARY KEY (purchase_order_id);


--
-- Name: tb_purchase_receipt_dt pk_purchase_receipt_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT pk_purchase_receipt_dt PRIMARY KEY (purchase_receipt_detail_id);


--
-- Name: tb_purchase_receipt_hd pk_purchase_receipt_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd
    ADD CONSTRAINT pk_purchase_receipt_hd PRIMARY KEY (purchase_receipt_id);


--
-- Name: tb_purchase_request_dt pk_purchase_request_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT pk_purchase_request_dt PRIMARY KEY (purchase_request_detail_id);


--
-- Name: tb_purchase_request_hd pk_purchase_request_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_hd
    ADD CONSTRAINT pk_purchase_request_hd PRIMARY KEY (purchase_request_id);


--
-- Name: tb_quality_inspection_dt pk_quality_inspection_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_dt
    ADD CONSTRAINT pk_quality_inspection_dt PRIMARY KEY (quality_inspection_detail_id);


--
-- Name: tb_quality_inspection_hd pk_quality_inspection_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_hd
    ADD CONSTRAINT pk_quality_inspection_hd PRIMARY KEY (quality_inspection_id);


--
-- Name: tb_sales_delivery_dt pk_sales_delivery_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT pk_sales_delivery_dt PRIMARY KEY (sales_delivery_detail_id);


--
-- Name: tb_sales_delivery_hd pk_sales_delivery_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT pk_sales_delivery_hd PRIMARY KEY (sales_delivery_id);


--
-- Name: tb_sales_delivery_lot_dt pk_sales_delivery_lot_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_lot_dt
    ADD CONSTRAINT pk_sales_delivery_lot_dt PRIMARY KEY (sales_delivery_lot_id);


--
-- Name: tb_sales_delivery_plan_dt pk_sales_delivery_plan_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_dt
    ADD CONSTRAINT pk_sales_delivery_plan_dt PRIMARY KEY (sales_delivery_plan_detail_id);


--
-- Name: tb_sales_delivery_plan_hd pk_sales_delivery_plan_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_hd
    ADD CONSTRAINT pk_sales_delivery_plan_hd PRIMARY KEY (sales_delivery_plan_id);


--
-- Name: tb_sales_order_dt pk_sales_order_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_dt
    ADD CONSTRAINT pk_sales_order_dt PRIMARY KEY (sales_order_detail_id);


--
-- Name: tb_sales_order_hd pk_sales_order_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd
    ADD CONSTRAINT pk_sales_order_hd PRIMARY KEY (sales_order_id);


--
-- Name: tb_sales_quotation_dt pk_sales_quotation_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_dt
    ADD CONSTRAINT pk_sales_quotation_dt PRIMARY KEY (quotation_detail_id);


--
-- Name: tb_sales_quotation_hd pk_sales_quotation_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_hd
    ADD CONSTRAINT pk_sales_quotation_hd PRIMARY KEY (quotation_id);


--
-- Name: tb_stock_closing pk_stock_closing; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_closing
    ADD CONSTRAINT pk_stock_closing PRIMARY KEY (closing_id);


--
-- Name: tb_stock_ledger pk_stock_ledger; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger
    ADD CONSTRAINT pk_stock_ledger PRIMARY KEY (stock_ledger_id);


--
-- Name: tb_stock_monthly pk_stock_monthly; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly
    ADD CONSTRAINT pk_stock_monthly PRIMARY KEY (stock_monthly_id);


--
-- Name: tb_stock_onhand pk_stock_onhand; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand
    ADD CONSTRAINT pk_stock_onhand PRIMARY KEY (stock_onhand_id);


--
-- Name: tb_stock_opening_dt pk_stock_opening_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt
    ADD CONSTRAINT pk_stock_opening_dt PRIMARY KEY (stock_opening_detail_id);


--
-- Name: tb_stock_opening_hd pk_stock_opening_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_hd
    ADD CONSTRAINT pk_stock_opening_hd PRIMARY KEY (stock_opening_id);


--
-- Name: tb_cls_item pk_tb_cls_item; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_item
    ADD CONSTRAINT pk_tb_cls_item PRIMARY KEY (item_cls_id);


--
-- Name: tb_cls_partner pk_tb_cls_partner; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_partner
    ADD CONSTRAINT pk_tb_cls_partner PRIMARY KEY (partner_cls_id);


--
-- Name: tb_groupware_schedule_hd pk_tb_groupware_schedule_hd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_schedule_hd
    ADD CONSTRAINT pk_tb_groupware_schedule_hd PRIMARY KEY (schedule_id);


--
-- Name: tb_groupware_schedule_share_dt pk_tb_groupware_schedule_share_dt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_schedule_share_dt
    ADD CONSTRAINT pk_tb_groupware_schedule_share_dt PRIMARY KEY (schedule_id, user_id);


--
-- Name: tb_item_partner_price pk_tb_item_partner_price; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_partner_price
    ADD CONSTRAINT pk_tb_item_partner_price PRIMARY KEY (price_id);


--
-- Name: tb_material_lot pk_tb_material_lot; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_lot
    ADD CONSTRAINT pk_tb_material_lot PRIMARY KEY (lot_id);


--
-- Name: tb_user_dashboard_widget pk_tb_user_dashboard_widget; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_dashboard_widget
    ADD CONSTRAINT pk_tb_user_dashboard_widget PRIMARY KEY (tenant_id, user_id, widget_key);


--
-- Name: tb_warehouse pk_tb_warehouse; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse
    ADD CONSTRAINT pk_tb_warehouse PRIMARY KEY (warehouse_id);


--
-- Name: tb_warehouse_location pk_warehouse_location; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location
    ADD CONSTRAINT pk_warehouse_location PRIMARY KEY (location_id);


--
-- Name: tb_warehouse_location_material pk_warehouse_location_material; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location_material
    ADD CONSTRAINT pk_warehouse_location_material PRIMARY KEY (location_material_id);


--
-- Name: tb_board_post tb_board_post_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post
    ADD CONSTRAINT tb_board_post_pkey PRIMARY KEY (post_id);


--
-- Name: tb_board_post_view_history tb_board_post_view_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post_view_history
    ADD CONSTRAINT tb_board_post_view_history_pkey PRIMARY KEY (view_history_id);


--
-- Name: tb_board_type tb_board_type_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_type
    ADD CONSTRAINT tb_board_type_pkey PRIMARY KEY (board_type_code);


--
-- Name: tb_co_work_standard_change_type_dt tb_co_work_standard_change_type_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_change_type_dt
    ADD CONSTRAINT tb_co_work_standard_change_type_dt_pkey PRIMARY KEY (tenant_id, work_standard_id, change_type_code);


--
-- Name: tb_co_work_standard_formula_dt tb_co_work_standard_formula_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_formula_dt
    ADD CONSTRAINT tb_co_work_standard_formula_dt_pkey PRIMARY KEY (formula_detail_id);


--
-- Name: tb_co_work_standard_hd tb_co_work_standard_hd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT tb_co_work_standard_hd_pkey PRIMARY KEY (work_standard_id);


--
-- Name: tb_co_work_standard_process_dt tb_co_work_standard_process_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_dt
    ADD CONSTRAINT tb_co_work_standard_process_dt_pkey PRIMARY KEY (process_detail_id);


--
-- Name: tb_co_work_standard_process_input_dt tb_co_work_standard_process_input_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_input_dt
    ADD CONSTRAINT tb_co_work_standard_process_input_dt_pkey PRIMARY KEY (process_input_id);


--
-- Name: tb_co_work_standard_set_product_dt tb_co_work_standard_set_product_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_set_product_dt
    ADD CONSTRAINT tb_co_work_standard_set_product_dt_pkey PRIMARY KEY (set_product_detail_id);


--
-- Name: tb_co_work_standard_sub_material_dt tb_co_work_standard_sub_material_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_sub_material_dt
    ADD CONSTRAINT tb_co_work_standard_sub_material_dt_pkey PRIMARY KEY (sub_material_detail_id);


--
-- Name: tb_common_code_group tb_common_code_group_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_group
    ADD CONSTRAINT tb_common_code_group_pkey PRIMARY KEY (common_code_group_id);


--
-- Name: tb_common_code_item tb_common_code_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_item
    ADD CONSTRAINT tb_common_code_item_pkey PRIMARY KEY (common_code_item_id);


--
-- Name: tb_common_comment_like tb_common_comment_like_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment_like
    ADD CONSTRAINT tb_common_comment_like_pkey PRIMARY KEY (comment_like_id);


--
-- Name: tb_common_comment tb_common_comment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment
    ADD CONSTRAINT tb_common_comment_pkey PRIMARY KEY (comment_id);


--
-- Name: tb_common_file tb_common_file_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_file
    ADD CONSTRAINT tb_common_file_pkey PRIMARY KEY (file_id);


--
-- Name: tb_common_mail_log tb_common_mail_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_mail_log
    ADD CONSTRAINT tb_common_mail_log_pkey PRIMARY KEY (mail_id);


--
-- Name: tb_common_reaction tb_common_reaction_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_reaction
    ADD CONSTRAINT tb_common_reaction_pkey PRIMARY KEY (reaction_id);


--
-- Name: tb_common_share_access_log tb_common_share_access_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_share_access_log
    ADD CONSTRAINT tb_common_share_access_log_pkey PRIMARY KEY (access_id);


--
-- Name: tb_common_share_link tb_common_share_link_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_share_link
    ADD CONSTRAINT tb_common_share_link_pkey PRIMARY KEY (share_id);


--
-- Name: tb_customer_contact tb_customer_contact_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_contact
    ADD CONSTRAINT tb_customer_contact_pkey PRIMARY KEY (contact_id);


--
-- Name: tb_customer_info tb_customer_info_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_info
    ADD CONSTRAINT tb_customer_info_pkey PRIMARY KEY (customer_id);


--
-- Name: tb_defect_item tb_defect_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_defect_item
    ADD CONSTRAINT tb_defect_item_pkey PRIMARY KEY (defect_item_id);


--
-- Name: tb_department tb_department_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_department
    ADD CONSTRAINT tb_department_pkey PRIMARY KEY (department_id);


--
-- Name: tb_direct_message tb_direct_message_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message
    ADD CONSTRAINT tb_direct_message_pkey PRIMARY KEY (message_id);


--
-- Name: tb_direct_message_thread tb_direct_message_thread_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message_thread
    ADD CONSTRAINT tb_direct_message_thread_pkey PRIMARY KEY (thread_id);


--
-- Name: tb_drafting_work_category_authority tb_drafting_work_category_authority_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_authority
    ADD CONSTRAINT tb_drafting_work_category_authority_pkey PRIMARY KEY (drafting_work_category_authority_id);


--
-- Name: tb_drafting_work_category_group tb_drafting_work_category_group_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_group
    ADD CONSTRAINT tb_drafting_work_category_group_pkey PRIMARY KEY (drafting_work_category_group_id);


--
-- Name: tb_drafting_work_category tb_drafting_work_category_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT tb_drafting_work_category_pkey PRIMARY KEY (drafting_work_category_id);


--
-- Name: tb_electronic_approval_line_info tb_electronic_approval_line_info_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_info
    ADD CONSTRAINT tb_electronic_approval_line_info_pkey PRIMARY KEY (electronic_approval_line_id);


--
-- Name: tb_electronic_approval_line_template_info tb_electronic_approval_line_template_info_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template_info
    ADD CONSTRAINT tb_electronic_approval_line_template_info_pkey PRIMARY KEY (template_line_id);


--
-- Name: tb_electronic_approval_line_template tb_electronic_approval_line_template_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template
    ADD CONSTRAINT tb_electronic_approval_line_template_pkey PRIMARY KEY (template_id);


--
-- Name: tb_electronic_approval_main tb_electronic_approval_main_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_main
    ADD CONSTRAINT tb_electronic_approval_main_pkey PRIMARY KEY (electronic_approval_id);


--
-- Name: tb_electronic_approval_view_history tb_electronic_approval_view_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_view_history
    ADD CONSTRAINT tb_electronic_approval_view_history_pkey PRIMARY KEY (view_history_id);


--
-- Name: tb_equipment_info tb_equipment_info_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT tb_equipment_info_pkey PRIMARY KEY (equipment_id);


--
-- Name: tb_groupware_workspace_column tb_groupware_workspace_column_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_column
    ADD CONSTRAINT tb_groupware_workspace_column_pkey PRIMARY KEY (column_id);


--
-- Name: tb_groupware_workspace_group tb_groupware_workspace_group_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_group
    ADD CONSTRAINT tb_groupware_workspace_group_pkey PRIMARY KEY (group_id);


--
-- Name: tb_groupware_workspace_member tb_groupware_workspace_member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_member
    ADD CONSTRAINT tb_groupware_workspace_member_pkey PRIMARY KEY (member_id);


--
-- Name: tb_groupware_workspace_post tb_groupware_workspace_post_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_post
    ADD CONSTRAINT tb_groupware_workspace_post_pkey PRIMARY KEY (post_id);


--
-- Name: tb_groupware_workspace_room tb_groupware_workspace_room_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_room
    ADD CONSTRAINT tb_groupware_workspace_room_pkey PRIMARY KEY (room_id);


--
-- Name: tb_hr_order_dt tb_hr_order_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_hr_order_dt
    ADD CONSTRAINT tb_hr_order_dt_pkey PRIMARY KEY (order_dt_id);


--
-- Name: tb_hr_order_hd tb_hr_order_hd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_hr_order_hd
    ADD CONSTRAINT tb_hr_order_hd_pkey PRIMARY KEY (order_id);


--
-- Name: tb_login_account tb_login_account_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_login_account
    ADD CONSTRAINT tb_login_account_pkey PRIMARY KEY (login_id);


--
-- Name: tb_login_account_role tb_login_account_role_login_id_role_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_login_account_role
    ADD CONSTRAINT tb_login_account_role_login_id_role_id_key UNIQUE (login_id, role_id);


--
-- Name: tb_login_account_role tb_login_account_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_login_account_role
    ADD CONSTRAINT tb_login_account_role_pkey PRIMARY KEY (login_account_role_id);


--
-- Name: tb_login_account tb_login_account_tenant_id_login_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_login_account
    ADD CONSTRAINT tb_login_account_tenant_id_login_code_key UNIQUE (tenant_id, login_code);


--
-- Name: tb_material_images tb_material_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_images
    ADD CONSTRAINT tb_material_images_pkey PRIMARY KEY (image_id);


--
-- Name: tb_material_info tb_material_info_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_info
    ADD CONSTRAINT tb_material_info_pkey PRIMARY KEY (material_id);


--
-- Name: tb_menu_permission tb_menu_permission_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu_permission
    ADD CONSTRAINT tb_menu_permission_pkey PRIMARY KEY (menu_id, permission_id);


--
-- Name: tb_menu tb_menu_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu
    ADD CONSTRAINT tb_menu_pkey PRIMARY KEY (menu_id);


--
-- Name: tb_menu tb_menu_tenant_id_menu_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu
    ADD CONSTRAINT tb_menu_tenant_id_menu_code_key UNIQUE (tenant_id, menu_code);


--
-- Name: tb_module tb_module_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_module
    ADD CONSTRAINT tb_module_pkey PRIMARY KEY (module_id);


--
-- Name: tb_module tb_module_tenant_id_module_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_module
    ADD CONSTRAINT tb_module_tenant_id_module_code_key UNIQUE (tenant_id, module_code);


--
-- Name: tb_notice_popup_dismissal tb_notice_popup_dismissal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notice_popup_dismissal
    ADD CONSTRAINT tb_notice_popup_dismissal_pkey PRIMARY KEY (tenant_id, post_id, login_id);


--
-- Name: tb_notification tb_notification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notification
    ADD CONSTRAINT tb_notification_pkey PRIMARY KEY (notification_id);


--
-- Name: tb_permission tb_permission_permission_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_permission
    ADD CONSTRAINT tb_permission_permission_code_key UNIQUE (permission_code);


--
-- Name: tb_permission tb_permission_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_permission
    ADD CONSTRAINT tb_permission_pkey PRIMARY KEY (permission_id);


--
-- Name: tb_process_defect_item tb_process_defect_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_defect_item
    ADD CONSTRAINT tb_process_defect_item_pkey PRIMARY KEY (map_id);


--
-- Name: tb_process_group tb_process_group_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group
    ADD CONSTRAINT tb_process_group_pkey PRIMARY KEY (group_id);


--
-- Name: tb_process_group_process tb_process_group_process_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_process
    ADD CONSTRAINT tb_process_group_process_pkey PRIMARY KEY (map_id);


--
-- Name: tb_process_group tb_process_group_tenant_id_group_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group
    ADD CONSTRAINT tb_process_group_tenant_id_group_id_key UNIQUE (tenant_id, group_id);


--
-- Name: tb_process_group_worker tb_process_group_worker_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_worker
    ADD CONSTRAINT tb_process_group_worker_pkey PRIMARY KEY (map_id);


--
-- Name: tb_process tb_process_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process
    ADD CONSTRAINT tb_process_pkey PRIMARY KEY (process_id);


--
-- Name: tb_purchase_outbound_dt tb_purchase_outbound_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt
    ADD CONSTRAINT tb_purchase_outbound_dt_pkey PRIMARY KEY (purchase_outbound_detail_id);


--
-- Name: tb_purchase_outbound_hd tb_purchase_outbound_hd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_hd
    ADD CONSTRAINT tb_purchase_outbound_hd_pkey PRIMARY KEY (purchase_outbound_id);


--
-- Name: tb_purchase_outbound_request_dt tb_purchase_outbound_request_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_dt
    ADD CONSTRAINT tb_purchase_outbound_request_dt_pkey PRIMARY KEY (purchase_outbound_request_detail_id);


--
-- Name: tb_purchase_outbound_request_hd tb_purchase_outbound_request_hd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_hd
    ADD CONSTRAINT tb_purchase_outbound_request_hd_pkey PRIMARY KEY (purchase_outbound_request_id);


--
-- Name: tb_push_delivery tb_push_delivery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_delivery
    ADD CONSTRAINT tb_push_delivery_pkey PRIMARY KEY (delivery_id);


--
-- Name: tb_push_outbox tb_push_outbox_notification_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_outbox
    ADD CONSTRAINT tb_push_outbox_notification_id_key UNIQUE (notification_id);


--
-- Name: tb_push_outbox tb_push_outbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_outbox
    ADD CONSTRAINT tb_push_outbox_pkey PRIMARY KEY (outbox_id);


--
-- Name: tb_push_subscription tb_push_subscription_endpoint_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_subscription
    ADD CONSTRAINT tb_push_subscription_endpoint_hash_key UNIQUE (endpoint_hash);


--
-- Name: tb_push_subscription tb_push_subscription_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_subscription
    ADD CONSTRAINT tb_push_subscription_pkey PRIMARY KEY (subscription_id);


--
-- Name: tb_role_menu_permission tb_role_menu_permission_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_role_menu_permission
    ADD CONSTRAINT tb_role_menu_permission_pkey PRIMARY KEY (role_id, menu_id, permission_id);


--
-- Name: tb_role tb_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_role
    ADD CONSTRAINT tb_role_pkey PRIMARY KEY (role_id);


--
-- Name: tb_role tb_role_tenant_id_role_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_role
    ADD CONSTRAINT tb_role_tenant_id_role_code_key UNIQUE (tenant_id, role_code);


--
-- Name: tb_sales_destination tb_sales_destination_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_destination
    ADD CONSTRAINT tb_sales_destination_pkey PRIMARY KEY (sales_destination_id);


--
-- Name: tb_sales_statement_dt tb_sales_statement_dt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_dt
    ADD CONSTRAINT tb_sales_statement_dt_pkey PRIMARY KEY (sales_statement_detail_id);


--
-- Name: tb_sales_statement_hd tb_sales_statement_hd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_hd
    ADD CONSTRAINT tb_sales_statement_hd_pkey PRIMARY KEY (sales_statement_id);


--
-- Name: tb_system_access_log tb_system_access_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_system_access_log
    ADD CONSTRAINT tb_system_access_log_pkey PRIMARY KEY (access_log_id);


--
-- Name: tb_system_change_history tb_system_change_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_system_change_history
    ADD CONSTRAINT tb_system_change_history_pkey PRIMARY KEY (change_history_id);


--
-- Name: tb_system_policy_history tb_system_policy_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_system_policy_history
    ADD CONSTRAINT tb_system_policy_history_pkey PRIMARY KEY (history_id);


--
-- Name: tb_system_policy tb_system_policy_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_system_policy
    ADD CONSTRAINT tb_system_policy_pkey PRIMARY KEY (policy_id);


--
-- Name: tb_tenant tb_tenant_admin_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_tenant
    ADD CONSTRAINT tb_tenant_admin_email_key UNIQUE (admin_email);


--
-- Name: tb_tenant tb_tenant_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_tenant
    ADD CONSTRAINT tb_tenant_pkey PRIMARY KEY (tenant_id);


--
-- Name: tb_tenant tb_tenant_tenant_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_tenant
    ADD CONSTRAINT tb_tenant_tenant_code_key UNIQUE (tenant_code);


--
-- Name: tb_user_menu_favorite_folder tb_user_menu_favorite_folder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite_folder
    ADD CONSTRAINT tb_user_menu_favorite_folder_pkey PRIMARY KEY (favorite_folder_id);


--
-- Name: tb_user_menu_favorite tb_user_menu_favorite_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite
    ADD CONSTRAINT tb_user_menu_favorite_pkey PRIMARY KEY (favorite_id);


--
-- Name: tb_user tb_user_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user
    ADD CONSTRAINT tb_user_pkey PRIMARY KEY (user_id);


--
-- Name: tb_user tb_user_tenant_id_email_addr_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user
    ADD CONSTRAINT tb_user_tenant_id_email_addr_key UNIQUE (tenant_id, email_addr);


--
-- Name: tb_week tb_week_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_week
    ADD CONSTRAINT tb_week_pkey PRIMARY KEY (week_id);


--
-- Name: tb_workdate tb_workdate_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_workdate
    ADD CONSTRAINT tb_workdate_pkey PRIMARY KEY (workdate_id);


--
-- Name: tb_board_post_view_history uk_board_post_view_history_tenant_post_login; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post_view_history
    ADD CONSTRAINT uk_board_post_view_history_tenant_post_login UNIQUE (tenant_id, post_id, login_id);


--
-- Name: tb_common_code_group uk_common_code_group_tenant_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_group
    ADD CONSTRAINT uk_common_code_group_tenant_code UNIQUE (tenant_id, group_code);


--
-- Name: tb_common_code_item uk_common_code_item_group_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_item
    ADD CONSTRAINT uk_common_code_item_group_code UNIQUE (group_id, item_code);


--
-- Name: tb_electronic_approval_view_history uk_electronic_approval_view_history_tenant_document_login; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_view_history
    ADD CONSTRAINT uk_electronic_approval_view_history_tenant_document_login UNIQUE (tenant_id, electronic_approval_id, login_id);


--
-- Name: tb_item_default_supplier uk_item_default_supplier_material; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_default_supplier
    ADD CONSTRAINT uk_item_default_supplier_material UNIQUE (tenant_id, material_id);


--
-- Name: tb_purchase_confirm_hd uk_purchase_confirm_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_confirm_hd
    ADD CONSTRAINT uk_purchase_confirm_hd_id_tenant UNIQUE (purchase_confirm_id, tenant_id);


--
-- Name: tb_purchase_confirm_hd uk_purchase_confirm_hd_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_confirm_hd
    ADD CONSTRAINT uk_purchase_confirm_hd_no UNIQUE (tenant_id, confirm_no);


--
-- Name: tb_week uk_week_tenant_year_week; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_week
    ADD CONSTRAINT uk_week_tenant_year_week UNIQUE (tenant_id, year, week);


--
-- Name: tb_workdate uk_workdate_tenant_date; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_workdate
    ADD CONSTRAINT uk_workdate_tenant_date UNIQUE (tenant_id, work_date);


--
-- Name: tb_co_work_standard_formula_dt uq_co_work_standard_formula_sort; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_formula_dt
    ADD CONSTRAINT uq_co_work_standard_formula_sort UNIQUE (tenant_id, work_standard_id, sort_seq);


--
-- Name: tb_co_work_standard_hd uq_co_work_standard_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT uq_co_work_standard_hd_id_tenant UNIQUE (work_standard_id, tenant_id);


--
-- Name: tb_co_work_standard_hd uq_co_work_standard_hd_tenant_management_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT uq_co_work_standard_hd_tenant_management_no UNIQUE (tenant_id, management_no);


--
-- Name: tb_co_work_standard_hd uq_co_work_standard_hd_tenant_material_revision; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT uq_co_work_standard_hd_tenant_material_revision UNIQUE (tenant_id, material_id, revision);


--
-- Name: tb_co_work_standard_hd uq_co_work_standard_hd_tenant_work_standard_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT uq_co_work_standard_hd_tenant_work_standard_no UNIQUE (tenant_id, work_standard_no);


--
-- Name: tb_co_work_standard_process_dt uq_co_work_standard_process_sort; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_dt
    ADD CONSTRAINT uq_co_work_standard_process_sort UNIQUE (tenant_id, work_standard_id, sort_seq);


--
-- Name: tb_co_work_standard_set_product_dt uq_co_work_standard_set_product_sort; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_set_product_dt
    ADD CONSTRAINT uq_co_work_standard_set_product_sort UNIQUE (tenant_id, work_standard_id, sort_seq);


--
-- Name: tb_co_work_standard_sub_material_dt uq_co_work_standard_sub_material_sort; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_sub_material_dt
    ADD CONSTRAINT uq_co_work_standard_sub_material_sort UNIQUE (tenant_id, work_standard_id, sort_seq);


--
-- Name: tb_co_work_standard_process_input_dt uq_co_ws_process_input_formula; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_input_dt
    ADD CONSTRAINT uq_co_ws_process_input_formula UNIQUE (tenant_id, formula_detail_id);


--
-- Name: tb_co_work_standard_process_input_dt uq_co_ws_process_input_seq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_input_dt
    ADD CONSTRAINT uq_co_ws_process_input_seq UNIQUE (tenant_id, process_detail_id, sort_seq);


--
-- Name: tb_common_comment_like uq_common_comment_like_actor; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment_like
    ADD CONSTRAINT uq_common_comment_like_actor UNIQUE (tenant_id, comment_id, user_id);


--
-- Name: tb_common_mail_log uq_common_mail_log_track; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_mail_log
    ADD CONSTRAINT uq_common_mail_log_track UNIQUE (track_token);


--
-- Name: tb_common_share_link uq_common_share_link_token; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_share_link
    ADD CONSTRAINT uq_common_share_link_token UNIQUE (share_token);


--
-- Name: tb_customer_info uq_customer_id_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_info
    ADD CONSTRAINT uq_customer_id_tenant_id UNIQUE (customer_id, tenant_id);


--
-- Name: tb_defect_item uq_defect_item_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_defect_item
    ADD CONSTRAINT uq_defect_item_tenant_id UNIQUE (tenant_id, defect_item_id);


--
-- Name: tb_defect_item uq_defect_item_tenant_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_defect_item
    ADD CONSTRAINT uq_defect_item_tenant_name UNIQUE (tenant_id, name);


--
-- Name: tb_direct_message_thread uq_direct_message_thread_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message_thread
    ADD CONSTRAINT uq_direct_message_thread_tenant_id UNIQUE (tenant_id, thread_id);


--
-- Name: tb_drafting_work_category_authority uq_drafting_work_category_authority_mapping; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_authority
    ADD CONSTRAINT uq_drafting_work_category_authority_mapping UNIQUE (tenant_id, drafting_work_category_id, employee_no);


--
-- Name: tb_drafting_work_category_group uq_drafting_work_category_group_tenant_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_group
    ADD CONSTRAINT uq_drafting_work_category_group_tenant_code UNIQUE (tenant_id, cata_code);


--
-- Name: tb_electronic_approval_line_info uq_electronic_approval_line_position; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_info
    ADD CONSTRAINT uq_electronic_approval_line_position UNIQUE (tenant_id, electronic_approval_id, stage_order, participant_order);


--
-- Name: tb_electronic_approval_line_template_info uq_electronic_approval_line_template_info_participant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template_info
    ADD CONSTRAINT uq_electronic_approval_line_template_info_participant UNIQUE (tenant_id, template_id, participant_user_id);


--
-- Name: tb_electronic_approval_line_template_info uq_electronic_approval_line_template_info_position; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template_info
    ADD CONSTRAINT uq_electronic_approval_line_template_info_position UNIQUE (tenant_id, template_id, stage_order, participant_order);


--
-- Name: tb_electronic_approval_line_template uq_electronic_approval_line_template_owner_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template
    ADD CONSTRAINT uq_electronic_approval_line_template_owner_name UNIQUE (tenant_id, owner_user_id, eabus_no, template_name);


--
-- Name: tb_electronic_approval_line_template uq_electronic_approval_line_template_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template
    ADD CONSTRAINT uq_electronic_approval_line_template_tenant_id UNIQUE (tenant_id, template_id);


--
-- Name: tb_electronic_approval_main uq_electronic_approval_main_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_main
    ADD CONSTRAINT uq_electronic_approval_main_tenant_id UNIQUE (tenant_id, electronic_approval_id);


--
-- Name: tb_equipment_cleaning_dt uq_equipment_cleaning_dt_day; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_cleaning_dt
    ADD CONSTRAINT uq_equipment_cleaning_dt_day UNIQUE (tenant_id, equipment_id, work_dt);


--
-- Name: tb_equipment_info uq_equipment_id_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT uq_equipment_id_tenant_id UNIQUE (equipment_id, tenant_id);


--
-- Name: tb_equipment_info uq_equipment_info_sys_cd; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT uq_equipment_info_sys_cd UNIQUE (tenant_id, equip_sys_cd);


--
-- Name: tb_equipment_inspection_dt uq_equipment_inspection_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_dt
    ADD CONSTRAINT uq_equipment_inspection_dt_line UNIQUE (tenant_id, equipment_id, inspection_dt, inspection_seq, line_no);


--
-- Name: tb_equipment_inspection_item_dt uq_equipment_inspection_item_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_item_dt
    ADD CONSTRAINT uq_equipment_inspection_item_dt_line UNIQUE (tenant_id, equipment_id, line_no);


--
-- Name: tb_equipment_material_dt uq_equipment_material_dt_day; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_material_dt
    ADD CONSTRAINT uq_equipment_material_dt_day UNIQUE (tenant_id, equipment_id, material_id, used_dt);


--
-- Name: tb_groupware_workspace_column uq_gw_workspace_column_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_column
    ADD CONSTRAINT uq_gw_workspace_column_tenant UNIQUE (tenant_id, column_id);


--
-- Name: tb_groupware_workspace_group uq_gw_workspace_group_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_group
    ADD CONSTRAINT uq_gw_workspace_group_tenant UNIQUE (tenant_id, group_id);


--
-- Name: tb_groupware_workspace_post uq_gw_workspace_post_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_post
    ADD CONSTRAINT uq_gw_workspace_post_tenant UNIQUE (tenant_id, post_id);


--
-- Name: tb_groupware_workspace_room uq_gw_workspace_room_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_room
    ADD CONSTRAINT uq_gw_workspace_room_tenant UNIQUE (tenant_id, room_id);


--
-- Name: tb_warehouse_location_material uq_location_material; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location_material
    ADD CONSTRAINT uq_location_material UNIQUE (tenant_id, warehouse_id, location_code, material_id);


--
-- Name: tb_material_info uq_material_id_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_info
    ADD CONSTRAINT uq_material_id_tenant_id UNIQUE (material_id, tenant_id);


--
-- Name: tb_material_lot uq_material_lot_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_lot
    ADD CONSTRAINT uq_material_lot_tenant_id UNIQUE (tenant_id, lot_id);


--
-- Name: tb_material_lot uq_material_lot_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_lot
    ADD CONSTRAINT uq_material_lot_tenant_no UNIQUE (tenant_id, lot_no);


--
-- Name: tb_notification uq_notification_source_recipient; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notification
    ADD CONSTRAINT uq_notification_source_recipient UNIQUE (tenant_id, recipient_user_id, event_type, source_type, source_id);


--
-- Name: tb_process_defect_item uq_process_defect_item; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_defect_item
    ADD CONSTRAINT uq_process_defect_item UNIQUE (tenant_id, process_id, defect_item_id);


--
-- Name: tb_process_group_process uq_process_group_process; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_process
    ADD CONSTRAINT uq_process_group_process UNIQUE (tenant_id, group_id, process_id);


--
-- Name: tb_process_group_worker uq_process_group_worker; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_worker
    ADD CONSTRAINT uq_process_group_worker UNIQUE (tenant_id, group_id, user_id);


--
-- Name: tb_process uq_process_tenant_process; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process
    ADD CONSTRAINT uq_process_tenant_process UNIQUE (tenant_id, process_id);


--
-- Name: tb_production_batch_dt uq_production_batch_dt_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_dt
    ADD CONSTRAINT uq_production_batch_dt_no UNIQUE (tenant_id, batch_no);


--
-- Name: tb_production_package_dt uq_production_package_dt_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT uq_production_package_dt_no UNIQUE (tenant_id, package_no);


--
-- Name: tb_purchase_arrival_dt uq_purchase_arrival_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt
    ADD CONSTRAINT uq_purchase_arrival_dt_line UNIQUE (purchase_arrival_id, line_no);


--
-- Name: tb_purchase_arrival_hd uq_purchase_arrival_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd
    ADD CONSTRAINT uq_purchase_arrival_hd_id_tenant UNIQUE (purchase_arrival_id, tenant_id);


--
-- Name: tb_purchase_arrival_hd uq_purchase_arrival_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd
    ADD CONSTRAINT uq_purchase_arrival_hd_tenant_no UNIQUE (tenant_id, arrival_no);


--
-- Name: tb_purchase_order_dt uq_purchase_order_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_dt
    ADD CONSTRAINT uq_purchase_order_dt_line UNIQUE (purchase_order_id, line_no);


--
-- Name: tb_purchase_order_hd uq_purchase_order_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd
    ADD CONSTRAINT uq_purchase_order_hd_id_tenant UNIQUE (purchase_order_id, tenant_id);


--
-- Name: tb_purchase_order_hd uq_purchase_order_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd
    ADD CONSTRAINT uq_purchase_order_hd_tenant_no UNIQUE (tenant_id, order_no);


--
-- Name: tb_purchase_outbound_dt uq_purchase_outbound_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt
    ADD CONSTRAINT uq_purchase_outbound_dt_line UNIQUE (purchase_outbound_id, line_no);


--
-- Name: tb_purchase_outbound_dt uq_purchase_outbound_dt_request_stock; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt
    ADD CONSTRAINT uq_purchase_outbound_dt_request_stock UNIQUE (purchase_outbound_id, purchase_outbound_request_detail_id, warehouse_id, location_code, lot_id);


--
-- Name: tb_purchase_outbound_hd uq_purchase_outbound_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_hd
    ADD CONSTRAINT uq_purchase_outbound_hd_id_tenant UNIQUE (purchase_outbound_id, tenant_id);


--
-- Name: tb_purchase_outbound_hd uq_purchase_outbound_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_hd
    ADD CONSTRAINT uq_purchase_outbound_hd_tenant_no UNIQUE (tenant_id, outbound_no);


--
-- Name: tb_purchase_outbound_request_dt uq_purchase_outbound_request_dt_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_dt
    ADD CONSTRAINT uq_purchase_outbound_request_dt_id_tenant UNIQUE (purchase_outbound_request_detail_id, tenant_id);


--
-- Name: tb_purchase_outbound_request_dt uq_purchase_outbound_request_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_dt
    ADD CONSTRAINT uq_purchase_outbound_request_dt_line UNIQUE (purchase_outbound_request_id, line_no);


--
-- Name: tb_purchase_outbound_request_hd uq_purchase_outbound_request_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_hd
    ADD CONSTRAINT uq_purchase_outbound_request_hd_id_tenant UNIQUE (purchase_outbound_request_id, tenant_id);


--
-- Name: tb_purchase_outbound_request_hd uq_purchase_outbound_request_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_hd
    ADD CONSTRAINT uq_purchase_outbound_request_hd_tenant_no UNIQUE (tenant_id, request_no);


--
-- Name: tb_purchase_receipt_dt uq_purchase_receipt_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT uq_purchase_receipt_dt_line UNIQUE (purchase_receipt_id, line_no);


--
-- Name: tb_purchase_receipt_hd uq_purchase_receipt_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd
    ADD CONSTRAINT uq_purchase_receipt_hd_id_tenant UNIQUE (purchase_receipt_id, tenant_id);


--
-- Name: tb_purchase_receipt_hd uq_purchase_receipt_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd
    ADD CONSTRAINT uq_purchase_receipt_hd_tenant_no UNIQUE (tenant_id, receipt_no);


--
-- Name: tb_purchase_request_dt uq_purchase_request_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT uq_purchase_request_dt_line UNIQUE (purchase_request_id, line_no);


--
-- Name: tb_purchase_request_hd uq_purchase_request_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_hd
    ADD CONSTRAINT uq_purchase_request_hd_id_tenant UNIQUE (purchase_request_id, tenant_id);


--
-- Name: tb_purchase_request_hd uq_purchase_request_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_hd
    ADD CONSTRAINT uq_purchase_request_hd_tenant_no UNIQUE (tenant_id, request_no);


--
-- Name: tb_push_delivery uq_push_delivery_outbox_subscription; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_delivery
    ADD CONSTRAINT uq_push_delivery_outbox_subscription UNIQUE (outbox_id, subscription_id);


--
-- Name: tb_quality_inspection_dt uq_quality_inspection_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_dt
    ADD CONSTRAINT uq_quality_inspection_dt_line UNIQUE (quality_inspection_id, line_no);


--
-- Name: tb_quality_inspection_hd uq_quality_inspection_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_hd
    ADD CONSTRAINT uq_quality_inspection_hd_id_tenant UNIQUE (quality_inspection_id, tenant_id);


--
-- Name: tb_quality_inspection_hd uq_quality_inspection_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_hd
    ADD CONSTRAINT uq_quality_inspection_hd_tenant_no UNIQUE (tenant_id, inspection_no);


--
-- Name: tb_sales_delivery_dt uq_sales_delivery_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT uq_sales_delivery_dt_line UNIQUE (sales_delivery_id, line_no);


--
-- Name: tb_sales_delivery_dt uq_sales_delivery_dt_plan_source; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT uq_sales_delivery_dt_plan_source UNIQUE (sales_delivery_id, sales_delivery_plan_detail_id);


--
-- Name: tb_sales_delivery_dt uq_sales_delivery_dt_stock_ref; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT uq_sales_delivery_dt_stock_ref UNIQUE (sales_delivery_detail_id, sales_delivery_id, tenant_id, warehouse_id);


--
-- Name: tb_sales_delivery_hd uq_sales_delivery_hd_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT uq_sales_delivery_hd_no UNIQUE (tenant_id, delivery_no);


--
-- Name: tb_sales_delivery_hd uq_sales_delivery_hd_order; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT uq_sales_delivery_hd_order UNIQUE (sales_delivery_id, tenant_id, sales_order_id);


--
-- Name: tb_sales_delivery_hd uq_sales_delivery_hd_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT uq_sales_delivery_hd_tenant UNIQUE (sales_delivery_id, tenant_id);


--
-- Name: tb_sales_delivery_hd uq_sales_delivery_hd_type; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT uq_sales_delivery_hd_type UNIQUE (sales_delivery_id, tenant_id, delivery_type);


--
-- Name: tb_sales_delivery_lot_dt uq_sales_delivery_lot_dt_seq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_lot_dt
    ADD CONSTRAINT uq_sales_delivery_lot_dt_seq UNIQUE (sales_delivery_detail_id, lot_seq);


--
-- Name: tb_sales_delivery_plan_dt uq_sales_delivery_plan_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_dt
    ADD CONSTRAINT uq_sales_delivery_plan_dt_line UNIQUE (sales_delivery_plan_id, line_no);


--
-- Name: tb_sales_delivery_plan_dt uq_sales_delivery_plan_dt_reference; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_dt
    ADD CONSTRAINT uq_sales_delivery_plan_dt_reference UNIQUE (sales_delivery_plan_detail_id, tenant_id, sales_order_id, sales_order_detail_id);


--
-- Name: tb_sales_delivery_plan_hd uq_sales_delivery_plan_hd_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_hd
    ADD CONSTRAINT uq_sales_delivery_plan_hd_no UNIQUE (tenant_id, plan_no);


--
-- Name: tb_sales_delivery_plan_hd uq_sales_delivery_plan_hd_plan_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_hd
    ADD CONSTRAINT uq_sales_delivery_plan_hd_plan_tenant UNIQUE (sales_delivery_plan_id, tenant_id);


--
-- Name: tb_sales_destination uq_sales_destination_id_customer_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_destination
    ADD CONSTRAINT uq_sales_destination_id_customer_tenant UNIQUE (sales_destination_id, customer_id, tenant_id);


--
-- Name: tb_sales_destination uq_sales_destination_tenant_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_destination
    ADD CONSTRAINT uq_sales_destination_tenant_code UNIQUE (tenant_id, destination_code);


--
-- Name: tb_sales_order_dt uq_sales_order_dt_delivery_reference; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_dt
    ADD CONSTRAINT uq_sales_order_dt_delivery_reference UNIQUE (sales_order_detail_id, sales_order_id, tenant_id, material_id);


--
-- Name: tb_sales_order_dt uq_sales_order_dt_order_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_dt
    ADD CONSTRAINT uq_sales_order_dt_order_line UNIQUE (sales_order_id, line_no);


--
-- Name: tb_sales_order_hd uq_sales_order_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd
    ADD CONSTRAINT uq_sales_order_hd_id_tenant UNIQUE (sales_order_id, tenant_id);


--
-- Name: tb_sales_order_hd uq_sales_order_hd_tenant_order_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd
    ADD CONSTRAINT uq_sales_order_hd_tenant_order_no UNIQUE (tenant_id, order_no);


--
-- Name: tb_sales_quotation_dt uq_sales_quotation_dt_quotation_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_dt
    ADD CONSTRAINT uq_sales_quotation_dt_quotation_line UNIQUE (quotation_id, line_no);


--
-- Name: tb_sales_quotation_hd uq_sales_quotation_hd_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_hd
    ADD CONSTRAINT uq_sales_quotation_hd_id_tenant UNIQUE (quotation_id, tenant_id);


--
-- Name: tb_sales_quotation_hd uq_sales_quotation_hd_tenant_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_hd
    ADD CONSTRAINT uq_sales_quotation_hd_tenant_no UNIQUE (tenant_id, quotation_no);


--
-- Name: tb_sales_statement_dt uq_sales_statement_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_dt
    ADD CONSTRAINT uq_sales_statement_line UNIQUE (sales_statement_id, line_no);


--
-- Name: tb_sales_statement_hd uq_sales_statement_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_hd
    ADD CONSTRAINT uq_sales_statement_no UNIQUE (tenant_id, statement_no);


--
-- Name: tb_sales_statement_hd uq_sales_statement_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_hd
    ADD CONSTRAINT uq_sales_statement_tenant UNIQUE (sales_statement_id, tenant_id);


--
-- Name: tb_stock_monthly uq_stock_monthly_stock_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly
    ADD CONSTRAINT uq_stock_monthly_stock_key UNIQUE (tenant_id, stock_month, warehouse_id, location_code, material_id, lot_id);


--
-- Name: tb_stock_onhand uq_stock_onhand_stock_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand
    ADD CONSTRAINT uq_stock_onhand_stock_key UNIQUE (tenant_id, warehouse_id, location_code, material_id, lot_id);


--
-- Name: tb_stock_opening_dt uq_stock_opening_dt_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt
    ADD CONSTRAINT uq_stock_opening_dt_line UNIQUE (stock_opening_id, line_no);


--
-- Name: tb_stock_opening_hd uq_stock_opening_hd_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_hd
    ADD CONSTRAINT uq_stock_opening_hd_no UNIQUE (tenant_id, opening_no);


--
-- Name: tb_stock_opening_hd uq_stock_opening_hd_tenant_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_hd
    ADD CONSTRAINT uq_stock_opening_hd_tenant_id UNIQUE (stock_opening_id, tenant_id);


--
-- Name: tb_system_policy uq_system_policy_tenant_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_system_policy
    ADD CONSTRAINT uq_system_policy_tenant_code UNIQUE (tenant_id, policy_code);


--
-- Name: tb_cls_item uq_tb_cls_item_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_item
    ADD CONSTRAINT uq_tb_cls_item_id_tenant UNIQUE (item_cls_id, tenant_id);


--
-- Name: tb_cls_partner uq_tb_cls_partner_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_partner
    ADD CONSTRAINT uq_tb_cls_partner_id_tenant UNIQUE (partner_cls_id, tenant_id);


--
-- Name: tb_cls_partner uq_tb_cls_partner_id_upper_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_partner
    ADD CONSTRAINT uq_tb_cls_partner_id_upper_tenant UNIQUE (partner_cls_id, upper_partner_cls_id, tenant_id);


--
-- Name: tb_common_comment uq_tb_common_comment_tenant_comment; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment
    ADD CONSTRAINT uq_tb_common_comment_tenant_comment UNIQUE (tenant_id, comment_id);


--
-- Name: tb_common_reaction uq_tb_common_reaction; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_reaction
    ADD CONSTRAINT uq_tb_common_reaction UNIQUE (tenant_id, target_type, target_id, reaction_type, user_id);


--
-- Name: tb_customer_info uq_tb_customer_info_factory_customer_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_info
    ADD CONSTRAINT uq_tb_customer_info_factory_customer_code UNIQUE (tenant_id, customer_code);


--
-- Name: tb_electronic_approval_main uq_tb_electronic_approval_main_tenant_document_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_main
    ADD CONSTRAINT uq_tb_electronic_approval_main_tenant_document_no UNIQUE (tenant_id, document_no);


--
-- Name: tb_item_partner_price uq_tb_item_partner_price_business_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_partner_price
    ADD CONSTRAINT uq_tb_item_partner_price_business_key UNIQUE (tenant_id, material_id, customer_id, trade_type, start_dt);


--
-- Name: tb_item_partner_price uq_tb_item_partner_price_id_tenant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_partner_price
    ADD CONSTRAINT uq_tb_item_partner_price_id_tenant UNIQUE (price_id, tenant_id);


--
-- Name: tb_material_info uq_tb_material_info_tenant_material_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_info
    ADD CONSTRAINT uq_tb_material_info_tenant_material_code UNIQUE (tenant_id, material_code);


--
-- Name: tb_warehouse uq_tb_warehouse_tenant_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse
    ADD CONSTRAINT uq_tb_warehouse_tenant_code UNIQUE (tenant_id, warehouse_code);


--
-- Name: tb_user_menu_favorite_folder uq_user_menu_favorite_folder_owner; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite_folder
    ADD CONSTRAINT uq_user_menu_favorite_folder_owner UNIQUE (favorite_folder_id, tenant_id, user_id);


--
-- Name: tb_user_menu_favorite uq_user_menu_favorite_menu; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite
    ADD CONSTRAINT uq_user_menu_favorite_menu UNIQUE (tenant_id, user_id, menu_id);


--
-- Name: tb_warehouse_location uq_warehouse_location_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location
    ADD CONSTRAINT uq_warehouse_location_key UNIQUE (tenant_id, warehouse_id, location_code);


--
-- Name: idx_co_ws_process_input_standard; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_co_ws_process_input_standard ON public.tb_co_work_standard_process_input_dt USING btree (tenant_id, work_standard_id);


--
-- Name: idx_common_code_group_module; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_common_code_group_module ON public.tb_common_code_group USING btree (tenant_id, module_cd);


--
-- Name: idx_common_mail_log_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_common_mail_log_created ON public.tb_common_mail_log USING btree (tenant_id, created_at DESC);


--
-- Name: idx_common_mail_log_share; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_common_mail_log_share ON public.tb_common_mail_log USING btree (share_id);


--
-- Name: idx_common_share_access_share; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_common_share_access_share ON public.tb_common_share_access_log USING btree (share_id, occurred_at);


--
-- Name: idx_common_share_link_doc; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_common_share_link_doc ON public.tb_common_share_link USING btree (tenant_id, doc_type, doc_ref_id);


--
-- Name: idx_customer_contact_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_customer_contact_customer ON public.tb_customer_contact USING btree (tenant_id, customer_id);


--
-- Name: idx_department_manager_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_department_manager_user ON public.tb_department USING btree (manager_user_id);


--
-- Name: idx_direct_message_inbox_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_direct_message_inbox_unread ON public.tb_direct_message USING btree (tenant_id, recipient_user_id, created_at DESC, message_id DESC) WHERE (read_at IS NULL);


--
-- Name: idx_direct_message_sender; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_direct_message_sender ON public.tb_direct_message USING btree (tenant_id, sender_user_id, created_at DESC, message_id DESC);


--
-- Name: idx_direct_message_thread_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_direct_message_thread_order ON public.tb_direct_message USING btree (tenant_id, thread_id, created_at, message_id);


--
-- Name: idx_direct_message_thread_participant_a; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_direct_message_thread_participant_a ON public.tb_direct_message_thread USING btree (tenant_id, participant_a_user_id, updated_at DESC, thread_id DESC);


--
-- Name: idx_direct_message_thread_participant_b; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_direct_message_thread_participant_b ON public.tb_direct_message_thread USING btree (tenant_id, participant_b_user_id, updated_at DESC, thread_id DESC);


--
-- Name: idx_drafting_work_category_approver_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_approver_id ON public.tb_drafting_work_category USING btree (approver_id);


--
-- Name: idx_drafting_work_category_authority_employee_no; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_authority_employee_no ON public.tb_drafting_work_category_authority USING btree (employee_no);


--
-- Name: idx_drafting_work_category_authority_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_authority_tenant ON public.tb_drafting_work_category_authority USING btree (tenant_id);


--
-- Name: idx_drafting_work_category_authority_use_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_authority_use_at ON public.tb_drafting_work_category_authority USING btree (use_at);


--
-- Name: idx_drafting_work_category_authority_work_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_authority_work_category ON public.tb_drafting_work_category_authority USING btree (drafting_work_category_id);


--
-- Name: idx_drafting_work_category_cata_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_cata_type ON public.tb_drafting_work_category USING btree (cata_type_code);


--
-- Name: idx_drafting_work_category_category_item_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_category_item_id ON public.tb_drafting_work_category USING btree (category_item_id);


--
-- Name: idx_drafting_work_category_group_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_group_id ON public.tb_drafting_work_category USING btree (drafting_work_category_group_id);


--
-- Name: idx_drafting_work_category_group_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_group_tenant ON public.tb_drafting_work_category_group USING btree (tenant_id);


--
-- Name: idx_drafting_work_category_group_use_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_group_use_at ON public.tb_drafting_work_category_group USING btree (use_at);


--
-- Name: idx_drafting_work_category_reg_term_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_reg_term_id ON public.tb_drafting_work_category USING btree (reg_term_id);


--
-- Name: idx_drafting_work_category_reviewer_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_reviewer_id ON public.tb_drafting_work_category USING btree (reviewer_id);


--
-- Name: idx_drafting_work_category_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_tenant ON public.tb_drafting_work_category USING btree (tenant_id);


--
-- Name: idx_drafting_work_category_use_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_drafting_work_category_use_at ON public.tb_drafting_work_category USING btree (use_at);


--
-- Name: idx_electronic_approval_line_document_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_electronic_approval_line_document_order ON public.tb_electronic_approval_line_info USING btree (tenant_id, electronic_approval_id, stage_order, participant_order);


--
-- Name: idx_electronic_approval_line_pending_actor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_electronic_approval_line_pending_actor ON public.tb_electronic_approval_line_info USING btree (tenant_id, participant_user_id, action_status) WHERE ((action_status)::text = ANY ((ARRAY['WAITING'::character varying, 'PENDING'::character varying])::text[]));


--
-- Name: idx_electronic_approval_main_tenant_drafter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_electronic_approval_main_tenant_drafter ON public.tb_electronic_approval_main USING btree (tenant_id, drafter_id, created_at DESC);


--
-- Name: idx_electronic_approval_main_tenant_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_electronic_approval_main_tenant_status ON public.tb_electronic_approval_main USING btree (tenant_id, document_status, updated_at DESC);


--
-- Name: idx_electronic_approval_pin_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_electronic_approval_pin_document ON public.tb_electronic_approval_pin USING btree (tenant_id, electronic_approval_id);


--
-- Name: idx_gw_workspace_column_room; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gw_workspace_column_room ON public.tb_groupware_workspace_column USING btree (tenant_id, room_id, deleted_yn, sort_order);


--
-- Name: idx_gw_workspace_group_room; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gw_workspace_group_room ON public.tb_groupware_workspace_group USING btree (tenant_id, room_id);


--
-- Name: idx_gw_workspace_member_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gw_workspace_member_department ON public.tb_groupware_workspace_member USING btree (tenant_id, department_id) WHERE ((member_type)::text = 'DEPARTMENT'::text);


--
-- Name: idx_gw_workspace_member_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gw_workspace_member_user ON public.tb_groupware_workspace_member USING btree (tenant_id, user_id) WHERE ((member_type)::text = 'USER'::text);


--
-- Name: idx_gw_workspace_post_column; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gw_workspace_post_column ON public.tb_groupware_workspace_post USING btree (tenant_id, column_id);


--
-- Name: idx_gw_workspace_post_room; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gw_workspace_post_room ON public.tb_groupware_workspace_post USING btree (tenant_id, room_id, created_at DESC, post_id DESC);


--
-- Name: idx_login_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_login_code ON public.tb_login_account USING btree (login_code);


--
-- Name: idx_module_menu; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_module_menu ON public.tb_menu USING btree (module_id);


--
-- Name: idx_notice_login_popup_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_login_popup_active ON public.tb_board_post USING btree (tenant_id, popup_end_date, created_at DESC, post_id DESC) WHERE (((board_type_code)::text = 'NOTICE'::text) AND (is_deleted = 'N'::bpchar) AND (login_popup_yn = 'Y'::bpchar));


--
-- Name: idx_notification_active_page; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notification_active_page ON public.tb_notification USING btree (tenant_id, recipient_user_id, created_at DESC, notification_id DESC) WHERE (archived_at IS NULL);


--
-- Name: idx_notification_active_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notification_active_unread ON public.tb_notification USING btree (tenant_id, recipient_user_id) WHERE ((read_at IS NULL) AND (archived_at IS NULL));


--
-- Name: idx_notification_recipient_page; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notification_recipient_page ON public.tb_notification USING btree (tenant_id, recipient_user_id, created_at DESC, notification_id DESC);


--
-- Name: idx_notification_recipient_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notification_recipient_unread ON public.tb_notification USING btree (tenant_id, recipient_user_id, created_at DESC, notification_id DESC) WHERE (read_at IS NULL);


--
-- Name: idx_parent_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_parent_department ON public.tb_department USING btree (parent_department_id);


--
-- Name: idx_parent_menu; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_parent_menu ON public.tb_menu USING btree (parent_menu_id);


--
-- Name: idx_process_defect_item_defect; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_process_defect_item_defect ON public.tb_process_defect_item USING btree (tenant_id, defect_item_id);


--
-- Name: idx_process_group_process_process; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_process_group_process_process ON public.tb_process_group_process USING btree (tenant_id, process_id);


--
-- Name: idx_process_group_worker_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_process_group_worker_user ON public.tb_process_group_worker USING btree (tenant_id, user_id);


--
-- Name: idx_purchase_outbound_dt_lot; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_outbound_dt_lot ON public.tb_purchase_outbound_dt USING btree (tenant_id, lot_id);


--
-- Name: idx_purchase_outbound_dt_request_detail; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_outbound_dt_request_detail ON public.tb_purchase_outbound_dt USING btree (tenant_id, purchase_outbound_request_detail_id);


--
-- Name: idx_purchase_outbound_hd_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_outbound_hd_dt ON public.tb_purchase_outbound_hd USING btree (tenant_id, outbound_dt);


--
-- Name: idx_purchase_outbound_request_dt_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_outbound_request_dt_material ON public.tb_purchase_outbound_request_dt USING btree (tenant_id, material_id);


--
-- Name: idx_purchase_outbound_request_dt_out_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_outbound_request_dt_out_dt ON public.tb_purchase_outbound_request_dt USING btree (tenant_id, out_request_dt);


--
-- Name: idx_purchase_outbound_request_hd_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_outbound_request_hd_dt ON public.tb_purchase_outbound_request_hd USING btree (tenant_id, request_dt);


--
-- Name: idx_push_delivery_claim_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_delivery_claim_expired ON public.tb_push_delivery USING btree (lease_until, delivery_id) WHERE ((status)::text = 'PROCESSING'::text);


--
-- Name: idx_push_delivery_claim_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_delivery_claim_pending ON public.tb_push_delivery USING btree (created_at, delivery_id) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: idx_push_delivery_claim_retry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_delivery_claim_retry ON public.tb_push_delivery USING btree (next_attempt_at, delivery_id) WHERE ((status)::text = 'RETRY_WAIT'::text);


--
-- Name: idx_push_outbox_claim_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_outbox_claim_expired ON public.tb_push_outbox USING btree (lease_until, outbox_id) WHERE ((status)::text = 'PROCESSING'::text);


--
-- Name: idx_push_outbox_claim_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_outbox_claim_pending ON public.tb_push_outbox USING btree (created_at, outbox_id) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: idx_push_subscription_active_recipient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_push_subscription_active_recipient ON public.tb_push_subscription USING btree (tenant_id, user_id, subscription_id) WHERE ((status)::text = 'ACTIVE'::text);


--
-- Name: idx_role_menu_permission_menu; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_menu_permission_menu ON public.tb_role_menu_permission USING btree (menu_id);


--
-- Name: idx_role_menu_permission_permission; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_menu_permission_permission ON public.tb_role_menu_permission USING btree (permission_id);


--
-- Name: idx_role_menu_permission_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_menu_permission_role ON public.tb_role_menu_permission USING btree (role_id);


--
-- Name: idx_sales_delivery_dt_warehouse; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_delivery_dt_warehouse ON public.tb_sales_delivery_dt USING btree (tenant_id, warehouse_id);


--
-- Name: idx_sales_delivery_lot_dt_delivery; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_delivery_lot_dt_delivery ON public.tb_sales_delivery_lot_dt USING btree (sales_delivery_id);


--
-- Name: idx_sales_delivery_lot_dt_lot; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_delivery_lot_dt_lot ON public.tb_sales_delivery_lot_dt USING btree (tenant_id, lot_id);


--
-- Name: idx_sales_destination_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_destination_customer ON public.tb_sales_destination USING btree (tenant_id, customer_id);


--
-- Name: idx_system_access_log_tenant_event_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_system_access_log_tenant_event_time ON public.tb_system_access_log USING btree (tenant_id, event_cd, occurred_at DESC);


--
-- Name: idx_system_access_log_tenant_login; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_system_access_log_tenant_login ON public.tb_system_access_log USING btree (tenant_id, login_code, event_cd, occurred_at DESC);


--
-- Name: idx_system_access_log_tenant_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_system_access_log_tenant_time ON public.tb_system_access_log USING btree (tenant_id, occurred_at DESC);


--
-- Name: idx_system_change_history_tenant_doc; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_system_change_history_tenant_doc ON public.tb_system_change_history USING btree (tenant_id, doc_type, doc_id, changed_at DESC);


--
-- Name: idx_system_change_history_tenant_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_system_change_history_tenant_time ON public.tb_system_change_history USING btree (tenant_id, changed_at DESC);


--
-- Name: idx_tb_common_comment_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tb_common_comment_owner ON public.tb_common_comment USING btree (tenant_id, owner_type, owner_id, deleted_yn);


--
-- Name: idx_tb_common_file_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tb_common_file_owner ON public.tb_common_file USING btree (tenant_id, owner_type, owner_id, deleted_yn);


--
-- Name: idx_tb_common_reaction_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tb_common_reaction_user ON public.tb_common_reaction USING btree (tenant_id, user_id, reaction_type, created_at DESC);


--
-- Name: idx_tb_groupware_schedule_hd_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tb_groupware_schedule_hd_date ON public.tb_groupware_schedule_hd USING btree (tenant_id, schedule_dt);


--
-- Name: idx_tb_groupware_schedule_share_dt_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tb_groupware_schedule_share_dt_user ON public.tb_groupware_schedule_share_dt USING btree (tenant_id, user_id);


--
-- Name: idx_tenant_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenant_department ON public.tb_department USING btree (tenant_id);


--
-- Name: idx_tenant_login_account; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenant_login_account ON public.tb_login_account USING btree (tenant_id);


--
-- Name: idx_tenant_menu; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenant_menu ON public.tb_menu USING btree (tenant_id);


--
-- Name: idx_tenant_module; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenant_module ON public.tb_module USING btree (tenant_id);


--
-- Name: idx_tenant_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenant_role ON public.tb_role USING btree (tenant_id);


--
-- Name: idx_tenant_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tenant_user ON public.tb_user USING btree (tenant_id);


--
-- Name: idx_user_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_department ON public.tb_user USING btree (department_id);


--
-- Name: idx_user_login_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_login_id ON public.tb_user USING btree (login_id);


--
-- Name: idx_user_menu_favorite_folder_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_menu_favorite_folder_owner ON public.tb_user_menu_favorite_folder USING btree (tenant_id, user_id, favorite_folder_id);


--
-- Name: idx_user_menu_favorite_owner_location; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_menu_favorite_owner_location ON public.tb_user_menu_favorite USING btree (tenant_id, user_id, favorite_folder_id, favorite_id);


--
-- Name: ix_board_post_tenant_type_newest; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_board_post_tenant_type_newest ON public.tb_board_post USING btree (tenant_id, board_type_code, created_at DESC, post_id DESC);


--
-- Name: ix_board_post_view_history_post; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_board_post_view_history_post ON public.tb_board_post_view_history USING btree (tenant_id, post_id);


--
-- Name: ix_co_work_standard_formula_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_co_work_standard_formula_document ON public.tb_co_work_standard_formula_dt USING btree (tenant_id, work_standard_id);


--
-- Name: ix_co_work_standard_process_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_co_work_standard_process_document ON public.tb_co_work_standard_process_dt USING btree (tenant_id, work_standard_id);


--
-- Name: ix_co_work_standard_set_product_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_co_work_standard_set_product_document ON public.tb_co_work_standard_set_product_dt USING btree (tenant_id, work_standard_id);


--
-- Name: ix_co_work_standard_sub_material_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_co_work_standard_sub_material_document ON public.tb_co_work_standard_sub_material_dt USING btree (tenant_id, work_standard_id);


--
-- Name: ix_common_code_group_tenant_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_common_code_group_tenant_parent ON public.tb_common_code_group USING btree (tenant_id, parent_group_id, sort_order);


--
-- Name: ix_common_code_item_group_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_common_code_item_group_parent ON public.tb_common_code_item USING btree (group_id, parent_item_id, sort_order);


--
-- Name: ix_electronic_approval_line_template_info_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_electronic_approval_line_template_info_order ON public.tb_electronic_approval_line_template_info USING btree (tenant_id, template_id, stage_order, participant_order);


--
-- Name: ix_electronic_approval_line_template_owner_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_electronic_approval_line_template_owner_code ON public.tb_electronic_approval_line_template USING btree (tenant_id, owner_user_id, eabus_no, updated_at DESC);


--
-- Name: ix_electronic_approval_view_history_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_electronic_approval_view_history_document ON public.tb_electronic_approval_view_history USING btree (tenant_id, electronic_approval_id);


--
-- Name: ix_equipment_repair_dt_equipment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_equipment_repair_dt_equipment ON public.tb_equipment_repair_dt USING btree (tenant_id, equipment_id, request_dt);


--
-- Name: ix_item_default_supplier_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_item_default_supplier_customer ON public.tb_item_default_supplier USING btree (tenant_id, customer_id);


--
-- Name: ix_location_material_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_location_material_material ON public.tb_warehouse_location_material USING btree (tenant_id, material_id);


--
-- Name: ix_material_lot_tenant_expire; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_material_lot_tenant_expire ON public.tb_material_lot USING btree (tenant_id, expire_dt) WHERE ((use_at = 'Y'::bpchar) AND (expire_dt IS NOT NULL));


--
-- Name: ix_material_lot_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_material_lot_tenant_material ON public.tb_material_lot USING btree (tenant_id, material_id);


--
-- Name: ix_production_batch_dt_group_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_batch_dt_group_material ON public.tb_production_batch_dt USING btree (tenant_id, group_material_id);


--
-- Name: ix_production_batch_dt_tenant_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_batch_dt_tenant_dt ON public.tb_production_batch_dt USING btree (tenant_id, production_dt);


--
-- Name: ix_production_batch_material_dt_batch; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_batch_material_dt_batch ON public.tb_production_batch_material_dt USING btree (production_batch_id);


--
-- Name: ix_production_batch_material_dt_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_batch_material_dt_material ON public.tb_production_batch_material_dt USING btree (tenant_id, material_id);


--
-- Name: ix_production_package_batch_link_dt_batch; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_package_batch_link_dt_batch ON public.tb_production_package_batch_link_dt USING btree (production_batch_id);


--
-- Name: ix_production_package_dt_group_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_package_dt_group_material ON public.tb_production_package_dt USING btree (tenant_id, group_material_id);


--
-- Name: ix_production_package_dt_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_package_dt_material ON public.tb_production_package_dt USING btree (tenant_id, material_id);


--
-- Name: ix_production_package_dt_tenant_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_package_dt_tenant_dt ON public.tb_production_package_dt USING btree (tenant_id, production_dt);


--
-- Name: ix_production_package_material_dt_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_package_material_dt_material ON public.tb_production_package_material_dt USING btree (tenant_id, material_id);


--
-- Name: ix_production_package_material_dt_package; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_production_package_material_dt_package ON public.tb_production_package_material_dt USING btree (production_package_id);


--
-- Name: ix_purchase_arrival_dt_order_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_arrival_dt_order_dt ON public.tb_purchase_arrival_dt USING btree (purchase_order_detail_id);


--
-- Name: ix_purchase_arrival_dt_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_arrival_dt_tenant_material ON public.tb_purchase_arrival_dt USING btree (tenant_id, material_id);


--
-- Name: ix_purchase_arrival_hd_tenant_arrival_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_arrival_hd_tenant_arrival_dt ON public.tb_purchase_arrival_hd USING btree (tenant_id, arrival_dt);


--
-- Name: ix_purchase_arrival_hd_tenant_supplier; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_arrival_hd_tenant_supplier ON public.tb_purchase_arrival_hd USING btree (tenant_id, supplier_id);


--
-- Name: ix_purchase_confirm_hd_tenant_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_confirm_hd_tenant_dt ON public.tb_purchase_confirm_hd USING btree (tenant_id, confirm_dt DESC);


--
-- Name: ix_purchase_order_dt_request_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_order_dt_request_dt ON public.tb_purchase_order_dt USING btree (purchase_request_detail_id);


--
-- Name: ix_purchase_order_dt_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_order_dt_tenant_material ON public.tb_purchase_order_dt USING btree (tenant_id, material_id);


--
-- Name: ix_purchase_order_hd_tenant_order_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_order_hd_tenant_order_dt ON public.tb_purchase_order_hd USING btree (tenant_id, order_dt);


--
-- Name: ix_purchase_order_hd_tenant_supplier; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_order_hd_tenant_supplier ON public.tb_purchase_order_hd USING btree (tenant_id, supplier_id);


--
-- Name: ix_purchase_receipt_dt_arrival_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_receipt_dt_arrival_dt ON public.tb_purchase_receipt_dt USING btree (purchase_arrival_detail_id);


--
-- Name: ix_purchase_receipt_dt_closing_month; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_receipt_dt_closing_month ON public.tb_purchase_receipt_dt USING btree (tenant_id, closing_month);


--
-- Name: ix_purchase_receipt_dt_inspection_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_receipt_dt_inspection_dt ON public.tb_purchase_receipt_dt USING btree (quality_inspection_detail_id);


--
-- Name: ix_purchase_receipt_dt_order_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_receipt_dt_order_dt ON public.tb_purchase_receipt_dt USING btree (purchase_order_detail_id);


--
-- Name: ix_purchase_receipt_dt_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_receipt_dt_tenant_material ON public.tb_purchase_receipt_dt USING btree (tenant_id, material_id);


--
-- Name: ix_purchase_receipt_hd_tenant_receipt_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_receipt_hd_tenant_receipt_dt ON public.tb_purchase_receipt_hd USING btree (tenant_id, receipt_dt);


--
-- Name: ix_purchase_receipt_hd_tenant_supplier; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_receipt_hd_tenant_supplier ON public.tb_purchase_receipt_hd USING btree (tenant_id, supplier_id);


--
-- Name: ix_purchase_request_dt_confirm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_request_dt_confirm ON public.tb_purchase_request_dt USING btree (purchase_confirm_id);


--
-- Name: ix_purchase_request_dt_sales_order_detail; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_request_dt_sales_order_detail ON public.tb_purchase_request_dt USING btree (sales_order_detail_id);


--
-- Name: ix_purchase_request_dt_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_request_dt_tenant_material ON public.tb_purchase_request_dt USING btree (tenant_id, material_id);


--
-- Name: ix_purchase_request_hd_tenant_request_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_purchase_request_hd_tenant_request_dt ON public.tb_purchase_request_hd USING btree (tenant_id, request_dt);


--
-- Name: ix_quality_inspection_dt_arrival_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_quality_inspection_dt_arrival_dt ON public.tb_quality_inspection_dt USING btree (purchase_arrival_detail_id);


--
-- Name: ix_quality_inspection_dt_order_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_quality_inspection_dt_order_dt ON public.tb_quality_inspection_dt USING btree (purchase_order_detail_id);


--
-- Name: ix_quality_inspection_dt_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_quality_inspection_dt_tenant_material ON public.tb_quality_inspection_dt USING btree (tenant_id, material_id);


--
-- Name: ix_quality_inspection_hd_tenant_inspection_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_quality_inspection_hd_tenant_inspection_dt ON public.tb_quality_inspection_hd USING btree (tenant_id, inspection_dt);


--
-- Name: ix_sales_delivery_dt_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_dt_material ON public.tb_sales_delivery_dt USING btree (tenant_id, material_id);


--
-- Name: ix_sales_delivery_dt_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_dt_order ON public.tb_sales_delivery_dt USING btree (tenant_id, sales_order_id, sales_order_detail_id) WHERE (sales_order_id IS NOT NULL);


--
-- Name: ix_sales_delivery_dt_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_dt_plan ON public.tb_sales_delivery_dt USING btree (tenant_id, sales_delivery_plan_detail_id) WHERE (sales_delivery_plan_detail_id IS NOT NULL);


--
-- Name: ix_sales_delivery_hd_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_hd_customer ON public.tb_sales_delivery_hd USING btree (tenant_id, customer_id);


--
-- Name: ix_sales_delivery_hd_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_hd_date ON public.tb_sales_delivery_hd USING btree (tenant_id, delivery_dt);


--
-- Name: ix_sales_delivery_hd_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_hd_order ON public.tb_sales_delivery_hd USING btree (tenant_id, sales_order_id) WHERE (sales_order_id IS NOT NULL);


--
-- Name: ix_sales_delivery_plan_dt_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_plan_dt_date ON public.tb_sales_delivery_plan_dt USING btree (tenant_id, plan_dt);


--
-- Name: ix_sales_delivery_plan_dt_order_line; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_delivery_plan_dt_order_line ON public.tb_sales_delivery_plan_dt USING btree (tenant_id, sales_order_id, sales_order_detail_id);


--
-- Name: ix_sales_order_dt_material_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_order_dt_material_id ON public.tb_sales_order_dt USING btree (material_id);


--
-- Name: ix_sales_order_hd_tenant_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_order_hd_tenant_customer ON public.tb_sales_order_hd USING btree (tenant_id, customer_id);


--
-- Name: ix_sales_order_hd_tenant_order_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_order_hd_tenant_order_dt ON public.tb_sales_order_hd USING btree (tenant_id, order_dt);


--
-- Name: ix_sales_quotation_dt_material_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_quotation_dt_material_id ON public.tb_sales_quotation_dt USING btree (material_id);


--
-- Name: ix_sales_quotation_hd_tenant_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_quotation_hd_tenant_customer ON public.tb_sales_quotation_hd USING btree (tenant_id, customer_id);


--
-- Name: ix_sales_quotation_hd_tenant_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_quotation_hd_tenant_dt ON public.tb_sales_quotation_hd USING btree (tenant_id, quotation_dt);


--
-- Name: ix_sales_statement_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sales_statement_date ON public.tb_sales_statement_hd USING btree (tenant_id, statement_dt);


--
-- Name: ix_stock_closing_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_closing_tenant ON public.tb_stock_closing USING btree (tenant_id, closing_id DESC);


--
-- Name: ix_stock_ledger_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_ledger_source ON public.tb_stock_ledger USING btree (tenant_id, source_type, source_detail_id);


--
-- Name: ix_stock_ledger_stock_key; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_ledger_stock_key ON public.tb_stock_ledger USING btree (tenant_id, material_id, warehouse_id, location_code, lot_id, posting_dt);


--
-- Name: ix_stock_ledger_tenant_lot; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_ledger_tenant_lot ON public.tb_stock_ledger USING btree (tenant_id, lot_id);


--
-- Name: ix_stock_ledger_tenant_posting_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_ledger_tenant_posting_dt ON public.tb_stock_ledger USING btree (tenant_id, posting_dt);


--
-- Name: ix_stock_monthly_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_monthly_tenant_material ON public.tb_stock_monthly USING btree (tenant_id, material_id, stock_month);


--
-- Name: ix_stock_onhand_tenant_lot; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_onhand_tenant_lot ON public.tb_stock_onhand USING btree (tenant_id, lot_id);


--
-- Name: ix_stock_onhand_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_onhand_tenant_material ON public.tb_stock_onhand USING btree (tenant_id, material_id);


--
-- Name: ix_stock_opening_dt_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_opening_dt_material ON public.tb_stock_opening_dt USING btree (tenant_id, material_id);


--
-- Name: ix_stock_opening_dt_warehouse; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_opening_dt_warehouse ON public.tb_stock_opening_dt USING btree (tenant_id, warehouse_id);


--
-- Name: ix_stock_opening_hd_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stock_opening_hd_date ON public.tb_stock_opening_hd USING btree (tenant_id, opening_dt);


--
-- Name: ix_system_policy_history_policy; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_system_policy_history_policy ON public.tb_system_policy_history USING btree (tenant_id, policy_id, changed_at DESC, history_id DESC);


--
-- Name: ix_tb_cls_item_tenant_parent_sort; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_cls_item_tenant_parent_sort ON public.tb_cls_item USING btree (tenant_id, upper_item_cls_id, sort_seq, item_cls_id);


--
-- Name: ix_tb_cls_partner_tenant_parent_sort; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_cls_partner_tenant_parent_sort ON public.tb_cls_partner USING btree (tenant_id, upper_partner_cls_id, sort_seq, partner_cls_id);


--
-- Name: ix_tb_customer_info_tenant_business_kind1; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_customer_info_tenant_business_kind1 ON public.tb_customer_info USING btree (tenant_id, business_kind1);


--
-- Name: ix_tb_customer_info_tenant_business_kind2; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_customer_info_tenant_business_kind2 ON public.tb_customer_info USING btree (tenant_id, business_kind2);


--
-- Name: ix_tb_customer_info_tenant_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_customer_info_tenant_id ON public.tb_customer_info USING btree (tenant_id);


--
-- Name: ix_tb_equipment_info_tenant_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_equipment_info_tenant_id ON public.tb_equipment_info USING btree (tenant_id);


--
-- Name: ix_tb_hr_order_dt_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_hr_order_dt_order ON public.tb_hr_order_dt USING btree (order_id);


--
-- Name: ix_tb_hr_order_dt_tenant_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_hr_order_dt_tenant_user ON public.tb_hr_order_dt USING btree (tenant_id, user_id);


--
-- Name: ix_tb_hr_order_hd_tenant_dt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_hr_order_hd_tenant_dt ON public.tb_hr_order_hd USING btree (tenant_id, order_dt DESC);


--
-- Name: ix_tb_item_partner_price_tenant_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_item_partner_price_tenant_customer ON public.tb_item_partner_price USING btree (tenant_id, customer_id);


--
-- Name: ix_tb_item_partner_price_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_item_partner_price_tenant_material ON public.tb_item_partner_price USING btree (tenant_id, material_id);


--
-- Name: ix_tb_item_partner_price_tenant_trade_dates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_item_partner_price_tenant_trade_dates ON public.tb_item_partner_price USING btree (tenant_id, trade_type, start_dt, end_dt);


--
-- Name: ix_tb_material_images_tenant_material; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_material_images_tenant_material ON public.tb_material_images USING btree (tenant_id, material_id, sort_seq, image_id);


--
-- Name: ix_tb_material_info_material_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_material_info_material_name ON public.tb_material_info USING btree (material_name);


--
-- Name: ix_tb_material_info_tenant_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_material_info_tenant_id ON public.tb_material_info USING btree (tenant_id);


--
-- Name: ix_tb_material_info_tenant_item_cls; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_material_info_tenant_item_cls ON public.tb_material_info USING btree (tenant_id, item_cls_id);


--
-- Name: ix_tb_material_info_tenant_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_material_info_tenant_parent ON public.tb_material_info USING btree (tenant_id, parent_material_id) WHERE (parent_material_id IS NOT NULL);


--
-- Name: ix_tb_warehouse_tenant_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tb_warehouse_tenant_id ON public.tb_warehouse USING btree (tenant_id);


--
-- Name: ix_warehouse_location_list; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_warehouse_location_list ON public.tb_warehouse_location USING btree (tenant_id, warehouse_id, sort_order, location_code);


--
-- Name: ix_week_tenant_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_week_tenant_date ON public.tb_week USING btree (tenant_id, from_date, to_date);


--
-- Name: uq_board_post_doc_no; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_board_post_doc_no ON public.tb_board_post USING btree (tenant_id, doc_no) WHERE (doc_no IS NOT NULL);


--
-- Name: uq_common_share_link_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_common_share_link_active ON public.tb_common_share_link USING btree (tenant_id, doc_type, doc_ref_id) WHERE ((canceled_yn = 'N'::bpchar) AND ((link_scope)::text = 'EXTERNAL'::text));


--
-- Name: uq_electronic_approval_line_final_confirmation; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_electronic_approval_line_final_confirmation ON public.tb_electronic_approval_line_info USING btree (tenant_id, electronic_approval_id) WHERE ((participant_type)::text = 'FINAL_CONFIRMATION'::text);


--
-- Name: uq_electronic_approval_line_participant; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_electronic_approval_line_participant ON public.tb_electronic_approval_line_info USING btree (tenant_id, electronic_approval_id, participant_user_id) WHERE ((participant_type)::text <> 'FINAL_CONFIRMATION'::text);


--
-- Name: uq_gw_workspace_member_department; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_gw_workspace_member_department ON public.tb_groupware_workspace_member USING btree (tenant_id, group_id, department_id) WHERE ((member_type)::text = 'DEPARTMENT'::text);


--
-- Name: uq_gw_workspace_member_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_gw_workspace_member_user ON public.tb_groupware_workspace_member USING btree (tenant_id, group_id, user_id) WHERE ((member_type)::text = 'USER'::text);


--
-- Name: uq_location_material_default; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_location_material_default ON public.tb_warehouse_location_material USING btree (tenant_id, warehouse_id, material_id) WHERE (default_at = 'Y'::bpchar);


--
-- Name: uq_role_platform_admin; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_role_platform_admin ON public.tb_role USING btree (role_code) WHERE ((role_code)::text = 'PLATFORM_ADMIN'::text);


--
-- Name: INDEX uq_role_platform_admin; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON INDEX public.uq_role_platform_admin IS 'PLATFORM_ADMIN 역할은 전체 DB에서 1건만 허용하는 유일 부분 인덱스';


--
-- Name: uq_sales_statement_source_detail; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_sales_statement_source_detail ON public.tb_sales_statement_dt USING btree (tenant_id, sales_delivery_detail_id) WHERE (sales_delivery_detail_id IS NOT NULL);


--
-- Name: uq_stock_ledger_reverse; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_stock_ledger_reverse ON public.tb_stock_ledger USING btree (reverse_ledger_id) WHERE (reverse_ledger_id IS NOT NULL);


--
-- Name: uq_tb_tenant_business_registration_number_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_tb_tenant_business_registration_number_active ON public.tb_tenant USING btree (business_registration_number) WHERE ((business_registration_number IS NOT NULL) AND (use_at = 'Y'::bpchar));


--
-- Name: uq_tb_tenant_corporate_number_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_tb_tenant_corporate_number_active ON public.tb_tenant USING btree (corporate_number) WHERE ((corporate_number IS NOT NULL) AND (use_at = 'Y'::bpchar));


--
-- Name: uq_work_standard_process_map_tenant; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_work_standard_process_map_tenant ON public.tb_process_group_process USING btree (map_id, tenant_id);


--
-- Name: uq_work_standard_tb_user_user_id_tenant_id_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_work_standard_tb_user_user_id_tenant_id_unique ON public.tb_user USING btree (user_id, tenant_id);


--
-- Name: uq_workspace_post_doc_no; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_workspace_post_doc_no ON public.tb_groupware_workspace_post USING btree (tenant_id, doc_no) WHERE (doc_no IS NOT NULL);


--
-- Name: ux_department_child_name; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_department_child_name ON public.tb_department USING btree (tenant_id, parent_department_id, department_nm) WHERE (parent_department_id IS NOT NULL);


--
-- Name: ux_department_root_name; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_department_root_name ON public.tb_department USING btree (tenant_id, department_nm) WHERE (parent_department_id IS NULL);


--
-- Name: ux_tb_cls_partner_tenant_system_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_tb_cls_partner_tenant_system_code ON public.tb_cls_partner USING btree (tenant_id, system_code) WHERE (system_code IS NOT NULL);


--
-- Name: ux_user_employee_no; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_user_employee_no ON public.tb_user USING btree (tenant_id, employee_no) WHERE (employee_no IS NOT NULL);


--
-- Name: ux_user_resident_no_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_user_resident_no_hash ON public.tb_user USING btree (tenant_id, resident_no_hash) WHERE (resident_no_hash IS NOT NULL);


--
-- Name: tb_board_post fk_board_post_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post
    ADD CONSTRAINT fk_board_post_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_co_work_standard_formula_dt fk_co_work_standard_formula_header; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_formula_dt
    ADD CONSTRAINT fk_co_work_standard_formula_header FOREIGN KEY (work_standard_id, tenant_id) REFERENCES public.tb_co_work_standard_hd(work_standard_id, tenant_id);


--
-- Name: tb_co_work_standard_formula_dt fk_co_work_standard_formula_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_formula_dt
    ADD CONSTRAINT fk_co_work_standard_formula_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_co_work_standard_formula_dt fk_co_work_standard_formula_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_formula_dt
    ADD CONSTRAINT fk_co_work_standard_formula_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_co_work_standard_hd fk_co_work_standard_hd_group_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT fk_co_work_standard_hd_group_material FOREIGN KEY (group_material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_co_work_standard_hd fk_co_work_standard_hd_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT fk_co_work_standard_hd_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_co_work_standard_hd fk_co_work_standard_hd_production_manager; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT fk_co_work_standard_hd_production_manager FOREIGN KEY (production_manager_id, tenant_id) REFERENCES public.tb_user(user_id, tenant_id);


--
-- Name: tb_co_work_standard_hd fk_co_work_standard_hd_researcher; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT fk_co_work_standard_hd_researcher FOREIGN KEY (researcher_id, tenant_id) REFERENCES public.tb_user(user_id, tenant_id);


--
-- Name: tb_co_work_standard_hd fk_co_work_standard_hd_sales_manager; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT fk_co_work_standard_hd_sales_manager FOREIGN KEY (sales_manager_id, tenant_id) REFERENCES public.tb_user(user_id, tenant_id);


--
-- Name: tb_co_work_standard_hd fk_co_work_standard_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_hd
    ADD CONSTRAINT fk_co_work_standard_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_co_work_standard_process_dt fk_co_work_standard_process_header; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_dt
    ADD CONSTRAINT fk_co_work_standard_process_header FOREIGN KEY (work_standard_id, tenant_id) REFERENCES public.tb_co_work_standard_hd(work_standard_id, tenant_id);


--
-- Name: tb_co_work_standard_process_dt fk_co_work_standard_process_map; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_dt
    ADD CONSTRAINT fk_co_work_standard_process_map FOREIGN KEY (process_map_id, tenant_id) REFERENCES public.tb_process_group_process(map_id, tenant_id);


--
-- Name: tb_co_work_standard_process_dt fk_co_work_standard_process_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_dt
    ADD CONSTRAINT fk_co_work_standard_process_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_co_work_standard_set_product_dt fk_co_work_standard_set_product_header; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_set_product_dt
    ADD CONSTRAINT fk_co_work_standard_set_product_header FOREIGN KEY (work_standard_id, tenant_id) REFERENCES public.tb_co_work_standard_hd(work_standard_id, tenant_id);


--
-- Name: tb_co_work_standard_set_product_dt fk_co_work_standard_set_product_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_set_product_dt
    ADD CONSTRAINT fk_co_work_standard_set_product_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_co_work_standard_set_product_dt fk_co_work_standard_set_product_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_set_product_dt
    ADD CONSTRAINT fk_co_work_standard_set_product_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_co_work_standard_sub_material_dt fk_co_work_standard_sub_material_header; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_sub_material_dt
    ADD CONSTRAINT fk_co_work_standard_sub_material_header FOREIGN KEY (work_standard_id, tenant_id) REFERENCES public.tb_co_work_standard_hd(work_standard_id, tenant_id);


--
-- Name: tb_co_work_standard_sub_material_dt fk_co_work_standard_sub_material_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_sub_material_dt
    ADD CONSTRAINT fk_co_work_standard_sub_material_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_co_work_standard_sub_material_dt fk_co_work_standard_sub_material_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_sub_material_dt
    ADD CONSTRAINT fk_co_work_standard_sub_material_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_common_code_group fk_common_code_group_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_group
    ADD CONSTRAINT fk_common_code_group_parent FOREIGN KEY (parent_group_id) REFERENCES public.tb_common_code_group(common_code_group_id) ON DELETE RESTRICT;


--
-- Name: tb_common_code_group fk_common_code_group_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_group
    ADD CONSTRAINT fk_common_code_group_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_common_code_item fk_common_code_item_group; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_item
    ADD CONSTRAINT fk_common_code_item_group FOREIGN KEY (group_id) REFERENCES public.tb_common_code_group(common_code_group_id) ON DELETE RESTRICT;


--
-- Name: tb_common_code_item fk_common_code_item_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_item
    ADD CONSTRAINT fk_common_code_item_parent FOREIGN KEY (parent_item_id) REFERENCES public.tb_common_code_item(common_code_item_id) ON DELETE RESTRICT;


--
-- Name: tb_common_code_item fk_common_code_item_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_code_item
    ADD CONSTRAINT fk_common_code_item_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_common_comment_like fk_common_comment_like_comment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment_like
    ADD CONSTRAINT fk_common_comment_like_comment FOREIGN KEY (tenant_id, comment_id) REFERENCES public.tb_common_comment(tenant_id, comment_id) ON DELETE CASCADE;


--
-- Name: tb_common_comment_like fk_common_comment_like_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment_like
    ADD CONSTRAINT fk_common_comment_like_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_common_mail_log fk_common_mail_log_share; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_mail_log
    ADD CONSTRAINT fk_common_mail_log_share FOREIGN KEY (share_id) REFERENCES public.tb_common_share_link(share_id);


--
-- Name: tb_common_mail_log fk_common_mail_log_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_mail_log
    ADD CONSTRAINT fk_common_mail_log_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_common_share_access_log fk_common_share_access_share; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_share_access_log
    ADD CONSTRAINT fk_common_share_access_share FOREIGN KEY (share_id) REFERENCES public.tb_common_share_link(share_id);


--
-- Name: tb_common_share_link fk_common_share_link_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_share_link
    ADD CONSTRAINT fk_common_share_link_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_customer_contact fk_customer_contact_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_contact
    ADD CONSTRAINT fk_customer_contact_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_customer_contact fk_customer_contact_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_contact
    ADD CONSTRAINT fk_customer_contact_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_defect_item fk_defect_item_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_defect_item
    ADD CONSTRAINT fk_defect_item_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_department fk_department_manager_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_department
    ADD CONSTRAINT fk_department_manager_user FOREIGN KEY (manager_user_id) REFERENCES public.tb_user(user_id) ON DELETE SET NULL;


--
-- Name: tb_direct_message fk_direct_message_recipient; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message
    ADD CONSTRAINT fk_direct_message_recipient FOREIGN KEY (recipient_user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_direct_message fk_direct_message_sender; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message
    ADD CONSTRAINT fk_direct_message_sender FOREIGN KEY (sender_user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_direct_message fk_direct_message_thread; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message
    ADD CONSTRAINT fk_direct_message_thread FOREIGN KEY (tenant_id, thread_id) REFERENCES public.tb_direct_message_thread(tenant_id, thread_id) ON DELETE CASCADE;


--
-- Name: tb_direct_message_thread fk_direct_message_thread_participant_a; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message_thread
    ADD CONSTRAINT fk_direct_message_thread_participant_a FOREIGN KEY (participant_a_user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_direct_message_thread fk_direct_message_thread_participant_b; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message_thread
    ADD CONSTRAINT fk_direct_message_thread_participant_b FOREIGN KEY (participant_b_user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_direct_message_thread fk_direct_message_thread_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_direct_message_thread
    ADD CONSTRAINT fk_direct_message_thread_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_approver; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_approver FOREIGN KEY (approver_id) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category_authority fk_drafting_work_category_authority_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_authority
    ADD CONSTRAINT fk_drafting_work_category_authority_created_by FOREIGN KEY (created_by) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category_authority fk_drafting_work_category_authority_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_authority
    ADD CONSTRAINT fk_drafting_work_category_authority_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_drafting_work_category_authority fk_drafting_work_category_authority_updated_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_authority
    ADD CONSTRAINT fk_drafting_work_category_authority_updated_by FOREIGN KEY (updated_by) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category_authority fk_drafting_work_category_authority_work_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_authority
    ADD CONSTRAINT fk_drafting_work_category_authority_work_category FOREIGN KEY (drafting_work_category_id) REFERENCES public.tb_drafting_work_category(drafting_work_category_id) ON DELETE CASCADE;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_created_by FOREIGN KEY (created_by) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_group; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_group FOREIGN KEY (drafting_work_category_group_id) REFERENCES public.tb_drafting_work_category_group(drafting_work_category_group_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category_group fk_drafting_work_category_group_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_group
    ADD CONSTRAINT fk_drafting_work_category_group_created_by FOREIGN KEY (created_by) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category_group fk_drafting_work_category_group_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_group
    ADD CONSTRAINT fk_drafting_work_category_group_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_drafting_work_category_group fk_drafting_work_category_group_updated_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category_group
    ADD CONSTRAINT fk_drafting_work_category_group_updated_by FOREIGN KEY (updated_by) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_item; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_item FOREIGN KEY (category_item_id) REFERENCES public.tb_common_code_item(common_code_item_id) ON DELETE RESTRICT;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_reg_term_item; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_reg_term_item FOREIGN KEY (reg_term_id) REFERENCES public.tb_common_code_item(common_code_item_id) ON DELETE RESTRICT;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_reviewer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_reviewer FOREIGN KEY (reviewer_id) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_drafting_work_category fk_drafting_work_category_updated_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_drafting_work_category
    ADD CONSTRAINT fk_drafting_work_category_updated_by FOREIGN KEY (updated_by) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_electronic_approval_line_info fk_electronic_approval_line_main; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_info
    ADD CONSTRAINT fk_electronic_approval_line_main FOREIGN KEY (tenant_id, electronic_approval_id) REFERENCES public.tb_electronic_approval_main(tenant_id, electronic_approval_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_line_template_info fk_electronic_approval_line_template_info_template; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template_info
    ADD CONSTRAINT fk_electronic_approval_line_template_info_template FOREIGN KEY (tenant_id, template_id) REFERENCES public.tb_electronic_approval_line_template(tenant_id, template_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_line_template fk_electronic_approval_line_template_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_line_template
    ADD CONSTRAINT fk_electronic_approval_line_template_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_main fk_electronic_approval_main_drafting_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_main
    ADD CONSTRAINT fk_electronic_approval_main_drafting_category FOREIGN KEY (drafting_work_category_id) REFERENCES public.tb_drafting_work_category(drafting_work_category_id) ON DELETE SET NULL;


--
-- Name: tb_electronic_approval_main fk_electronic_approval_main_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_main
    ADD CONSTRAINT fk_electronic_approval_main_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_pin fk_electronic_approval_pin_document; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_pin
    ADD CONSTRAINT fk_electronic_approval_pin_document FOREIGN KEY (tenant_id, electronic_approval_id) REFERENCES public.tb_electronic_approval_main(tenant_id, electronic_approval_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_pin fk_electronic_approval_pin_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_pin
    ADD CONSTRAINT fk_electronic_approval_pin_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_pin fk_electronic_approval_pin_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_pin
    ADD CONSTRAINT fk_electronic_approval_pin_user FOREIGN KEY (user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_view_history fk_electronic_approval_view_history_document; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_view_history
    ADD CONSTRAINT fk_electronic_approval_view_history_document FOREIGN KEY (tenant_id, electronic_approval_id) REFERENCES public.tb_electronic_approval_main(tenant_id, electronic_approval_id) ON DELETE CASCADE;


--
-- Name: tb_equipment_cleaning_dt fk_equipment_cleaning_dt_equipment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_cleaning_dt
    ADD CONSTRAINT fk_equipment_cleaning_dt_equipment FOREIGN KEY (equipment_id, tenant_id) REFERENCES public.tb_equipment_info(equipment_id, tenant_id);


--
-- Name: tb_equipment_info fk_equipment_info_disuse_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT fk_equipment_info_disuse_user FOREIGN KEY (disuse_user_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_equipment_info fk_equipment_info_manage_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT fk_equipment_info_manage_dept FOREIGN KEY (manage_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_equipment_info fk_equipment_info_manager; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT fk_equipment_info_manager FOREIGN KEY (manager_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_equipment_info fk_equipment_info_sub_manager; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT fk_equipment_info_sub_manager FOREIGN KEY (sub_manager_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_equipment_info fk_equipment_info_use_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT fk_equipment_info_use_dept FOREIGN KEY (use_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_equipment_inspection_dt fk_equipment_inspection_dt_equipment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_dt
    ADD CONSTRAINT fk_equipment_inspection_dt_equipment FOREIGN KEY (equipment_id, tenant_id) REFERENCES public.tb_equipment_info(equipment_id, tenant_id);


--
-- Name: tb_equipment_inspection_item_dt fk_equipment_inspection_item_dt_equipment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_inspection_item_dt
    ADD CONSTRAINT fk_equipment_inspection_item_dt_equipment FOREIGN KEY (equipment_id, tenant_id) REFERENCES public.tb_equipment_info(equipment_id, tenant_id);


--
-- Name: tb_equipment_material_dt fk_equipment_material_dt_equipment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_material_dt
    ADD CONSTRAINT fk_equipment_material_dt_equipment FOREIGN KEY (equipment_id, tenant_id) REFERENCES public.tb_equipment_info(equipment_id, tenant_id);


--
-- Name: tb_equipment_material_dt fk_equipment_material_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_material_dt
    ADD CONSTRAINT fk_equipment_material_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_equipment_repair_dt fk_equipment_repair_dt_equipment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_repair_dt
    ADD CONSTRAINT fk_equipment_repair_dt_equipment FOREIGN KEY (equipment_id, tenant_id) REFERENCES public.tb_equipment_info(equipment_id, tenant_id);


--
-- Name: tb_equipment_repair_dt fk_equipment_repair_dt_receiver; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_repair_dt
    ADD CONSTRAINT fk_equipment_repair_dt_receiver FOREIGN KEY (receiver_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_equipment_repair_dt fk_equipment_repair_dt_repairer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_repair_dt
    ADD CONSTRAINT fk_equipment_repair_dt_repairer FOREIGN KEY (repairer_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_equipment_repair_dt fk_equipment_repair_dt_request_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_repair_dt
    ADD CONSTRAINT fk_equipment_repair_dt_request_dept FOREIGN KEY (request_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_equipment_repair_dt fk_equipment_repair_dt_requester; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_repair_dt
    ADD CONSTRAINT fk_equipment_repair_dt_requester FOREIGN KEY (requester_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_groupware_workspace_column fk_gw_workspace_column_room; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_column
    ADD CONSTRAINT fk_gw_workspace_column_room FOREIGN KEY (tenant_id, room_id) REFERENCES public.tb_groupware_workspace_room(tenant_id, room_id);


--
-- Name: tb_groupware_workspace_group fk_gw_workspace_group_room; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_group
    ADD CONSTRAINT fk_gw_workspace_group_room FOREIGN KEY (tenant_id, room_id) REFERENCES public.tb_groupware_workspace_room(tenant_id, room_id) ON DELETE CASCADE;


--
-- Name: tb_groupware_workspace_member fk_gw_workspace_member_department; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_member
    ADD CONSTRAINT fk_gw_workspace_member_department FOREIGN KEY (department_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_groupware_workspace_member fk_gw_workspace_member_group; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_member
    ADD CONSTRAINT fk_gw_workspace_member_group FOREIGN KEY (tenant_id, group_id) REFERENCES public.tb_groupware_workspace_group(tenant_id, group_id) ON DELETE CASCADE;


--
-- Name: tb_groupware_workspace_member fk_gw_workspace_member_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_member
    ADD CONSTRAINT fk_gw_workspace_member_user FOREIGN KEY (user_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_groupware_workspace_post fk_gw_workspace_post_column; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_post
    ADD CONSTRAINT fk_gw_workspace_post_column FOREIGN KEY (tenant_id, column_id) REFERENCES public.tb_groupware_workspace_column(tenant_id, column_id);


--
-- Name: tb_groupware_workspace_post fk_gw_workspace_post_room; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_post
    ADD CONSTRAINT fk_gw_workspace_post_room FOREIGN KEY (tenant_id, room_id) REFERENCES public.tb_groupware_workspace_room(tenant_id, room_id);


--
-- Name: tb_groupware_workspace_room fk_gw_workspace_room_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_workspace_room
    ADD CONSTRAINT fk_gw_workspace_room_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_item_default_supplier fk_item_default_supplier_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_default_supplier
    ADD CONSTRAINT fk_item_default_supplier_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_item_default_supplier fk_item_default_supplier_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_default_supplier
    ADD CONSTRAINT fk_item_default_supplier_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_item_default_supplier fk_item_default_supplier_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_default_supplier
    ADD CONSTRAINT fk_item_default_supplier_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_warehouse_location_material fk_location_material_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location_material
    ADD CONSTRAINT fk_location_material_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_warehouse_location_material fk_location_material_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location_material
    ADD CONSTRAINT fk_location_material_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_material_lot fk_material_lot_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_lot
    ADD CONSTRAINT fk_material_lot_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_material_lot fk_material_lot_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_lot
    ADD CONSTRAINT fk_material_lot_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_notification fk_notification_recipient; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notification
    ADD CONSTRAINT fk_notification_recipient FOREIGN KEY (recipient_user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_notification fk_notification_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notification
    ADD CONSTRAINT fk_notification_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_process_defect_item fk_process_defect_item_defect; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_defect_item
    ADD CONSTRAINT fk_process_defect_item_defect FOREIGN KEY (tenant_id, defect_item_id) REFERENCES public.tb_defect_item(tenant_id, defect_item_id);


--
-- Name: tb_process_defect_item fk_process_defect_item_process; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_defect_item
    ADD CONSTRAINT fk_process_defect_item_process FOREIGN KEY (tenant_id, process_id) REFERENCES public.tb_process(tenant_id, process_id);


--
-- Name: tb_process_group_process fk_process_group_process_group; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_process
    ADD CONSTRAINT fk_process_group_process_group FOREIGN KEY (tenant_id, group_id) REFERENCES public.tb_process_group(tenant_id, group_id);


--
-- Name: tb_process_group_process fk_process_group_process_process; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_process
    ADD CONSTRAINT fk_process_group_process_process FOREIGN KEY (tenant_id, process_id) REFERENCES public.tb_process(tenant_id, process_id);


--
-- Name: tb_process_group_worker fk_process_group_worker_group; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_worker
    ADD CONSTRAINT fk_process_group_worker_group FOREIGN KEY (tenant_id, group_id) REFERENCES public.tb_process_group(tenant_id, group_id);


--
-- Name: tb_process_group_worker fk_process_group_worker_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_worker
    ADD CONSTRAINT fk_process_group_worker_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_process_group_worker fk_process_group_worker_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group_worker
    ADD CONSTRAINT fk_process_group_worker_user FOREIGN KEY (user_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_production_batch_dt fk_production_batch_dt_group_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_dt
    ADD CONSTRAINT fk_production_batch_dt_group_material FOREIGN KEY (group_material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_production_batch_dt fk_production_batch_dt_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_dt
    ADD CONSTRAINT fk_production_batch_dt_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_production_batch_material_dt fk_production_batch_material_dt_batch; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_material_dt
    ADD CONSTRAINT fk_production_batch_material_dt_batch FOREIGN KEY (production_batch_id) REFERENCES public.tb_production_batch_dt(production_batch_id);


--
-- Name: tb_production_batch_material_dt fk_production_batch_material_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_material_dt
    ADD CONSTRAINT fk_production_batch_material_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_production_batch_material_dt fk_production_batch_material_dt_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_batch_material_dt
    ADD CONSTRAINT fk_production_batch_material_dt_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_production_package_batch_link_dt fk_production_package_batch_link_dt_batch; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_batch_link_dt
    ADD CONSTRAINT fk_production_package_batch_link_dt_batch FOREIGN KEY (production_batch_id) REFERENCES public.tb_production_batch_dt(production_batch_id);


--
-- Name: tb_production_package_batch_link_dt fk_production_package_batch_link_dt_package; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_batch_link_dt
    ADD CONSTRAINT fk_production_package_batch_link_dt_package FOREIGN KEY (production_package_id) REFERENCES public.tb_production_package_dt(production_package_id);


--
-- Name: tb_production_package_batch_link_dt fk_production_package_batch_link_dt_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_batch_link_dt
    ADD CONSTRAINT fk_production_package_batch_link_dt_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_production_package_dt fk_production_package_dt_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT fk_production_package_dt_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_production_package_dt fk_production_package_dt_group_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT fk_production_package_dt_group_material FOREIGN KEY (group_material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_production_package_dt fk_production_package_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT fk_production_package_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_production_package_dt fk_production_package_dt_sales_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT fk_production_package_dt_sales_order FOREIGN KEY (sales_order_id, tenant_id) REFERENCES public.tb_sales_order_hd(sales_order_id, tenant_id);


--
-- Name: tb_production_package_dt fk_production_package_dt_sales_order_detail; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT fk_production_package_dt_sales_order_detail FOREIGN KEY (sales_order_detail_id) REFERENCES public.tb_sales_order_dt(sales_order_detail_id);


--
-- Name: tb_production_package_dt fk_production_package_dt_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT fk_production_package_dt_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_production_package_material_dt fk_production_package_material_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_material_dt
    ADD CONSTRAINT fk_production_package_material_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_production_package_material_dt fk_production_package_material_dt_package; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_material_dt
    ADD CONSTRAINT fk_production_package_material_dt_package FOREIGN KEY (production_package_id) REFERENCES public.tb_production_package_dt(production_package_id);


--
-- Name: tb_production_package_material_dt fk_production_package_material_dt_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_material_dt
    ADD CONSTRAINT fk_production_package_material_dt_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_purchase_arrival_dt fk_purchase_arrival_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt
    ADD CONSTRAINT fk_purchase_arrival_dt_hd FOREIGN KEY (purchase_arrival_id, tenant_id) REFERENCES public.tb_purchase_arrival_hd(purchase_arrival_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_purchase_arrival_dt fk_purchase_arrival_dt_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt
    ADD CONSTRAINT fk_purchase_arrival_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_purchase_arrival_dt fk_purchase_arrival_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt
    ADD CONSTRAINT fk_purchase_arrival_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_purchase_arrival_dt fk_purchase_arrival_dt_order_dt; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt
    ADD CONSTRAINT fk_purchase_arrival_dt_order_dt FOREIGN KEY (purchase_order_detail_id) REFERENCES public.tb_purchase_order_dt(purchase_order_detail_id);


--
-- Name: tb_purchase_arrival_dt fk_purchase_arrival_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_dt
    ADD CONSTRAINT fk_purchase_arrival_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_purchase_arrival_hd fk_purchase_arrival_hd_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd
    ADD CONSTRAINT fk_purchase_arrival_hd_dept FOREIGN KEY (receiver_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_purchase_arrival_hd fk_purchase_arrival_hd_receiver; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd
    ADD CONSTRAINT fk_purchase_arrival_hd_receiver FOREIGN KEY (receiver_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_purchase_arrival_hd fk_purchase_arrival_hd_supplier; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd
    ADD CONSTRAINT fk_purchase_arrival_hd_supplier FOREIGN KEY (supplier_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_purchase_arrival_hd fk_purchase_arrival_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_arrival_hd
    ADD CONSTRAINT fk_purchase_arrival_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_purchase_confirm_hd fk_purchase_confirm_hd_confirmer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_confirm_hd
    ADD CONSTRAINT fk_purchase_confirm_hd_confirmer FOREIGN KEY (confirmer_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_purchase_confirm_hd fk_purchase_confirm_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_confirm_hd
    ADD CONSTRAINT fk_purchase_confirm_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_purchase_order_dt fk_purchase_order_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_dt
    ADD CONSTRAINT fk_purchase_order_dt_hd FOREIGN KEY (purchase_order_id, tenant_id) REFERENCES public.tb_purchase_order_hd(purchase_order_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_purchase_order_dt fk_purchase_order_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_dt
    ADD CONSTRAINT fk_purchase_order_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_purchase_order_dt fk_purchase_order_dt_request_dt; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_dt
    ADD CONSTRAINT fk_purchase_order_dt_request_dt FOREIGN KEY (purchase_request_detail_id) REFERENCES public.tb_purchase_request_dt(purchase_request_detail_id);


--
-- Name: tb_purchase_order_dt fk_purchase_order_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_dt
    ADD CONSTRAINT fk_purchase_order_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_purchase_order_hd fk_purchase_order_hd_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd
    ADD CONSTRAINT fk_purchase_order_hd_dept FOREIGN KEY (order_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_purchase_order_hd fk_purchase_order_hd_orderer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd
    ADD CONSTRAINT fk_purchase_order_hd_orderer FOREIGN KEY (orderer_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_purchase_order_hd fk_purchase_order_hd_supplier; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd
    ADD CONSTRAINT fk_purchase_order_hd_supplier FOREIGN KEY (supplier_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_purchase_order_hd fk_purchase_order_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_order_hd
    ADD CONSTRAINT fk_purchase_order_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_purchase_outbound_dt fk_purchase_outbound_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt
    ADD CONSTRAINT fk_purchase_outbound_dt_hd FOREIGN KEY (purchase_outbound_id, tenant_id) REFERENCES public.tb_purchase_outbound_hd(purchase_outbound_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_purchase_outbound_dt fk_purchase_outbound_dt_lot; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt
    ADD CONSTRAINT fk_purchase_outbound_dt_lot FOREIGN KEY (tenant_id, lot_id) REFERENCES public.tb_material_lot(tenant_id, lot_id);


--
-- Name: tb_purchase_outbound_dt fk_purchase_outbound_dt_request_detail; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt
    ADD CONSTRAINT fk_purchase_outbound_dt_request_detail FOREIGN KEY (purchase_outbound_request_detail_id, tenant_id) REFERENCES public.tb_purchase_outbound_request_dt(purchase_outbound_request_detail_id, tenant_id);


--
-- Name: tb_purchase_outbound_dt fk_purchase_outbound_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_dt
    ADD CONSTRAINT fk_purchase_outbound_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_purchase_outbound_hd fk_purchase_outbound_hd_outbounder; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_hd
    ADD CONSTRAINT fk_purchase_outbound_hd_outbounder FOREIGN KEY (outbounder_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_purchase_outbound_hd fk_purchase_outbound_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_hd
    ADD CONSTRAINT fk_purchase_outbound_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_purchase_outbound_request_dt fk_purchase_outbound_request_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_dt
    ADD CONSTRAINT fk_purchase_outbound_request_dt_hd FOREIGN KEY (purchase_outbound_request_id, tenant_id) REFERENCES public.tb_purchase_outbound_request_hd(purchase_outbound_request_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_purchase_outbound_request_dt fk_purchase_outbound_request_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_dt
    ADD CONSTRAINT fk_purchase_outbound_request_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_purchase_outbound_request_dt fk_purchase_outbound_request_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_dt
    ADD CONSTRAINT fk_purchase_outbound_request_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_purchase_outbound_request_hd fk_purchase_outbound_request_hd_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_hd
    ADD CONSTRAINT fk_purchase_outbound_request_hd_dept FOREIGN KEY (request_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_purchase_outbound_request_hd fk_purchase_outbound_request_hd_requester; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_hd
    ADD CONSTRAINT fk_purchase_outbound_request_hd_requester FOREIGN KEY (requester_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_purchase_outbound_request_hd fk_purchase_outbound_request_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_outbound_request_hd
    ADD CONSTRAINT fk_purchase_outbound_request_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_purchase_receipt_dt fk_purchase_receipt_dt_arrival_dt; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_arrival_dt FOREIGN KEY (purchase_arrival_detail_id) REFERENCES public.tb_purchase_arrival_dt(purchase_arrival_detail_id) ON DELETE SET NULL;


--
-- Name: tb_purchase_receipt_dt fk_purchase_receipt_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_hd FOREIGN KEY (purchase_receipt_id, tenant_id) REFERENCES public.tb_purchase_receipt_hd(purchase_receipt_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_purchase_receipt_dt fk_purchase_receipt_dt_inspection_dt; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_inspection_dt FOREIGN KEY (quality_inspection_detail_id) REFERENCES public.tb_quality_inspection_dt(quality_inspection_detail_id) ON DELETE SET NULL;


--
-- Name: tb_purchase_receipt_dt fk_purchase_receipt_dt_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_purchase_receipt_dt fk_purchase_receipt_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_purchase_receipt_dt fk_purchase_receipt_dt_order_dt; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_order_dt FOREIGN KEY (purchase_order_detail_id) REFERENCES public.tb_purchase_order_dt(purchase_order_detail_id);


--
-- Name: tb_purchase_receipt_dt fk_purchase_receipt_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_purchase_receipt_hd fk_purchase_receipt_hd_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd
    ADD CONSTRAINT fk_purchase_receipt_hd_dept FOREIGN KEY (receiver_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_purchase_receipt_hd fk_purchase_receipt_hd_receiver; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd
    ADD CONSTRAINT fk_purchase_receipt_hd_receiver FOREIGN KEY (receiver_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_purchase_receipt_hd fk_purchase_receipt_hd_supplier; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd
    ADD CONSTRAINT fk_purchase_receipt_hd_supplier FOREIGN KEY (supplier_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_purchase_receipt_hd fk_purchase_receipt_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_receipt_hd
    ADD CONSTRAINT fk_purchase_receipt_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_purchase_request_dt fk_purchase_request_dt_confirm; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT fk_purchase_request_dt_confirm FOREIGN KEY (purchase_confirm_id, tenant_id) REFERENCES public.tb_purchase_confirm_hd(purchase_confirm_id, tenant_id);


--
-- Name: tb_purchase_request_dt fk_purchase_request_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT fk_purchase_request_dt_hd FOREIGN KEY (purchase_request_id, tenant_id) REFERENCES public.tb_purchase_request_hd(purchase_request_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_purchase_request_dt fk_purchase_request_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT fk_purchase_request_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_purchase_request_dt fk_purchase_request_dt_sales_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT fk_purchase_request_dt_sales_order FOREIGN KEY (sales_order_id) REFERENCES public.tb_sales_order_hd(sales_order_id);


--
-- Name: tb_purchase_request_dt fk_purchase_request_dt_sales_order_detail; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT fk_purchase_request_dt_sales_order_detail FOREIGN KEY (sales_order_detail_id) REFERENCES public.tb_sales_order_dt(sales_order_detail_id);


--
-- Name: tb_purchase_request_dt fk_purchase_request_dt_supplier; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT fk_purchase_request_dt_supplier FOREIGN KEY (supplier_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_purchase_request_dt fk_purchase_request_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_dt
    ADD CONSTRAINT fk_purchase_request_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_purchase_request_hd fk_purchase_request_hd_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_hd
    ADD CONSTRAINT fk_purchase_request_hd_dept FOREIGN KEY (request_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_purchase_request_hd fk_purchase_request_hd_requester; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_hd
    ADD CONSTRAINT fk_purchase_request_hd_requester FOREIGN KEY (requester_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_purchase_request_hd fk_purchase_request_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_purchase_request_hd
    ADD CONSTRAINT fk_purchase_request_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_push_delivery fk_push_delivery_outbox; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_delivery
    ADD CONSTRAINT fk_push_delivery_outbox FOREIGN KEY (outbox_id) REFERENCES public.tb_push_outbox(outbox_id) ON DELETE CASCADE;


--
-- Name: tb_push_delivery fk_push_delivery_subscription; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_delivery
    ADD CONSTRAINT fk_push_delivery_subscription FOREIGN KEY (subscription_id) REFERENCES public.tb_push_subscription(subscription_id) ON DELETE CASCADE;


--
-- Name: tb_push_outbox fk_push_outbox_notification; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_outbox
    ADD CONSTRAINT fk_push_outbox_notification FOREIGN KEY (notification_id) REFERENCES public.tb_notification(notification_id) ON DELETE CASCADE;


--
-- Name: tb_push_subscription fk_push_subscription_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_subscription
    ADD CONSTRAINT fk_push_subscription_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_push_subscription fk_push_subscription_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_push_subscription
    ADD CONSTRAINT fk_push_subscription_user FOREIGN KEY (user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_quality_inspection_dt fk_quality_inspection_dt_arrival_dt; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_dt
    ADD CONSTRAINT fk_quality_inspection_dt_arrival_dt FOREIGN KEY (purchase_arrival_detail_id) REFERENCES public.tb_purchase_arrival_dt(purchase_arrival_detail_id) ON DELETE SET NULL;


--
-- Name: tb_quality_inspection_dt fk_quality_inspection_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_dt
    ADD CONSTRAINT fk_quality_inspection_dt_hd FOREIGN KEY (quality_inspection_id, tenant_id) REFERENCES public.tb_quality_inspection_hd(quality_inspection_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_quality_inspection_dt fk_quality_inspection_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_dt
    ADD CONSTRAINT fk_quality_inspection_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_quality_inspection_dt fk_quality_inspection_dt_order_dt; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_dt
    ADD CONSTRAINT fk_quality_inspection_dt_order_dt FOREIGN KEY (purchase_order_detail_id) REFERENCES public.tb_purchase_order_dt(purchase_order_detail_id);


--
-- Name: tb_quality_inspection_hd fk_quality_inspection_hd_dept; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_hd
    ADD CONSTRAINT fk_quality_inspection_hd_dept FOREIGN KEY (inspector_dept_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_quality_inspection_hd fk_quality_inspection_hd_inspector; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_hd
    ADD CONSTRAINT fk_quality_inspection_hd_inspector FOREIGN KEY (inspector_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_quality_inspection_hd fk_quality_inspection_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_quality_inspection_hd
    ADD CONSTRAINT fk_quality_inspection_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_sales_delivery_dt fk_sales_delivery_dt_hd_type; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT fk_sales_delivery_dt_hd_type FOREIGN KEY (sales_delivery_id, tenant_id, delivery_type) REFERENCES public.tb_sales_delivery_hd(sales_delivery_id, tenant_id, delivery_type);


--
-- Name: tb_sales_delivery_dt fk_sales_delivery_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT fk_sales_delivery_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_sales_delivery_dt fk_sales_delivery_dt_plan_source; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT fk_sales_delivery_dt_plan_source FOREIGN KEY (sales_delivery_plan_detail_id, tenant_id, sales_order_id, sales_order_detail_id) REFERENCES public.tb_sales_delivery_plan_dt(sales_delivery_plan_detail_id, tenant_id, sales_order_id, sales_order_detail_id);


--
-- Name: tb_sales_delivery_dt fk_sales_delivery_dt_source; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT fk_sales_delivery_dt_source FOREIGN KEY (sales_order_detail_id, sales_order_id, tenant_id, material_id) REFERENCES public.tb_sales_order_dt(sales_order_detail_id, sales_order_id, tenant_id, material_id);


--
-- Name: tb_sales_delivery_dt fk_sales_delivery_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_dt
    ADD CONSTRAINT fk_sales_delivery_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_sales_delivery_hd fk_sales_delivery_hd_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT fk_sales_delivery_hd_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_sales_delivery_hd fk_sales_delivery_hd_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT fk_sales_delivery_hd_order FOREIGN KEY (sales_order_id, tenant_id) REFERENCES public.tb_sales_order_hd(sales_order_id, tenant_id);


--
-- Name: tb_sales_delivery_hd fk_sales_delivery_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_hd
    ADD CONSTRAINT fk_sales_delivery_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_sales_delivery_lot_dt fk_sales_delivery_lot_dt_detail; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_lot_dt
    ADD CONSTRAINT fk_sales_delivery_lot_dt_detail FOREIGN KEY (sales_delivery_detail_id, sales_delivery_id, tenant_id, warehouse_id) REFERENCES public.tb_sales_delivery_dt(sales_delivery_detail_id, sales_delivery_id, tenant_id, warehouse_id);


--
-- Name: tb_sales_delivery_lot_dt fk_sales_delivery_lot_dt_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_lot_dt
    ADD CONSTRAINT fk_sales_delivery_lot_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_sales_delivery_lot_dt fk_sales_delivery_lot_dt_lot; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_lot_dt
    ADD CONSTRAINT fk_sales_delivery_lot_dt_lot FOREIGN KEY (tenant_id, lot_id) REFERENCES public.tb_material_lot(tenant_id, lot_id);


--
-- Name: tb_sales_delivery_plan_dt fk_sales_delivery_plan_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_dt
    ADD CONSTRAINT fk_sales_delivery_plan_dt_hd FOREIGN KEY (sales_delivery_plan_id, tenant_id) REFERENCES public.tb_sales_delivery_plan_hd(sales_delivery_plan_id, tenant_id);


--
-- Name: tb_sales_delivery_plan_dt fk_sales_delivery_plan_dt_order_line; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_dt
    ADD CONSTRAINT fk_sales_delivery_plan_dt_order_line FOREIGN KEY (sales_order_detail_id, sales_order_id, tenant_id, material_id) REFERENCES public.tb_sales_order_dt(sales_order_detail_id, sales_order_id, tenant_id, material_id);


--
-- Name: tb_sales_delivery_plan_hd fk_sales_delivery_plan_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_delivery_plan_hd
    ADD CONSTRAINT fk_sales_delivery_plan_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_sales_destination fk_sales_destination_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_destination
    ADD CONSTRAINT fk_sales_destination_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_sales_order_hd fk_sales_order_billing_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd
    ADD CONSTRAINT fk_sales_order_billing_customer FOREIGN KEY (billing_customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_sales_order_hd fk_sales_order_destination; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd
    ADD CONSTRAINT fk_sales_order_destination FOREIGN KEY (sales_destination_id, customer_id, tenant_id) REFERENCES public.tb_sales_destination(sales_destination_id, customer_id, tenant_id);


--
-- Name: tb_sales_order_dt fk_sales_order_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_dt
    ADD CONSTRAINT fk_sales_order_dt_hd FOREIGN KEY (sales_order_id, tenant_id) REFERENCES public.tb_sales_order_hd(sales_order_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_sales_order_dt fk_sales_order_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_dt
    ADD CONSTRAINT fk_sales_order_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_sales_order_hd fk_sales_order_hd_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd
    ADD CONSTRAINT fk_sales_order_hd_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_sales_order_hd fk_sales_order_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_order_hd
    ADD CONSTRAINT fk_sales_order_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_sales_quotation_dt fk_sales_quotation_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_dt
    ADD CONSTRAINT fk_sales_quotation_dt_hd FOREIGN KEY (quotation_id, tenant_id) REFERENCES public.tb_sales_quotation_hd(quotation_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_sales_quotation_dt fk_sales_quotation_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_dt
    ADD CONSTRAINT fk_sales_quotation_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_sales_quotation_hd fk_sales_quotation_hd_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_hd
    ADD CONSTRAINT fk_sales_quotation_hd_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_sales_quotation_hd fk_sales_quotation_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_quotation_hd
    ADD CONSTRAINT fk_sales_quotation_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_sales_statement_hd fk_sales_statement_delivery; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_hd
    ADD CONSTRAINT fk_sales_statement_delivery FOREIGN KEY (sales_delivery_id, tenant_id) REFERENCES public.tb_sales_delivery_hd(sales_delivery_id, tenant_id);


--
-- Name: tb_sales_statement_dt fk_sales_statement_detail_header; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_sales_statement_dt
    ADD CONSTRAINT fk_sales_statement_detail_header FOREIGN KEY (sales_statement_id, tenant_id) REFERENCES public.tb_sales_statement_hd(sales_statement_id, tenant_id);


--
-- Name: tb_stock_closing fk_stock_closing_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_closing
    ADD CONSTRAINT fk_stock_closing_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_stock_ledger fk_stock_ledger_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger
    ADD CONSTRAINT fk_stock_ledger_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_stock_ledger fk_stock_ledger_lot; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger
    ADD CONSTRAINT fk_stock_ledger_lot FOREIGN KEY (tenant_id, lot_id) REFERENCES public.tb_material_lot(tenant_id, lot_id);


--
-- Name: tb_stock_ledger fk_stock_ledger_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger
    ADD CONSTRAINT fk_stock_ledger_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_stock_ledger fk_stock_ledger_reverse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger
    ADD CONSTRAINT fk_stock_ledger_reverse FOREIGN KEY (reverse_ledger_id) REFERENCES public.tb_stock_ledger(stock_ledger_id);


--
-- Name: tb_stock_ledger fk_stock_ledger_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger
    ADD CONSTRAINT fk_stock_ledger_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_stock_ledger fk_stock_ledger_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_ledger
    ADD CONSTRAINT fk_stock_ledger_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_stock_monthly fk_stock_monthly_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly
    ADD CONSTRAINT fk_stock_monthly_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_stock_monthly fk_stock_monthly_lot; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly
    ADD CONSTRAINT fk_stock_monthly_lot FOREIGN KEY (tenant_id, lot_id) REFERENCES public.tb_material_lot(tenant_id, lot_id);


--
-- Name: tb_stock_monthly fk_stock_monthly_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly
    ADD CONSTRAINT fk_stock_monthly_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_stock_monthly fk_stock_monthly_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly
    ADD CONSTRAINT fk_stock_monthly_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_stock_monthly fk_stock_monthly_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_monthly
    ADD CONSTRAINT fk_stock_monthly_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_stock_onhand fk_stock_onhand_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand
    ADD CONSTRAINT fk_stock_onhand_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_stock_onhand fk_stock_onhand_lot; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand
    ADD CONSTRAINT fk_stock_onhand_lot FOREIGN KEY (tenant_id, lot_id) REFERENCES public.tb_material_lot(tenant_id, lot_id);


--
-- Name: tb_stock_onhand fk_stock_onhand_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand
    ADD CONSTRAINT fk_stock_onhand_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_stock_onhand fk_stock_onhand_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand
    ADD CONSTRAINT fk_stock_onhand_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_stock_onhand fk_stock_onhand_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_onhand
    ADD CONSTRAINT fk_stock_onhand_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_stock_opening_dt fk_stock_opening_dt_header; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt
    ADD CONSTRAINT fk_stock_opening_dt_header FOREIGN KEY (stock_opening_id, tenant_id) REFERENCES public.tb_stock_opening_hd(stock_opening_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_stock_opening_dt fk_stock_opening_dt_location; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt
    ADD CONSTRAINT fk_stock_opening_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code) REFERENCES public.tb_warehouse_location(tenant_id, warehouse_id, location_code);


--
-- Name: tb_stock_opening_dt fk_stock_opening_dt_lot; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt
    ADD CONSTRAINT fk_stock_opening_dt_lot FOREIGN KEY (tenant_id, lot_id) REFERENCES public.tb_material_lot(tenant_id, lot_id);


--
-- Name: tb_stock_opening_dt fk_stock_opening_dt_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt
    ADD CONSTRAINT fk_stock_opening_dt_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_stock_opening_dt fk_stock_opening_dt_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_dt
    ADD CONSTRAINT fk_stock_opening_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_stock_opening_hd fk_stock_opening_hd_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_stock_opening_hd
    ADD CONSTRAINT fk_stock_opening_hd_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_board_post fk_tb_board_post_type; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post
    ADD CONSTRAINT fk_tb_board_post_type FOREIGN KEY (board_type_code) REFERENCES public.tb_board_type(board_type_code);


--
-- Name: tb_board_type fk_tb_board_type_menu; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_type
    ADD CONSTRAINT fk_tb_board_type_menu FOREIGN KEY (menu_id) REFERENCES public.tb_menu(menu_id) ON DELETE RESTRICT;


--
-- Name: tb_cls_item fk_tb_cls_item_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_item
    ADD CONSTRAINT fk_tb_cls_item_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_cls_item fk_tb_cls_item_upper; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_item
    ADD CONSTRAINT fk_tb_cls_item_upper FOREIGN KEY (upper_item_cls_id, tenant_id) REFERENCES public.tb_cls_item(item_cls_id, tenant_id);


--
-- Name: tb_cls_partner fk_tb_cls_partner_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_partner
    ADD CONSTRAINT fk_tb_cls_partner_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_cls_partner fk_tb_cls_partner_upper; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_cls_partner
    ADD CONSTRAINT fk_tb_cls_partner_upper FOREIGN KEY (upper_partner_cls_id, tenant_id) REFERENCES public.tb_cls_partner(partner_cls_id, tenant_id);


--
-- Name: tb_common_comment fk_tb_common_comment_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_common_comment
    ADD CONSTRAINT fk_tb_common_comment_parent FOREIGN KEY (parent_comment_id) REFERENCES public.tb_common_comment(comment_id) ON DELETE SET NULL;


--
-- Name: tb_customer_info fk_tb_customer_info_business_kind1; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_info
    ADD CONSTRAINT fk_tb_customer_info_business_kind1 FOREIGN KEY (business_kind1, tenant_id) REFERENCES public.tb_cls_partner(partner_cls_id, tenant_id);


--
-- Name: tb_customer_info fk_tb_customer_info_business_kind2_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_info
    ADD CONSTRAINT fk_tb_customer_info_business_kind2_parent FOREIGN KEY (business_kind2, business_kind1, tenant_id) REFERENCES public.tb_cls_partner(partner_cls_id, upper_partner_cls_id, tenant_id);


--
-- Name: tb_customer_info fk_tb_customer_info_sales_manager_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_customer_info
    ADD CONSTRAINT fk_tb_customer_info_sales_manager_user FOREIGN KEY (sales_manager_user_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_equipment_info fk_tb_equipment_info_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_equipment_info
    ADD CONSTRAINT fk_tb_equipment_info_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_groupware_schedule_share_dt fk_tb_groupware_schedule_share_dt_hd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_groupware_schedule_share_dt
    ADD CONSTRAINT fk_tb_groupware_schedule_share_dt_hd FOREIGN KEY (schedule_id) REFERENCES public.tb_groupware_schedule_hd(schedule_id);


--
-- Name: tb_item_partner_price fk_tb_item_partner_price_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_partner_price
    ADD CONSTRAINT fk_tb_item_partner_price_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_item_partner_price fk_tb_item_partner_price_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_partner_price
    ADD CONSTRAINT fk_tb_item_partner_price_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_item_partner_price fk_tb_item_partner_price_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_item_partner_price
    ADD CONSTRAINT fk_tb_item_partner_price_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_material_images fk_tb_material_images_material; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_images
    ADD CONSTRAINT fk_tb_material_images_material FOREIGN KEY (material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id) ON DELETE CASCADE;


--
-- Name: tb_material_info fk_tb_material_info_item_cls; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_info
    ADD CONSTRAINT fk_tb_material_info_item_cls FOREIGN KEY (item_cls_id, tenant_id) REFERENCES public.tb_cls_item(item_cls_id, tenant_id);


--
-- Name: tb_material_info fk_tb_material_info_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_info
    ADD CONSTRAINT fk_tb_material_info_parent FOREIGN KEY (parent_material_id, tenant_id) REFERENCES public.tb_material_info(material_id, tenant_id);


--
-- Name: tb_material_info fk_tb_material_info_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_material_info
    ADD CONSTRAINT fk_tb_material_info_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_user fk_tb_user_level; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user
    ADD CONSTRAINT fk_tb_user_level FOREIGN KEY (level_id) REFERENCES public.tb_common_code_item(common_code_item_id) ON DELETE RESTRICT;


--
-- Name: tb_warehouse fk_tb_warehouse_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse
    ADD CONSTRAINT fk_tb_warehouse_customer FOREIGN KEY (customer_id, tenant_id) REFERENCES public.tb_customer_info(customer_id, tenant_id);


--
-- Name: tb_warehouse fk_tb_warehouse_department; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse
    ADD CONSTRAINT fk_tb_warehouse_department FOREIGN KEY (department_id) REFERENCES public.tb_department(department_id);


--
-- Name: tb_warehouse fk_tb_warehouse_manager_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse
    ADD CONSTRAINT fk_tb_warehouse_manager_user FOREIGN KEY (manager_user_id) REFERENCES public.tb_user(user_id);


--
-- Name: tb_warehouse fk_tb_warehouse_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse
    ADD CONSTRAINT fk_tb_warehouse_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_user_menu_favorite fk_user_menu_favorite_folder_owner; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite
    ADD CONSTRAINT fk_user_menu_favorite_folder_owner FOREIGN KEY (favorite_folder_id, tenant_id, user_id) REFERENCES public.tb_user_menu_favorite_folder(favorite_folder_id, tenant_id, user_id);


--
-- Name: tb_user_menu_favorite_folder fk_user_menu_favorite_folder_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite_folder
    ADD CONSTRAINT fk_user_menu_favorite_folder_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_user_menu_favorite_folder fk_user_menu_favorite_folder_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite_folder
    ADD CONSTRAINT fk_user_menu_favorite_folder_user FOREIGN KEY (user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_user_menu_favorite fk_user_menu_favorite_menu; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite
    ADD CONSTRAINT fk_user_menu_favorite_menu FOREIGN KEY (menu_id) REFERENCES public.tb_menu(menu_id) ON DELETE CASCADE;


--
-- Name: tb_user_menu_favorite fk_user_menu_favorite_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite
    ADD CONSTRAINT fk_user_menu_favorite_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_user_menu_favorite fk_user_menu_favorite_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user_menu_favorite
    ADD CONSTRAINT fk_user_menu_favorite_user FOREIGN KEY (user_id) REFERENCES public.tb_user(user_id) ON DELETE CASCADE;


--
-- Name: tb_warehouse_location fk_warehouse_location_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location
    ADD CONSTRAINT fk_warehouse_location_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_warehouse_location fk_warehouse_location_warehouse; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_warehouse_location
    ADD CONSTRAINT fk_warehouse_location_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse(warehouse_id);


--
-- Name: tb_week fk_week_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_week
    ADD CONSTRAINT fk_week_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_workdate fk_workdate_tenant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_workdate
    ADD CONSTRAINT fk_workdate_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_board_post_view_history tb_board_post_view_history_login_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post_view_history
    ADD CONSTRAINT tb_board_post_view_history_login_id_fkey FOREIGN KEY (login_id) REFERENCES public.tb_login_account(login_id);


--
-- Name: tb_board_post_view_history tb_board_post_view_history_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post_view_history
    ADD CONSTRAINT tb_board_post_view_history_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.tb_board_post(post_id);


--
-- Name: tb_board_post_view_history tb_board_post_view_history_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_board_post_view_history
    ADD CONSTRAINT tb_board_post_view_history_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_co_work_standard_change_type_dt tb_co_work_standard_change_type_work_standard_id_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_change_type_dt
    ADD CONSTRAINT tb_co_work_standard_change_type_work_standard_id_tenant_id_fkey FOREIGN KEY (work_standard_id, tenant_id) REFERENCES public.tb_co_work_standard_hd(work_standard_id, tenant_id);


--
-- Name: tb_co_work_standard_process_input_dt tb_co_work_standard_process_input_dt_formula_detail_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_input_dt
    ADD CONSTRAINT tb_co_work_standard_process_input_dt_formula_detail_id_fkey FOREIGN KEY (formula_detail_id) REFERENCES public.tb_co_work_standard_formula_dt(formula_detail_id) ON DELETE RESTRICT;


--
-- Name: tb_co_work_standard_process_input_dt tb_co_work_standard_process_input_dt_process_detail_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_input_dt
    ADD CONSTRAINT tb_co_work_standard_process_input_dt_process_detail_id_fkey FOREIGN KEY (process_detail_id) REFERENCES public.tb_co_work_standard_process_dt(process_detail_id) ON DELETE RESTRICT;


--
-- Name: tb_co_work_standard_process_input_dt tb_co_work_standard_process_input_dt_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_co_work_standard_process_input_dt
    ADD CONSTRAINT tb_co_work_standard_process_input_dt_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE RESTRICT;


--
-- Name: tb_department tb_department_parent_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_department
    ADD CONSTRAINT tb_department_parent_department_id_fkey FOREIGN KEY (parent_department_id) REFERENCES public.tb_department(department_id) ON DELETE SET NULL;


--
-- Name: tb_department tb_department_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_department
    ADD CONSTRAINT tb_department_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_electronic_approval_view_history tb_electronic_approval_view_history_login_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_view_history
    ADD CONSTRAINT tb_electronic_approval_view_history_login_id_fkey FOREIGN KEY (login_id) REFERENCES public.tb_login_account(login_id);


--
-- Name: tb_electronic_approval_view_history tb_electronic_approval_view_history_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_electronic_approval_view_history
    ADD CONSTRAINT tb_electronic_approval_view_history_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_hr_order_dt tb_hr_order_dt_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_hr_order_dt
    ADD CONSTRAINT tb_hr_order_dt_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.tb_hr_order_hd(order_id);


--
-- Name: tb_login_account_role tb_login_account_role_login_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_login_account_role
    ADD CONSTRAINT tb_login_account_role_login_id_fkey FOREIGN KEY (login_id) REFERENCES public.tb_login_account(login_id) ON DELETE CASCADE;


--
-- Name: tb_login_account_role tb_login_account_role_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_login_account_role
    ADD CONSTRAINT tb_login_account_role_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.tb_role(role_id) ON DELETE CASCADE;


--
-- Name: tb_login_account tb_login_account_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_login_account
    ADD CONSTRAINT tb_login_account_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_menu tb_menu_module_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu
    ADD CONSTRAINT tb_menu_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.tb_module(module_id) ON DELETE CASCADE;


--
-- Name: tb_menu tb_menu_parent_menu_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu
    ADD CONSTRAINT tb_menu_parent_menu_id_fkey FOREIGN KEY (parent_menu_id) REFERENCES public.tb_menu(menu_id) ON DELETE CASCADE;


--
-- Name: tb_menu_permission tb_menu_permission_menu_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu_permission
    ADD CONSTRAINT tb_menu_permission_menu_id_fkey FOREIGN KEY (menu_id) REFERENCES public.tb_menu(menu_id) ON DELETE CASCADE;


--
-- Name: tb_menu_permission tb_menu_permission_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu_permission
    ADD CONSTRAINT tb_menu_permission_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.tb_permission(permission_id);


--
-- Name: tb_menu tb_menu_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_menu
    ADD CONSTRAINT tb_menu_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_module tb_module_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_module
    ADD CONSTRAINT tb_module_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_notice_popup_dismissal tb_notice_popup_dismissal_login_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notice_popup_dismissal
    ADD CONSTRAINT tb_notice_popup_dismissal_login_id_fkey FOREIGN KEY (login_id) REFERENCES public.tb_login_account(login_id) ON DELETE CASCADE;


--
-- Name: tb_notice_popup_dismissal tb_notice_popup_dismissal_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notice_popup_dismissal
    ADD CONSTRAINT tb_notice_popup_dismissal_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.tb_board_post(post_id) ON DELETE CASCADE;


--
-- Name: tb_notice_popup_dismissal tb_notice_popup_dismissal_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_notice_popup_dismissal
    ADD CONSTRAINT tb_notice_popup_dismissal_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_process_group tb_process_group_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process_group
    ADD CONSTRAINT tb_process_group_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_process tb_process_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_process
    ADD CONSTRAINT tb_process_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_production_package_dt tb_production_package_dt_equipment_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_production_package_dt
    ADD CONSTRAINT tb_production_package_dt_equipment_id_fk FOREIGN KEY (equipment_id) REFERENCES public.tb_equipment_info(equipment_id);


--
-- Name: tb_role_menu_permission tb_role_menu_permission_menu_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_role_menu_permission
    ADD CONSTRAINT tb_role_menu_permission_menu_id_fkey FOREIGN KEY (menu_id) REFERENCES public.tb_menu(menu_id) ON DELETE CASCADE;


--
-- Name: tb_role_menu_permission tb_role_menu_permission_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_role_menu_permission
    ADD CONSTRAINT tb_role_menu_permission_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.tb_permission(permission_id) ON DELETE CASCADE;


--
-- Name: tb_role_menu_permission tb_role_menu_permission_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_role_menu_permission
    ADD CONSTRAINT tb_role_menu_permission_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.tb_role(role_id) ON DELETE CASCADE;


--
-- Name: tb_role tb_role_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_role
    ADD CONSTRAINT tb_role_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- Name: tb_system_policy_history tb_system_policy_history_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_system_policy_history
    ADD CONSTRAINT tb_system_policy_history_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_system_policy tb_system_policy_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_system_policy
    ADD CONSTRAINT tb_system_policy_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id);


--
-- Name: tb_user tb_user_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user
    ADD CONSTRAINT tb_user_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.tb_department(department_id) ON DELETE SET NULL;


--
-- Name: tb_user tb_user_login_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user
    ADD CONSTRAINT tb_user_login_id_fkey FOREIGN KEY (login_id) REFERENCES public.tb_login_account(login_id) ON DELETE SET NULL;


--
-- Name: tb_user tb_user_tenant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tb_user
    ADD CONSTRAINT tb_user_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant(tenant_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


