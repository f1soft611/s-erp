# 작업표준서 공정절차·투입원료 결과 (수정요청 Part 2)

- 작업일: 2026-12-04
- 작업지시서: [작업지시서](../../../directions/20261204/20261204_011_작업표준서_공정절차_투입원료_작업지시서.md) / 계획: [계획서](../../../plan/20261204/20261204_011_작업표준서_공정절차_투입원료_계획서.md), [plan](../../../superpowers/plans/2026-12-04-work-standard-process-input.md) / 사양: [상세사양서](../../../spec/20261204/20261204_011_작업표준서_공정절차_투입원료_상세사양서.md) / 설계: [design](../../../superpowers/specs/2026-12-04-work-standard-revision-design.md)
- 브랜치: `feature/20261204-work-standard-process-input` (Part 1 브랜치에서 분기). 커밋하지 않았다.

## 변경 요약

- **DB** `20261204_008`: 연결 테이블 `tb_co_work_standard_process_input_dt`(공정 행 ↔ 배합비 행, `sort_seq`), 한 배합비는 한 공정(`uq_co_ws_process_input_formula`), 기존 `input_materials` 라벨 백필, 롤백·변경 이력·`db-schema.md`, 통합 테스트 스키마 준비에 스크립트 추가. 제거된 9개 컬럼과 `input_materials`는 삭제하지 않고 그대로 둔다.
- **백엔드**: 요청 `formulaRows[].clientKey`·`processRows[].inputFormulaKeys`, 응답 `inputFormulaDetailIds`와 서버 파생 `inputMaterials`. 제거 9개 필드를 VO·Mapper(INSERT·`ON CONFLICT DO UPDATE` 목록)에서 삭제해 신규는 기본값, 기존 값은 저장 후에도 보존. 투입순서 규칙(공백 정규화, `>`·`,` 금지, 100자)과 키 검증(알 수 없는 키·중복 키·두 공정에 같은 키·`clientKey` 중복) 400. 저장·버전 갱신(새 ID로 복사)·삭제 시 연결 처리(RESTRICT FK 때문에 연결을 먼저 삭제).
- **프론트엔드**: 공정절차 9개 열 제거, 중요 행 작업설명 굵게, 투입원료 가운데 정렬, 투입원료 선택 대화상자 재작성(라벨당 체크박스 1개, `일부 연결`, `다른 공정(...)에서 사용 중` 잠금, 토글한 라벨만 변경), 연결 안 된 배합비 비차단 경고, 투입순서 입력 규칙(셀 오류·대소문자 변형 경고), 서비스의 키 송수신, 이력 라벨 정리, 미사용 소수 정밀도 계약(`area`, `workMinutes`) 항목 제거.
- **설계**: 연결(ID)이 기준이고 라벨은 고르는 도구다. 라벨 선택은 그 시점에 확장되며 이후 라벨 이름 변경은 연결을 바꾸지 않는다. 한 배합비 행은 한 공정에만 연결(사용자: 나눠 투입 없음). 품규는 연결 불가.
- **소모처리 방안(생산실적에서 구현, 이번에는 문서만)**: 공정 실적 등록 시 연결된 모든 배합비 행을 소모. 연결 행이 반제품이고 원료풀기가 체크되면 그 반제품의 최신 작업표준서 배합비 원료도 재귀 소모, 체크가 없으면 반제품 품목 자체만 소모. 상세는 [사양서 §6](../../../spec/20261204/20261204_011_작업표준서_공정절차_투입원료_상세사양서.md).

## 완료 기준 대비 근거

원 요청의 공정절차 항목별 근거다.

| 요구사항 | 근거(테스트·명령) | 결과 |
|---|---|---|
| 항목·박스·수량·면적·작업시간·방법·장소·설비·용기 제거 | 열 목록 단언 `work-standard-process-picker.test.tsx`(drops the nine removed columns), 요청 본문 `work-standard-service.test.ts`, 이력 라벨 `change-field-labels.test.ts`, `WorkStandardMapperContractTest`(INSERT에 9개 컬럼·`input_materials` 없음), `WorkStandardServiceImplTest`(제거 필드 없는 요청 저장) | 통과 |
| 제거 컬럼의 기존 DB 값 보존 | `WorkStandardMapperContractTest`(`ON CONFLICT DO UPDATE SET` 목록에서 제외) | 통과(Mapper SQL 텍스트 수준). 실제 DB 재저장 후 값 보존은 `WorkStandardHttpTransactionPostgresIntegrationTest`(**미실행**) |
| 중요 체크 시 작업설명 강조 | `work-standard-process-picker.test.tsx`(emphasizes the description of important rows only: 중요일 때만 굵게), 브라우저 확인 중 계산 스타일 700/400 | 통과 |
| 투입원료 가운데 정렬 | `work-standard-process-picker.test.tsx`(centers 투입원료), 브라우저 확인 중 계산 `text-align: center` | 통과 |
| 투입원료를 ID로 연결 저장·조회 | `WorkStandardServiceImplTest`(키→ID 해석, 재정렬·삭제·신규 행 매핑, 파생 `inputMaterials`), `work-standard-service.test.ts`(응답→행 ID, 요청 `clientKey`·`inputFormulaKeys`) | 통과(모의). 실제 DB 왕복은 통합 테스트 **미실행** |
| 같은 배합비의 다중 공정·중복 키·미지정 키·`clientKey` 중복 거절 | `WorkStandardServiceImplTest` | 통과 |
| 투입순서 규칙(`>`, `,`, 101자, 공백 정규화) | `WorkStandardServiceImplTest`(정확한 메시지), `work-standard-rules.test.ts`, 서비스 테스트의 요청 단계 | 통과 |
| 선택 대화상자: 공유 라벨 1개 체크박스, `일부 연결`, 다른 공정 잠금, 토글한 라벨만 변경 | `work-standard-process-picker.test.tsx`, `work-standard-rules.test.ts`(`applyInputOrderSelection`, `linkState`) | 통과 |
| 연결 안 된 배합비 비차단 경고 | `work-standard-process-picker.test.tsx` | 통과 |
| 버전 갱신이 새 ID로 연결 복사 | `WorkStandardServiceImplTest`, `work-standard-service.test.ts`(개정 요청에 키 포함) | 통과(모의). 통합 테스트 **미실행** |
| 투입원료 생산실적 소모처리 방안 | 이 문서, [사양서 §6](../../../spec/20261204/20261204_011_작업표준서_공정절차_투입원료_상세사양서.md), [설계](../../../superpowers/specs/2026-12-04-work-standard-revision-design.md) | 문서화(구현은 생산실적) |
| 마이그레이션 백필 규칙 | 격리 DB 문장 단위 실행(아래) | 통과(파일 전체 미실행) |
| 375/768/1280px 화면 | 아래 브라우저 확인(모의 데이터 컴포넌트 마운트) | 부분 확인 |

## DB MCP 확인

- 구현 전(Task 1, `s-erp-postgresql-readonly`): `list_tables`로 연결 테이블이 없음을 확인, `describe_table`로 `tb_co_work_standard_process_dt`(`input_materials text NOT NULL DEFAULT ''` 포함)와 `tb_co_work_standard_formula_dt`(`input_order varchar(100) NOT NULL` 포함) 구조 확인. 행 값은 기록하지 않았다. 설계 단계 읽기 전용 점검에서 배합비 6행, `>`·`,`·이상한 공백 없음, 최대 길이 3을 확인했다.
- 이 결과 작성 시점(2026-12-04/05): 같은 read-only MCP `list_tables`에 **`tb_co_work_standard_process_input_dt`는 없다**(업무 DB 미적용). `describe_table(tb_co_work_standard_process_dt)`에는 `input_materials`와 제거 대상 9개 컬럼(`item_name`, `box`, `qty`, `area`, `work_minutes`, `method`, `place`, `equipment`, `container`)이 모두 기본값과 함께 남아 있다(NOT NULL, 기본값 `''`/`0`) — 삭제하지 않고 INSERT에서 생략해도 되는 상태.
- 자격 증명, 연결 문자열, 행 데이터는 기록하지 않았다.

## 마이그레이션 적용 여부 (정확히)

- **에이전트가 실행한 것**: 격리 DB(`s-erp-postgresql-test-write`)에 두 상세 테이블의 스크래치 사본(필요 컬럼만)을 만들고, 연결 테이블 생성문(`tb_tenant` FK 줄 제외)·인덱스·백필 `INSERT ... ON CONFLICT DO NOTHING`을 SQL 파일과 같은 문장으로 하나씩 실행하고 롤백의 `DROP TABLE IF EXISTS`를 실행했다. 시드 사례: 일반 라벨, 중복 `input_order`(가·가·나 → `sort_seq` 1,2,3), 경합 배합비(`process_detail_id`가 작은 공정이 차지), 미일치 토큰 버림, 작업표준서 간 교차 없음, 반복 토큰 1회. 6행 삽입, 재실행 0행(멱등). 스크래치 테이블은 삭제했다.
- **실행하지 않은 것**: `20261204_008_create_work_standard_process_input.sql` **파일 전체**(`BEGIN/COMMIT`, `COMMENT ON`, `tb_tenant` FK를 이 환경에서 실행·검증하지 못함), `20261204_008_rollback.sql` 파일 전체(`DROP TABLE` 문장만 실행), Postgres 통합 테스트(환경변수 없음).
- **적용 시점 주의**: 마이그레이션은 코드 배포와 같은 시간대에 적용해야 한다. 마이그레이션 이후 **구 코드가 `input_materials`에 쓴 값은 새 코드가 무시**한다(새 코드는 연결 테이블이 기준). 또한 배포 중 구 번들을 실행 중인 브라우저 탭은 `inputFormulaKeys`를 보내지 않으므로 기존 연결이 있는 공정행이 있으면 이제 400(`공정 투입원료 정보가 누락되었습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.`)을 받는다(새로고침 안내).
- **업무 DB 읽기 전용 점검(건수만, 행 데이터 없음)**: `tb_co_work_standard_process_dt.input_materials`는 5행, 그중 비어 있지 않은 값 4행, `,`를 포함한 값 0행, `>`를 포함한 값 2행이다. 따라서 `>`만으로 분리하는 백필 규칙이 기존 데이터와 맞는다(실제 백필 실행 결과는 여전히 미확인).
- **업무 DB**: 적용하지 않았고, 위 read-only 조회로 연결 테이블이 아직 없음을 확인했다. 배포 전 스테이징에서 파일 전체 실행과 롤백을 한 번 확인해야 한다.

## 테스트 결과

최종 리뷰 수정(Final review fix wave) 이후 다시 실행한 값이다. 건수 출처: `-q`(quiet)는 건수를 출력하지 않으므로(종료 코드만 확인) 건수는 `-q` 없이 실행한 Maven 출력의 `Tests run:` 줄과 `backend/target/surefire-reports`, 프론트는 Vitest 요약에서 가져왔다.

- 백엔드 `cd backend && mvn -o test -Dtest='WorkStandard*Test'`(`-q` 없음): 85건(ControllerTest 9, HttpTransactionPostgresIntegrationTest 1건 건너뜀, MapperContractTest 13, ServiceImplTest 62), 실패 0, 오류 0, 건너뜀 1, BUILD SUCCESS. `mvn -q -o test -Dtest='WorkStandard*Test'`는 exit 0이며 출력 없음.
- 백엔드 전체 `cd backend && mvn -o test`: 2526건, 실패 0, 오류 0, 건너뜀 11, BUILD SUCCESS.
- 프론트 `cd frontend && npm run test -- tests/work-standard-formula-picker.test.tsx tests/work-standard-pages.test.tsx tests/work-standard-process-multiline.test.tsx tests/work-standard-process-picker.test.tsx tests/work-standard-rules.test.ts tests/work-standard-service.test.ts tests/change-field-labels.test.ts`: 7개 파일, **112/112 통과**.
- `cd frontend && npm run build` → 성공(tsc + vite).
- 이전 실행(참고): Task 3 시점 프론트 전체 `npm run test`는 7건 실패 중 `decimal-contract-guard` 1건을 JSON 정리로 수정했고, 나머지 6건(`material-image-page` 1, `purchase-request-confirm` 2, `sales-order-create-page` 3)은 이 변경 범위 밖의 부하 의존 불안정 테스트로 단독 재실행 시 70/70 통과했다. 최종 수정 후 프론트 전체 재실행은 하지 않았다.
- 최종 리뷰 수정 내용: 이력 숨김 키(`processRows[].inputFormulaDetailIds[]` 및 `groupSource` 변형)와 테스트, 수정 시 `inputFormulaKeys` 누락(null) 거부(기존 연결이 있는 공정행, 400 `공정 투입원료 정보가 누락되었습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.`)와 서비스 테스트 3건(null 거부·`[]` 삭제·연결 없는 행의 null 저장), 한 공정 안 중복 키 전용 메시지(`한 공정에 같은 배합비 항목을 중복해서 선택할 수 없습니다.`), 프론트 `toSaveRequest`가 항상 배열을 보냄을 확인하는 서비스 테스트. 빈 배열 `[]`은 그 행의 연결을 지우는 의미이고 필드 누락(null)과 구분한다.
- TDD: 백엔드는 신규 타입 부재에 의한 컴파일 단계 RED만 확인(단언 단위 RED 아님), 프론트는 테스트 선작성 후 10건 실패→통과, 리뷰 후 8건 실패→통과를 확인했다. 최종 수정의 백엔드 테스트 2건(누락 거부, 중복 메시지)은 수정 전 실패를 확인했다.

## 브라우저 확인

- **방식**: Part 1과 같은 컴포넌트 마운트 방식. 저장소의 Vite 개발 서버를 **이 작업 트리에서 별도 포트(4190)로 새로 띄워**(기존 4173 서버는 다른 트리의 소스일 수 있어 사용·종료하지 않음) Playwright로 임시 미리보기 페이지에 `WorkStandardProcessTab`을 모의 배합비·공정 데이터로 직접 마운트했다. 임시 파일(미리보기 HTML/TSX, 스크립트)은 촬영 후 삭제했고 서버는 종료했다. 페이지 오류(`pageerror`) 없음, 375/768/1280px 모두 가로 넘침 없음(`scrollWidth` = 뷰포트 폭).
- **확인 내용(375/768/1280px 각각)**
  - `process-grid-left-*.png`: 제거된 9개 열 없음(헤더 목록을 스크립트에서 확인), `중요` 체크 행의 작업설명 굵게(계산 `font-weight` 700, 비중요 400), 투입원료 가운데 정렬(`text-align: center`), 상단 `연결되지 않은 배합비: 1행 원료 A, 2행 원료 A-2, 5행 원료 D-2` 경고.
  - `process-grid-right-*.png`: 같은 그리드를 오른쪽 끝까지 스크롤한 화면(속도·여과·보완사항).
  - `input-picker-*.png`: 투입원료 선택 대화상자. `가 · 원료 A, 원료 A-2`(공유 라벨 체크박스 1개), `나 · 원료 C`(비활성, `다른 공정(건조)에서 사용 중`), `다 · 원료 D, 원료 D-2`(indeterminate, `일부 연결`), `라 · 원료 E`(체크). 대화상자 열기는 그리드 셀 위 버튼이 가려져 스크립트에서 DOM `click()`으로 열었다(화면 겹침이 아니라 하네스의 가림 판정으로 보이나 실제 마우스 클릭 가능 여부는 별도 확인하지 않았다).

![그리드 1280](screenshots/process-grid-left-1280.png)
![그리드 오른쪽 768](screenshots/process-grid-right-768.png)
![선택 대화상자 1280](screenshots/input-picker-1280.png)
![선택 대화상자 375](screenshots/input-picker-375.png)
![그리드 375](screenshots/process-grid-left-375.png)

## 미검증

- **실제 백엔드+DB 연결 전체 흐름(공정에 투입원료를 고르고 저장 → 재조회 시 같은 연결 → 버전 갱신 시 새 Revision에 복사 → 삭제)은 브라우저에서 검증하지 못했다.** 스크린샷은 모의 데이터 컴포넌트 화면이며 저장·재조회의 증거가 아니다. 격리 DB에는 앱 스키마가 없고 8080 백엔드는 연결 대상 DB와 코드 버전을 확인할 수 없어 쓰기 흐름에 사용하지 않았다.
- Postgres 통합 테스트(연결 왕복, 변경 없는 재저장 시 연결·레거시 `place`/`box` 보존, 재정렬 후 연결, 개정 복사, 삭제)와 신규 Mapper 문장 3개는 **실제 DB에서 실행되지 않았다**. Mapper는 BoundSql 텍스트 계약 테스트만.
- 마이그레이션·롤백 SQL **파일 전체**는 실행되지 않았다(문장 단위만).
- 업무 DB에 대한 백필 결과(실데이터에서의 연결 결과)는 미확인.
- 스크린샷에서 선택 대화상자는 DOM `click()`으로 열었다. 셀 위 겹침(overlay)이 포인터 이벤트를 가로채는지 등 **실제 마우스 클릭 가능 여부는 미검증**이다.
- 변경된 main 소스의 Java 8 컴파일(`javac --release 8`)은 이번에 따로 실행하지 않았다(Part 1에서는 실행).

## 확인 결과: 품규(child)의 `formulaRows` 전송

- **수정 완료(사용자 승인)**: `WorkStandardSavePayload.itemKind`를 추가하고 편집기의 저장·버전 갱신이 `itemKind`를 넘기며, `toSaveRequest`는 `itemKind === 'child'`이면 `formulaRows: []`와 공정행 `inputFormulaKeys: []`를 보낸다. 회귀 테스트: `work-standard-service.test.ts`의 "sends no formulaRows and no input links for a child (품규) item". 아래 "결론"은 수정 전 조사 기록이다. 실제 서버 실행으로 품규 저장 200을 확인하지는 못했다.

- **쟁점**: 품규 편집기는 화면 표시용으로 품군의 배합비 행을 보유하고(`useWorkStandardEditor`의 `formula: item.itemKind === 'child' ? (source?.formulaRows ?? []) : item.formulaRows`, 이 값이 `applyContent`에서 `currentRows.current`에 들어간다), 저장·버전 갱신은 `currentRows.current.formula`를 `formulaRows`로 보낸다. 서버 `validateFormulas`는 품규에 비어 있지 않은 `formulaRows`가 오면 "품규 자체 배합비는 저장할 수 없습니다."로 거절한다.
- **조사한 상위 코드**: `workStandard.service.ts`의 `toSaveRequest`는 `payload.formulaRows.map(...)`을 그대로 쓰며 품규 필터가 없다(`pickSelfProcessRows`는 **공정** 행만 거른다). `useWorkStandardEditor`의 저장·버전 갱신 경로에도 품규 분기가 없다(품규 분기는 표시용 로딩 위치 5곳뿐). `WorkStandardFormulaTab`은 품규에서 `readOnlyNotice`로 잠기지만 `onRowsChange`로 그 행들을 그대로 올린다. 서버는 `validateRequest` 이전에 요청 행을 비우지 않고(`formulaRows(...)`의 품규 빈 목록 반환은 검증 이후 저장 단계) 검증이 먼저 거절한다. `WorkStandardServiceImplTest.childFormulaRowsAreRejectedInsteadOfPersistingInheritedFormula`가 이 거절을 고정한다.
- **이력**: 이 동작은 이번 작업이 만든 것이 아니다. 거절 규칙은 `b5c7a7fb`(작업표준서 aggregate 저장)에서, 필터 없는 `formulaRows` 전송은 Part 1 커밋(`750b5fed`)의 `toSaveRequest`에도 이미 있다.
- **결론(코드 추적 기준, 실행으로 확인하지 못함)**: 상위에서 걸러 주는 코드를 찾지 못했다. 따라서 **품규 품목의 저장·버전 갱신이 400으로 실패할 가능성이 높은, 선행(Part 1 이전)부터 있는 결함**으로 판단한다. 기존 페이지 테스트는 품규에서 탭이 잠기는지만 확인하고 품규 저장 요청 본문을 검증하지 않아 이를 잡지 못한다. 이번 변경(투입원료)은 품규에서 연결을 비활성화해(`inputLinkable={!isChild}`) 새 위험을 더하지 않았다. 수정은 하지 않았다(보고 전용). 최종 전체 리뷰에서도 이것이 **선행 결함임을 확인**했고, 작은 별도 수정(품규 품목은 `formulaRows: []`를 보냄)을 권고했다. 이 수정은 사용자 결정이 필요하다. 수정 방향 제안: `toSaveRequest`에서 품규일 때 `formulaRows`를 `[]`로 보내거나(아니면 편집기에 `kind`를 전달) 서버가 품규의 `formulaRows`를 무시. 어느 쪽이 맞는지는 사용자 결정이 필요하다.

## 알려진 한계·확인 필요 결정

1. **Postgres 통합 테스트는 한 번도 실행되지 않았다**(`WORK_STANDARD_TEST_*` 환경변수 없음). 연결 왕복·보존·개정 복사는 모의 테스트만이다.
2. **SQL 파일 전체는 한 번도 실행되지 않았다**(`BEGIN/COMMIT`, `COMMENT ON`, `tb_tenant` FK, 롤백 파일 전체). 문장 단위 검증만.
3. **선택 시점 확장**: 라벨 선택은 그 시점의 배합비 행으로 한 번 확장된다. 같은 라벨의 행을 나중에 추가하면 자동 연결되지 않고 경고와 `일부 연결`로만 드러난다. 라벨 이름을 바꿔도 연결은 유지된다.
4. **한 배합비 ↔ 한 공정 결정**: 같은 라벨(예: 가 두 행)을 두 공정에서 쓰려 하면 400으로 거절된다. 틀렸을 때 비용은 `uq_co_ws_process_input_formula`와 서버 검증 제거 및 소모 비율 설계.
5. **파생 `inputMaterials`가 이력 차이에 나타난다**: 배합비 라벨 이름만 바꿔도 공정 행의 `inputMaterials`와 변경 이력에 차이가 생긴다(수용한 동작).
6. **레거시 컬럼 유지**: 9개 컬럼과 `input_materials`는 DB에 남고 값이 보존되지만 화면·API에서 볼 수 없다. 정리(삭제)는 별도 결정.
7. **백필은 정보를 잃을 수 있다**: 일치하는 배합비가 없는 토큰은 버리고, 여러 공정이 요구한 배합비는 `process_detail_id`가 가장 작은 공정만 갖는다. 실데이터 영향은 미확인.
8. 품규의 `formulaRows` 전송 결함 가능성(위 "확인 결과").
9. 서비스 `selectProcessRows`가 레거시 `input_materials`를 임시 필드로 자동 매핑하지만 `applyProcessInputs`가 덮어쓴다(무해, 정리 대상).
10. 일부(partial) 라벨은 대화상자에서 첫 클릭 시 체크 상태가 되며 이는 의도된 동작이다(일부 연결 → 전체 연결). 일부 테스트가 `onRowsChange` 미호출 시에도 통과하는 점(순수 함수 테스트가 보완)은 경미한 잔여 사항이다.
11. 삭제된 배합비 행의 ID는 저장·표시 시점에 정리되며 그리드 상태에는 저장 전까지 남는다.
12. 화면·서버 최대 길이 100자 외에 설계 문서에 없던 값은 추가하지 않았다. 대소문자·전각 변형 경고는 비차단이다.
13. 선택 대화상자의 `other`(다른 공정 사용 중) 라벨 잠금은 그 라벨의 일부 행이 어느 공정에도 연결되지 않은 경우에도 라벨 전체를 비활성화한다. 연결 안 된 행은 라벨 이름을 바꾸지 않고는 연결할 수 없다.
14. 저장할 때마다 연결 행을 모두 지우고 다시 쓰므로 연결의 `created_at/created_by`가 매 저장마다 초기화된다(공정·배합비 행의 등록 감사는 보존).
15. 연결 테이블의 tenant/work_standard가 그 공정·배합비 행과 같은지는 복합 FK로 묶지 않고 애플리케이션이 보장한다(DB 제약 없음).
16. 선행(Part 2 이전)부터 있는 문제: `duplicateProcessRow`/`duplicateFormulaRow`가 원본의 상세 ID를 그대로 유지하므로, 복제한 행이 있는 상태로 수정 저장하면 서버가 "상세 ID … 중복"으로 거절한다. 런타임에서는 확인하지 못했고 Part 2가 원인이 아니다.

## 남은 사항 (후속 작업 기록)

| 순서 | 부분 | 상태 |
| --- | --- | --- |
| 3 | 배합비 트리 그리드: 소모공정·유효기간 제거, BOM 구분 공통코드(구매품/반제품) seed, 반제품 최신 배합비 읽기전용 자식 표시. 투입원료 선택은 이번처럼 최상위 행만, Part 3에서 읽기 전용 자식 추가 | 계획 미작성 |
| 4 | 부재료/셋트제품: 유효기간 삭제, 셋트제품 소모공정(공정 행 참조) 추가. 공정 행 ID는 저장 시 유지됨을 이번에 확인(`process_detail_id` upsert, 나머지 삭제) — 새 Revision은 새 ID | 계획 미작성 |
| 생산실적 | 소모처리 구현(위 규칙), 원료풀기 소모 | 별도 기능 |

### 운영 확인 필요

- 배포 전 스테이징에서 `20261204_008` 파일 전체 실행·롤백, 통합 테스트(`WORK_STANDARD_TEST_*` 환경변수 포함) 실행, 업무 DB 백필 결과 점검.
- 품규 저장·버전 갱신의 실제 동작 확인(위 결함 가능성).
- 업무 DB 적용 주체·시점 확인(적용 후에는 이 문서의 "적용 여부"를 갱신).

## 복사용 커밋 제목/내용

- 제목: `feat: 작업표준서 공정절차 정리와 투입원료 ID 연결`
- 내용: 공정절차에서 항목·박스·수량·면적·작업시간·방법·장소·설비·용기 제거(DB 컬럼은 보존), 중요 행 작업설명 굵게·투입원료 가운데 정렬, 투입원료를 공정 행↔배합비 행 연결 테이블(tb_co_work_standard_process_input_dt)로 저장(clientKey/inputFormulaKeys/inputFormulaDetailIds, 한 배합비는 한 공정), 투입순서 입력 규칙과 연결 안 된 배합비 경고, 투입원료 선택 대화상자 재작성, 스키마 20261204_008(백필·롤백·변경 이력)과 소모처리 방안 문서
