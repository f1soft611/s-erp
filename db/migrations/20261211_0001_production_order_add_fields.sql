-- 20261211_0001 생산지시등록 포장계획/공정계획(배치)에 사용자 요청 항목 추가
-- 근거: 사용자 요청(2026-12-11) - 포장계획(취소/포장설비/외주발주), 배치(취소)
-- 참고: tb_equipment_info는 현재 0건·MES 레거시 스키마지만 PK(equipment_id)는 존재해 FK 연결에는 문제 없음(사용자 확인: "컬럼만 추가, 텍스트 입력은 의미 없음").
-- 수주구분(수주 order_type)·작업표준서번호·배치 단위/품목코드/납기일/배합량KG는 전부 기존 컬럼 join/계산으로 해결되어 DB 변경 불필요.
-- 영향 범위: 기존 테이블 2개에 컬럼 추가만. 데이터 삭제 없음.
-- 선행 스크립트: 20261210_1601_create_production_order_tables.sql
-- 롤백: 20261211_0001_production_order_add_fields_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_production_package_dt') IS NULL
       OR to_regclass('public.tb_production_batch_dt') IS NULL THEN
        RAISE EXCEPTION '생산지시 테이블이 없습니다. 20261210_1601 스크립트를 먼저 적용하십시오.';
    END IF;
    IF to_regclass('public.tb_equipment_info') IS NULL THEN
        RAISE EXCEPTION 'tb_equipment_info 테이블이 없습니다.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_production_package_dt'
          AND column_name IN ('cancel_at', 'outsourced_at', 'equipment_id')
    ) OR EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_production_batch_dt'
          AND column_name = 'cancel_at'
    ) THEN
        RAISE EXCEPTION '추가하려는 컬럼이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
END
$preflight$;

-- 1) 포장계획: 취소(생산실적입력 대상 제외용, 기존 use_at 취소와는 별개), 외주발주(체크만, 연동은 추후), 포장설비(FK)
ALTER TABLE public.tb_production_package_dt
    ADD COLUMN cancel_at     CHARACTER(1) NOT NULL DEFAULT 'N',
    ADD COLUMN outsourced_at CHARACTER(1) NOT NULL DEFAULT 'N',
    ADD COLUMN equipment_id  BIGINT NULL;

ALTER TABLE public.tb_production_package_dt
    ADD CONSTRAINT tb_production_package_dt_equipment_id_fk
    FOREIGN KEY (equipment_id) REFERENCES public.tb_equipment_info (equipment_id);

ALTER TABLE public.tb_production_package_dt
    ADD CONSTRAINT tb_production_package_dt_cancel_at_chk CHECK (cancel_at IN ('Y', 'N')),
    ADD CONSTRAINT tb_production_package_dt_outsourced_at_chk CHECK (outsourced_at IN ('Y', 'N'));

-- 2) 배치(공정계획): 취소(생산실적입력 대상 제외용)
ALTER TABLE public.tb_production_batch_dt
    ADD COLUMN cancel_at CHARACTER(1) NOT NULL DEFAULT 'N';

ALTER TABLE public.tb_production_batch_dt
    ADD CONSTRAINT tb_production_batch_dt_cancel_at_chk CHECK (cancel_at IN ('Y', 'N'));

COMMIT;
