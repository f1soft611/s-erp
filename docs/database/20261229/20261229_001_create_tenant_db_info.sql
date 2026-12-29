-- 20261229_1000 테넌트 DB 정보 테이블 생성 (중앙 DB, 오너 적용)
-- 목적: 테넌트별 DB 목록을 중앙 DB에 둔다(테넌트관리 화면, 이후 로그인 DB 라우팅).
-- 대상: tb_system_tenant_db 신규 + 기존 플랫폼 테넌트 1건 등록. 영향 범위: 테넌트관리 화면. 기존 데이터 변경 없음. 선행 스크립트: 없음.
-- rollback: db/migrations/20261229_1000_create_tenant_db_info_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
    IF (SELECT count(*) FROM public.tb_tenant) <> 1 THEN
        RAISE EXCEPTION '플랫폼 테넌트만 있어야 합니다. tb_tenant 건수를 확인하세요.';
    END IF;
END
$guard$;

CREATE TABLE public.tb_system_tenant_db (
    tenant_id       BIGINT       NOT NULL,
    tenant_code     VARCHAR(50)  NOT NULL,
    tenant_nm       VARCHAR(200) NOT NULL,
    db_name         VARCHAR(63)  NOT NULL,
    db_status       VARCHAR(20)  NOT NULL,
    applied_version VARCHAR(50),
    use_at          CHAR(1)      NOT NULL DEFAULT 'Y',
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by      BIGINT,
    updated_at      TIMESTAMP,
    updated_by      BIGINT,
    CONSTRAINT pk_system_tenant_db PRIMARY KEY (tenant_id),
    CONSTRAINT uk_system_tenant_db_code UNIQUE (tenant_code),
    CONSTRAINT uk_system_tenant_db_name UNIQUE (db_name),
    CONSTRAINT chk_system_tenant_db_status CHECK (db_status IN ('CREATING', 'NORMAL', 'FAILED')),
    CONSTRAINT chk_system_tenant_db_use CHECK (use_at IN ('Y', 'N'))
);
COMMENT ON TABLE public.tb_system_tenant_db IS '테넌트별 DB 정보(중앙 DB 전용). 서버와 접속 계정은 앱 설정을 공용으로 쓴다';

INSERT INTO public.tb_system_tenant_db (tenant_id, tenant_code, tenant_nm, db_name, db_status, use_at)
SELECT tenant_id, tenant_code, tenant_nm, current_database(), 'NORMAL', use_at
  FROM public.tb_tenant;

COMMIT;

-- 확인
-- SELECT db_name, db_status, use_at FROM public.tb_system_tenant_db;
