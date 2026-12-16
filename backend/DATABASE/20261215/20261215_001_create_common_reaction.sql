-- 20261215_0900 공통 좋아요·북마크 테이블 tb_common_reaction 생성
-- 목적: 문서작성(DOCUMENT)·공지사항(NOTICE)·협업공간 글(WORKSPACE_POST)의 좋아요·북마크를 사용자별로 서버에 저장한다.
-- 설계: docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md 4.4
-- 대상 테이블: tb_common_reaction(신규)
-- 영향 범위: 신규 테이블 1개와 인덱스. 기존 테이블·데이터 변경 없음(빈 테이블).
-- 선행 스크립트: 없음. 적용 순서: 이 스크립트 적용 -> 백엔드 배포(역순이면 좋아요 저장이 테이블 부재로 실패).
-- 롤백: 20261215_0900_create_common_reaction_rollback.sql (저장된 좋아요·북마크가 사라진다)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $pre$
BEGIN
    IF to_regclass('public.tb_common_reaction') IS NOT NULL THEN
        RAISE EXCEPTION 'tb_common_reaction이 이미 있습니다. 중단합니다.';
    END IF;
END
$pre$;

CREATE TABLE public.tb_common_reaction (
    reaction_id   bigserial    PRIMARY KEY,
    tenant_id     bigint       NOT NULL,
    target_type   varchar(40)  NOT NULL,
    target_id     bigint       NOT NULL,
    reaction_type varchar(10)  NOT NULL,
    user_id       varchar(100) NOT NULL,
    created_at    timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_tb_common_reaction_type CHECK (reaction_type IN ('LIKE', 'BOOKMARK')),
    CONSTRAINT uq_tb_common_reaction UNIQUE (tenant_id, target_type, target_id, reaction_type, user_id)
);
CREATE INDEX idx_tb_common_reaction_user
    ON public.tb_common_reaction (tenant_id, user_id, reaction_type, created_at DESC);

COMMENT ON TABLE public.tb_common_reaction IS '공통 좋아요·북마크(대상 종류+대상 ID+사용자별 1건, 해제 시 행 삭제)';
COMMENT ON COLUMN public.tb_common_reaction.target_type IS 'DOCUMENT(전자결재 문서)·NOTICE·WORKSPACE_POST';
COMMENT ON COLUMN public.tb_common_reaction.reaction_type IS 'LIKE 또는 BOOKMARK';
COMMENT ON COLUMN public.tb_common_reaction.user_id IS '로그인 ID(LoginVO.getId())';
COMMIT;
