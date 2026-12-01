# 20261124_001 구매자재 출고 계획서

작업지시서: [20261124_001_purchase-outbound_작업지시서.md](../../directions/20261124/20261124_001_purchase-outbound_작업지시서.md)

## 구현 단위
| 단위 | 내용 | 산출물 |
|---|---|---|
| U1 | DB 4개 테이블, 인덱스·제약, 채번 키 2개(코드), 메뉴·권한 seed | `docs/database/20261124`, `backend/DATABASE/20261124`, `db-schema.md` |
| U2 | 출고의뢰등록 | 백엔드 `materials/outbound/request`, 프론트 `pages/materials/outbound/request` |
| U3 | 출고등록 | 백엔드 `materials/outbound/create`, 프론트 `pages/materials/outbound/create` |
| U4 | 출고의뢰별출고현황 + 상세 패널 + 수정 다이얼로그 | 백엔드 `materials/outbound/status`, 프론트 `pages/materials/outbound/status` |
| U5 | 묶음 검증·결과 문서 | `docs/result/20261124/purchase-outbound` |

순서는 U1 → U2 → U3 → U4 → U5이다. U1은 사용자가 SQL을 실행하고 MCP로 확인한 뒤 U2를 시작한다.

## 요구사항 추적
| 완료 기준 | 구현 위치 | 검증 |
|---|---|---|
| MQ/MO 번호가 날짜별 4자리로 채번된다 | 서비스 `generateNo`(IdSequenceService) | 서비스 단위 테스트 |
| 의뢰 등록·수정·삭제, 출고 이력 있는 행은 거부(409) | 의뢰 서비스 | 서비스 테스트 + 실서버 API |
| 출고 대상 조회는 잔량>0, 마감 아님, 정상 건만 | 출고 대상 Mapper | Mapper 쿼리 실서버 확인 |
| 잔량 초과·0 이하 출고 거부, 수정 시 자기 수량 제외 후 재검증 | 출고 서비스 | 서비스 테스트(경계값) |
| 출고 취소(헤더 `use_at='N'`)가 잔량을 복원한다 | 출고 서비스 | 서비스 테스트 + 현황 확인 |
| 현황 상태(미출고/부분출고/출고완료), 기준일 필수, 정상/취소/전체 | 현황 Mapper, 현황 화면 | 프론트 테스트 + 브라우저 |
| 저장 UX(진행 표시, 성공/실패 메시지, dirty 초기화, 저장 후 갱신) | 3개 화면 | 프론트 테스트 + 브라우저 |
| 반응형 375/768/1280 | 3개 화면 | 브라우저 스크린샷 |
| `storageKey` 고유 | 신규 F1Grid | `f1-grid-storage-keys` 테스트 |

## 위험·후속
- 재고 확정 후 출고 수정 정책이 "삭제 후 재처리"로 바뀔 수 있다 → 출고 수정 가능 여부 판단을 서비스 한 메서드(`assertEditable`)로 모은다.
- 의뢰마감 메뉴는 범위 밖이지만 `close_at` 컬럼을 미리 둔다.
- LOT·재고는 출고 상세에 컬럼을 추가하는 후속 작업으로 처리한다.
