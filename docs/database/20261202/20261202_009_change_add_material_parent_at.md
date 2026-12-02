# 20261202_009 품목 상위 품목 여부(parent_at) 컬럼 추가

- 날짜: 2026-12-02
- 변경 내용: `tb_material_info.parent_at VARCHAR(1) NOT NULL DEFAULT 'N'` 추가, CHECK `ck_tb_material_info_parent_at`(Y/N), 기존 데이터 채움
  - 하위 품목이 한 번이라도 지정된 상위 품목은 `Y`, 그 밖은 `N`. 서버가 하위 품목 등록 시 상위의 값을 `Y`로 갱신한다. 하위 품목은 삭제가 없고 미사용 처리만 있어 한 번 Y가 되면 유지한다.
  - 기존 데이터: 하위가 있는 상위 품목(읽기 전용 확인 2026-12-02 기준 2건: 000007, 000013)을 `Y`로 채운다.
- 적용 대상 테이블: `tb_material_info`
- 선행 조건: `20261201_003_add_material_parent_and_use.sql`(`parent_material_id`)
- 영향 범위: 품목관리 목록·단건 응답 `parentAt`, 그리드 품목명 옆 "상위품목" 뱃지, 상위 품목 반제품 한정 규칙. 컬럼 추가 전에 새 백엔드를 띄우면 품목 목록이 실패하므로 스크립트를 먼저 적용한다.
- 롤백: `20261202_009_rollback_add_material_parent_at.sql`(컬럼·CHECK 삭제, 상위·하위 관계는 유지)
- 멱등성: `IF NOT EXISTS`와 조건부 UPDATE라 재실행해도 안전하다.
