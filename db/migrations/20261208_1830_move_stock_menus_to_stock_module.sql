-- 20261208_1830 재고관리 모듈(STOCK) 신설과 재고 메뉴 이관 (중앙 DB, 오너 적용)
-- 목적: 구매자재(MATERIALS) 아래 재고관리 그룹·화면 4개를 새 모듈 STOCK(재고관리) 아래 새 메뉴로 옮긴다.
--   1) tb_module에 STOCK 추가  2) 새 메뉴 5행(그룹 + 화면 4) 생성  3) 옛 메뉴의 역할 권한 복제  4) 즐겨찾기 이관
--   5) 옛 메뉴 5행 삭제  6) 변경이력 공통 코드 STOCK 추가·STOCK_OPENING 상위 변경  7) 기존 STOCK_OPENING 변경이력 module_cd 변경
-- 대상: tb_module, tb_menu, tb_role_menu_permission, tb_menu_permission, tb_user_menu_favorite,
--       tb_common_code_item(CHANGE_MODULE·CHANGE_DOC_TYPE), tb_system_change_history(module_cd 값만). 스키마 변경 없음.
-- 신규 백업 테이블: tb_menu_bak_20261208, tb_role_menu_permission_bak_20261208, tb_menu_permission_bak_20261208(롤백용, 운영 확인 후 삭제 가능)
-- 영향 범위(개발 DB 사전 조사): 옛 메뉴 5행, 역할 권한 44행, 메뉴 권한 0행, 옛 메뉴 즐겨찾기 0건, STOCK_OPENING 변경이력 2행(MATERIALS).
-- 주의: 7)은 "추가만 한다"인 변경이력의 분류값(module_cd)만 바꾸는 일회성 예외다(조회가 module_cd 조건이라 바꾸지 않으면 옛 이력이 안 보임).
-- 코드와 함께 반영해야 한다(새 URL/API/ChangeDoc 경로). 재실행해도 안전하다(이미 이관됐으면 변경 0건).
-- 선행: 20261205_1101, 20261205_1400, 20261207_1501(옛 재고 메뉴), 20261202_010(CHANGE_MODULE).
-- rollback: db/migrations/20261208_1830_move_stock_menus_to_stock_module_rollback.sql
BEGIN;

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

-- 옛 코드 → 새 코드·URL 매핑(트랜잭션 안에서만 존재)
CREATE TEMP TABLE tmp_stock_menu_map (
    old_code varchar(100) PRIMARY KEY,
    new_code varchar(100) NOT NULL,
    new_url  varchar(255) NOT NULL
) ON COMMIT DROP;
INSERT INTO tmp_stock_menu_map (old_code, new_code, new_url) VALUES
    ('MATERIALS_STOCK',                'STOCK_MANAGE',         '/stock/stock'),
    ('MATERIALS_STOCK_OPENING_CREATE', 'STOCK_OPENING_CREATE', '/stock/opening-create'),
    ('MATERIALS_STOCK_OPENING_STATUS', 'STOCK_OPENING_STATUS', '/stock/opening-status'),
    ('MATERIALS_STOCK_STATUS',         'STOCK_STATUS',         '/stock/onhand-status'),
    ('MATERIALS_STOCK_CLOSING',        'STOCK_CLOSING',        '/stock/closing');

-- 사전 점검: 옛 메뉴가 5행 모두 있거나(최초 실행), 하나도 없고 백업이 있어야(재실행) 한다.
DO $preflight$
DECLARE
    v_old integer;
    v_bak integer;
BEGIN
    SELECT count(*) INTO v_old FROM public.tb_menu m JOIN tmp_stock_menu_map x ON x.old_code = m.menu_code;
    IF to_regclass('public.tb_menu_bak_20261208') IS NULL THEN
        v_bak := 0;
    ELSE
        EXECUTE 'SELECT count(*) FROM public.tb_menu_bak_20261208' INTO v_bak;
    END IF;
    IF NOT ((v_old > 0 AND v_old % 5 = 0) OR (v_old = 0 AND v_bak > 0)) THEN
        RAISE EXCEPTION '사전 점검 실패: 옛 재고 메뉴 % 행, 백업 % 행(테넌트당 5행 단위여야 함)', v_old, v_bak;
    END IF;
END
$preflight$;

-- 1) 백업(최초 실행에서만 채워진다)
CREATE TABLE IF NOT EXISTS public.tb_menu_bak_20261208 (LIKE public.tb_menu INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.tb_role_menu_permission_bak_20261208 (LIKE public.tb_role_menu_permission INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.tb_menu_permission_bak_20261208 (LIKE public.tb_menu_permission INCLUDING ALL);

INSERT INTO public.tb_menu_bak_20261208
SELECT m.* FROM public.tb_menu m JOIN tmp_stock_menu_map x ON x.old_code = m.menu_code
ON CONFLICT (menu_id) DO NOTHING;

INSERT INTO public.tb_role_menu_permission_bak_20261208
SELECT p.* FROM public.tb_role_menu_permission p
  JOIN public.tb_menu_bak_20261208 b ON b.menu_id = p.menu_id
ON CONFLICT DO NOTHING;

INSERT INTO public.tb_menu_permission_bak_20261208
SELECT p.* FROM public.tb_menu_permission p
  JOIN public.tb_menu_bak_20261208 b ON b.menu_id = p.menu_id
ON CONFLICT DO NOTHING;

-- 2) 모듈 STOCK(테넌트별). 아이콘은 화면 아이콘 목록에 있는 Inventory, 정렬은 기존 모듈과 겹치지 않는 7.
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at)
SELECT t.tenant_id, 'STOCK', '재고관리', 'Inventory', '/stock', 7, 'Y'
  FROM (SELECT DISTINCT tenant_id FROM public.tb_menu_bak_20261208) t
ON CONFLICT (tenant_id, module_code) DO NOTHING;

-- 3) 새 메뉴: 그룹 먼저, 화면은 새 그룹을 부모로. 아이콘·정렬·설명·사용 여부는 옛 행 값을 그대로 쓴다.
INSERT INTO public.tb_menu (tenant_id, module_id, parent_menu_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at)
SELECT b.tenant_id, sm.module_id, NULL, x.new_code, b.menu_nm, x.new_url, b.icon_nm, b.sort_order, b.use_at, b.menu_dc, b.platform_only_at
  FROM public.tb_menu_bak_20261208 b
  JOIN tmp_stock_menu_map x ON x.old_code = b.menu_code AND x.new_code = 'STOCK_MANAGE'
  JOIN public.tb_module sm ON sm.tenant_id = b.tenant_id AND sm.module_code = 'STOCK'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu (tenant_id, module_id, parent_menu_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at)
SELECT b.tenant_id, sm.module_id, g.menu_id, x.new_code, b.menu_nm, x.new_url, b.icon_nm, b.sort_order, b.use_at, b.menu_dc, b.platform_only_at
  FROM public.tb_menu_bak_20261208 b
  JOIN tmp_stock_menu_map x ON x.old_code = b.menu_code AND x.new_code <> 'STOCK_MANAGE'
  JOIN public.tb_module sm ON sm.tenant_id = b.tenant_id AND sm.module_code = 'STOCK'
  JOIN public.tb_menu g ON g.tenant_id = b.tenant_id AND g.menu_code = 'STOCK_MANAGE'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

-- 4) 권한 복제(백업의 옛 메뉴 기준)
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT p.role_id, nm.menu_id, p.permission_id
  FROM public.tb_role_menu_permission_bak_20261208 p
  JOIN public.tb_menu_bak_20261208 ob ON ob.menu_id = p.menu_id
  JOIN tmp_stock_menu_map x ON x.old_code = ob.menu_code
  JOIN public.tb_menu nm ON nm.tenant_id = ob.tenant_id AND nm.menu_code = x.new_code
ON CONFLICT DO NOTHING;

INSERT INTO public.tb_menu_permission (menu_id, permission_id)
SELECT nm.menu_id, p.permission_id
  FROM public.tb_menu_permission_bak_20261208 p
  JOIN public.tb_menu_bak_20261208 ob ON ob.menu_id = p.menu_id
  JOIN tmp_stock_menu_map x ON x.old_code = ob.menu_code
  JOIN public.tb_menu nm ON nm.tenant_id = ob.tenant_id AND nm.menu_code = x.new_code
ON CONFLICT DO NOTHING;

-- 5) 즐겨찾기 이관(옛 메뉴를 지우면 즐겨찾기가 cascade로 사라지므로 삭제 전에 옮긴다)
UPDATE public.tb_user_menu_favorite f
   SET menu_id = nm.menu_id
  FROM public.tb_menu om
  JOIN tmp_stock_menu_map x ON x.old_code = om.menu_code
  JOIN public.tb_menu nm ON nm.tenant_id = om.tenant_id AND nm.menu_code = x.new_code
 WHERE f.menu_id = om.menu_id
   AND NOT EXISTS (SELECT 1 FROM public.tb_user_menu_favorite d
                    WHERE d.tenant_id = f.tenant_id AND d.user_id = f.user_id AND d.menu_id = nm.menu_id);

-- 6) 사후 점검: 새 메뉴의 권한 행 수가 백업의 옛 권한 행 수와 같아야 하고, 옛 메뉴에 남은 즐겨찾기가 없어야 한다.
DO $postcheck$
DECLARE
    v_bak_perm integer;
    v_new_perm integer;
    v_left_fav integer;
    v_old_menus integer;
BEGIN
    -- 이미 이관된 뒤의 재실행이면 점검할 것이 없다(새 메뉴 권한은 그 사이 관리자가 바꿨을 수 있다).
    SELECT count(*) INTO v_old_menus
      FROM public.tb_menu m JOIN tmp_stock_menu_map x ON x.old_code = m.menu_code;
    IF v_old_menus = 0 THEN
        RETURN;
    END IF;
    SELECT count(*) INTO v_bak_perm FROM public.tb_role_menu_permission_bak_20261208;
    SELECT count(*) INTO v_new_perm
      FROM public.tb_role_menu_permission p
      JOIN public.tb_menu m ON m.menu_id = p.menu_id
      JOIN tmp_stock_menu_map x ON x.new_code = m.menu_code;
    IF v_new_perm <> v_bak_perm THEN
        RAISE EXCEPTION '사후 점검 실패: 새 메뉴 권한 % 행, 백업 권한 % 행', v_new_perm, v_bak_perm;
    END IF;
    SELECT count(*) INTO v_left_fav
      FROM public.tb_user_menu_favorite f
      JOIN public.tb_menu m ON m.menu_id = f.menu_id
      JOIN tmp_stock_menu_map x ON x.old_code = m.menu_code;
    IF v_left_fav <> 0 THEN
        RAISE EXCEPTION '사후 점검 실패: 옛 메뉴에 즐겨찾기 % 건이 남아 있음', v_left_fav;
    END IF;
END
$postcheck$;

-- 7) 옛 메뉴 삭제(권한 행은 menu_id FK cascade로 함께 삭제된다. 위 점검으로 새 메뉴에 복제된 것을 확인함)
DELETE FROM public.tb_menu m USING tmp_stock_menu_map x
 WHERE m.menu_code = x.old_code AND x.old_code <> 'MATERIALS_STOCK';
DELETE FROM public.tb_menu WHERE menu_code = 'MATERIALS_STOCK';

-- 8) 변경이력 공통 코드: CHANGE_MODULE에 STOCK(재고관리, 정렬 25) 추가, CHANGE_DOC_TYPE.STOCK_OPENING 상위를 STOCK으로
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT mg.tenant_id, mg.common_code_group_id, 'STOCK', '재고관리', '', 25, 'Y'
  FROM public.tb_common_code_group mg
 WHERE mg.group_code = 'CHANGE_MODULE'
ON CONFLICT (group_id, item_code) DO NOTHING;

UPDATE public.tb_common_code_item i
   SET parent_item_id = m.common_code_item_id
  FROM public.tb_common_code_group dg
  JOIN public.tb_common_code_group mg ON mg.group_code = 'CHANGE_MODULE' AND mg.tenant_id = dg.tenant_id
  JOIN public.tb_common_code_item m ON m.group_id = mg.common_code_group_id AND m.item_code = 'STOCK'
 WHERE dg.group_code = 'CHANGE_DOC_TYPE'
   AND i.group_id = dg.common_code_group_id
   AND i.item_code = 'STOCK_OPENING'
   AND i.parent_item_id IS DISTINCT FROM m.common_code_item_id;

-- 9) 기존 기초재고 변경이력의 모듈 코드(분류값만 변경, 이력 내용은 그대로)
UPDATE public.tb_system_change_history
   SET module_cd = 'STOCK'
 WHERE doc_type = 'STOCK_OPENING' AND module_cd = 'MATERIALS';

COMMIT;

-- 확인(읽기 전용)
-- SELECT menu_code, menu_nm, menu_url, sort_order, module_id FROM tb_menu WHERE menu_code LIKE 'STOCK\_%' OR menu_code = 'STOCK_MANAGE' ORDER BY parent_menu_id NULLS FIRST, sort_order;
-- SELECT count(*) FROM tb_menu WHERE menu_code LIKE 'MATERIALS\_STOCK%';   -- 0
-- SELECT count(*) FROM tb_role_menu_permission p JOIN tb_menu m ON m.menu_id = p.menu_id WHERE m.menu_code LIKE 'STOCK\_%';   -- 44
