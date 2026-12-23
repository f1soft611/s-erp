# 자료실 파일 즐겨찾기 설계 (이슈 #241)

## 의도 / Why
자료실에서 자주 여는 파일을 매번 폴더를 타고 들어가 찾는 불편을 없앤다. 자주 쓰는 파일을 직접 지정하고 한 번에 모아 볼 수 있게 한다.

## 목표
- 파일 목록(그리드)·아이콘 보기에서 별 아이콘으로 즐겨찾기 토글.
- 폴더 트리 맨 위 "즐겨찾기" 가상 폴더: 폴더와 무관하게 내 즐겨찾기 파일만 표시. 열기·다운로드는 기존 동작 유지.
- 사용자별·테넌트별 저장. 삭제된 파일은 목록에서 제외.

## 비목표 / 안티골
- 최근 본 파일 자동 수집은 이번 범위 제외.
- 기존 공통 북마크(`tb_common_reaction`)·메뉴 즐겨찾기는 변경하지 않는다.

## 접근 방식
1. (선택) 자료실 전용 테이블 `tb_archive_file_favorite` + 자료실 API 확장. 기존 자료실 계층만 건드리고 파일 단위 키(file_id)를 그대로 쓴다.
2. 공통 북마크(`tb_common_reaction`)에 대상 종류 `ARCHIVE_FILE` 추가: 재사용 이점은 있으나 공통 모듈의 열람 권한·목록 제목 해석 로직을 모두 확장해야 하고 영향 범위가 넓다.
3. 브라우저 localStorage: DB 변경은 없지만 기기 간 동기화가 안 되어 요구에 맞지 않는다.
→ 1번 채택(사용자 승인).

## 설계
- DB: `tb_archive_file_favorite(tenant_id, user_id, file_id, created_at)`, PK(tenant_id,user_id,file_id). 마이그레이션은 `db/migrations` 절차(오너 확인 후 적용).
- API: `PUT /api/v1/groupware/boards/archive/files/{boardFileId}/favorite` body `{favorite:boolean}` (멱등). `GET /files?favoriteOnly=true`는 폴더 조건(rootOnly 포함)을 무시하고 내 즐겨찾기만 조회. 목록 응답 항목에 `favorite` 플래그.
- 프론트: 서비스·타입에 favorite 추가, 그리드/아이콘 보기에 별 버튼, 트리에 가상 폴더, 토글 시 낙관적 갱신 후 실패 시 되돌림과 오류 안내.
- 권한: 기존 자료실 READ 메뉴 권한 필요. 대상 파일은 같은 테넌트의 삭제되지 않은 자료실 파일이어야 한다.

## 빌더 재량
버튼 배치·아이콘 세부, 즐겨찾기 가상 폴더의 코드 값(예: `__FAVORITES__`).
