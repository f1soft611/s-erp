# 영업관리 삭제 이력 결과

## 작업 내용

- 견적, 출하등록, 거래명세서 삭제에 표준 `recordDelete`를 연결하고, 수주 삭제의 기존 연결을 유지했다.
- 납품처 마스터의 물리 삭제도 삭제 전 스냅샷을 공통 이력으로 남기도록 했으며, 인증 사용자 ID를 변경 이력과 시스템 댓글에 전달한다.
- 납품처 `ChangeDoc`, `CommentOwner`, 공통 코드 시드, 이력관리 필드 레이블을 등록했다.
- `recordDeleteWithoutSystemComment` 우회 경로를 제거했다. 표준 경로는 해당 문서 종류가 `CommentOwner`에 등록된 경우 `DOC_DELETED` 시스템 댓글 writer를 실행한다.
- 영업관리 적용 범위와 개발 절차를 프로젝트 규칙, CI 수동 검토 카탈로그, 상세 개발 가이드에 추가했다.

## 동작 확인 및 제한

- 성공한 삭제는 기존 업무 쓰기가 모두 성공한 후 삭제 전 스냅샷으로 기록하고, 실패 경로는 이력 기록을 호출하지 않는다.
- 삭제 방식, 권한, 잠금, 참조 검증, 수량 보정 및 API 경로는 유지했다.
- 출하등록은 잠금 전 헤더 조회만으로 이력 스냅샷을 만들지 않도록, 잠금 획득 후 전체 헤더와 상세를 다시 읽게 했다. 회귀 테스트에서 잠금 전/후 헤더 값이 다른 경우 최신 잠금 후 스냅샷이 전달되는 것을 확인했다.
- 고객·품목 등 다른 모듈의 댓글 정책은 변경하지 않았다. 공통 `recordDelete`는 모든 등록 문서의 이력은 처리하지만, 댓글은 `CommentOwner`에 등록된 문서 종류에 대해서만 생성한다.
- DB MCP 확인은 읽기 전용이었다. 실제 DB에는 쓰지 않았고, 납품처 문서 종류 추가 시 사용할 날짜별 시드와 롤백 스크립트만 준비했다. 스키마 변경은 없다.
- 브라우저 검증은 375/768/1280px에서 공통 이력 목록과 비교 대화상자의 가로 넘침을 확인했다. 첨부 스크린샷은 synthetic fixture로, 실DB에 생성된 삭제 행의 증거는 아니다. 실제 삭제 이벤트는 서비스/공통 댓글 테스트로 검증했다.

## 검증

- 백엔드: `SalesQuotationServiceImplTest`, `SalesDeliveryServiceImplTest`, `SalesStatementDeleteHistoryTest`, `SalesStatementServiceTest`, `SalesDestinationServiceImplTest`, `SalesDestinationApiControllerTest`, `SalesOrderServiceHistoryTest`, `SystemChangeHistoryServiceImplSystemCommentTest`, `CommentOwnerAccessServiceImplTest`, `ChangeDocSalesHistoryTest`, `SalesDestinationMapperTest` 통과.
- 프론트엔드: `change-field-labels.test.ts` 8개 통과, `npm run ci:rules` 통과, `npm run build` 통과.
- Java 컴파일은 Maven Compiler Plugin의 `release=8` 기준으로 수행했다.

## 첨부

- [공통 이력관리 화면 캡처 (375px, synthetic fixture)](screenshots/history-change-tab-375.png)
- [공통 이력관리 비교 캡처 (768px, synthetic fixture)](screenshots/history-change-compare-768.png)
- [공통 이력관리 수주 이력 캡처 (1280px, synthetic fixture)](screenshots/sales-order-history-1280.png)
- 상세 개발 가이드: [영업관리 삭제 이력 상세사양서](../../../spec/20261203/20261203_010_영업관리_삭제이력_상세사양서.md)

## 복사해 사용할 커밋 메시지

**제목**

```text
feat: 영업관리 삭제 이력과 시스템 댓글 연결
```

**내용**

```text
- 견적·출하·거래명세서·납품처 삭제를 공통 이력에 기록
- 표준 삭제 시스템 댓글 경로 및 납품처 문서 종류 등록
- 영업관리 삭제 개발 가이드와 CI 수동 검토 규칙 추가
```
