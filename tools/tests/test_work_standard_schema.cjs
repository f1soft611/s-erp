const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '../..');
const docs = path.join(root, 'docs', 'database', '20261203');
const backend = path.join(root, 'backend', 'DATABASE', '20261203');
const names = ['create_work_standard_schema.sql', 'seed_work_standard_common_codes.sql',
  'change_work_standard_schema.md', 'rollback.sql'].map((name) => `20261203_004_${name}`);
const read = (file) => fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
const sql = () => read(path.join(docs, names[0]));
const tables = {
  hd: {
    work_standard_id: 'BIGSERIAL PRIMARY KEY', material_id: 'BIGINT NOT NULL',
    revision: 'SMALLINT NOT NULL DEFAULT 1 CHECK \\(revision = 1\\)',
    item_kind: "VARCHAR\\(10\\) NOT NULL CHECK \\(item_kind IN \\('group', 'child', 'single'\\)\\)",
    group_material_id: 'BIGINT', group_revision: 'SMALLINT', material_type_code: 'VARCHAR\\(100\\)',
    change_type_code: 'VARCHAR\\(100\\) NOT NULL', management_no: 'TEXT NOT NULL',
    apply_start_dt: 'DATE NOT NULL', apply_end_dt: 'DATE', established_dt: 'DATE', revised_dt: 'DATE',
    production_manager_id: 'BIGINT', researcher_id: 'BIGINT', sales_manager_id: 'BIGINT',
  },
  process_dt: {
    process_detail_id: 'BIGSERIAL PRIMARY KEY', process_map_id: 'BIGINT NOT NULL',
    input_materials: "TEXT NOT NULL DEFAULT ''", description: 'TEXT NOT NULL',
    important: 'BOOLEAN NOT NULL DEFAULT FALSE',
    ...Object.fromEntries(['place', 'equipment', 'container', 'method', 'filter_tool', 'filter_unit', 'item_name', 'box', 'remark'].map((x) => [x, "TEXT NOT NULL DEFAULT ''"])),
    ...Object.fromEntries(['temp_from', 'temp_to', 'temp_tol', 'duration_from', 'duration_to', 'duration_tol', 'rpm_from', 'rpm_to', 'rpm_tol', 'filter_value', 'qty', 'area', 'work_minutes'].map((x) => [x, 'NUMERIC NOT NULL DEFAULT 0'])),
  },
  formula_dt: {
    formula_detail_id: 'BIGSERIAL PRIMARY KEY', material_id: 'BIGINT NOT NULL',
    process_name: "TEXT NOT NULL DEFAULT ''", unit: 'TEXT NOT NULL',
    input_qty: 'NUMERIC NOT NULL CHECK \\(input_qty > 0\\)', ratio: 'NUMERIC NOT NULL DEFAULT 0',
    lot_input: 'BOOLEAN NOT NULL DEFAULT FALSE', substitute: "TEXT NOT NULL DEFAULT ''", remark: "TEXT NOT NULL DEFAULT ''",
  },
  sub_material_dt: {
    sub_material_detail_id: 'BIGSERIAL PRIMARY KEY', material_id: 'BIGINT NOT NULL',
    required_qty: 'NUMERIC NOT NULL CHECK \\(required_qty > 0\\)', consume_process: "TEXT NOT NULL DEFAULT ''",
    bom_type: "TEXT NOT NULL DEFAULT ''", valid_from: 'DATE', valid_to: 'DATE',
  },
  set_product_dt: {
    set_product_detail_id: 'BIGSERIAL PRIMARY KEY', material_id: 'BIGINT NOT NULL',
    qty: 'NUMERIC NOT NULL CHECK \\(qty > 0\\)', remark: "TEXT NOT NULL DEFAULT ''",
  },
};
const shared = {
  tenant_id: 'BIGINT NOT NULL', created_at: 'TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP',
  created_by: 'BIGINT NOT NULL', updated_at: 'TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP',
  updated_by: 'BIGINT NOT NULL',
};

test('all migration, seed, change record and rollback copies exist and match byte-for-byte', () => {
  for (const name of names) {
    assert.ok(fs.existsSync(path.join(docs, name)), `Missing ${name}`);
    assert.ok(fs.existsSync(path.join(backend, name)), `Missing backend ${name}`);
    assert.deepEqual(fs.readFileSync(path.join(docs, name)), fs.readFileSync(path.join(backend, name)), name);
  }
});

test('all five tables have the specified columns, constraints and foreign keys', () => {
  const migration = sql();
  assert.ok(migration, 'Missing schema SQL');
  for (const [suffix, columns] of Object.entries(tables)) {
    const table = `tb_co_work_standard_${suffix}`;
    const match = migration.match(new RegExp(`CREATE TABLE\\s+(?:IF NOT EXISTS\\s+)?(?:public\\.)?${table}\\s*\\(([\\s\\S]*?)\\n\\);`, 'i'));
    assert.ok(match, `Missing ${table}`);
    const body = match[1];
    const expected = {...columns, ...shared, ...(suffix === 'hd' ? {} : {work_standard_id: 'BIGINT NOT NULL', sort_seq: 'INTEGER NOT NULL'})};
    for (const [column, definition] of Object.entries(expected)) {
      assert.match(body, new RegExp(`\\b${column}\\s+${definition}(?=\\s|,|$)`, 'i'), `${table}.${column}`);
    }
    assert.match(body, suffix === 'hd' ? /UNIQUE\s*\(\s*tenant_id\s*,\s*material_id\s*\)/i : /UNIQUE\s*\(\s*tenant_id\s*,\s*work_standard_id\s*,\s*sort_seq\s*\)/i);
    if (suffix !== 'hd') {
      assert.match(migration, new RegExp(`CREATE INDEX\\s+(?:IF NOT EXISTS\\s+)?\\w+\\s+ON\\s+(?:public\\.)?${table}\\s*\\(\\s*tenant_id\\s*,\\s*work_standard_id\\s*\\)`, 'i'));
    }
  }
  assert.doesNotMatch(migration, /ON DELETE CASCADE/i);
});

test('all document references are tenant-safe at the database boundary', () => {
  const migration = sql();
  assert.doesNotMatch(migration, /CREATE\s+(?:TABLE|(?:UNIQUE\s+)?INDEX)\s+IF\s+NOT\s+EXISTS/i);
  for (const suffix of Object.keys(tables)) {
    const table = `tb_co_work_standard_${suffix}`;
    const match = migration.match(new RegExp(`CREATE TABLE\\s+(?:IF NOT EXISTS\\s+)?(?:public\\.)?${table}\\s*\\(([\\s\\S]*?)\\n\\);`, 'i'));
    assert.ok(match, `Missing ${table}`);
    assert.match(match[1], /FOREIGN KEY\s*\(\s*tenant_id\s*\)\s*REFERENCES\s+(?:public\.)?tb_tenant\s*\(\s*tenant_id\s*\)/i, `${table} tenant FK`);
    if (suffix === 'hd') {
      assert.match(match[1], /UNIQUE\s*\(\s*work_standard_id\s*,\s*tenant_id\s*\)/i, 'header composite key');
      assert.match(match[1], /FOREIGN KEY\s*\(\s*material_id\s*,\s*tenant_id\s*\)\s*REFERENCES\s+(?:public\.)?tb_material_info\s*\(\s*material_id\s*,\s*tenant_id\s*\)/i);
      assert.match(match[1], /FOREIGN KEY\s*\(\s*group_material_id\s*,\s*tenant_id\s*\)\s*REFERENCES\s+(?:public\.)?tb_material_info\s*\(\s*material_id\s*,\s*tenant_id\s*\)/i);
      for (const col of ['production_manager_id', 'researcher_id', 'sales_manager_id']) {
        assert.match(match[1], new RegExp(`FOREIGN KEY\\s*\\(\\s*${col}\\s*,\\s*tenant_id\\s*\\)\\s*REFERENCES\\s+(?:public\\.)?tb_user\\s*\\(\\s*user_id\\s*,\\s*tenant_id\\s*\\)`, 'i'), `${col} tenant FK`);
      }
    } else {
      assert.doesNotMatch(match[1], /UNIQUE\s*\(\s*(?:work_standard_id\s*,\s*tenant_id|tenant_id\s*,\s*work_standard_id)\s*\)/i, `${table} must allow multiple rows`);
      assert.match(match[1], /FOREIGN KEY\s*\(\s*work_standard_id\s*,\s*tenant_id\s*\)\s*REFERENCES\s+(?:public\.)?tb_co_work_standard_hd\s*\(\s*work_standard_id\s*,\s*tenant_id\s*\)/i, `${table} header FK`);
      if (suffix === 'process_dt') {
        assert.match(match[1], /FOREIGN KEY\s*\(\s*process_map_id\s*,\s*tenant_id\s*\)\s*REFERENCES\s+(?:public\.)?tb_process_group_process\s*\(\s*map_id\s*,\s*tenant_id\s*\)/i);
      } else {
        assert.match(match[1], /FOREIGN KEY\s*\(\s*material_id\s*,\s*tenant_id\s*\)\s*REFERENCES\s+(?:public\.)?tb_material_info\s*\(\s*material_id\s*,\s*tenant_id\s*\)/i);
      }
    }
  }
  assert.match(migration, /CREATE UNIQUE INDEX\s+\w+\s+ON (?:public\.)?tb_user\s*\(\s*user_id\s*,\s*tenant_id\s*\)/i);
  assert.match(migration, /CREATE UNIQUE INDEX\s+\w+\s+ON (?:public\.)?tb_process_group_process\s*\(\s*map_id\s*,\s*tenant_id\s*\)/i);
});

test('seed uses the requested tenant and four exact code/label pairs idempotently', () => {
  const seed = read(path.join(docs, names[1]));
  assert.ok(seed, 'Missing seed SQL');
  for (const [code, label, order] of [['NEW', '신규등록', 10], ['QUALITY_ANALYSIS_SPEC_CHANGE', '품질분석규격변경', 20], ['FORMULA_CHANGE', '배합변경', 30], ['PROCESS_CHANGE', '공정변경', 40]]) {
    assert.match(seed, new RegExp(`'${code}'\\s*,\\s*'${label}'\\s*,\\s*(?:NULL::varchar\\s*,\\s*)?${order}`, 'i'));
  }
  assert.match(seed, /'WORK_STANDARD_CHANGE_TYPE'/);
  assert.match(seed, /:'target_tenant_id'::bigint/);
  assert.match(seed, /g\.tenant_id\s*=\s*:'target_tenant_id'::bigint/i);
  assert.match(seed, /ON CONFLICT\s*\(tenant_id,\s*group_code\)\s*DO NOTHING/i);
  assert.match(seed, /ON CONFLICT\s*\(group_id,\s*item_code\)\s*DO NOTHING/i);
  assert.match(seed, /LOCK TABLE public\.tb_common_code_group/i);
  assert.match(seed, /SELECT\s+tenant_id\s+FROM public\.tb_tenant[\s\S]*use_at\s*=\s*'Y'/i);
  assert.match(seed, /parent_group_id\s+IS\s+NULL/i);
  assert.match(seed, /g\.use_at\s*=\s*'Y'/i);
  assert.match(seed, /item\.item_nm\s+IS DISTINCT FROM\s+seed\.item_nm/i);
  assert.match(seed, /item\.tenant_id\s*<>\s*grp\.tenant_id/i);
  assert.match(seed, /item\.use_at\s*<>\s*'Y'/i);
  assert.match(seed, /item\.sort_order\s*<>\s*seed\.sort_order/i);
  assert.match(seed, /Existing WORK_STANDARD_CHANGE_TYPE items conflict/i);
  const itemConflictGuard = seed.match(/DO \$guard\$[\s\S]*?Existing WORK_STANDARD_CHANGE_TYPE items conflict[\s\S]*?\$guard\$;/i)?.[0];
  assert.ok(itemConflictGuard, 'Missing the existing-item conflict guard');
  assert.match(itemConflictGuard, /item\.group_id\s*=\s*grp\.common_code_group_id[\s\S]*item\.item_code\s*=\s*seed\.item_code/i);
  assert.match(itemConflictGuard, /WHERE item\.tenant_id\s*<>\s*grp\.tenant_id\s+OR item\.item_nm\s+IS DISTINCT FROM\s+seed\.item_nm\s+OR item\.use_at\s*<>\s*'Y'\s+OR item\.sort_order\s*<>\s*seed\.sort_order/i);
  assert.doesNotMatch(itemConflictGuard, /AND item\.tenant_id\s*=\s*grp\.tenant_id/i);
  assert.doesNotMatch(seed, /'ITEM_TYPE'|'MATERIAL_TYPE'|\bUPDATE\b|\bDELETE\s+FROM\b|\bDROP\s+(?:TABLE|SCHEMA|DATABASE)\b/i);
});

test('rollback is tenant scoped, avoids unrelated codes, and drops details before header', () => {
  const rollback = read(path.join(docs, names[3]));
  assert.ok(rollback, 'Missing rollback SQL');
  const drops = [...rollback.matchAll(/DROP TABLE(?: IF EXISTS)?\s+(?:public\.)?(tb_co_work_standard_\w+)/gi)].map((m) => m[1]);
  assert.equal(drops.length, 5);
  assert.equal(new Set(drops).size, 5);
  assert.equal(drops.at(-1), 'tb_co_work_standard_hd');
  for (const suffix of Object.keys(tables)) assert.ok(drops.includes(`tb_co_work_standard_${suffix}`));
  assert.match(rollback, /:'target_tenant_id'::bigint/);
  assert.match(rollback, /'WORK_STANDARD_CHANGE_TYPE'/);
  assert.match(rollback, /NOT EXISTS/i);
  for (const flag of ['new', 'quality', 'formula', 'process', 'group']) {
    assert.match(rollback, new RegExp(`:'rollback_${flag}'::boolean`));
  }
  assert.match(rollback, /\\if :rollback_created_tables/);
  assert.match(rollback, /\\if :rollback_created_user_tenant_unique/);
  assert.match(rollback, /DROP INDEX IF EXISTS (?:public\.)?\w+user\w+tenant\w+unique/i);
  assert.match(rollback, /\\if :rollback_created_process_map_tenant_unique/);
  assert.match(rollback, /DROP INDEX IF EXISTS (?:public\.)?\w+process\w+map\w+tenant\w+unique/i);
  assert.doesNotMatch(rollback, /\bCASCADE\b/i);
});

test('schema inventory and change record document all five tables and rollback', () => {
  const history = read(path.join(docs, names[2]));
  const inventory = read(path.join(root, 'docs', 'database', 'db-schema.md'));
  for (const suffix of Object.keys(tables)) {
    assert.ok(history.includes(`tb_co_work_standard_${suffix}`));
    assert.ok(inventory.includes(`tb_co_work_standard_${suffix}`));
  }
  assert.match(history, /2026-12-03/);
  assert.match(history, /영향/);
  assert.match(history, /롤백/);
  assert.match(history, /tb_user/);
  assert.match(history, /tb_process_group_process/);
  assert.match(inventory, /tenant_id bigint NOT NULL.*tb_tenant/);
  assert.match(inventory, /UNIQUE\s*\(\s*work_standard_id\s*,\s*tenant_id\s*\)/i);
  assert.match(inventory, /tb_material_info\s*\(\s*material_id\s*,\s*tenant_id\s*\)/i);
  assert.match(inventory, /tb_user\s*\(\s*user_id\s*,\s*tenant_id\s*\)/i);
  assert.match(inventory, /tb_process_group_process\s*\(\s*map_id\s*,\s*tenant_id\s*\)/i);
});

test('work standard history code is seeded for existing tenant groups without changing conflicts', () => {
  const seed = read(path.join(docs, names[1]));
  const rollback = read(path.join(docs, names[3]));
  assert.match(seed, /'WORK_STANDARD'\s*,\s*'작업표준서'\s*,\s*140/);
  assert.match(seed, /'CHANGE_DOC_TYPE'/);
  assert.match(seed, /history-code-seed:20261203-004/);
  assert.match(seed, /Existing CHANGE_DOC_TYPE WORK_STANDARD item conflicts/i);
  assert.match(seed, /ON CONFLICT\s*\(group_id,\s*item_code\)\s*DO NOTHING/i);
  assert.match(rollback, /'CHANGE_DOC_TYPE'/);
  assert.match(rollback, /history-code-seed:20261203-004/);
  assert.match(rollback, /'WORK_STANDARD'/);
});

test('history hierarchy requires each tenant COMMON parent and writes its resolved item id', () => {
  const seed = read(path.join(docs, names[1]));
  const guard = seed.match(/DO \$history_hierarchy_guard\$([\s\S]*?)\$history_hierarchy_guard\$;/i)?.[1] || '';
  assert.ok(guard, 'Missing history hierarchy prerequisite guard');
  for (const [pattern, description] of [
    [/FROM\s+public\.tb_tenant\s+\w+/i, 'checks every tenant'],
    [/LEFT JOIN\s+public\.tb_common_code_group\s+module_group/i, 'requires module group'],
    [/LEFT JOIN\s+public\.tb_common_code_group\s+doc_group/i, 'requires document group'],
    [/LEFT JOIN\s+public\.tb_common_code_item\s+module_item/i, 'requires COMMON item'],
    [/module_group\.group_code\s*=\s*'CHANGE_MODULE'/i, 'selects CHANGE_MODULE'],
    [/doc_group\.group_code\s*=\s*'CHANGE_DOC_TYPE'/i, 'selects CHANGE_DOC_TYPE'],
    [/module_group\.tenant_id\s*=\s*tenant\.tenant_id/i, 'resolves module group within tenant'],
    [/doc_group\.tenant_id\s*=\s*tenant\.tenant_id/i, 'resolves document group within tenant'],
    [/module_item\.group_id\s*=\s*module_group\.common_code_group_id/i, 'resolves COMMON within module group'],
    [/module_item\.item_code\s*=\s*'COMMON'/i, 'selects COMMON'],
    [/module_group\.common_code_group_id\s+IS\s+NULL/i, 'rejects missing module group'],
    [/doc_group\.common_code_group_id\s+IS\s+NULL/i, 'rejects missing document group'],
    [/module_item\.common_code_item_id\s+IS\s+NULL/i, 'rejects missing COMMON'],
    [/doc_group\.parent_group_id\s+IS DISTINCT FROM\s+module_group\.common_code_group_id/i, 'rejects incorrect group parent'],
    [/module_group\.parent_group_id\s+IS NOT NULL/i, 'requires root module group'],
    [/module_group\.use_at\s+IS DISTINCT FROM\s+'Y'/i, 'requires active module group'],
    [/doc_group\.use_at\s+IS DISTINCT FROM\s+'Y'/i, 'requires active document group'],
    [/module_item\.tenant_id\s+IS DISTINCT FROM\s+\w+\.tenant_id/i, 'requires tenant-owned COMMON'],
    [/module_item\.item_nm\s+IS DISTINCT FROM\s+'기준정보'/i, 'requires COMMON label'],
    [/module_item\.sort_order\s+IS DISTINCT FROM\s+40/i, 'requires COMMON sort'],
    [/module_item\.use_at\s+IS DISTINCT FROM\s+'Y'/i, 'requires active COMMON'],
    [/module_item\.parent_item_id\s+IS NOT NULL/i, 'requires root COMMON item'],
  ]) assert.ok(pattern.test(guard), description);
  const conflictGuard = [...seed.matchAll(/DO \$guard\$([\s\S]*?)\$guard\$;/gi)]
    .map((match) => match[1]).find((block) => block.includes('Existing CHANGE_DOC_TYPE WORK_STANDARD item conflicts')) || '';
  assert.ok(/item\.parent_item_id\s+IS DISTINCT FROM\s+module_item\.common_code_item_id/i.test(conflictGuard),
    'rejects missing or incorrect existing WORK_STANDARD parent');
  const historyInsert = seed.match(/INSERT INTO public\.tb_common_code_item\s*\([^)]*parent_item_id[^)]*\)\s*SELECT[\s\S]*?ON CONFLICT\s*\(group_id,\s*item_code\)\s*DO NOTHING;/i)?.[0] || '';
  assert.ok(/module_item\.common_code_item_id[\s\S]*?WHERE\s+doc_group\.group_code\s*=\s*'CHANGE_DOC_TYPE'/i.test(historyInsert),
    'inserts resolved parent item ID for each document group');
  assert.ok(/module_item\.tenant_id\s*=\s*doc_group\.tenant_id/i.test(historyInsert),
    'inserts only the tenant-owned COMMON parent');
});

test('additive formula and generated-number migration is mirrored and refuses data loss', () => {
  const migrationName = '20261203_006_extend_work_standard_formula_and_number.sql';
  const historyName = '20261203_006_change_work_standard_formula_and_number.md';
  const rollbackName = '20261203_006_rollback.sql';
  for (const name of [migrationName, historyName, rollbackName]) {
    const docsCopy = path.join(docs, name);
    const backendCopy = path.join(backend, name);
    assert.ok(fs.existsSync(docsCopy), `Missing ${docsCopy}`);
    assert.ok(fs.existsSync(backendCopy), `Missing ${backendCopy}`);
    assert.deepEqual(fs.readFileSync(docsCopy), fs.readFileSync(backendCopy), name);
  }

  const migration = read(path.join(docs, migrationName));
  assert.match(migration, /IF EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.tb_co_work_standard_formula_dt/i);
  for (const column of ['input_order', 'content_percent', 'consume_process', 'bom_type',
    'material_dissolving', 'valid_from', 'valid_to']) {
    assert.match(migration, new RegExp(`ADD COLUMN\\s+${column}\\b`, 'i'), column);
  }
  assert.match(migration, /ADD CONSTRAINT uq_co_work_standard_formula_input_order/i);
  assert.match(migration, /UNIQUE\s*\(\s*tenant_id\s*,\s*work_standard_id\s*,\s*input_order\s*\)/i);
  assert.match(migration, /UNIQUE\s*\(\s*tenant_id\s*,\s*management_no\s*\)/i);
  assert.match(migration, /qty\s*=\s*trunc\s*\(\s*qty\s*\)/i);
  assert.match(migration, /work_minutes\s*=\s*trunc\s*\(\s*work_minutes\s*\)/i);
  const rollback = read(path.join(docs, rollbackName));
  assert.match(rollback, /IF EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.tb_co_work_standard_formula_dt/i);
  assert.match(rollback, /DROP CONSTRAINT uq_co_work_standard_formula_input_order/i);
  assert.match(rollback, /process_name/i);
  assert.match(read(path.join(root, 'docs', 'database', 'db-schema.md')), /input_order/);
});

test('duplicate input orders use an additive migration with a guarded rollback', () => {
  const migrationName = '20261203_007_allow_duplicate_work_standard_input_order.sql';
  const historyName = '20261203_007_change_work_standard_input_order.md';
  const rollbackName = '20261203_007_rollback.sql';
  for (const name of [migrationName, historyName, rollbackName]) {
    const docsCopy = path.join(docs, name);
    const backendCopy = path.join(backend, name);
    assert.ok(fs.existsSync(docsCopy), `Missing ${docsCopy}`);
    assert.ok(fs.existsSync(backendCopy), `Missing ${backendCopy}`);
    assert.deepEqual(fs.readFileSync(docsCopy), fs.readFileSync(backendCopy), name);
  }

  const migration = read(path.join(docs, migrationName));
  assert.match(migration, /ALTER TABLE public\.tb_co_work_standard_formula_dt\s+DROP CONSTRAINT uq_co_work_standard_formula_input_order/i);
  const rollback = read(path.join(docs, rollbackName));
  assert.match(rollback, /GROUP BY\s+tenant_id\s*,\s*work_standard_id\s*,\s*input_order[\s\S]*HAVING\s+COUNT\(\*\)\s*>\s*1/i);
  assert.match(rollback, /ADD CONSTRAINT uq_co_work_standard_formula_input_order\s+UNIQUE\s*\(\s*tenant_id\s*,\s*work_standard_id\s*,\s*input_order\s*\)/i);
  assert.doesNotMatch(read(path.join(root, 'docs', 'database', 'db-schema.md')),
    /UNIQUE\s*\(\s*tenant_id\s*,\s*work_standard_id\s*,\s*input_order\s*\)/i);
});

test('PostgreSQL integration test requires a confined non-superuser identity', () => {
  const integrationTest = read(path.join(root, 'backend', 'src', 'test', 'java',
    'egovframework', 'let', 'co', 'master', 'workstandard', 'controller',
    'WorkStandardHttpTransactionPostgresIntegrationTest.java'));
  assert.match(integrationTest, /WORK_STANDARD_TEST_USER/);
  assert.match(integrationTest, /WORK_STANDARD_TEST_PASSWORD/);
  assert.match(integrationTest, /rolsuper/i);
  assert.match(integrationTest, /has_database_privilege/i);
  assert.doesNotMatch(integrationTest, /DriverManagerDataSource\(url,\s*"postgres"/);
});
