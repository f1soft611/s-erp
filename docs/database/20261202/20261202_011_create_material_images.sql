-- 20261202_011 품목 이미지 테이블(tb_material_images) 생성
-- 품목당 여러 장의 이미지를 DB 바이너리(bytea)로 보관한다. 품목 목록 조회에는 이 테이블을 쓰지 않고, 미리보기에서 한 품목씩 조회한다.
-- 형식(PNG/JPEG/WEBP)·크기(3MB)·장수(품목당 5장)는 서버가 검증하고, 여기서는 형식·크기 CHECK만 둔다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다. 선행: tb_material_info(UNIQUE (material_id, tenant_id)).
BEGIN;

CREATE TABLE IF NOT EXISTS public.tb_material_images (
    image_id BIGSERIAL NOT NULL,
    tenant_id BIGINT NOT NULL,
    material_id BIGINT NOT NULL,
    file_name VARCHAR(200) NOT NULL,
    content_type VARCHAR(30) NOT NULL,
    file_size INTEGER NOT NULL,
    sort_seq INTEGER NOT NULL DEFAULT 0,
    image_data BYTEA NOT NULL,
    created_by VARCHAR(10),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now(),
    updated_by VARCHAR(10),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT tb_material_images_pkey PRIMARY KEY (image_id),
    CONSTRAINT fk_tb_material_images_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id) ON DELETE CASCADE,
    CONSTRAINT ck_tb_material_images_content_type
        CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
    CONSTRAINT ck_tb_material_images_file_size
        CHECK (file_size > 0 AND file_size <= 3145728)
);

-- 이미 압축된 형식이라 TOAST 압축을 시도하지 않고 바깥 저장소에 그대로 둔다.
ALTER TABLE public.tb_material_images ALTER COLUMN image_data SET STORAGE EXTERNAL;

CREATE INDEX IF NOT EXISTS ix_tb_material_images_tenant_material
    ON public.tb_material_images USING btree (tenant_id, material_id, sort_seq, image_id);

COMMENT ON TABLE public.tb_material_images IS '품목 이미지(품목당 여러 장, 최대 5장·장당 3MB는 서버가 검증)';
COMMENT ON COLUMN public.tb_material_images.image_id IS '이미지 ID';
COMMENT ON COLUMN public.tb_material_images.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_material_images.material_id IS '품목 ID(tb_material_info)';
COMMENT ON COLUMN public.tb_material_images.file_name IS '원본 파일명(경로 제거, 200자)';
COMMENT ON COLUMN public.tb_material_images.content_type IS '이미지 형식 image/png, image/jpeg, image/webp';
COMMENT ON COLUMN public.tb_material_images.file_size IS '이미지 크기(바이트, 1 이상 3145728 이하)';
COMMENT ON COLUMN public.tb_material_images.sort_seq IS '표시 순서(등록 시 현재 최대+1)';
COMMENT ON COLUMN public.tb_material_images.image_data IS '이미지 내용(바이너리)';
COMMENT ON COLUMN public.tb_material_images.created_by IS '등록자 사용자 ID 문자열';
COMMENT ON COLUMN public.tb_material_images.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_material_images.updated_by IS '수정자 사용자 ID 문자열';
COMMENT ON COLUMN public.tb_material_images.updated_at IS '수정일시';

COMMIT;
