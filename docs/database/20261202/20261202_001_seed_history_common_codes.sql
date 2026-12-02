-- [적용 전] 2026-12-02 이력관리 탭 선택지 공통코드 시드
-- 대상 그룹: CHANGE_ACTION(변경 구분), CHANGE_DOC_TYPE(변경 이력 문서 종류), MAIL_STATUS(메일 발송 상태), MAIL_TYPE(메일 종류)
-- 모든 테넌트(tb_tenant)에 없는 그룹·항목만 추가하고, 이미 있는 값은 변경하지 않는다(ON CONFLICT DO NOTHING).
-- 읽기 전용 MCP 확인(2026-12-02): tb_common_code_group 에 위 4개 그룹 없음, tb_module 은 모듈관리 기준으로 별도 조회.
-- 새 문서 종류(ChangeDoc enum)를 추가하는 개발자는 CHANGE_DOC_TYPE 그룹에 항목(item_code = enum 이름)을 공통코드로 등록해야 한다.
BEGIN;

CREATE TEMP TABLE history_code_seed (
    group_code varchar(50),
    group_nm varchar(200),
    group_sort integer,
    item_code varchar(50),
    item_nm varchar(200),
    item_sort integer
) ON COMMIT DROP;

INSERT INTO history_code_seed VALUES
    ('CHANGE_ACTION',   '변경 구분',        280, 'CREATE',         '등록',       10),
    ('CHANGE_ACTION',   '변경 구분',        280, 'UPDATE',         '변경',       20),
    ('CHANGE_ACTION',   '변경 구분',        280, 'DELETE',         '삭제',       30),
    ('CHANGE_DOC_TYPE', '변경 이력 문서 종류', 281, 'SALES_ORDER',    '수주',       10),
    ('MAIL_STATUS',     '메일 발송 상태',    282, 'REQUESTED',      '발송 요청',   10),
    ('MAIL_STATUS',     '메일 발송 상태',    282, 'SENT',           '발송 완료',   20),
    ('MAIL_STATUS',     '메일 발송 상태',    282, 'FAILED',         '발송 실패',   30),
    ('MAIL_TYPE',       '메일 종류',        283, 'DOCUMENT_SHARE', '문서 공유',   10);

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, module_cd, sort_order, use_at)
SELECT t.tenant_id, s.group_code, s.group_nm, 'history-code-seed:20261202-001', 'SETTINGS', s.group_sort, 'Y'
FROM public.tb_tenant t
CROSS JOIN (SELECT DISTINCT group_code, group_nm, group_sort FROM history_code_seed) s
ON CONFLICT (tenant_id, group_code) DO NOTHING;

INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, s.item_code, s.item_nm, 'history-code-seed:20261202-001', s.item_sort, 'Y'
FROM public.tb_common_code_group g
JOIN history_code_seed s ON s.group_code = g.group_code
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
