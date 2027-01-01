-- 20270101_1300 Works 업무 표 → 방 이전 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_works_* 읽기, tb_groupware_workspace_* 추가, tb_groupware_works_migration_dt(신규)
-- 영향 범위: 업무 표가 방으로 바뀌고 옛 표는 숨김(데이터 보관). 행 변경 이력·기존 업무 표 알림 연결은 옮기지 않는다.
-- 선행: 20270101_1200
-- rollback: db/migrations/20270101_1300_move_works_apps_to_rooms_rollback.sql
-- tenant: 불필요 — 중앙 DB에 있는 기존 업무 표 데이터의 1회 이전이다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

-- 옮기는 동안 업무 표를 고칠 수 없게 한다(조회는 된다).
LOCK TABLE public.tb_groupware_works_app_hd, public.tb_groupware_works_column_dt,
    public.tb_groupware_works_group_dt, public.tb_groupware_works_member_dt,
    public.tb_groupware_works_row_dt IN SHARE ROW EXCLUSIVE MODE;

DO $check$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_groupware_works_column_dt c
                 JOIN public.tb_groupware_works_app_hd a ON a.tenant_id = c.tenant_id AND a.app_id = c.app_id
                WHERE a.deleted_yn = 'N' AND c.deleted_yn = 'N'
                  AND btrim(c.column_nm) IN ('제목', '상태', '작성자', '작성일시')) THEN
        RAISE EXCEPTION '방의 기본 항목 이름(제목·상태·작성자·작성일시)과 같은 컬럼이 있습니다. 컬럼 이름을 바꾼 뒤 다시 실행하세요.';
    END IF;
END
$check$;

-- 옛 번호 → 새 번호. 두 번 실행하면 이 테이블 생성에서 멈춘다. 롤백과 대조에 쓴다.
CREATE TABLE public.tb_groupware_works_migration_dt (
    kind VARCHAR(10) NOT NULL,
    old_id BIGINT NOT NULL,
    new_id BIGINT NOT NULL,
    tenant_id BIGINT NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_gw_works_migration PRIMARY KEY (kind, old_id),
    CONSTRAINT ck_gw_works_migration_kind CHECK (kind IN ('APP', 'COLUMN', 'GROUP', 'ROW'))
);
COMMENT ON TABLE public.tb_groupware_works_migration_dt IS 'Works 업무 표를 방으로 옮긴 번호 대응(2027-01-01)';

INSERT INTO public.tb_groupware_works_migration_dt (kind, old_id, new_id, tenant_id)
SELECT 'APP', a.app_id, nextval(pg_get_serial_sequence('public.tb_groupware_workspace_room', 'room_id')::regclass), a.tenant_id
  FROM public.tb_groupware_works_app_hd a
 WHERE a.deleted_yn = 'N'
 ORDER BY a.app_id;

INSERT INTO public.tb_groupware_works_migration_dt (kind, old_id, new_id, tenant_id)
SELECT 'COLUMN', c.column_id, nextval(pg_get_serial_sequence('public.tb_groupware_workspace_field_dt', 'field_id')::regclass), c.tenant_id
  FROM public.tb_groupware_works_column_dt c
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = c.app_id
 WHERE c.deleted_yn = 'N'
 ORDER BY c.app_id, c.sort_order, c.column_id;

INSERT INTO public.tb_groupware_works_migration_dt (kind, old_id, new_id, tenant_id)
SELECT 'GROUP', g.group_id, nextval(pg_get_serial_sequence('public.tb_groupware_workspace_group', 'group_id')::regclass), g.tenant_id
  FROM public.tb_groupware_works_group_dt g
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = g.app_id
 ORDER BY g.app_id, g.sort_order, g.group_id;

INSERT INTO public.tb_groupware_works_migration_dt (kind, old_id, new_id, tenant_id)
SELECT 'ROW', r.row_id, nextval(pg_get_serial_sequence('public.tb_groupware_workspace_post', 'post_id')::regclass), r.tenant_id
  FROM public.tb_groupware_works_row_dt r
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = r.app_id
 WHERE r.deleted_yn = 'N'
 ORDER BY r.created_at, r.row_id;

-- 1) 방. 같은 이름의 방이 있으면 '(업무)' 를 붙인다.
INSERT INTO public.tb_groupware_workspace_room (
    room_id, tenant_id, room_nm, default_view, notify_yn,
    created_by, created_by_name, last_modified_by, last_modified_by_name, created_at, updated_at)
SELECT am.new_id, a.tenant_id,
       CASE WHEN EXISTS (SELECT 1 FROM public.tb_groupware_workspace_room x
                          WHERE x.tenant_id = a.tenant_id AND x.room_nm = a.app_nm AND x.deleted_yn = 'N')
            THEN left(a.app_nm, 95) || ' (업무)' ELSE a.app_nm END,
       'grid', COALESCE(a.notify_yn, 'N'),
       a.created_by, a.created_by_name, a.last_modified_by, a.last_modified_by_name, a.created_at, a.updated_at
  FROM public.tb_groupware_works_app_hd a
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = a.app_id;

-- 2) 컬럼 → 항목. 선택지 번호는 그대로라 값이 맞는다.
INSERT INTO public.tb_groupware_workspace_field_dt (
    field_id, tenant_id, room_id, field_nm, field_type, required_yn, bulk_edit_yn, options_json,
    auto_from_field_id, sort_order, created_by, last_modified_by, created_at, updated_at)
SELECT cm.new_id, c.tenant_id, am.new_id, c.column_nm, c.column_type, c.required_yn, c.bulk_edit_yn, COALESCE(c.options_json, '[]'::jsonb),
       fm.new_id, c.sort_order, c.created_by, c.last_modified_by, c.created_at, c.updated_at
  FROM public.tb_groupware_works_column_dt c
  JOIN public.tb_groupware_works_migration_dt cm ON cm.kind = 'COLUMN' AND cm.old_id = c.column_id
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = c.app_id
  LEFT JOIN public.tb_groupware_works_migration_dt fm ON fm.kind = 'COLUMN' AND fm.old_id = c.auto_from_column_id;

-- 알림 대상 컬럼은 방의 담당자 항목이 된다.
UPDATE public.tb_groupware_workspace_room r
   SET assignee_field_id = cm.new_id
  FROM public.tb_groupware_works_app_hd a
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = a.app_id
  JOIN public.tb_groupware_works_migration_dt cm ON cm.kind = 'COLUMN' AND cm.old_id = a.notify_user_column_id
 WHERE r.room_id = am.new_id;

-- 3) 권한 그룹·구성원
INSERT INTO public.tb_groupware_workspace_group (
    group_id, tenant_id, room_id, group_nm, access_level, sort_order, created_by, created_at)
SELECT gm.new_id, g.tenant_id, am.new_id, g.group_nm, g.access_level, g.sort_order, g.created_by, g.created_at
  FROM public.tb_groupware_works_group_dt g
  JOIN public.tb_groupware_works_migration_dt gm ON gm.kind = 'GROUP' AND gm.old_id = g.group_id
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = g.app_id;

INSERT INTO public.tb_groupware_workspace_member (tenant_id, group_id, member_type, user_id, department_id, created_at)
SELECT m.tenant_id, gm.new_id, m.member_type, m.user_id, m.department_id, m.created_at
  FROM public.tb_groupware_works_member_dt m
  JOIN public.tb_groupware_works_migration_dt gm ON gm.kind = 'GROUP' AND gm.old_id = m.group_id;

-- 4) 행 → 글. 제목은 첫 글자 컬럼 값, 없으면 '업무 N'. 문서번호는 오늘 날짜로 새로 받는다.
WITH source AS (
    SELECT r.*, am.new_id AS room_id, pm.new_id AS post_id,
           row_number() OVER (PARTITION BY r.app_id ORDER BY r.created_at, r.row_id) AS app_no,
           row_number() OVER (PARTITION BY r.tenant_id ORDER BY r.created_at, r.row_id) AS tenant_no,
           count(*) OVER (PARTITION BY r.tenant_id) AS tenant_count,
           (SELECT NULLIF(btrim(r.values_json ->> ('c' || c.column_id)), '')
              FROM public.tb_groupware_works_column_dt c
             WHERE c.tenant_id = r.tenant_id AND c.app_id = r.app_id AND c.deleted_yn = 'N' AND c.column_type = 'TEXT'
             ORDER BY c.sort_order, c.column_id LIMIT 1) AS text_title
      FROM public.tb_groupware_works_row_dt r
      JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = r.app_id
      JOIN public.tb_groupware_works_migration_dt pm ON pm.kind = 'ROW' AND pm.old_id = r.row_id
),
issued AS (
    INSERT INTO public.tb_id_sequence (generator_key, scope_key_1, scope_key_2, last_issued_value, created_at, updated_at)
    SELECT 'WORKSPACE_POST_NO', tenant_id::text, to_char(CURRENT_DATE, 'YYYYMMDD'), count(*),
           CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      FROM source
     GROUP BY tenant_id
    ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE
       SET last_issued_value = tb_id_sequence.last_issued_value + EXCLUDED.last_issued_value,
           updated_at = CURRENT_TIMESTAMP
    RETURNING scope_key_1, scope_key_2, last_issued_value
),
numbered AS (
    SELECT s.*, i.scope_key_2 AS issue_date, i.last_issued_value - s.tenant_count + s.tenant_no AS doc_seq
      FROM source s
      JOIN issued i ON i.scope_key_1 = s.tenant_id::text
)
INSERT INTO public.tb_groupware_workspace_post (
    post_id, tenant_id, room_id, title, writer_id, writer_name, last_modified_by, last_modified_by_name,
    created_at, updated_at, doc_no, values_json)
SELECT n.post_id, n.tenant_id, n.room_id, left(COALESCE(n.text_title, '업무 ' || n.app_no), 200),
       n.created_by, n.created_by_name, n.last_modified_by, n.last_modified_by_name, n.created_at, n.updated_at,
       'WS-' || n.issue_date || '-' || lpad(n.doc_seq::text, GREATEST(4, length(n.doc_seq::text)), '0'),
       (SELECT COALESCE(jsonb_object_agg('f' || cm.new_id, kv.value), '{}'::jsonb)
          FROM jsonb_each(n.values_json) kv
          JOIN public.tb_groupware_works_migration_dt cm ON cm.kind = 'COLUMN' AND kv.key = 'c' || cm.old_id)
  FROM numbered n;

-- 5) 내 차트 설정과 관심 표시
INSERT INTO public.tb_groupware_workspace_chart_dt (tenant_id, room_id, user_id, charts_json, updated_at)
SELECT ch.tenant_id, am.new_id, ch.user_id,
       (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'groupColumnId', gc.new_id, 'measure', x.item -> 'measure',
                   'sumColumnId', sc.new_id, 'type', x.item -> 'type') ORDER BY x.ord), '[]'::jsonb)
          FROM jsonb_array_elements(ch.charts_json) WITH ORDINALITY AS x(item, ord)
          JOIN public.tb_groupware_works_migration_dt gc
            ON gc.kind = 'COLUMN' AND gc.old_id::text = x.item ->> 'groupColumnId'
          LEFT JOIN public.tb_groupware_works_migration_dt sc
            ON sc.kind = 'COLUMN' AND sc.old_id::text = x.item ->> 'sumColumnId'),
       ch.updated_at
  FROM public.tb_groupware_works_chart_dt ch
  JOIN public.tb_groupware_works_migration_dt am ON am.kind = 'APP' AND am.old_id = ch.app_id;

UPDATE public.tb_groupware_workspace_favorite_dt f
   SET target_type = 'ROOM', target_id = am.new_id
  FROM public.tb_groupware_works_migration_dt am
 WHERE f.target_type = 'APP' AND am.kind = 'APP' AND f.target_id = am.old_id;

-- 6) 옮긴 업무 표는 목록에서 숨긴다. 데이터는 지우지 않는다.
UPDATE public.tb_groupware_works_app_hd a
   SET deleted_yn = 'Y'
  FROM public.tb_groupware_works_migration_dt am
 WHERE am.kind = 'APP' AND am.old_id = a.app_id;

-- 7) 대조. 하나라도 다르면 전체를 되돌린다.
DO $verify$
DECLARE
    apps BIGINT; rooms BIGINT; columns_n BIGINT; fields BIGINT; groups_n BIGINT; room_groups BIGINT;
    members BIGINT; room_members BIGINT; rows_n BIGINT; posts BIGINT; lost BIGINT;
BEGIN
    SELECT count(*) INTO apps FROM public.tb_groupware_works_migration_dt WHERE kind = 'APP';
    SELECT count(*) INTO rooms FROM public.tb_groupware_workspace_room r
      JOIN public.tb_groupware_works_migration_dt m ON m.kind = 'APP' AND m.new_id = r.room_id;
    SELECT count(*) INTO columns_n FROM public.tb_groupware_works_migration_dt WHERE kind = 'COLUMN';
    SELECT count(*) INTO fields FROM public.tb_groupware_workspace_field_dt f
      JOIN public.tb_groupware_works_migration_dt m ON m.kind = 'COLUMN' AND m.new_id = f.field_id;
    SELECT count(*) INTO groups_n FROM public.tb_groupware_works_migration_dt WHERE kind = 'GROUP';
    SELECT count(*) INTO room_groups FROM public.tb_groupware_workspace_group g
      JOIN public.tb_groupware_works_migration_dt m ON m.kind = 'GROUP' AND m.new_id = g.group_id;
    SELECT count(*) INTO members FROM public.tb_groupware_works_member_dt x
      JOIN public.tb_groupware_works_migration_dt m ON m.kind = 'GROUP' AND m.old_id = x.group_id;
    SELECT count(*) INTO room_members FROM public.tb_groupware_workspace_member x
      JOIN public.tb_groupware_works_migration_dt m ON m.kind = 'GROUP' AND m.new_id = x.group_id;
    SELECT count(*) INTO rows_n FROM public.tb_groupware_works_row_dt r
      JOIN public.tb_groupware_works_migration_dt m ON m.kind = 'APP' AND m.old_id = r.app_id
     WHERE r.deleted_yn = 'N';
    SELECT count(*) INTO posts FROM public.tb_groupware_workspace_post p
      JOIN public.tb_groupware_works_migration_dt m ON m.kind = 'ROW' AND m.new_id = p.post_id;
    -- 살아 있는 컬럼의 값이 하나라도 빠졌는지 본다.
    SELECT count(*) INTO lost
      FROM public.tb_groupware_works_migration_dt pm
      JOIN public.tb_groupware_works_row_dt r ON pm.kind = 'ROW' AND r.row_id = pm.old_id
      JOIN public.tb_groupware_workspace_post p ON p.post_id = pm.new_id
     CROSS JOIN LATERAL jsonb_each(r.values_json) kv
      JOIN public.tb_groupware_works_migration_dt cm ON cm.kind = 'COLUMN' AND kv.key = 'c' || cm.old_id
     WHERE p.values_json -> ('f' || cm.new_id) IS DISTINCT FROM kv.value;

    IF apps <> rooms OR columns_n <> fields OR groups_n <> room_groups OR members <> room_members
       OR rows_n <> posts OR lost <> 0 THEN
        RAISE EXCEPTION '대조 불일치: 표 %/방 %, 컬럼 %/항목 %, 그룹 %/%, 구성원 %/%, 행 %/글 %, 빠진 값 %',
            apps, rooms, columns_n, fields, groups_n, room_groups, members, room_members, rows_n, posts, lost;
    END IF;
    RAISE NOTICE '이전 완료: 표 % → 방 %, 항목 %, 그룹 %, 구성원 %, 행 % → 글 %',
        apps, rooms, fields, room_groups, room_members, rows_n, posts;
END
$verify$;

COMMIT;
