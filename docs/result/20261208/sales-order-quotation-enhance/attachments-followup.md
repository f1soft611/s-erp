# 수주 첨부 갱신·이미지 미리보기 후속 결과

- 사양: docs/spec/20261208/20261208_004_수주첨부_갱신_이미지미리보기_상세사양서.md

## 변경 파일 (frontend)
- src/shared/hooks/useAttachmentImageUrls.ts (신규): 이미지 첨부 blob 주소 훅(+ `hasFailed`), `inferImageMimeType`(확장자 판단)
- src/shared/components/feed/AttachmentImagePreviewStrip.tsx (신규): 댓글 이미지 미리보기와 같은 모양(높이 76, 112x76 버튼, 오류 문구)
- src/pages/sales/order/create/components/SalesOrderAttachments.tsx: 목록 위 미리보기 영역 + ImageViewerDialog, 저장 대기/실패 File 로컬 미리보기, `SalesOrderAttachmentsReadOnly`에 `refreshKey`, 안내 문구 변경
- src/pages/sales/order/create/hooks/useSalesOrderAttachments.ts: mimeType 없을 때 확장자 판단, 주석 문구
- src/pages/sales/order/status/components/SalesOrderStatusDetailPanel.tsx: `refreshKey={commentsReloadKey}` 전달
- src/shared/components/feed/OwnerCommentsSection.tsx: 댓글 이미지 blob 미리보기(previewUrl/previewError) + ImageViewerDialog
- AttachmentList.tsx: 변경 없음(썸네일 방식 시도 후 설계 변경으로 원복)

## 테스트가 증명하는 것
- use-attachment-image-urls.test.tsx(4): 이미지만 1회 조회, 실패 시 undefined·재조회 없음, 목록 이탈/언마운트 시 revoke, 확장자 판단
- attachment-image-preview-strip.test.tsx(3): 버튼 렌더·클릭 콜백, 오류 문구, 빈 목록이면 렌더 없음
- sales-order-attachments.test.tsx(+5): 목록 위 미리보기·클릭 시 뷰어·행 안 썸네일 없음·비이미지 제외, 확장자 판단, 로컬 File 미리보기와 해제, 받기 실패 문구, refreshKey 재조회(기존 목록 유지)
- sales-order-status-page.test.tsx(+1): 상세 객체 갱신 시 첨부 재조회되어 새 파일 표시
- owner-comments-section.test.tsx(+5): 댓글 이미지 blob 조회(`SALES_ORDER_COMMENT`)·미리보기·뷰어, 실패 문구, 비이미지 미조회, 재조회에도 1회, 언마운트 revoke

## 실행 명령과 결과
(JAVA_HOME이 스크립트가 찾는 경로에 없어 `C:\Program Files\Java\jdk-17.0.5`로 지정해 실행)
- `scripts/test-frontend.sh` 신규/수정 5개 파일: 88 통과
- sales-order-create-page / scroll / exact-decimal-dirty: 64 통과
- sales-delivery-page / delivery-plan-page / statement-page / sales-status-decimal / statement-print: 147 통과
- stock-opening-status-link / status-panel / work-standard-pages: 41 통과
- feed-components / post-detail-panel / panel-load-state / quotation-status-page: 85 통과
- notice-page / notice-page-local-updates / notice-composer-dialog-theme / notice-sharing: 93 통과
- sales-order-create-page 56, workspace-feed-post / workspace-hooks / use-document-write-page 39: 모두 통과(최종 코드 재실행)
- `scripts/build-frontend.sh`: 성공(타입 포함)

## 미검증 / 참고
- 실제 브라우저 확인과 스크린샷(screenshots/)은 하지 않음.
- 사양은 refreshKey로 "상세 객체"를 넘기라 했으나, 패널 전환(orderId 변경) 시 이중 조회를 피하려고 같은 시점에 바뀌는 `commentsReloadKey`(숫자, 첫 로드·전환에서는 0 유지)를 넘김. 상세 갱신 시 재조회 동작은 동일.
- 패널은 로딩 중 숨겨 둔 자식을 본문으로 옮겨 재마운트하므로 초기 첨부 조회가 2회 발생(기존 동작).
- ci:rules는 실행하지 않음.

## 커밋 제안
- 제목: feat(sales-order): 첨부 목록 갱신과 이미지 미리보기, 댓글 이미지 미리보기
- 내용: 상세 패널 첨부 재조회, 첨부 목록 위 이미지 미리보기 영역, 공통 OwnerCommentsSection 이미지 미리보기
