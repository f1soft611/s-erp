-- 20261214_1000 그룹웨어 글 문서번호(doc_no) 추가 및 기존 글 번호 채움
-- 목적: 공지사항(NT-)·자료실(AR-)·협업공간 글(WS-)에 PREFIX-YYYYMMDD-NNNN 문서번호를 둔다.
--   기존 글은 테넌트·종류·작성일별로 작성 순서(created_at, post_id)대로 번호를 채우고,
--   tb_id_sequence를 그 값까지 올려 신규 글 번호가 겹치지 않게 한다.
-- 설계: docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md 4.2
-- 대상 테이블: tb_board_post(NOTICE·ARCHIVE, 삭제 행 포함), tb_groupware_workspace_post, tb_id_sequence
-- 영향 범위: 컬럼 2개 추가, 기존 행 doc_no 채움(작성 시점 기준 공지 88·자료실 11·협업공간 37건),
--   tb_id_sequence에 NOTICE_POST_NO·ARCHIVE_POST_NO·WORKSPACE_POST_NO 행 추가/상향, 부분 UNIQUE 인덱스 2개.
-- 컬럼은 NULL 허용: 적용과 서버 배포 사이에 기존 서버가 번호 없이 INSERT해도 실패하지 않게 한다.
-- 선행 스크립트: 없음. 적용 순서: 이 스크립트 적용 -> 백엔드 배포.
-- 롤백: 20261214_1000_add_groupware_post_doc_no_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $pre$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'tb_board_post' AND column_name = 'doc_no') THEN
        RAISE EXCEPTION 'tb_board_post.doc_no가 이미 있습니다. 중단합니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'tb_groupware_workspace_post' AND column_name = 'doc_no') THEN
        RAISE EXCEPTION 'tb_groupware_workspace_post.doc_no가 이미 있습니다. 중단합니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_board_post WHERE board_type_code NOT IN ('NOTICE', 'ARCHIVE')) THEN
        RAISE EXCEPTION 'tb_board_post에 NOTICE/ARCHIVE 외 종류가 있습니다. 접두어 규칙을 확인하세요.';
    END IF;
END
$pre$;

ALTER TABLE public.tb_board_post ADD COLUMN doc_no varchar(30);
ALTER TABLE public.tb_groupware_workspace_post ADD COLUMN doc_no varchar(30);
COMMENT ON COLUMN public.tb_board_post.doc_no IS '문서번호(NT-/AR-YYYYMMDD-NNNN). 한 번 부여하면 바꾸지 않는다';
COMMENT ON COLUMN public.tb_groupware_workspace_post.doc_no IS '문서번호(WS-YYYYMMDD-NNNN). 한 번 부여하면 바꾸지 않는다';

-- 기존 글 번호 채움
WITH ranked AS (
    SELECT post_id,
           CASE board_type_code WHEN 'NOTICE' THEN 'NT-' ELSE 'AR-' END AS prefix,
           created_at::date AS d,
           row_number() OVER (PARTITION BY tenant_id, board_type_code, created_at::date
                              ORDER BY created_at, post_id) AS rn
      FROM public.tb_board_post
)
UPDATE public.tb_board_post p
   SET doc_no = r.prefix || to_char(r.d, 'YYYYMMDD') || '-' || lpad(r.rn::text, 4, '0')
  FROM ranked r
 WHERE p.post_id = r.post_id;

WITH ranked AS (
    SELECT post_id,
           created_at::date AS d,
           row_number() OVER (PARTITION BY tenant_id, created_at::date
                              ORDER BY created_at, post_id) AS rn
      FROM public.tb_groupware_workspace_post
)
UPDATE public.tb_groupware_workspace_post p
   SET doc_no = 'WS-' || to_char(r.d, 'YYYYMMDD') || '-' || lpad(r.rn::text, 4, '0')
  FROM ranked r
 WHERE p.post_id = r.post_id;

-- 채번 순번 선반영(날짜별 최대 순번 = 그날 부여한 건수)
INSERT INTO public.tb_id_sequence (generator_key, scope_key_1, scope_key_2, last_issued_value)
SELECT CASE board_type_code WHEN 'NOTICE' THEN 'NOTICE_POST_NO' ELSE 'ARCHIVE_POST_NO' END,
       tenant_id::text, to_char(created_at::date, 'YYYYMMDD'), count(*)
  FROM public.tb_board_post
 GROUP BY board_type_code, tenant_id, created_at::date
ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE
   SET last_issued_value = GREATEST(public.tb_id_sequence.last_issued_value, EXCLUDED.last_issued_value),
       updated_at = CURRENT_TIMESTAMP;

INSERT INTO public.tb_id_sequence (generator_key, scope_key_1, scope_key_2, last_issued_value)
SELECT 'WORKSPACE_POST_NO', tenant_id::text, to_char(created_at::date, 'YYYYMMDD'), count(*)
  FROM public.tb_groupware_workspace_post
 GROUP BY tenant_id, created_at::date
ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE
   SET last_issued_value = GREATEST(public.tb_id_sequence.last_issued_value, EXCLUDED.last_issued_value),
       updated_at = CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX uq_board_post_doc_no ON public.tb_board_post (tenant_id, doc_no) WHERE doc_no IS NOT NULL;
CREATE UNIQUE INDEX uq_workspace_post_doc_no ON public.tb_groupware_workspace_post (tenant_id, doc_no) WHERE doc_no IS NOT NULL;

-- 사후 검증: 누락·중복이 있으면 전체 롤백
DO $post$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_board_post WHERE doc_no IS NULL)
       OR EXISTS (SELECT 1 FROM public.tb_groupware_workspace_post WHERE doc_no IS NULL) THEN
        RAISE EXCEPTION 'doc_no가 비어 있는 행이 있습니다.';
    END IF;
END
$post$;

COMMIT;
