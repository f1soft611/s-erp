-- 20261208_1830 재고관리 모듈 이관 롤백 (중앙 DB 전용)
-- 백업 테이블(tb_*_bak_20261208)에서 옛 메뉴·권한을 같은 menu_id로 복원하고, 즐겨찾기를 옛 메뉴로 되돌린 뒤
-- 새 STOCK 메뉴·모듈·공통 코드를 제거하고 STOCK_OPENING 변경이력 module_cd를 MATERIALS로 되돌린다.
-- 백업 테이블이 없으면 중단한다. 백업 테이블은 남겨 둔다(확인 후 수동 삭제).
-- 주의: 롤백 후에는 코드(ChangeDoc/CommentOwner, 프론트 라우팅)도 이전 버전이어야 한다.
BEGIN;

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
    IF to_regclass('public.tb_menu_bak_20261208') IS NULL THEN
        RAISE EXCEPTION '백업 테이블 tb_menu_bak_20261208 이 없어 롤백할 수 없습니다';
    END IF;
END
$guard$;

CREATE TEMP TABLE tmp_stock_menu_map (
    old_code varchar(100) PRIMARY KEY,
    new_code varchar(100) NOT NULL
) ON COMMIT DROP;
INSERT INTO tmp_stock_menu_map (old_code, new_code) VALUES
    ('MATERIALS_STOCK',                'STOCK_MANAGE'),
    ('MATERIALS_STOCK_OPENING_CREATE', 'STOCK_OPENING_CREATE'),
    ('MATERIALS_STOCK_OPENING_STATUS', 'STOCK_OPENING_STATUS'),
    ('MATERIALS_STOCK_STATUS',         'STOCK_STATUS'),
    ('MATERIALS_STOCK_CLOSING',        'STOCK_CLOSING');

-- 옛 메뉴 복원(같은 menu_id, 부모 FK는 문장 끝에서 검사된다)
INSERT INTO public.tb_menu SELECT b.* FROM public.tb_menu_bak_20261208 b ON CONFLICT (menu_id) DO NOTHING;
INSERT INTO public.tb_role_menu_permission SELECT p.* FROM public.tb_role_menu_permission_bak_20261208 p ON CONFLICT DO NOTHING;
INSERT INTO public.tb_menu_permission SELECT p.* FROM public.tb_menu_permission_bak_20261208 p ON CONFLICT DO NOTHING;

-- 즐겨찾기를 옛 메뉴로 되돌린다
UPDATE public.tb_user_menu_favorite f
   SET menu_id = om.menu_id
  FROM public.tb_menu nm
  JOIN tmp_stock_menu_map x ON x.new_code = nm.menu_code
  JOIN public.tb_menu om ON om.tenant_id = nm.tenant_id AND om.menu_code = x.old_code
 WHERE f.menu_id = nm.menu_id
   AND NOT EXISTS (SELECT 1 FROM public.tb_user_menu_favorite d
                    WHERE d.tenant_id = f.tenant_id AND d.user_id = f.user_id AND d.menu_id = om.menu_id);

-- 새 메뉴 제거(권한은 cascade), 모듈 제거(남은 메뉴가 없을 때만)
DELETE FROM public.tb_menu m USING tmp_stock_menu_map x WHERE m.menu_code = x.new_code AND x.new_code <> 'STOCK_MANAGE';
DELETE FROM public.tb_menu WHERE menu_code = 'STOCK_MANAGE';
DELETE FROM public.tb_module sm
 WHERE sm.module_code = 'STOCK'
   AND NOT EXISTS (SELECT 1 FROM public.tb_menu m WHERE m.module_id = sm.module_id);

-- 공통 코드: STOCK_OPENING 상위를 MATERIALS로, STOCK 항목 제거
UPDATE public.tb_common_code_item i
   SET parent_item_id = m.common_code_item_id
  FROM public.tb_common_code_group dg
  JOIN public.tb_common_code_group mg ON mg.group_code = 'CHANGE_MODULE' AND mg.tenant_id = dg.tenant_id
  JOIN public.tb_common_code_item m ON m.group_id = mg.common_code_group_id AND m.item_code = 'MATERIALS'
 WHERE dg.group_code = 'CHANGE_DOC_TYPE'
   AND i.group_id = dg.common_code_group_id
   AND i.item_code = 'STOCK_OPENING';

DELETE FROM public.tb_common_code_item i
 USING public.tb_common_code_group mg
 WHERE mg.group_code = 'CHANGE_MODULE' AND i.group_id = mg.common_code_group_id AND i.item_code = 'STOCK';

-- 변경이력 module_cd 원복
UPDATE public.tb_system_change_history
   SET module_cd = 'MATERIALS'
 WHERE doc_type = 'STOCK_OPENING' AND module_cd = 'STOCK';

COMMIT;
