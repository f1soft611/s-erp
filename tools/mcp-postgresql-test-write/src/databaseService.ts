import {
  isCursorQuery,
  validateIdentifier,
  validateWriteSql,
} from './sqlPolicy.js';

type QueryValue = string | number | boolean | null;

export interface DatabaseQueryResult {
  rows: Record<string, unknown>[];
  rowCount: number | null;
}

export interface Queryable {
  query(
    text: string,
    values?: QueryValue[],
  ): Promise<DatabaseQueryResult>;
}

export interface QueryConnection extends Queryable {
  release(error?: Error): void;
}

export interface QueryPool extends Queryable {
  connect(): Promise<QueryConnection>;
}

export interface StatementResult {
  rows: Record<string, unknown>[];
  rowCount: number | null;
  hasMore: boolean;
}

export function clampMaxRows(maxRows: number | undefined): number {
  if (!Number.isFinite(maxRows)) {
    return 100;
  }

  return Math.min(Math.max(Math.floor(maxRows ?? 100), 1), 1_000);
}

export class IsolatedDatabaseService {
  constructor(
    private readonly pool: QueryPool,
    private readonly statementTimeoutMs = 5_000,
  ) {
    if (
      !Number.isFinite(statementTimeoutMs) ||
      !Number.isInteger(statementTimeoutMs) ||
      statementTimeoutMs <= 0
    ) {
      throw new Error('statementTimeoutMs must be a finite positive integer');
    }
  }

  async listTables(
    schema = 'public',
    maxRows?: number,
  ): Promise<Record<string, unknown>[]> {
    validateIdentifier(schema);
    const result = await this.pool.query(
      `SELECT t.table_name,
              obj_description((quote_ident(t.table_schema) || '.' || quote_ident(t.table_name))::regclass, 'pg_class') AS table_comment
       FROM information_schema.tables t
       WHERE t.table_schema = $1
         AND t.table_type = 'BASE TABLE'
         AND t.table_schema NOT IN ('information_schema', 'pg_catalog')
         AND t.table_schema NOT LIKE 'pg_%'
       ORDER BY t.table_name
       LIMIT $2`,
      [schema, clampMaxRows(maxRows)],
    );

    return result.rows;
  }

  async describeTable(
    tableName: string,
    schema = 'public',
    maxRows?: number,
  ): Promise<Record<string, unknown>[]> {
    validateIdentifier(schema);
    validateIdentifier(tableName);
    const result = await this.pool.query(
      `SELECT column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = $2
       ORDER BY ordinal_position
       LIMIT $3`,
      [schema, tableName, clampMaxRows(maxRows)],
    );

    return result.rows;
  }

  async executeStatement(
    sql: string,
    maxRows?: number,
  ): Promise<StatementResult> {
    const statement = validateWriteSql(sql);
    const rowLimit = clampMaxRows(maxRows);
    const connection = await this.pool.connect();
    let transactionStarted = false;
    let connectionReleased = false;

    try {
      await connection.query('BEGIN');
      transactionStarted = true;
      await connection.query(
        `SET LOCAL statement_timeout = '${this.statementTimeoutMs}ms'`,
      );

      let rows: Record<string, unknown>[];
      let rowCount: number | null;
      let hasMore = false;
      if (isCursorQuery(statement)) {
        await connection.query(
          `DECLARE mcp_result_cursor NO SCROLL CURSOR FOR ${statement}`,
        );
        const result = await connection.query(
          `FETCH FORWARD ${rowLimit + 1} FROM mcp_result_cursor`,
        );
        hasMore = result.rows.length > rowLimit;
        rows = result.rows.slice(0, rowLimit);
        rowCount = rows.length;
        await connection.query('CLOSE mcp_result_cursor');
      } else {
        const result = await connection.query(statement);
        rows = [];
        rowCount = result.rowCount;
      }

      await connection.query('COMMIT');
      transactionStarted = false;

      return {
        rows,
        rowCount,
        hasMore,
      };
    } catch (error) {
      if (transactionStarted) {
        try {
          await connection.query('ROLLBACK');
          transactionStarted = false;
        } catch (rollbackError) {
          connection.release(
            rollbackError instanceof Error
              ? rollbackError
              : new Error('Transaction rollback failed'),
          );
          connectionReleased = true;
          throw rollbackError;
        }
      }

      throw error;
    } finally {
      if (!connectionReleased) {
        connection.release();
      }
    }
  }
}
