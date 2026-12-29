-- 테넌트 DB 기초 데이터(사양 20261229_009). scripts/build-tenant-seed.sh 로 만든다. 직접 고치지 않는다.
-- 선행: V1 적용 후 tb_tenant 1건.

-- 권한
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('BOARD_VIEW', '조회', 1, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('BOARD_WRITE', '등록', 2, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('BOARD_DELETE', '삭제', 3, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('BOARD_UPLOAD', '파일업로드', 4, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('READ', '조회', 10, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('CREATE', '등록', 20, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('UPDATE', '수정', 30, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('DELETE', '삭제', 40, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('EXCEL', '엑셀', 50, 'Y', 'N');
INSERT INTO public.tb_permission (permission_code, permission_nm, sort_order, use_at, platform_only_at) VALUES ('SCHEDULE_COMPANY', '전사일정 등록', 100, 'Y', 'N');

-- 모듈
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GROUPWARE', '그룹웨어', 'Groups', '/groupware', 1, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SALES', '영업관리', 'ClipboardCheck', '/sales', 2, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'MATERIALS', '구매관리', 'ShoppingCart', '/materials', 3, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'PRODUCTION', '생산관리', 'Engineering', '/pr', 4, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'QUALITY', '품질관리', 'Science', '/quality', 5, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'HR', '인사관리', 'People', '/hr', 6, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'STOCK', '재고관리', 'Warehouse', '/stock', 7, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'COMMON', '기준정보', 'Inventory', '/co', 88, 'Y', 'N');
INSERT INTO public.tb_module (tenant_id, module_code, module_nm, icon_nm, module_url, sort_order, use_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SETTINGS', '환경설정', 'Settings', '/settings', 99, 'Y', 'N');

-- 메뉴
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_COMMON', '기준정보 관리', '/co/master', NULL, 1, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_COMPANY_INFO', '회사정보 관리', '/co/master/company-info', NULL, 10, 'Y', '거래명세서 공급자 회사정보를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_COM_CODE', '공통코드 관리', '/co/master/common-code', NULL, 20, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_CUSTOMER', '거래처 관리', '/co/master/customers', NULL, 40, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_LOCATION', 'Location관리', '/co/master/location', NULL, 61, 'Y', '창고별 Location을 등록하고 품목의 기본 보관위치를 지정합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_MATERIAL', '품목 관리', '/co/master/materials', NULL, 30, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_UPRICE', '매입단가등록', '/co/master/item-purchase-prices', NULL, 50, 'Y', '품목·거래처별 매입 단가와 기본 거래처를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_UPRICE_SALES', '매출단가등록', '/co/master/item-sales-prices', NULL, 51, 'Y', '품목·거래처별 매출 단가를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_WAREHOUSE', '창고관리', '/co/master/warehouse', NULL, 60, 'Y', '창고 정보(창고명/창고구분 등)를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_WF_FORM', '기안양식관리', '/co/workflow/form', NULL, 10, 'Y', '전자결재 기안 양식을 등록하고 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_WORKDAY', '업무일관리', '/co/master/workday', NULL, 70, 'Y', '휴무일과 영업일을 지정합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_WORKFLOW', '전자결재 관리', '/co/workflow', NULL, 3, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_WORK_STD', '작업표준서 관리', '/co/work-standard', NULL, 2, 'Y', '제품·반제품의 작업표준서를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_WORK_STD_RECIPE', '작업표준서 등록', '/co/work-standard/work-standard-recipe', NULL, 10, 'Y', '제품·반제품의 배합비와 공정절차, 포장 기준을 버전별로 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'COMMON'), 'CO_WORK_STD_STATUS', '작업표준서 현황', '/co/work-standard/work-standard-status', NULL, 20, 'Y', '등록된 작업표준서를 조회하고 상세보기, 수정, 개정, 삭제를 처리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'DOC_READ', '문서현황', '/groupware/doc/read', NULL, 22, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'DOC_WRITE', '문서작성', '/groupware/doc/write', NULL, 11, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'GW_ARCHIVE', '자료실', '/groupware/community/archive', 'folder_open', 33, 'Y', '자료실', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'GW_BOARD', '게시판', '/groupware/community/board', 'article', 22, 'N', '일반 게시판', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'GW_DOCUMENTS', '문서관리', '/groupware/doc', NULL, 2, 'Y', '기안 문서와 사내 자료를 등록하고 이력을 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'GW_INFO_CENTER', '커뮤니티', '/groupware/community', 'folder', 3, 'Y', '그룹웨어 하위 커뮤니티', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'GW_NOTICE', '공지사항', '/groupware/community/notice', 'announcement', 11, 'Y', '비즈니스 중요 공지와 최신 소식을 한 번에 확인하세요.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'GW_OVERVIEW', '나의 담당업무', '/groupware/overview', NULL, 1, 'Y', '결재, 공지, 일정 등 그룹웨어 업무 지표를 한 화면에서 확인합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'GROUPWARE'), 'GW_WORKSPACE', '협업공간', '/groupware/community/workspace', NULL, 44, 'Y', '협업방을 만들어 글과 댓글로 소통하고, 칸반이나 피드로 업무와 자료를 함께 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'HR'), 'HR_INFO', '인사정보', '/hr/info', NULL, 10, 'Y', '부서, 사원, 인사명령 등 인사 기본 정보를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'HR'), 'HR_INFO_DEPARTMENT', '부서관리', '/hr/info/department-manage', NULL, 10, 'Y', '부서 트리를 등록·편집하고 사용안함 처리하며 소속 사원을 확인합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'HR'), 'HR_INFO_EMPLOYEE', '사원관리', '/hr/info/employee-manage', NULL, 20, 'Y', '사원 기본 인사 정보를 등록·수정하고 재직·퇴직 현황을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'HR'), 'HR_INFO_ORDER', '인사명령', '/hr/info/order-manage', NULL, 30, 'Y', '사원의 부서이동·승진·휴직·퇴직 같은 인사명령을 처리하고 처리 내역을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_ARRIVAL_CREATE', '가입고등록', '/materials/arrival/arrival-create', NULL, 10, 'Y', '발주 잔량을 불러와 가입고를 등록합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_ARRIVAL_STATUS', '가입고현황', '/materials/arrival/arrival-status', NULL, 20, 'Y', '가입고를 조회하고 수정·취소합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_ORDER', '발주관리', '/materials/order', NULL, 20, 'Y', '발주를 등록하고 조회·수정·취소합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_ORDER_CREATE', '발주등록', '/materials/order/order-create', NULL, 10, 'Y', '확정된 구매요청 품목을 불러오거나 품목을 직접 골라 발주서를 등록합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_ORDER_STATUS', '발주현황', '/materials/order/order-status', NULL, 20, 'Y', '발주를 조회하고 수정·취소합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_OUTBOUND', '출고관리', '/materials/outbound', NULL, 40, 'Y', '출고의뢰와 출고를 등록하고 현황을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_OUTBOUND_CREATE', '출고등록', '/materials/outbound/outbound-create', NULL, 20, 'Y', '출고의뢰 내용을 불러와 자재를 출고합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_OUTBOUND_REQUEST_CREATE', '출고의뢰등록', '/materials/outbound/outbound-request-create', NULL, 10, 'Y', '자재 출고를 의뢰합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_OUTBOUND_REQUEST_STATUS', '출고의뢰별출고현황', '/materials/outbound/outbound-request-status', NULL, 30, 'Y', '출고의뢰별 출고 진행 현황을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_PURCHASE', '구매요청관리', '/materials/request', NULL, 10, 'Y', '구매요청, 확정, 현황을 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_RECEIPT', '입고관리', '/materials/receipt', NULL, 30, 'Y', '가입고와 입고를 등록하고 조회·수정합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_RECEIPT_CLOSING', '매입마감처리', '/materials/receipt/receipt-closing', NULL, 50, 'Y', '입고 행을 마감월로 매입마감하고 해제합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_RECEIPT_CREATE', '입고등록', '/materials/receipt/receipt-create', NULL, 30, 'Y', '입고를 조회하고 수정합니다. 무검사 품목은 가입고 시 자동 등록됩니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_RECEIPT_STATUS', '입고현황', '/materials/receipt/receipt-status', NULL, 40, 'Y', '입고를 조회하고 수정·취소합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_REQUEST_CONFIRM', '구매요청확정', '/materials/request/request-confirm', NULL, 15, 'Y', '구매요청을 확정하고 발주대기 마감을 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_REQUEST_CREATE', '구매요청등록', '/materials/request/request-create', NULL, 10, 'Y', '필요한 품목의 구매를 요청합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'MATERIALS_REQUEST_STATUS', '구매요청현황', '/materials/request/request-status', NULL, 20, 'Y', '구매요청을 조회하고 수정합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'ORDER_CREATE', '수주등록', '/sales/order/create', NULL, 10, 'Y', '수주를 등록합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'ORDER_MNG', '수주관리', '/sales/order', NULL, 2, 'Y', '수주를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'ORDER_STATUS', '수주현황', '/sales/order/status', NULL, 20, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_EQUIPMENT', '설비관리', '/pr/equipment', NULL, 30, 'Y', '설비 자산을 등록하고 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_EQUIPMENT_ASSET', '자산등록', '/pr/equipment/asset', NULL, 10, 'Y', '생산에 사용하는 설비 자산을 등록하고 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_MASTER', '기준정보', '/pr/master', NULL, 10, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_ORDER', '생산지시관리', '/pr/order', NULL, 20, 'Y', '생산지시(포장계획·공정계획)를 등록하고 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_ORDER_CREATE', '생산지시등록', '/pr/order/create', NULL, 10, 'Y', '포장계획·공정계획을 등록하고 작업표준서 기준 소요량을 계산합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_ORDER_STATUS', '생산지시현황', '/pr/order/status', NULL, 20, 'Y', '생산지시 등록 현황을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_PROCESS', '공정관리', '/pr/master/process-management', NULL, 10, 'Y', '공정그룹과 공정을 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_PROCESS_DEFECT', '공정별 불량등록', '/pr/master/process-defect', NULL, 30, 'Y', '불량항목을 등록하고 공정별로 연결합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'PRODUCTION'), 'PR_WORKPLACE_WORKER', '작업장별 작업자등록', '/pr/master/workplace-worker', NULL, 20, 'Y', '작업장별로 소속 작업자와 조장을 등록합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'MATERIALS'), 'PURCHASE_CALENDAR', '구매 종합캘린더', '/materials/purchase-calendar', NULL, -1, 'Y', '발주부터 가입고·검사·입고·매입마감까지 진행 상태를 달력·타임라인으로 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'QUALITY'), 'QUALITY_INSPECT', '수입검사', '/quality/inspect', NULL, 10, 'Y', '입고된 자재를 검사하고 합격·불합격 수량을 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'QUALITY'), 'QUALITY_INSPECT_CREATE', '자재수입검사등록', '/quality/inspect/inspect-create', NULL, 10, 'Y', '검사 대상 가입고를 불러와 합격·불합격 수량을 등록합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'QUALITY'), 'QUALITY_INSPECT_STATUS', '자재수입검사현황', '/quality/inspect/inspect-status', NULL, 20, 'Y', '수입검사를 조회하고 수정·취소합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_CALENDAR', '영업 종합캘린더', '/sales/calendar', NULL, -1, 'Y', '수주납기와 출하계획을 달력·업체별 타임라인으로 보고 출하·명세서·매출마감 진행 상태를 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_DELIVERY', '출하관리', '/sales/delivery', 'LocalShipping', 3, 'Y', '수주출하와 직출하를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_DELIVERY_CREATE', '출하등록', '/sales/delivery/delivery-create', NULL, 33, 'Y', '수주 연계 또는 수주 없는 직출하를 등록합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_DELIVERY_PLAN_CREATE', '출하계획등록', '/sales/delivery-plan/delivery-plan-create', NULL, 11, 'Y', '수주 상세별 출하예정일과 수량을 등록하거나 수정합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_DELIVERY_PLAN_STATUS', '출하계획현황', '/sales/delivery-plan/delivery-plan-status', NULL, 22, 'Y', '계획수량과 실제 출하수량을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_DELIVERY_STATUS', '출하현황', '/sales/delivery/delivery-status', NULL, 44, 'Y', '출하일자별 출하 상세와 금액을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_DESTINATION', '납품처 관리', '/sales/master/destinations', NULL, 1, 'Y', '거래처별 납품처 관리', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_MASTER', '기준정보', '/sales/master', NULL, 0, 'Y', '영업 기준정보', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_QUOTATION', '견적관리', '/sales/quotation', NULL, 1, 'Y', '견적서 작성과 현황을 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_QUOTATION_CREATE', '견적서작성', '/sales/quotation/quotation-create', NULL, 1, 'Y', '거래처와 품목을 입력해 견적서를 작성합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_QUOTATION_STATUS', '견적서현황', '/sales/quotation/quotation-status', NULL, 2, 'Y', '견적작성일 기준으로 견적과 품목 내역을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_REVENUE', '매출관리', '/sales/revenue', NULL, 4, 'Y', '매출마감관리 메뉴 그룹', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_REVENUE_CLOSING', '매출마감관리', '/sales/revenue/revenue-closing', NULL, 1, 'Y', '출하일 기준 매출대상과 거래처별 마감 현황을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_STATEMENT_CREATE', '거래명세서발행', '/sales/delivery/statement-create', NULL, 55, 'Y', '출하별 거래명세서를 등록하고 출력합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SALES'), 'SALES_STATEMENT_STATUS', '거래명세서현황', '/sales/delivery/statement-status', NULL, 66, 'Y', '거래명세서 현황을 조회하고 출력합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'STOCK'), 'STOCK_CLOSING', '재고입출마감', '/stock/closing', NULL, 40, 'Y', '마감 기준(일·월·년)에 따라 재고 입출고 마감일을 지정합니다. 마감일 이전은 입출고가 제한됩니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'STOCK'), 'STOCK_MANAGE', '재고관리', '/stock/stock', NULL, 50, 'Y', '재고 기초 데이터를 입력하고 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'STOCK'), 'STOCK_OPENING_CREATE', '기초재고등록', '/stock/opening-create', NULL, 10, 'Y', '재고 도입 시점의 실물 재고를 화면 또는 엑셀로 입력합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'STOCK'), 'STOCK_OPENING_STATUS', '기초재고현황', '/stock/opening-status', NULL, 20, 'Y', '입력한 기초재고를 조회하고 수정·취소합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'STOCK'), 'STOCK_STATUS', '재고현황', '/stock/onhand-status', NULL, 30, 'Y', '창고·품목·LOT별 현재고와 수불 이력을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SETTINGS'), 'ST_ACCOUNTS', '계정관리', '/settings/system/accounts', NULL, 51, 'Y', '발급된 로그인 계정의 허용/미허용, 비밀번호 초기화, 잠금 해제, 권한을 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SETTINGS'), 'ST_MENUS', '메뉴관리', '/settings/system/menus', NULL, 30, 'Y', '모듈별 메뉴 구성과 상위/하위 메뉴 관계를 관리합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SETTINGS'), 'ST_MODULE', '모듈관리', '/settings/system/modules', NULL, 10, 'Y', '모듈별 업무를 한눈에 확인하고 필요한 프로세스를 빠르게 진행할 수 있습니다.', 'Y');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SETTINGS'), 'ST_ROLES', '권한관리', '/settings/system/roles', NULL, 20, 'Y', '역할별 메뉴 접근 권한과 기능 권한을 설정합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SETTINGS'), 'ST_SYSTEM', '시스템 관리', '/settings/system', NULL, 1, 'Y', NULL, 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SETTINGS'), 'ST_SYSTEM_HISTORY', '이력관리', '/settings/system/history', NULL, 62, 'Y', '로그인·사용·업무 변경·메일 발송 이력을 조회합니다.', 'N');
INSERT INTO public.tb_menu (tenant_id, module_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT module_id FROM public.tb_module WHERE module_code = 'SETTINGS'), 'ST_SYSTEM_POLICY', '정책관리', '/settings/system/policies', NULL, 61, 'Y', '현재 테넌트의 운영 정책 값을 관리합니다.', 'Y');
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_COMPANY_INFO';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_COM_CODE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_CUSTOMER';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_LOCATION';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_MATERIAL';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_UPRICE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_UPRICE_SALES';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_WAREHOUSE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_WORKFLOW') WHERE menu_code = 'CO_WF_FORM';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_COMMON') WHERE menu_code = 'CO_WORKDAY';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_WORK_STD') WHERE menu_code = 'CO_WORK_STD_RECIPE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_WORK_STD') WHERE menu_code = 'CO_WORK_STD_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_DOCUMENTS') WHERE menu_code = 'DOC_READ';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_DOCUMENTS') WHERE menu_code = 'DOC_WRITE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_INFO_CENTER') WHERE menu_code = 'GW_ARCHIVE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_INFO_CENTER') WHERE menu_code = 'GW_BOARD';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_INFO_CENTER') WHERE menu_code = 'GW_NOTICE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_INFO_CENTER') WHERE menu_code = 'GW_WORKSPACE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'HR_INFO') WHERE menu_code = 'HR_INFO_DEPARTMENT';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'HR_INFO') WHERE menu_code = 'HR_INFO_EMPLOYEE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'HR_INFO') WHERE menu_code = 'HR_INFO_ORDER';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_RECEIPT') WHERE menu_code = 'MATERIALS_ARRIVAL_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_RECEIPT') WHERE menu_code = 'MATERIALS_ARRIVAL_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_ORDER') WHERE menu_code = 'MATERIALS_ORDER_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_ORDER') WHERE menu_code = 'MATERIALS_ORDER_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_OUTBOUND') WHERE menu_code = 'MATERIALS_OUTBOUND_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_OUTBOUND') WHERE menu_code = 'MATERIALS_OUTBOUND_REQUEST_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_OUTBOUND') WHERE menu_code = 'MATERIALS_OUTBOUND_REQUEST_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_RECEIPT') WHERE menu_code = 'MATERIALS_RECEIPT_CLOSING';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_RECEIPT') WHERE menu_code = 'MATERIALS_RECEIPT_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_RECEIPT') WHERE menu_code = 'MATERIALS_RECEIPT_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_PURCHASE') WHERE menu_code = 'MATERIALS_REQUEST_CONFIRM';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_PURCHASE') WHERE menu_code = 'MATERIALS_REQUEST_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_PURCHASE') WHERE menu_code = 'MATERIALS_REQUEST_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ORDER_MNG') WHERE menu_code = 'ORDER_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ORDER_MNG') WHERE menu_code = 'ORDER_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PR_EQUIPMENT') WHERE menu_code = 'PR_EQUIPMENT_ASSET';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PR_ORDER') WHERE menu_code = 'PR_ORDER_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PR_ORDER') WHERE menu_code = 'PR_ORDER_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PR_MASTER') WHERE menu_code = 'PR_PROCESS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PR_MASTER') WHERE menu_code = 'PR_PROCESS_DEFECT';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PR_MASTER') WHERE menu_code = 'PR_WORKPLACE_WORKER';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'QUALITY_INSPECT') WHERE menu_code = 'QUALITY_INSPECT_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'QUALITY_INSPECT') WHERE menu_code = 'QUALITY_INSPECT_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_DELIVERY') WHERE menu_code = 'SALES_DELIVERY_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_DELIVERY') WHERE menu_code = 'SALES_DELIVERY_PLAN_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_DELIVERY') WHERE menu_code = 'SALES_DELIVERY_PLAN_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_DELIVERY') WHERE menu_code = 'SALES_DELIVERY_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_MASTER') WHERE menu_code = 'SALES_DESTINATION';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_QUOTATION') WHERE menu_code = 'SALES_QUOTATION_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_QUOTATION') WHERE menu_code = 'SALES_QUOTATION_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_REVENUE') WHERE menu_code = 'SALES_REVENUE_CLOSING';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_DELIVERY') WHERE menu_code = 'SALES_STATEMENT_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_DELIVERY') WHERE menu_code = 'SALES_STATEMENT_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'STOCK_MANAGE') WHERE menu_code = 'STOCK_CLOSING';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'STOCK_MANAGE') WHERE menu_code = 'STOCK_OPENING_CREATE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'STOCK_MANAGE') WHERE menu_code = 'STOCK_OPENING_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'STOCK_MANAGE') WHERE menu_code = 'STOCK_STATUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ST_SYSTEM') WHERE menu_code = 'ST_ACCOUNTS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ST_SYSTEM') WHERE menu_code = 'ST_MENUS';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ST_SYSTEM') WHERE menu_code = 'ST_MODULE';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ST_SYSTEM') WHERE menu_code = 'ST_ROLES';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ST_SYSTEM') WHERE menu_code = 'ST_SYSTEM_HISTORY';
UPDATE public.tb_menu SET parent_menu_id = (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'ST_SYSTEM') WHERE menu_code = 'ST_SYSTEM_POLICY';

-- 메뉴별 권한
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_COMPANY_INFO' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_COMPANY_INFO' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORKDAY' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORKDAY' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORKDAY' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORK_STD_RECIPE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORK_STD_RECIPE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORK_STD_RECIPE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORK_STD_RECIPE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORK_STD_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'CO_WORK_STD_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_ARCHIVE' AND p.permission_code = 'BOARD_UPLOAD';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_ARCHIVE' AND p.permission_code = 'BOARD_VIEW';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_BOARD' AND p.permission_code = 'BOARD_VIEW';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_BOARD' AND p.permission_code = 'BOARD_WRITE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_INFO_CENTER' AND p.permission_code = 'BOARD_VIEW';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_NOTICE' AND p.permission_code = 'BOARD_DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_NOTICE' AND p.permission_code = 'BOARD_VIEW';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_NOTICE' AND p.permission_code = 'BOARD_WRITE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_OVERVIEW' AND p.permission_code = 'SCHEDULE_COMPANY';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_WORKSPACE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_WORKSPACE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_WORKSPACE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'GW_WORKSPACE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_DEPARTMENT' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_DEPARTMENT' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_DEPARTMENT' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_EMPLOYEE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_EMPLOYEE' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_EMPLOYEE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_EMPLOYEE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_ORDER' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'HR_INFO_ORDER' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ARRIVAL_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ARRIVAL_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ARRIVAL_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ARRIVAL_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ORDER_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ORDER_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ORDER_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_ORDER_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_RECEIPT_CLOSING' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_RECEIPT_CLOSING' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_RECEIPT_CLOSING' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_RECEIPT_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_RECEIPT_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_RECEIPT_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_RECEIPT_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_CONFIRM' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_CONFIRM' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_CREATE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_CREATE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'MATERIALS_REQUEST_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_EQUIPMENT_ASSET' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_EQUIPMENT_ASSET' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_EQUIPMENT_ASSET' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_EQUIPMENT_ASSET' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS_DEFECT' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS_DEFECT' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS_DEFECT' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_PROCESS_DEFECT' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_WORKPLACE_WORKER' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_WORKPLACE_WORKER' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_WORKPLACE_WORKER' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PR_WORKPLACE_WORKER' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PURCHASE_CALENDAR' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'PURCHASE_CALENDAR' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'QUALITY_INSPECT_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'QUALITY_INSPECT_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'QUALITY_INSPECT_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'QUALITY_INSPECT_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_CREATE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_CREATE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_PLAN_CREATE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_PLAN_CREATE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_PLAN_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_PLAN_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_PLAN_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_PLAN_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DELIVERY_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DESTINATION' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DESTINATION' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DESTINATION' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_DESTINATION' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_QUOTATION_CREATE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_QUOTATION_CREATE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_QUOTATION_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_QUOTATION_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_QUOTATION_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_QUOTATION_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_REVENUE_CLOSING' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_REVENUE_CLOSING' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_STATEMENT_CREATE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_STATEMENT_CREATE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_STATEMENT_CREATE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_STATEMENT_CREATE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_STATEMENT_STATUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'SALES_STATEMENT_STATUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ACCOUNTS' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ACCOUNTS' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ACCOUNTS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ACCOUNTS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ACCOUNTS' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MENUS' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MENUS' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MENUS' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MENUS' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MENUS' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MODULE' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MODULE' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MODULE' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MODULE' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_MODULE' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ROLES' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ROLES' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ROLES' AND p.permission_code = 'EXCEL';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ROLES' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_ROLES' AND p.permission_code = 'UPDATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_SYSTEM_HISTORY' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_SYSTEM_POLICY' AND p.permission_code = 'CREATE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_SYSTEM_POLICY' AND p.permission_code = 'DELETE';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_SYSTEM_POLICY' AND p.permission_code = 'READ';
INSERT INTO public.tb_menu_permission (menu_id, permission_id) SELECT m.menu_id, p.permission_id FROM public.tb_menu m, public.tb_permission p WHERE m.menu_code = 'ST_SYSTEM_POLICY' AND p.permission_code = 'UPDATE';

-- 게시판 종류
INSERT INTO public.tb_board_type (board_type_code, board_name, menu_id, board_kind, read_auth_level, write_auth_level, file_upload_yn, use_yn, sort_order) VALUES ('ARCHIVE', '자료실', (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_ARCHIVE'), 'archive', 'ALL', 'ADMIN', 'Y', 'Y', 3);
INSERT INTO public.tb_board_type (board_type_code, board_name, menu_id, board_kind, read_auth_level, write_auth_level, file_upload_yn, use_yn, sort_order) VALUES ('BOARD', '게시판', (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_BOARD'), 'board', 'ALL', 'MEMBER', 'N', 'Y', 2);
INSERT INTO public.tb_board_type (board_type_code, board_name, menu_id, board_kind, read_auth_level, write_auth_level, file_upload_yn, use_yn, sort_order) VALUES ('NOTICE', '공지사항', (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'GW_NOTICE'), 'notice', 'ALL', 'MEMBER', 'Y', 'Y', 1);

-- 역할
INSERT INTO public.tb_role (tenant_id, role_code, role_nm, role_dc, use_at, is_system_role) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'ADMIN', '시스템 관리자', '시스템 전체 관리 권한', 'Y', 'Y');
INSERT INTO public.tb_role (tenant_id, role_code, role_nm, role_dc, use_at, is_system_role) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'DEFAULT_USER', '일반 사용자', '일반 사용자 관리 권한', 'Y', 'Y');
INSERT INTO public.tb_role (tenant_id, role_code, role_nm, role_dc, use_at, is_system_role) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'PLATFORM_ADMIN', '플랫폼 관리자', '플랫폼 전체 관리 권한', 'Y', 'Y');

-- 역할별 메뉴 권한
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT r.role_id, m.menu_id, p.permission_id FROM (VALUES
    ('ADMIN', 'CO_COMMON', 'CREATE'),
    ('ADMIN', 'CO_COMMON', 'DELETE'),
    ('ADMIN', 'CO_COMMON', 'READ'),
    ('ADMIN', 'CO_COMMON', 'UPDATE'),
    ('ADMIN', 'CO_COMPANY_INFO', 'CREATE'),
    ('ADMIN', 'CO_COMPANY_INFO', 'DELETE'),
    ('ADMIN', 'CO_COMPANY_INFO', 'EXCEL'),
    ('ADMIN', 'CO_COMPANY_INFO', 'READ'),
    ('ADMIN', 'CO_COMPANY_INFO', 'UPDATE'),
    ('ADMIN', 'CO_COM_CODE', 'CREATE'),
    ('ADMIN', 'CO_COM_CODE', 'DELETE'),
    ('ADMIN', 'CO_COM_CODE', 'EXCEL'),
    ('ADMIN', 'CO_COM_CODE', 'READ'),
    ('ADMIN', 'CO_COM_CODE', 'UPDATE'),
    ('ADMIN', 'CO_CUSTOMER', 'CREATE'),
    ('ADMIN', 'CO_CUSTOMER', 'DELETE'),
    ('ADMIN', 'CO_CUSTOMER', 'EXCEL'),
    ('ADMIN', 'CO_CUSTOMER', 'READ'),
    ('ADMIN', 'CO_CUSTOMER', 'UPDATE'),
    ('ADMIN', 'CO_LOCATION', 'CREATE'),
    ('ADMIN', 'CO_LOCATION', 'DELETE'),
    ('ADMIN', 'CO_LOCATION', 'EXCEL'),
    ('ADMIN', 'CO_LOCATION', 'READ'),
    ('ADMIN', 'CO_LOCATION', 'UPDATE'),
    ('ADMIN', 'CO_MATERIAL', 'CREATE'),
    ('ADMIN', 'CO_MATERIAL', 'DELETE'),
    ('ADMIN', 'CO_MATERIAL', 'EXCEL'),
    ('ADMIN', 'CO_MATERIAL', 'READ'),
    ('ADMIN', 'CO_MATERIAL', 'UPDATE'),
    ('ADMIN', 'CO_UPRICE', 'CREATE'),
    ('ADMIN', 'CO_UPRICE', 'DELETE'),
    ('ADMIN', 'CO_UPRICE', 'EXCEL'),
    ('ADMIN', 'CO_UPRICE', 'READ'),
    ('ADMIN', 'CO_UPRICE', 'UPDATE'),
    ('ADMIN', 'CO_UPRICE_SALES', 'CREATE'),
    ('ADMIN', 'CO_UPRICE_SALES', 'DELETE'),
    ('ADMIN', 'CO_UPRICE_SALES', 'EXCEL'),
    ('ADMIN', 'CO_UPRICE_SALES', 'READ'),
    ('ADMIN', 'CO_UPRICE_SALES', 'UPDATE'),
    ('ADMIN', 'CO_WAREHOUSE', 'CREATE'),
    ('ADMIN', 'CO_WAREHOUSE', 'DELETE'),
    ('ADMIN', 'CO_WAREHOUSE', 'EXCEL'),
    ('ADMIN', 'CO_WAREHOUSE', 'READ'),
    ('ADMIN', 'CO_WAREHOUSE', 'UPDATE'),
    ('ADMIN', 'CO_WF_FORM', 'CREATE'),
    ('ADMIN', 'CO_WF_FORM', 'DELETE'),
    ('ADMIN', 'CO_WF_FORM', 'EXCEL'),
    ('ADMIN', 'CO_WF_FORM', 'READ'),
    ('ADMIN', 'CO_WF_FORM', 'UPDATE'),
    ('ADMIN', 'CO_WORKDAY', 'CREATE'),
    ('ADMIN', 'CO_WORKDAY', 'DELETE'),
    ('ADMIN', 'CO_WORKDAY', 'READ'),
    ('ADMIN', 'CO_WORKDAY', 'UPDATE'),
    ('ADMIN', 'CO_WORKFLOW', 'CREATE'),
    ('ADMIN', 'CO_WORKFLOW', 'DELETE'),
    ('ADMIN', 'CO_WORKFLOW', 'READ'),
    ('ADMIN', 'CO_WORKFLOW', 'UPDATE'),
    ('ADMIN', 'CO_WORK_STD', 'CREATE'),
    ('ADMIN', 'CO_WORK_STD', 'DELETE'),
    ('ADMIN', 'CO_WORK_STD', 'READ'),
    ('ADMIN', 'CO_WORK_STD', 'UPDATE'),
    ('ADMIN', 'CO_WORK_STD_RECIPE', 'CREATE'),
    ('ADMIN', 'CO_WORK_STD_RECIPE', 'DELETE'),
    ('ADMIN', 'CO_WORK_STD_RECIPE', 'EXCEL'),
    ('ADMIN', 'CO_WORK_STD_RECIPE', 'READ'),
    ('ADMIN', 'CO_WORK_STD_RECIPE', 'UPDATE'),
    ('ADMIN', 'CO_WORK_STD_STATUS', 'CREATE'),
    ('ADMIN', 'CO_WORK_STD_STATUS', 'DELETE'),
    ('ADMIN', 'CO_WORK_STD_STATUS', 'EXCEL'),
    ('ADMIN', 'CO_WORK_STD_STATUS', 'READ'),
    ('ADMIN', 'CO_WORK_STD_STATUS', 'UPDATE'),
    ('ADMIN', 'DOC_READ', 'CREATE'),
    ('ADMIN', 'DOC_READ', 'DELETE'),
    ('ADMIN', 'DOC_READ', 'EXCEL'),
    ('ADMIN', 'DOC_READ', 'READ'),
    ('ADMIN', 'DOC_READ', 'UPDATE'),
    ('ADMIN', 'DOC_WRITE', 'CREATE'),
    ('ADMIN', 'DOC_WRITE', 'DELETE'),
    ('ADMIN', 'DOC_WRITE', 'EXCEL'),
    ('ADMIN', 'DOC_WRITE', 'READ'),
    ('ADMIN', 'DOC_WRITE', 'UPDATE'),
    ('ADMIN', 'GW_ARCHIVE', 'BOARD_DELETE'),
    ('ADMIN', 'GW_ARCHIVE', 'BOARD_UPLOAD'),
    ('ADMIN', 'GW_ARCHIVE', 'BOARD_VIEW'),
    ('ADMIN', 'GW_ARCHIVE', 'BOARD_WRITE'),
    ('ADMIN', 'GW_ARCHIVE', 'CREATE'),
    ('ADMIN', 'GW_ARCHIVE', 'DELETE'),
    ('ADMIN', 'GW_ARCHIVE', 'EXCEL'),
    ('ADMIN', 'GW_ARCHIVE', 'READ'),
    ('ADMIN', 'GW_ARCHIVE', 'UPDATE'),
    ('ADMIN', 'GW_BOARD', 'BOARD_DELETE'),
    ('ADMIN', 'GW_BOARD', 'BOARD_UPLOAD'),
    ('ADMIN', 'GW_BOARD', 'BOARD_VIEW'),
    ('ADMIN', 'GW_BOARD', 'BOARD_WRITE'),
    ('ADMIN', 'GW_BOARD', 'CREATE'),
    ('ADMIN', 'GW_BOARD', 'DELETE'),
    ('ADMIN', 'GW_BOARD', 'EXCEL'),
    ('ADMIN', 'GW_BOARD', 'READ'),
    ('ADMIN', 'GW_BOARD', 'UPDATE'),
    ('ADMIN', 'GW_DOCUMENTS', 'CREATE'),
    ('ADMIN', 'GW_DOCUMENTS', 'DELETE'),
    ('ADMIN', 'GW_DOCUMENTS', 'EXCEL'),
    ('ADMIN', 'GW_DOCUMENTS', 'READ'),
    ('ADMIN', 'GW_DOCUMENTS', 'UPDATE'),
    ('ADMIN', 'GW_INFO_CENTER', 'BOARD_DELETE'),
    ('ADMIN', 'GW_INFO_CENTER', 'BOARD_UPLOAD'),
    ('ADMIN', 'GW_INFO_CENTER', 'BOARD_VIEW'),
    ('ADMIN', 'GW_INFO_CENTER', 'BOARD_WRITE'),
    ('ADMIN', 'GW_INFO_CENTER', 'CREATE'),
    ('ADMIN', 'GW_INFO_CENTER', 'DELETE'),
    ('ADMIN', 'GW_INFO_CENTER', 'READ'),
    ('ADMIN', 'GW_INFO_CENTER', 'UPDATE'),
    ('ADMIN', 'GW_NOTICE', 'BOARD_DELETE'),
    ('ADMIN', 'GW_NOTICE', 'BOARD_UPLOAD'),
    ('ADMIN', 'GW_NOTICE', 'BOARD_VIEW'),
    ('ADMIN', 'GW_NOTICE', 'BOARD_WRITE'),
    ('ADMIN', 'GW_NOTICE', 'CREATE'),
    ('ADMIN', 'GW_NOTICE', 'DELETE'),
    ('ADMIN', 'GW_NOTICE', 'EXCEL'),
    ('ADMIN', 'GW_NOTICE', 'READ'),
    ('ADMIN', 'GW_NOTICE', 'UPDATE'),
    ('ADMIN', 'GW_OVERVIEW', 'CREATE'),
    ('ADMIN', 'GW_OVERVIEW', 'DELETE'),
    ('ADMIN', 'GW_OVERVIEW', 'EXCEL'),
    ('ADMIN', 'GW_OVERVIEW', 'READ'),
    ('ADMIN', 'GW_OVERVIEW', 'SCHEDULE_COMPANY'),
    ('ADMIN', 'GW_OVERVIEW', 'UPDATE'),
    ('ADMIN', 'GW_WORKSPACE', 'CREATE'),
    ('ADMIN', 'GW_WORKSPACE', 'DELETE'),
    ('ADMIN', 'GW_WORKSPACE', 'EXCEL'),
    ('ADMIN', 'GW_WORKSPACE', 'READ'),
    ('ADMIN', 'GW_WORKSPACE', 'UPDATE'),
    ('ADMIN', 'HR_INFO', 'CREATE'),
    ('ADMIN', 'HR_INFO', 'DELETE'),
    ('ADMIN', 'HR_INFO', 'READ'),
    ('ADMIN', 'HR_INFO', 'UPDATE'),
    ('ADMIN', 'HR_INFO_DEPARTMENT', 'CREATE'),
    ('ADMIN', 'HR_INFO_DEPARTMENT', 'DELETE'),
    ('ADMIN', 'HR_INFO_DEPARTMENT', 'EXCEL'),
    ('ADMIN', 'HR_INFO_DEPARTMENT', 'READ'),
    ('ADMIN', 'HR_INFO_DEPARTMENT', 'UPDATE'),
    ('ADMIN', 'HR_INFO_EMPLOYEE', 'CREATE'),
    ('ADMIN', 'HR_INFO_EMPLOYEE', 'DELETE'),
    ('ADMIN', 'HR_INFO_EMPLOYEE', 'EXCEL'),
    ('ADMIN', 'HR_INFO_EMPLOYEE', 'READ'),
    ('ADMIN', 'HR_INFO_EMPLOYEE', 'UPDATE'),
    ('ADMIN', 'HR_INFO_ORDER', 'CREATE'),
    ('ADMIN', 'HR_INFO_ORDER', 'DELETE'),
    ('ADMIN', 'HR_INFO_ORDER', 'EXCEL'),
    ('ADMIN', 'HR_INFO_ORDER', 'READ'),
    ('ADMIN', 'HR_INFO_ORDER', 'UPDATE'),
    ('ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'CREATE'),
    ('ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'DELETE'),
    ('ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'EXCEL'),
    ('ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'READ'),
    ('ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'UPDATE'),
    ('ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'CREATE'),
    ('ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'DELETE'),
    ('ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'EXCEL'),
    ('ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'READ'),
    ('ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'UPDATE'),
    ('ADMIN', 'MATERIALS_ORDER', 'CREATE'),
    ('ADMIN', 'MATERIALS_ORDER', 'DELETE'),
    ('ADMIN', 'MATERIALS_ORDER', 'READ'),
    ('ADMIN', 'MATERIALS_ORDER', 'UPDATE'),
    ('ADMIN', 'MATERIALS_ORDER_CREATE', 'CREATE'),
    ('ADMIN', 'MATERIALS_ORDER_CREATE', 'DELETE'),
    ('ADMIN', 'MATERIALS_ORDER_CREATE', 'EXCEL'),
    ('ADMIN', 'MATERIALS_ORDER_CREATE', 'READ'),
    ('ADMIN', 'MATERIALS_ORDER_CREATE', 'UPDATE'),
    ('ADMIN', 'MATERIALS_ORDER_STATUS', 'CREATE'),
    ('ADMIN', 'MATERIALS_ORDER_STATUS', 'DELETE'),
    ('ADMIN', 'MATERIALS_ORDER_STATUS', 'EXCEL'),
    ('ADMIN', 'MATERIALS_ORDER_STATUS', 'READ'),
    ('ADMIN', 'MATERIALS_ORDER_STATUS', 'UPDATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND', 'CREATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND', 'DELETE'),
    ('ADMIN', 'MATERIALS_OUTBOUND', 'READ'),
    ('ADMIN', 'MATERIALS_OUTBOUND', 'UPDATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'CREATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'DELETE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'EXCEL'),
    ('ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'READ'),
    ('ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'UPDATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'CREATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'DELETE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'EXCEL'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'READ'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'UPDATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'CREATE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'DELETE'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'EXCEL'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'READ'),
    ('ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'UPDATE'),
    ('ADMIN', 'MATERIALS_PURCHASE', 'CREATE'),
    ('ADMIN', 'MATERIALS_PURCHASE', 'DELETE'),
    ('ADMIN', 'MATERIALS_PURCHASE', 'READ'),
    ('ADMIN', 'MATERIALS_PURCHASE', 'UPDATE'),
    ('ADMIN', 'MATERIALS_RECEIPT', 'CREATE'),
    ('ADMIN', 'MATERIALS_RECEIPT', 'DELETE'),
    ('ADMIN', 'MATERIALS_RECEIPT', 'READ'),
    ('ADMIN', 'MATERIALS_RECEIPT', 'UPDATE'),
    ('ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'CREATE'),
    ('ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'DELETE'),
    ('ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'EXCEL'),
    ('ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'READ'),
    ('ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'UPDATE'),
    ('ADMIN', 'MATERIALS_RECEIPT_CREATE', 'CREATE'),
    ('ADMIN', 'MATERIALS_RECEIPT_CREATE', 'DELETE'),
    ('ADMIN', 'MATERIALS_RECEIPT_CREATE', 'EXCEL'),
    ('ADMIN', 'MATERIALS_RECEIPT_CREATE', 'READ'),
    ('ADMIN', 'MATERIALS_RECEIPT_CREATE', 'UPDATE'),
    ('ADMIN', 'MATERIALS_RECEIPT_STATUS', 'CREATE'),
    ('ADMIN', 'MATERIALS_RECEIPT_STATUS', 'DELETE'),
    ('ADMIN', 'MATERIALS_RECEIPT_STATUS', 'EXCEL'),
    ('ADMIN', 'MATERIALS_RECEIPT_STATUS', 'READ'),
    ('ADMIN', 'MATERIALS_RECEIPT_STATUS', 'UPDATE'),
    ('ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'CREATE'),
    ('ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'DELETE'),
    ('ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'EXCEL'),
    ('ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'READ'),
    ('ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'UPDATE'),
    ('ADMIN', 'MATERIALS_REQUEST_CREATE', 'CREATE'),
    ('ADMIN', 'MATERIALS_REQUEST_CREATE', 'DELETE'),
    ('ADMIN', 'MATERIALS_REQUEST_CREATE', 'EXCEL'),
    ('ADMIN', 'MATERIALS_REQUEST_CREATE', 'READ'),
    ('ADMIN', 'MATERIALS_REQUEST_CREATE', 'UPDATE'),
    ('ADMIN', 'MATERIALS_REQUEST_STATUS', 'CREATE'),
    ('ADMIN', 'MATERIALS_REQUEST_STATUS', 'DELETE'),
    ('ADMIN', 'MATERIALS_REQUEST_STATUS', 'EXCEL'),
    ('ADMIN', 'MATERIALS_REQUEST_STATUS', 'READ'),
    ('ADMIN', 'MATERIALS_REQUEST_STATUS', 'UPDATE'),
    ('ADMIN', 'ORDER_CREATE', 'CREATE'),
    ('ADMIN', 'ORDER_CREATE', 'DELETE'),
    ('ADMIN', 'ORDER_CREATE', 'EXCEL'),
    ('ADMIN', 'ORDER_CREATE', 'READ'),
    ('ADMIN', 'ORDER_CREATE', 'UPDATE'),
    ('ADMIN', 'ORDER_MNG', 'CREATE'),
    ('ADMIN', 'ORDER_MNG', 'DELETE'),
    ('ADMIN', 'ORDER_MNG', 'EXCEL'),
    ('ADMIN', 'ORDER_MNG', 'READ'),
    ('ADMIN', 'ORDER_MNG', 'UPDATE'),
    ('ADMIN', 'ORDER_STATUS', 'CREATE'),
    ('ADMIN', 'ORDER_STATUS', 'DELETE'),
    ('ADMIN', 'ORDER_STATUS', 'EXCEL'),
    ('ADMIN', 'ORDER_STATUS', 'READ'),
    ('ADMIN', 'ORDER_STATUS', 'UPDATE'),
    ('ADMIN', 'PR_EQUIPMENT', 'CREATE'),
    ('ADMIN', 'PR_EQUIPMENT', 'DELETE'),
    ('ADMIN', 'PR_EQUIPMENT', 'READ'),
    ('ADMIN', 'PR_EQUIPMENT', 'UPDATE'),
    ('ADMIN', 'PR_EQUIPMENT_ASSET', 'CREATE'),
    ('ADMIN', 'PR_EQUIPMENT_ASSET', 'DELETE'),
    ('ADMIN', 'PR_EQUIPMENT_ASSET', 'EXCEL'),
    ('ADMIN', 'PR_EQUIPMENT_ASSET', 'READ'),
    ('ADMIN', 'PR_EQUIPMENT_ASSET', 'UPDATE'),
    ('ADMIN', 'PR_MASTER', 'CREATE'),
    ('ADMIN', 'PR_MASTER', 'DELETE'),
    ('ADMIN', 'PR_MASTER', 'READ'),
    ('ADMIN', 'PR_MASTER', 'UPDATE'),
    ('ADMIN', 'PR_ORDER', 'CREATE'),
    ('ADMIN', 'PR_ORDER', 'DELETE'),
    ('ADMIN', 'PR_ORDER', 'READ'),
    ('ADMIN', 'PR_ORDER', 'UPDATE'),
    ('ADMIN', 'PR_ORDER_CREATE', 'CREATE'),
    ('ADMIN', 'PR_ORDER_CREATE', 'DELETE'),
    ('ADMIN', 'PR_ORDER_CREATE', 'EXCEL'),
    ('ADMIN', 'PR_ORDER_CREATE', 'READ'),
    ('ADMIN', 'PR_ORDER_CREATE', 'UPDATE'),
    ('ADMIN', 'PR_ORDER_STATUS', 'CREATE'),
    ('ADMIN', 'PR_ORDER_STATUS', 'DELETE'),
    ('ADMIN', 'PR_ORDER_STATUS', 'EXCEL'),
    ('ADMIN', 'PR_ORDER_STATUS', 'READ'),
    ('ADMIN', 'PR_ORDER_STATUS', 'UPDATE'),
    ('ADMIN', 'PR_PROCESS', 'CREATE'),
    ('ADMIN', 'PR_PROCESS', 'DELETE'),
    ('ADMIN', 'PR_PROCESS', 'EXCEL'),
    ('ADMIN', 'PR_PROCESS', 'READ'),
    ('ADMIN', 'PR_PROCESS', 'UPDATE'),
    ('ADMIN', 'PR_PROCESS_DEFECT', 'CREATE'),
    ('ADMIN', 'PR_PROCESS_DEFECT', 'DELETE'),
    ('ADMIN', 'PR_PROCESS_DEFECT', 'EXCEL'),
    ('ADMIN', 'PR_PROCESS_DEFECT', 'READ'),
    ('ADMIN', 'PR_PROCESS_DEFECT', 'UPDATE'),
    ('ADMIN', 'PR_WORKPLACE_WORKER', 'CREATE'),
    ('ADMIN', 'PR_WORKPLACE_WORKER', 'DELETE'),
    ('ADMIN', 'PR_WORKPLACE_WORKER', 'EXCEL'),
    ('ADMIN', 'PR_WORKPLACE_WORKER', 'READ'),
    ('ADMIN', 'PR_WORKPLACE_WORKER', 'UPDATE'),
    ('ADMIN', 'PURCHASE_CALENDAR', 'CREATE'),
    ('ADMIN', 'PURCHASE_CALENDAR', 'DELETE'),
    ('ADMIN', 'PURCHASE_CALENDAR', 'EXCEL'),
    ('ADMIN', 'PURCHASE_CALENDAR', 'READ'),
    ('ADMIN', 'PURCHASE_CALENDAR', 'UPDATE'),
    ('ADMIN', 'QUALITY_INSPECT', 'CREATE'),
    ('ADMIN', 'QUALITY_INSPECT', 'DELETE'),
    ('ADMIN', 'QUALITY_INSPECT', 'READ'),
    ('ADMIN', 'QUALITY_INSPECT', 'UPDATE'),
    ('ADMIN', 'QUALITY_INSPECT_CREATE', 'CREATE'),
    ('ADMIN', 'QUALITY_INSPECT_CREATE', 'DELETE'),
    ('ADMIN', 'QUALITY_INSPECT_CREATE', 'EXCEL'),
    ('ADMIN', 'QUALITY_INSPECT_CREATE', 'READ'),
    ('ADMIN', 'QUALITY_INSPECT_CREATE', 'UPDATE'),
    ('ADMIN', 'QUALITY_INSPECT_STATUS', 'CREATE'),
    ('ADMIN', 'QUALITY_INSPECT_STATUS', 'DELETE'),
    ('ADMIN', 'QUALITY_INSPECT_STATUS', 'EXCEL'),
    ('ADMIN', 'QUALITY_INSPECT_STATUS', 'READ'),
    ('ADMIN', 'QUALITY_INSPECT_STATUS', 'UPDATE'),
    ('ADMIN', 'SALES_CALENDAR', 'CREATE'),
    ('ADMIN', 'SALES_CALENDAR', 'DELETE'),
    ('ADMIN', 'SALES_CALENDAR', 'EXCEL'),
    ('ADMIN', 'SALES_CALENDAR', 'READ'),
    ('ADMIN', 'SALES_CALENDAR', 'UPDATE'),
    ('ADMIN', 'SALES_DELIVERY', 'CREATE'),
    ('ADMIN', 'SALES_DELIVERY', 'DELETE'),
    ('ADMIN', 'SALES_DELIVERY', 'READ'),
    ('ADMIN', 'SALES_DELIVERY', 'UPDATE'),
    ('ADMIN', 'SALES_DELIVERY_CREATE', 'CREATE'),
    ('ADMIN', 'SALES_DELIVERY_CREATE', 'DELETE'),
    ('ADMIN', 'SALES_DELIVERY_CREATE', 'EXCEL'),
    ('ADMIN', 'SALES_DELIVERY_CREATE', 'READ'),
    ('ADMIN', 'SALES_DELIVERY_CREATE', 'UPDATE'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'CREATE'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'DELETE'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'EXCEL'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'READ'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'UPDATE'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'CREATE'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'DELETE'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'EXCEL'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'READ'),
    ('ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'UPDATE'),
    ('ADMIN', 'SALES_DELIVERY_STATUS', 'CREATE'),
    ('ADMIN', 'SALES_DELIVERY_STATUS', 'DELETE'),
    ('ADMIN', 'SALES_DELIVERY_STATUS', 'EXCEL'),
    ('ADMIN', 'SALES_DELIVERY_STATUS', 'READ'),
    ('ADMIN', 'SALES_DELIVERY_STATUS', 'UPDATE'),
    ('ADMIN', 'SALES_DESTINATION', 'CREATE'),
    ('ADMIN', 'SALES_DESTINATION', 'DELETE'),
    ('ADMIN', 'SALES_DESTINATION', 'EXCEL'),
    ('ADMIN', 'SALES_DESTINATION', 'READ'),
    ('ADMIN', 'SALES_DESTINATION', 'UPDATE'),
    ('ADMIN', 'SALES_MASTER', 'CREATE'),
    ('ADMIN', 'SALES_MASTER', 'DELETE'),
    ('ADMIN', 'SALES_MASTER', 'READ'),
    ('ADMIN', 'SALES_MASTER', 'UPDATE'),
    ('ADMIN', 'SALES_QUOTATION', 'CREATE'),
    ('ADMIN', 'SALES_QUOTATION', 'DELETE'),
    ('ADMIN', 'SALES_QUOTATION', 'READ'),
    ('ADMIN', 'SALES_QUOTATION', 'UPDATE'),
    ('ADMIN', 'SALES_QUOTATION_CREATE', 'CREATE'),
    ('ADMIN', 'SALES_QUOTATION_CREATE', 'DELETE'),
    ('ADMIN', 'SALES_QUOTATION_CREATE', 'EXCEL'),
    ('ADMIN', 'SALES_QUOTATION_CREATE', 'READ'),
    ('ADMIN', 'SALES_QUOTATION_CREATE', 'UPDATE'),
    ('ADMIN', 'SALES_QUOTATION_STATUS', 'CREATE'),
    ('ADMIN', 'SALES_QUOTATION_STATUS', 'DELETE'),
    ('ADMIN', 'SALES_QUOTATION_STATUS', 'EXCEL'),
    ('ADMIN', 'SALES_QUOTATION_STATUS', 'READ'),
    ('ADMIN', 'SALES_QUOTATION_STATUS', 'UPDATE'),
    ('ADMIN', 'SALES_REVENUE', 'CREATE'),
    ('ADMIN', 'SALES_REVENUE', 'DELETE'),
    ('ADMIN', 'SALES_REVENUE', 'READ'),
    ('ADMIN', 'SALES_REVENUE', 'UPDATE'),
    ('ADMIN', 'SALES_REVENUE_CLOSING', 'CREATE'),
    ('ADMIN', 'SALES_REVENUE_CLOSING', 'DELETE'),
    ('ADMIN', 'SALES_REVENUE_CLOSING', 'EXCEL'),
    ('ADMIN', 'SALES_REVENUE_CLOSING', 'READ'),
    ('ADMIN', 'SALES_REVENUE_CLOSING', 'UPDATE'),
    ('ADMIN', 'SALES_STATEMENT_CREATE', 'CREATE'),
    ('ADMIN', 'SALES_STATEMENT_CREATE', 'DELETE'),
    ('ADMIN', 'SALES_STATEMENT_CREATE', 'EXCEL'),
    ('ADMIN', 'SALES_STATEMENT_CREATE', 'READ'),
    ('ADMIN', 'SALES_STATEMENT_CREATE', 'UPDATE'),
    ('ADMIN', 'SALES_STATEMENT_STATUS', 'CREATE'),
    ('ADMIN', 'SALES_STATEMENT_STATUS', 'DELETE'),
    ('ADMIN', 'SALES_STATEMENT_STATUS', 'EXCEL'),
    ('ADMIN', 'SALES_STATEMENT_STATUS', 'READ'),
    ('ADMIN', 'SALES_STATEMENT_STATUS', 'UPDATE'),
    ('ADMIN', 'STOCK_CLOSING', 'CREATE'),
    ('ADMIN', 'STOCK_CLOSING', 'DELETE'),
    ('ADMIN', 'STOCK_CLOSING', 'EXCEL'),
    ('ADMIN', 'STOCK_CLOSING', 'READ'),
    ('ADMIN', 'STOCK_CLOSING', 'UPDATE'),
    ('ADMIN', 'STOCK_MANAGE', 'CREATE'),
    ('ADMIN', 'STOCK_MANAGE', 'DELETE'),
    ('ADMIN', 'STOCK_MANAGE', 'READ'),
    ('ADMIN', 'STOCK_MANAGE', 'UPDATE'),
    ('ADMIN', 'STOCK_OPENING_CREATE', 'CREATE'),
    ('ADMIN', 'STOCK_OPENING_CREATE', 'DELETE'),
    ('ADMIN', 'STOCK_OPENING_CREATE', 'EXCEL'),
    ('ADMIN', 'STOCK_OPENING_CREATE', 'READ'),
    ('ADMIN', 'STOCK_OPENING_CREATE', 'UPDATE'),
    ('ADMIN', 'STOCK_OPENING_STATUS', 'CREATE'),
    ('ADMIN', 'STOCK_OPENING_STATUS', 'DELETE'),
    ('ADMIN', 'STOCK_OPENING_STATUS', 'EXCEL'),
    ('ADMIN', 'STOCK_OPENING_STATUS', 'READ'),
    ('ADMIN', 'STOCK_OPENING_STATUS', 'UPDATE'),
    ('ADMIN', 'STOCK_STATUS', 'CREATE'),
    ('ADMIN', 'STOCK_STATUS', 'DELETE'),
    ('ADMIN', 'STOCK_STATUS', 'EXCEL'),
    ('ADMIN', 'STOCK_STATUS', 'READ'),
    ('ADMIN', 'STOCK_STATUS', 'UPDATE'),
    ('ADMIN', 'ST_ACCOUNTS', 'CREATE'),
    ('ADMIN', 'ST_ACCOUNTS', 'DELETE'),
    ('ADMIN', 'ST_ACCOUNTS', 'EXCEL'),
    ('ADMIN', 'ST_ACCOUNTS', 'READ'),
    ('ADMIN', 'ST_ACCOUNTS', 'UPDATE'),
    ('ADMIN', 'ST_MENUS', 'CREATE'),
    ('ADMIN', 'ST_MENUS', 'DELETE'),
    ('ADMIN', 'ST_MENUS', 'EXCEL'),
    ('ADMIN', 'ST_MENUS', 'READ'),
    ('ADMIN', 'ST_MENUS', 'UPDATE'),
    ('ADMIN', 'ST_ROLES', 'CREATE'),
    ('ADMIN', 'ST_ROLES', 'DELETE'),
    ('ADMIN', 'ST_ROLES', 'EXCEL'),
    ('ADMIN', 'ST_ROLES', 'READ'),
    ('ADMIN', 'ST_ROLES', 'UPDATE'),
    ('ADMIN', 'ST_SYSTEM', 'CREATE'),
    ('ADMIN', 'ST_SYSTEM', 'DELETE'),
    ('ADMIN', 'ST_SYSTEM', 'READ'),
    ('ADMIN', 'ST_SYSTEM', 'UPDATE'),
    ('ADMIN', 'ST_SYSTEM_HISTORY', 'CREATE'),
    ('ADMIN', 'ST_SYSTEM_HISTORY', 'DELETE'),
    ('ADMIN', 'ST_SYSTEM_HISTORY', 'EXCEL'),
    ('ADMIN', 'ST_SYSTEM_HISTORY', 'READ'),
    ('ADMIN', 'ST_SYSTEM_HISTORY', 'UPDATE'),
    ('DEFAULT_USER', 'DOC_READ', 'CREATE'),
    ('DEFAULT_USER', 'DOC_READ', 'READ'),
    ('DEFAULT_USER', 'DOC_READ', 'UPDATE'),
    ('DEFAULT_USER', 'DOC_WRITE', 'CREATE'),
    ('DEFAULT_USER', 'DOC_WRITE', 'READ'),
    ('DEFAULT_USER', 'DOC_WRITE', 'UPDATE'),
    ('DEFAULT_USER', 'GW_ARCHIVE', 'CREATE'),
    ('DEFAULT_USER', 'GW_ARCHIVE', 'READ'),
    ('DEFAULT_USER', 'GW_ARCHIVE', 'UPDATE'),
    ('DEFAULT_USER', 'GW_NOTICE', 'READ'),
    ('DEFAULT_USER', 'GW_OVERVIEW', 'READ'),
    ('DEFAULT_USER', 'GW_WORKSPACE', 'CREATE'),
    ('DEFAULT_USER', 'GW_WORKSPACE', 'READ'),
    ('DEFAULT_USER', 'GW_WORKSPACE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_COMMON', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_COMMON', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_COMMON', 'READ'),
    ('PLATFORM_ADMIN', 'CO_COMMON', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_COMPANY_INFO', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_COMPANY_INFO', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_COMPANY_INFO', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_COMPANY_INFO', 'READ'),
    ('PLATFORM_ADMIN', 'CO_COMPANY_INFO', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_COM_CODE', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_COM_CODE', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_COM_CODE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_COM_CODE', 'READ'),
    ('PLATFORM_ADMIN', 'CO_COM_CODE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_CUSTOMER', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_CUSTOMER', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_CUSTOMER', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_CUSTOMER', 'READ'),
    ('PLATFORM_ADMIN', 'CO_CUSTOMER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_LOCATION', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_LOCATION', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_LOCATION', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_LOCATION', 'READ'),
    ('PLATFORM_ADMIN', 'CO_LOCATION', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_MATERIAL', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_MATERIAL', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_MATERIAL', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_MATERIAL', 'READ'),
    ('PLATFORM_ADMIN', 'CO_MATERIAL', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_UPRICE', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_UPRICE', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_UPRICE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_UPRICE', 'READ'),
    ('PLATFORM_ADMIN', 'CO_UPRICE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_UPRICE_SALES', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_UPRICE_SALES', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_UPRICE_SALES', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_UPRICE_SALES', 'READ'),
    ('PLATFORM_ADMIN', 'CO_UPRICE_SALES', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_WAREHOUSE', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_WAREHOUSE', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_WAREHOUSE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_WAREHOUSE', 'READ'),
    ('PLATFORM_ADMIN', 'CO_WAREHOUSE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_WF_FORM', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_WF_FORM', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_WF_FORM', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_WF_FORM', 'READ'),
    ('PLATFORM_ADMIN', 'CO_WF_FORM', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_WORKDAY', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_WORKDAY', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_WORKDAY', 'READ'),
    ('PLATFORM_ADMIN', 'CO_WORKDAY', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_WORKFLOW', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_WORKFLOW', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_WORKFLOW', 'READ'),
    ('PLATFORM_ADMIN', 'CO_WORKFLOW', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD', 'READ'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_RECIPE', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_RECIPE', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_RECIPE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_RECIPE', 'READ'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_RECIPE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'CO_WORK_STD_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'DOC_READ', 'CREATE'),
    ('PLATFORM_ADMIN', 'DOC_READ', 'DELETE'),
    ('PLATFORM_ADMIN', 'DOC_READ', 'EXCEL'),
    ('PLATFORM_ADMIN', 'DOC_READ', 'READ'),
    ('PLATFORM_ADMIN', 'DOC_READ', 'UPDATE'),
    ('PLATFORM_ADMIN', 'DOC_WRITE', 'CREATE'),
    ('PLATFORM_ADMIN', 'DOC_WRITE', 'DELETE'),
    ('PLATFORM_ADMIN', 'DOC_WRITE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'DOC_WRITE', 'READ'),
    ('PLATFORM_ADMIN', 'DOC_WRITE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'BOARD_DELETE'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'BOARD_UPLOAD'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'BOARD_VIEW'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'BOARD_WRITE'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'CREATE'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'DELETE'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'READ'),
    ('PLATFORM_ADMIN', 'GW_ARCHIVE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'BOARD_DELETE'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'BOARD_UPLOAD'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'BOARD_VIEW'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'BOARD_WRITE'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'CREATE'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'DELETE'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'EXCEL'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'READ'),
    ('PLATFORM_ADMIN', 'GW_BOARD', 'UPDATE'),
    ('PLATFORM_ADMIN', 'GW_DOCUMENTS', 'CREATE'),
    ('PLATFORM_ADMIN', 'GW_DOCUMENTS', 'DELETE'),
    ('PLATFORM_ADMIN', 'GW_DOCUMENTS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'GW_DOCUMENTS', 'READ'),
    ('PLATFORM_ADMIN', 'GW_DOCUMENTS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'BOARD_DELETE'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'BOARD_UPLOAD'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'BOARD_VIEW'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'BOARD_WRITE'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'CREATE'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'DELETE'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'READ'),
    ('PLATFORM_ADMIN', 'GW_INFO_CENTER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'BOARD_DELETE'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'BOARD_UPLOAD'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'BOARD_VIEW'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'BOARD_WRITE'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'CREATE'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'DELETE'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'READ'),
    ('PLATFORM_ADMIN', 'GW_NOTICE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'GW_OVERVIEW', 'CREATE'),
    ('PLATFORM_ADMIN', 'GW_OVERVIEW', 'DELETE'),
    ('PLATFORM_ADMIN', 'GW_OVERVIEW', 'EXCEL'),
    ('PLATFORM_ADMIN', 'GW_OVERVIEW', 'READ'),
    ('PLATFORM_ADMIN', 'GW_OVERVIEW', 'SCHEDULE_COMPANY'),
    ('PLATFORM_ADMIN', 'GW_OVERVIEW', 'UPDATE'),
    ('PLATFORM_ADMIN', 'GW_WORKSPACE', 'CREATE'),
    ('PLATFORM_ADMIN', 'GW_WORKSPACE', 'DELETE'),
    ('PLATFORM_ADMIN', 'GW_WORKSPACE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'GW_WORKSPACE', 'READ'),
    ('PLATFORM_ADMIN', 'GW_WORKSPACE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'HR_INFO', 'CREATE'),
    ('PLATFORM_ADMIN', 'HR_INFO', 'DELETE'),
    ('PLATFORM_ADMIN', 'HR_INFO', 'READ'),
    ('PLATFORM_ADMIN', 'HR_INFO', 'UPDATE'),
    ('PLATFORM_ADMIN', 'HR_INFO_DEPARTMENT', 'CREATE'),
    ('PLATFORM_ADMIN', 'HR_INFO_DEPARTMENT', 'DELETE'),
    ('PLATFORM_ADMIN', 'HR_INFO_DEPARTMENT', 'EXCEL'),
    ('PLATFORM_ADMIN', 'HR_INFO_DEPARTMENT', 'READ'),
    ('PLATFORM_ADMIN', 'HR_INFO_DEPARTMENT', 'UPDATE'),
    ('PLATFORM_ADMIN', 'HR_INFO_EMPLOYEE', 'CREATE'),
    ('PLATFORM_ADMIN', 'HR_INFO_EMPLOYEE', 'DELETE'),
    ('PLATFORM_ADMIN', 'HR_INFO_EMPLOYEE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'HR_INFO_EMPLOYEE', 'READ'),
    ('PLATFORM_ADMIN', 'HR_INFO_EMPLOYEE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'HR_INFO_ORDER', 'CREATE'),
    ('PLATFORM_ADMIN', 'HR_INFO_ORDER', 'DELETE'),
    ('PLATFORM_ADMIN', 'HR_INFO_ORDER', 'EXCEL'),
    ('PLATFORM_ADMIN', 'HR_INFO_ORDER', 'READ'),
    ('PLATFORM_ADMIN', 'HR_INFO_ORDER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_ARRIVAL_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_ORDER_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_OUTBOUND_REQUEST_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_PURCHASE', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_PURCHASE', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_PURCHASE', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_PURCHASE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CLOSING', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_RECEIPT_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CONFIRM', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'MATERIALS_REQUEST_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ORDER_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'ORDER_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'ORDER_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ORDER_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'ORDER_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ORDER_MNG', 'CREATE'),
    ('PLATFORM_ADMIN', 'ORDER_MNG', 'DELETE'),
    ('PLATFORM_ADMIN', 'ORDER_MNG', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ORDER_MNG', 'READ'),
    ('PLATFORM_ADMIN', 'ORDER_MNG', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ORDER_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'ORDER_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'ORDER_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ORDER_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'ORDER_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT', 'READ'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT_ASSET', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT_ASSET', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT_ASSET', 'EXCEL'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT_ASSET', 'READ'),
    ('PLATFORM_ADMIN', 'PR_EQUIPMENT_ASSET', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_MASTER', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_MASTER', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_MASTER', 'READ'),
    ('PLATFORM_ADMIN', 'PR_MASTER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_ORDER', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_ORDER', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_ORDER', 'READ'),
    ('PLATFORM_ADMIN', 'PR_ORDER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_ORDER_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_ORDER_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_ORDER_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'PR_ORDER_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'PR_ORDER_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_ORDER_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_ORDER_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_ORDER_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'PR_ORDER_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'PR_ORDER_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_PROCESS', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_PROCESS', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_PROCESS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'PR_PROCESS', 'READ'),
    ('PLATFORM_ADMIN', 'PR_PROCESS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_PROCESS_DEFECT', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_PROCESS_DEFECT', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_PROCESS_DEFECT', 'EXCEL'),
    ('PLATFORM_ADMIN', 'PR_PROCESS_DEFECT', 'READ'),
    ('PLATFORM_ADMIN', 'PR_PROCESS_DEFECT', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PR_WORKPLACE_WORKER', 'CREATE'),
    ('PLATFORM_ADMIN', 'PR_WORKPLACE_WORKER', 'DELETE'),
    ('PLATFORM_ADMIN', 'PR_WORKPLACE_WORKER', 'EXCEL'),
    ('PLATFORM_ADMIN', 'PR_WORKPLACE_WORKER', 'READ'),
    ('PLATFORM_ADMIN', 'PR_WORKPLACE_WORKER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'PURCHASE_CALENDAR', 'CREATE'),
    ('PLATFORM_ADMIN', 'PURCHASE_CALENDAR', 'DELETE'),
    ('PLATFORM_ADMIN', 'PURCHASE_CALENDAR', 'EXCEL'),
    ('PLATFORM_ADMIN', 'PURCHASE_CALENDAR', 'READ'),
    ('PLATFORM_ADMIN', 'PURCHASE_CALENDAR', 'UPDATE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT', 'CREATE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT', 'DELETE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT', 'READ'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT', 'UPDATE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'QUALITY_INSPECT_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_CALENDAR', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_CALENDAR', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_CALENDAR', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_CALENDAR', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_CALENDAR', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_PLAN_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_DELIVERY_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_DESTINATION', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_DESTINATION', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_DESTINATION', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_DESTINATION', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_DESTINATION', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_MASTER', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_MASTER', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_MASTER', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_MASTER', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_QUOTATION_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE_CLOSING', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE_CLOSING', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE_CLOSING', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE_CLOSING', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_REVENUE_CLOSING', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'SALES_STATEMENT_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'STOCK_CLOSING', 'CREATE'),
    ('PLATFORM_ADMIN', 'STOCK_CLOSING', 'DELETE'),
    ('PLATFORM_ADMIN', 'STOCK_CLOSING', 'EXCEL'),
    ('PLATFORM_ADMIN', 'STOCK_CLOSING', 'READ'),
    ('PLATFORM_ADMIN', 'STOCK_CLOSING', 'UPDATE'),
    ('PLATFORM_ADMIN', 'STOCK_MANAGE', 'CREATE'),
    ('PLATFORM_ADMIN', 'STOCK_MANAGE', 'DELETE'),
    ('PLATFORM_ADMIN', 'STOCK_MANAGE', 'READ'),
    ('PLATFORM_ADMIN', 'STOCK_MANAGE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_CREATE', 'CREATE'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_CREATE', 'DELETE'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_CREATE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_CREATE', 'READ'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_CREATE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'STOCK_OPENING_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'STOCK_STATUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'STOCK_STATUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'STOCK_STATUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'STOCK_STATUS', 'READ'),
    ('PLATFORM_ADMIN', 'STOCK_STATUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ST_ACCOUNTS', 'CREATE'),
    ('PLATFORM_ADMIN', 'ST_ACCOUNTS', 'DELETE'),
    ('PLATFORM_ADMIN', 'ST_ACCOUNTS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ST_ACCOUNTS', 'READ'),
    ('PLATFORM_ADMIN', 'ST_ACCOUNTS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ST_MENUS', 'CREATE'),
    ('PLATFORM_ADMIN', 'ST_MENUS', 'DELETE'),
    ('PLATFORM_ADMIN', 'ST_MENUS', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ST_MENUS', 'READ'),
    ('PLATFORM_ADMIN', 'ST_MENUS', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ST_MODULE', 'CREATE'),
    ('PLATFORM_ADMIN', 'ST_MODULE', 'DELETE'),
    ('PLATFORM_ADMIN', 'ST_MODULE', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ST_MODULE', 'READ'),
    ('PLATFORM_ADMIN', 'ST_MODULE', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ST_ROLES', 'CREATE'),
    ('PLATFORM_ADMIN', 'ST_ROLES', 'DELETE'),
    ('PLATFORM_ADMIN', 'ST_ROLES', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ST_ROLES', 'READ'),
    ('PLATFORM_ADMIN', 'ST_ROLES', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM', 'CREATE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM', 'DELETE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM', 'READ'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_HISTORY', 'CREATE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_HISTORY', 'DELETE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_HISTORY', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_HISTORY', 'READ'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_HISTORY', 'UPDATE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_POLICY', 'CREATE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_POLICY', 'DELETE'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_POLICY', 'EXCEL'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_POLICY', 'READ'),
    ('PLATFORM_ADMIN', 'ST_SYSTEM_POLICY', 'UPDATE')
) v(role_code, menu_code, permission_code)
JOIN public.tb_role r ON r.role_code = v.role_code
JOIN public.tb_menu m ON m.menu_code = v.menu_code
JOIN public.tb_permission p ON p.permission_code = v.permission_code;

-- 공통코드 그룹
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'ATTACHMENT_DOC_BUSINESS', '첨부문서업무', '', 0, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'ATTACHMENT_DOC_TYPE', '첨부문서구분', '', 0, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'BIRTH_CALENDAR', '생일 구분', '생일 양력/음력 구분', 230, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'BOX_TYPE', '카툰박스종류', '카툰박스의 종류', 0, 'Y', 'COMMON', 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'CHANGE_ACTION', '변경 구분', 'history-code-seed:20261202-001', 280, 'Y', 'SETTINGS', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'CHANGE_DOC_TYPE', '변경 이력 문서 종류', 'history-code-seed:20261202-001', 281, 'Y', 'SETTINGS', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'CHANGE_MODULE', '변경 이력 모듈', 'history-hierarchy-seed:20261202-010', 280, 'Y', 'SETTINGS', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'COUNTRY', '국가', '국가 공통코드', 0, 'Y', NULL, 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'CURRENCY', '통화', '통화 공통코드', 0, 'Y', NULL, 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'EMPLOYMENT_TYPE', '근무형태', '사원 근무형태(정규/외주)', 220, 'Y', NULL, 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'EQUIPMENT_ACCOUNT_TYPE', '설비 회계자산구분', '자산등록 회계자산구분(기존 MES 유형자산 계정 122xx01)', 0, 'Y', 'PRODUCTION', 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'EQUIPMENT_KIND', '설비 자산 구분', '자산등록 구분(기존 MES 대분류 TPR161)', 0, 'Y', 'PRODUCTION', 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'EQUIPMENT_REPAIR_TYPE', '설비 수리 구분', '자산등록 수리이력 구분(기존 MES 설비구분 911)', 0, 'Y', 'PRODUCTION', 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'EQUIPMENT_STATUS', '설비 자산 상태', '자산등록 상태(기존 MES 자산상태 919)', 0, 'Y', 'PRODUCTION', 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'EXPIRY_STATUS', '소비기한 기준', '소비기한 계산 단위', 80, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GENDER', '성별', '사원 성별', 200, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'INCOTERMS', 'Incoterms', 'quotation-code-seed:20261117-006', 240, 'Y', 'SALES', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'ITEM_TYPE', '품목 계정', '제품/반제품/상품/원재료/부재료/소모품 구분', 0, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'ITEM_UNIT', '품목 단위', '품목 단위', 0, 'Y', NULL, 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'LEVEL', '직급', '직급 공통코드', 0, 'Y', NULL, 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'MAIL_STATUS', '메일 발송 상태', 'history-code-seed:20261202-001', 282, 'Y', 'SETTINGS', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'MAIL_TYPE', '메일 종류', 'history-code-seed:20261202-001', 283, 'Y', 'SETTINGS', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'MATERIAL_DIVISION', '품목구분', '', 45, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'MATERIAL_TYPE', '품목 유형', '', 40, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'NATIVE_TYPE', '내외국인', '사원 내국인/외국인 구분', 210, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'NOTICE_GUBUN', '공지사항 구분', '', 0, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'PAYMENT_TERM', '결제조건', 'quotation-code-seed:20261117-006', 250, 'Y', 'SALES', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'POSITION', '직위', '사원 직위(회장~사원). 직급(LEVEL)과 별개', 240, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'PURCHASE_ORDER_TYPE', '발주구분', '구매요청확정/발주 시 발주 성격 구분', 100, 'Y', 'MATERIALS', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'PURCHASE_TAX_TYPE', '부가세구분', '발주 품목의 부가세 과세 구분', 120, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'PURCHASE_USE_TYPE', '사용용도', '구매요청 품목의 사용 목적', 110, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SALES_DELIVERY_METHOD', '배송방법', 'sales-order-code-seed:20261117-015', 270, 'Y', 'SALES', 'N');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SALES_LINE_STATUS', '수주 라인 진행상태', '수주 상세 라인별 진행 단계. 서버가 출하계획·출하·명세서·매출마감 이벤트로 자동 갱신하며 상세코드는 변경할 수 없다.', 0, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SALES_ORDER_STATUS', '수주 진행상태', 'sales-order-code-seed:20261117-015', 260, 'Y', 'SALES', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SALES_ORDER_TYPE', '수주구분', 'sales-order-code-seed:20261208-1102', 300, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SALES_RECEIPT_METHOD', '접수방법', 'sales-order-code-seed:20261208-1102', 290, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'SALES_TAX_TYPE', '부가세구분', 'sales-tax-type-seed:20261208-1104', 310, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'STORE_METHOD', '보관 방법', '', 50, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WAREHOUSE_TYPE', '창고구분', '창고속성', 0, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WF_ARCHIVE_CATEGORY', '자료실 분류', '', 0, 'Y', 'GROUPWARE', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WF_DOC_CATEGORY', '문서구분(그룹웨어)', '', 0, 'Y', 'GROUPWARE', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WF_FORM_CATEGORY', '기안양식 분류', '기안양식 분류 공통코드 (20261001_001)', 10, 'Y', 'GROUPWARE', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WF_FORM_CYCLE', '기안양식 등록주기', '기안양식 등록주기 공통코드 (20261001_001)', 20, 'Y', 'GROUPWARE', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WORKDAY_TYPE', '업무일 유형', '업무일관리 날짜 유형', 0, 'Y', 'COMMON', 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WORK_STANDARD_BOM_TYPE', '작업표준서 BOM구분', '', 0, 'Y', NULL, 'Y');
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WORK_STANDARD_CHANGE_TYPE', '작업표준서 변경구분', '', 0, 'Y', NULL, 'Y');
UPDATE public.tb_common_code_group SET parent_group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_BUSINESS') WHERE group_code = 'ATTACHMENT_DOC_TYPE';
UPDATE public.tb_common_code_group SET parent_group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE') WHERE group_code = 'CHANGE_DOC_TYPE';

-- 공통코드 항목
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_BUSINESS'), 'CUSTOMER', '거래처', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_BUSINESS'), 'MATERIAL', '품목', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_TYPE'), 'BUSINESS_REGISTRATION', '사업자등록증', '', 2, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_TYPE'), 'OTHER', '기타', '', 3, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_TYPE'), 'TRANSACTION_STATEMENT', '거래명세서', '', 1, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'BIRTH_CALENDAR'), 'LUNAR', '음력', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'BIRTH_CALENDAR'), 'SOLAR', '양력', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'BOX_TYPE'), '001', 'A타입박스', '(200x150X80)', 0, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'BOX_TYPE'), '002', 'B타입박스', '(350x200X50)', 0, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_ACTION'), 'CREATE', '등록', 'history-code-seed:20261202-001', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_ACTION'), 'DELETE', '삭제', 'history-code-seed:20261202-001', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_ACTION'), 'UPDATE', '변경', 'history-code-seed:20261202-001', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'APPROVAL_DOCUMENT', '전자결재 문서', 'history-code-seed:20261214-002', 190, 'Y', 'EA');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'BOARD_ARCHIVE', '자료실', 'history-code-seed:20261214-002', 210, 'Y', 'AR');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'CUSTOMER', '거래처', 'history-code-seed:20261202-007', 140, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'DEPARTMENT', '부서', 'history-code-seed:20261202-007', 160, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'EMPLOYEE', '사원', 'history-code-seed:20261202-005', 130, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'ITEM_PURCHASE_PRICE', '매입단가', 'history-code-seed:20261202-002', 110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'ITEM_SALES_PRICE', '매출단가', 'history-code-seed:20261202-002', 120, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'MATERIAL', '품목', 'history-code-seed:20261202-002', 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'NOTICE', '공지사항', 'history-code-seed:20261214-002', 200, 'Y', 'NT');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PRODUCTION_BATCH', '배합계획', 'history-code-seed:20261214-0001', 200, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PRODUCTION_PACKAGE', '포장계획', 'history-code-seed:20261214-0001', 190, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PURCHASE_ARRIVAL', '가입고', 'history-code-seed:20261202-002', 50, 'Y', 'MP');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PURCHASE_CONFIRM', '구매요청확정', 'history-code-seed:20261202-002', 30, 'Y', 'MC');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PURCHASE_ORDER', '발주', 'history-code-seed:20261202-002', 40, 'Y', 'PO');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PURCHASE_OUTBOUND', '출고', 'history-code-seed:20261202-002', 80, 'Y', 'MO');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PURCHASE_OUTBOUND_REQUEST', '출고의뢰', 'history-code-seed:20261202-002', 70, 'Y', 'MQ');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PURCHASE_RECEIPT', '입고', 'history-code-seed:20261202-002', 60, 'Y', 'MI');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'PURCHASE_REQUEST', '구매요청', 'history-code-seed:20261202-002', 20, 'Y', 'MR');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'QUALITY_INSPECTION', '수입검사', 'history-code-seed:20261202-002', 90, 'Y', 'QI');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'SALES_DELIVERY', '출하등록', '', 40, 'Y', 'SD');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'SALES_DELIVERY_PLAN', '출하계획', '', 30, 'Y', 'DP');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'SALES_DESTINATION', '납품처', 'sales-delete-audit:20261203-010', 60, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'SALES_ORDER', '수주', 'history-code-seed:20261202-001', 10, 'Y', 'SO');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'SALES_QUOTATION', '견적', '', 20, 'Y', 'QT');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'SALES_STATEMENT', '거래명세서', '', 50, 'Y', 'TS');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'STOCK_OPENING', '기초재고', 'history-code-seed:20261205-001', 180, 'Y', 'SB');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'WAREHOUSE', '창고', 'history-code-seed:20261202-007', 150, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'WAREHOUSE_LOCATION', 'Location', 'history-code-seed:20261204-003', 170, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'WORKSPACE_POST', '협업공간 글', 'history-code-seed:20261214-002', 220, 'Y', 'WS');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE'), 'WORK_STANDARD', '작업표준서', 'history-code-seed:20261203-004', 140, 'Y', 'WS');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'COMMON', '기준정보', 'history-hierarchy-seed:20261202-010', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'GROUPWARE', '그룹웨어', 'history-code-seed:20261214-002', 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'HR', '인사관리', '', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'MATERIALS', '구매자재', 'history-hierarchy-seed:20261202-010', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'PRODUCTION', '생산관리', 'history-code-seed:20261214-0001', 70, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'QUALITY', '품질', 'history-hierarchy-seed:20261202-010', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'SALES', '영업관리', 'history-hierarchy-seed:20261202-010', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_MODULE'), 'STOCK', '재고관리', '', 25, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ABW', '아루바', 'AW · Aruba', 1340, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'AFG', '아프가니스탄', 'AF · Afghanistan', 1420, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'AGO', '앙골라', 'AO · Angola', 1460, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'AIA', '앵귈라', 'AI · Anguilla', 1480, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ALA', '올란드 제도', 'AX · Åland Islands', 1630, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ALB', '알바니아', 'AL · Albania', 1440, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'AND', '안도라', 'AD · Andorra', 1430, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ARE', '아랍에미리트', 'AE · United Arab Emirates', 1330, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ARG', '아르헨티나', 'AR · Argentina', 1360, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ARM', '아르메니아', 'AM · Armenia', 1350, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ASM', '아메리칸 사모아', 'AS · American Samoa', 1370, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ATA', '남극 대륙', 'AQ · Antarctica', 180, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ATF', '프랑스령 남방 지역', 'TF · French Southern Territories', 2410, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ATG', '앤티가 바부다', 'AG · Antigua & Barbuda', 1470, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'AUS', '오스트레일리아', 'AU · Australia', 1600, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'AUT', '오스트리아', 'AT · Austria', 1610, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'AZE', '아제르바이잔', 'AZ · Azerbaijan', 1410, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BDI', '부룬디', 'BI · Burundi', 920, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BEL', '벨기에', 'BE · Belgium', 860, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BEN', '베냉', 'BJ · Benin', 830, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BES', '네덜란드령 카리브', 'BQ · Caribbean Netherlands', 220, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BFA', '부르키나파소', 'BF · Burkina Faso', 930, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BGD', '방글라데시', 'BD · Bangladesh', 810, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BGR', '불가리아', 'BG · Bulgaria', 990, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BHR', '바레인', 'BH · Bahrain', 770, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BHS', '바하마', 'BS · Bahamas', 800, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BIH', '보스니아 헤르체고비나', 'BA · Bosnia & Herzegovina', 890, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BLM', '생바르텔레미', 'BL · St. Barthélemy', 1080, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BLR', '벨라루스', 'BY · Belarus', 870, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BLZ', '벨리즈', 'BZ · Belize', 880, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BMU', '버뮤다', 'BM · Bermuda', 820, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BOL', '볼리비아', 'BO · Bolivia', 910, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BRA', '브라질', 'BR · Brazil', 1000, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BRB', '바베이도스', 'BB · Barbados', 780, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BRN', '브루나이', 'BN · Brunei', 1010, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BTN', '부탄', 'BT · Bhutan', 950, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BVT', '부베섬', 'BV · Bouvet Island', 940, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'BWA', '보츠와나', 'BW · Botswana', 900, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CAF', '중앙 아프리카 공화국', 'CF · Central African Republic', 1840, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CAN', '캐나다', 'CA · Canada', 1960, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CCK', '코코스 제도', 'CC · Cocos (Keeling) Islands', 2010, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CHE', '스위스', 'CH · Switzerland', 1250, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CHL', '칠레', 'CL · Chile', 1900, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CHN', '중국', 'CN · China', 1830, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CIV', '코트디부아르', 'CI · Côte d’Ivoire', 2020, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CMR', '카메룬', 'CM · Cameroon', 1910, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'COD', '콩고-킨샤사', 'CD · Congo - Kinshasa', 2050, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'COG', '콩고-브라자빌', 'CG · Congo - Brazzaville', 2040, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'COK', '쿡 제도', 'CK · Cook Islands', 2080, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'COL', '콜롬비아', 'CO · Colombia', 2030, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'COM', '코모로', 'KM · Comoros', 1990, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CPV', '카보베르데', 'CV · Cape Verde', 1920, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CRI', '코스타리카', 'CR · Costa Rica', 2000, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CUB', '쿠바', 'CU · Cuba', 2060, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CUW', '퀴라소', 'CW · Curaçao', 2090, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CXR', '크리스마스섬', 'CX · Christmas Island', 2110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CYM', '케이맨 제도', 'KY · Cayman Islands', 1980, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CYP', '키프로스', 'CY · Cyprus', 2140, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'CZE', '체코', 'CZ · Czechia', 1890, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'DEU', '독일', 'DE · Germany', 350, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'DJI', '지부티', 'DJ · Djibouti', 1850, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'DMA', '도미니카', 'DM · Dominica', 330, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'DNK', '덴마크', 'DK · Denmark', 320, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'DOM', '도미니카 공화국', 'DO · Dominican Republic', 340, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'DZA', '알제리', 'DZ · Algeria', 1450, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ECU', '에콰도르', 'EC · Ecuador', 1520, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'EGY', '이집트', 'EG · Egypt', 1730, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ERI', '에리트리아', 'ER · Eritrea', 1490, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ESH', '서사하라', 'EH · Western Sahara', 1100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ESP', '스페인', 'ES · Spain', 1260, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'EST', '에스토니아', 'EE · Estonia', 1510, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ETH', '에티오피아', 'ET · Ethiopia', 1530, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'FIN', '핀란드', 'FI · Finland', 2440, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'FJI', '피지', 'FJ · Fiji', 2430, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'FLK', '포클랜드 제도', 'FK · Falkland Islands', 2360, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'FRA', '프랑스', 'FR · France', 2390, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'FRO', '페로 제도', 'FO · Faroe Islands', 2330, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'FSM', '미크로네시아', 'FM · Micronesia', 750, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GAB', '가봉', 'GA · Gabon', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GBR', '영국', 'GB · United Kingdom', 1550, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GEO', '조지아', 'GE · Georgia', 1820, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GGY', '건지', 'GG · Guernsey', 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GHA', '가나', 'GH · Ghana', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GIB', '지브롤터', 'GI · Gibraltar', 1860, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GIN', '기니', 'GN · Guinea', 130, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GLP', '과들루프', 'GP · Guadeloupe', 70, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GMB', '감비아', 'GM · Gambia', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GNB', '기니비사우', 'GW · Guinea-Bissau', 140, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GNQ', '적도 기니', 'GQ · Equatorial Guinea', 1810, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GRC', '그리스', 'GR · Greece', 110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GRD', '그레나다', 'GD · Grenada', 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GRL', '그린란드', 'GL · Greenland', 120, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GTM', '과테말라', 'GT · Guatemala', 80, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GUF', '프랑스령 기아나', 'GF · French Guiana', 2400, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GUM', '괌', 'GU · Guam', 90, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'GUY', '가이아나', 'GY · Guyana', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'HKG', '홍콩(중국 특별행정구)', 'HK · Hong Kong SAR China', 2490, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'HMD', '허드 맥도널드 제도', 'HM · Heard & McDonald Islands', 2470, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'HND', '온두라스', 'HN · Honduras', 1620, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'HRV', '크로아티아', 'HR · Croatia', 2100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'HTI', '아이티', 'HT · Haiti', 1390, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'HUN', '헝가리', 'HU · Hungary', 2480, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'IDN', '인도네시아', 'ID · Indonesia', 1760, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'IMN', '맨섬', 'IM · Isle of Man', 580, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'IND', '인도', 'IN · India', 1750, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'IOT', '영국령 인도양 식민지', 'IO · British Indian Ocean Territory', 1570, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'IRL', '아일랜드', 'IE · Ireland', 1400, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'IRN', '이란', 'IR · Iran', 1710, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'IRQ', '이라크', 'IQ · Iraq', 1700, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ISL', '아이슬란드', 'IS · Iceland', 1380, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ISR', '이스라엘', 'IL · Israel', 1720, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ITA', '이탈리아', 'IT · Italy', 1740, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'JAM', '자메이카', 'JM · Jamaica', 1780, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'JEY', '저지', 'JE · Jersey', 1800, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'JOR', '요르단', 'JO · Jordan', 1650, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'JPN', '일본', 'JP · Japan', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KAZ', '카자흐스탄', 'KZ · Kazakhstan', 1930, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KEN', '케냐', 'KE · Kenya', 1970, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KGZ', '키르기스스탄', 'KG · Kyrgyzstan', 2120, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KHM', '캄보디아', 'KH · Cambodia', 1950, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KIR', '키리바시', 'KI · Kiribati', 2130, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KNA', '세인트키츠 네비스', 'KN · St. Kitts & Nevis', 1160, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KOR', '대한민국', 'KR · South Korea', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'KWT', '쿠웨이트', 'KW · Kuwait', 2070, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LAO', '라오스', 'LA · Laos', 370, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LBN', '레바논', 'LB · Lebanon', 410, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LBR', '라이베리아', 'LR · Liberia', 380, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LBY', '리비아', 'LY · Libya', 470, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LCA', '세인트루시아', 'LC · St. Lucia', 1140, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LIE', '리히텐슈타인', 'LI · Liechtenstein', 490, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LKA', '스리랑카', 'LK · Sri Lanka', 1220, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LSO', '레소토', 'LS · Lesotho', 420, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LTU', '리투아니아', 'LT · Lithuania', 480, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LUX', '룩셈부르크', 'LU · Luxembourg', 450, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'LVA', '라트비아', 'LV · Latvia', 390, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MAC', '마카오(중국 특별행정구)', 'MO · Macao SAR China', 540, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MAF', '생마르탱', 'MF · St. Martin', 1070, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MAR', '모로코', 'MA · Morocco', 610, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MCO', '모나코', 'MC · Monaco', 600, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MDA', '몰도바', 'MD · Moldova', 670, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MDG', '마다가스카르', 'MG · Madagascar', 500, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MDV', '몰디브', 'MV · Maldives', 680, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MEX', '멕시코', 'MX · Mexico', 590, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MHL', '마셜 제도', 'MH · Marshall Islands', 520, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MKD', '북마케도니아', 'MK · North Macedonia', 970, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MLI', '말리', 'ML · Mali', 570, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MLT', '몰타', 'MT · Malta', 690, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MMR', '미얀마', 'MM · Myanmar (Burma)', 740, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MNE', '몬테네그로', 'ME · Montenegro', 650, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MNG', '몽골', 'MN · Mongolia', 700, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MNP', '북마리아나제도', 'MP · Northern Mariana Islands', 960, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MOZ', '모잠비크', 'MZ · Mozambique', 640, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MRT', '모리타니', 'MR · Mauritania', 630, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MSR', '몬트세라트', 'MS · Montserrat', 660, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MTQ', '마르티니크', 'MQ · Martinique', 510, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MUS', '모리셔스', 'MU · Mauritius', 620, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MWI', '말라위', 'MW · Malawi', 550, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MYS', '말레이시아', 'MY · Malaysia', 560, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'MYT', '마요트', 'YT · Mayotte', 530, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NAM', '나미비아', 'NA · Namibia', 150, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NCL', '뉴칼레도니아', 'NC · New Caledonia', 270, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NER', '니제르', 'NE · Niger', 290, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NFK', '노퍽섬', 'NF · Norfolk Island', 250, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NGA', '나이지리아', 'NG · Nigeria', 170, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NIC', '니카라과', 'NI · Nicaragua', 300, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NIU', '니우에', 'NU · Niue', 280, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NLD', '네덜란드', 'NL · Netherlands', 210, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NOR', '노르웨이', 'NO · Norway', 240, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NPL', '네팔', 'NP · Nepal', 230, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NRU', '나우루', 'NR · Nauru', 160, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'NZL', '뉴질랜드', 'NZ · New Zealand', 260, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'OMN', '오만', 'OM · Oman', 1590, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PAK', '파키스탄', 'PK · Pakistan', 2290, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PAN', '파나마', 'PA · Panama', 2270, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PCN', '핏케언 제도', 'PN · Pitcairn Islands', 2460, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PER', '페루', 'PE · Peru', 2340, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PHL', '필리핀', 'PH · Philippines', 2450, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PLW', '팔라우', 'PW · Palau', 2310, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PNG', '파푸아뉴기니', 'PG · Papua New Guinea', 2300, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'POL', '폴란드', 'PL · Poland', 2370, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PRI', '푸에르토리코', 'PR · Puerto Rico', 2380, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PRK', '북한', 'KP · North Korea', 980, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PRT', '포르투갈', 'PT · Portugal', 2350, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PRY', '파라과이', 'PY · Paraguay', 2280, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PSE', '팔레스타인 지구', 'PS · Palestinian Territories', 2320, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'PYF', '프랑스령 폴리네시아', 'PF · French Polynesia', 2420, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'QAT', '카타르', 'QA · Qatar', 1940, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'REU', '레위니옹', 'RE · Réunion', 430, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ROU', '루마니아', 'RO · Romania', 440, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'RUS', '러시아', 'RU · Russia', 400, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'RWA', '르완다', 'RW · Rwanda', 460, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SAU', '사우디아라비아', 'SA · Saudi Arabia', 1030, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SDN', '수단', 'SD · Sudan', 1200, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SEN', '세네갈', 'SN · Senegal', 1110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SGP', '싱가포르', 'SG · Singapore', 1320, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SGS', '사우스조지아 사우스샌드위치 제도', 'GS · South Georgia & South Sandwich Islands', 1040, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SHN', '세인트헬레나', 'SH · St. Helena', 1170, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SJM', '스발바르제도-얀마웬섬', 'SJ · Svalbard & Jan Mayen', 1230, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SLB', '솔로몬 제도', 'SB · Solomon Islands', 1190, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SLE', '시에라리온', 'SL · Sierra Leone', 1300, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SLV', '엘살바도르', 'SV · El Salvador', 1540, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SMR', '산마리노', 'SM · San Marino', 1050, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SOM', '소말리아', 'SO · Somalia', 1180, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SPM', '생피에르 미클롱', 'PM · St. Pierre & Miquelon', 1090, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SRB', '세르비아', 'RS · Serbia', 1120, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SSD', '남수단', 'SS · South Sudan', 190, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'STP', '상투메 프린시페', 'ST · São Tomé & Príncipe', 1060, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SUR', '수리남', 'SR · Suriname', 1210, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SVK', '슬로바키아', 'SK · Slovakia', 1270, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SVN', '슬로베니아', 'SI · Slovenia', 1280, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SWE', '스웨덴', 'SE · Sweden', 1240, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SWZ', '에스와티니', 'SZ · Eswatini', 1500, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SXM', '신트마르턴', 'SX · Sint Maarten', 1310, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SYC', '세이셸', 'SC · Seychelles', 1130, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'SYR', '시리아', 'SY · Syria', 1290, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TCA', '터크스 케이커스 제도', 'TC · Turks & Caicos Islands', 2180, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TCD', '차드', 'TD · Chad', 1880, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TGO', '토고', 'TG · Togo', 2190, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'THA', '태국', 'TH · Thailand', 2170, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TJK', '타지키스탄', 'TJ · Tajikistan', 2150, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TKL', '토켈라우', 'TK · Tokelau', 2200, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TKM', '투르크메니스탄', 'TM · Turkmenistan', 2220, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TLS', '동티모르', 'TL · Timor-Leste', 360, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TON', '통가', 'TO · Tonga', 2210, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TTO', '트리니다드 토바고', 'TT · Trinidad & Tobago', 2260, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TUN', '튀니지', 'TN · Tunisia', 2240, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TUR', '튀르키예', 'TR · Türkiye', 2250, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TUV', '투발루', 'TV · Tuvalu', 2230, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TWN', '대만', 'TW · Taiwan', 310, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'TZA', '탄자니아', 'TZ · Tanzania', 2160, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'UGA', '우간다', 'UG · Uganda', 1660, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'UKR', '우크라이나', 'UA · Ukraine', 1690, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'UMI', '미국령 해외 제도', 'UM · U.S. Outlying Islands', 730, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'URY', '우루과이', 'UY · Uruguay', 1670, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'USA', '미국', 'US · United States', 710, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'UZB', '우즈베키스탄', 'UZ · Uzbekistan', 1680, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'VAT', '바티칸 시국', 'VA · Vatican City', 790, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'VCT', '세인트빈센트그레나딘', 'VC · St. Vincent & Grenadines', 1150, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'VEN', '베네수엘라', 'VE · Venezuela', 840, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'VGB', '영국령 버진아일랜드', 'VG · British Virgin Islands', 1560, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'VIR', '미국령 버진아일랜드', 'VI · U.S. Virgin Islands', 720, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'VNM', '베트남', 'VN · Vietnam', 850, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'VUT', '바누아투', 'VU · Vanuatu', 760, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'WLF', '왈리스-푸투나 제도', 'WF · Wallis & Futuna', 1640, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'WSM', '사모아', 'WS · Samoa', 1020, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'YEM', '예멘', 'YE · Yemen', 1580, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ZAF', '남아프리카', 'ZA · South Africa', 200, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ZMB', '잠비아', 'ZM · Zambia', 1790, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'COUNTRY'), 'ZWE', '짐바브웨', 'ZW · Zimbabwe', 1870, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CURRENCY'), 'CNY', 'CNY', '중국 (위안)', 5, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CURRENCY'), 'EUR', 'EUR', '유로존 (유로)', 3, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CURRENCY'), 'GBP', 'GBP', '영국 (파운드)', 6, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CURRENCY'), 'JPY', 'JPY', '일본 (엔)', 4, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CURRENCY'), 'KRW', 'KRW', '대한민국 (원)', 1, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CURRENCY'), 'USD', 'USD', '미국 (달러)', 2, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EMPLOYMENT_TYPE'), 'OUTSOURCED', '외주', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EMPLOYMENT_TYPE'), 'REGULAR', '정규', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1220101', '토지', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1220301', '건물', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1220501', '구축물', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1220701', '기계장치', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1220901', '차량운반구', NULL, 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1221101', '공구와기구', NULL, 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1221301', '비품', NULL, 70, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1221501', '시설장치', NULL, 80, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1221701', '사용권자산', NULL, 90, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1221901', '설비자산', NULL, 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1222101', '건설중인자산', NULL, 110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1222201', '기타자산', NULL, 120, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_ACCOUNT_TYPE'), '1222401', '미착기계', NULL, 130, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000001', '검사설비', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000002', '시설설비', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000003', '계측기', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000004', '비품', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000005', '전산자산', NULL, 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000007', '자산매각', NULL, 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000008', '토지건물', NULL, 70, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000009', 'N/A', NULL, 80, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000016', '관리-업무', NULL, 90, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000017', '기계설비', NULL, 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '000018', '기계설비(2)', NULL, 110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '00017', '전산자산', '', 0, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_KIND'), '19', '사출금형', NULL, 120, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_REPAIR_TYPE'), '001', '전자', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_STATUS'), '0', '정상', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_STATUS'), '1', '불량', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_STATUS'), '2', '분실', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_STATUS'), '3', '수리', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_STATUS'), '4', '반출', NULL, 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EQUIPMENT_STATUS'), '5', '폐기대기', NULL, 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EXPIRY_STATUS'), 'DAY', '일', '제조일 + N일', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EXPIRY_STATUS'), 'MONTH', '개월', '제조일 + N개월', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EXPIRY_STATUS'), 'NONE', '없음', '소비기한 미관리', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'EXPIRY_STATUS'), 'YEAR', '년', '제조일 + N년', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'GENDER'), 'FEMALE', '여', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'GENDER'), 'MALE', '남', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'CFR', 'CFR', 'quotation-code-seed:20261117-006', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'CIF', 'CIF', 'quotation-code-seed:20261117-006', 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'CIP', 'CIP', 'quotation-code-seed:20261117-006', 80, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'CPT', 'CPT', 'quotation-code-seed:20261117-006', 70, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'DAP', 'DAP', 'quotation-code-seed:20261117-006', 90, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'DDP', 'DDP', 'quotation-code-seed:20261117-006', 110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'DPU', 'DPU', 'quotation-code-seed:20261117-006', 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'EXW', 'EXW', 'quotation-code-seed:20261117-006', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'FAS', 'FAS', 'quotation-code-seed:20261117-006', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'FCA', 'FCA', 'quotation-code-seed:20261117-006', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'INCOTERMS'), 'FOB', 'FOB', 'quotation-code-seed:20261117-006', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_TYPE'), 'GOODS', '상품', '', 0, 'Y', 'G');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_TYPE'), 'INTANGIBLE', '무형자산', '', 0, 'Y', 'I');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_TYPE'), 'PRODUCT', '제품', '', 0, 'Y', 'P');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_TYPE'), 'RAW', '원재료', '', 0, 'Y', 'R');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_TYPE'), 'SEMI', '반제품', '', 0, 'Y', 'C');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_TYPE'), 'SUB', '부재료', '', 0, 'Y', 'S');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_TYPE'), 'SUPPLY', '소모품', '', 0, 'Y', 'S');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'BOX', 'box', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'EA', 'ea', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'G', 'g', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'KG', 'kg', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'M', 'M', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'PLATE', '판', '', 0, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'SET', 'set', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'cm', 'cm', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'mm', 'mm', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ITEM_UNIT'), 'ℓ', 'ℓ', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'LEVEL'), '000', '일반직', '', 1, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'LEVEL'), '001', '기능직', '', 2, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'LEVEL'), '002', '연구직', '', 3, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'LEVEL'), '003', '임원직', '', 4, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'LEVEL'), '1001', '없음', '', 0, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MAIL_STATUS'), 'FAILED', '발송 실패', 'history-code-seed:20261202-001', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MAIL_STATUS'), 'REQUESTED', '발송 요청', 'history-code-seed:20261202-001', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MAIL_STATUS'), 'SENT', '발송 완료', 'history-code-seed:20261202-001', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MAIL_TYPE'), 'DOCUMENT_SHARE', '문서 공유', 'history-code-seed:20261202-001', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_DIVISION'), 'ETC', '기타', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_DIVISION'), 'GROUP', '품군', '반제품 전용', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_DIVISION'), 'SET', '셋트', '제품 전용', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_DIVISION'), 'SPEC', '품규', '제품 전용', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_TYPE'), 'TYPE_01', '초콜릿', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_TYPE'), 'TYPE_02', '준초콜릿', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_TYPE'), 'TYPE_03', '초콜릿가공품', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'NATIVE_TYPE'), 'DOMESTIC', '내국인', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'NATIVE_TYPE'), 'FOREIGN', '외국인', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'NOTICE_GUBUN'), 'MUST_READ', '필독', '반드시 읽어야 함', 5, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'NOTICE_GUBUN'), 'OPERATION', '운영', '', 3, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'NOTICE_GUBUN'), 'SECURITY', '보안', '', 4, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PAYMENT_TERM'), 'CASH', '현금', 'quotation-code-seed:20261117-006', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PAYMENT_TERM'), 'NET30', '30일', 'quotation-code-seed:20261117-006', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PAYMENT_TERM'), 'NET60', '60일', 'quotation-code-seed:20261117-006', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PAYMENT_TERM'), 'NET90', '90일', 'quotation-code-seed:20261117-006', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PAYMENT_TERM'), 'PREPAID', '선불', 'quotation-code-seed:20261117-006', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'ASSISTANT_MANAGER', '대리', NULL, 80, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'CEO', '대표이사', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'CHAIRMAN', '회장', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'DEPUTY_GM', '차장', NULL, 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'DIRECTOR', '이사', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'EXEC_DIRECTOR', '상무이사', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'GENERAL_MANAGER', '부장', NULL, 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'MANAGER', '과장', NULL, 70, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'SENIOR', '주임', NULL, 90, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'POSITION'), 'STAFF', '사원', NULL, 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'CONSUMABLE', '소모품', NULL, 80, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'DEVELOPMENT', '개발용', NULL, 90, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'DEV_CONSUMABLE', '개발용소모품', NULL, 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'GOODS', '상품', NULL, 70, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'RAW_MATERIAL', '원자재', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'SUB_MATERIAL', '부자재', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'SUPPLIED_RAW', '사급원자재', NULL, 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_ORDER_TYPE'), 'SUPPLIED_SUB', '사급부자재', NULL, 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_TAX_TYPE'), 'EXEMPT', '면세', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_TAX_TYPE'), 'TAXABLE', '과세', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_TAX_TYPE'), 'ZERO_RATED', '영세', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_USE_TYPE'), 'ASSET', '비품/공구/자산', NULL, 80, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_USE_TYPE'), 'DEVELOPMENT', '개발', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_USE_TYPE'), 'PRODUCTION', '생산', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_USE_TYPE'), 'RAW_DEFECT', '원자재불량', NULL, 110, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'PURCHASE_USE_TYPE'), 'WORK_MISTAKE', '작업실수', NULL, 100, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_DELIVERY_METHOD'), '택배', '택배', 'sales-order-code-seed:20261117-015', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_LINE_STATUS'), '대기', '대기', '출하계획 전', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_LINE_STATUS'), '매출마감', '매출마감', '출하 전량 매출마감', 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_LINE_STATUS'), '명세서발행', '명세서발행', '출하 전량에 거래명세서 발행', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_LINE_STATUS'), '부분출하', '부분출하', '수주수량 일부만 출하', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_LINE_STATUS'), '출하계획', '출하계획', '출하계획 등록, 출하 전', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_LINE_STATUS'), '출하완료', '출하완료', '수주수량 전량 출하, 명세서 미발행', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_STATUS'), '대기', '대기', 'sales-order-code-seed:20261117-015', 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_STATUS'), '생산대기', '생산 대기', 'sales-order-code-seed:20261117-015', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_STATUS'), '생산중', '생산 중', 'sales-order-code-seed:20261117-015', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_STATUS'), '수주등록', '수주 등록', 'sales-order-code-seed:20261117-015', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_STATUS'), '출하완료', '출하 완료', 'sales-order-code-seed:20261117-015', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_STATUS'), '취소', '취소', 'sales-order-code-seed:20261117-015', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_TYPE'), 'ETC', '기타', 'sales-order-code-seed:20261208-1102', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_TYPE'), 'NORMAL', '일반', 'sales-order-code-seed:20261208-1102', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_TYPE'), 'SAMPLE', '샘플', 'sales-order-code-seed:20261208-1102', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_TYPE'), 'STOCK', '재고생산', 'sales-order-code-seed:20261208-1102', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_ORDER_TYPE'), 'TRIAL', '시생산', 'sales-order-code-seed:20261208-1102', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_RECEIPT_METHOD'), 'EMAIL', '이메일', 'sales-order-code-seed:20261208-1102', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_RECEIPT_METHOD'), 'ETC', '기타', 'sales-order-code-seed:20261208-1102', 70, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_RECEIPT_METHOD'), 'FAX', '팩스', 'sales-order-code-seed:20261208-1102', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_RECEIPT_METHOD'), 'KAKAO', '카카오톡', '', 60, 'Y', '');
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_RECEIPT_METHOD'), 'PHONE', '전화', 'sales-order-code-seed:20261208-1102', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_RECEIPT_METHOD'), 'PO_DOC', '발주서', 'sales-order-code-seed:20261208-1102', 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_RECEIPT_METHOD'), 'VISIT', '방문', 'sales-order-code-seed:20261208-1102', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_TAX_TYPE'), 'EXEMPT', '면세', 'sales-tax-type-seed:20261208-1104', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_TAX_TYPE'), 'TAXABLE', '과세', 'sales-tax-type-seed:20261208-1104', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'SALES_TAX_TYPE'), 'ZERO_RATED', '영세', 'sales-tax-type-seed:20261208-1104', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'STORE_METHOD'), 'AMBIENT', '상온', '15~25℃', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'STORE_METHOD'), 'FROZEN', '냉동', '-18℃ 이하', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'STORE_METHOD'), 'REFRIG', '냉장', '0~10℃', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'STORE_METHOD'), 'ROOM', '실온', '1~35℃', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'STORE_METHOD'), 'ROOM_OPEN_REFRIG', '실온(개봉후냉장보관)', NULL, 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WAREHOUSE_TYPE'), 'EXTERNAL', '외부창고', '', 4, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WAREHOUSE_TYPE'), 'MATERIALS', '자재창고', '', 1, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WAREHOUSE_TYPE'), 'PRODUCTS', '제품창고', '', 2, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WAREHOUSE_TYPE'), 'SHOPFLOOR', '생산현장창고', '', 3, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_ARCHIVE_CATEGORY'), '001', '업무양식', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_ARCHIVE_CATEGORY'), '002', '메뉴얼', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_ARCHIVE_CATEGORY'), '003', '교육자료', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_ARCHIVE_CATEGORY'), '004', '테스트자료', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_DOC_CATEGORY'), '001', '기안', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_DOC_CATEGORY'), '004', '지출', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_DOC_CATEGORY'), '008', '업무', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_DOC_CATEGORY'), '031', '근태', '', 0, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CATEGORY'), '001', '기안서', '12322', 1, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CATEGORY'), '004', '지출결의', '', 3, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CATEGORY'), '008', '업무연락', '', 2, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CATEGORY'), '031', '근태신청', '', 4, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CATEGORY'), '201', 'HACCP(선행)', '', 5, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CATEGORY'), '202', 'HACCP(HA)', '', 6, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CYCLE'), 'DAY', '일', '기안양식 등록주기 공통코드 (20261001_001)', 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CYCLE'), 'EVENT', '발생시', '기안양식 등록주기 공통코드 (20261001_001)', 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CYCLE'), 'MONTH', '월', '기안양식 등록주기 공통코드 (20261001_001)', 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WF_FORM_CYCLE'), 'WEEK', '주', '기안양식 등록주기 공통코드 (20261001_001)', 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORKDAY_TYPE'), 'COMPANY_HOLIDAY', '휴무일', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORKDAY_TYPE'), 'PUBLIC_HOLIDAY', '법정공휴일', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORKDAY_TYPE'), 'SPECIAL_WORK', '특근', NULL, 50, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORKDAY_TYPE'), 'SUBSTITUTE_HOLIDAY', '대체공휴일', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORKDAY_TYPE'), 'WORK', '근무', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_BOM_TYPE'), 'PURCHASE', '구매품', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_BOM_TYPE'), 'SEMI', '반제품', NULL, 20, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_BOM_TYPE'), 'SET', '셋트제품', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_BOM_TYPE'), 'SUB', '부재료', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE'), 'FORMULA_CHANGE', '배합변경', NULL, 30, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE'), 'NEW', '신규등록', NULL, 10, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE'), 'PROCESS_CHANGE', '공정변경', NULL, 40, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE'), 'SET_PRODUCT_CHANGE', '셋트제품변경', 'work-standard-change-categories:20261211-002', 60, 'Y', NULL);
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, item_nm_abbr) VALUES ((SELECT tenant_id FROM public.tb_tenant), (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE'), 'SUB_MATERIAL_CHANGE', '부재료변경', 'work-standard-change-categories:20261211-002', 50, 'Y', NULL);
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'ATTACHMENT_DOC_BUSINESS' AND i.item_code = 'CUSTOMER') WHERE item_code = 'BUSINESS_REGISTRATION' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'ATTACHMENT_DOC_BUSINESS' AND i.item_code = 'CUSTOMER') WHERE item_code = 'OTHER' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'ATTACHMENT_DOC_BUSINESS' AND i.item_code = 'CUSTOMER') WHERE item_code = 'TRANSACTION_STATEMENT' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'ATTACHMENT_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'GROUPWARE') WHERE item_code = 'APPROVAL_DOCUMENT' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'GROUPWARE') WHERE item_code = 'BOARD_ARCHIVE' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'COMMON') WHERE item_code = 'CUSTOMER' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'HR') WHERE item_code = 'DEPARTMENT' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'HR') WHERE item_code = 'EMPLOYEE' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'COMMON') WHERE item_code = 'ITEM_PURCHASE_PRICE' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'COMMON') WHERE item_code = 'ITEM_SALES_PRICE' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'COMMON') WHERE item_code = 'MATERIAL' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'GROUPWARE') WHERE item_code = 'NOTICE' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'PRODUCTION') WHERE item_code = 'PRODUCTION_BATCH' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'PRODUCTION') WHERE item_code = 'PRODUCTION_PACKAGE' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'MATERIALS') WHERE item_code = 'PURCHASE_ARRIVAL' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'MATERIALS') WHERE item_code = 'PURCHASE_CONFIRM' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'MATERIALS') WHERE item_code = 'PURCHASE_ORDER' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'MATERIALS') WHERE item_code = 'PURCHASE_OUTBOUND' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'MATERIALS') WHERE item_code = 'PURCHASE_OUTBOUND_REQUEST' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'MATERIALS') WHERE item_code = 'PURCHASE_RECEIPT' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'MATERIALS') WHERE item_code = 'PURCHASE_REQUEST' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'QUALITY') WHERE item_code = 'QUALITY_INSPECTION' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'SALES') WHERE item_code = 'SALES_DELIVERY' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'SALES') WHERE item_code = 'SALES_DELIVERY_PLAN' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'SALES') WHERE item_code = 'SALES_DESTINATION' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'SALES') WHERE item_code = 'SALES_ORDER' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'SALES') WHERE item_code = 'SALES_QUOTATION' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'SALES') WHERE item_code = 'SALES_STATEMENT' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'STOCK') WHERE item_code = 'STOCK_OPENING' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'COMMON') WHERE item_code = 'WAREHOUSE' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'COMMON') WHERE item_code = 'WAREHOUSE_LOCATION' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'GROUPWARE') WHERE item_code = 'WORKSPACE_POST' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
UPDATE public.tb_common_code_item SET parent_item_id = (SELECT i.common_code_item_id FROM public.tb_common_code_item i JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id WHERE g.group_code = 'CHANGE_MODULE' AND i.item_code = 'COMMON') WHERE item_code = 'WORK_STANDARD' AND group_id = (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');

-- 시스템 정책
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'DELIVERY_PLAN_MODE', '출하계획 운영모드', '영업관리', '출하계획을 수주 기준으로 자동 생성할지 수동 등록할지 결정합니다.', 'SELECT', '"AUTO"', '[{"label": "자동 생성", "value": "AUTO"}, {"label": "수동 등록", "value": "MANUAL"}]', NULL, NULL, '', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_COMMON', '기준정보 소수점 자릿수', '소수점 관리', '영업관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 3, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 3, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_GROUPWARE', '그룹웨어 소수점 자릿수', '소수점 관리', '영업관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_HR', '인사관리 소수점 자릿수', '소수점 관리', '인사관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 1, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_MATERIALS', '구매자재 소수점 자릿수', '소수점 관리', '영업관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_PRODUCTION', '생산관리 소수점 자릿수', '소수점 관리', '영업관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_QUALITY', '품질관리 소수점 자릿수', '소수점 관리', '영업관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_SALES', '영업관리 소수점 자릿수', '소수점 관리', '영업관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 3, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_SETTINGS', '환경설정 소수점 자릿수', '소수점 관리', '영업관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.', 'NUMBER', '{"number": {"places": 0, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "decimal": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}, "currency": {"places": 2, "rounding": "HALF_UP", "trailingZeros": "FIXED"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'GRID_DECIMAL_STOCK', '재고관리 소수점 자릿수', '소수점 관리', '재고관리 모듈 그리드의 수량 기본 소수점 자릿수입니다. 다른 모듈에서 연계돼 들어오는 재고는 이 값과 무관하게 업무에서 계산된 값이 그대로 기록되며, 이 값은 재고 화면의 표시와 직접 등록(기초재고)에 쓰입니다. 구매자재·영업관리·생산관리 수량 자릿수보다 작게 저장할 수 없습니다.', 'NUMBER', '{"number": {"places": 6, "rounding": "HALF_UP", "trailingZeros": "AUTO"}, "decimal": {"places": 6, "rounding": "HALF_UP", "trailingZeros": "AUTO"}, "currency": {"places": 6, "rounding": "HALF_UP", "trailingZeros": "AUTO"}}', '[]', '0', '6', '자리', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'LOGIN_LOCK_ENABLED', '로그인 실패 잠금 사용', '계정·보안', '사용하면 로그인에 연속 실패한 계정을 잠그고 관리자가 해제할 때까지 로그인하지 못하게 합니다. 기본은 미사용입니다.', 'BOOLEAN', 'false', '[]', NULL, NULL, '', 1, 'N', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'LOGIN_LOCK_MAX_ATTEMPTS', '로그인 실패 잠금 기준 횟수', '계정·보안', '로그인 실패가 이 횟수에 도달하면 계정을 잠급니다(잠금 사용 시에만 적용, 3~10회).', 'NUMBER', '5', '[]', '3', '10', '회', 1, 'N', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'OVER_DELIVERY_POLICY', '초과출하 정책', '영업관리', '수주 잔량을 초과하는 출하를 차단할지 경고 후 허용할지 결정합니다.', 'SELECT', '"BLOCK"', '[{"label": "초과 차단", "value": "BLOCK"}, {"label": "경고 후 허용", "value": "WARN"}]', NULL, NULL, '', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'PROFILE_PHOTO_EDIT_MODE', '내 정보 사진 변경', '계정·보안', '내 정보 관리에서 본인이 사진을 바꿀 수 있는지(SELF), 관리자만 바꿀 수 있는지(ADMIN_ONLY) 설정합니다.', 'SELECT', '"SELF"', '[{"label": "본인 변경 허용", "value": "SELF"}, {"label": "관리자만 변경", "value": "ADMIN_ONLY"}]', NULL, NULL, '', 1, 'N', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'STATEMENT_ISSUE_MODE', '거래명세서 발행 방식', '영업관리', '출하등록 시 거래명세서를 자동 발행할지(AUTO), 직접 발행할지(MANUAL) 설정합니다.', 'SELECT', '"AUTO"', '[{"label": "자동 발행", "value": "AUTO"}, {"label": "직접 발행", "value": "MANUAL"}]', NULL, NULL, '', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'STOCK_CLOSING_TYPE', '재고마감 기준', '재고관리', '재고입출마감 화면에서 마감일을 지정하는 단위입니다. 일 마감은 날짜, 월 마감은 월(말일까지), 년 마감은 년(12월 31일까지)을 입력하며 그 날짜까지(포함) 입출고 등록·수정·취소가 제한됩니다. 이 값만으로는 마감되지 않습니다.', 'SELECT', '"month"', '[{"label": "일 마감", "value": "day"}, {"label": "월 마감", "value": "month"}, {"label": "년 마감", "value": "year"}]', NULL, NULL, '', 1, 'Y', 'N');
INSERT INTO public.tb_system_policy (tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type, value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at) VALUES ((SELECT tenant_id FROM public.tb_tenant), 'WAREHOUSE_MANAGE_LOCATION', 'WMS(창고 Location) 사용', '재고관리', '사용하면 입고·출고·이동·납품 등 재고 업무에서 창고 Location을 지정해 재고를 관리합니다. Location이 지정된 현재고가 있으면 사용을 해제할 수 없습니다. 다시 사용으로 바꾸는 것은 제한하지 않습니다.', 'BOOLEAN', 'true', '[]', NULL, NULL, '', 1, 'Y', 'N');

-- 거래처 시스템 분류: 코드가 system_code 로 찾고 화면에서는 만들 수 없어 고정으로 넣는다.
INSERT INTO public.tb_cls_partner (tenant_id, partner_cls_nm, partner_cls_lvl, sort_seq, use_at, system_code, created_by) VALUES ((SELECT tenant_id FROM public.tb_tenant), '본사', 1, 10, 'Y', 'HQ', 'SYSTEM');
INSERT INTO public.tb_cls_partner (tenant_id, partner_cls_nm, partner_cls_lvl, sort_seq, use_at, system_code, created_by) VALUES ((SELECT tenant_id FROM public.tb_tenant), '지사', 1, 20, 'Y', 'BRANCH', 'SYSTEM');
INSERT INTO public.tb_cls_partner (tenant_id, partner_cls_nm, partner_cls_lvl, sort_seq, use_at, system_code, created_by) VALUES ((SELECT tenant_id FROM public.tb_tenant), '매입처', 1, 30, 'Y', 'PURCHASE', 'SYSTEM');
INSERT INTO public.tb_cls_partner (tenant_id, partner_cls_nm, partner_cls_lvl, sort_seq, use_at, system_code, created_by) VALUES ((SELECT tenant_id FROM public.tb_tenant), '매출처', 1, 40, 'Y', 'SALES', 'SYSTEM');
INSERT INTO public.tb_cls_partner (tenant_id, partner_cls_nm, partner_cls_lvl, sort_seq, use_at, system_code, created_by) VALUES ((SELECT tenant_id FROM public.tb_tenant), '매입/매출', 1, 50, 'Y', 'BOTH', 'SYSTEM');

-- 코드 채번 시작값
INSERT INTO public.ids (table_name, next_id) VALUES ('HACCP_CATEGORY_CODE', 1);
INSERT INTO public.ids (table_name, next_id) VALUES ('tb_customer_info', 1);
INSERT INTO public.ids (table_name, next_id) VALUES ('tb_drafting_work_category', 1);
INSERT INTO public.ids (table_name, next_id) VALUES ('tb_material_info', 1);
INSERT INTO public.ids (table_name, next_id) VALUES ('tb_warehouse', 1);
