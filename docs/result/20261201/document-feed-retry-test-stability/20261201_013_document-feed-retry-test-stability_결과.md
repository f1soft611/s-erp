# 문서작성 피드 재시도 테스트 안정화 결과

- [작업지시서](../../../directions/20261201/20261201_013_document-feed-retry-test-stability_작업지시서.md)
- [계획서](../../../plan/20261201/20261201_013_document-feed-retry-test-stability_계획서.md)
- [상세사양](../../../spec/20261201/20261201_013_document-feed-retry-test-stability_상세사양서.md)

## 원인 분류 및 수정

제공된 PR CI는 문서작성 피드 테스트의 본문 조회가 실패했다. PR diff에는 해당 테스트와 문서작성 화면/훅이 없었다. base 전체 Frontend CI도 실패했으나 다른 workspace 테스트였으므로 동일 실패가 base CI에서 재현된 증거는 아니다. 테스트 파일 단독 실행은 base와 PR에서 통과했고, PR의 CI 모드 파일 실행에서는 본문 조회가 한 차례 실패한 뒤 재실행에서 통과했다. 이는 브랜치 회귀로 확정할 수 없는 비동기 렌더 타이밍 실패로 판단해 사용자 승인에 따라 테스트 안정화만 수행했다.

피드 데이터가 카드로 렌더된 뒤 `DocumentApprovalDetailFeed`의 preloaded detail과 본문 effect가 후속 DOM 업데이트를 수행한다. 본문에 대한 `findByText` 조회만 제한 시간 5초를 명시해 이 비동기 표시를 기다리도록 했다. 6개 카드, 재시도 본문, 성공 후 오류 overlay 제거 단언은 유지했다. UI·서비스·API·DB 및 전체 테스트 제한 시간은 변경하지 않았다.

`frontend-required`는 `frontend-tests` 실패를 전파한 gate였으며 별도 원인이나 수정 대상이 아니다.

## 검증

| 검증 | 결과 |
| --- | --- |
| 단일 retry 시나리오, CI 설정 | **1개 통과** |
| `document-write-page.part4.test.tsx`, CI 설정 | **20개 통과** |
| 대상 테스트 파일 lint | exit 0 |
| 전체 Frontend CI 테스트, CI 설정 | **3,806/3,807 통과**, 별도 구매요청 테스트 1건 실패 |
| 수정 커밋의 push 및 PR Frontend CI | **양쪽 모두 통과** (`frontend-tests` 포함) |
| 수정 커밋의 push 및 PR Backend CI | **양쪽 모두 통과** |
| PR 필수 gate 및 기타 검사 | **통과** |

전체 실행의 잔여 실패는 `tests/purchase-request-confirm.test.tsx`의 `replaces the grid on every request load instead of accumulating rows`에서 `확정번호` 텍스트 요소가 중복되어 발생했다. PR diff의 해당 화면·테스트 변경은 없고, 제공된 PR CI에서 같은 실패가 확인되지 않아 이번 변경에서 수정하지 않았다. 전체 테스트 완료를 전체 통과로 표시하지 않는다.

수정 커밋 `3aa17c6e8a1689ce1493be26bd43df54c9d9a1d5`에 대해 GitHub push 및 PR 실행의 Frontend CI와 Backend CI가 모두 성공했다. 두 Frontend CI의 `frontend-tests`도 각각 통과했으며 `frontend-required`, `backend-required`, Vercel 검사도 성공했다.

테스트 전용 수정으로 브라우저 화면 동작은 바뀌지 않아 신규 스크린샷 대상이 아니다. 백엔드·DB 변경은 없다.

## 커밋 문구

```text
test(documents): stabilize atomic feed retry assertion

- retry 본문 DOM 조회에 비동기 대기 한도를 명시
- 카드·본문·오류 해제 회귀 단언 유지
```
