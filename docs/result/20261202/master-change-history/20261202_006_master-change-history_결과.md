# 거래처·창고·부서 마스터 변경 이력 적용 결과

- 작업지시서: [20261202_006](../../../directions/20261202/20261202_006_거래처창고부서_변경이력_작업지시서.md)
- 계획서: [20261202_006](../../../plan/20261202/20261202_006_거래처창고부서_변경이력_계획서.md)
- 사양서: [20261202_006](../../../spec/20261202/20261202_006_거래처창고부서_변경이력_상세사양서.md)
- DB 스크립트: [20261202_007](../../../../backend/DATABASE/20261202/20261202_007_seed_change_doc_types_customer_warehouse_department.sql) · [롤백](../../../../backend/DATABASE/20261202/20261202_007_rollback_change_doc_types_customer_warehouse_department.sql) · [변경 설명](../../../../backend/DATABASE/20261202/20261202_007_change_change_doc_types_customer_warehouse_department.md) (`docs/database/20261202`에 같은 파일, 스키마 변경 없는 시드). **백엔드 재시작 필요.**

## 결정 사항
- 대상: 거래처(`CUSTOMER`), 창고(`WAREHOUSE`), 부서(`DEPARTMENT`). 공통코드 관리는 논의 후 결정하기로 해 이번 범위에서 제외했다.
- 거래처의 **본사 연동**은 모든 경로를 이력으로 남긴다(거래처 화면 저장, 회사정보 저장으로 인한 본사 거래처 갱신). 변경자는 실제로 저장한 사용자다.
- 부서는 등록·수정(부서장·상위 부서·이름)·사용안함·복원을 모두 기록한다. 사용안함·복원은 삭제가 아니라 수정으로 기록한다.

## 변경 내용
- `ChangeDoc` 3종 등록, 컬럼명 등록부 `labels/customer.ts`·`warehouse.ts`·`department.ts`, 이력관리 선택지(거래처·창고·부서).
- 거래처: `createCustomer`·`updateCustomer`는 본사 연동(`linkFirstTime`·`pushToCompany`)이 반영된 최종 재조회 값으로 한 번 기록. 회사정보 저장(`CompanyInfoServiceImpl`)은 `pullFromCompany` 전후로 본사 거래처를 읽어 `recordUpdate(before, after)`로 기록(같은 사건이 두 번 기록되지 않음, 본사 거래처가 없으면 기록 없음). `HeadquartersCompanySyncService`에 `findHeadquartersCustomer`·`historyUser` 추가.
- 창고: `createWarehouse`·`updateWarehouse`. 일괄 저장은 단건 메서드를 행마다 호출하므로 행마다 자동 기록.
- 부서: `createDepartment`·`updateDepartment`·`changeUse`(값이 같으면 기록 안 함, 사용 중이라 막힌 사용안함도 기록 안 함). 일괄 저장 경로 없음.
- 변경자는 숫자 사용자 ID를 로그인 코드로 조회해 기록(숫자 비교 SQL, 못 찾거나 예외면 사용자 ID로 대체).
- `@HistoryIgnore`: 거래처 `businessKind1SystemCode`(분류 표시값), 부서 `childCount`·`userCount`(파생 집계). 조인 이름은 코드와 함께 바뀌므로 기록.
- 프론트: 거래처관리·창고관리에 "변경 이력" 버튼(저장된 행 하나 선택·미저장 변경 없음일 때 활성), 부서관리는 조회 옆 헤더 액션(트리에서 부서 선택 시 활성, 회사 루트 비활성).

## 검증
| 항목 | 결과 |
| --- | --- |
| 백엔드 `CustomerInfoHistoryTest`(10)·`WarehouseServiceHistoryTest`(6)·`DepartmentServiceHistoryTest`(10) 등 관련 441건(JDK 21), Java 9+ API 점검 | 통과(거래처 테스트 스텁 2곳을 고쳐 재실행) |
| 프론트 새 테스트(거래처 5·창고 4·부서 5)와 관련 Vitest, `tsc -b`, `ci:rules`(차단 0), lint | 통과 |
| 실서버(1920px) 거래처 `샘플 거래처 100` 메모 수정 | 이력 기록, 변경자 `관리자 (admin)`, 항목 `메모`, 변경 전/후 값 |
| 실서버 창고 `점검창고251321`(미사용 테스트 창고, 상세검색 사용=전체로 조회) 비고 수정 | 이력 기록, 항목 `비고`, `(없음)`→새 값 |
| 실서버 부서 `마케팅팀` 설명 수정 | 이력 기록, 항목 `설명`, "변경된 항목 2개 / 전체 7개" |
| 실서버 본사 연동: 회사정보 전화번호 수정 | 본사 거래처 `000001`에 거래처 이력(15번) 기록, `null`→`031-000-1138`, 변경자 `admin` |
| 실서버 이력관리 탭 문서종류 | 거래처·창고·부서 표시 |

- 캡처: [거래처](screenshots/customer-history-1920.png) · [창고](screenshots/warehouse-history-1920.png) · [부서](screenshots/department-history-1920.png)
- **확인 후 원복**: 회사정보 전화번호·본사 거래처 전화번호·부서 `마케팅팀` 설명을 비움(원래 값 `null`), 샘플 거래처 100 메모를 `SAMPLE_SEED_20261023`으로 되돌림. 창고 `점검창고251321`의 비고는 `이력확인 113633`이 남아 있다(미사용 테스트 창고). 원복 저장도 이력 한 건씩을 추가했다.
- 같은 이력 확인용 스크립트는 저장소에 남기지 않았다.

## 알아둘 점
- 이력관리 탭의 선택지는 제 브랜치에서 프론트 정적 상수다. 김 차장님의 공통코드 전환 브랜치(`socra710`)가 main에 들어가면 같은 파일에서 충돌하므로 그때 상수 변경을 버리고 공통코드(`20261202_002`·`005`·`007`)만 쓰도록 정리한다.
- `tb_customer_info.updated_by`는 DB에서 문자열인데 서비스는 `Long`을 넘기는 기존 불일치가 있다(이력의 변경자는 별도 변환이라 무관, 이번 범위 밖).
- 이력관리가 변경자 이름을 로그인 코드로 찾으므로, 앞으로 이력을 붙이는 서비스도 사용자 ID를 로그인 코드로 변환해야 한다.

## 커밋 제안
- 제목: `feat: 거래처·창고·부서 마스터 변경 이력 기록과 변경 이력 버튼(본사 연동 포함)`
- 내용: ChangeDoc 3종, 세 마스터 등록·수정·사용안함 이력(본사 연동 경로, 변경자 로그인 코드), 변경 이력 버튼, 컬럼명 등록부·선택지, 공통코드 시드 20261202_007, 테스트·문서.
