import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  TEST_DB_HOST,
  TEST_DB_NAME,
  TEST_DB_USER,
  loadEnvironmentFile,
  loadTestDatabaseConfig,
} from './config.js';

const validEnvironment = {
  S_ERP_TEST_DB_PORT: '5432',
  S_ERP_TEST_DB_PASSWORD: 'local-test-password',
};

describe('loadTestDatabaseConfig', () => {
  it('loads only dedicated variables from the package environment file', async () => {
    const directory = await mkdtemp(join(tmpdir(), 's-erp-test-db-mcp-'));
    const environmentFile = join(directory, '.env');
    const environment: Record<string, string | undefined> = {};

    try {
      await writeFile(
        environmentFile,
        [
          'S_ERP_TEST_DB_PORT=5432',
          'S_ERP_TEST_DB_PASSWORD=local-test-password',
          'S_ERP_DB_PASSWORD=legacy-password',
          'S_ERP_TEST_DB_HOST=remote.example.test',
        ].join('\n'),
        'utf8',
      );
      loadEnvironmentFile(environment, environmentFile);

      expect(environment).toEqual({
        S_ERP_TEST_DB_PORT: '5432',
        S_ERP_TEST_DB_PASSWORD: 'local-test-password',
      });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('uses the fixed loopback target and ignores all legacy connection values', () => {
    expect(
      loadTestDatabaseConfig({
        ...validEnvironment,
        S_ERP_DB_HOST: 'legacy-host',
        S_ERP_DB_PORT: '5433',
        S_ERP_DB_NAME: 'legacy-database',
        S_ERP_DB_USER: 'legacy-user',
        S_ERP_DB_PASSWORD: 'legacy-password',
        S_ERP_TEST_DB_HOST: 'remote.example.test',
      }),
    ).toEqual({
      host: TEST_DB_HOST,
      port: 5432,
      database: TEST_DB_NAME,
      user: TEST_DB_USER,
      password: 'local-test-password',
    });
  });

  it('requires the dedicated port and password without disclosing their values', () => {
    expect(() => loadTestDatabaseConfig({})).toThrow(
      'Missing required environment variables: S_ERP_TEST_DB_PORT, S_ERP_TEST_DB_PASSWORD',
    );
    expect(() =>
      loadTestDatabaseConfig({ S_ERP_TEST_DB_PORT: '5432' }),
    ).toThrow('S_ERP_TEST_DB_PASSWORD');
  });

  it.each(['abc', '0', '65536', '5432.5'])(
    'rejects invalid dedicated port %s',
    (port) => {
      expect(() =>
        loadTestDatabaseConfig({
          ...validEnvironment,
          S_ERP_TEST_DB_PORT: port,
        }),
      ).toThrow('Invalid S_ERP_TEST_DB_PORT');
    },
  );
});
