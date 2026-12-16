-- 20261215_1130 거래명세서 발행 구분(issue_source) 추가
-- 목적: 출하 삭제 시 "출하등록 자동 발행" 명세서만 연쇄 삭제할 수 있도록 발행 구분을 기록한다.
-- 대상 테이블: tb_sales_statement_hd
-- 영향 범위: 컬럼 1개 추가(NOT NULL DEFAULT 'MANUAL', CHECK AUTO/MANUAL).
--   기존 행은 비고가 '출하등록 자동 발행'인 행만 AUTO, 나머지는 MANUAL(오판 시 삭제가 거절되는 안전한 쪽).
-- 선행 스크립트: 없음. 적용 순서: 이 스크립트 적용 -> 백엔드 배포(구 서버는 컬럼 기본값 MANUAL로 INSERT 가능).
-- 롤백: 20261215_1130_add_statement_issue_source_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $pre$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'tb_sales_statement_hd' AND column_name = 'issue_source') THEN
        RAISE EXCEPTION 'tb_sales_statement_hd.issue_source가 이미 있습니다. 중단합니다.';
    END IF;
END
$pre$;

ALTER TABLE public.tb_sales_statement_hd
    ADD COLUMN issue_source varchar(10) NOT NULL DEFAULT 'MANUAL';
ALTER TABLE public.tb_sales_statement_hd
    ADD CONSTRAINT ck_sales_statement_hd_issue_source CHECK (issue_source IN ('AUTO', 'MANUAL'));
COMMENT ON COLUMN public.tb_sales_statement_hd.issue_source
    IS '발행 구분: AUTO=출하등록 시 시스템 자동 발행, MANUAL=사용자 발행. 출하 삭제 시 AUTO만 연쇄 삭제한다';

UPDATE public.tb_sales_statement_hd
   SET issue_source = 'AUTO'
 WHERE remark = '출하등록 자동 발행';

COMMIT;
