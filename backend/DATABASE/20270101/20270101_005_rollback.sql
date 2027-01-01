-- 20270101_1300_move_works_apps_to_rooms 롤백: 옮긴 방·글을 지우고 업무 표를 다시 보인다. 옮긴 글에 단 댓글·첨부 행은 남는다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DO $check$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_groupware_workspace_post p
                 JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.new_id = p.room_id
                WHERE NOT EXISTS (SELECT 1 FROM public.tb_groupware_works_migration_dt pm
                                   WHERE pm.kind = 'ROW' AND pm.new_id = p.post_id)) THEN
        RAISE EXCEPTION '이전 뒤에 새로 쓴 글이 있어 자동으로 되돌리지 않습니다. 글을 어떻게 할지 먼저 정해 주세요.';
    END IF;
END
$check$;

UPDATE public.tb_groupware_works_app_hd a SET deleted_yn = 'N'
  FROM public.tb_groupware_works_migration_dt am WHERE am.kind = 'APP' AND am.old_id = a.app_id;
UPDATE public.tb_groupware_workspace_favorite_dt f SET target_type = 'APP', target_id = am.old_id
  FROM public.tb_groupware_works_migration_dt am
 WHERE f.target_type = 'ROOM' AND am.kind = 'APP' AND f.target_id = am.new_id;

DELETE FROM public.tb_groupware_workspace_post p USING public.tb_groupware_works_migration_dt m
 WHERE m.kind = 'ROW' AND m.new_id = p.post_id;
DELETE FROM public.tb_groupware_workspace_column c USING public.tb_groupware_works_migration_dt m
 WHERE m.kind = 'APP' AND m.new_id = c.room_id;
DELETE FROM public.tb_groupware_workspace_field_dt f USING public.tb_groupware_works_migration_dt m
 WHERE m.kind = 'APP' AND m.new_id = f.room_id;
DELETE FROM public.tb_groupware_workspace_group g USING public.tb_groupware_works_migration_dt m
 WHERE m.kind = 'APP' AND m.new_id = g.room_id;
-- 차트 설정·방 알림은 방을 지우면 함께 지워진다.
DELETE FROM public.tb_groupware_workspace_room r USING public.tb_groupware_works_migration_dt m
 WHERE m.kind = 'APP' AND m.new_id = r.room_id;
DROP TABLE public.tb_groupware_works_migration_dt;

COMMIT;
