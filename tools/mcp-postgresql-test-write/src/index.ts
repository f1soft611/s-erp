import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { Pool } from 'pg';
import { z } from 'zod';

import {
  loadEnvironmentFile,
  loadTestDatabaseConfig,
} from './config.js';
import { IsolatedDatabaseService } from './databaseService.js';
import { assertSafeTarget } from './targetGuard.js';

const STATEMENT_TIMEOUT_MS = 5_000;

function textResult(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
  };
}

function toolError(error: unknown) {
  const safeMessage =
    error instanceof Error &&
    (error.message === 'Invalid identifier' ||
      error.message === 'Test database SQL policy violation')
      ? error.message
      : 'Database request failed';

  return {
    ...textResult({ error: safeMessage }),
    isError: true,
  };
}

export async function startServer(): Promise<void> {
  loadEnvironmentFile();
  const config = loadTestDatabaseConfig();
  const pool = new Pool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: false,
    max: 2,
    connectionTimeoutMillis: STATEMENT_TIMEOUT_MS,
    statement_timeout: STATEMENT_TIMEOUT_MS,
  });

  try {
    const connection = await pool.connect();
    try {
      await assertSafeTarget(connection);
    } finally {
      connection.release();
    }

    const database = new IsolatedDatabaseService(pool, STATEMENT_TIMEOUT_MS);
    const server = new McpServer({
      name: 's-erp-postgresql-test-write',
      version: '0.1.0',
    });

    server.registerTool(
      'list_tables',
      {
        description: 'List regular tables in the isolated test database.',
        inputSchema: z
          .object({
            schema: z.string().optional().default('public'),
            maxRows: z.number().int().min(1).max(1_000).optional().default(100),
          })
          .strict(),
      },
      async ({ schema, maxRows }) => {
        try {
          return textResult(await database.listTables(schema, maxRows));
        } catch (error) {
          return toolError(error);
        }
      },
    );

    server.registerTool(
      'describe_table',
      {
        description: 'Describe a table in the isolated test database.',
        inputSchema: z
          .object({
            tableName: z.string().min(1),
            schema: z.string().optional().default('public'),
            maxRows: z.number().int().min(1).max(1_000).optional().default(100),
          })
          .strict(),
      },
      async ({ tableName, schema, maxRows }) => {
        try {
          return textResult(
            await database.describeTable(tableName, schema, maxRows),
          );
        } catch (error) {
          return toolError(error);
        }
      },
    );

    server.registerTool(
      'execute_statement',
      {
        description:
          'Execute one supported SQL statement in the isolated test database.',
        inputSchema: z
          .object({
            sql: z.string().min(1),
            maxRows: z.number().int().min(1).max(1_000).optional().default(100),
          })
          .strict(),
      },
      async ({ sql, maxRows }) => {
        try {
          return textResult(
            await database.executeStatement(sql, maxRows),
          );
        } catch (error) {
          return toolError(error);
        }
      },
    );

    await server.connect(new StdioServerTransport());
    process.stdin.once('close', () => {
      void pool.end().catch(() => {
        process.stderr.write('MCP database pool shutdown failed\n');
      });
    });
  } catch (error) {
    await pool.end();
    throw error;
  }
}

startServer().catch((error: unknown) => {
  const message =
    error instanceof Error &&
    error.message.startsWith('Missing required environment variables:')
      ? error.message
      : 'MCP server startup failed';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
