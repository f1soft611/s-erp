# 자료실 파일 즐겨찾기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. 체크박스로 진행을 추적한다.

**Goal:** 자료실 파일을 사용자별로 즐겨찾기하고, "즐겨찾기" 가상 폴더에서 모아 본다.
**Architecture:** 신규 테이블 `tb_archive_file_favorite`와 자료실 API 확장(토글 PUT, `favoriteOnly` 조회, 목록 `favorite` 플래그). 프론트는 가상 폴더 코드 `__FAVORITES__`를 기존 폴더 이동 흐름에 태운다.
**Tech Stack:** Spring Boot/eGovFrame/MyBatis(PostgreSQL), React+TS+MUI, Vitest, JUnit5+Mockito.
**Spec:** docs/superpowers/specs/2026-12-23-archive-file-favorite-design.md

## Global Constraints
- 한국어 UI 문구, 기존 자료실 READ 메뉴 권한 사용, 테넌트 스코프 필수.
- DB 변경은 `db/migrations` 절차(적용은 오너 확인 후 `--confirmed`). 이 세션에서는 스크립트만 작성·SHOW 한다.
- 기존 공통 북마크·메뉴 즐겨찾기는 수정하지 않는다.

## Review Focus
- 즐겨찾기 가상 폴더에서 업로드 → 폴더 코드로 `__FAVORITES__`가 서버에 가면 안 됨(루트로 업로드).
- 이미 즐겨찾기인 파일 재등록/없는 파일 해제는 오류 없이 멱등.
- 삭제됐거나 다른 테넌트 파일은 즐겨찾기 등록 404, 목록에서 제외.
- 토글 실패 시 UI가 원래 상태로 복구되고 오류 안내.
- `favoriteOnly`일 때 `rootOnly`(폴더 미지정 시 루트만) 조건이 적용되면 안 됨.

### Task 1: DB 마이그레이션
**Files:** Create `db/migrations/20261223_1000_create_archive_file_favorite.sql`, `..._rollback.sql`; 사본 `backend/DATABASE/20261223/`, `docs/database/20261223/`(+변경 이력 md); Modify `docs/database/db-schema.md`.
- [ ] 테이블 `public.tb_archive_file_favorite(tenant_id bigint, user_id varchar(100), file_id bigint, created_at timestamp default now, PK(tenant_id,user_id,file_id))` + preflight(이미 존재 시 예외). 롤백 DROP.
- [ ] `scripts/apply-migration.sh <file>` 로 SHOW만 실행(적용 안 함).
- [ ] 커밋.

### Task 2: 백엔드
**Files:** Modify `ArchiveBoardFileSearchVO`(+`favoriteOnly:boolean`), `ArchiveBoardFileItemVO`(+`favorite:boolean`), `ArchiveBoard_SQL_postgresql.xml`, `ArchiveBoardDAO`, `ArchiveBoardService(+Impl)`, `ArchiveBoardApiController`; Tests: `ArchiveBoardServiceImplTest`, `ArchiveBoardTenantScopeMapperTest`, `ArchiveBoardApiControllerTest`.
**Interfaces:** Produces `ArchiveBoardService.setFileFavorite(Long boardFileId, boolean favorite, LoginVO user): boolean`; DAO `selectArchiveFileExists(Map):Long`, `insertArchiveFileFavorite(Map):int`, `deleteArchiveFileFavorite(Map):int`; `PUT /files/{boardFileId}/favorite` body `{"favorite":bool}` → `item:{favorite:bool}`.
- [ ] 실패 테스트: 서비스 — favoriteOnly면 params `favoriteOnly=true`,`rootOnly=false`,`userId` 포함; setFileFavorite(true)는 exists 확인 후 insert, 없으면 404, false는 delete(멱등). 매퍼 — 목록 SQL에 `tb_archive_file_favorite`와 `userId` 바인딩. 컨트롤러 — PUT 200.
- [ ] 구현: 목록 SELECT에 `EXISTS(...) AS favorite`, filter에 favoriteOnly 조건, insert는 `ON CONFLICT DO NOTHING`.
- [ ] `scripts/test-backend.sh 'ArchiveBoard*Test'` 통과 후 커밋.

### Task 3: 프론트엔드
**Files:** Modify `types/archive.types.ts`(+`favorite?:boolean`, `favoriteOnly` 필터 없이 sentinel 사용), `services/archiveBoardService.ts`(+`ARCHIVE_FAVORITES_FOLDER='__FAVORITES__'`, `setArchiveFileFavorite(id, favorite)`, fetch 시 sentinel→`favoriteOnly=true`), `components/ArchiveFolderTree.tsx`, `ArchiveFileGrid.tsx`, `ArchiveIconView.tsx`, `ArchiveBoardPage.tsx`; Tests: `frontend/tests/archive-board-service.test.ts`, `archive-page.test.tsx`.
- [ ] 실패 테스트: 서비스 — sentinel이면 `favoriteOnly=true`이고 `folderCode` 미전송; `setArchiveFileFavorite` PUT 경로/바디. 페이지 — 별 버튼 클릭 시 PUT 호출, 즐겨찾기 폴더에서 업로드는 folderCode 없음.
- [ ] 구현: 트리 최상단 "즐겨찾기" 항목, 그리드/아이콘 별 버튼(aria-label "즐겨찾기 추가/해제"), 페이지에서 낙관적 갱신·실패 복구·오류 알림, 즐겨찾기 해제 시 가상 폴더면 목록 재조회, 업로드/수정에서 sentinel 제외.
- [ ] `scripts/test-frontend.sh`(자료실 테스트)와 `scripts/build-frontend.sh` 통과 후 커밋.

### Task 4: 문서
- [ ] `docs/spec|plan|directions/20261223`, `docs/result/20261223/archive-file-favorite` 결과서, `PROGRESS.md` 갱신 후 커밋.
