# 20261208_004 품목구분·판당수량 추가

- 일자: 2026-12-08
- 배경: 품목관리 트리 보기를 품군/셋트 두 가지로 나눠 보기 위해, 품목이 품군·품규·셋트 중 무엇으로 쓰이는지를 명시적으로 표시하는 컬럼이 필요하다. 지금까지는 "품목계정=반제품이면 품군 가능"처럼 품목계정에서 암묵적으로 유추했는데, 반제품이라고 반드시 품군은 아니고 제품이라고 반드시 품규는 아니므로 별도 컬럼으로 뗀다. 판당수량은 생산에서 쓰는 별도 수량 항목으로 함께 추가한다.

## 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_material_info.material_division_code`(신규) | VARCHAR(10), NULL 허용. 공통코드 `MATERIAL_DIVISION`의 `GROUP`(품군)·`SPEC`(품규)·`SET`(셋트)·`ETC`(기타) 중 하나 |
| `tb_material_info.plate_qty`(신규) | NUMERIC, NULL 허용. 판당수량(제품 1판 구성 수량), 소수 2자리 |
| `tb_common_code_group`/`tb_common_code_item`(신규) | `MATERIAL_DIVISION` 그룹과 4개 항목(GROUP/SPEC/SET/ETC) 시드 |

- 재사용 가능한 기존 컬럼(`drawing`·`manufactory`·`part_no`·`accounting_code`·`mat_cata_type`)이 있었으나, 혼선을 피하기 위해 신규 컬럼으로 결정했다(사용자 확정).
- 미사용 컬럼 4개(`drawing`·`manufactory`·`part_no`·`accounting_code`)는 그대로 둔다(이번 작업과 무관).

## 애플리케이션 규칙(코드에서 강제, DB 제약 아님)

- 품목계정(`material_type_code`) = `SEMI`(반제품): `material_division_code`는 `GROUP` 또는 `ETC`만 허용, 필수 입력
- 품목계정 = `PRODUCT`(제품): `material_division_code`는 `SPEC`·`SET`·`ETC`만 허용, 필수 입력
- 그 외 품목계정: `material_division_code` 선택 입력(값을 주면 `ETC`만 허용)
- 하위 품목(품규) 등록 가능 여부(기존 "품목계정=반제품"만으로 판단하던 것)는 이제 "품목계정=SEMI **그리고** material_division_code=GROUP"일 때만으로 바뀐다

## 영향 범위

신규 컬럼 2개와 공통코드 그룹 1개(항목 4개) 추가뿐. 기존 행은 두 컬럼 모두 NULL로 유지되어 동작이 바뀌지 않는다. 코드 배포 후, 품목계정이 반제품·제품인 기존 품목을 수정하려면 품목구분을 채워야 저장된다(신규 등록은 바로 적용).

## 롤백

`20261208_004_rollback_material_division_and_plate_qty.sql` — 두 컬럼과 공통코드 그룹·항목을 삭제한다. 저장된 값은 소실된다.

## 근거

- 대화 결정: 품목관리 품군/셋트 트리 보기, 품목구분 공통코드화, 판당수량 추가(2026-12-08)
