# 20261202_011 품목 이미지 테이블(tb_material_images) 생성

- 날짜: 2026-12-02
- 변경 내용: `tb_material_images` 신규 생성. 품목당 여러 장의 이미지를 `bytea`로 보관한다.
  - 컬럼: `image_id`(BIGSERIAL PK), `tenant_id`, `material_id`, `file_name`(200자), `content_type`(`image/png`·`image/jpeg`·`image/webp` CHECK), `file_size`(1~3145728 CHECK), `sort_seq`(표시 순서), `image_data`(`bytea`, 저장 방식 EXTERNAL), 감사 컬럼 `created_by`·`updated_by`(varchar(10), `tb_material_info`와 같은 형식)·`created_at`·`updated_at`.
  - FK: `(material_id, tenant_id) → tb_material_info(material_id, tenant_id)` ON DELETE CASCADE(품목은 삭제 없이 미사용 처리만 있으나 물리 삭제 시 이미지도 함께 지운다).
  - 인덱스: `ix_tb_material_images_tenant_material (tenant_id, material_id, sort_seq, image_id)`.
  - 형식·크기 외 규칙(품목당 5장, 파일 내용 시그니처)은 서버가 검증한다.
- 적용 대상 테이블: `tb_material_images`(신규)
- 선행 조건: `tb_material_info`의 `UNIQUE (material_id, tenant_id)`(`uq_material_id_tenant_id`)
- 영향 범위: 품목관리 이미지 미리보기·등록·삭제 API. 품목 목록·단건 조회는 이 테이블을 읽지 않아 영향 없다. 테이블이 없는 환경에서는 이미지 API만 실패한다.
- 롤백: `20261202_011_rollback_create_material_images.sql`(테이블 삭제, 등록된 이미지는 모두 사라짐)
- 멱등성: `IF NOT EXISTS`라 재실행해도 안전하다.
