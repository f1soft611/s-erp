# 견적·수주 보완 작업 결과 (20261208)

- 지시서: `docs/directions/20261208/20261208_001_견적수주_보완_작업지시서.md`
- 계획서: `docs/plan/20261208/20261208_001_견적수주_보완_계획서.md`
- 상세 사양서: `docs/spec/20261208/20261208_001_견적수주_보완_상세사양서.md`
- 브라우저 확인 상세: [browser-verification-notes.md](browser-verification-notes.md), 스크린샷 `screenshots/` (13장)

## 1. 구현 범위

| 요청 | 구현 |
|---|---|
| 견적단가 필수 아님 | `tb_sales_quotation_dt.unit_price` NULL 허용. 단가가 비면 NULL로 저장하고 견적금액은 0. 견적 화면·현황은 빈칸 표시 |
| 수주 접수방법·수주구분 | 수주 헤더 필수 선택(공통코드 `SALES_RECEIPT_METHOD`, `SALES_ORDER_TYPE`). 서버가 공통코드 값인지 검증 |
| 수주 첨부파일(접수방법 근거 자료 등) | 수주 상세 하단 첨부 영역(`tb_common_file` owner `SALES_ORDER` 재사용). 저장 후 업로드, 실패 파일은 목록·재시도 제공. 수주등록 상태에서만 업로드·삭제 가능 |
| 수주 단가 ↔ 매출단가등록 | 품목 추가·거래처 변경 시 `GET /api/v1/sales/orders/unit-price`로 자동 채움(직접 수정 가능). 발주등록 방식 준용 |
| 부가세구분·포함/미포함 | 수주 헤더 선택(과세/영세/면세, 포함/미포함). 영세·면세는 미포함 고정. 수주 금액을 `SalesAmountCalculator`로 계산하고 납품·거래명세서·매출마감 금액이 같은 기준을 따름(범위 A) |

## 2. DB 변경 (개발 DB 적용 완료 — 오너 직접 적용)

| 번호 | 스크립트 | 내용 |
|---|---|---|
| 1100 | `20261208_1100_sales_quotation_unit_price_optional` | 견적 단가 NOT NULL 해제 |
| 1101 | `20261208_1101_sales_order_add_receipt_method_order_type` | 수주 헤더 `receipt_method`, `order_type` |
| 1102 | `20261208_1102_seed_sales_order_receipt_order_type_codes` | 접수방법 6항목, 수주구분 5항목 seed |
| 1103 | `20261208_1103_sales_order_add_tax_type_vat_included` | `tax_type`(기본 TAXABLE), `vat_included_at`(기본 N, Y/N CHECK) |
| 1104 | `20261208_1104_seed_sales_tax_type_codes` | 부가세구분 3항목 seed |

각 롤백 스크립트와 이력 문서는 `docs/database/20261208`, `backend/DATABASE/20261208`(동일 내용)에 있고 `docs/database/db-schema.md`를 갱신했다. **백엔드는 1101~1104 적용 후에 배포해야 한다.**

### DB MCP 확인 근거 (읽기 전용 `s-erp-postgresql-readonly`, 2026-12-08 적용 후)
- `describe_table tb_sales_order_hd`: `receipt_method`, `order_type`(varchar, NULL 허용), `tax_type`(NOT NULL, 기본 `'TAXABLE'`), `vat_included_at`(char, NOT NULL, 기본 `'N'`) 확인.
- `tb_sales_quotation_dt.unit_price`: `is_nullable = YES` 확인.
- 공통코드: `SALES_RECEIPT_METHOD` 6항목, `SALES_ORDER_TYPE` 5항목, `SALES_TAX_TYPE` 3항목이 모두 `use_at = 'Y'`로 조회됨.
- 테넌트 데이터 행은 기록하지 않았다.

## 3. 검증 결과

| 검증 | 결과 |
|---|---|
| 백엔드 전체(`scripts/test-backend.sh`) | 2821건. 1건 실패(`DecimalColumnContractGuardTest`, 계산기의 기본 컬럼 키를 미사용으로 오인) → 가드 정규식 확장 후 계약 테스트 6건 통과. 나머지 통과, 15건 skip(환경변수 조건부 테스트) |
| Java 8 호환 | `backend/pom.xml` 컴파일러 `release 8`로 위 컴파일·테스트가 통과(Java 9+ API 미사용) |
| 격리 DB 통합: 영업 흐름 `SalesFlowGuardPostgresIntegrationTest` | 10/10 통과(실제 PostgreSQL, 수주 등록→납품→명세서→마감 흐름) |
| 격리 DB 통합: 소수점 `SalesDecimalPostgresIntegrationTest` | 2건 통과, 1건 skip(`SALES_DECIMAL_COLUMN_FIXTURE` 조건부). 새 컬럼·공통코드 검증 포함 |
| 프론트 전체(`scripts/test-frontend.sh`) | 4755건 중 41건 실패(18개 파일). 대부분 구매·결재·권한 화면 등 범위 밖 10초 시간 초과. 수주 관련 12건은 단독 실행 시 92건 모두 통과(느린 PC 병렬 부하로 인한 시간 초과로 판단) |
| 브라우저(Playwright, API fixture) | 6개 시나리오 통과(견적 단가 공백, 수주 필수·헤더 선택, 영세·포함 계산, 단가 자동 채움, 첨부 업로드·실패·재시도, 출하등록 부가세 컬럼) |

### 격리 DB 준비 중 변경한 것 (격리 서버 `127.0.0.1:55432` 한정, 업무 DB 아님)
- 격리 서버가 꺼져 있어 기동. `s_erp_mcp_test`에 1100·1101·1103 컬럼 DDL을 적용하고 제한 역할(`s_erp_mcp_test_writer`)에 테이블 권한을 부여.
- `sales_decimal_isolated_test` DB와, 테스트가 하드코딩한 `postgres` 슈퍼유저 역할을 이 격리 서버에만 생성.
- 테스트 코드 수정: `SalesFlowFixture`가 테넌트 재생성 직후 필요한 공통코드를 직접 넣도록 변경, `SalesDecimalPostgresIntegrationTest`의 간이 테이블에 새 컬럼·공통코드 테이블 추가, `DecimalColumnContractGuardTest` 정규식 확장.

## 4. 미검증·알려진 사항

- 브라우저 확인은 API를 fixture로 대체했으므로 실제 서버 계약(단가 조회, 업로드, 서버 검증)은 위 통합 테스트와 단위 테스트로만 확인했고, 실제 로그인 상태의 화면 종단 확인은 하지 않았다.
- 프론트 전체 실행의 시간 초과 41건은 HEAD(변경 전)와 대조하지 않았다.
- UI 관찰: 업로드 실패 알림의 "재시도" 버튼이 같은 시간에 뜨는 경고 토스트(우측 하단, 6초)에 가려질 수 있다(토스트가 닫히면 클릭 가능, 기능 결함 아님).
- 공통코드 값(접수방법·수주구분)은 오너가 확인한 초기값이며 오너가 이후 항목을 추가할 수 있다.
- 파일 줄바꿈(CRLF/LF 혼재) 파일이 있을 수 있어 커밋 전 확인이 필요하다.

## 5. 커밋 제목·내용 (복사용, 커밋은 요청 시에만)

제목: `feat(sales): 견적단가 선택, 수주 접수방법·수주구분·부가세구분·첨부·매출단가 연계`

내용:
- 견적 상세 단가를 선택 입력으로 변경(NULL 허용, 금액 0)
- 수주 헤더에 접수방법·수주구분(필수, 공통코드)과 부가세구분·부가세포함 추가, 영세·면세 미포함 고정
- 수주 첨부파일(접수방법 근거) 저장 후 업로드·재시도, 수주등록 상태에서만 변경
- 품목·거래처 기준 매출단가 자동 채움 API와 화면 연동
- 수주·납품 금액을 SalesAmountCalculator로 통일하고 납품 화면에 부가세 컬럼 추가
- DB 스크립트 20261208_1100~1104(컬럼·공통코드 seed)와 이력·롤백 문서

## 6. 후속 수정 (2026-12-08, 오너 요청)

계획서 `docs/plan/20261208/20261208_003_수주첨부_갱신_이미지미리보기_계획서.md`, 사양서 `docs/spec/20261208/20261208_004_수주첨부_갱신_이미지미리보기_상세사양서.md`.
상세 결과: [attachments-followup.md](attachments-followup.md), [browser-verification-followup.md](browser-verification-followup.md), 스크린샷 `screenshots/followup-*.png` (11장).

| 요청 | 원인 → 조치 | 검증 |
|---|---|---|
| 수정 저장 후 첨부가 갱신되지 않음 | 상태 상세 패널의 조회 전용 첨부가 수주 id가 바뀔 때만 조회함 → 상세 갱신 번호(`commentsReloadKey`)를 `refreshKey`로 받아 다시 조회 | 단위 테스트 + 브라우저(수정 저장 후 PNG·PDF가 즉시 표시) |
| 첨부 이미지 미리보기 | 파일 옆 썸네일이 아니라 댓글과 같은 모양(112×76)으로 목록 위에 표시, 클릭 시 `ImageViewerDialog`. 저장 대기·실패 파일은 로컬 미리보기. 신규 `AttachmentImagePreviewStrip`, `useAttachmentImageUrls` | 단위 테스트 + 브라우저(375px 포함) |
| 댓글 이미지 미리보기 | 공통 `OwnerCommentsSection`이 이미지 첨부를 받아 미리보기·뷰어 제공(견적·수주·납품·계획·명세서·작업표준·기초재고 댓글에 공통 적용). 받기 실패 시 오류 문구 | 단위 테스트 + 브라우저 |
| 안내 문구 | "수주에 필요한 파일(접수방법 근거 자료 등)을 첨부할 수 있습니다." | 브라우저 |

- 검증: 관련 프론트 테스트 전부 통과, `build-frontend.sh` 타입 검증 통과, `ci:rules` 32개 규칙 통과(경고 177건은 기존 기준선).
- 알려진 사항: 파일만 추가한 저장은 본문 PUT 없이 업로드만 한다(기존 설계). 상세 패널의 초기 첨부 조회가 2회 일어나는 것은 기존 동작이다. 브라우저 확인은 API fixture 기반이라 실제 서버 연동은 확인하지 못했다.
- 커밋 제목 추가 후보: `fix(sales): 수주 첨부 갱신 및 첨부·댓글 이미지 미리보기`
