# Isolated PostgreSQL Test-Write MCP Design

## Goal

Add a dedicated stdio MCP server for writes to one local test database without
changing or reusing the existing business-database read-only servers.

## Design

- Implement the server in a separate `tools/mcp-postgresql-test-write` package.
- Register a separate workspace server in `.mcp.json`.
- Use only `S_ERP_TEST_DB_*` settings from a package-local ignored environment
  file. Do not load or fall back to the existing read-only package's `.env` or
  `S_ERP_DB_*` variables.
- Fix the allowed target to `127.0.0.1`, database `s_erp_mcp_test`, and role
  `s_erp_mcp_test_writer`; require a separately provisioned password.
- On startup, verify the connected database, session user, server address, and
  role flags. Do not expose tools if the identity is unexpected or the role has
  superuser, role/database creation, replication, or bypass-RLS privileges;
  reject extra role memberships, CONNECT privileges to any other database,
  non-default extensions, and executable non-system functions.
- Expose catalog inspection and one-statement query execution. Stream
  `SELECT`/`WITH ... SELECT` results through a bounded server-side cursor;
  reject direct DML `RETURNING`, multiple statements, unsafe built-in functions,
  and connection/role administration. The database account remains the primary
  permission boundary; SQL checks are defense in depth.
- Keep provisioning, live connection checks, and data changes out of this
  change. Without the local database and dedicated account, runtime startup
  must fail closed.

## Validation

- Unit tests cover configuration isolation, target identity checks, unsafe role
  flags, and SQL statement restrictions.
- Workspace-config tests prove the new server is separate and existing
  read-only registrations are unchanged.
- Run the package tests and TypeScript build. Do not connect to any database.

## Assumptions and limits

The local database and role names above are new defaults for the isolated test
environment, not claims that those resources already exist. The MCP server
configuration must not be used until an operator provisions and independently
verifies that database and role. No database credential is included in source,
workspace configuration, test output, or documentation.
