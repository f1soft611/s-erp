# 작업표준서 배합비 트리 결과

## 문제
배합비 탭이 평면 그리드였고 소모공정·유효기간이 있었으며, 합계 검증과 반제품 하위 배합 조회가 없었다.

## 변경
- 배합비 탭을 `F1Tree`로 전환. 반제품(BOM구분 `SEMI`)+원료 행은 최신 Rev 배합을 읽기 전용 하위 행(접힘, 1레벨)으로 표시. 하위 행은 저장·복사·이력에 포함하지 않음.
- BOM구분 공통코드 `WORK_STANDARD_BOM_TYPE`(구매품 `PURCHASE` 기본, 반제품 `SEMI`) 시드 + 롤백.
- 소모공정·유효기간 FROM/TO를 UI·API·쓰기 SQL에서 제거(DB 컬럼 유지).
- 최상위 함량 합계 정확히 100% 아니면 저장 거부(클라이언트·서버, BigDecimal 정확 비교). 품규(child)는 면제.
- 서버: 순환 참조 거부(전 깊이), `GET /semi-formula?materialId=` 추가.
- 원료풀기는 플래그만 저장(1레벨), 소모는 생산실적 등록 시점.

## 검증 (실제 실행)
- 백엔드 `mvn test` 전체 종료코드 0(워크트리), 현재 폴더에서 `WorkStandard*Test` 통과, `--release 8` 컴파일 통과.
- 프론트 `tests/work-standard` 7개 파일 123개 통과, `tsc -p tsconfig.app.json` 오류 없음, `npm run build` 성공, `npm run ci:rules` 통과, oxlint 경고만.
- DB MCP: 쓰기 MCP(`s-erp-postgresql-test-write`)는 연결 실패(CONNECTION_CLOSED).

## 미검증
- 실제 Postgres에서 BOM 시드 SQL 및 `WORK_STANDARD_TEST_*` 통합 테스트 실행.
- 브라우저(375/768/1280) 확인과 스크린샷 — 미수행. 사용자가 현재 폴더에서 직접 확인.
- 신규 저장 성공 페이지 흐름은 그리드 셀 입력 헬퍼 부재로 페이지 테스트에서 100% 차단만 검증(성공 payload는 서비스 테스트).

## 커밋 제목/내용 (복사용, 커밋 미생성)
feat: 작업표준서 배합비 트리 및 합계 100% 검증
- 배합비 탭 트리 전환, 반제품 하위 배합 읽기 전용 표시
- BOM구분 공통코드 추가, 소모공정·유효기간 제거
- 합계 100%·순환 참조 서버 검증, semi-formula API 추가
