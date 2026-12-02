-- 20261202_009 품목 상위 품목 여부(parent_at) 컬럼 추가
-- 하위 품목이 한 번이라도 지정된 상위 품목은 Y, 그 밖의 품목은 N이다. 하위 품목은 삭제가 없고 미사용 처리만 있어 한 번 Y가 되면 유지한다.
-- 서버가 하위 품목 등록 시 같은 트랜잭션에서 상위의 값을 Y로 갱신한다. 기존 데이터는 아래에서 하위가 있는 상위를 Y로 채운다.
-- 상위 품목은 반제품만 가능하다는 규칙은 서버가 검증한다. 여기서는 기본 CHECK만 둔다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다. 선행: 20261201_003(parent_material_id).
BEGIN;

ALTER TABLE public.tb_material_info
    ADD COLUMN IF NOT EXISTS parent_at VARCHAR(1) NOT NULL DEFAULT 'N';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_tb_material_info_parent_at'
                   AND conrelid = 'public.tb_material_info'::regclass) THEN
        ALTER TABLE public.tb_material_info
            ADD CONSTRAINT ck_tb_material_info_parent_at CHECK (parent_at IN ('Y', 'N'));
    END IF;
END $$;

UPDATE public.tb_material_info p
SET parent_at = 'Y'
WHERE p.parent_at <> 'Y'
  AND EXISTS (SELECT 1 FROM public.tb_material_info c
              WHERE c.tenant_id = p.tenant_id AND c.parent_material_id = p.material_id);

COMMENT ON COLUMN public.tb_material_info.parent_at IS '상위 품목 여부 Y/N. 하위 품목이 한 번이라도 지정된 상위 품목은 Y(반제품만 가능). 서버가 하위 품목 등록 시 자동으로 갱신한다';

COMMIT;
