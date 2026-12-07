# 작업표준서 공정절차 투입원료 연결 테이블 추가

- 변경일: 2026-12-04
- 작업: 20261204_008 (계획서의 `_005`는 backend/DATABASE에서 다른 작업이 이미 사용 중이라 다음 빈 번호 `_008`을 사용)
- 대상: 신규 `tb_co_work_standard_process_input_dt`, 백필 원본 `tb_co_work_standard_process_dt.input_materials`
- 적용 SQL: `20261204_008_create_work_standard_process_input.sql`
- 롤백 SQL: `20261204_008_rollback.sql`

## 변경 내용

- 공정절차 행(`process_detail_id`)과 배합비 행(`formula_detail_id`)을 잇는 테이블 추가. 연결(ID)이 투입원료의 기준이며, 투입순서 라벨은 선택 보조값이다.
- 컬럼: `process_input_id bigserial PK`, `tenant_id`, `work_standard_id`, `process_detail_id`, `formula_detail_id`, `sort_seq integer`, 감사 컬럼(`created_at/updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP`, `created_by/updated_by bigint NOT NULL`).
- FK(모두 RESTRICT): `tb_tenant`, `tb_co_work_standard_process_dt(process_detail_id)`, `tb_co_work_standard_formula_dt(formula_detail_id)`.
- 제약: `uq_co_ws_process_input_formula UNIQUE (tenant_id, formula_detail_id)`, `uq_co_ws_process_input_seq UNIQUE (tenant_id, process_detail_id, sort_seq)`, `ck_co_ws_process_input_seq_positive CHECK (sort_seq >= 1)`, 인덱스 `idx_co_ws_process_input_standard (tenant_id, work_standard_id)`.
- `CREATE TABLE/INDEX IF NOT EXISTS`로 재실행 가능. `input_materials` 컬럼은 삭제하지 않는다.

## 사전 확인 (읽기 전용 MCP)

- `list_tables`: `tb_co_work_standard_process_input_dt`는 업무 DB에 없음(확인함).
- `describe_table`: `tb_co_work_standard_process_dt`(`process_detail_id`, `tenant_id`, `work_standard_id`, `sort_seq`, `input_materials text NOT NULL DEFAULT ''` 등)와 `tb_co_work_standard_formula_dt`(`formula_detail_id`, `tenant_id`, `work_standard_id`, `sort_seq`, `input_order varchar(100) NOT NULL` 등) 구조를 확인했다. 행 값은 기록하지 않는다.

## 백필 규칙 (같은 SQL 파일 2번 블록)

1. 공정 행의 `input_materials`를 `>`로 분리하고 각 토큰을 trim한다. 빈 토큰은 무시한다.
2. 토큰 순서대로, 같은 `work_standard_id`(tenant 동일)에서 `btrim(input_order) = 토큰`인 배합비 행을 모두 배합비 `sort_seq` 순으로 연결한다(중복 라벨은 모두 연결).
3. 일치하는 배합비 행이 없는 토큰은 버린다(미일치 토큰은 연결되지 않고 정보가 사라진다).
4. 한 배합비 행이 여러 공정에서 요구되면 `process_detail_id`가 가장 작은 공정이 가져가고, 나머지 공정은 그 행을 연결하지 않는다. 한 공정 안에서 같은 라벨이 반복되면 먼저 나온 토큰 기준으로 한 번만 연결한다.
5. `sort_seq`는 공정 행마다 (토큰 순서, 배합비 `sort_seq`, `formula_detail_id`) 순으로 1..n.
6. 이미 연결이 있는 공정 행은 건너뛰고 `ON CONFLICT DO NOTHING`을 사용하므로 재실행해도 중복되지 않는다.

## 검증 (격리 테스트 DB `s-erp-postgresql-test-write`, 문장 단위)

- 환경 제약: 이 DB는 `BEGIN`/`DO`를 거부하고, 이 계정은 `tb_tenant`에 접근(생성·조회·삽입)할 수 없어 `tb_tenant` FK 없이 검증했다. 두 상세 테이블은 필요한 컬럼만 가진 스크래치 사본으로 만들었다.
- 실행한 것: 생성 문장(`tb_tenant` FK 줄만 제외)과 인덱스 문장, 백필 `INSERT ... ON CONFLICT DO NOTHING` 문장을 SQL 파일과 동일하게 실행했고, 롤백의 `DROP TABLE IF EXISTS`를 실행했다.
- 시드: 작업표준서 100에 배합비 4행(가, 가, 나, 다), 작업표준서 200/300에 각 1행(가); 공정 7행 = (a) `가 > 나` (b) `나 > 다`(나는 공정1이 이미 가져감) `라 > 가`(라 미일치, 가는 공정1이 가져감) `다`(공정2가 가져감) `가`(작업표준서 200) 빈 문자열 `가 > 가`(작업표준서 300).
- 결과: 백필 6행 삽입. 공정1 = 가,가,나 순으로 `sort_seq` 1,2,3(중복 라벨 둘 다 연결), 공정2 = 다(1)만, 공정3·공정4·빈 공정은 연결 없음(경합 패배/미일치 토큰 버림), 작업표준서 200/300은 각자 자기 배합비 1행(작업표준서 간 교차 연결 없음, 반복 토큰은 한 번만). 재실행 시 0행 삽입(멱등). 롤백 후 테이블이 제거됨.
- **SQL 파일 전체는 실행하지 않았다.** 파일은 `BEGIN/COMMIT`, `COMMENT ON` 문, `tb_tenant` FK를 포함하는데 위 환경 제약으로 해당 부분은 실행·검증하지 못했다(PostgreSQL 통합 테스트의 스키마 준비에서 파일 전체가 실행되는 것으로 후속 확인 필요). 롤백 파일도 전체 실행하지 않고 `DROP TABLE` 문장만 실행했다.

## 영향 범위

- 후속 Mapper/Service가 연결 테이블을 읽고 쓰도록 같은 배포에 포함되어야 한다. 이 변경 자체는 기존 읽기·쓰기 SQL에 영향이 없다.
- 업무 DB에는 적용하지 않았다.

## 적용 시점과 업무 DB 사전 점검

- 마이그레이션은 코드 배포와 같은 시간대에 적용한다. 마이그레이션 이후 구 코드가 `input_materials`에 쓰는 값은 새 코드가 무시한다. 배포 중 구 번들을 실행하는 브라우저 탭은 `inputFormulaKeys`를 보내지 않아, 기존 연결이 있는 공정행이면 수정 저장이 400(`공정 투입원료 정보가 누락되었습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.`)이 된다.
- 업무 DB 읽기 전용 점검(건수만): `tb_co_work_standard_process_dt.input_materials` 5행, 비어 있지 않은 값 4행, `,` 포함 0행, `>` 포함 2행. `>`만으로 분리하는 백필이 기존 데이터와 맞는다.
- 참고(이 작업과 무관): `docs/database/20261204`에는 `_005`/`_006` 파일이 없고 `backend/DATABASE/20261204`에는 있다. 이 작업이 만든 차이가 아니다.

## 롤백

- 롤백 가능: `DROP TABLE IF EXISTS tb_co_work_standard_process_input_dt`. 연결 정보는 사라진다.
- `input_materials`의 라벨은 이 변경 이전에 저장된 데이터에 대해서만 기준 값이다. 이 변경 이후 저장된 행은 `input_materials`가 `''`이므로 롤백 시 그 공정의 투입원료는 복원되지 않는다.
