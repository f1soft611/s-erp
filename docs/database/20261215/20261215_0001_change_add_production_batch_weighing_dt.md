# 배합계획 계량일자(weighing_dt) 컬럼 추가 변경 이력

- 날짜: 2026-12-15
- 대상: `tb_production_batch_dt`(컬럼 추가)
- 내용: 배합계획(배치)의 배합일자(`production_dt`)와 독립적으로 계량일자(`weighing_dt`)를 둘 수 있도록 컬럼을 추가한다. 생산지시현황에서 포장일자·배합일자·계량일자를 각각 수정할 수 있게 하면서, 계량일자 ≤ 배합일자 ≤ 포장일자 순서 제약을 두기 위함이다. 기존 행은 `production_dt` 값으로 백필했다.
- 영향: 배치 생성 시 `weighing_dt`를 `production_dt`와 같은 값으로 함께 저장하도록 서비스 코드도 변경(`ProductionBatchServiceImpl`). 기존 조회·저장 로직에는 영향 없음(신규 컬럼, NOT NULL + CHECK 제약).
- 스크립트: [20261215_0001_add_production_batch_weighing_dt.sql](20261215_0001_add_production_batch_weighing_dt.sql)
- 롤백: [20261215_0001_rollback_production_batch_weighing_dt.sql](20261215_0001_rollback_production_batch_weighing_dt.sql). 계량일자 값은 사라진다(배합일자는 영향 없음).
- 적용: 2026-12-15 완료(개발 DB `s-erp_central_dev`).
