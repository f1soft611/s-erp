# 20261201_005 품목 단위중량 소수 확장·PKG중량·PKG수량 추가 변경 이력

- 날짜: 2026-12-01
- 작업: 품목 PKG중량·PKG수량 추가 ([사양서](../../spec/20261201/20261201_005_품목_패키지중량수량_상세사양서.md))
- 스크립트: `20261201_005_alter_material_weight_add_pkg.sql` / 롤백 `20261201_005_rollback.sql`
- 선행: `tb_material_info` 존재. `20261201_003`과 순서 무관

## 변경 내용
| 대상 | 변경 |
|---|---|
| `tb_material_info.material_weight` | `bigint` → `numeric(19,6)`. 기존 값은 그대로(103건 모두 정수 샘플). 화면 이름은 `단위중량` |
| `tb_material_info.pkg_weight` | `numeric(19,6) NULL` 추가. 한 포장(BOX)의 무게 |
| `tb_material_info.pkg_qty` | `numeric(19,6) NULL` 추가. 한 포장(BOX)에 든 낱개(EA) 수 |
| CHECK `ck_tb_material_info_weights_nonneg` | 세 값 모두 NULL 또는 0 이상 |

## 영향 범위
- 서버가 `numeric` 단위중량과 새 컬럼을 읽고 쓰므로 **이 스크립트를 적용한 뒤** 백엔드를 배포한다. 적용하지 않으면 품목 목록·저장이 실패한다.
- `material_weight`는 이 화면 외에 쓰는 곳이 없다. 타입을 넓히는 것이라 기존 쿼리·값에 영향이 없다.
- 소수 자릿수·반올림은 시스템 소수점 정책(`co.material` 계약, `decimal` 유형)이 정하고 서버가 검증한다. 컬럼은 최대 6자리까지 담는다.

## 롤백
롤백 스크립트로 PKG 컬럼과 CHECK를 지우고 단위중량을 정수로 되돌린다. PKG 값은 사라지고 소수 단위중량은 반올림된다.
