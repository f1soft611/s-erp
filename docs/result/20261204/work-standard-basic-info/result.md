# 작업표준서 기본정보·버전 갱신 결과 (수정요청 Part 1)

- 작업일: 2026-12-04
- 작업지시서: [작업지시서](../../../directions/20261204/20261204_002_작업표준서_기본정보_버전갱신_작업지시서.md) / 계획: [계획서](../../../plan/20261204/20261204_008_작업표준서_기본정보_버전갱신_계획서.md), [plan](../../../superpowers/plans/2026-12-04-work-standard-basic-info-revision.md) / 사양: [상세사양서](../../../spec/20261204/20261204_008_작업표준서_기본정보_버전갱신_상세사양서.md) / 설계: [design](../../../superpowers/specs/2026-12-04-work-standard-revision-design.md)

## 변경 요약

- **DB** `20261204_004`: `work_standard_no`(백필·유일), `change_reason` 추가, revision CHECK `= 1` → `>= 1`, 품목 UNIQUE → (품목, revision). `material_type_code`는 남기고 미사용. 롤백·변경 이력·`db-schema.md` 갱신.
- **백엔드**: 작업표준서 번호 서버 발급(`WS-YYYYMMDD-NNNN`, 수정 시 유지), 관리번호 입력·필수·중복 409, 품목유형 제거, 이력 문서번호 `workStandardNo`. `POST /{id}/revisions` 버전 갱신(권한 UPDATE, 201), 최신 Revision 기준 조회(`latestOnly`, 품목별 조회), 품군 참조는 고정된 `groupRevision` 행 표시.
- **프론트엔드**: 기본정보(작업표준서 번호 읽기 전용, 관리번호 필수, 변경구분 읽기 전용, 품목유형 삭제), 버전 갱신 대화상자 `WorkStandardReviseDialog`, 버전 갱신 사전 검증, 현황 컬럼·검색·상세 패널, 이력 라벨.

## 완료 기준 대비 근거

| 요구사항 | 근거(테스트·명령) | 결과 |
|---|---|---|
| 기존 행 `work_standard_no` 백필·유일, 제약 교체 | 격리 DB 복제 테이블 문장 단위 실행 후 `pg_constraint` 확인, read-only MCP 제약 조회(아래) | 통과(스크립트 파일 자체는 미실행) |
| 작업표준서 번호 서버 발급·수정 시 유지 | `WorkStandardServiceImplTest` | 통과 |
| 관리번호 공백 거부(서버·화면) | `WorkStandardServiceImplTest`, `work-standard-pages.test.tsx`("관리번호를 입력해 주세요." 저장 차단), `work-standard-rules.test.ts` | 통과 |
| 관리번호 중복 409, 입력 유지 | `WorkStandardServiceImplTest`(제약명 기반 매핑, 모의 예외), 대화상자 오류 유지 페이지 테스트 | 통과(실 DB 드라이버 메시지 미검증) |
| 품목유형 제거(화면·요청·응답) | `WorkStandardMapperContractTest`, `work-standard-service.test.ts`(`materialTypeCode` 없음) | 통과 |
| 버전 갱신: NEW·빈값·미사용 코드 거부 | `WorkStandardServiceImplTest`, `work-standard-service.test.ts`, 대화상자 옵션 테스트 | 통과 |
| 최신 아님·stale·동시 갱신 409 | `WorkStandardServiceImplTest`(non-latest, stale, revision race), `WorkStandardControllerTest` | 통과(모의). 실제 2트랜잭션 경합 미실행 |
| 새 Revision +1, 새 번호, 이전 종료일 마감 | `WorkStandardServiceImplTest` | 통과 |
| 실패 시 전체 롤백 | `WorkStandardHttpTransactionPostgresIntegrationTest.reviseWorkStandard_failureRollsBackNewRevision` | **미실행**(격리 DB 환경변수 없음, 건너뜀) |
| 대화상자: 신규등록 제외, 실패 시 창 안 오류·입력 유지, 성공 시 토스트·새 Revision·dirty 초기화 | `work-standard-pages.test.tsx` | 통과 |
| 관리번호·적용시작일이 기준과 같으면 대화상자 열지 않음 | `work-standard-pages.test.tsx`, `work-standard-rules.test.ts`(`validateRevision`) | 통과 |
| 이력 라벨 | `change-field-labels.test.ts` | 통과 |
| Java 8 호환 | 변경 main 소스 `javac --release 8 -proc:none` | exit 0 |
| 375/768/1280px 화면 | 아래 브라우저 확인(모의 데이터 컴포넌트 마운트) | 부분 확인 |

## DB MCP 확인

- Task 1(구현 전, `s-erp-postgresql-readonly`): `list_tables`, `describe_table(tb_co_work_standard_hd)` 성공. 제약명은 `query_readonly`(`pg_constraint`)로 확인: 기존 CHECK `tb_co_work_standard_hd_revision_check (revision = 1)`, `tb_co_work_standard_hd_item_kind_check`, UNIQUE `uq_co_work_standard_hd_id_tenant`, `uq_co_work_standard_hd_tenant_management_no`, `uq_co_work_standard_hd_tenant_material`, PK. 집계만 기록: 헤더 1건, 관리번호 중복 없음, 최대 revision 1.
- Task 3 및 이 결과 작성 시점(2026-12-04, read-only `query_readonly`): 같은 DB에 `work_standard_no TEXT NOT NULL`, `change_reason TEXT NOT NULL DEFAULT ''`, `ck_co_work_standard_hd_revision_positive CHECK (revision >= 1)`, `uq_co_work_standard_hd_tenant_material_revision`, `uq_co_work_standard_hd_tenant_work_standard_no`, `uq_co_work_standard_hd_tenant_management_no`가 존재하고 기존 `revision = 1` CHECK와 `uq_..._tenant_material`은 없다. `material_type_code`는 nullable로 남아 있다.
- 공통코드(집계): 테넌트 1개, `WORK_STANDARD_CHANGE_TYPE` 그룹 보유 테넌트 1개, `NEW` 항목 보유 테넌트 1개.
- 자격 증명, 연결 문자열, 행 데이터는 기록하지 않았다.

## 마이그레이션 적용 여부 (정확히)

- **에이전트가 실행한 것**: `s-erp-postgresql-test-write`(격리 DB `s_erp_mcp_test`, 업무 테이블 0개 확인)에 원본 제약을 가진 복제 테이블(1행)을 만들고 004의 문장을 하나씩 실행해 새 CHECK·UNIQUE 생성, 기존 품목 UNIQUE 제거, 같은 품목 revision 2 삽입 가능을 확인한 뒤 복제 테이블을 삭제했다.
- **실행하지 않은 것**: `20261204_004_add_work_standard_revision_columns.sql` 파일 자체(격리 DB 정책이 `BEGIN/COMMIT`과 `DO` 블록을 거부), `20261204_004_rollback.sql`(한 번도 실행하지 않음, DO 블록 멱등성은 코드 점검만). 에이전트는 업무 DB에 쓰지 않았다.
- **업무 DB 상태**: 위 read-only 조회 결과 업무 DB(read-only MCP 대상)는 이미 004 적용 후 구조다. 적용 주체·방법은 에이전트 작업 기록에 없다(사용자 측 적용으로 추정, 확인 필요).

## 테스트 결과

- 백엔드 작업표준서 테스트: `mvn test -Dtest='egovframework.let.co.master.workstandard.**.*Test,ChangeDocWorkStandardTest'` → 66건, 실패 0, 오류 0, 건너뜀 1(Postgres 통합 테스트), BUILD SUCCESS.
- 백엔드 전체 `mvn test` → 2489건, 실패 0, 오류 0, 건너뜀 14, BUILD SUCCESS.
- 프론트 대상 7개 파일(`work-standard-pages`, `-service`, `-rules`, `change-field-labels`, `-formula-picker`, `-process-multiline`, `-process-picker`) → 81/81 통과. `npm run build` exit 0, `tsc -p tsconfig.app.json --noEmit` 오류 없음.
- 프론트 전체 `npm run test` → 테스트 파일 17 실패/376 통과, 테스트 38 실패/4366 통과. 38건 중 36건은 이 작업이 변경하지 않은 파일(dashboard-sidebar 10, sales-order-create-page 8, document-write-page, f1-grid 2 등). 2건은 `work-standard-pages.test.tsx`의 전체 실행 부하 시 30초 타임아웃이며 단독 실행 시 통과(8.8초, 11.6초). 테스트 제한 시간은 변경하지 않았다.

## 브라우저 확인

- **방식**: 실행 중인 Vite 개발 서버(127.0.0.1:4173, 기존 서버 재사용·종료하지 않음)에 `frontend/tests/*.browser.mjs`와 같은 방식(Playwright, 스텁 HTML, `/api/**` 모의 응답)으로 `WorkStandardBasicInfo`와 `WorkStandardReviseDialog`를 직접 마운트했다. 스크립트는 저장소 밖 임시 경로에서 실행했고 소스·테스트 파일은 추가하지 않았다. 페이지 오류(`pageerror`) 없음.
- **확인 내용(375/768/1280px 각각)**:
  - `new-required-*.png`: 신규 화면에서 작업표준서 번호 "저장 시 자동 발급"(읽기 전용), 관리번호 필수 오류 "관리번호를 입력해 주세요.", 변경구분 신규등록, 품목유형 필드 없음(스크립트에서 단언).
  - `revise-blocked-*.png`: 관리번호·적용시작일이 기준과 같을 때 `validateRevision` 실제 결과 두 문구. 상단 오류 `Alert`은 등록 화면과 같은 형태로 하네스에서 재현한 것이다.
  - `revise-dialog-*.png`: 버전 갱신 대화상자, 변경구분 목록에 신규등록 없음(스크립트에서 단언), 변경사유 입력·글자 수 표시.
  - `revise-409-*.png`: 대화상자 안 오류 표시. 오류 문구 "이미 사용 중인 관리번호입니다."는 서버 응답이 아니라 prop으로 넣은 모의 값이다.
- 375px에서 가로 스크롤·겹침은 보이지 않았다.

![신규 1280](screenshots/new-required-1280.png)
![사전 검증 768](screenshots/revise-blocked-768.png)
![대화상자 1280](screenshots/revise-dialog-1280.png)
![409 375](screenshots/revise-409-375.png)

## 미검증

- **실제 백엔드+DB 연결 전체 흐름(관리번호로 등록 → 중복 관리번호 서버 409 → 버전 갱신 → 다시 조회 시 새 Revision)은 브라우저에서 검증하지 못했다.** 격리 DB에는 앱 스키마가 없고 004 스크립트 파일을 실행할 수 없으며(BEGIN/DO 거부), 8080에서 실행 중인 백엔드는 연결 대상 DB와 반영된 코드 버전을 확인할 수 없어(업무 DB일 가능성) 쓰기 흐름에 사용하지 않았다. 위 스크린샷은 컴포넌트 단위 모의 데이터 화면이며 저장·재조회 흐름의 증거가 아니다.
- Postgres 통합 테스트(롤백, `latestOnly` NOT EXISTS, 제약명 기반 중복 매핑) 미실행: `WORK_STANDARD_TEST_*` 환경변수 없음.
- 실제 동시 버전 갱신 경합(잠금 대기·재조회)은 코드 추론과 모의 테스트만.

## 알려진 한계·확인 필요 결정

1. **관리번호는 Revision 간에도 유일**(기존 제약 유지). 대화상자에는 관리번호 입력이 없어, 화면에서 새 관리번호를 먼저 입력해야 하며 같으면 사전 검증으로 막는다. 대화상자에 관리번호 입력을 넣거나 제약을 (관리번호, revision)으로 완화할지 결정 필요.
2. **변경사유 500자, 관리번호 100자 상한**은 문서에 없던 값이다(컬럼은 TEXT). 유지 여부 확인.
3. **자식 품목의 `groupRevision`은 버전 갱신 시 기준 값을 복사**하고 수정으로도 바뀌지 않아, "품군 새 Revision 있음" 표시를 해소할 경로가 없다. 버전 갱신 시 최신 품군 Revision으로 재고정할지 결정 필요.
4. **이전 Revision도 수정 가능**(PUT 허용)해 적용기간이 겹칠 수 있다.
5. **최신 Revision 삭제 시 이전 Revision의 적용종료일을 되돌리지 않는다.**
6. **새 Revision은 이전 개정일자를 그대로 유지**한다(예전 흐름은 오늘 날짜). 기본값 지정 여부 확인.
7. 버전 갱신 진입점이 둘이다(현황 수정 창, 현황 'revise' 창). 이전 Revision 종료일을 바꿀 때 이전 Revision에도 변경 이력(`recordUpdate`)을 남긴다(계획 외 추가).
8. **`20261204_002_rollback.sql`(영업 라인 상태 작업)**: Task 1 중 양쪽 폴더의 미추적 파일을 실수로 덮어써 원본이 사라졌고, `20261204_002_change_sales_line_status_codes.md`를 근거로 다시 작성했다. 해당 작업 담당자의 확인이 필요하다.
9. 롤백의 컬럼 COMMENT `IS NULL` 처리는 기존 코멘트가 있었다면 지울 수 있다.
10. `closePreviousEndDate`(프론트 rules)는 테스트에서만 쓰인다.

## 남은 사항 (후속 작업 기록)

### 후속 부분 (설계: [2026-12-04-work-standard-revision-design.md](../../../superpowers/specs/2026-12-04-work-standard-revision-design.md))

| 순서 | 부분 | 상태 |
| --- | --- | --- |
| 2 | 공정절차·투입원료: 항목/박스/수량/면적/작업시간/방법/장소/설비/용기 제거, 중요 체크 시 작업설명 강조, 투입원료 가운데 정렬, 투입원료 ID 연결 테이블(`process_input_dt`) | 계획 미작성 |
| 3 | 배합비 트리 그리드: 소모공정·유효기간 제거, BOM 구분 공통코드(구매품/반제품) seed, 반제품 최신 배합비 읽기전용 자식 표시 | 계획 미작성 |
| 4 | 부재료/셋트제품: 유효기간 삭제, 셋트제품 소모공정(공정 행 참조) 추가 | 계획 미작성 |

- 열린 항목: 공정 행 ID가 집계 저장 시 유지되는지(2·4부 참조 전제)는 2부 사양서에서 확인한다.
- 소모처리 규칙(생산실적 등록 시 연결된 투입원료 소모, 반제품은 원료풀기 체크 시에만 하위 배합 추가 소모)은 설계 문서에만 기록했고 구현은 생산실적 기능에서 한다.

### 1부 확인 대기 결정 (위 "알려진 한계" 1~6번)

관리번호 Revision 간 유일 여부, 변경사유·관리번호 길이 상한, 자식 품목 `groupRevision` 재고정, 이전 Revision 수정 허용, 최신 Revision 삭제 시 이전 적용종료일 복원, 새 Revision 개정일자 기본값은 사용자 결정 전까지 현재 동작을 유지한다.

### 운영 확인 필요

- 업무 DB는 읽기 전용 확인 시점에 이미 `20261204_004` 적용 상태였고 적용 주체는 기록이 없다. 적용한 담당자 확인이 필요하다.
- 마이그레이션·롤백 SQL은 파일 단위로 실행하지 못했다(문장 단위로 격리 DB 임시 테이블에서만 확인). 배포 전 스테이징에서 파일 전체 실행과 롤백을 한 번 확인한다.
- Postgres 통합 테스트는 `WORK_STANDARD_TEST_*` 환경변수가 있는 환경에서 한 번 실행한다.
- 작업표준서 번호 제약(`uq_co_work_standard_hd_tenant_work_standard_no`) 위반 시 서비스의 중복 메시지가 관리번호 문구로 나갈 수 있다(`WorkStandardServiceImpl` duplicateConflict, 발급기가 중복을 만들 수 없어 현실 가능성 낮음).
- `STALE_MESSAGE` 문구 리터럴이 중복되어 있다(정리 대상).

## 복사용 커밋 제목/내용

- 제목: `feat: 작업표준서 번호·관리번호와 버전 갱신`
- 내용: 작업표준서 번호 서버 발급과 관리번호 필수 입력, 품목유형 제거, 변경구분 읽기 전용, 버전 갱신 API(POST /{id}/revisions)와 대화상자, 최신 Revision 기준 조회, 스키마 20261204_004(번호·변경사유 컬럼, revision 제약 완화)와 롤백·변경 이력
