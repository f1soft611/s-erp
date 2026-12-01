# 20261201_003 품목 상위 품목·사용 여부 컬럼 추가 변경 이력

- 날짜: 2026-12-01
- 작업: 품목관리 상위·하위 품목 트리 1단계 ([사양서](../../spec/20261201/20261201_003_품목_상위하위_트리_상세사양서.md))
- 스크립트: `20261201_003_add_material_parent_and_use.sql` / 롤백 `20261201_003_rollback.sql`
- 선행: `tb_material_info` 존재(`uq_material_id_tenant_id` 유니크 필요). 다른 스크립트와 순서 무관

## 변경 내용
| 대상 | 변경 |
|---|---|
| `tb_material_info.parent_material_id` | `BIGINT NULL` 추가. 같은 테넌트의 품목을 가리키는 복합 FK `fk_tb_material_info_parent (parent_material_id, tenant_id)`, 자기 참조 금지 CHECK `ck_tb_material_info_parent_not_self`. 기존 행은 모두 NULL(독립 품목) |
| `tb_material_info.use_at` | `VARCHAR(1) NOT NULL DEFAULT 'Y'` 추가, CHECK `ck_tb_material_info_use_at (Y/N)`. 기존 행은 모두 `Y` |
| 인덱스 | `ix_tb_material_info_tenant_parent (tenant_id, parent_material_id) WHERE parent_material_id IS NOT NULL` |

## 영향 범위
- 서버가 새 컬럼을 읽고 쓰므로 **이 스크립트를 적용한 뒤** 백엔드를 배포한다. 적용하지 않으면 품목 목록 API가 실패한다.
- 컬럼은 NULL 허용·기본값이 있어 이 테이블을 조인하는 기존 쿼리(구매·영업·품질·단가 등 약 25개 매퍼)는 영향이 없다.
- 상위·하위 규칙(상위는 반제품·제품·상품, 2단계, 상위 변경 불가, 사용 중인 하위가 있으면 상위 미사용 불가)은 DB가 아니라 서버가 검증한다.
- 미사용(`use_at = 'N'`) 품목은 이번 단계에서 다른 화면의 품목 선택에서 제외하지 않는다(후속 작업).

## 롤백
롤백 스크립트로 인덱스·제약·컬럼을 제거한다. 입력된 상위·하위 관계와 사용 여부는 사라지고, 하위 품목 행은 독립 품목으로 남는다.
