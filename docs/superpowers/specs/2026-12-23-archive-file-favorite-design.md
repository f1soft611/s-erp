# 자료실 파일 즐겨찾기 설계 (이슈 #243)

## 의도
자주 여는 파일을 폴더를 거치지 않고 바로 열 수 있게 한다. 사용자가 직접 별표한 파일을 모아 보는 "즐겨찾기" 보기를 자료실에 둔다.

## 목표 / 비목표
- 목표: 파일 행의 별 토글(자세히·아이콘 보기), 툴바 "즐겨찾기" 보기, 본인에게만 적용.
- 비목표: 열람 이력 기반 자동 "최근/자주 연 파일"(별도 이슈), 폴더 즐겨찾기, 공통 "내 북마크" 화면 노출.
- 안티골: 삭제됐거나 권한 없는 파일이 즐겨찾기 목록에 보이는 것.

## 접근 방법 (사용자가 1번 선택)
1. 공통 북마크(`tb_common_reaction`)에 대상 종류 `ARCHIVE_FILE` 추가 후 재사용 — 채택. `target_type`에 CHECK 제약이 없어 DB 마이그레이션 불필요.
2. 열람 로그 자동 기록 — 범위가 커서 제외.
3. 1+2 — 이슈 분리 권장.

## 설계
- 백엔드
  - `CommonReactionServiceImpl.TARGET_TYPES`에 `ARCHIVE_FILE` 추가. 열람 검증은 `ShortLinkContentAccessImpl`에서 `ArchiveBoardService.requireReadableFile`로 위임(메뉴 READ 권한 + 삭제되지 않은 파일, 아니면 404).
  - 공통 `selectBookmarks`는 기존 3종만 조회하도록 제한(내 북마크 화면 응답 계약 보존).
  - 자료실 파일 목록: `bookmarkedOnly` 파라미터(true면 폴더 범위 무시하고 내 북마크 파일만), 각 항목에 `bookmarked` 플래그.
- 프론트엔드: `ReactionTargetType`에 `ARCHIVE_FILE` 추가, 파일 행 별 버튼(낙관적 갱신 없이 서버 응답 반영), 툴바 토글 "즐겨찾기".
- 한계: 북마크한 파일이 삭제되면 목록 조회 조인에서 자연히 빠진다(고아 행은 남지만 무해).
