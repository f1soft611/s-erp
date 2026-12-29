# DB 마이그레이션 절차 (개발 DB `s-erp_central_dev`)

목적: 스키마·데이터 변경을 "보여 주고 → 오너 확인 → 에이전트가 직접 적용 → 기록" 한 번에 끝낸다. 적용 방법을 두고 오가지 않는다.

## 1. 파일 규칙

- 위치: 이 폴더(`db/migrations/`)
- 이름: `YYYYMMDD_HHMM_<name>.sql` (예: `20261205_1030_add_stock_onhand_index.sql`). `<name>`은 영문 소문자·숫자·밑줄
- 롤백: 같은 이름에 `_rollback`을 붙인 파일(`20261205_1030_add_stock_onhand_index_rollback.sql`). 롤백이 불가능하면 본 파일 머리 주석에 `-- rollback: 불가(이유)`를 쓴다
- 본 파일 머리 주석(필수): 목적, 대상 테이블, 영향 범위, 선행 스크립트, 롤백 방법
- 한 파일 = 한 변경. 데이터 변경은 `current_database()` 확인과 사전 점검(preflight)을 넣는다. 예: `backend/DATABASE/20261204/20261204_010_seed_location_lot_dev_data.sql`
- 트랜잭션: 파일에 `BEGIN; … COMMIT;`이 있으면 그대로 실행하고, 없으면 실행기가 한 트랜잭션으로 감싼다

## 2. 순서 (에이전트)

1. SQL·롤백 파일을 이 폴더에 작성한다.
2. 보여 주기: `scripts/apply-migration.sh db/migrations/<file>.sql`
   - 스크립트 전문, 대상 DB, 해시를 출력하고 아무것도 바꾸지 않는다.
   - 채팅에 요약(무엇을, 몇 행, 롤백 방법)과 함께 올리고 오너 확인을 기다린다.
3. 오너가 채팅에서 "적용"(또는 같은 뜻)으로 답하면 에이전트가 직접 적용한다. 다시 묻지 않는다.
   - `scripts/apply-migration.sh db/migrations/<file>.sql --confirmed`
   - 접속 DB가 `s-erp_central_dev`가 아니면 아무것도 실행하지 않고 중단한다.
   - 실패하면 전체 롤백되고 오류를 그대로 보고한다. 고친 뒤 2번부터 다시 한다.
4. 성공하면 [APPLIED.md](APPLIED.md)에 자동 기록된다. 같은 해시는 `--force` 없이 다시 실행되지 않는다.
5. 읽기 전용 MCP(`s-erp-postgresql-readonly`)로 결과(테이블·컬럼·제약·건수)를 확인한다.
6. 프로젝트 규칙(루트 `AGENTS.md`)대로 `backend/DATABASE/YYYYMMDD/`·`docs/database/YYYYMMDD/`에 같은 SQL·롤백·변경 이력(`.md`)을 두고 `docs/database/db-schema.md`를 갱신한다. 이 폴더는 적용 절차와 기록용이고 날짜별 이력 관리를 대체하지 않는다.

연결 확인만: `scripts/apply-migration.sh --check` (대상 DB 이름만 출력).
접속 정보는 `backend/src/main/resources/application-dev.properties`(Git 제외)에서 읽고, 출력·문서·채팅에 남기지 않는다.

## 3. 금지

- 오너 확인 전 `--confirmed` 실행
- 운영·다른 테넌트 DB 적용, 실행기 우회(임시 JDBC 프로그램, 수동 클라이언트)
- 적용된 파일 수정. 고칠 것이 있으면 새 파일을 만든다

## 4. 기존 스크립트 (옮기지 않음)

이 절차 이전 스크립트는 날짜별 폴더에 그대로 있다. 적용 여부는 각 `*_change_*.md`의 상태 줄이 기준이다.

| 위치 | 내용 | 개발 DB 적용 |
|---|---|---|
| `backend/DATABASE/20261202/20261202_014_*` | LOT 마스터 `tb_material_lot` | 적용 |
| `backend/DATABASE/20261202/20261202_015_*` | 재고 3단 테이블(생성) | 적용 |
| `backend/DATABASE/20261202/20261202_016_*` | 재고 테이블 이름 `tb_stock_*`로 변경 | 적용 |
| `backend/DATABASE/20261204/20261204_003_*` | 창고 Location·품목 기본 위치, 메뉴·이력 코드 seed | 적용 |
| `backend/DATABASE/20261204/20261204_004_*` | 개발 DB 시험 데이터(LOT 소급·Location 200개) | 적용 |
| `backend/DATABASE/<그 외 날짜>/`, `docs/database/` | 이전 작업들 | 각 변경 이력 참조 |

`docs/database/`에 같은 파일의 사본이 있다(AGENTS.md 규칙).

## 5. 중앙 DB(`s-erp_central`) 적용 (오너 승인 시에만)

- 실행기: `scripts/apply-central-migration.sh` (대상 DB `s-erp_central` 고정, 접속 DB 이름이 다르면 중단). 기록: [APPLIED_CENTRAL.md](APPLIED_CENTRAL.md)
- 접속 정보: `backend/src/main/resources/application-central.properties`(Git 제외). 오너가 만들며 에이전트는 내용을 읽거나 출력하지 않는다.
- 스크립트 **한 건마다** 보여 주고(SHOW) 오너의 개별 승인을 받은 뒤에만 `--confirmed`로 적용한다. 앞 승인이 다음 파일로 이어지지 않는다.
- 적용 전 읽기 전용 MCP(`s-erp-postgresql-readonly-central`)로 선행 개체를 확인하고, 적용 후 결과를 확인한다.
- 개발 DB용 §3 금지 중 "다른 DB 적용"은 이 절의 실행기에 한해 예외다. 실행기 우회는 여전히 금지한다.

## 6. 테넌트 DB 적용 (전용 DB를 쓰는 테넌트)

테넌트는 DB가 따로라서 중앙 DB에 적용한 변경은 반영되지 않는다. 새 SQL을 만들 때마다 머리 주석에 다음 중 하나를 적는다. 없으면 `TenantMigrationCoverageTest` 가 실패한다.

```
-- tenant: V3__add_something.sql
-- tenant: 불필요 — 이유
```

- 테넌트용 파일: `backend/src/main/resources/db/tenant/V{번호}__{설명}.sql`. 번호는 이어서 붙인다.
- `current_database()` 확인, psql 명령, 고정 `tenant_id` 를 쓰지 않는다. 적용한 파일은 고치지 않는다.
- 파일 하나가 한 트랜잭션이다. `BEGIN`/`COMMIT`/`ROLLBACK`, `CONCURRENTLY`, `VACUUM` 을 넣지 않는다(테스트가 막는다). 중앙용 SQL을 복사할 때 `BEGIN;`·`COMMIT;` 을 지운다.
- 번호는 **배포된 가장 큰 번호보다 크게** 붙인다. 여러 브랜치에서 만들면 병합할 때 번호를 다시 확인한다.
- DB를 백업에서 복원했다면 `tb_system_tenant_db.applied_version` 도 그 DB의 값으로 맞춘다.
- 적용은 배포 후 테넌트관리 화면의 `일괄 마이그레이션` 으로 한다. 적용 전에 대상 DB를 백업한다.
