# 작업표준서 저장 버튼 활성 조건 수정 결과

## 문제
"작업표준서 등록(레시피)" 메뉴는 `mode`가 항상 `create`라서, 저장된 작업표준서를 불러와도 변경이 없는데 저장 버튼이 활성이었다.
(`saveDisabled = saving || loading || (mode !== 'create' && !dirty)`)

## 수정
- `frontend/src/pages/co/work-standard/create/WorkStandardCreatePage.tsx`: 저장된 작업표준서(`mode !== 'create'` 또는 `editor.loaded !== null`)는 변경(dirty)이 있을 때만 저장 버튼을 활성화한다. 신규 등록·복사는 기존처럼 항상 활성이다.
- `frontend/tests/work-standard-pages.test.tsx`: 신규 활성, 기존 건 불러오면 비활성, 관리번호 수정 시 다시 활성인 테스트를 추가했다.

## 검증
- `npx vitest run tests/work-standard-pages.test.tsx`: 30개 통과. 수정 전에는 새 테스트가 실패함을 확인했다.
- `npx tsc --noEmit`: 오류 없음.
- 브라우저 화면 직접 확인과 스크린샷은 하지 못했다.

## 참고
- 저장 후에도 투입원료 dirty가 풀리지 않던 증상은 백엔드 재시작 후 정상으로 사용자가 확인했다(옛 백엔드와 새 화면이 섞여 있던 것으로 추정, 코드 원인은 찾지 못함).
- 변경 없이 저장해 갱신 시각만 바꾸던 용도는 더 이상 불가하다.

커밋 제목: `fix: 작업표준서 저장된 건은 변경 시에만 저장 버튼 활성`
커밋 내용: `저장된 작업표준서를 불러온 상태에서 변경이 없으면 저장 버튼을 비활성화한다.`
