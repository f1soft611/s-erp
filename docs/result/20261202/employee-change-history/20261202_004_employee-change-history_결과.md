# 사원 마스터 변경 이력 적용 결과

- 작업지시서: [20261202_004](../../../directions/20261202/20261202_004_사원마스터_변경이력_작업지시서.md)
- 계획서: [20261202_004](../../../plan/20261202/20261202_004_사원마스터_변경이력_계획서.md)
- 사양서: [20261202_004](../../../spec/20261202/20261202_004_사원마스터_변경이력_상세사양서.md)
- DB 스크립트: [20261202_005](../../../../backend/DATABASE/20261202/20261202_005_seed_change_doc_type_employee.sql) · [롤백](../../../../backend/DATABASE/20261202/20261202_005_rollback_change_doc_type_employee.sql) · [변경 설명](../../../../backend/DATABASE/20261202/20261202_005_change_change_doc_type_employee.md) (`docs/database/20261202`에 같은 파일, 스키마 변경 없는 시드). **백엔드 재시작 필요.**

## 결정 사항
- **인사명령은 공통 변경 이력에서 제외로 확정**한다. 명령 1건의 사원별 변경 전/후 값을 추가 전용으로 남기는 자체 이력(`tb_hr_order_hd/dt`)이라 문서의 수정·삭제가 없고, 공통 이력을 또 붙이면 같은 사건이 중복된다. 이에 따라 [20261201_009 결과서](../../20261201/change-history-purchase-quality-master/20261201_009_change-history-purchase-quality-master_결과.md)의 "인사명령은 정책 결정 필요"는 "제외 확정"으로 읽는다.
- 사원 마스터는 사원관리에서 직접 수정하는 경우가 있어 공통 이력으로 기록한다.
- 개인정보: 주민번호(마스킹값)·사진만 제외하고 휴대폰·전화·이메일·주소·생년월일은 그대로 기록한다. 이력 조회 권한(사원관리 READ)이 있으면 변경 전/후 연락처·주소를 볼 수 있다.
- 부서·직위 같은 인사명령 추적 항목은 자체 인사이력과 공통 이력에 둘 다 남긴다.

## 변경 내용
- `ChangeDoc.EMPLOYEE`(`HR`, 사원, `/hr/info/employee-manage`) 등록.
- `EmployeeServiceImpl`: 등록은 `recordCreate`, 수정은 `recordUpdate(existing, saved)`. 수정은 `recordHistory` 값과 무관하게 항상 기록하므로 인사명령 처리(`recordHistory=false`)와 일괄 저장 경로의 사원 변경도 남는다. 자체 `recordDirectEdit`은 기존 동작 그대로.
- 변경자는 숫자 사용자 ID를 로그인 코드로 조회해 넘긴다(`selectLoginCodeByUserId`, 숫자 비교). 못 찾거나 예외면 사용자 ID로 대체.
- `EmployeeVO`의 `@HistoryIgnore` 7개: 주민번호 마스킹값·사진(개인정보·크기), 파생·표시 전용(`loginUseAt`, `employmentStatus`, `departmentManagerYn`), 계정 연동 결과(`loginId`, `loginCode`).
- 프론트: 컬럼명 등록부 `labels/employee.ts`(코드·ID는 숨김), 사원관리 "변경 이력" 버튼(저장된 사원 한 명 선택·미저장 변경 없음일 때 활성), 이력관리 선택지에 `사원`·`인사관리` 추가.

## 검증
| 항목 | 결과 |
| --- | --- |
| 백엔드 `EmployeeServiceHistoryTest`(9), `EmployeeMapperTest`(+1) 등 관련 240건(JDK 21), Java 9+ API 점검 | 통과 |
| 프론트 `employee-change-history`(4) 등 관련 Vitest, `tsc -b`, `ci:rules`(차단 0), lint | 통과 |
| 실서버(1920px) 사원 `문서작성테스트사용자10`의 핸드폰 수정 저장 | 저장 성공, 이력 1건 기록 |
| 실서버 변경 이력 화면 | 변경자 `관리자 (admin)`, 항목 `핸드폰`, `(없음)`→`010-0000-1105`, "변경된 항목 1개 / 전체 29개" |
| 실DB 스냅샷 | `residentNoMasked`·`photoImage`·`loginUseAt` 없음, `mobileNo` 있음. 추적 항목이 아니라 자체 인사이력(`tb_hr_order_hd`)에는 남지 않음(예상대로) |
| 실서버 버튼 | 행 선택 전 비활성, 선택 후 활성 |
| 이력관리 탭 문서종류 선택박스 | `사원` 표시 |

- 캡처: [사원 변경 이력](screenshots/employee-history-1920.png) · [이력관리 탭](screenshots/history-tab-1920.png)
- 확인용으로 테스트 사용자 `문서작성테스트사용자10`(user_id 42)의 핸드폰을 `010-0000-1105`로 바꿔 두었다(개발 DB, 테스트 데이터).

## 알아둘 점
- 이력관리 탭의 문서종류·모듈 선택지가 현재 제 브랜치에서는 프론트 정적 상수(`CHANGE_DOC_OPTIONS`, `CHANGE_MODULE_OPTIONS`)다. 김 차장님의 `socra710` 브랜치는 이 상수를 삭제하고 공통코드(`CHANGE_DOC_TYPE`)로 전환한다. 그 브랜치가 main에 들어가면 같은 파일에서 충돌이 나므로 병합 후 상수 변경을 버리고 공통코드(`20261202_002`, `20261202_005`)만 쓰게 정리한다.
- 일괄 저장은 사원마다 이력이 1건씩 쌓인다(의도).
- 부서(부서 마스터)는 이번에 이력을 붙이지 않았다(요청 시).

## 커밋 제안
- 제목: `feat(hr): 사원 마스터 변경 이력 기록과 변경 이력 버튼, 인사명령 이력 제외 확정`
- 내용: ChangeDoc.EMPLOYEE, 사원 등록·수정 이력(개인정보 제외·변경자 로그인 코드), 사원관리 변경 이력 버튼, 컬럼명 등록부·선택지, 공통코드 시드 20261202_005, 테스트·문서.
