# JOB-051 검증 보완 결과 — 영업 종합캘린더 다시 조회

- **검증일:** 2026-12-20
- **이슈:** [S-ERP #205](https://github.com/f1soft611/s-erp/issues/205)
- **PR:** [S-ERP #206](https://github.com/f1soft611/s-erp/pull/206)
- **작업 브랜치:** `f1/issue-205`

## 브라우저 검증

실제 JOB-051 작업본을 로컬 테스트 백엔드 설정으로 기동하고 기존 브라우저 시나리오를 375px, 768px, 1280px에서 다시 실행했다. 각 너비에서 초기 화면, 타임라인 탭, 로딩, 오류 상태를 확인했다.

- 세 너비 모두 브라우저 오류가 없었다(`pageErrors: 0`).
- 조회 이벤트는 총 9회 확인됐다(`eventCalls: 9`).
- 조회 버튼은 화면 안에 표시되고 탭과 겹치지 않았다. 375px에서는 버튼이 다음 줄로 배치되며 탭은 가로 스크롤된다.
- 캡처는 툴바만 포함해 업무 데이터를 노출하지 않도록 했다.
- 검증 후 로컬 프런트엔드와 백엔드가 종료됐으며 8080/4173 포트는 응답하지 않음을 확인했다.

| 상태 | 375px | 768px | 1280px |
|---|---|---|---|
| 초기 화면 | [캡처](./screenshots/sales-calendar-requery-initial-toolbar-375.png) | [캡처](./screenshots/sales-calendar-requery-initial-toolbar-768.png) | [캡처](./screenshots/sales-calendar-requery-initial-toolbar-1280.png) |
| 타임라인 탭 | [캡처](./screenshots/sales-calendar-requery-timeline-toolbar-375.png) | [캡처](./screenshots/sales-calendar-requery-timeline-toolbar-768.png) | [캡처](./screenshots/sales-calendar-requery-timeline-toolbar-1280.png) |
| 로딩 | [캡처](./screenshots/sales-calendar-requery-loading-toolbar-375.png) | [캡처](./screenshots/sales-calendar-requery-loading-toolbar-768.png) | [캡처](./screenshots/sales-calendar-requery-loading-toolbar-1280.png) |
| 오류 | [캡처](./screenshots/sales-calendar-requery-error-toolbar-375.png) | [캡처](./screenshots/sales-calendar-requery-error-toolbar-768.png) | [캡처](./screenshots/sales-calendar-requery-error-toolbar-1280.png) |

## 자동 검증 결과

- F1 재실행 결과 `artifacts/JOB-051/tests.json`은 `PASSED`, `total: 639`, `passed: 639`, `failed: 0`을 기록한다. 설치, 타입 검사, 테스트, 빌드 단계가 모두 통과했다.
- 이전 `UNVERIFIED`의 원인은 F1 CLI 테스트 출력 파서였다. 원본 Vitest 로그의 ANSI 이스케이프 코드가 요약 행 판별을 방해했고, 이를 제거한 뒤에는 느슨한 정규식이 `Test Files 39 passed` 행을 `Tests 639 passed`보다 먼저 매칭했다.
- F1 CLI 파서는 이제 ANSI CSI 코드를 먼저 제거하고 정확한 `Tests` 요약 행을 읽는다. ANSI 포함/미포함 로그와 파일 수 대 테스트 수 혼동을 막는 회귀 테스트를 추가했고, WSL Core 전체 테스트(325 통과, 2 건너뜀), 타입 검사, 번들 빌드가 통과했다. 실제 JOB-051 로그도 639/639로 판정된다.
- GitHub PR 체크는 기준 커밋 `0305a55f`에서 backend-test, frontend lint/build/tests/rules/security, required checks, Vercel Preview 모두 통과했다. 이번 문서 갱신 커밋에도 PR 체크를 다시 실행한다.
- 재실행 브라우저 검증은 375px/1280px에서 `pageErrors: 0`, `eventCalls: 9`를 확인했다. 위 표의 375/768/1280px 캡처는 JOB-051 작업본의 기존 수동 검증 증거다.
- JOB-051은 PR 공개 전 중단되어 상태가 `CANCELLED`다. 생성된 백엔드 로그가 원격에 올라가지 않도록 안전하게 중단했으며, 이 보고서 갱신은 로그가 없는 별도 clean worktree에서 진행한다.

## 최종 상태

PR #206은 `socra710`을 대상으로 열린 상태이며 병합하지 않았다. 테스트 요약 불일치의 원인을 수정하고 F1 저장 결과를 639/639 통과로 재검증했다. F1 CLI 파서 수정은 로컬 F1 CLI 소스에 반영했으며, 이 S-ERP PR에는 이슈 기능과 검증 결과 문서만 포함된다.
