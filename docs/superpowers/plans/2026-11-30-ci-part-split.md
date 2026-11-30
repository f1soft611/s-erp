# CI 파트별 분리 및 팀 규칙 자동 검사 Implementation Plan

> **주의(2026-11-30)**: 이 계획은 사용자 상세 지시서를 받기 전의 초안입니다. 구현은 AST 기반 러너, 규칙 ID 체계(API-001 등), `catalog.json`, 중앙 `exceptions.json`, GitHub 어노테이션으로 재설계되었고 Task 2~6의 세부(규칙 이름·인라인 예외 주석)는 더 이상 유효하지 않습니다. 최신 기준은 `docs/ci/ci-rules.md`와 `docs/spec/20261130/20261130_008_*` 입니다.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 팀 공통 규칙을 파트별 CI job으로 자동 검사하고, 이후 금지 라이브러리·대체 컴포넌트·신규 규칙을 설정/파일 추가만으로 넓힐 수 있게 한다.

**Architecture:** `frontend/scripts/ci-rules/`에 "규칙 1개 = 파일 1개" 러너를 둔다(Node 기본 모듈만 사용). 허용/금지 목록은 `rules.config.json`에서 관리해 정보가 확정될 때 JSON만 수정한다. `any` 등은 oxlint, 타입은 `tsc`, 동작 검증은 vitest·`mvn test`에 맡기고, GitHub Actions를 `rules-common / lint-types / build / test-frontend`와 백엔드 `backend-test` job으로 나눈다.

**Tech Stack:** Node 22 ESM(`.mjs`), vitest, oxlint 1.80, GitHub Actions, Maven.

**Spec:** `docs/superpowers/specs/2026-11-30-ci-part-split-design.md`

## Global Constraints

- 프론트 작업은 `frontend/`, 백엔드 CI는 `.github/workflows/`에만 변경한다. 앱 소스(`src/`)는 위반 수정 외에는 건드리지 않는다.
- 규칙 스크립트는 Node 기본 모듈만 사용한다(npm 의존성 추가 금지).
- 검사 대상은 `frontend/src/**/*.{ts,tsx}`이다.
- 규칙 예외 주석은 `// ci-rule-ignore: <규칙id> <사유>` 형식이며 사유가 없으면 그 자체가 위반이다.
- 위반 출력 형식은 `파일:줄 [규칙id] 메시지`, 위반이 1건이라도 있으면 종료 코드 1이다.
- 경로는 항상 `/` 구분의 `frontend` 기준 상대 경로로 다룬다(개발 환경은 Windows).
- 기존 `frontend-required` 체크 이름은 바꾸지 않는다.
- 사용자가 요청하지 않은 커밋은 만들지 않는다. 커밋 문구는 결과 문서에만 적는다(AGENTS.md).
- 문서·스크린샷 경로에는 한글 폴더를 쓰지 않는다. 문서 파일명은 `YYYYMMDD_NNN_제목_문서유형.md`.
- 응답과 문서는 한국어로 작성한다.

## Review Focus

1. 주석 안의 `fetch(`나 문자열 안의 `'http://...'`(`//` 포함)가 오탐/오검출을 일으키지 않아야 한다 → Task 2 `stripComments` 테스트.
2. `import { Dialog as X }`, `export { Dialog } from '@mui/material'`, 동적 `import('ag-grid-community')`처럼 형태가 다른 위반도 잡아야 한다 → Task 4, 5 테스트.
3. 사유 없는 `ci-rule-ignore`는 예외로 인정하지 않고 위반이 되어야 한다 → Task 2 테스트.
4. Windows 경로(`\`)로 읽어도 허용 폴더 판정이 같아야 한다 → Task 2 `collectFiles` 테스트.
5. 규칙 파일이 없거나 설정 키가 비어 있어도(정보 미확정) 러너가 죽지 않고 해당 규칙은 통과해야 한다 → Task 2, 5 테스트.

---

### Task 1: 날짜별 문서(008) 작성

AGENTS.md의 필수 실행 순서(작업지시서 → 계획서 → 사양서 → 구현)를 따른다.

**Files:**
- Create: `docs/directions/20261130/20261130_008_CI_파트별_규칙검사_분리_작업지시서.md`
- Create: `docs/plan/20261130/20261130_008_CI_파트별_규칙검사_분리_계획서.md`
- Create: `docs/spec/20261130/20261130_008_CI_파트별_규칙검사_분리_상세사양서.md`

**Interfaces:**
- Produces: 설계(`docs/superpowers/specs/2026-11-30-ci-part-split-design.md`)와 본 계획의 요약 문서. 기존 007번 문서의 형식(제목·섹션 순서)을 그대로 따른다.

- [ ] **Step 1: `docs/*/20261130/20261130_007_*` 세 문서를 읽고 섹션 구조를 파악한다.**
- [ ] **Step 2: 세 문서를 007과 같은 구조로 작성한다.** 내용은 설계 문서의 목표·1단계 범위·job 구성·`rules.config.json` 확장 방식·2단계(미확정) 항목으로 채운다. 사양서에는 규칙 id 4개(`no-direct-api-call`, `no-direct-mui-component`, `forbidden-imports`, `no-skip-message-on-network-error`), 위반 출력 형식, 예외 주석 형식을 쓴다.
- [ ] **Step 3: 확인** — `ls docs/*/20261130/*_008_*` 결과가 3개 파일이어야 한다.

---

### Task 2: 규칙 러너 코어

**Files:**
- Create: `frontend/scripts/ci-rules/lib/stripComments.mjs`
- Create: `frontend/scripts/ci-rules/run.mjs`
- Create: `frontend/scripts/ci-rules/rules.config.json` (초기값 `{}`)
- Modify: `frontend/package.json` (scripts에 `"ci:rules": "node scripts/ci-rules/run.mjs"` 추가)
- Test: `frontend/tests/ci-rules/runner.test.ts`

**Interfaces:**
- Produces (`lib/stripComments.mjs`):
  - `stripComments(text: string): string` — `//`, `/* */` 주석을 공백으로 치환하되 줄바꿈은 유지(줄 번호 보존). 문자열(`'` `"`)과 템플릿 리터럴 안의 `//`는 주석으로 보지 않는다.
  - `lineOf(text: string, index: number): number` — 1부터 시작하는 줄 번호.
- Produces (`run.mjs`):
  - 타입 `SourceFile = { path: string; text: string; code: string }` (`code`는 `stripComments(text)`).
  - 타입 `Rule = { id: string; description: string; check(file: SourceFile, options: object): Array<{ line: number; message: string }> }`.
  - 타입 `Violation = { rule: string; file: string; line: number; message: string }`.
  - `collectFiles(root: string): SourceFile[]` — `root/src` 아래 `.ts/.tsx`, 경로는 `src/...` 형태의 `/` 구분.
  - `loadRules(rulesDir: string): Promise<Rule[]>` — `rules/*.mjs`를 자동 로드(파일 이름순). 디렉터리가 없으면 `[]`.
  - `runRules(args: { files: SourceFile[]; rules: Rule[]; config: Record<string, object> }): Violation[]` — 규칙별 옵션은 `config[rule.id] ?? {}`. 위반 줄 또는 바로 윗줄에 `// ci-rule-ignore: <id> <사유>`가 있으면 제외. 사유가 비어 있으면 제외하지 않고 `[ci-rule-ignore] 예외 사유가 필요합니다` 위반을 추가한다.
  - CLI(`node run.mjs`): 위반을 `파일:줄 [규칙id] 메시지`로 출력, 있으면 `process.exit(1)`, 없으면 `✓ 규칙 N개, 파일 M개 통과` 출력.

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`runner.test.ts`, 위 모듈을 `../../scripts/ci-rules/...`에서 import).
  - `stripComments`: `'// fetch(x)\nconst a = 1'`에서 `fetch`가 사라지고 줄바꿈 수가 같다. `"const u = 'http://a.b' // c"`는 URL 문자열이 보존되고 `// c`만 사라진다. 템플릿 리터럴 `` `a//b` `` 보존. `/* x */`는 여러 줄에서도 줄 수 유지.
  - `runRules`: 항상 3번째 줄에 위반을 내는 가짜 규칙으로 (a) 위반 1건 `{rule, file, line:3}` 반환, (b) 윗줄에 `// ci-rule-ignore: fake 임시 이관` 있으면 0건, (c) 사유 없이 `// ci-rule-ignore: fake`이면 `ci-rule-ignore` 위반 포함, (d) `config`에 해당 키가 없어도 예외 없이 동작.
  - `collectFiles`: 임시 폴더에 `src/a/b.tsx`, `src/c.ts`, `src/d.css`를 만들면 앞 둘만 `src/a/b.tsx` 형태로 반환(파일명이 `a\b`가 아닌 `/` 구분).
  - `loadRules`: 존재하지 않는 폴더는 `[]`.
- [ ] **Step 2: 실패 확인** — Run: `cd frontend && npx vitest run tests/ci-rules/runner.test.ts` / Expected: FAIL (모듈 없음).
- [ ] **Step 3: 위 인터페이스대로 `stripComments.mjs`, `run.mjs`를 구현한다.** `stripComments`는 정규식이 아니라 문자 단위 상태 기계(코드/문자열/템플릿/라인주석/블록주석)로 만든다. CLI 진입은 `import.meta.url`이 `process.argv[1]`과 같을 때만 실행(테스트 import 시 실행되지 않게).
- [ ] **Step 4: `rules.config.json`을 `{}`로 만들고 `package.json`에 `ci:rules` 스크립트를 추가한다.**
- [ ] **Step 5: 통과 확인** — Run: `cd frontend && npx vitest run tests/ci-rules/runner.test.ts && npm run ci:rules` / Expected: 테스트 PASS, `✓ 규칙 0개, 파일 N개 통과`.

---

### Task 3: 규칙 `no-direct-api-call`

**Files:**
- Create: `frontend/scripts/ci-rules/rules/no-direct-api-call.mjs`
- Modify: `frontend/scripts/ci-rules/rules.config.json`
- Test: `frontend/tests/ci-rules/no-direct-api-call.test.ts`

**Interfaces:**
- Consumes: `Rule`, `SourceFile`, `lineOf`(Task 2).
- Produces: 규칙 id `no-direct-api-call`. 옵션 `{ allowedDirs: string[] }`. `file.path`가 `allowedDirs` 중 하나로 시작하면 검사하지 않는다. `file.code`에서 `\bfetch\s*\(`, `\baxios\b`, `\bXMLHttpRequest\b`를 찾아 위반으로 낸다. 메시지: `직접 API 호출 금지: shared/services의 API 모듈을 사용하세요`.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `src/pages/a/Page.tsx`의 `await fetch('/x')` → 위반 1건, `line`이 정확하다.
  - 같은 코드가 `src/shared/services/apiClient.ts`이고 `allowedDirs: ['src/shared/services/']`이면 0건.
  - 주석 속 `// fetch(x)`와 문자열 속 `'refetch('`는 0건(`\b` 때문에 `refetch(` 미검출).
  - `import axios from 'axios'`와 `new XMLHttpRequest()`는 위반.
  - `options`가 `{}`(allowedDirs 없음)이어도 예외 없이 동작.
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/ci-rules/no-direct-api-call.test.ts` / Expected: FAIL.
- [ ] **Step 3: 규칙을 구현한다.** 테스트는 `runRules`가 아니라 규칙의 `check`를 직접 호출한다.
- [ ] **Step 4: 설정 추가** — `rules.config.json`에 `"no-direct-api-call": { "allowedDirs": ["src/shared/services/"] }`.
- [ ] **Step 5: 통과 확인** — Run: `npx vitest run tests/ci-rules/no-direct-api-call.test.ts && npm run ci:rules` / Expected: PASS, 전체 통과(현재 위반 0건이어야 한다. 위반이 나오면 서비스 계층으로 옮기지 말고 사용자에게 보고).

---

### Task 4: 규칙 `no-direct-mui-component` (공통 컴포넌트 사용)

**Files:**
- Create: `frontend/scripts/ci-rules/rules/no-direct-mui-component.mjs`
- Modify: `frontend/scripts/ci-rules/rules.config.json`
- Test: `frontend/tests/ci-rules/no-direct-mui-component.test.ts`

**Interfaces:**
- Consumes: Task 2의 타입.
- Produces: 규칙 id `no-direct-mui-component`. 옵션 `{ replacements: Array<{ component: string; use: string; allowedFiles?: string[] }> }`. `@mui/material` 또는 `@mui/material/<component>`에서 `component`를 값으로 import하면 위반. 별칭(`Dialog as X`), 재export(`export { Dialog } from '@mui/material'`), `@mui/material/Dialog` 기본 import도 잡는다. `import type { ... }`는 제외. 메시지: `<component> 직접 사용 금지: <use>를 사용하세요`. 새 대체 컴포넌트는 설정에 항목만 추가하면 된다.

- [ ] **Step 1: 실패하는 테스트를 쓴다** (옵션 `replacements: [{ component: 'Dialog', use: 'CommonDialog', allowedFiles: ['src/shared/components/CommonDialog.tsx'] }]`).
  - `import { Box, Dialog } from '@mui/material';` → 1건, 메시지에 `CommonDialog`.
  - 여러 줄 import(`import {\n  Box,\n  Dialog,\n} from '@mui/material'`) → 1건, `line`은 `Dialog`가 있는 줄 또는 import 시작 줄(구현이 정한 쪽을 테스트에 고정).
  - `import { Dialog as MuiDialog } from '@mui/material'` → 1건. `import Dialog from '@mui/material/Dialog'` → 1건. `export { Dialog } from '@mui/material'` → 1건.
  - `import type { DialogProps } from '@mui/material/Dialog'` → 0건. `import { DialogTitle } from '@mui/material'` → 0건(이름이 정확히 `Dialog`일 때만).
  - `allowedFiles`에 포함된 경로에서는 0건. `replacements`가 없으면 0건.
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/ci-rules/no-direct-mui-component.test.ts` / Expected: FAIL.
- [ ] **Step 3: 규칙을 구현한다.** import/export 구문을 `from '<module>'`까지 포함해 문장 단위로 찾아 이름 목록을 파싱한다(`as` 앞의 원래 이름 기준).
- [ ] **Step 4: 설정 추가** — `"no-direct-mui-component": { "replacements": [ { "component": "Dialog", "use": "CommonDialog", "allowedFiles": ["src/shared/components/CommonDialog.tsx"] } ] }`.
- [ ] **Step 5: 통과 확인** — Run: `npx vitest run tests/ci-rules/no-direct-mui-component.test.ts && npm run ci:rules` / Expected: PASS. `CommonDialog.tsx` 자체가 `Dialog`를 값으로 import하면 허용 목록으로 통과해야 한다.

---

### Task 5: 규칙 `forbidden-imports` (금지 라이브러리·Grid)

**Files:**
- Create: `frontend/scripts/ci-rules/rules/forbidden-imports.mjs`
- Modify: `frontend/scripts/ci-rules/rules.config.json`
- Test: `frontend/tests/ci-rules/forbidden-imports.test.ts`

**Interfaces:**
- Consumes: Task 2의 타입.
- Produces: 규칙 id `forbidden-imports`. 옵션 `{ modules: Array<{ name: string; reason: string }>, allowedFiles?: string[] }`. `import ... from 'x'`, `import 'x'`, `export ... from 'x'`, `require('x')`, 동적 `import('x')`에서 모듈 이름이 `name`과 같거나 `name/`으로 시작하면 위반. 메시지: `금지 라이브러리 <name>: <reason>`.

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`modules: [{ name: 'ag-grid-community', reason: '공통 Grid(F1Grid)를 사용하세요' }, { name: '@mui/x-data-grid', reason: '...' }]`).
  - `import { AgGridReact } from 'ag-grid-community';` → 1건, 메시지에 reason.
  - `import 'ag-grid-community/styles/ag-grid.css';`(하위 경로) → 1건.
  - `const g = await import('ag-grid-community');` → 1건. `require('@mui/x-data-grid')` → 1건.
  - `import x from 'ag-grid-community-extras'` → 0건(접두 문자열이 같아도 `name/`이 아니면 제외).
  - 주석 속 import 문자열 → 0건. `modules`가 비어 있거나 없으면 0건.
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/ci-rules/forbidden-imports.test.ts` / Expected: FAIL.
- [ ] **Step 3: 규칙을 구현한다.**
- [ ] **Step 4: 초기 설정을 추가한다** — `modules`에 `@mui/x-data-grid`, `@mui/x-data-grid-pro`, `@mui/x-data-grid-premium`, `ag-grid-community`, `ag-grid-react`, `react-table`, `@tanstack/react-table`를 reason `공통 Grid(F1Grid) 외 Grid 라이브러리는 사용할 수 없습니다`로 등록한다. 이 목록은 현재 확인된 Grid 후보일 뿐이며 팀 확정 목록이 오면 JSON만 수정한다(Task 8 문서에 명시).
- [ ] **Step 5: 통과 확인** — Run: `npx vitest run tests/ci-rules/forbidden-imports.test.ts && npm run ci:rules` / Expected: PASS, 전체 통과.

---

### Task 6: 규칙 `no-skip-message-on-network-error` (기존 guard 이관)

기존 `tests/page-load-error-message-guard.test.ts`는 순수 패턴 검사이므로 규칙으로 옮긴다(`frontend/AGENTS.md` 해당 문구의 테스트 경로도 갱신).

**Files:**
- Create: `frontend/scripts/ci-rules/rules/no-skip-message-on-network-error.mjs`
- Test: `frontend/tests/ci-rules/no-skip-message-on-network-error.test.ts`
- Delete: `frontend/tests/page-load-error-message-guard.test.ts`
- Modify: `frontend/AGENTS.md` (`tests/page-load-error-message-guard.test.ts` 언급을 `npm run ci:rules`의 `no-skip-message-on-network-error` 규칙으로 변경. 이 파일은 이미 수정 중이므로 해당 문구 한 곳만 편집한다)

**Interfaces:**
- Consumes: Task 2의 타입, `lineOf`.
- Produces: 규칙 id `no-skip-message-on-network-error`. 기존 가드의 정규식 `/!\s*isApiNetworkError\s*\([^)]*\)\s*\)\s*set[A-Z]\w*\s*\(/`로 `file.code`를 검사하고 일치 위치의 줄 번호로 위반을 낸다. `src/pages/` 밖의 파일은 검사하지 않는다. 메시지: `서버 연결 실패라고 메시지 저장을 건너뛰지 마세요(상단 메시지 영역에 항상 표시)`.

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 기존 테스트가 잡던 형태(`if (!isApiNetworkError(cause)) setError(...)`)는 `src/pages/...`에서 1건, 올바른 형태(`setError(...)`만 호출)는 0건, `src/shared/...` 경로는 0건, 주석 속 동일 문자열은 0건.
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/ci-rules/no-skip-message-on-network-error.test.ts` / Expected: FAIL.
- [ ] **Step 3: 규칙을 구현한다.**
- [ ] **Step 4: 기존 guard 테스트를 삭제하고 `frontend/AGENTS.md`의 해당 문구를 갱신한다.**
- [ ] **Step 5: 통과 확인** — Run: `npx vitest run tests/ci-rules && npm run ci:rules` / Expected: PASS, 전체 통과(기존 가드와 같은 결과여야 한다).

---

### Task 7: oxlint 규칙 확장 (`any`, `ts-ignore`)

**Files:**
- Modify: `frontend/.oxlintrc.json`
- Modify: `frontend/src/pages/dashboard/components/dashboardPages.ts:7` (`ComponentType<any>`)

**Interfaces:**
- Produces: oxlint 오류 규칙 `typescript/no-explicit-any`, `typescript/ban-ts-comment`. 미사용 변수는 `tsconfig.app.json`의 `noUnusedLocals/Parameters`가 이미 담당하므로 중복 설정하지 않는다.

- [ ] **Step 1: 실패 확인** — `.oxlintrc.json`의 `rules`에 위 두 규칙을 `"error"`로 추가하고 Run: `cd frontend && npm run lint` / Expected: `dashboardPages.ts:7`에서 `no-explicit-any` 위반 1건. 규칙 이름이 oxlint 1.80에서 인식되지 않으면 `npx oxlint --rules`로 정확한 이름을 찾아 설정을 고친다.
- [ ] **Step 2: `dashboardPages.ts`의 `any`를 제거한다.** `ComponentType<any>`를 해당 컴포넌트들의 실제 props에 맞는 타입(예: `ComponentType<Record<string, never>>` 또는 공통 props 타입)으로 바꾸고, 바뀐 뒤 `npm run typecheck`가 통과해야 한다. 알맞은 타입을 정할 수 없으면 `unknown` 기반으로 시도하고, 그래도 안 되면 변경하지 말고 사용자에게 보고한다(`any`를 허용 목록에 숨기지 않는다).
- [ ] **Step 3: 통과 확인** — Run: `cd frontend && npm run lint && npm run typecheck` / Expected: 모두 성공(`oxlint-disable-next-line react/only-export-components` 1건은 `ban-ts-comment` 대상이 아니므로 유지).

---

### Task 8: GitHub Actions 분리 (프론트 + 백엔드)

**Files:**
- Modify: `.github/workflows/frontend-ci.yml`
- Create: `.github/workflows/backend-ci.yml`

**Interfaces:**
- Consumes: `npm run ci:rules`(Task 2), `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:ci`.
- Produces: 체크 이름 `frontend-rules-common`, `frontend-lint-types`, `frontend-build`, `frontend-test-frontend`, `backend-test`, 집계 `frontend-required`(이름 유지), `backend-required`.

- [ ] **Step 1: `frontend-ci.yml`의 matrix `include`를 다음으로 바꾼다.** `rules-common`→`npm run ci:rules`, `lint-types`→`npm run lint && npm run typecheck`, `build`→`npm run build`(이 스크립트가 `tsc -b`를 이미 포함), `test-frontend`→`npm run test:ci`. 나머지(SHA 고정 action, `frontend-required` 집계)는 그대로 둔다.
- [ ] **Step 2: `backend-ci.yml`을 만든다.** 트리거는 프론트와 같다(`pull_request`, `push` main/socra710, `workflow_dispatch`). job `backend-test`: `actions/checkout`, `actions/setup-java`(temurin 17, `cache: maven`), `working-directory: backend`에서 `mvn -B -ntp test`. 집계 job `backend-required`는 프론트와 같은 패턴. action SHA는 기존 워크플로의 고정 방식에 맞춰 `gh api repos/actions/setup-java/git/ref/tags/v4`로 조회해 고정한다. `permissions: contents: read`, `concurrency`, `timeout-minutes: 40`도 프론트와 맞춘다.
- [ ] **Step 3: 로컬에서 백엔드 테스트가 CI 환경에서도 돌 수 있는지 확인한다** — Run: `cd backend && mvn -B -ntp test` / Expected: 성공. 실패하거나 DB·환경변수 의존으로 CI에서 못 돌 것 같으면 `backend-ci.yml`을 만들지 말고 원인을 사용자에게 보고한다(실패하는 CI를 추가하지 않는다).
- [ ] **Step 4: 워크플로 문법 확인** — Run: `gh workflow list` 또는 `npx --yes @action-validator/cli .github/workflows/*.yml` / Expected: 오류 없음. 검사 도구를 쓸 수 없으면 YAML 들여쓰기를 직접 점검했다고 결과에 적는다.
- [ ] **Step 5: 브랜치 보호 영향 메모** — 체크 이름이 바뀌므로 저장소 설정의 필수 체크가 `frontend-lint/build/tests`를 직접 지정했다면 `frontend-required`, `backend-required`로 바꿔야 한다는 점을 결과 문서에 적는다(저장소 설정은 건드리지 않는다).

---

### Task 9: 규칙 문서와 결과 문서

**Files:**
- Create: `docs/ci/ci-rules.md`
- Modify: `frontend/AGENTS.md` (CI 규칙 검사 섹션 한 단락 추가)
- Create: `docs/result/20261130/ci-part-split/20261130_008_CI_파트별_규칙검사_분리_결과.md`

**Interfaces:**
- Produces: 팀이 규칙 정보를 나중에 채워 넣는 방법을 적은 문서.

- [ ] **Step 1: `docs/ci/ci-rules.md`를 쓴다.** 포함 내용: ① 팀 규칙 표 12개 항목과 각각의 검사 수단·현재 상태(자동/부분/미확정) ② 실행법 `cd frontend && npm run ci:rules` ③ 규칙 추가법(`rules/<id>.mjs` 추가 + 테스트) ④ `rules.config.json` 항목별 수정법(금지 라이브러리 `modules`, 대체 컴포넌트 `replacements`, 허용 폴더 `allowedDirs`) ⑤ 예외 주석 형식 ⑥ **미확정 정보 목록**: 금지 라이브러리 확정 목록, 대체 대상 공통 컴포넌트 목록, 명명·주석·디자인 토큰·권한·테넌트 규칙의 구체 기준 — 각 항목에 "확정되면 이 위치를 수정" 안내를 쓴다.
- [ ] **Step 2: `frontend/AGENTS.md`에 CI 규칙 검사 단락을 추가한다.** `npm run ci:rules` 실행 안내와 `docs/ci/ci-rules.md` 링크만 적는다.
- [ ] **Step 3: 전체 검증** — Run: `cd frontend && npm run ci:rules && npm run lint && npm run typecheck && npm run test:ci` / Expected: 모두 성공. 실패 시 출력 그대로 결과 문서에 적고 완료로 표시하지 않는다.
- [ ] **Step 4: 결과 문서를 쓴다.** 구현 범위, 검증 명령과 실제 출력 요약, 규칙별 위반 처리 내역(Task 7의 `any` 수정), 브랜치 보호 메모, 미확정 항목, 복사용 커밋 제목·내용(커밋은 만들지 않음). 스크린샷은 UI 변경이 없으므로 대신 `npm run ci:rules` 출력 텍스트를 같은 폴더에 `ci-rules-output.txt`로 저장한다.
