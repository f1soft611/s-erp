-- 목적: 자료실 파일 즐겨찾기(사용자별) 저장 테이블 신설 (이슈 #241)
-- 대상 테이블: tb_archive_file_favorite (신규)
-- 영향 범위: 신규 테이블만 생성. 기존 테이블 변경 없음
-- 선행 스크립트: 없음 (tb_common_file 은 논리 참조만, FK 없음)
-- 롤백: 20261223_1000_create_archive_file_favorite_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_archive_file_favorite') IS NOT NULL THEN
        RAISE EXCEPTION 'tb_archive_file_favorite 테이블이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
END
$preflight$;

CREATE TABLE public.tb_archive_file_favorite (
    tenant_id  bigint       NOT NULL,
    user_id    varchar(100) NOT NULL,
    file_id    bigint       NOT NULL,
    created_at timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_tb_archive_file_favorite PRIMARY KEY (tenant_id, user_id, file_id)
);
CREATE INDEX idx_tb_archive_file_favorite_file
    ON public.tb_archive_file_favorite (tenant_id, file_id);

COMMENT ON TABLE public.tb_archive_file_favorite IS '자료실 파일 즐겨찾기(사용자+파일별 1건, 해제 시 행 삭제)';
COMMENT ON COLUMN public.tb_archive_file_favorite.user_id IS '로그인 ID(LoginVO.getId())';
COMMENT ON COLUMN public.tb_archive_file_favorite.file_id IS 'tb_common_file.file_id (자료실 첨부파일)';
COMMIT;
