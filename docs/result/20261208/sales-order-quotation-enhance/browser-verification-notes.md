# 견적·수주·출하 보완 브라우저 검증 노트 (20261208)

기준 사양: [견적수주 보완 상세사양서](../../../spec/20261208/20261208_001_견적수주_보완_상세사양서.md)

## 실행 방법

- 대상: 기존에 떠 있는 dev 서버 `http://127.0.0.1:4173` (서버를 새로 띄우거나 종료하지 않음)
- 스크립트: `frontend/scripts/capture-sales-order-quotation.mjs` (capture-warehouse-location.mjs와 같은 fixture 방식: 가짜 `s-erp-auth`, `page.route('**/api/**')`, headless Chrome `channel: 'chrome'`, `PW_CHANNEL`로 변경 가능)
- 명령(frontend 폴더에서): `node scripts/capture-sales-order-quotation.mjs`
- 결과: 아래 스크린샷은 `docs/result/20261208/sales-order-quotation-enhance/screenshots/`. 마지막 실행 종료 코드 0, 시나리오 전부 통과, `pageerror` 0건, fixture에 없는 API 호출(unhandled) 0건.
- 모든 API는 fixture 응답이며 실제 백엔드·DB는 사용하지 않았다. 서버 쪽 계약(단가 조회 SQL, 업로드 저장 등)은 이 검증의 범위가 아니다.

## 시나리오별 결과

| # | 시나리오 | 결과 | 스크린샷 | 확인한 내용 |
|---|---|---|---|---|
| 1 | 견적등록: 견적단가 공백 저장 | 통과 | `quotation-blank-unit-price-1280.png`, `quotation-saved-blank-price-1280.png` | 단가를 비운 상세행으로 저장 클릭 시 필수 오류 없이 `POST /api/v1/sales/quotations` 1회 호출, 본문 `details[0].unitPrice`가 `null`. 저장 후 "견적이 저장되었습니다" 토스트 확인 |
| 2a | 수주등록: 접수방법·수주구분 필수 | 통과 | `order-header-required-1280.png`, `order-header-required-375.png` | 선택지(접수방법 이메일/팩스/전화/방문/발주서/기타, 수주구분 일반/샘플/시생산/재고생산/기타, 부가세구분 과세/영세/면세) 표시. 비운 채 저장 시 "접수방법을 선택해 주세요." "수주구분을 선택해 주세요."가 표시되고 POST 0회. 375px에서 가로 넘침 없음(scrollWidth 375) |
| 2b | 수주 저장 본문 | 통과 | `order-attachments-upload-failed-1280.png` | 선택 후 저장 시 POST 본문에 `receiptMethod=EMAIL`, `orderType=NORMAL`, `taxType=TAXABLE`, `vatIncludedAt=N` 포함 |
| 3 | 부가세구분 영세 -> 포함 강제 미포함·비활성, 과세+포함 재계산 | 통과 | `order-tax-taxable-included-1280.png`, `order-tax-zero-rated-1280.png` | 수량 2 x 단가 1,500: 과세 미포함 공급가 3,000/부가세 300/합계 3,300, 포함으로 바꾸면 2,727/273/3,000. 영세 선택 시 부가세포함 선택이 "미포함"으로 바뀌고 비활성, 행 부가세 0 |
| 4 | 품목 추가 시 매출단가 자동 채움, 거래처 변경 재조회 | 통과 | `order-unit-price-autofill-1280.png`, `order-unit-price-customer-change-1280.png` | `GET /api/v1/sales/orders/unit-price`(materialId=20, customerId=10, baseDt=2026-12-08) 응답 1,500이 단가 셀에 채워지고 1,800으로 직접 수정 가능. 거래처를 11로 바꾸면 재조회(customerId=11)되어 2,000으로 갱신되고 "거래처 변경으로 단가를 다시 불러왔습니다" 경고 토스트 표시 |
| 5 | 첨부파일: 수주 상세 아래 영역, 저장 후 업로드, 실패 목록·재시도 | 통과 | `order-attachments-pending-1280.png`, `order-attachments-upload-failed-1280.png`, `order-attachments-retry-success-1280.png` | 첨부 영역이 수주 상세 아래에 위치. 파일 추가 시 "저장 대기" 표시, 저장 후에야 `POST /api/v1/common/files/upload` 호출. 업로드를 1회 500으로 실패시키면 수주는 저장되고 "수주는 저장되었으나 첨부파일 1건 업로드에 실패했습니다" 경고, 실패 파일에 "업로드 실패" 칩과 오류 문구 표시. 재시도 클릭 시 업로드(총 2회 호출) 성공, 실패 표시 해소 |
| 6 | 출하등록: 부가세 컬럼, VAT는 과세만 편집 | 통과 | `delivery-vat-column-1280.png`, `delivery-vat-taxable-editing-1280.png` | 수주출하로 원천 수주 3행(과세/영세/면세)을 불러와 부가세 컬럼이 "과세 미포함/영세/면세"로 표시, VAT 셀 더블클릭 시 과세 행만 편집 입력이 열리고 영세·면세는 열리지 않음. 합계 VAT 500은 과세 행만 반영 |

375px 캡처는 요청대로 수주 헤더만 찍었다(그 외 화면은 1280px만).

## 관찰한 UI 이슈

제품 코드는 수정하지 않았다.

1. 업로드 실패 알림의 "재시도" 버튼이 같은 순간에 뜨는 경고 토스트(우측 하단, 6초)에 가려질 수 있다. `order-attachments-upload-failed-1280.png`에서 첨부 영역 하단의 경고줄 오른쪽 끝이 토스트와 겹친다(1280x900, 스크롤 하단 기준). 토스트가 닫히면 버튼이 보이고 클릭 가능하므로 기능 결함은 아니고 가독성 문제다.
2. 거래처를 바꾸면 납품처가 비워지고(기존 동작) 이후 저장 시 "납품처를 선택해 주세요." 검증이 나온다. 사양의 단가 재조회 동작과는 무관한 기존 동작이며, 스크립트도 이를 반영해 납품처를 다시 선택한다.
3. 거래처 변경 재조회는 사용자가 직접 수정한 단가(1,800)를 조회 단가(거래처 11: 2,000, 다시 거래처 10: 1,500)로 덮어쓴다. 사양의 "거래처 변경 시 단가 다시 조회" 동작과 일치해 보이며 토스트로 안내한다.

그 외 결함은 관찰되지 않았다.

## 한계

- fixture 기반이므로 실제 단가 조회, 업로드 저장, 서버 검증(수주 저장 시 서버의 접수방법·수주구분 필수 처리)은 검증하지 못했다.
- 페이지 머리말의 "거래처와 견적 품목을 입력해 견적서를 작성합니다." 설명 문구는 fixture 메뉴에 설명이 없어 나온 기본 문구이며 제품 결함이 아니다.
- 수주 현황 화면의 수정 창·상세 패널의 첨부 표시, 견적현황 화면은 이번 범위에 포함하지 않았다.
- 스크립트의 가로 스크롤 처리(F1Grid 컬럼 가상화)는 키보드 이동으로 대응했다.
