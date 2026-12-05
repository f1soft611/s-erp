-- 20261204_002: 수주 라인 진행상태 공통코드(SALES_LINE_STATUS) 시드. 활성 전 테넌트 대상, 멱등.
-- 전제: 20261204_001(code_lock_yn) 적용 후 실행한다.
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

-- 그룹: 이미 있으면 잠금(Y)만 보장한다. 서버가 코드값으로 판정하므로 사용자 변경을 막는다.
INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, code_lock_yn)
SELECT t.tenant_id, 'SALES_LINE_STATUS', '수주 라인 진행상태',
       '수주 상세 라인별 진행 단계. 서버가 출하계획·출하·명세서·매출마감 이벤트로 자동 갱신하며 상세코드는 변경할 수 없다.',
       0, 'Y', 'Y'
FROM public.tb_tenant t
WHERE t.use_at = 'Y'
ON CONFLICT (tenant_id, group_code) DO UPDATE SET code_lock_yn = 'Y';

-- 항목: 코드값 = line_status에 저장되는 한글 값. 생산 단계는 정렬순서 사이(예: 25, 35)에 삽입한다.
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, seed.item_code, seed.item_code, seed.item_dc, seed.sort_order, 'Y'
FROM (
    VALUES
        ('대기',       '출하계획 전', 10),
        ('출하계획',   '출하계획 등록, 출하 전', 20),
        ('부분출하',   '수주수량 일부만 출하', 30),
        ('출하완료',   '수주수량 전량 출하, 명세서 미발행', 40),
        ('명세서발행', '출하 전량에 거래명세서 발행', 50),
        ('매출마감',   '출하 전량 매출마감', 60)
) AS seed(item_code, item_dc, sort_order)
JOIN public.tb_common_code_group g
  ON g.group_code = 'SALES_LINE_STATUS'
 AND g.use_at = 'Y'
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
