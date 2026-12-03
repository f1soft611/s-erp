import { config as loadDotenv } from 'dotenv';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TEST_DB_HOST = '127.0.0.1';
export const TEST_DB_NAME = 's_erp_mcp_test';
export const TEST_DB_USER = 's_erp_mcp_test_writer';

export interface TestDatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

type Environment = Record<string, string | undefined>;

const REQUIRED_VARIABLES = [
  'S_ERP_TEST_DB_PORT',
  'S_ERP_TEST_DB_PASSWORD',
] as const;

export function loadEnvironmentFile(
  environment: Environment = process.env,
  envFilePath = resolve(fileURLToPath(new URL('../.env', import.meta.url))),
): void {
  const parsed = loadDotenv({
    path: envFilePath,
    processEnv: {} as Record<string, string>,
    quiet: true,
  });
  const errorCode = (parsed.error as NodeJS.ErrnoException | undefined)?.code;

  if (parsed.error && errorCode !== 'ENOENT') {
    throw new Error('Unable to load isolated test database environment file');
  }

  for (const name of REQUIRED_VARIABLES) {
    const value = parsed.parsed?.[name]?.trim();
    if (!environment[name]?.trim() && value) {
      environment[name] = value;
    }
  }
}

export function loadTestDatabaseConfig(
  environment: Environment = process.env,
): TestDatabaseConfig {
  const missing = REQUIRED_VARIABLES.filter(
    (name) => !environment[name]?.trim(),
  );
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  const port = Number(environment.S_ERP_TEST_DB_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('Invalid S_ERP_TEST_DB_PORT');
  }

  const password = environment.S_ERP_TEST_DB_PASSWORD;
  if (!password?.trim()) {
    throw new Error(
      'Missing required environment variables: S_ERP_TEST_DB_PASSWORD',
    );
  }

  return {
    host: TEST_DB_HOST,
    port,
    database: TEST_DB_NAME,
    user: TEST_DB_USER,
    password,
  };
}
