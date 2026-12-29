-- 덤프한 설정 데이터를 올린 임시 DB에서 V2 SQL을 만들어 출력한다(psql -At).
-- ID 대신 코드값으로 연결하고 tenant_id 는 (SELECT tenant_id FROM public.tb_tenant)로 채운다.
SET client_encoding = 'UTF8';

-- 테넌트에 넣지 않는 메뉴: 플랫폼 관리(ST_PLATFORM)와 그 하위
CREATE TEMP TABLE kept_menu AS
WITH RECURSIVE excluded AS (
    SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ST_PLATFORM'
    UNION ALL
    SELECT m.menu_id FROM public.tb_menu m JOIN excluded e ON m.parent_menu_id = e.menu_id
)
SELECT * FROM public.tb_menu WHERE menu_id NOT IN (SELECT menu_id FROM excluded);

-- 공통코드는 사용 중(use_at='Y')인 것만. 상위가 빠지면 하위도 뺀다.
CREATE TEMP TABLE kept_group AS
WITH RECURSIVE g AS (
    SELECT * FROM public.tb_common_code_group WHERE parent_group_id IS NULL AND use_at = 'Y'
    UNION ALL
    SELECT c.* FROM public.tb_common_code_group c JOIN g ON c.parent_group_id = g.common_code_group_id WHERE c.use_at = 'Y'
)
SELECT * FROM g;
CREATE TEMP TABLE kept_item AS
WITH RECURSIVE i AS (
    SELECT * FROM public.tb_common_code_item WHERE parent_item_id IS NULL AND use_at = 'Y'
       AND group_id IN (SELECT common_code_group_id FROM kept_group)
    UNION ALL
    SELECT c.* FROM public.tb_common_code_item c JOIN i ON c.parent_item_id = i.common_code_item_id
     WHERE c.use_at = 'Y' AND c.group_id IN (SELECT common_code_group_id FROM kept_group)
)
SELECT * FROM i;

-- 역할별 부여할 (메뉴, 권한). 관리자 두 역할의 '모든 권한' = 메뉴에 등록된 권한 ∪ 어느 역할이든 받은 권한 ∪ 기본 4종
CREATE TEMP TABLE all_grant AS
SELECT menu_id, permission_id FROM public.tb_menu_permission
UNION SELECT menu_id, permission_id FROM public.tb_role_menu_permission
UNION SELECT m.menu_id, p.permission_id FROM kept_menu m CROSS JOIN public.tb_permission p
       WHERE p.permission_code IN ('READ', 'CREATE', 'UPDATE', 'DELETE');

CREATE TEMP TABLE role_grant AS
SELECT r.role_code, m.menu_code, p.permission_code
  FROM (VALUES ('PLATFORM_ADMIN'), ('ADMIN')) r(role_code)
  JOIN kept_menu m ON r.role_code = 'PLATFORM_ADMIN' OR m.platform_only_at <> 'Y'
  JOIN all_grant g ON g.menu_id = m.menu_id
  JOIN public.tb_permission p ON p.permission_id = g.permission_id
UNION
SELECT r.role_code, m.menu_code, p.permission_code
  FROM public.tb_role r
  JOIN public.tb_role_menu_permission g ON g.role_id = r.role_id
  JOIN kept_menu m ON m.menu_id = g.menu_id AND m.platform_only_at <> 'Y'
  JOIN public.tb_permission p ON p.permission_id = g.permission_id
  JOIN public.tb_module d ON d.module_id = m.module_id AND d.module_code = 'GROUPWARE'
 WHERE r.role_code = 'DEFAULT_USER';

\echo '-- 테넌트 DB 기초 데이터(사양 20261229_009). scripts/build-tenant-seed.sh 로 만든다. 직접 고치지 않는다.'
\echo '-- 선행: V1 적용 후 tb_tenant 1건.'
\echo ''
\echo '-- 권한'
SELECT format('INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES (%L, %L, %s, %L, %L);',
              permission_code, permission_nm, sort_order, use_at, platform_only_at)
  FROM public.tb_permission ORDER BY sort_order, permission_code;

\echo ''
\echo '-- 모듈'
SELECT format('INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), %L, %L, %L, %L, %s, %L, %L);',
              module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at)
  FROM public.tb_module ORDER BY sort_order, module_code;

\echo ''
\echo '-- 메뉴'
SELECT format('INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = %L), %L, %L, %L, %L, %s, %L, %L, %L);',
              d.module_code, m.menu_code, m.menu_nm, m.menu_url, m.icon_nm, m.sort_order, m.use_at, m.menu_dc, m.platform_only_at)
  FROM kept_menu m JOIN public.tb_module d ON d.module_id = m.module_id ORDER BY m.menu_code;
SELECT format('UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = %L) WHERE menu_code = %L;',
              p.menu_code, m.menu_code)
  FROM kept_menu m JOIN kept_menu p ON p.menu_id = m.parent_menu_id ORDER BY m.menu_code;

\echo ''
\echo '-- 메뉴별 권한'
SELECT format('INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = %L AND p.permission_code = %L;',
              m.menu_code, p.permission_code)
  FROM public.tb_menu_permission g JOIN kept_menu m ON m.menu_id = g.menu_id JOIN public.tb_permission p ON p.permission_id = g.permission_id
 ORDER BY m.menu_code, p.permission_code;

\echo ''
\echo '-- 게시판 종류'
SELECT format('INSERT INTO public.tb_board_type (board_type_code, board_name, menu_id, board_kind, read_auth_level, write_auth_level, file_upload_yn, use_yn, sort_order) VALUES (%L, %L, (SELECT menu_id FROM public.tb_menu WHERE menu_code = %L), %L, %L, %L, %L, %L, %s);',
              b.board_type_code, b.board_name, m.menu_code, b.board_kind, b.read_auth_level, b.write_auth_level, b.file_upload_yn, b.use_yn, b.sort_order)
  FROM public.tb_board_type b JOIN kept_menu m ON m.menu_id = b.menu_id ORDER BY b.board_type_code;

\echo ''
\echo '-- 역할'
SELECT format('INSERT INTO public.tb_role (tenant_id, role_code, role_nm, role_dc, use_at, is_system_role) VALUES ((SELECT tenant_id FROM public.tb_tenant), %L, %L, %L, %L, %L);',
              role_code, role_nm, role_dc, use_at, is_system_role)
  FROM public.tb_role WHERE role_code IN ('PLATFORM_ADMIN', 'ADMIN', 'DEFAULT_USER') ORDER BY role_code;

\echo ''
\echo '-- 역할별 메뉴 권한'
SELECT 'INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)' || E'\n'
    || 'SELECT r.role_id, m.menu_id, p.permission_id FROM (VALUES' || E'\n'
    || string_agg(format('    (%L, %L, %L)', role_code, menu_code, permission_code), E',\n' ORDER BY role_code, menu_code, permission_code) || E'\n'
    || ') v(role_code, menu_code, permission_code)' || E'\n'
    || 'JOIN public.tb_role r ON r.role_code = v.role_code' || E'\n'
    || 'JOIN public.tb_menu m ON m.menu_code = v.menu_code' || E'\n'
    || 'JOIN public.tb_permission p ON p.permission_code = v.permission_code;'
  FROM role_grant;

\echo ''
\echo '-- 공통코드 그룹'
SELECT format('INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), %L, %L, %L, %s, %L, %L, %L);',
              group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn)
  FROM kept_group ORDER BY group_code;
SELECT format('UPDATE public.tb_common_code_group SET parent_group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = %L) WHERE group_code = %L;',
              p.group_code, g.group_code)
  FROM kept_group g JOIN kept_group p ON p.common_code_group_id = g.parent_group_id ORDER BY g.group_code;

\echo ''
\echo '-- 공통코드 항목'
SELECT format('INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = %L), %L, %L, %L, %s, %L, %L);',
              g.group_code, i.item_code, i.item_nm, i.item_dc, i.sort_order, i.use_at, i.item_nm_abbr)
  FROM kept_item i JOIN kept_group g ON g.common_code_group_id = i.group_id
 ORDER BY g.group_code, i.item_code;
SELECT format('UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = %L AND i.item_code = %L) WHERE item_code = %L AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = %L);',
              pg.group_code, p.item_code, i.item_code, g.group_code)
  FROM kept_item i
  JOIN kept_group g ON g.common_code_group_id = i.group_id
  JOIN kept_item p ON p.common_code_item_id = i.parent_item_id
  JOIN kept_group pg ON pg.common_code_group_id = p.group_id
 ORDER BY g.group_code, i.item_code;

\echo ''
\echo '-- 시스템 정책'
SELECT format('INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), %L, %L, %L, %L, %L, %L, %L, %L, %L, %L, 1, %L, %L);',
              policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, system_policy_at, platform_only_at)
  FROM public.tb_system_policy ORDER BY policy_code;

\echo ''
\echo '-- 거래처 시스템 분류: 코드가 system_code 로 찾고 화면에서는 만들 수 없어 고정으로 넣는다.'
SELECT format('INSERT INTO public.tb_cls_partner (tenant_id, partner_cls_nm, partner_cls_lvl, sort_seq, use_at, system_code, created_by) VALUES ((SELECT tenant_id FROM public.tb_tenant), %L, 1, %s, %L, %L, %L);', nm, seq, 'Y', code, 'SYSTEM')
  FROM (VALUES ('본사', 'HQ', 10), ('지사', 'BRANCH', 20), ('매입처', 'PURCHASE', 30), ('매출처', 'SALES', 40), ('매입/매출', 'BOTH', 50)) AS v(nm, code, seq)
 ORDER BY seq;

\echo ''
\echo '-- 코드 채번 시작값'
SELECT format('INSERT INTO public.ids (table_name, next_id) VALUES (%L, 1);', table_name) FROM public.ids ORDER BY table_name;
