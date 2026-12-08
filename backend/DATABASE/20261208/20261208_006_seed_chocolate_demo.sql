-- 목적: 초콜릿 제조업 가상 기준정보(거래처 10, 품목 38, 단가 72, 작업표준서 18).
-- 대상: 개발 DB s-erp_central_dev, tenant_id=1. 사용자가 검토 후 직접 실행한다.
-- 영향: 신규 기준정보만 추가. ids의 거래처/품목 코드 범위를 예약한다. 재고·거래문서 변경 없음.
-- 선행: 최신 기준정보·공정·작업표준서 스키마, 20261208_0900~0902 공통코드.
-- rollback: 자동 삭제 불가(업무 참조와 편집 여부를 완전히 증명할 수 없음).
-- 적용 전 백업 필수. 오류 발생 시 ROLLBACK; 전체 성공 후 취소는 백업/업무 참조 검토가 필요하다.
-- 단가·배합·공정 조건은 설명용 가정이며 실제 견적·식품 제조·HACCP 기준이 아니다.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION 'This seed requires the development database s-erp_central_dev.';
    END IF;
END
$preflight$;

LOCK TABLE public.ids, public.tb_customer_info, public.tb_material_info,
    public.tb_item_partner_price, public.tb_item_default_supplier,
    public.tb_process_group, public.tb_process, public.tb_process_group_process,
    public.tb_co_work_standard_hd, public.tb_co_work_standard_process_dt,
    public.tb_co_work_standard_formula_dt, public.tb_co_work_standard_sub_material_dt,
    public.tb_co_work_standard_set_product_dt, public.tb_co_work_standard_process_input_dt
    IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.tb_tenant, public.tb_user, public.tb_cls_partner,
    public.tb_common_code_group, public.tb_common_code_item IN SHARE MODE;

CREATE TEMP TABLE choco_options ON COMMIT DROP AS
SELECT 'CHOCOLATE_DEMO_20261208'::text AS marker, DATE '2026-12-01' AS start_dt,
    (SELECT min(user_id) FROM public.tb_user WHERE tenant_id=1 AND use_at='Y') AS actor,
    (SELECT min(partner_cls_id) FROM public.tb_cls_partner
     WHERE tenant_id=1 AND system_code='PURCHASE' AND use_at='Y' AND partner_cls_lvl=1) AS purchase_cls,
    (SELECT min(partner_cls_id) FROM public.tb_cls_partner
     WHERE tenant_id=1 AND system_code='SALES' AND use_at='Y' AND partner_cls_lvl=1) AS sales_cls;

CREATE TEMP TABLE choco_required_codes(group_code text, item_code text) ON COMMIT DROP;
INSERT INTO choco_required_codes VALUES
    ('ITEM_TYPE','RAW'),('ITEM_TYPE','SUB'),('ITEM_TYPE','SEMI'),('ITEM_TYPE','PRODUCT'),
    ('ITEM_UNIT','KG'),('ITEM_UNIT','EA'),('ITEM_UNIT','SET'),
    ('WORK_STANDARD_CHANGE_TYPE','NEW'),
    ('WORK_STANDARD_BOM_TYPE','PURCHASE'),('WORK_STANDARD_BOM_TYPE','SEMI'),
    ('WORK_STANDARD_BOM_TYPE','SUB'),('WORK_STANDARD_BOM_TYPE','SET'),
    ('PURCHASE_TAX_TYPE','TAXABLE');

CREATE TEMP TABLE choco_codes ON COMMIT DROP AS
SELECT r.group_code, r.item_code AS requested, min(i.item_code) AS code, count(*) AS matches
FROM choco_required_codes r
JOIN public.tb_common_code_group g ON g.tenant_id=1 AND g.group_code=r.group_code AND g.use_at='Y'
JOIN public.tb_common_code_item i ON i.tenant_id=g.tenant_id
    AND i.group_id=g.common_code_group_id AND i.use_at='Y'
    AND CASE WHEN r.group_code='ITEM_UNIT' THEN upper(i.item_code)=r.item_code
             ELSE i.item_code=r.item_code END
GROUP BY r.group_code,r.item_code;

DO $prerequisites$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.tb_tenant WHERE tenant_id=1 AND use_at='Y') THEN
        RAISE EXCEPTION 'An active tenant 1 is required.';
    END IF;
    IF (SELECT actor IS NULL OR length(actor::text)>10 FROM choco_options) THEN
        RAISE EXCEPTION 'An active user with an audit-compatible identifier is required for tenant 1.';
    END IF;
    IF (SELECT purchase_cls IS NULL OR sales_cls IS NULL FROM choco_options) THEN
        RAISE EXCEPTION 'Active PURCHASE and SALES partner classifications are required.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM choco_required_codes r
        LEFT JOIN choco_codes c ON c.group_code=r.group_code AND c.requested=r.item_code
        WHERE c.code IS NULL OR c.matches<>1
    ) THEN
        RAISE EXCEPTION 'Required active common code missing or ambiguous; check ITEM_TYPE, ITEM_UNIT, WORK_STANDARD and tax codes.';
    END IF;
    IF (SELECT count(*) FROM public.ids
        WHERE table_name IN ('tb_customer_info','tb_material_info'))<>2 THEN
        RAISE EXCEPTION 'Customer and material IDS counters must already exist.';
    END IF;
END
$prerequisites$;

CREATE TEMP TABLE choco_partners (
    k integer PRIMARY KEY, name text NOT NULL, kind text NOT NULL, business text NOT NULL,
    customer_id bigint, code text
) ON COMMIT DROP;
INSERT INTO choco_partners(k,name,kind,business) VALUES
    (1,'[가상] 누리카카오원료','PURCHASE','카카오매스·코코아버터·코코아파우더 공급'),
    (2,'[가상] 한결유가공소재','PURCHASE','전지분유·미립당 공급'),
    (3,'[가상] 고소한너츠무역','PURCHASE','로스팅 아몬드·헤이즐넛 공급'),
    (4,'[가상] 봄빛식품소재','PURCHASE','레시틴·바닐라·동결건조분말·크리스피 공급'),
    (5,'[가상] 은빛연포장','PURCHASE','식품용 알루미늄 포일·파우치 공급'),
    (6,'[가상] 다온패키지','PURCHASE','바 슬리브·트레이·선물상자·라벨 공급'),
    (7,'[가상] 달콤마켓','SALES','온라인 초콜릿 전문 유통'),
    (8,'[가상] 온유카페유통','SALES','카페·베이커리 B2B 납품'),
    (9,'[가상] 마음담은선물','SALES','기업 답례품·명절 선물세트 유통'),
    (10,'[가상] 브레드랩베이커리','SALES','제과용 벌크 초콜릿·프랄리네 매입');

CREATE TEMP TABLE choco_items (
    ord integer UNIQUE NOT NULL, k text PRIMARY KEY, name text NOT NULL, account text NOT NULL,
    unit_key text NOT NULL, spec text NOT NULL, weight numeric, expiry_months integer,
    parent_key text, supplier integer, buy numeric, sell numeric,
    material_id bigint, code text, unit text
) ON COMMIT DROP;
-- 중량은 kg 기준. 원재료 매입은 kg당, 부재료는 EA당, 완제품은 EA/SET당 원화 공급가.
INSERT INTO choco_items(ord,k,name,account,unit_key,spec,weight,expiry_months,parent_key,supplier,buy,sell) VALUES
    (1,'R01','카카오매스 100%','RAW','KG','서아프리카산 블렌드 / 20kg 박스',1,24,NULL,1,18500,NULL),
    (2,'R02','탈취 코코아버터','RAW','KG','식품용 / 20kg 박스',1,24,NULL,1,23500,NULL),
    (3,'R03','초미립 백설탕','RAW','KG','평균입도 200μm 이하 / 25kg 포대',1,24,NULL,2,1450,NULL),
    (4,'R04','전지분유','RAW','KG','유지방 26% / 25kg 포대',1,12,NULL,2,7200,NULL),
    (5,'R05','알칼리 코코아파우더','RAW','KG','지방 22~24% / 20kg 포대',1,24,NULL,1,14800,NULL),
    (6,'R06','대두 레시틴','RAW','KG','액상 / 20kg 말통',1,18,NULL,4,6800,NULL),
    (7,'R07','천연 바닐라분말','RAW','KG','식품용 / 1kg 봉',1,18,NULL,4,85000,NULL),
    (8,'R08','로스팅 아몬드','RAW','KG','무염 홀 / 10kg 박스',1,12,NULL,3,11800,NULL),
    (9,'R09','로스팅 헤이즐넛','RAW','KG','탈피 / 10kg 박스',1,12,NULL,3,16800,NULL),
    (10,'R10','동결건조 딸기분말','RAW','KG','100% 딸기 / 1kg 봉',1,12,NULL,4,42000,NULL),
    (11,'R11','제과용 말차분말','RAW','KG','제과·제빵용 / 1kg 봉',1,12,NULL,4,38000,NULL),
    (12,'R12','라이스 크리스피','RAW','KG','초콜릿 코팅용 / 5kg 봉',1,12,NULL,4,6500,NULL),
    (13,'B01','바 초콜릿 내포일','SUB','EA','식품접촉용 / 바 1개당 1매',NULL,NULL,NULL,5,45,NULL),
    (14,'B02','50g 바 슬리브','SUB','EA','종이 / 50g 바 전용',NULL,NULL,NULL,6,95,NULL),
    (15,'B03','100g 바 슬리브','SUB','EA','종이 / 100g 바 전용',NULL,NULL,NULL,6,130,NULL),
    (16,'B04','100g 스탠딩 파우치','SUB','EA','아몬드 바크 100g용',NULL,NULL,NULL,5,160,NULL),
    (17,'B05','봉봉 12구 트레이','SUB','EA','식품용 / 12구',NULL,NULL,NULL,6,260,NULL),
    (18,'B06','초콜릿 기프트박스 소','SUB','EA','바 4개 또는 봉봉 12구용',NULL,NULL,NULL,6,1100,NULL),
    (19,'B07','초콜릿 기프트박스 대','SUB','EA','프리미엄 혼합세트용',NULL,NULL,NULL,6,2100,NULL),
    (20,'B08','원재료·소비기한 라벨','SUB','EA','제품별 가변 인쇄 / 1매',NULL,NULL,NULL,6,30,NULL),
    (21,'G01','다크70 초콜릿 베이스','SEMI','KG','품군 / 카카오 원료 합계 70%',1,12,NULL,NULL,NULL,24500),
    (22,'G02','밀크40 초콜릿 베이스','SEMI','KG','품군 / 카카오 원료 합계 40%',1,12,NULL,NULL,NULL,19800),
    (23,'G03','화이트 초콜릿 베이스','SEMI','KG','품군 / 코코아버터 30%',1,10,NULL,NULL,NULL,NULL),
    (24,'G04','헤이즐넛 밀크 베이스','SEMI','KG','품군 / 밀크 베이스+프랄리네',1,9,NULL,NULL,NULL,NULL),
    (25,'V01','다크70 바 50g','PRODUCT','EA','50g / 개별 포장',0.05,12,'G01',NULL,NULL,2400),
    (26,'V02','다크70 바 100g','PRODUCT','EA','100g / 개별 포장',0.10,12,'G01',NULL,NULL,4300),
    (27,'V03','밀크40 바 50g','PRODUCT','EA','50g / 개별 포장',0.05,12,'G02',NULL,NULL,2200),
    (28,'V04','밀크40 바 100g','PRODUCT','EA','100g / 개별 포장',0.10,12,'G02',NULL,NULL,3900),
    (29,'V05','화이트 바 50g','PRODUCT','EA','50g / 개별 포장',0.05,10,'G03',NULL,NULL,2300),
    (30,'V06','화이트 바 100g','PRODUCT','EA','100g / 개별 포장',0.10,10,'G03',NULL,NULL,4100),
    (31,'V07','헤이즐넛 밀크 바 50g','PRODUCT','EA','50g / 개별 포장',0.05,9,'G04',NULL,NULL,2700),
    (32,'V08','헤이즐넛 밀크 바 100g','PRODUCT','EA','100g / 개별 포장',0.10,9,'G04',NULL,NULL,4800),
    (33,'S01','헤이즐넛 프랄리네 페이스트','SEMI','KG','헤이즐넛 60% / 공정용 반제품',1,6,NULL,NULL,NULL,26500),
    (34,'P01','아몬드 다크 바크 100g','PRODUCT','EA','다크 베이스 80%+아몬드 20%',0.10,9,NULL,NULL,NULL,5200),
    (35,'P02','딸기 화이트 봉봉 12구','PRODUCT','EA','20g×12개 / 240g',0.24,6,NULL,NULL,NULL,13500),
    (36,'T01','테이스팅 바 4종 세트','PRODUCT','SET','50g 바 4종×1개 / 200g',0.20,9,NULL,NULL,NULL,11500),
    (37,'T02','시그니처 바 4종 세트','PRODUCT','SET','100g 바 4종×1개 / 400g',0.40,9,NULL,NULL,NULL,21000),
    (38,'T03','프리미엄 바·봉봉 세트','PRODUCT','SET','100g 바 4종+봉봉 12구×2 / 880g',0.88,6,NULL,NULL,NULL,52000);

CREATE TEMP TABLE choco_groups(k integer PRIMARY KEY,name text,group_id bigint) ON COMMIT DROP;
INSERT INTO choco_groups(k,name) VALUES
    (1,'[가상] 초콜릿 배합실'),(2,'[가상] 초콜릿 성형실'),(3,'[가상] 초콜릿 포장실');

CREATE TEMP TABLE choco_processes(
    k integer PRIMARY KEY, group_key integer, name text, description text, equipment text,
    low_temp numeric, high_temp numeric, minutes integer, inspection boolean DEFAULT false,
    packing boolean DEFAULT false, final_process boolean DEFAULT false, process_id bigint, map_id bigint
) ON COMMIT DROP;
INSERT INTO choco_processes(k,group_key,name,description,equipment,low_temp,high_temp,minutes,inspection,packing,final_process) VALUES
    (1,1,'[가상] 원료 계량','배합표와 원료 LOT·알레르기 표시를 확인하고 원료를 계량한다.','전자저울',18,22,20,false,false,false),
    (2,1,'[가상] 유지 용해','카카오매스·코코아버터를 용해한다. 실제 온도는 원료별 검증 기준을 따른다.','재킷 용해탱크',40,50,45,false,false,false),
    (3,1,'[가상] 배합 혼합','계량한 원료를 혼합한다. 품목별 투입원료 연결을 확인한다.','혼합탱크',40,50,30,false,false,false),
    (4,1,'[가상] 정련·콘칭','정련·콘칭 후 입도와 풍미를 확인한다. 아래 시간은 시연용이다.','볼밀·콘칭기',45,55,360,false,false,false),
    (5,2,'[가상] 템퍼링','다크·밀크·화이트별 별도 온도 프로파일로 템퍼링한다.','연속 템퍼링기',28,32,25,false,false,false),
    (6,2,'[가상] 성형·냉각','규격별 몰드에 충전하고 냉각·탈형한다.','몰딩기·냉각터널',10,15,30,false,false,false),
    (7,2,'[가상] 외관·중량 검사','외관과 중량을 확인한다. 수치·합격 기준은 별도 승인 규격을 사용한다.','중량선별기',18,22,15,true,false,false),
    (8,3,'[가상] 개별·세트 포장','포일·슬리브 또는 세트 구성품을 확인하고 라벨을 부착한다.','포장기·라벨러',18,22,20,false,true,false),
    (9,3,'[가상] 최종 금속검출','포장재 적합성을 검증한 장비로 최종 검사한다. 실제 CCP 조건을 대체하지 않는다.','금속검출기',18,22,10,true,false,true);

DO $collisions$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_customer_info c
               WHERE c.tenant_id=1 AND (c.cust_memo LIKE 'CHOCOLATE_DEMO_20261208%'
                   OR c.customer_name IN (SELECT name FROM choco_partners)))
       OR EXISTS (SELECT 1 FROM public.tb_material_info m
                  WHERE m.tenant_id=1 AND (m.etc LIKE 'CHOCOLATE_DEMO_20261208%'
                      OR m.material_name IN (SELECT '[가상] '||name FROM choco_items)))
       OR EXISTS (SELECT 1 FROM public.tb_process_group g
                  WHERE g.tenant_id=1 AND g.name IN (SELECT name FROM choco_groups))
       OR EXISTS (SELECT 1 FROM public.tb_process p
                  WHERE p.tenant_id=1 AND p.name IN (SELECT name FROM choco_processes))
       OR EXISTS (SELECT 1 FROM public.tb_co_work_standard_hd h
                  WHERE h.tenant_id=1 AND (h.management_no LIKE 'CHOCO-DEMO-20261208-%'
                      OR h.work_standard_no LIKE 'CHOCO-DEMO-20261208-%')) THEN
        RAISE EXCEPTION 'Chocolate demo already exists or a name/marker collision was found; no records were overwritten.';
    END IF;
END
$collisions$;

CREATE TEMP TABLE choco_ranges(kind text PRIMARY KEY, first_code bigint) ON COMMIT DROP;
DO $reserve$
DECLARE first_customer bigint; first_material bigint;
BEGIN
    SELECT greatest(next_id,1,(SELECT coalesce(max(customer_code::bigint),0)+1
        FROM public.tb_customer_info WHERE customer_code ~ '^[0-9]{1,6}$'))
    INTO first_customer FROM public.ids WHERE table_name='tb_customer_info' FOR UPDATE;
    SELECT greatest(next_id,1,(SELECT coalesce(max(material_code::bigint),0)+1
        FROM public.tb_material_info WHERE material_code ~ '^[0-9]{1,6}$'))
    INTO first_material FROM public.ids WHERE table_name='tb_material_info' FOR UPDATE;
    IF first_customer+9>999999 OR first_material+37>999999 THEN
        RAISE EXCEPTION 'Six-digit code range exhausted.';
    END IF;
    INSERT INTO choco_ranges VALUES ('customer',first_customer),('material',first_material);
    UPDATE public.ids SET next_id=first_customer+10,updated_at=CURRENT_TIMESTAMP
        WHERE table_name='tb_customer_info';
    UPDATE public.ids SET next_id=first_material+38,updated_at=CURRENT_TIMESTAMP
        WHERE table_name='tb_material_info';
END
$reserve$;

DO $masters$
DECLARE r record; id_value bigint; parent_id bigint; code_value text;
    actor_id bigint; purchase_id bigint; sales_id bigint;
BEGIN
    SELECT actor,purchase_cls,sales_cls INTO actor_id,purchase_id,sales_id FROM choco_options;
    FOR r IN SELECT * FROM choco_partners ORDER BY k LOOP
        code_value := lpad(((SELECT first_code FROM choco_ranges WHERE kind='customer')+r.k-1)::text,6,'0');
        INSERT INTO public.tb_customer_info(
            tenant_id,customer_code,customer_name,cust_name_abbr,currency_unit,business_kind1,
            business_status_1,business_item_1,cust_memo,use_at,created_by,created_at)
        VALUES (1,code_value,r.name,replace(r.name,'[가상] ',''),'KRW',
            CASE WHEN r.kind='PURCHASE' THEN purchase_id ELSE sales_id END,
            '도소매업',r.business,'CHOCOLATE_DEMO_20261208 / 가상 시연 거래처','Y',actor_id::text,CURRENT_TIMESTAMP)
        RETURNING customer_id INTO id_value;
        UPDATE choco_partners SET customer_id=id_value,code=code_value WHERE k=r.k;
    END LOOP;
    FOR r IN SELECT * FROM choco_items ORDER BY ord LOOP
        code_value := lpad(((SELECT first_code FROM choco_ranges WHERE kind='material')+r.ord-1)::text,6,'0');
        SELECT material_id INTO parent_id FROM choco_items WHERE k=r.parent_key;
        INSERT INTO public.tb_material_info(
            tenant_id,material_code,material_name,material_spec,unit,material_type_code,
            material_weight,parent_at,parent_material_id,expiryed_status,expiryed_count,
            lot_management_at,inspect_type,use_at,etc,created_by,created_at)
        VALUES (1,code_value,'[가상] '||r.name,r.spec,
            (SELECT code FROM choco_codes WHERE group_code='ITEM_UNIT' AND requested=r.unit_key),
            r.account,r.weight,CASE WHEN r.k LIKE 'G%' THEN 'Y' ELSE 'N' END,parent_id,
            CASE WHEN r.expiry_months IS NULL THEN 'NONE' ELSE 'MONTH' END,r.expiry_months,
            CASE WHEN r.account='SUB' THEN 'N' ELSE 'Y' END,
            CASE WHEN r.account='RAW' THEN 'Y' ELSE 'N' END,'Y',
            'CHOCOLATE_DEMO_20261208 / '||r.k||' / 가상 데이터; 실제 제조·품질 기준 아님',
            actor_id::text,CURRENT_TIMESTAMP)
        RETURNING material_id INTO id_value;
        UPDATE choco_items SET material_id=id_value,code=code_value,
            unit=(SELECT code FROM choco_codes WHERE group_code='ITEM_UNIT' AND requested=r.unit_key) WHERE k=r.k;
    END LOOP;
    FOR r IN SELECT * FROM choco_groups ORDER BY k LOOP
        INSERT INTO public.tb_process_group(tenant_id,name,description)
        VALUES (1,r.name,'CHOCOLATE_DEMO_20261208 / 가상 작업장')
        RETURNING group_id INTO id_value;
        UPDATE choco_groups SET group_id=id_value WHERE k=r.k;
    END LOOP;
    FOR r IN SELECT * FROM choco_processes ORDER BY k LOOP
        INSERT INTO public.tb_process(tenant_id,name,description,inspection,packing,final_process)
        VALUES (1,r.name,'CHOCOLATE_DEMO_20261208 / '||r.description,r.inspection,r.packing,r.final_process)
        RETURNING process_id INTO id_value;
        UPDATE choco_processes SET process_id=id_value WHERE k=r.k;
        INSERT INTO public.tb_process_group_process(tenant_id,group_id,process_id,sort_seq)
        SELECT 1,group_id,id_value,r.k FROM choco_groups WHERE k=r.group_key
        RETURNING map_id INTO id_value;
        UPDATE choco_processes SET map_id=id_value WHERE k=r.k;
    END LOOP;
END
$masters$;

-- 기본 공급처와 대체 공급처는 같은 원가 단위로 가격을 비교할 수 있게 한다.
INSERT INTO public.tb_item_partner_price(
    tenant_id,material_id,customer_id,trade_type,unit_price,currency,start_dt,moq,tax_type,vat_included_at,created_by)
SELECT 1,m.material_id,p.customer_id,'매입',
    round(m.buy*CASE WHEN alternative THEN 1.04 ELSE 1 END,0),'KRW',o.start_dt,
    CASE WHEN m.k IN ('R07','R10','R11') THEN 1
         WHEN m.k IN ('R08','R09') THEN 10 WHEN m.k='R12' THEN 5
         WHEN m.k IN ('R03','R04') THEN 25 WHEN m.account='RAW' THEN 20 ELSE 1000 END,
    'TAXABLE','N',o.actor::text
FROM choco_items m CROSS JOIN choco_options o CROSS JOIN (VALUES(false),(true)) v(alternative)
JOIN choco_partners p ON p.k=CASE WHEN NOT alternative THEN m.supplier
    WHEN m.supplier IN (1,2,3,4) THEN CASE WHEN m.supplier=4 THEN 1 ELSE 4 END
    ELSE CASE WHEN m.supplier=5 THEN 6 ELSE 5 END END
WHERE m.buy IS NOT NULL;

INSERT INTO public.tb_item_default_supplier(tenant_id,material_id,customer_id,created_by)
SELECT 1,m.material_id,p.customer_id,o.actor::text
FROM choco_items m JOIN choco_partners p ON p.k=m.supplier CROSS JOIN choco_options o;

INSERT INTO public.tb_item_partner_price(
    tenant_id,material_id,customer_id,trade_type,unit_price,currency,start_dt,moq,tax_type,vat_included_at,created_by)
SELECT 1,m.material_id,p.customer_id,'매출',
    round(m.sell*CASE WHEN discounted THEN 0.94 ELSE 1 END,0),'KRW',o.start_dt,
    CASE WHEN m.account='SEMI' THEN 10 WHEN m.unit_key='SET' THEN 10 ELSE 50 END,
    'TAXABLE','N',o.actor::text
FROM choco_items m CROSS JOIN choco_options o CROSS JOIN (VALUES(false),(true)) v(discounted)
JOIN choco_partners p ON p.k=CASE WHEN m.account='SEMI' THEN CASE WHEN discounted THEN 10 ELSE 8 END
    ELSE CASE WHEN discounted THEN 9 ELSE 7 END END
WHERE m.sell IS NOT NULL;

CREATE TEMP TABLE choco_standards(k text PRIMARY KEY,work_standard_id bigint) ON COMMIT DROP;
WITH inserted AS (
    INSERT INTO public.tb_co_work_standard_hd(
        tenant_id,material_id,item_kind,group_material_id,group_revision,
        change_type_code,management_no,work_standard_no,change_reason,
        apply_start_dt,established_dt,created_by,updated_by)
    SELECT 1,m.material_id,CASE WHEN m.k LIKE 'G%' THEN 'group'
        WHEN m.parent_key IS NOT NULL THEN 'child' ELSE 'single' END,
        parent.material_id,CASE WHEN parent.material_id IS NOT NULL THEN 1 END,
        'NEW','CHOCO-DEMO-20261208-'||m.k,'CHOCO-DEMO-20261208-'||m.k,
        '가상 초콜릿 제조 시연 / 실제 제조에 사용 금지',o.start_dt,o.start_dt,o.actor,o.actor
    FROM choco_items m LEFT JOIN choco_items parent ON parent.k=m.parent_key
    CROSS JOIN choco_options o WHERE m.account IN ('SEMI','PRODUCT')
    RETURNING work_standard_id,material_id
)
INSERT INTO choco_standards
SELECT m.k,h.work_standard_id FROM inserted h JOIN choco_items m ON m.material_id=h.material_id;

CREATE TEMP TABLE choco_formula(
    owner_key text,seq integer,material_key text,percent numeric,bom text,process_key integer,
    PRIMARY KEY(owner_key,seq)
) ON COMMIT DROP;
INSERT INTO choco_formula VALUES
    ('G01',1,'R01',55,'PURCHASE',2),('G01',2,'R02',15,'PURCHASE',2),
    ('G01',3,'R03',29.5,'PURCHASE',3),('G01',4,'R06',0.4,'PURCHASE',3),('G01',5,'R07',0.1,'PURCHASE',3),
    ('G02',1,'R01',15,'PURCHASE',2),('G02',2,'R02',25,'PURCHASE',2),
    ('G02',3,'R03',34.5,'PURCHASE',3),('G02',4,'R04',25,'PURCHASE',3),
    ('G02',5,'R06',0.4,'PURCHASE',3),('G02',6,'R07',0.1,'PURCHASE',3),
    ('G03',1,'R02',30,'PURCHASE',2),('G03',2,'R03',44.5,'PURCHASE',3),
    ('G03',3,'R04',25,'PURCHASE',3),('G03',4,'R06',0.4,'PURCHASE',3),('G03',5,'R07',0.1,'PURCHASE',3),
    ('G04',1,'G02',80,'SEMI',3),('G04',2,'S01',20,'SEMI',3),
    ('S01',1,'R09',60,'PURCHASE',3),('S01',2,'R03',35,'PURCHASE',3),('S01',3,'R02',5,'PURCHASE',2),
    ('P01',1,'G01',80,'SEMI',3),('P01',2,'R08',20,'PURCHASE',3),
    ('P02',1,'G03',95,'SEMI',3),('P02',2,'R10',5,'PURCHASE',3),
    ('T01',1,'V01',25,'SEMI',8),('T01',2,'V03',25,'SEMI',8),
    ('T01',3,'V05',25,'SEMI',8),('T01',4,'V07',25,'SEMI',8),
    ('T02',1,'V02',25,'SEMI',8),('T02',2,'V04',25,'SEMI',8),
    ('T02',3,'V06',25,'SEMI',8),('T02',4,'V08',25,'SEMI',8),
    ('T03',1,'V02',11.36,'SEMI',8),('T03',2,'V04',11.36,'SEMI',8),
    ('T03',3,'V06',11.36,'SEMI',8),('T03',4,'V08',11.36,'SEMI',8),
    ('T03',5,'P02',54.56,'SEMI',8);

-- 세트 배합%는 순중량 비율(소수 둘째 자리, 마지막 행 합계 보정), 수량은 별도 세트 구성 행이다.
INSERT INTO public.tb_co_work_standard_formula_dt(
    tenant_id,work_standard_id,sort_seq,material_id,unit,input_order,content_percent,bom_type,created_by,updated_by)
SELECT 1,h.work_standard_id,f.seq,m.material_id,m.unit,f.seq::text,f.percent,f.bom,o.actor,o.actor
FROM choco_formula f JOIN choco_standards h ON h.k=f.owner_key
JOIN choco_items m ON m.k=f.material_key CROSS JOIN choco_options o;

CREATE TEMP TABLE choco_routes(owner_key text,process_key integer,seq integer) ON COMMIT DROP;
INSERT INTO choco_routes
SELECT h.k,p.k,p.k FROM choco_standards h CROSS JOIN choco_processes p
WHERE (h.k LIKE 'G%' OR h.k='S01') AND p.k<=4
   OR h.k LIKE 'V%' AND p.k>=5
   OR h.k LIKE 'P%' AND p.k>=3
   OR h.k LIKE 'T%' AND p.k>=8;

INSERT INTO public.tb_co_work_standard_process_dt(
    tenant_id,work_standard_id,sort_seq,process_map_id,description,important,
    place,equipment,method,temp_from,temp_to,duration_from,duration_to,work_minutes,
    input_materials,remark,created_by,updated_by)
SELECT 1,h.work_standard_id,r.seq,p.map_id,p.description,p.inspection,
    g.name,p.equipment,'교육·시연용 조건. 실제 품목별 검증 기준은 별도 승인 필요.',
    CASE WHEN p.k=5 AND (m.parent_key IN ('G01') OR m.k='P01') THEN 31
         WHEN p.k=5 AND (m.parent_key='G03' OR m.k='P02') THEN 28 ELSE p.low_temp END,
    CASE WHEN p.k=5 AND (m.parent_key IN ('G01') OR m.k='P01') THEN 32
         WHEN p.k=5 AND (m.parent_key='G03' OR m.k='P02') THEN 29 ELSE p.high_temp END,
    p.minutes,p.minutes,p.minutes,'','CHOCOLATE_DEMO_20261208 / 실제 제조 기준 아님',o.actor,o.actor
FROM choco_routes r JOIN choco_standards h ON h.k=r.owner_key
JOIN choco_items m ON m.k=h.k JOIN choco_processes p ON p.k=r.process_key
JOIN choco_groups g ON g.k=p.group_key CROSS JOIN choco_options o;

INSERT INTO public.tb_co_work_standard_process_input_dt(
    tenant_id,work_standard_id,process_detail_id,formula_detail_id,sort_seq,created_by,updated_by)
SELECT 1,h.work_standard_id,p.process_detail_id,f.formula_detail_id,
    row_number() OVER (PARTITION BY p.process_detail_id ORDER BY plan.seq),o.actor,o.actor
FROM choco_formula plan JOIN choco_standards h ON h.k=plan.owner_key
JOIN public.tb_co_work_standard_formula_dt f ON f.tenant_id=1
    AND f.work_standard_id=h.work_standard_id AND f.sort_seq=plan.seq
JOIN public.tb_co_work_standard_process_dt p ON p.tenant_id=1
    AND p.work_standard_id=h.work_standard_id AND p.sort_seq=plan.process_key
CROSS JOIN choco_options o;

CREATE TEMP TABLE choco_packaging(owner_key text,seq integer,material_key text,qty numeric) ON COMMIT DROP;
INSERT INTO choco_packaging
SELECT k,1,'B01',1 FROM choco_items WHERE k LIKE 'V%'
UNION ALL SELECT k,2,CASE WHEN weight=0.05 THEN 'B02' ELSE 'B03' END,1 FROM choco_items WHERE k LIKE 'V%'
UNION ALL SELECT k,3,'B08',1 FROM choco_items WHERE k LIKE 'V%' OR k LIKE 'P%' OR k LIKE 'T%';
INSERT INTO choco_packaging VALUES
    ('P01',1,'B04',1),('P02',1,'B05',1),('P02',2,'B06',1),
    ('T01',1,'B06',1),('T02',1,'B06',1),('T03',1,'B07',1);
INSERT INTO public.tb_co_work_standard_sub_material_dt(
    tenant_id,work_standard_id,sort_seq,material_id,required_qty,consume_process,bom_type,created_by,updated_by)
SELECT 1,h.work_standard_id,p.seq,m.material_id,p.qty,'[가상] 개별·세트 포장','SUB',o.actor,o.actor
FROM choco_packaging p JOIN choco_standards h ON h.k=p.owner_key
JOIN choco_items m ON m.k=p.material_key CROSS JOIN choco_options o;

CREATE TEMP TABLE choco_sets(owner_key text,seq integer,material_key text,qty numeric) ON COMMIT DROP;
INSERT INTO choco_sets VALUES
    ('T01',1,'V01',1),('T01',2,'V03',1),('T01',3,'V05',1),('T01',4,'V07',1),
    ('T02',1,'V02',1),('T02',2,'V04',1),('T02',3,'V06',1),('T02',4,'V08',1),
    ('T03',1,'V02',1),('T03',2,'V04',1),('T03',3,'V06',1),('T03',4,'V08',1),('T03',5,'P02',2);
INSERT INTO public.tb_co_work_standard_set_product_dt(
    tenant_id,work_standard_id,sort_seq,material_id,qty,consume_process,bom_type,remark,created_by,updated_by)
SELECT 1,h.work_standard_id,s.seq,m.material_id,s.qty,'[가상] 개별·세트 포장','SET',
    '완제품 1세트 기준 구성수량',o.actor,o.actor
FROM choco_sets s JOIN choco_standards h ON h.k=s.owner_key
JOIN choco_items m ON m.k=s.material_key CROSS JOIN choco_options o;

DO $verify$
BEGIN
    IF (SELECT count(*) FROM choco_items WHERE material_id IS NOT NULL)<>38
       OR (SELECT count(*) FROM choco_partners WHERE customer_id IS NOT NULL)<>10
       OR (SELECT count(*) FROM choco_standards)<>18 THEN
        RAISE EXCEPTION 'Unexpected chocolate demo row counts.';
    END IF;
    IF EXISTS (SELECT 1 FROM choco_formula GROUP BY owner_key HAVING sum(percent)<>100) THEN
        RAISE EXCEPTION 'Formula percentages must total exactly 100.';
    END IF;
    IF EXISTS (SELECT 1 FROM choco_formula f JOIN choco_items m ON m.k=f.owner_key
               WHERE m.parent_key IS NOT NULL) THEN
        RAISE EXCEPTION 'Child items must inherit their parent formula.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM choco_standards h
        JOIN public.tb_co_work_standard_formula_dt f ON f.work_standard_id=h.work_standard_id AND f.tenant_id=1
        LEFT JOIN public.tb_co_work_standard_process_input_dt i ON i.formula_detail_id=f.formula_detail_id AND i.tenant_id=1
        WHERE i.process_input_id IS NULL
    ) THEN
        RAISE EXCEPTION 'Every demo formula row must be linked to an input process.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM choco_sets s JOIN choco_items component ON component.k=s.material_key
        JOIN choco_items parent ON parent.k=s.owner_key GROUP BY s.owner_key,parent.weight
        HAVING sum(component.weight*s.qty)<>parent.weight
    ) THEN
        RAISE EXCEPTION 'Set component net weight does not match the finished set.';
    END IF;
    IF (SELECT count(*) FROM public.tb_item_partner_price p
        JOIN choco_items m ON m.material_id=p.material_id WHERE p.tenant_id=1)<>72
       OR (SELECT count(*) FROM public.tb_item_default_supplier d
           JOIN choco_items m ON m.material_id=d.material_id WHERE d.tenant_id=1)<>20
       OR (SELECT count(*) FROM public.tb_co_work_standard_process_dt p
           JOIN choco_standards h ON h.work_standard_id=p.work_standard_id WHERE p.tenant_id=1)<>80
       OR (SELECT count(*) FROM public.tb_co_work_standard_formula_dt f
           JOIN choco_standards h ON h.work_standard_id=f.work_standard_id WHERE f.tenant_id=1)<>38
       OR (SELECT count(*) FROM public.tb_co_work_standard_sub_material_dt s
           JOIN choco_standards h ON h.work_standard_id=s.work_standard_id WHERE s.tenant_id=1)<>35
       OR (SELECT count(*) FROM public.tb_co_work_standard_set_product_dt s
           JOIN choco_standards h ON h.work_standard_id=s.work_standard_id WHERE s.tenant_id=1)<>13 THEN
        RAISE EXCEPTION 'Unexpected chocolate demo detail counts; all inserts will be rolled back.';
    END IF;
END
$verify$;
COMMIT;
