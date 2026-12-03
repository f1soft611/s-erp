import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vitest';
import { z } from 'zod';

const configPath = fileURLToPath(
  new URL('../../../.mcp.json', import.meta.url),
);
const readonlyServerArgs = z.tuple([
  z.string().regex(/tools\/mcp-postgresql-readonly\/dist\/index\.js$/),
]);
const testWriteServerArgs = z.tuple([
  z
    .string()
    .regex(
      /tools[\\/]+mcp-postgresql-test-write[\\/]+dist[\\/]+index\.js$/,
    ),
]);
const primaryServerSchema = z
  .object({
    type: z.literal('stdio'),
    command: z.literal('node'),
    args: readonlyServerArgs,
  })
  .strict();
const tenantServerSchema = z
  .object({
    type: z.literal('stdio'),
    command: z.literal('node'),
    args: readonlyServerArgs,
    env: z
      .object({
        S_ERP_DB_NAME: z.string().regex(/^tenant_\d+$/),
      })
      .strict(),
  })
  .strict();
const testWriteServerSchema = z
  .object({
    type: z.literal('stdio'),
    command: z.literal('node'),
    args: testWriteServerArgs,
  })
  .strict();
const workspaceConfigSchema = z
  .object({
    mcpServers: z
      .object({
        's-erp-postgresql-readonly': primaryServerSchema,
        's-erp-postgresql-test-write': testWriteServerSchema,
      })
      .catchall(z.unknown())
      .strict(),
  })
  .strict();

describe('workspace MCP configuration', () => {
  test('registers the test-write server without changing read-only servers', async () => {
    const source = await readFile(configPath, 'utf8');
    const config = workspaceConfigSchema.parse(JSON.parse(source));
    const tenantEntries = Object.entries(config.mcpServers).filter(
      ([name]) => name.startsWith('s-erp-postgresql-readonly-tenant-'),
    );

    expect(Object.keys(config.mcpServers)).toHaveLength(3);
    expect(tenantEntries).toHaveLength(1);
    expect(tenantEntries[0][0]).toMatch(
      /^s-erp-postgresql-readonly-tenant-\d+$/,
    );
    expect(tenantServerSchema.parse(tenantEntries[0][1])).toMatchObject({
      type: 'stdio',
      command: 'node',
    });
    expect(config.mcpServers['s-erp-postgresql-test-write']).toMatchObject({
      type: 'stdio',
      command: 'node',
    });
    expect(config.mcpServers['s-erp-postgresql-test-write']).not.toHaveProperty(
      'env',
    );
  });
});
