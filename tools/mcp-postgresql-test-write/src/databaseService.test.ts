import { describe, expect, it } from 'vitest';

import {
  IsolatedDatabaseService,
  type DatabaseQueryResult,
  type QueryConnection,
  type QueryPool,
} from './databaseService.js';

class FakeConnection implements QueryConnection {
  readonly calls: Array<{ text: string; values?: unknown[] }> = [];
  releaseCalls = 0;
  releaseError?: Error;

  constructor(
    private readonly statementResult: DatabaseQueryResult = {
      rows: [],
      rowCount: 0,
    },
    private readonly statementError?: Error,
    private readonly rollbackError?: Error,
  ) {}

  async query(
    text: string,
    values?: unknown[],
  ): Promise<DatabaseQueryResult> {
    this.calls.push({ text, values });
    if (
      (text.startsWith('FETCH FORWARD ') ||
        text === 'INSERT INTO sample (id) VALUES (1)') &&
      this.statementError
    ) {
      throw this.statementError;
    }
    if (text === 'ROLLBACK' && this.rollbackError) {
      throw this.rollbackError;
    }
    return text.startsWith('FETCH FORWARD ') ||
      text === 'INSERT INTO sample (id) VALUES (1)'
      ? this.statementResult
      : { rows: [], rowCount: 0 };
  }

  release(error?: Error): void {
    this.releaseCalls += 1;
    this.releaseError = error;
  }
}

class FakePool implements QueryPool {
  readonly calls: Array<{ text: string; values?: unknown[] }> = [];
  connectCalls = 0;

  constructor(
    readonly connection: FakeConnection,
    private readonly queryResult: DatabaseQueryResult = {
      rows: [],
      rowCount: 0,
    },
  ) {}

  async query(
    text: string,
    values?: unknown[],
  ): Promise<DatabaseQueryResult> {
    this.calls.push({ text, values });
    return this.queryResult;
  }

  async connect(): Promise<FakeConnection> {
    this.connectCalls += 1;
    return this.connection;
  }
}

describe('IsolatedDatabaseService', () => {
  it('lists tables with a validated schema and a bounded parameterized limit', async () => {
    const pool = new FakePool(
      new FakeConnection(),
      { rows: [{ table_name: 'sample' }], rowCount: 1 },
    );
    const service = new IsolatedDatabaseService(pool);

    await expect(service.listTables('public', 2_000)).resolves.toEqual([
      { table_name: 'sample' },
    ]);
    expect(pool.calls[0].values).toEqual(['public', 1_000]);
    expect(pool.calls[0].text).toContain('LIMIT $2');
  });

  it('describes columns with parameterized identifiers and a bounded limit', async () => {
    const pool = new FakePool(
      new FakeConnection(),
      { rows: [{ column_name: 'id' }], rowCount: 1 },
    );
    const service = new IsolatedDatabaseService(pool);

    await expect(
      service.describeTable('sample', 'public', 10),
    ).resolves.toEqual([{ column_name: 'id' }]);
    expect(pool.calls[0].values).toEqual(['public', 'sample', 10]);
    expect(pool.calls[0].text).toContain('LIMIT $3');
  });

  it('does not query metadata for an invalid identifier', async () => {
    const pool = new FakePool(new FakeConnection());
    const service = new IsolatedDatabaseService(pool);

    await expect(service.describeTable('sample;drop')).rejects.toThrow(
      'Invalid identifier',
    );
    expect(pool.calls).toHaveLength(0);
  });

  it('fetches at most the requested result rows using a server-side cursor', async () => {
    const connection = new FakeConnection(
      {
        rows: [{ id: 1 }, { id: 2 }],
        rowCount: 2,
      },
    );
    const pool = new FakePool(connection);
    const service = new IsolatedDatabaseService(pool, 5_000);

    await expect(
      service.executeStatement('SELECT id FROM sample', 1),
    ).resolves.toEqual({
      rows: [{ id: 1 }],
      rowCount: 1,
      hasMore: true,
    });
    expect(pool.connectCalls).toBe(1);
    expect(connection.calls.map(({ text }) => text)).toEqual([
      'BEGIN',
      "SET LOCAL statement_timeout = '5000ms'",
      'DECLARE mcp_result_cursor NO SCROLL CURSOR FOR SELECT id FROM sample',
      'FETCH FORWARD 2 FROM mcp_result_cursor',
      'CLOSE mcp_result_cursor',
      'COMMIT',
    ]);
    expect(connection.releaseCalls).toBe(1);
  });

  it('executes a non-returning write directly and preserves affected-row count', async () => {
    const connection = new FakeConnection({ rows: [], rowCount: 3 });
    const pool = new FakePool(connection);
    const service = new IsolatedDatabaseService(pool);

    await expect(
      service.executeStatement('INSERT INTO sample (id) VALUES (1)'),
    ).resolves.toEqual({
      rows: [],
      rowCount: 3,
      hasMore: false,
    });
    expect(connection.calls.map(({ text }) => text)).toEqual([
      'BEGIN',
      "SET LOCAL statement_timeout = '5000ms'",
      'INSERT INTO sample (id) VALUES (1)',
      'COMMIT',
    ]);
  });

  it('rejects invalid SQL before acquiring a connection', async () => {
    const pool = new FakePool(new FakeConnection());
    const service = new IsolatedDatabaseService(pool);

    await expect(
      service.executeStatement('SELECT 1; DELETE FROM sample'),
    ).rejects.toThrow('Test database SQL policy violation');
    expect(pool.connectCalls).toBe(0);
  });

  it('rolls back a failed statement and releases its connection', async () => {
    const connection = new FakeConnection(
      { rows: [], rowCount: 0 },
      new Error('database query failed'),
    );
    const pool = new FakePool(connection);
    const service = new IsolatedDatabaseService(pool);

    await expect(
      service.executeStatement('SELECT id FROM sample'),
    ).rejects.toThrow('database query failed');
    expect(connection.calls.map(({ text }) => text)).toEqual([
      'BEGIN',
      "SET LOCAL statement_timeout = '5000ms'",
      'DECLARE mcp_result_cursor NO SCROLL CURSOR FOR SELECT id FROM sample',
      'FETCH FORWARD 101 FROM mcp_result_cursor',
      'ROLLBACK',
    ]);
    expect(connection.releaseCalls).toBe(1);
  });

  it('discards the connection if rollback fails', async () => {
    const connection = new FakeConnection(
      { rows: [], rowCount: 0 },
      new Error('database query failed'),
      new Error('rollback failed'),
    );
    const pool = new FakePool(connection);
    const service = new IsolatedDatabaseService(pool);

    await expect(
      service.executeStatement('SELECT id FROM sample'),
    ).rejects.toThrow('rollback failed');
    expect(connection.releaseCalls).toBe(1);
    expect(connection.releaseError).toEqual(new Error('rollback failed'));
  });
});
