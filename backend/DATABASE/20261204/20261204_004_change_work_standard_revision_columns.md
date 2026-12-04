# 작업표준서 헤더 개정/번호/변경사유 스키마 변경

- 변경일: 2026-12-04
- 작업: 20261204_004
- 대상: `tb_co_work_standard_hd`
- 적용 SQL: `20261204_004_add_work_standard_revision_columns.sql`
- 롤백 SQL: `20261204_004_rollback.sql`

## 변경 내용

- `work_standard_no TEXT NOT NULL` 추가. 기존 행은 `management_no` 값으로 백필한 뒤 NOT NULL로 전환하고 `UNIQUE (tenant_id, work_standard_no)` (`uq_co_work_standard_hd_tenant_work_standard_no`)를 추가한다.
- `change_reason TEXT NOT NULL DEFAULT ''` 추가.
- `management_no`는 `NOT NULL`, `UNIQUE (tenant_id, management_no)`를 그대로 유지한다.
- `material_type_code`는 nullable 컬럼으로 남기고 사용하지 않는다(데이터 손실 방지를 위해 삭제하지 않음).
- `revision` CHECK `tb_co_work_standard_hd_revision_check (revision = 1)`을 제거하고 `ck_co_work_standard_hd_revision_positive (revision >= 1)`로 교체한다.
- `uq_co_work_standard_hd_tenant_material (tenant_id, material_id)`를 제거하고 `uq_co_work_standard_hd_tenant_material_revision (tenant_id, material_id, revision)`로 교체한다.
- 모든 변경은 단일 트랜잭션이며 `IF NOT EXISTS`/`IF EXISTS`/존재 검사로 재실행 가능하다.

## 확인한 기존 제약 이름 (read-only MCP 조회)

- CHECK: `tb_co_work_standard_hd_revision_check`, `tb_co_work_standard_hd_item_kind_check`
- UNIQUE: `uq_co_work_standard_hd_id_tenant`, `uq_co_work_standard_hd_tenant_management_no`, `uq_co_work_standard_hd_tenant_material`
- PK: `tb_co_work_standard_hd_pkey`. 인덱스는 PK와 위 UNIQUE 3개 외 없음.

## 영향 범위

- 헤더 INSERT/조회/수정 SQL이 `work_standard_no`, `change_reason`을 사용하도록 후속 작업(Mapper/Service/화면)에서 함께 배포되어야 한다.
- 품목당 1건 제약이 사라지므로 조회 쿼리는 최신 개정 선택 기준이 필요하다.
- 업무 DB 조회 결과 헤더 1건, `management_no` 중복 없음, 최대 revision 1이었다(행 값은 기록하지 않음).

## 롤백

- 롤백 가능. `revision > 1`인 행이 있으면 예외로 중단하며 데이터를 삭제하지 않는다.
- 없을 때만 신규 제약 제거, 기존 CHECK/UNIQUE 복원, `change_reason`/`work_standard_no` 컬럼 삭제를 수행한다. `work_standard_no`는 `management_no`와 같은 값이었으므로 삭제해도 번호 정보는 보존된다(이후 개정 시 달라진 값은 손실).
