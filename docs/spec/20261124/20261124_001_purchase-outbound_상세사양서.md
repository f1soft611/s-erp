# 20261124_001 구매자재 출고 상세사양서

- 작업지시서: [20261124_001_purchase-outbound_작업지시서.md](../../directions/20261124/20261124_001_purchase-outbound_작업지시서.md)
- 계획서: [20261124_001_purchase-outbound_계획서.md](../../plan/20261124/20261124_001_purchase-outbound_계획서.md)
- 참고(MES): 출고의뢰 TPR501/TPR502, 출고 TMA502/TMA503, 화면 WMA501·WMA528_REMAKE·WMA533. 화면 구조는 MES가 아니라 s-erp 구매요청(create/status) 패턴을 따른다.

## 1. 메뉴·경로
상위 메뉴 `MATERIALS_OUTBOUND`(출고관리, `/materials/outbound`, sort 40, module_id 5)와 하위 3개. 기존 `MATERIALS_*` 패턴을 따른다.

| 메뉴 코드 | 이름 | URL | sort |
|---|---|---|---|
| MATERIALS_OUTBOUND_REQUEST_CREATE | 출고의뢰등록 | /materials/outbound/outbound-request-create | 10 |
| MATERIALS_OUTBOUND_CREATE | 출고등록 | /materials/outbound/outbound-create | 20 |
| MATERIALS_OUTBOUND_REQUEST_STATUS | 출고의뢰별출고현황 | /materials/outbound/outbound-request-status | 30 |

폴더(프론트 `frontend/src/pages/materials/outbound/`, 백엔드 `egovframework/let/materials/outbound/`, Mapper `mapper/let/materials/outbound/`, 테스트 동일): `request`(출고의뢰등록), `create`(출고등록), `status`(출고의뢰별출고현황). 하위는 기존 `request/create`처럼 `controller, service, service/impl, domain/model, domain/repository` 및 `components, hooks, services, types, data`.

권한은 구매요청 메뉴와 같은 role별 `tb_role_menu_permission` 구성을 따른다(seed에서 구매요청등록·현황과 같은 role에 같은 권한을 부여).

## 2. 번호 채번
| 업무 | 접두어 | generator_key | 예 |
|---|---|---|---|
| 자재출고의뢰 | MQ | MATERIAL_OUTBOUND_REQUEST_NO | MQ-20261124-0001 |
| 자재출고 | MO | MATERIAL_OUTBOUND_NO | MO-20261124-0001 |

기존 발주(`generateNo`)와 같이 공통 `IdSequenceService`(tenant+날짜 scope)로 채번한다. 번호 규칙 메모리·문서(번호체계)에 MQ, MO를 반영한다.

## 3. 테이블 (PostgreSQL)
공통: PK는 `<테이블>_id bigint`, `tenant_id bigint NOT NULL`, 감사 컬럼 `created_by varchar, created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by varchar, updated_at timestamp`. 취소는 헤더 `use_at char(1) NOT NULL DEFAULT 'Y'`(CHECK Y/N)로 표현하고 별도 `status` 컬럼은 두지 않는다(구매 발주·입고 현황과 같은 방식).

### 3.1 tb_purchase_outbound_request_hd (MES TPR501)
| 컬럼 | 타입 | 설명 | MES |
|---|---|---|---|
| purchase_outbound_request_id | bigint PK | | |
| tenant_id | bigint NOT NULL | | FACTORY_CODE |
| request_no | varchar NOT NULL | MQ 번호 | OUTPUT_REQ_NO |
| request_dt | date NOT NULL | 의뢰일(작성일) | REG_DATE |
| requester_id | bigint NOT NULL | FK tb_user. 서버가 로그인 사용자로 설정 | ORDER_CHARGE |
| request_dept_id | bigint | FK tb_department | ORDER_DEPT |
| remark | varchar | | ETC |
| use_at | char(1) | 취소 여부 | (신규) |
| 감사 4 | | | OPMAN_CODE/OPTIME/OPMAN_CODE2/OPTIME2 |

제약: `UNIQUE(tenant_id, request_no)`, `UNIQUE(purchase_outbound_request_id, tenant_id)`.

### 3.2 tb_purchase_outbound_request_dt (MES TPR502)
| 컬럼 | 타입 | 설명 | MES |
|---|---|---|---|
| purchase_outbound_request_detail_id | bigint PK | | |
| purchase_outbound_request_id, tenant_id | bigint NOT NULL | FK 헤더(ON DELETE CASCADE) | OUTPUT_REQ_NO |
| line_no | int NOT NULL | 순번, CHECK >0, `UNIQUE(헤더, line_no)` | MAT_SEQ |
| material_id | bigint NOT NULL | FK tb_material_info(material_id, tenant_id) | MAT_CODE |
| request_qty | numeric NOT NULL | CHECK > 0 | ORDER_QTY |
| out_request_dt | date NOT NULL | 불출요청일 | OUT_DATE |
| warehouse_id | bigint | FK tb_warehouse. 출고 대상 창고 | WAREHOUSE_CODE |
| use_type | varchar NOT NULL | 공통코드 `PURCHASE_USE_TYPE`(구매요청과 동일) | USE_CODE |
| request_remark | varchar | | REFE |
| close_at | char(1) NOT NULL DEFAULT 'N' | 의뢰마감(이번 범위에서는 항상 N, 마감 메뉴는 후속) | OUTPUT_FLAG(0/2) |
| 감사 4 | | | |

### 3.3 tb_purchase_outbound_hd (MES TMA502)
| 컬럼 | 타입 | 설명 | MES |
|---|---|---|---|
| purchase_outbound_id | bigint PK | | |
| tenant_id | bigint NOT NULL | | FACTORY_CODE |
| outbound_no | varchar NOT NULL | MO 번호 | OUTPUT_NO |
| outbound_dt | date NOT NULL | 출고일 | OUTPUT_DATE |
| outbounder_id | bigint NOT NULL | FK tb_user. 출고담당자(서버가 로그인 사용자로 설정) | OUTPUT_EMPNO |
| remark | varchar | | ETC |
| use_at | char(1) | 취소 여부 | (신규) |
| 감사 4 | | | |

제약: `UNIQUE(tenant_id, outbound_no)`, `UNIQUE(purchase_outbound_id, tenant_id)`. 헤더에는 의뢰번호를 두지 않는다(MES도 빈 값).

### 3.4 tb_purchase_outbound_dt (MES TMA503)
| 컬럼 | 타입 | 설명 | MES |
|---|---|---|---|
| purchase_outbound_detail_id | bigint PK | | |
| purchase_outbound_id, tenant_id | bigint NOT NULL | FK 헤더(ON DELETE CASCADE) | OUTPUT_NO |
| line_no | int NOT NULL | CHECK >0, `UNIQUE(헤더, line_no)` | OUTPUT_SEQNO |
| purchase_outbound_request_detail_id | bigint NOT NULL | FK 의뢰 상세 | OUTPUT_REQ_NO+MAT_SEQ |
| outbound_qty | numeric NOT NULL | CHECK > 0 | OUTPUT_QTY |
| warehouse_id | bigint | FK tb_warehouse. 실제 출고 창고 | WAREHOUSE_CODE |
| remark | varchar | | REMARK |
| 감사 4 | | | |

품목, 의뢰량, 사용용도, 의뢰번호는 의뢰 상세·헤더를 조인해서 읽는다(사본을 저장하지 않는다). 인덱스: 의뢰 상세 FK, 헤더 FK, `(tenant_id, request_dt)`, `(tenant_id, outbound_dt)`, `(tenant_id, out_request_dt)`.

### 3.5 제거한 MES 컬럼
BOM·생산·수주·프로젝트 연계, 확정/승인(CF_*), 대체품(SUB_*), 원가(PRICE, WONGA), LOT(LOT_INFO, LOT_FLAG), LOCATION(WL_CODE), 재고(SAVE_TIME_STOCK_QTY), 처리방식 추정 컬럼(OUT_GBN), 헤더 사본 컬럼(품목명·규격·도면 등), 의뢰량 사본(ORDER_QTY). 재고·LOT는 후속 확장에서 출고 상세에 컬럼을 추가한다.

## 4. 업무 규칙(서버 검증)
공통: 사용자·테넌트는 인증 정보에서 얻고 요청 값을 신뢰하지 않는다. 오류는 `ResponseStatusException`(400 입력, 403 권한, 404 없음, 409 충돌) 한국어 메시지.

### 4.1 출고의뢰
- 등록: 의뢰일, 행 1개 이상. 행마다 품목, 요청량>0, 불출요청일, 사용용도(`PURCHASE_USE_TYPE` 존재 확인), 창고(선택). 같은 품목 중복 행은 허용한다(MES와 같음).
- 수정: 헤더 정보와 행 추가·삭제·수량 변경 가능. 단 **출고 이력(정상 출고 상세)이 있는 행은 수정·삭제 불가(409)**. 요청량은 이미 출고된 합계 미만으로 줄일 수 없고 이는 서버에서 막는다.
- 삭제: 행을 모두 삭제하면 헤더를 취소(`use_at='N'`)한다. 출고 이력이 있는 행이 하나라도 있으면 불가.
- `close_at='Y'`인 행은 수정·삭제·출고 불가(판단 지점만 구현).
- 요청자는 로그인 사용자, 요청자 부서는 사용자 소속 부서를 기본값으로 한다.

### 4.2 출고
- 출고 대상: 정상 의뢰, 의뢰 행 `close_at='N'`, 잔량(요청량 − 정상 출고 합계) > 0, 불출요청일 기간·통합검색(품목, 요청자, 의뢰번호).
- 등록: 대상 행을 선택해 출고 상세로 가져온다(여러 의뢰 혼합 가능). 출고량 기본값은 잔량, 0 이하·잔량 초과는 거부(409/400). 출고일은 선택한 행의 불출요청일보다 이른 값 불가. 출고 창고는 의뢰 창고가 기본, 변경 가능.
- 동시성: 해당 의뢰 상세 행을 잠그고(FOR UPDATE) 잔량을 다시 계산한 뒤 저장한다.
- 수정(마감 전): 행 추가·삭제·수량·창고·비고 변경 가능. 잔량 검증 시 자기 자신의 기존 수량은 제외한다. 수정 가능 여부는 서비스의 `assertEditable` 한 곳에서 판단한다(재고 정책 확정 시 "삭제 후 재처리"로 교체).
- 삭제(취소): 헤더 `use_at='N'`. 잔량이 복원된다. 출고 상세 행을 모두 삭제하면 헤더도 취소한다.

## 5. API (가안, 기존 `/api/v1/materials/...` 패턴)
| 메서드 | 경로 | 용도 |
|---|---|---|
| GET | /api/v1/materials/outbound-requests/{id} | 의뢰 상세 |
| POST / PUT / DELETE | /api/v1/materials/outbound-requests[/{id}] | 의뢰 등록·수정·삭제 |
| GET | /api/v1/materials/outbound-candidates | 출고 대상(잔량>0) 목록 |
| GET | /api/v1/materials/outbounds/{id} | 출고 상세 |
| POST / PUT / DELETE | /api/v1/materials/outbounds[/{id}] | 출고 등록·수정·취소 |
| GET | /api/v1/materials/outbound-request-status | 의뢰별 출고현황 목록 (의뢰일 기간 필수, 상태 ACTIVE/CANCELED/ALL, 진행 NONE/PARTIAL/DONE) |
| GET | /api/v1/materials/outbound-request-status/{id}/history | 의뢰 한 건의 출고 이력(정상·취소 포함, 상세 패널용) — 구현 중 추가 |

필드명은 3장 컬럼의 camelCase를 쓴다. 응답 래퍼와 권한 어노테이션은 구매요청 컨트롤러 패턴을 따르고 사양 확정 후 Swagger 스키마를 같이 보강한다.

## 6. 화면
공통: 기존 구매요청 화면 레이아웃·조회조건 패널·F1Grid 행 폼(연필 열), 품목·창고 선택은 `type:'code'`+`onOpenCodePicker`, 모든 F1Grid에 고유 `storageKey`(예: `materials-outbound-request-create-v1`, `materials-outbound-create-v1`, `materials-outbound-status-v1`). 확인 창은 `useCommonConfirmDialog`, 다이얼로그는 `CommonDialog`. 저장 시 진행 표시, 성공/실패 메시지, dirty 초기화, 저장 후 재조회.

### 6.1 출고의뢰등록
등록 전용(MES처럼 화면 안에 조회·검색을 두지 않는다). 헤더: 의뢰번호(저장 후 표시), 의뢰일, 요청자, 요청부서, 비고. 상세 그리드: 순번, 품목(코드 선택), 규격·단위(읽기), 요청량, 불출요청일, 사용용도, 창고, 비고. 저장 버튼은 일괄 저장.

### 6.2 출고등록
상단: 출고일, 출고담당자, 비고. "의뢰 불러오기" 버튼으로 출고 대상 선택 창(불출요청일 기간, 통합검색, 다중 선택)을 열고 선택 행을 출고 상세에 추가한다. 상세 그리드: 의뢰번호, 순번, 품목, 요청량, 기출고량, 잔량(읽기), 출고량(편집, 기본 잔량), 창고, 비고. 같은 의뢰 행을 중복해서 담을 수 없다.

### 6.3 출고의뢰별출고현황
조회조건: 의뢰일 기준일(기간, 필수), 통합검색, 상태 조회(정상 기본/취소/전체), 출고 진행(전체/미출고/부분출고/출고완료). 결과: 의뢰 상세 1행당 1행 — 의뢰번호(클릭), 의뢰일, 요청자, 품목, 요청량, 출고량 합계, 미출고량, 상태, 불출요청일, 사용용도. 상태는 영문 코드 `NONE/PARTIAL/DONE`을 저장·전달하고 화면에서 "미출고/부분출고/출고완료"로 표시한다(초과는 서버가 막으므로 없다). 번호 클릭 시 상세 패널(의뢰 헤더 + 출고 이력 목록). 수정 권한자는 등록 폼을 다이얼로그(embedded)로 열어 수정·삭제한다(구매요청 현황과 같음).

## 7. DB 스크립트(U1 산출물)
`docs/database/20261124/`와 `backend/DATABASE/20261124/`에 같은 파일을 둔다.
- `20261124_001_create_purchase_outbound.sql`, `20261124_001_change_purchase_outbound.md`, `20261124_001_rollback_purchase_outbound.sql`
- `20261124_001_seed_purchase_outbound_menu.sql`(메뉴·권한), 같은 NNN 재사용, 롤백은 즐겨찾기 존재 시 중단하는 기존 메뉴 롤백 패턴을 따른다.
- `docs/database/db-schema.md` 갱신. 적용 전후 MCP로 테이블·제약·메뉴를 확인하고 결과 문서에 기록한다.

## 8. 검증 기준
- 백엔드: 서비스 단위 테스트(채번, 잔량 경계값 0/정확히 잔량/초과, 출고 이력 있는 행 수정·삭제 거부, 취소 후 잔량 복원, 수정 시 자기 수량 제외). Java 8 호환(`javac --release 8`).
- 프론트: 화면별 렌더·저장 흐름·오류 표시 테스트, `tsc`, `f1-grid-storage-keys`.
- 묶음 마지막: 백엔드 전체 `mvn test`, 실서버 API(등록→출고→현황→취소), 375/768/1280 브라우저 스크린샷.
- DB MCP: 테이블 생성·FK·메뉴 확인 근거를 결과 문서에 기록한다.

## 9. 구현 중 확정한 편차(2026-11-26)
사양 초안과 달라진 점을 기록한다. 구현과 테스트는 이 절을 기준으로 한다.
- **출고의뢰 행 잠금**: 출고 이력이 있는 행은 "요청량이 출고 합계 이상이면 수정 허용"이 아니라 행 전체를 수정·삭제 불가(409)로 막는다. 순번만 밀리는 행은 순번만 갱신한다. 화면은 잠긴 행을 알리고 선택 시 삭제 메뉴를 막는다(F1Grid에 행별 삭제 제한이 없어 서버가 최종 거부).
- **의뢰 품목 계정 제한**: 출고의뢰 품목은 원재료(RAW)·부재료(SUB)·소모품(SUPPLY) 계정만 허용한다.
- **출고 창고 필수**: 의뢰 창고는 선택이지만 출고 저장 시 출고 창고는 필수다. 기본값은 의뢰 창고다.
- **출고 취소 API**: 취소는 `DELETE /outbounds/{id}`로 처리하고 헤더 `use_at='N'`으로 남긴다. 상태 컬럼은 두지 않고 `use_at`로 정상/취소를 계산한다.
- **출고 수정 제한**: 수정·취소는 `assertEditable` 한 곳에서 판단하며 현재는 의뢰마감(`close_at='Y'`) 행이 있으면 409다.
- **출고 수정 화면**: 저장된 출고를 수정할 때는 "의뢰 불러오기"를 숨긴다(서버는 새 행을 받을 수 있으나 화면에서 열지 않음). 모든 행을 빼려면 출고 취소를 쓴다.
- **권한**: 출고 신규는 등록, 수정은 수정, 취소는 삭제 권한을 쓴다.
- **현황 진행 필터**: 상세검색의 "출고진행" 선택 항목이며, 출고량 합계는 정상 출고만 합산한다. 이력은 취소 출고도 "취소"로 표시한다.
- **편집 창**: 현황 상세에서 의뢰 수정·삭제는 `outbound-request-create` 메뉴 수정 권한, 출고 수정·취소는 `outbound-create` 메뉴 권한을 따른다. 취소된 의뢰·출고는 조회만 가능하다.
