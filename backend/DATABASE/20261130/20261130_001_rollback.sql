-- [초안 - 미적용, 검토 대기] 20261130_001 협업공간 스키마 롤백
-- 대상 테넌트·데이터 보존 여부를 확인하고 v_approved를 TRUE로 바꾼 뒤에만 실행한다.
-- 공통 테이블(tb_common_comment, tb_common_file)의 WORKSPACE / WORKSPACE_COMMENT 행이 있으면 중단한다.
-- 그 행과 MinIO 객체 정리는 별도 승인 후 따로 처리한다(이 스크립트는 공통 테이블을 수정하지 않는다).
BEGIN;

DO $rollback$
DECLARE
    v_approved BOOLEAN := FALSE;
BEGIN
    IF NOT v_approved THEN
        RAISE EXCEPTION 'Confirm data disposal for workspace tables before rollback.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_common_comment WHERE owner_type = 'WORKSPACE')
       OR EXISTS (SELECT 1 FROM public.tb_common_file WHERE owner_type IN ('WORKSPACE', 'WORKSPACE_COMMENT')) THEN
        RAISE EXCEPTION 'Workspace comments or files exist in common tables; clean them up separately first.';
    END IF;
END
$rollback$;

DROP TABLE IF EXISTS public.tb_groupware_workspace_post;
DROP TABLE IF EXISTS public.tb_groupware_workspace_member;
DROP TABLE IF EXISTS public.tb_groupware_workspace_group;
DROP TABLE IF EXISTS public.tb_groupware_workspace_column;
DROP TABLE IF EXISTS public.tb_groupware_workspace_room;

COMMIT;
