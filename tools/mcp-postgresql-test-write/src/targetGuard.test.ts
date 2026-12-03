import { describe, expect, it } from 'vitest';

import {
  TEST_DB_NAME,
  TEST_DB_USER,
} from './config.js';
import { assertSafeTarget, type TargetIdentity } from './targetGuard.js';

class FakeConnection {
  constructor(
    private readonly rows: TargetIdentity[],
    private readonly error?: Error,
  ) {}

  async query(text: string): Promise<{ rows: TargetIdentity[] }> {
    if (this.error) {
      throw this.error;
    }
    if (
      !text.includes('pg_auth_members') ||
      !text.includes('pg_database') ||
      !text.includes('pg_proc') ||
      !text.includes('pg_extension')
    ) {
      throw new Error('Expected complete target guard query');
    }
    return { rows: this.rows };
  }
}

const safeIdentity: TargetIdentity = {
  database_name: TEST_DB_NAME,
  role_name: TEST_DB_USER,
  session_role: TEST_DB_USER,
  server_address: '127.0.0.1',
  is_superuser: false,
  can_create_database: false,
  can_create_role: false,
  can_replicate: false,
  can_bypass_rls: false,
  has_role_membership: false,
  can_connect_elsewhere: false,
  has_non_default_extensions: false,
  can_execute_non_system_functions: false,
};

const unsafeIdentities: Array<[string, Partial<TargetIdentity>]> = [
  ['database name', { database_name: 'other_database' }],
  ['current role', { role_name: 'other_role' }],
  ['session role', { session_role: 'other_role' }],
  ['server address', { server_address: '192.0.2.1' }],
  ['superuser', { is_superuser: true }],
  ['database creation', { can_create_database: true }],
  ['role creation', { can_create_role: true }],
  ['replication', { can_replicate: true }],
  ['RLS bypass', { can_bypass_rls: true }],
  ['extra role membership', { has_role_membership: true }],
  ['other database CONNECT', { can_connect_elsewhere: true }],
  ['non-default extensions', { has_non_default_extensions: true }],
  [
    'executable non-system functions',
    { can_execute_non_system_functions: true },
  ],
];

describe('assertSafeTarget', () => {
  it('accepts only the isolated loopback database and restricted login role', async () => {
    await expect(
      assertSafeTarget(new FakeConnection([safeIdentity])),
    ).resolves.toBeUndefined();
  });

  it('accepts the loopback host returned by PostgreSQL address formatting', async () => {
    const connection = {
      async query(text: string): Promise<{ rows: TargetIdentity[] }> {
        return {
          rows: [{
            ...safeIdentity,
            server_address: text.includes('host(inet_server_addr())')
              ? '127.0.0.1'
              : '127.0.0.1/32',
          }],
        };
      },
    };

    await expect(assertSafeTarget(connection)).resolves.toBeUndefined();
  });

  it.each(unsafeIdentities)('rejects unsafe %s', async (_label, change) => {
    await expect(
      assertSafeTarget(new FakeConnection([{ ...safeIdentity, ...change }])),
    ).rejects.toThrow('Isolated test database target verification failed');
  });

  it('rejects incomplete results and database errors without exposing details', async () => {
    await expect(assertSafeTarget(new FakeConnection([]))).rejects.toThrow(
      'Isolated test database target verification failed',
    );
    await expect(
      assertSafeTarget(new FakeConnection([], new Error('sensitive detail'))),
    ).rejects.toThrow('Isolated test database target verification failed');
  });
});
