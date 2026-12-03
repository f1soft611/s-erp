# Isolated PostgreSQL Test-Write MCP Implementation Plan

> **For agentic workers:** Follow this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Do not connect to a database or read existing `.env` files.

**Goal:** Add a separate, fail-closed stdio MCP server that can write only to the explicitly isolated local test database.

**Architecture:** Keep the existing read-only package and its server registrations unchanged. Add an independent TypeScript package with dedicated environment settings, startup identity/role verification, a narrow SQL policy, and a separately registered MCP server.

**Tech Stack:** Node.js, TypeScript, PostgreSQL `pg`, `@modelcontextprotocol/sdk`, Zod, Vitest.

---

## File map

- Create `tools/mcp-postgresql-test-write/package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`: standalone package manifest, compiler/test settings, local-secret exclusion, and non-secret setup example.
- Create `tools/mcp-postgresql-test-write/src/config.ts`: fixed target constants and dedicated environment parsing.
- Create `tools/mcp-postgresql-test-write/src/targetGuard.ts`: startup SQL and fail-closed identity/role checks.
- Create `tools/mcp-postgresql-test-write/src/sqlPolicy.ts`: single-statement allowlist and prohibited command checks.
- Create `tools/mcp-postgresql-test-write/src/databaseService.ts`: catalog access and transactional statement execution with bounded server-side cursor reads.
- Create `tools/mcp-postgresql-test-write/src/index.ts`: stdio MCP registration; complete preflight before transport connect.
- Create focused `*.test.ts` files beside the package modules.
- Modify `.mcp.json`: add one separate server entry without changing existing entries.
- Modify `tools/mcp-postgresql-readonly/src/mcpConfig.test.ts`: assert the additional entry and unchanged existing read-only registrations.
- Add the matching `docs/directions/20261203`, `docs/plan/20261203`, `docs/spec/20261203`, and `docs/result/20261203/isolated-db-write-mcp/20261203_006_격리DB_쓰기MCP_구현_결과.md` documents.

### Task 1: Create isolated package and environment parser

**Files:** `tools/mcp-postgresql-test-write/package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `src/config.ts`, `src/config.test.ts`

- [x] Add package scripts `build: tsc` and `test: vitest run`; use the MCP SDK, `pg`, Zod, dotenv, TypeScript, Vitest, and Node/pg types already used by the existing package.
- [x] Add a test proving only `S_ERP_TEST_DB_PORT` and `S_ERP_TEST_DB_PASSWORD` configure the connection, with fixed host/database/user. Assert `S_ERP_DB_*` values have no effect and a supplied `S_ERP_TEST_DB_HOST` cannot override the fixed loopback host.
- [x] Verify missing password and non-integer/out-of-range port are rejected; verify valid port/password returns fixed target values.
- [x] Implement `loadEnvironmentFile` pointed only at this package's `.env`, with no fallback to process `S_ERP_DB_*`; omit actual secrets from `.env.example`.
- [x] Run `npm test -- src/config.test.ts` from `tools/mcp-postgresql-test-write`; confirm tests pass.

### Task 2: Add fail-closed database target guard

**Files:** `src/targetGuard.ts`, `src/targetGuard.test.ts`

- [x] Test an accepted identity tuple: expected database/user, `127.0.0.1`, all unsafe role flags false, no other role membership, and no CONNECT privilege to another connectable database.
- [x] Add rejection tests for each identity mismatch, each unsafe role flag, extra role membership, an accessible non-target database, non-default extensions, and executable non-system functions.
- [x] Query identity, role memberships, database privileges, installed extensions, and executable non-system function metadata; reject on query errors or incomplete results.
- [x] Expose one `assertSafeTarget(connection)` function that throws a generic non-secret error if any check fails.
- [x] Run `npm test -- src/targetGuard.test.ts`; confirm safe fixture passes and all unsafe fixtures fail.

### Task 3: Add single-statement SQL policy and database service

**Files:** `src/sqlPolicy.ts`, `src/sqlPolicy.test.ts`, `src/databaseService.ts`, `src/databaseService.test.ts`

- [x] Test allowed `SELECT`, `WITH ... SELECT`, non-returning `INSERT`, `UPDATE`, `DELETE`, `MERGE`, and DDL limited to tables, indexes, sequences, views, and schemas.
- [x] Test rejection of semicolons, comments, DML `RETURNING`, top-level DML in `WITH`, transaction/session controls, role/database/tablespace administration, file/network/backend-control functions, `COPY`, `CALL`, `DO`, and unsupported DDL such as functions/extensions.
- [x] Implement conservative validation: reject comments and semicolons, require the first SQL keyword/DDL object pair to match the allowlist, and reject prohibited control statements before forwarding SQL to `pg`.
- [x] Implement `listTables`, `describeTable`, and `executeStatement`; validate identifiers, use parameterized catalog queries, apply a 5-second statement timeout, and cap returned rows at 1,000.
- [x] Test that invalid SQL never reaches the mocked connection, SELECT results use `DECLARE`/bounded `FETCH`/`CLOSE`, and writes return affected-row counts.
- [x] Run `npm test -- src/sqlPolicy.test.ts src/databaseService.test.ts`; confirm tests pass.

### Task 4: Add MCP server entrypoint and workspace registration

**Files:** `src/index.ts`, `.mcp.json`, `tools/mcp-postgresql-readonly/src/mcpConfig.test.ts`

- [x] Register `list_tables`, `describe_table`, and `execute_statement` with strict Zod input schemas; return generic DB errors without SQL credentials or connection strings.
- [x] Connect to the fixed loopback endpoint, run `assertSafeTarget`, then connect the stdio transport; on any preflight error, close the pool and exit without exposing tools.
- [x] Add a `.mcp.json` stdio entry for `s-erp-postgresql-test-write` pointing to the new package `dist/index.js`; include no password and do not edit the existing server entries.
- [x] Extend the existing workspace config test to validate exactly three servers, the primary read-only entry, one tenant read-only entry matching the configured tenant-key pattern, and the test server path. Keep the tenant suffix data-driven rather than embedding a tenant identifier in the test.
- [x] Correct the existing workspace config test's stale hard-coded tenant-key expectation to validate the current config shape without changing either read-only server entry.
- [x] Run `npm test` and `npm run build` in the test-write package, then `npm test -- src/mcpConfig.test.ts` in `tools/mcp-postgresql-readonly`; expect all pass.

### Task 5: Record outcome and run final checks

**Files:** `docs/result/20261203/isolated-db-write-mcp/20261203_006_격리DB_쓰기MCP_구현_결과.md`

- [x] Record files/behavior added, test/build commands and results, chosen fixed target identifiers, and the requirement that a separate local DB/account be provisioned.
- [x] Explicitly state that no `.env` was read, no database was created or connected, and no writes/live isolation checks were performed.
- [x] Run `npm test` and `npm run build` in the new package and `npm test -- src/mcpConfig.test.ts` in the read-only package; run `git diff --check`.
- [x] Review the scoped diff before committing; keep unrelated workspace changes unstaged.
