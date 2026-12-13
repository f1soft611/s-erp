# 품목 박스종류·내입수량(구) 컬럼 추가 변경 이력

- 날짜: 2026-12-11
- 대상: `tb_material_info`(컬럼 추가)
- 내용: 박스종류(`box_type_code`, 공통코드 `BOX_TYPE` 선택값)와 내입수량(구)(`legacy_inner_qty`, 정수)를 추가한다. 품목 등록 폼의 규격·분류 그룹을 재배치하면서 함께 추가했다. 품목재질(`material_quality`)·PKG중량(`pkg_weight`)은 폼에서만 숨기고 컬럼·계산식은 그대로 둔다(스키마 변경 없음).
- 영향: 기존 행은 두 컬럼 모두 NULL. 신규 컬럼 추가라 기존 기능에 영향 없음.
- 스크립트: [20261211_0002_add_material_box_fields.sql](20261211_0002_add_material_box_fields.sql). 재실행해도 안전함(IF NOT EXISTS).
- 롤백: [20261211_0002_rollback_material_box_fields.sql](20261211_0002_rollback_material_box_fields.sql). 입력된 박스종류·내입수량(구) 값은 사라진다.
- 선행 조건: 공통코드 그룹 `BOX_TYPE`은 사용자가 공통코드관리 화면에서 이미 등록해 둠(이 스크립트는 컬럼만 추가하며 공통코드 데이터는 건드리지 않는다).
