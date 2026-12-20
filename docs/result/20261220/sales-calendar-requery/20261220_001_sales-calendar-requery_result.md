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

- JOB-051의 원본 프런트엔드 로그 `test-test-0.log`에는 **39개 테스트 파일, 639개 테스트 통과**가 기록되어 있다.
- GitHub PR 체크도 통과했다: backend-test, frontend lint/build/tests/rules/security, required checks, Vercel Preview.
- 단, F1이 저장한 `artifacts/JOB-051/tests.json`은 해당 테스트를 `UNVERIFIED`로 표시하고 `testEvidence`가 비어 있다. 원본 로그 및 GitHub CI 결과와 요약값이 일치하지 않으므로 이 불일치를 명시적으로 남긴다. 이 문서는 원본 요약 파일을 수정하거나 원인을 단정하지 않는다.

## 최종 상태

PR #206은 `socra710`을 대상으로 열린 상태이며 병합하지 않았다. 이번 보완은 누락됐던 768px 증거와 결과 문서, SPEC/PLAN 체크리스트 및 이슈·PR 검증 요약을 맞추는 작업이다.
