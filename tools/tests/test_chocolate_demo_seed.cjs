const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const name = '20261208_1817_seed_chocolate_demo';
const file = path.join(root, 'db', 'migrations', `${name}.sql`);
const read = () => fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';

test('chocolate seed is a guarded, atomic, insert-only business-data script', () => {
  const sql = read();
  assert.ok(sql, 'Missing chocolate seed');
  assert.match(sql, /current_database\(\)\s*<>\s*'s-erp_central_dev'/);
  assert.match(sql, /BEGIN;/);
  assert.match(sql, /COMMIT;/);
  assert.match(sql, /CHOCOLATE_DEMO_20261208/);
  assert.doesNotMatch(sql, /(?:UPDATE|DELETE FROM)\s+public\.tb_/i);
  assert.doesNotMatch(sql, /(?:INSERT INTO|UPDATE)\s+public\.tb_(?:stock|sales_order|purchase_order)/i);
});

test('published SQL copies match and unsafe automatic rollback is refused', () => {
  assert.ok(fs.existsSync(file), 'Missing chocolate seed');
  for (const dir of [['docs', 'database'], ['backend', 'DATABASE']]) {
    assert.equal(fs.readFileSync(path.join(root, ...dir, '20261208', '20261208_006_seed_chocolate_demo.sql'), 'utf8'), read());
  }
  const rollback = fs.readFileSync(path.join(root, 'db', 'migrations', `${name}_rollback.sql`), 'utf8');
  assert.match(rollback, /RAISE EXCEPTION/);
  assert.doesNotMatch(rollback, /DELETE FROM|TRUNCATE|DROP TABLE/i);
  for (const dir of [['docs', 'database'], ['backend', 'DATABASE']]) {
    assert.equal(fs.readFileSync(path.join(root, ...dir, '20261208', '20261208_006_rollback.sql'), 'utf8'), rollback);
  }
});
