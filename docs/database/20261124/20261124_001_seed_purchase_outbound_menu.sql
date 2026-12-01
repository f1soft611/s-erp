-- 20261124_001 구매자재 출고 메뉴·권한 seed
-- 1) 상위 메뉴 MATERIALS_OUTBOUND(출고관리)와 하위 3개를 모든 테넌트에 추가한다(입고관리 MATERIALS_RECEIPT 기준 복제).
-- 2) 권한은 비슷한 기존 메뉴의 역할·권한을 복제한다.
--    출고관리 <- 입고관리, 출고의뢰등록·출고등록 <- 구매요청등록, 출고의뢰별출고현황 <- 구매요청현황
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 테이블 생성(20261124_001_create_purchase_outbound.sql)과 화면 코드 반영 후 실행한다.
BEGIN;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT p.tenant_id, p.module_id, NULL, 'MATERIALS_OUTBOUND', '출고관리',
       '/materials/outbound', p.icon_nm, 40, p.use_at,
       '출고의뢰와 출고를 등록하고 현황을 조회합니다.'
  FROM public.tb_menu p
 WHERE p.menu_code = 'MATERIALS_RECEIPT'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT g.tenant_id, g.module_id, g.menu_id, v.menu_code, v.menu_nm,
       v.menu_url, g.icon_nm, v.sort_order, g.use_at, v.menu_dc
  FROM public.tb_menu g
 CROSS JOIN (VALUES
     ('MATERIALS_OUTBOUND_REQUEST_CREATE', '출고의뢰등록',
      '/materials/outbound/outbound-request-create', 10,
      '자재 출고를 의뢰합니다.'),
     ('MATERIALS_OUTBOUND_CREATE', '출고등록',
      '/materials/outbound/outbound-create', 20,
      '출고의뢰 내용을 불러와 자재를 출고합니다.'),
     ('MATERIALS_OUTBOUND_REQUEST_STATUS', '출고의뢰별출고현황',
      '/materials/outbound/outbound-request-status', 30,
      '출고의뢰별 출고 진행 현황을 조회합니다.')
 ) AS v(menu_code, menu_nm, menu_url, sort_order, menu_dc)
 WHERE g.menu_code = 'MATERIALS_OUTBOUND'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM (VALUES
      ('MATERIALS_OUTBOUND', 'MATERIALS_RECEIPT'),
      ('MATERIALS_OUTBOUND_REQUEST_CREATE', 'MATERIALS_REQUEST_CREATE'),
      ('MATERIALS_OUTBOUND_CREATE', 'MATERIALS_REQUEST_CREATE'),
      ('MATERIALS_OUTBOUND_REQUEST_STATUS', 'MATERIALS_REQUEST_STATUS')
  ) AS m(new_code, src_code)
  JOIN public.tb_menu n ON n.menu_code = m.new_code
  JOIN public.tb_menu s ON s.menu_code = m.src_code AND s.tenant_id = n.tenant_id
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
ON CONFLICT DO NOTHING;

COMMIT;
