import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, before, after } from 'node:test';
import { createHash } from 'node:crypto';
import pg from '../mcp-postgresql-test-write/node_modules/pg/lib/index.js';
import { loadEnvironmentFile, loadTestDatabaseConfig } from '../mcp-postgresql-test-write/dist/config.js';
import { assertSafeTarget } from '../mcp-postgresql-test-write/dist/targetGuard.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const namespace = `cd${process.pid}_${Date.now().toString(36)}_`;
const prefix = path.join(root, 'db', 'migrations', '20261208_1817_seed_chocolate_demo');
let client;
let seed;
let fixture;
let safeTargetVerified = false;
const qualify = (sql) => sql.replace(/\b(?:tb_[a-z0-9_]+|choco_[a-z0-9_]+|ids)\b/g,
  (identifier) => `${namespace}${identifier}`);
const query = (sql, params) => client.query(qualify(sql), params);
const scalar = async (sql) => Number((await query(sql)).rows[0].value);
const counts = async () => (await query(`SELECT
  (SELECT count(*) FROM public.tb_customer_info) AS customers,
  (SELECT count(*) FROM public.tb_material_info) AS materials,
  (SELECT count(*) FROM public.tb_item_partner_price) AS prices,
  (SELECT count(*) FROM public.tb_co_work_standard_hd) AS standards,
  (SELECT sum(next_id) FROM public.ids) AS counters`)).rows[0];
// The restricted fixture role has public CREATE, but no database CREATE or TEMP.
// Only this test copy maps staging tables to unique ordinary tables; never change the shipped SQL.
const adapted = (sql) => qualify(sql.replaceAll("'s-erp_central_dev'", "'s_erp_mcp_test'")
  .replaceAll('CREATE TEMP TABLE', 'CREATE TABLE').replaceAll('ON COMMIT DROP', ''));
const stagingNames = () => [...seed.matchAll(/CREATE TEMP TABLE (\w+)/g)].map((match) => match[1]);
const clearStaging = () => query(`DROP TABLE IF EXISTS ${stagingNames().map((name) => `public.${name}`).join(',')}`);
const rejectsAtomically = async (sql, pattern) => {
  const before = await counts();
  await assert.rejects(client.query(sql), pattern);
  await client.query('ROLLBACK');
  assert.deepEqual(await counts(), before);
};

async function reset() {
  await query(`TRUNCATE public.tb_co_work_standard_process_input_dt,
    public.tb_co_work_standard_set_product_dt, public.tb_co_work_standard_sub_material_dt,
    public.tb_co_work_standard_formula_dt, public.tb_co_work_standard_process_dt,
    public.tb_co_work_standard_hd, public.tb_item_default_supplier, public.tb_item_partner_price,
    public.tb_material_info, public.tb_customer_info, public.tb_process_group_process,
    public.tb_process, public.tb_process_group, public.tb_cls_partner, public.tb_common_code_item,
    public.tb_common_code_group, public.tb_user, public.tb_tenant, public.ids RESTART IDENTITY`);
  await query(`INSERT INTO public.tb_tenant(tenant_id,tenant_code,tenant_nm,admin_email)
    VALUES (1,'SYNTHETIC_1','Synthetic tenant','seed@example.invalid'),
           (2,'SYNTHETIC_2','Other synthetic tenant','other@example.invalid');
    INSERT INTO public.tb_user(user_id,tenant_id,user_nm) VALUES (10,1,'Synthetic actor');
    INSERT INTO public.ids(table_name,next_id) VALUES ('tb_customer_info',100),('tb_material_info',200);
    INSERT INTO public.tb_cls_partner(tenant_id,partner_cls_nm,partner_cls_lvl,system_code)
      VALUES (1,'Synthetic purchase',1,'PURCHASE'),(1,'Synthetic sales',1,'SALES')`);
  for (const [group, codes] of Object.entries({
    ITEM_TYPE: ['RAW', 'SUB', 'SEMI', 'PRODUCT'],
    ITEM_UNIT: ['KG', 'EA', 'SET'],
    WORK_STANDARD_CHANGE_TYPE: ['NEW'],
    WORK_STANDARD_BOM_TYPE: ['PURCHASE', 'SEMI', 'SUB', 'SET'],
    PURCHASE_TAX_TYPE: ['TAXABLE'],
  })) {
    const result = await query(`INSERT INTO public.tb_common_code_group(tenant_id,group_code,group_nm)
      VALUES (1,$1,$1) RETURNING common_code_group_id`, [group]);
    for (const code of codes) {
      await query(`INSERT INTO public.tb_common_code_item(tenant_id,group_id,item_code,item_nm)
        VALUES (1,$1,$2,$2)`, [result.rows[0].common_code_group_id, code]);
    }
  }
}

before(async () => {
  seed = await fs.readFile(`${prefix}.sql`, 'utf8');
  fixture = await fs.readFile(path.join(root, 'tools', 'tests', 'fixtures', 'chocolate-demo-schema.sql'), 'utf8');
  loadEnvironmentFile();
  client = new pg.Client({ ...loadTestDatabaseConfig(), connectionTimeoutMillis: 5000, statement_timeout: 15000 });
  await client.connect();
  await assertSafeTarget(client);
  const roles = (await client.query(`SELECT
    pg_has_role(current_user,'pg_read_server_files','MEMBER') OR
    pg_has_role(current_user,'pg_write_server_files','MEMBER') OR
    pg_has_role(current_user,'pg_execute_server_program','MEMBER') AS unsafe`)).rows[0];
  assert.equal(roles.unsafe, false);
  safeTargetVerified = true;
  await client.query('SET search_path TO public, pg_catalog');
  const indexName = (name) => namespace + createHash('sha256').update(name).digest('hex').slice(0, 12);
  const ddl = fixture.replace(/CONSTRAINT "([^"]+)"/g, (_, name) => `CONSTRAINT "${indexName(name)}"`)
    .replace(/CREATE UNIQUE INDEX (\w+) /g, (_, name) => `CREATE UNIQUE INDEX "${indexName(name)}" `);
  await query(ddl);
});

after(async () => {
  if (!client) return;
  try {
    if (safeTargetVerified) {
      await client.query('ROLLBACK');
      const tables = [...fixture.matchAll(/CREATE TABLE public\."(\w+)"/g)].map((match) => match[1]);
      await query(`DROP TABLE IF EXISTS ${[...stagingNames(), ...tables].map((name) => `public.${name}`).join(',')} CASCADE`);
    }
  } finally {
    await client.end();
  }
});

test('real PostgreSQL: wrong database is rejected before any business writes', async () => {
  await reset();
  await rejectsAtomically(qualify(seed), /development database/i);
});

test('real PostgreSQL: linked chocolate masters, pricing, inherited formulas and sets', async () => {
  await reset();
  await client.query(adapted(seed));
  await clearStaging();
  assert.deepEqual(await counts(), {
    customers: '10', materials: '38', prices: '72', standards: '18', counters: '348',
  });
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_material_info WHERE parent_at='Y'`), 4);
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_material_info WHERE parent_material_id IS NOT NULL`), 8);
  assert.equal(await scalar(`SELECT count(DISTINCT h.work_standard_id) AS value
    FROM public.tb_co_work_standard_hd h JOIN public.tb_co_work_standard_set_product_dt d
      ON d.work_standard_id=h.work_standard_id`), 3);
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_item_default_supplier`), 20);
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_co_work_standard_hd h
    LEFT JOIN public.tb_co_work_standard_formula_dt f ON f.work_standard_id=h.work_standard_id
    WHERE h.item_kind='child' AND (f.formula_detail_id IS NOT NULL OR h.group_revision<>1)`), 0);
  assert.equal(await scalar(`SELECT count(*) AS value FROM (
    SELECT h.work_standard_id FROM public.tb_co_work_standard_hd h
    LEFT JOIN public.tb_co_work_standard_formula_dt f ON f.work_standard_id=h.work_standard_id
    WHERE h.item_kind<>'child' GROUP BY h.work_standard_id HAVING sum(f.content_percent)<>100
      OR count(f.formula_detail_id)=0) invalid`), 0);
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_co_work_standard_formula_dt f
    LEFT JOIN public.tb_co_work_standard_process_input_dt i ON i.formula_detail_id=f.formula_detail_id
    WHERE i.process_input_id IS NULL`), 0);
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_customer_info WHERE tenant_id<>1`), 0);
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_material_info WHERE tenant_id<>1`), 0);
  assert.equal(await scalar(`WITH RECURSIVE edges AS (
    SELECT h.material_id AS parent_id,f.material_id AS child_id
    FROM public.tb_co_work_standard_hd h JOIN public.tb_co_work_standard_formula_dt f
      ON f.work_standard_id=h.work_standard_id WHERE f.bom_type='SEMI'
    UNION ALL SELECT material_id,parent_material_id FROM public.tb_material_info
      WHERE parent_material_id IS NOT NULL
  ), walk AS (
    SELECT parent_id,child_id,ARRAY[parent_id,child_id] AS visited,parent_id=child_id AS cycle FROM edges
    UNION ALL SELECT w.parent_id,e.child_id,w.visited||e.child_id,e.child_id=ANY(w.visited)
    FROM walk w JOIN edges e ON e.parent_id=w.child_id WHERE NOT w.cycle
  ) SELECT count(*) AS value FROM walk WHERE cycle`), 0);
  await rejectsAtomically(adapted(seed), /already exists|collision/i);
  const rollback = await fs.readFile(`${prefix}_rollback.sql`, 'utf8');
  await rejectsAtomically(adapted(rollback), /automatic rollback/i);
});

test('real PostgreSQL: missing prerequisite codes and actor fail without side effects', async () => {
  await reset();
  await query(`DELETE FROM public.tb_common_code_item WHERE item_code='SET'`);
  await rejectsAtomically(adapted(seed), /common code/i);
  await reset();
  await query(`DELETE FROM public.tb_user`);
  await rejectsAtomically(adapted(seed), /active user/i);
  await reset();
  await query(`UPDATE public.tb_tenant SET use_at='N' WHERE tenant_id=1`);
  await rejectsAtomically(adapted(seed), /active tenant/i);
});

test('real PostgreSQL: name collision fails atomically', async () => {
  await reset();
  await query(`INSERT INTO public.tb_process_group(tenant_id,name) VALUES (1,'[가상] 초콜릿 배합실')`);
  await rejectsAtomically(adapted(seed), /collision/i);
});

test('real PostgreSQL: late assertion failure rolls back masters, details and counters', async () => {
  await reset();
  const broken = seed.replace('COMMIT;', `DO $forced$ BEGIN
    RAISE EXCEPTION 'forced late failure'; END $forced$; COMMIT;`);
  await rejectsAtomically(adapted(broken), /forced late failure/);
});

test('real PostgreSQL: stale IDS counters are advanced past existing numeric codes', async () => {
  await reset();
  await query(`INSERT INTO public.tb_customer_info(tenant_id,customer_code,customer_name)
    VALUES(2,'000900','Unrelated synthetic partner');
    INSERT INTO public.tb_material_info(tenant_id,material_code,material_name,material_type_code)
    VALUES(2,'000950','Unrelated synthetic material','RAW')`);
  await client.query(adapted(seed));
  await clearStaging();
  assert.equal(await scalar(`SELECT min(customer_code::bigint) AS value FROM public.tb_customer_info WHERE tenant_id=1`), 901);
  assert.equal(await scalar(`SELECT min(material_code::bigint) AS value FROM public.tb_material_info WHERE tenant_id=1`), 951);
  assert.equal(await scalar(`SELECT count(*) AS value FROM public.tb_material_info WHERE tenant_id=2 AND material_code='000950'`), 1);
});

test('real PostgreSQL: six-digit code exhaustion fails atomically', async () => {
  await reset();
  await query(`UPDATE public.ids SET next_id=999990 WHERE table_name='tb_material_info'`);
  await rejectsAtomically(adapted(seed), /range exhausted/i);
});

test('real PostgreSQL: tenant deactivated while acquiring locks is rejected', async () => {
  await reset();
  const blocker = new pg.Client({ ...loadTestDatabaseConfig(), connectionTimeoutMillis: 5000 });
  let pending;
  try {
    await blocker.connect();
    await assertSafeTarget(blocker);
    await blocker.query(qualify(`BEGIN; UPDATE public.tb_tenant SET use_at='N' WHERE tenant_id=1`));
    pending = client.query(adapted(seed));
    pending.catch(() => {});
    let blocked = false;
    for (let attempt = 0; attempt < 50; attempt++) {
      const result = await blocker.query('SELECT cardinality(pg_blocking_pids($1))>0 AS blocked', [client.processID]);
      if (result.rows[0].blocked) {
        blocked = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(blocked, true, 'Expected seed to wait for tenant metadata lock');
    await blocker.query('COMMIT');
    await assert.rejects(pending, /active tenant/i);
    await client.query('ROLLBACK');
    assert.equal(await scalar('SELECT count(*) AS value FROM public.tb_material_info'), 0);
  } finally {
    await blocker.query('ROLLBACK').catch(() => {});
    await blocker.end();
    await pending?.catch(() => {});
  }
});
