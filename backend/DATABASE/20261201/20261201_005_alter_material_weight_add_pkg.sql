-- 20261201_005 품목 단위중량(material_weight) 소수 확장 + PKG중량(pkg_weight)·PKG수량(pkg_qty) 추가
-- 단위중량: 기존 중량(bigint)을 소수까지 저장하는 numeric(19,6)로 넓힌다(기존 값은 그대로 유지된다).
-- PKG중량·PKG수량: 한 포장(BOX)의 무게와 낱개(EA) 수. PKG수량 = PKG중량 ÷ 단위중량 (계산·검증은 서버·화면이 한다).
-- 소수 자릿수·반올림은 시스템 소수점 정책(co.material 계약)이 정하며 컬럼은 최대 6자리까지 담는다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다.
BEGIN;

ALTER TABLE public.tb_material_info
    ALTER COLUMN material_weight TYPE NUMERIC(19, 6) USING material_weight::NUMERIC(19, 6);

ALTER TABLE public.tb_material_info
    ADD COLUMN IF NOT EXISTS pkg_weight NUMERIC(19, 6),
    ADD COLUMN IF NOT EXISTS pkg_qty NUMERIC(19, 6);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_tb_material_info_weights_nonneg'
                   AND conrelid = 'public.tb_material_info'::regclass) THEN
        ALTER TABLE public.tb_material_info
            ADD CONSTRAINT ck_tb_material_info_weights_nonneg
            CHECK ((material_weight IS NULL OR material_weight >= 0)
               AND (pkg_weight IS NULL OR pkg_weight >= 0)
               AND (pkg_qty IS NULL OR pkg_qty >= 0));
    END IF;
END $$;

COMMENT ON COLUMN public.tb_material_info.material_weight IS '단위중량: 낱개(EA) 1개의 무게(기본단위당). 소수 허용(numeric 19,6), 소수 자릿수는 소수점 정책이 정한다';
COMMENT ON COLUMN public.tb_material_info.pkg_weight IS 'PKG중량: 한 포장(BOX)의 무게. PKG수량 × 단위중량';
COMMENT ON COLUMN public.tb_material_info.pkg_qty IS 'PKG수량: 한 포장(BOX)에 든 낱개(EA) 수. PKG중량 ÷ 단위중량';

COMMIT;
