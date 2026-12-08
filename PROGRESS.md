# PROGRESS — 재고·LOT·Location (stock_process_build2)

- 브랜치: `hmkim/stock_process_build2` (기준 `8ee32bfc`)
- 갱신: 2026-12-05 (대화 이관, [HANDOFF.md](HANDOFF.md))
- 규칙: 단계가 끝날 때마다 이 파일을 고친다. 오너는 "진행상황"을 여기서 본다.
- 이전 작업공간 인계: `C:\Users\kimhyunman\orca\workspaces\s-erp\moonfish\HANDOFF.md`

## 현재 목표

입고(MI)부터 품목별 LOT를 만들고, 재고를 3단(수불 이력·현재고·년월별)으로 관리하며, 창고 Location 단위까지 추적한다. 출고(MO)·생산·영업으로 확장 가능한 공통 구조로 만든다.

## 완료

| # | 항목 | 근거 |
|---|---|---|
| 1 | 재고 입출 프로세스·재고 구조 검토(3단 구조 권장) | `docs/result/20261202/stock-flow-review`, `stock-design-review` |
| 2 | LOT 마스터 `tb_material_lot`, 채번 `MaterialLotService.issueLot` | `docs/result/20261202/material-lot`, 테스트 20건 |
| 3 | 재고 3단 테이블 `tb_stock_ledger`/`tb_stock_onhand`/`tb_stock_monthly`, 공통 서비스 `StockLedgerService` | `backend/DATABASE/20261202/002~004`, 개발 DB 적용 |
| 4 | 입고 연결: 등록 2경로·수정·취소, 반대분개, 재고 부족 409 | `docs/result/20261204/receipt-stock` |
| 5 | 입고등록 화면 LOT 표시(저장 전 미리보기 + 저장 후 유지) | `docs/spec/20261204/20261204_002_*` |
| 6 | moonfish 작업본을 최신 기준 `8ee32bfc`에 통합(변경 이력 `recordCreate`/`recordUpdate` 유지 + `PurchaseReceiptStockRecorder`) | 이 작업공간 작업본 |
| 7 | 창고 Location·품목 기본 위치, Location관리 메뉴, 위치 선택 팝업, 가입고·입고 Location 연동, WMS 해제 제한 | `docs/result/20261204/warehouse-location`, 백엔드 `mvn test` 2496건 통과, 프론트 109건 |
| 8 | DB 적용(`s-erp_central_dev`): `20261204_009` Location 스키마·메뉴·이력코드, `20261204_010` 시험 데이터(LOT 소급 54행, Location 200개, LOT 관리 90%) | 각 `*_change_*.md` 상태 줄 |
| 9 | 작업 환경: `scripts/`(빌드·테스트·재기동·DB 적용), `db/migrations` 절차, 이 파일 | 커밋 `6af8235d` |
| 10 | Location 화면 브라우저 확인: Location관리·입고등록·위치 선택 팝업·가입고등록 375/768/1280 스크린샷 12장, 결과서 8절 반영. 확인 중 발견한 F1Grid `reorderGridColumns`(새 칸 위치) 수정·F1-GRID.md 갱신, 분리기 처음 크기 430 | `docs/result/20261204/warehouse-location` 5·8절 |
| 11 | 로컬 커밋 `6c366600`(LOT·재고 이관), `6e65dac5`(Location). 원격 푸시는 403(쓰기 권한 없음)으로 실패 | git log |
| 12 | 오너 화면 입고 2건(품목 000006, `MI-20261204-0002`·`0003`): LOT 발급, Location 반영(A-02/A-01), 수불 합계 = 현재고 270 확인(MCP) | 대화 2026-12-04 |

## 진행 중

- 원격 푸시 대기: 오너가 2026-12-07(월) 담당자에게 `f1soft611/s-erp` 쓰기 권한 요청 예정. 권한 후 `gh auth login` → `gh auth setup-git` → `git push -u origin hmkim/stock_process_build2`

- 기초재고 입력(화면 직접 입력 + 엑셀 업로드): 작업지시서·계획서·상세사양서 작성 완료 → [지시서](docs/directions/20261205/20261205_001_기초재고입력_작업지시서.md), [계획서](docs/plan/20261205/20261205_001_기초재고입력_계획서.md), [사양서](docs/spec/20261205/20261205_001_기초재고입력_상세사양서.md). 오너 확인 4건(메뉴 위치, 금액 컬럼 미리 넣지 않음, 기준일 오늘 이후 불가, 문서 내 중복 거부) 제안대로 확정(2026-12-05)
  - DB: 1번(테이블)·2번(메뉴) 적용, 3번(이력코드)은 실행했으나 `CHANGE_DOC_TYPE` 그룹이 개발 DB에 없어 0행(20261202_001·010 적용 후 재실행) — 2026-12-05 → [변경 이력](docs/database/20261205/20261205_001_change_stock_opening.md). 해시: 테이블 `5e537b36cc74`, 메뉴 `c36e47a1450b`, 이력코드 `c3c5068c062a`
  - 백엔드 구현 완료(2026-12-05): `materials/stock/opening`(VO·DAO·Mapper·Recorder·Service·Controller), `ChangeDoc.STOCK_OPENING`, 소수 계약 `materials.stockOpening`. 컴파일(`javac --release 8` 설정) 통과, 신규 테스트 17건 통과. 전체 테스트 2513건 통과
  - 프론트 구현 완료(2026-12-05): `pages/materials/stock/opening/{create,status}`(등록·현황·엑셀 가져오기·수정 창), 변경이력 레이블, 현황 상세 패널 공통 댓글(`CommentOwner.STOCK_OPENING` 추가, 오너 결정 A). 프론트 빌드 통과, 기초재고 테스트 36건 통과, `ci:rules` 통과(경고 128건은 기존 기준선). 전체 프론트 테스트는 병렬 부하로 10건 간헐 실패했으나 해당 4개 파일 단독 실행 101건 통과
  - 화면 확인·결과서 완료(2026-12-05, 가짜 응답 스크린샷 58장) → [결과서](docs/result/20261205/opening-stock/20261205_001_기초재고입력_결과서.md). 화면 확인 지적 2건(가져오기 검증 열, 상세 패널 헤더) 수정 완료. 남은 일: 실제 로그인 후 저장 흐름 오너 확인
- 출고(MO) 재고 연결 설계 결정 6개 확정(LOT FEFO 제안+수정, LOT별 행 분할, 마이너스 금지, 금액은 2단계, 마감 해제 후 수정, 재고마감 기간 입출 제한). 진행 순서는 기초재고 → 출고(수량) → 금액. 결정 모음은 사용자 메모리 `outbound-stock-decisions`
  - 출고 재고 연결 1단계(수량): 작업지시서·계획서·상세사양서 작성 완료(2026-12-05) → [지시서](docs/directions/20261205/20261205_002_출고재고연결_작업지시서.md), [계획서](docs/plan/20261205/20261205_002_출고재고연결_계획서.md), [사양서](docs/spec/20261205/20261205_002_출고재고연결_상세사양서.md). DB 스크립트 `20261205_1200_alter_outbound_stock_link` **적용 완료**(2026-12-05 13:13). 사양서 미확정 3건 제안대로 확정. **구현 완료**(백엔드·프론트, 2026-12-05) · 화면 확인(가짜 응답 스크린샷) 완료 → [결과서](docs/result/20261205/outbound-stock-link/20261205_002_출고재고연결_결과서.md). 남은 일: 오너 실제 시험(로그인 후 출고 등록·수정·취소 → MCP로 `PURCHASE_OUTBOUND` 이력·현재고 확인)
  - 재고 보정(기존 입고분 → 기초재고 1건 입력): 스크립트 `20261205_1300_correct_stock_by_opening_dev_data` 작성, **적용 완료**(2026-12-05 15:05, 기초재고 SB-20261205-0001, 수량 244) → [변경 이력](docs/database/20261205/20261205_003_change_correct_stock_by_opening_dev_data.md)
  - 재고현황 화면(재고관리 > 재고현황): 작업지시서·계획서·상세사양서 작성 → 구현·테스트 완료(2026-12-05, 읽기 전용: 현재고 LOT별/합산·소비기한 색·재고 0 조건·수불 이력 창·근거 문서 이동·엑셀) → [지시서](docs/directions/20261205/20261205_003_재고현황_작업지시서.md), [계획서](docs/plan/20261205/20261205_003_재고현황_계획서.md), [사양서](docs/spec/20261205/20261205_003_재고현황_상세사양서.md), [결과서](docs/result/20261205/stock-status/20261205_003_재고현황_결과서.md). **메뉴 시드 `20261205_1400_seed_stock_status_menu` 적용 완료(2026-12-05 15:49)**. 남은 일: 오너 실제 화면 시험(로그인 후)

  - 재고 교착 방지(2026-12-07): 현재고 행 잠금 순서 고정(`lockOnhand`)과 교착 오류 409 변환 구현·단위 테스트 완료 → [결과서](docs/result/20261207/stock-deadlock-guard/20261207_005_재고교착방지_결과서.md). 채번 트랜잭션 분리(결번 허용) 적용(출고·입고·기초재고). 풀 크기 20·대기 상한 20초 적용(코드, 재기동 필요, 풀 통합은 안 함), 전체 백엔드 테스트 2563건 통과. LOT 잠금·채번 측정 완료(결과서 9절). 채번 전용 풀(5)·신규 등록(미관리 품목 포함) 교착 방지 적용(결과서 10절). 남은 일: 재기동 후 풀 실측, 입고 신규 순서 전용 테스트

## 다음

1. 오너 화면 시험 나머지: 입고 수정 → 취소(등록은 확인됨). 이후 MCP로 `tb_material_lot`·`tb_stock_ledger`·`tb_stock_onhand` 조회해 LOT 발급·반대분개·현재고 원복 확인
2. 브라우저에서 입고등록 LOT 칸 표시 확인(jsdom은 F1Grid 오른쪽 컬럼 미표시라 테스트 불가)
3. 푸시·PR(커밋은 완료, PR은 오너 결정). 커밋 제외: `.mcp.json`, `backend/backend`, `backend/log/`, `replay_pid*.log`
4. 출고(MO) 연결 설계: 출고 상세에 LOT·Location 컬럼, `StockLedgerService.post(PURCHASE_OUTBOUND)`
5. 미착수: 년월별 재고 집계·월 마감, 기초재고 입력, 재고현황 화면

## 오너 결정 대기

- (확정, 2026-12-05) 출고 LOT는 FEFO 제안+수정 가능, 마이너스 재고 금지 유지, 금액 관리는 2단계(입고 단가 기록→매입마감 확정 단가 보정, LOT 이동평균, 환율은 입고 화면 입력)
- 1단계 DB에 2단계 금액 컬럼을 미리 넣을지(기초재고 사양서에서 함께 결정)
- 개발 DB `CHANGE_DOC_TYPE` 그룹 없음(20261202_001·010 미적용) → 이력 공통코드 seed가 0행. 적용 여부
- 옮겨 온 `20261202_002~004` 스크립트 번호가 `main`의 같은 번호와 중복. 번호 변경 여부
- moonfish 작업공간의 미커밋 원본 정리 여부(푸시 후)

## 2026-12-07 재고현황 기간 조회
- 구현·테스트 완료(백엔드 2573 통과, 프론트 관련 테스트·ci:rules 통과, 재기동 정상). 결과서: docs/result/20261207/stock-status-period/
- 남음: 스크린샷, 오너 실로그인 확인. 커밋·푸시는 보류.
- 재고 입출고 업무화면 개발 지침 추가(docs/spec/20261207/..._003_...), AGENTS.md 3곳 연결, 스킬 `/stock-io`(.claude/skills/stock-io) 추가.
- 출고 LOT 표시·문서 이동(수불 이력→출고 창, 출고 상세 소비기한·제조일·품목별 합계) 구현·검증 완료. 결과서: docs/result/20261207/outbound-lot-view/. 스크린샷·실로그인 확인 남음.
- 재고입출마감(2026-12-07): 정책 STOCK_CLOSING_TYPE 기준 마감 지정 화면·API와 `StockLedgerService` 마감일 이하 입출고 제한 구현, 단위 테스트·ci:rules 통과. DB 스크립트 `20261207_1500`(테이블)·`1501`(메뉴) 작성, **개발 DB 적용 완료**. 결과서: docs/result/20261207/stock-closing/. 실DB·화면 확인 남음.
- 입고 소비기한 → 재고현황 누락 수정(2026-12-07): LOT 발급에 입력 소비기한 전달, 입고 수정 시 LOT 제조일·소비기한 동기화. 단위 테스트 통과. 기존 2행 보정 스크립트 `20261207_1600`은 오너 확인 대기. 백엔드 재기동 필요.

<!-- work-progress:start -->
## 작업 진행 현황 (자동 갱신: workprogress 모드)

| 작업 | 검토 | 계획 | 반영 | 테스트 | 확인 | 완료 | 갱신(KST) | 비고 |
|---|:-:|:-:|:-:|:-:|:-:|:-:|---|---|
| 작업 진행 패널 모드 | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | 12-07 18:55 | 오너 확인: 우측 패널 표시됨 |
<!-- work-progress:end -->
