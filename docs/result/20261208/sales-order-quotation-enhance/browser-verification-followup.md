# 수주 첨부 갱신·이미지 미리보기 브라우저 검증 (후속, 20261208_004)

- 대상 사양: `docs/spec/20261208/20261208_004_수주첨부_갱신_이미지미리보기_상세사양서.md`
- 방식: 실제 브라우저(Playwright, chrome 채널, 4173 dev 서버 재사용). API는 `page.route('**/api/**')` 가짜 응답이며, 첨부 파일 목록·업로드·다운로드(blob)는 상태를 가진 fixture입니다(업로드하면 목록에 추가되고 `/download`가 PNG/PDF 바이트를 돌려줌). 실제 서버 연동 검증은 아닙니다.
- 스크립트: `frontend/scripts/capture-sales-order-attachments-followup.mjs` (기존 `capture-sales-order-quotation.mjs`는 수정하지 않음)
- 실행(frontend 폴더에서): `node scripts/capture-sales-order-attachments-followup.mjs`
- 결과: 종료 코드 0, 모든 시나리오 pass, `pageErrors` 없음, 처리되지 않은 API 호출(`unhandled`) 없음.
- 콘솔 오류 1건(`Failed to load resource ... 500`)은 시나리오 C에서 일부러 500을 준 댓글 이미지(comment-broken.png) 요청입니다. 의도한 것입니다.

## 시나리오별 결과

| 시나리오 | 결과 | 확인한 내용 | 스크린샷(`screenshots/`) |
|---|---|---|---|
| A. 수주현황 수정 저장 후 상세 패널 첨부 갱신 | pass | `/sales/order/status?salesOrderId=300`로 상세를 열고 첨부 "첨부파일이 없습니다" 확인 -> 수정 다이얼로그에서 PNG·PDF 추가 후 저장 -> 다이얼로그가 닫힌 뒤 수동 재조회 없이 패널 목록에 두 파일이 나타남. 패널의 첨부 목록 조회 횟수가 저장 전보다 증가함을 확인. | `followup-status-attachments-empty-1280.png`, `followup-status-edit-dialog-pending-1280.png`, `followup-status-attachments-refreshed-1280.png` |
| B. 이미지 첨부 미리보기 | pass | 저장된 이미지는 파일 목록 위 미리보기 영역(`sales-order-attachment-image-previews`)에 112x76 버튼으로 표시되고, 영역이 목록보다 위에 있음(좌표 비교). 목록 행 안에는 `img` 없음(아이콘+이름+다운로드). PDF는 미리보기 버튼 없음(버튼 1개). 클릭 시 ImageViewerDialog가 열리고 `img`가 보이며 디코딩됨(naturalWidth>0), Esc로 닫힘. 375px에서도 동일하며 가로 넘침 없음(scrollWidth 375). | `followup-saved-image-preview-strip-1280.png`, `followup-saved-image-viewer-1280.png`, `followup-saved-image-preview-strip-375.png`, `followup-saved-image-viewer-375.png` |
| B2. 등록 화면 저장 전 로컬 이미지 | pass | `/sales/order/create`에서 이미지(PNG)와 PDF를 추가하면 미리보기 영역에 이미지만 표시되고 PDF는 없음. 저장 대기 목록 행에 `img` 없음. 클릭하면 뷰어가 열림. 이미지가 없을 때는 미리보기 영역 자체가 없음. 375px 가로 넘침 없음. | `followup-create-pending-image-preview-1280.png`, `followup-create-pending-image-preview-375.png` |
| C. 댓글 이미지 미리보기 | pass | 상태 상세 패널 댓글(SALES_ORDER)에서 `comment-image-previews-501`이 보이고 정상 이미지 버튼 1개. 다운로드가 500인 이미지는 버튼 없이 "이미지 미리보기를 불러오지 못했습니다." 오류 문구(role=alert). PDF 첨부는 blob을 요청하지 않음. 클릭 시 뷰어가 열림. | `followup-comment-image-preview-1280.png`, `followup-comment-image-viewer-1280.png` |
| D. 안내 문구 | pass | 상세 패널·등록 화면 모두 "수주에 필요한 파일(접수방법 근거 자료 등)을 첨부할 수 있습니다."가 보이고, 옛 문구 "접수방법 근거 파일입니다."는 화면 텍스트에 없음. | 위 B/B2 스크린샷에 포함 |

skip한 시나리오는 없습니다.

## 관찰 사항 (제품 코드는 수정하지 않음)

- 결함은 발견하지 못했습니다.
- 첨부파일만 추가하고 저장하면 수주 본문 PUT 없이 업로드만 수행합니다(`SalesOrderCreatePage`의 `hasOrderChanges`, 코드 주석에 명시된 의도). 스크립트는 이 동작을 `PUT 0회, 업로드 2회`로 단언합니다. 본문을 함께 수정한 저장 경로(PUT + 업로드)는 이번 스크립트에 포함하지 않았습니다.
- 한 댓글에 이미지가 여러 개이고 일부만 실패하면, 미리보기 영역 아래에 오류 문구가 이미지 개수만큼이 아니라 실패한 건마다 1줄씩 나옵니다(이번에는 1건). 사양과 일치하는 동작입니다.
- 미리보기 버튼 클릭 후 뷰어를 닫으면 해당 버튼에 포커스 링(검은 테두리)이 남아 스크린샷에 보입니다. 키보드 포커스 표시이며 결함은 아닙니다.
- 이번 검증은 fixture 기반이므로 실제 서버의 첨부 응답에 `mimeType`이 없는 경우(확장자로 판단하는 경로)는 자동화 단위 테스트에 맡기고 브라우저에서는 확인하지 않았습니다.

## 커밋 제안 (요청 시에만 사용)

- 제목: `test(sales-order): 수주 첨부 갱신·이미지 미리보기 브라우저 검증 스크립트 추가`
- 내용: 수주현황 수정 저장 후 상세 패널 첨부 갱신, 첨부 이미지 미리보기 영역·뷰어, 댓글 이미지 미리보기와 실패 문구, 안내 문구 변경을 fixture 기반 Playwright로 검증하고 스크린샷을 남김.
