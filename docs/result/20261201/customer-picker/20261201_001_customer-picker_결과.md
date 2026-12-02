# 거래처 도움창 결과

- 작업지시서: [20261201_001](../../../directions/20261201/20261201_001_거래처_도움창_작업지시서.md)
- 계획서: [20261201_001](../../../plan/20261201/20261201_001_거래처_도움창_계획서.md)
- 사양서: [20261201_001](../../../spec/20261201/20261201_001_거래처_도움창_상세사양서.md)

## 변경 내용
### DB 스크립트(사용자 적용 대기)
- [20261201_001 테스트 거래처 분류 채우기](../../../../backend/DATABASE/20261201/20261201_001_fill_test_customer_classification.sql): 분류가 비어 있는 거래처에 분류1/분류2를 임의로 배정한다(거래처 ID % 5: 매출처 2/5, 매입처 2/5, 매입/매출 1/5). 본사는 배정하지 않고 이미 분류가 있는 거래처는 건드리지 않는다. 선행: `20261130_002`·`003`. [롤백](../../../../backend/DATABASE/20261201/20261201_001_rollback.sql)은 수정자(`updated_by`)가 비어 있고 현재 분류가 채우기 배정값과 같은 행만 비운다(본사·화면에서 수정한 행 제외). 수정자 컬럼은 숫자 ID라 표식 문자열을 쓰지 않는다. `docs/database/20261201`에 같은 파일을 두었다.

### 서버
- `GET /api/v1/co/master/customers/picker`: 사용 중인 거래처를 통합검색어·분류1(ID 또는 시스템 코드)로 조회한다. 거래처코드 순, 최대 1,000건. 통합검색은 코드·거래처명·약칭·영문명·대표자명의 부분 일치와 사업자번호의 숫자 비교다.
- `GET /api/v1/co/master/customers/picker/classifications`: 사용 중인 분류1 선택지(거래처 분류 관리 API는 메뉴 권한이 필요해 따로 둠).
- 메뉴 권한 없이 로그인 사용자 누구나 호출하고 선택에 필요한 항목만 돌려준다. `CustomerPickerApiController`, `CustomerPickerService`, `CustomerInfoDAO` 매퍼 문장 2개.

### 프론트
- `frontend/src/shared/components/customer-picker/`의 `CustomerPickerDialog`(단건). 위쪽에 통합검색과 분류1(전체·지우기 포함), 아래에 `No`·거래처코드·거래처명·거래처약어·사업자번호·대표자명 그리드. 행을 더블클릭하거나 선택 후 Enter를 치면 적용되고 닫힌다. `onClear`를 주면 `선택 해제` 버튼이 생긴다.
- 열기 전에 통합검색어(`keyword`)와 분류1(`businessKind1` ID 또는 `businessKind1SystemCode`)을 파라미터로 줄 수 있고, 창 안에서 고치거나 초기화해 다시 조회할 수 있다. 시스템 코드 없는 분류(은행·기타)가 전체와 헷갈리지 않도록 코드가 있을 때만 코드로 분류1을 찾는다.

```tsx
<CustomerPickerDialog
  open={open}
  onClose={() => setOpen(false)}
  keyword={inputText}                  // 입력칸에서 Enter를 칠 때의 값(예: "소프트")
  businessKind1SystemCode="PURCHASE"   // 또는 businessKind1={분류1 ID}. 비우거나 null이면 전체
  onChange={(customer) => setCustomer(customer)}
/>
```

## 검증
| 항목 | 결과 |
| --- | --- |
| 백엔드 `CustomerPicker*Test`(서비스 12·컨트롤러 4·매퍼 5), `CustomerInfo*Test` | 통과(JDK 21) |
| 프론트 `customer-picker.test.tsx`(17)·`customer-picker-service.test.ts`(8) | 통과 |
| `tsc -b`, `npm run ci:rules`(차단 0), 린트 | 통과 |
| 브라우저(임시 하네스, 합성 응답, 1920px·375px) | 30건 통과: 입력칸 "소프트" + Enter로 열면 검색어가 채워진 채 조회, 분류1 변경·초기화, 시스템 코드 파라미터, 더블클릭 선택, 선택 해제 |

- 캡처: [검색어를 넣고 열기](screenshots/A-keyword-open-1920.png), [분류1 매출처](screenshots/B-kind1-sales-1920.png), [시스템 코드로 열기](screenshots/C-kind1-code-param-1920.png).
- 브라우저 확인에 쓴 하네스(임시 페이지)는 저장소에 남기지 않았다. 실서버·실DB로는 확인하지 않았다.

## 한계·남은 일
- 어느 화면에도 붙이지 않았다. 구매자재(발주등록의 구매처 등)에 붙일 때는 입력칸 Enter 처리와 선택 결과를 폼에 반영하는 코드가 필요하다. 영업 화면은 담당자 소관이라 수정하지 않았다.
- DB 스크립트를 적용하기 전에는 분류가 비어 있는 거래처가 분류1 조회에서 빠진다(전체 조회에는 보인다).
- 새 CI 규칙 DB-001에 맞춰 이번 롤백 파일 이름을 `_rollback.sql`로 지었다. 앞서 올린 `20261124_001`, `20261126_001`, `20261130_003`, `20261130_004`의 롤백 파일은 이름이 달라 같은 규칙의 경고(차단 아님)가 나온다.
