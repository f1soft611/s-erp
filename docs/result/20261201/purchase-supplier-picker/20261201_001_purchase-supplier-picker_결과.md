# 구매관리 구매처 선택에 거래처 도움창 적용 결과

- 선행 작업: [거래처 도움창 결과](../customer-picker/20261201_001_customer-picker_결과.md)

## 변경 내용
- 구매요청확정 그리드의 `구매처` 코드열(`코드 선택`)과 발주등록의 `구매처` 입력칸이 기존 `MasterPickerDialog`+`searchSuppliers` 대신 공통 `CustomerPickerDialog`를 쓴다. 제목은 `구매처 선택`.
- 두 화면 모두 `businessKind1SystemCode="PURCHASE"`로 열어 **분류1이 매입처로 맞춰진 상태**로 조회된다. 창 안에서 분류1을 바꾸거나 지우면 다른 거래처도 고를 수 있다.
- `purchaseRequestConfirm.service.ts`: `searchSuppliers`를 없애고 `SUPPLIER_PICKER_KIND1_CODE`(`'PURCHASE'`)와 `toSupplierOption`(도움창 결과 → 구매처 ID·코드·이름)을 두었다. 선택 후 처리(구매처 반영, 확정 화면은 기본 단가 조회)는 그대로다.

## 검증
| 항목 | 결과 |
| --- | --- |
| 프론트 `purchase-order-create`·`purchase-request-confirm` 테스트(31) | 통과 |
| `tsc -b`, `npm run ci:rules`(차단 0), `npm run lint`(변경 파일 지적 없음) | 통과 |
| 브라우저(임시 하네스, 합성 응답, 1920px) | 9건 통과: 구매요청확정 구매처 셀 → `코드 선택` → 요청이 `businessKind1SystemCode=PURCHASE`, 분류1 `매입처`로 열리고 매출처 거래처는 안 보임, 더블클릭하면 행에 코드·이름 반영 / 발주등록 구매처 칸 클릭 → 같은 조회, 선택하면 `(주)테스트구매처 (000123)` 표시 |

- 캡처: [확정 도움창](screenshots/A-confirm-picker-1920.png), [확정 적용 후](screenshots/B-confirm-applied-1920.png), [발주 도움창](screenshots/C-order-picker-1920.png), [발주 적용 후](screenshots/D-order-applied-1920.png).
- 확정 화면의 선택 후 기본 단가 조회는 단위 테스트(`/unit-price` 호출)로 확인했고 브라우저 하네스에서는 단정하지 않았다. 실서버·실DB로는 확인하지 않았다.

## 한계·남은 일
- 분류1은 하나만 고를 수 있어 `매입/매출`(겸용) 분류 거래처는 매입처 기본 조회에서 빠진다(분류1을 `전체`로 바꾸면 보인다). 겸용도 보이게 할지는 미결정.
- 발주등록 구매처 칸은 클릭으로만 도움창이 열린다. 입력 후 Enter로 열기(검색어 전달)는 아직 적용하지 않았다.
- DB 스크립트 `20261201_001`을 적용하기 전에는 분류가 비어 있는 거래처가 매입처 조회에서 빠진다.
