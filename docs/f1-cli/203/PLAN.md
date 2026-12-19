# PLAN — 이슈 #203

- [x] 1. `README.md` "## 검증" 절을 프론트엔드/백엔드 하위 블록으로 구분한다.
- [x] 2. 프론트엔드 코드블록에 `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test`, `npm run ci:rules`를 추가하고 각 명령 용도를 주석 또는 표로 설명한다.
- [x] 3. `@f1soft/f1-grid` 워크스페이스가 `pre*` 훅으로 먼저 빌드된다는 안내를 추가한다.
- [x] 4. CI와의 관계(`test:ci`, `npm audit` 경고 전용)와 `docs/ci/ci-rules.md` 링크를 추가한다.
- [x] 5. 백엔드 `mvn test`와 Windows 테스트 오류 안내를 유지한다.
- [x] 6. 검증(읽기 전용 대조): 문서의 모든 스크립트 이름이 `frontend/package.json`의 scripts와 일치하는지, 링크 경로가 존재하는지 확인한다.
- [x] 7. 변경 파일이 `README.md` 하나뿐인지 확인한다(PLAN 체크박스 갱신 제외, 다른 파일은 수정하지 않음).
