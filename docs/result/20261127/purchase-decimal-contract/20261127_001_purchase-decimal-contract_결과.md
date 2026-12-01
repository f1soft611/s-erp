# 구매자재·품질 소수점 계약 적용 결과

- 작업지시서: [20261127_001](../../../directions/20261127/20261127_001_구매자재_품질_소수점_계약_적용_작업지시서.md)
- 계획서: [20261127_001](../../../plan/20261127/20261127_001_구매자재_품질_소수점_계약_적용_계획서.md)
- 사양서: [20261127_001](../../../spec/20261127/20261127_001_구매자재_품질_소수점_계약_적용_상세사양서.md)
- 근거: Flow 김기형 차장 댓글(11/26, PR #98 반영 후 `DecimalPolicy` 공통화)

## 종류 배정
수량·잔량·순번·건수 `number`, 단가·합격률 `decimal`, 금액·합계 `currency`.

## 변경 내용
### 프론트
- 계약 JSON·골든에 `materials.request/order/arrival/receipt/outbound`, `quality.inspection`, `quality.inspectionStatus` 등록, `GUARD_SCOPE` 등록.
- 구매자재·품질 화면 컬럼 22개 파일을 `decimalColumnOptions(계약, 필드)`로 전환하고 `decimalPlaces`·`decimal: {` 직접 지정을 제거했다(순번·건수는 `type: 'number'`만).
- 금액 계산: `calculateOrderAmounts`·`sumOrderAmounts`가 정책 금액 규칙(`PurchaseAmountRules`)을 받아 공급가·세액·합계의 자릿수와 반올림을 정책으로 계산한다. 발주·가입고·입고 화면, 서비스(`candidateToRow`), 입고마감(행 금액과 선택 합계 표시)이 `usePolicyDecimalStatus`로 규칙을 만들어 넘긴다. 정책을 읽기 전에만 규칙 없이(2자리) 계산한다.
- 테스트: `purchase-order-amounts-policy.test.ts`(금액 0·2·3자리 정책), `purchase-decimal-column-types.test.ts` 추가, `purchase-line-number-column.test.ts`를 새 규칙으로 수정.
### 서버
- 서비스 9개(구매요청, 구매확정, 발주, 가입고, 입고, 입고마감, 출고의뢰, 출고, 수입검사)가 `DecimalPolicy.forModule("MATERIALS"|"QUALITY", …)`로 수량 검증·금액 계산을 한다. 서비스별 `SCALE`·`QTY_SCALE`과 직접 `setScale`을 제거했다.
- `PurchaseOrderAmountCalculator.calculate`가 `DecimalPolicy`를 받는다(발주·가입고·입고·마감 공용).
- `DecimalColumnContractGuardTest`의 필드 사용 대조 경로에 `materials`, `quality` 추가, `quality.inspectionStatus`를 화면 전용 문서로 허용.
- 테스트: `DecimalPolicyTestSupport` 추가, 서비스 테스트 생성자 수정, 소수 수량 테스트를 정수로 수정, 정책별 수량 검증 테스트 2건 추가.
- DB 변경 없음(SQL 스크립트 없음).

## 검증
| 항목 | 결과 |
| --- | --- |
| 프론트 `tsc` | 통과 |
| 프론트 `npm run lint`(oxlint) | 오류 0, 구매자재·품질·이번 테스트 진단 0(금액 계산 변경 후 재확인) |
| 프론트 구매자재·품질 테스트 26개 파일(금액 계산 변경 후) | 300건 통과 |
| 프론트 소수점 가드·종류 배정·순번·수입검사 현황 테스트 | 29건 통과 |
| 프론트 구매자재·품질 테스트 25개 파일(이전 단계) | 통과 |
| 서버 구매·품질·영업·가드 테스트 | 467건 통과 |
| 서버 전체 `mvn test` | 실패 0, 오류 49(아래) |
| Java 8 호환(`-Dmaven.compiler.release=8`) 운영 코드 컴파일 | 통과 |

- 서버 전체 오류 49건은 groupware 메시지·알림, 통합검색, 메뉴 즐겨찾기 테스트의 `List.of`(Java 9+) 컴파일 문제이며 이번 변경과 무관하다.

## 한계·미확인
- 컬럼 계약 스냅샷 전송·409 대조는 적용하지 않았다(예외 컬럼이 없어 결과가 같음). 예외를 도입할 때 추가한다.
- 정책을 읽기 전(로딩 중)에는 금액 계산이 규칙 없이 2자리로 동작한다. 그리드는 정책이 올 때까지 값을 `-`로 보이므로 화면에 드러나지 않지만, 이 구간에 계산된 행은 정책 로드 후 다시 계산하지 않는다.
- 수량 0자리로 구매요청 `12.50` 한 건은 화면에 `13`으로 보이고 수정 저장 시 정수만 받는다.
- 브라우저 확인과 스크린샷은 하지 않았다.
- 정책 키는 `MATERIALS`·`QUALITY`로 썼다. Flow 댓글의 `PURCHASE`는 `tb_module`에 없다(차장님 확인 필요).
- 인사 화면은 점검하지 않았다.

## 커밋 제목·내용 (복사용)
제목: `feat(materials): 구매자재·품질 소수점 계약 적용(수량 number, 단가 decimal, 금액 currency)`

내용:
- 계약 JSON에 구매자재·품질 문서 등록, 화면 컬럼의 직접 자릿수 제거
- 서버 서비스 9개를 DecimalPolicy로 전환, 가드 테스트 경로 확장
