# 그룹웨어 보기 방식 기억·칸반 스켈레톤 결과

## 변경
- 신규: `viewModeStorage.ts`, `KanbanViewSkeleton.tsx`, `tests/view-mode-storage.test.tsx`
- 수정: `useDocumentWritePage.ts`, `CommunityNoticePage.tsx`, `WorkspacePage.tsx`

## 검증
- `tsc --noEmit` 통과, `npm run ci:rules` 통과(오류 0).
- `view-mode-storage`(3), `workspace-page`(24), `common-view-mode`(22) 테스트 통과.
- 스크린샷: 실제 브라우저 확인은 수행하지 못해 포함하지 않음(미검증 항목).

## 커밋 메시지
```
feat(groupware): 보기 방식 기억 및 협업공간 칸반 스켈레톤

문서작성·공지사항·협업공간의 마지막 보기 방식을 사용자별로 저장해 재방문 시 유지하고, 협업공간 칸반 로딩에 칸반형 스켈레톤을 적용
```
