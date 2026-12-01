# 구매자재 출고관리 3개 화면 결과 (20261124_001 purchase-outbound)

- 작성일: 2026-11-26
- 근거: [작업지시서](../../../directions/20261124/20261124_001_purchase-outbound_작업지시서.md), [계획서](../../../plan/20261124/20261124_001_purchase-outbound_계획서.md), [상세사양서](../../../spec/20261124/20261124_001_purchase-outbound_상세사양서.md)
- 범위: 출고의뢰등록, 출고등록, 출고의뢰별출고현황의 기본 버전(수량만 저장). 재고·LOT·LOCATION·처리방식·의뢰마감 메뉴는 범위 밖이다.

## 1. 결과 요약
| 화면 | 메뉴 URL | 내용 |
|---|---|---|
| 출고의뢰등록 | `/materials/outbound/outbound-request-create` | 의뢰 등록·수정·삭제, MQ 번호 채번, 출고 이력 있는 행 잠금 |
| 출고등록 | `/materials/outbound/outbound-create` | 의뢰 불러오기(여러 의뢰 혼합), 잔량 검증, 수정·취소, MO 번호 채번 |
| 출고의뢰별출고현황 | `/materials/outbound/outbound-request-status` | 의뢰일 필수 조회, 정상/취소/전체, 미출고/부분출고/출고완료, 상세 패널, 편집 다이얼로그 |

- 번호: 자재출고의뢰 `MQ-yyyyMMdd-NNNN`, 자재출고 `MO-yyyyMMdd-NNNN`.
- 동시성: 의뢰 상세 행을 `FOR UPDATE`로 잠근 뒤 별도 쿼리로 출고 합계를 다시 읽어 잔량을 넘지 않게 한다.
- 구현 중 정한 편차는 사양서 9장에 기록했다.

## 2. 요구사항 추적
| 완료 기준 | 검증 |
|---|---|
| 한 출고에 여러 의뢰의 품목을 담을 수 있다 | 출고 서비스 테스트, 출고등록 페이지 테스트, 브라우저(의뢰 불러오기 2행 저장) |
| 잔량 초과·0 이하·창고 누락·중복 행·마감 행을 서버가 거부한다 | 출고 서비스 테스트 14건 |
| 출고 수정 시 자기 수량은 잔량 계산에서 제외한다 | 출고 서비스 테스트 |
| 출고 취소 후 잔량이 복원된다 | 출고 서비스 테스트, 현황 SQL이 `use_at='Y'`만 합산 |
| 출고 이력이 있는 의뢰 행은 수정·삭제할 수 없다 | 의뢰 서비스 테스트 11건, 의뢰등록 페이지 테스트 |
| 수정 가능 여부는 한 메서드에서 판단한다 | `assertEditable` 단일 지점 |
| 현황은 의뢰일 기간 필수, 상태 기본 정상 | 현황 서비스 테스트, 현황 프론트 테스트(세션 복원 포함) |
| 진행 상태는 수량으로 계산한 `NONE/PARTIAL/DONE`을 이름으로 표시 | 현황 SQL(MCP 문법 확인), 서비스 테스트 |
| 번호 클릭 시 상세 패널(의뢰 헤더 + 출고 이력), 수정 권한자는 다이얼로그 | 현황 페이지 테스트, 브라우저 |
| 모든 F1Grid에 고유 `storageKey` | `f1-grid-storage-keys` 테스트 통과 |

## 3. 검증 결과
| 검증 | 결과 |
|---|---|
| 백엔드 전체 `mvn test` (JBR 21) | 1623건, 실패 0, 오류 0, 건너뜀 3, BUILD SUCCESS |
| 출고 서비스 테스트 | 의뢰 11, 출고 14, 현황 6 |
| Java 8 호환 | JDK 8(`1.8.0_201`) `mvn compile` 통과 |
| 프론트 `tsc -p tsconfig.app.json` | 오류 없음 |
| 프론트 관련 테스트 6개 파일 | 28건 통과 (출고의뢰·출고·현황 화면/서비스 + `f1-grid-storage-keys`) |
| `oxlint` (출고 소스·테스트·브라우저 스크립트) | 경고 없음 |
| 브라우저(합성 API) 375/768/1280 | 3개 화면 전 단계 통과, 가로 스크롤 없음, 페이지 오류 없음 |
| 실서버 API 종단 흐름(2026-11-26) | 37건 통과, 실패 0 (아래 3.1) |

### 3.1 실서버 API 종단 흐름
사용자가 다시 실행한 백엔드(8080)와 실제 DB에 테스트 계정으로 로그인해 확인했다. 임시 스크립트로 실행했고 저장소에는 남기지 않았다(계정 정보 미기록).
- 의뢰 등록(MQ 번호), 행 없음·수량 0은 400
- 출고 대상 잔량 표시(10/6), 출고 등록(MO 번호, 두 의뢰 행 혼합), 등록 후 잔량 6/4
- 거부 사례: 잔량 초과 409, 수량 0 400, 창고 없음 400, 같은 행 중복 400, 불출요청일보다 이른 출고일 400, 거부 후 잔량 유지
- 정확히 잔량 출고 허용, 잔량 0이면 출고 대상에서 제외
- 현황: 출고완료·부분출고 수량, 진행 필터(DONE/PARTIAL/NONE), 의뢰일 기간 없으면 400, 이력 3행
- 출고 이력 있는 의뢰 행 수정 409, 의뢰 삭제 409
- 출고 수정: 자기 수량 제외하고 잔량까지 허용, 초과 409, 수정 후 현황 반영
- 취소: 잔량 복원, 현황 합계에서 제외, 이력에 "취소"로 남음, 재취소·취소 건 수정은 404
- 동시성: 같은 의뢰 행 잔량에 동시에 출고 2건을 보내 정확히 1건만 성공(201)하고 1건은 409, 출고량이 요청량을 넘지 않음
- 정리: 만든 출고를 모두 취소하고 의뢰를 삭제(취소)했다. 테스트가 남긴 의뢰·출고는 모두 취소 상태이며, 같은 날짜 채번 순번이 소모되었다.
- 참고: 생성(POST) 성공 응답 코드는 `201`이다.

- 브라우저 스크립트: [purchase-outbound.browser.mjs](../../../../frontend/tests/purchase-outbound.browser.mjs) (기존 `purchase-arrival.browser.mjs`와 같은 합성 API 방식, 4173 개발 서버 재사용, 실DB 미사용)
- 스크린샷 규칙: 재촬영 시 기존 PNG를 지우고 최종본만 둔다.

## 4. 스크린샷
경로: `docs/result/20261124/purchase-outbound/screenshots/` (각 화면 375/768/1280)
- 출고의뢰등록: [request-create-1280](screenshots/request-create-1280.png)
- 출고등록: [outbound-empty-1280](screenshots/outbound-empty-1280.png), [outbound-picker-1280](screenshots/outbound-picker-1280.png), [outbound-loaded-1280](screenshots/outbound-loaded-1280.png), [outbound-saved-1280](screenshots/outbound-saved-1280.png)
- 출고의뢰별출고현황: [status-list-1280](screenshots/status-list-1280.png), [status-detail-panel-1280](screenshots/status-detail-panel-1280.png), [status-outbound-dialog-1280](screenshots/status-outbound-dialog-1280.png), [status-request-dialog-1280](screenshots/status-request-dialog-1280.png)
- 좁은 화면 예: [status-detail-panel-375](screenshots/status-detail-panel-375.png)

## 5. DB 확인 근거
- 변경 이력: [20261124_001_change_purchase_outbound.md](../../../database/20261124/20261124_001_change_purchase_outbound.md) (사용자가 SQL 적용, 적용 후 MCP 확인).
- MCP(`s-erp-postgresql-readonly`) 확인: 4개 테이블 컬럼 수 12·15·11·12, 메뉴 ID 76~79, 권한 행(77: 8, 78: 8, 79: 4; 부모 76은 다른 부모 메뉴처럼 없음).
- 현황·이력 SQL은 제한된 `query_readonly`로 실행해 문법과 조인을 확인했다(현재 데이터 0건이라 필터 동작은 단위 테스트와 SQL 검토 기준).
- `docs/database/db-schema.md` 갱신 완료. 이번 단계(U4)에는 스키마 변경이 없다.

## 6. 미확인·한계
- **실서버 브라우저 확인**: 실서버 API는 3.1처럼 확인했지만, 실제 백엔드에 연결된 브라우저 화면(실데이터 렌더, 로그인 후 메뉴 경로)은 직접 조작해 확인하지 않았다. 브라우저 스크린샷은 합성 API 기준이다.
- **jsdom 한계**: 그리드가 가로 가상화되어 뒤쪽 컬럼(출고량·출고진행 등)은 DOM 테스트에서 렌더되지 않는다. 합성 브라우저 스크린샷도 1280px에서 일부 컬럼이 화면 밖이다.
- **동시성**: 2건 동시 출고로만 확인했다. 더 많은 동시 요청이나 수정·취소가 섞인 경합은 확인하지 않았다.
- **Java 8**: 컴파일로만 확인했고 JDK 8에서 테스트는 실행하지 않았다(기존 테스트가 `List.of` 등 Java 9+ API를 사용).

## 7. 회귀 확인 항목
- 구매요청현황·가입고현황 등 기존 현황 화면 코드는 수정하지 않았다(참조만).
- `DashboardContent.tsx`에는 출고 3개 페이지 import와 page key 분기만 추가했다.
- 영업 화면 파일은 수정하지 않았다.

## 8. 커밋 제안 (요청 시 사용)
제목: `feat(materials): 구매자재 출고의뢰·출고등록·출고의뢰별출고현황 추가`

내용:
- 출고의뢰등록(MQ), 출고등록(MO, 잔량 검증·수정·취소), 출고의뢰별출고현황(정상/취소/전체, 출고 진행, 상세 패널, 편집 다이얼로그)
- 출고 4개 테이블·메뉴 SQL(20261124_001)과 db-schema 갱신
- 백엔드 서비스 테스트, 프론트 화면·서비스 테스트, 합성 API 브라우저 스크립트
