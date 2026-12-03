# 거래명세서 삭제 이력 결과

## 변경 내용

- 거래명세서 삭제 전에 헤더와 상세 aggregate를 조회하고, 논리 삭제와 출하 상세 연결 해제가 성공한 뒤 `SALES_STATEMENT` / `DELETE` 이력을 저장하도록 연결했다.
- 기존 `recordDelete`는 시스템 댓글도 생성할 수 있어, 사용자가 선택한 이력관리 전용 범위를 지키기 위해 `recordDeleteWithoutSystemComment` 공통 경로를 추가했다. 기존 `recordDelete`의 댓글 동작은 유지한다.
- 이력관리 페이지와 공통 조회 API는 변경하지 않았다. 기존 문서 종류·동작 코드 및 페이지의 일반 필터를 그대로 사용한다.
- 거래명세서 삭제가 실패하면 기록 경로를 호출하지 않는다. 공통 history writer의 오류 격리·로그 정책을 그대로 따른다.

## 데이터베이스 확인

업무 DB를 변경하지 않았다. 읽기 전용 `s-erp-postgresql-readonly` MCP로 테이블 메타데이터와 필요한 공통코드만 확인했다.

- `tb_system_change_history`는 `before_snapshot` / `after_snapshot` JSONB와 문서·동작·변경자·변경시각 컬럼을 이미 제공한다.
- `CHANGE_DOC_TYPE.SALES_STATEMENT`는 “거래명세서”, `CHANGE_ACTION.DELETE`는 “삭제”로 등록되어 있다.
- SQL, 스키마, seed 및 rollback 변경은 없다.

## 검증

- 기준선: `mvn -Dtest=SalesStatementServiceTest test` — 11 tests passed.
- 구현 후: `mvn '-Dtest=SalesStatementDeleteHistoryTest,SalesStatementServiceTest' test` — 13 tests passed.
- 공통 이력 회귀: `mvn -Dtest=SystemChangeHistoryServiceImplTest test` — 18 tests passed.
- 댓글 부작용 검증: `mvn -Dtest=SystemChangeHistoryServiceImplSystemCommentTest test` — 6 tests passed.
- `npm run test -- tests/system-history-change.test.tsx` — 11 tests passed.
- `npm run build` — TypeScript 및 Vite production build 성공.
- `node tests/system-history-change.browser.mjs` — browser verification `OK`.
- `git diff --check` — 구현 소스/테스트 파일 공백 오류 없음.

## 화면 캡처

`screenshots/history-page-375.png`는 공통 이력관리 화면의 모바일 폭(375px) browser smoke-test 캡처다. 테스트 fixture 화면이며 실제 거래명세서 삭제 기록이나 업무 DB 행을 사용하지 않는다. 실제 DB에 삭제 이력을 삽입하지 않고, 삭제 전 스냅샷과 코드 연결은 백엔드 회귀 테스트로 확인했다.

## 재사용 가능한 커밋 메시지

제목: `feat: 거래명세서 삭제 이력 기록`

내용: 거래명세서 논리 삭제 시 삭제 전 스냅샷을 공통 이력에 저장하고 이력관리 화면에서 조회할 수 있도록 한다.

커밋은 생성하지 않았다.
