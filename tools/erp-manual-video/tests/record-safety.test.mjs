import test from 'node:test';
import assert from 'node:assert/strict';

const safety = await import('../scripts/record-safety.mjs').catch(() => ({}));

const isolated = [
  'TCP  127.0.0.1:18080  0.0.0.0:0  LISTENING  1234',
  'TCP  127.0.0.1:18080  127.0.0.1:60123  ESTABLISHED  1234',
  'TCP  127.0.0.1:60124  127.0.0.1:55432  ESTABLISHED  1234',
].join('\n');

test('allows only loopback-bound backend sockets with a connection to the test DB port', () => {
  assert.equal(typeof safety.assertLoopbackSockets, 'function');
  assert.doesNotThrow(() => safety.assertLoopbackSockets(isolated, 18080));
  assert.throws(() => safety.assertLoopbackSockets(isolated.replace('127.0.0.1:55432', '192.0.2.1:5432'), 18080));
  assert.throws(() => safety.assertLoopbackSockets(isolated.replace('127.0.0.1:18080', '0.0.0.0:18080'), 18080));
  assert.throws(() => safety.assertLoopbackSockets(isolated.replace('127.0.0.1:55432', '127.0.0.1:5432'), 18080));
  assert.throws(() => safety.assertLoopbackSockets(`${isolated}\nTCP  127.0.0.1:60125  192.0.2.1:5432  ESTABLISHED  1234`, 18080));
  assert.throws(() => safety.assertLoopbackSockets(`${isolated}\nTCP  0.0.0.0:9000  0.0.0.0:0  LISTENING  1234`, 18080));
});

test('only accepts separate loopback frontend and backend origins', () => {
  assert.equal(typeof safety.validateOrigins, 'function');
  assert.doesNotThrow(() => safety.validateOrigins('http://127.0.0.1:4173', 'http://127.0.0.1:18080'));
  for (const [front, back] of [
    ['http://example.test:4173', 'http://127.0.0.1:18080'],
    ['http://127.0.0.1:4173', 'http://192.0.2.1:8080'],
    ['http://user:password@127.0.0.1:4173', 'http://127.0.0.1:18080'],
    ['http://127.0.0.1:4173', 'http://127.0.0.1:4173'],
  ]) assert.throws(() => safety.validateOrigins(front, back));
});

test('requires a safe test database session for each backend socket', () => {
  assert.equal(typeof safety.assertDatabaseSessions, 'function');
  const rows = [{ client_port: 60124, correct_server: true, correct_database: true, safe_role: true, other_db_denied: true, file_program_denied: true }];
  assert.doesNotThrow(() => safety.assertDatabaseSessions([60124], rows));
  assert.throws(() => safety.assertDatabaseSessions([60124, 60125], rows));
  assert.throws(() => safety.assertDatabaseSessions([60124], [{ ...rows[0], other_db_denied: false }]));
  assert.throws(() => safety.assertDatabaseSessions([60124], [{ ...rows[0], correct_database: false }]));
  assert.throws(() => safety.assertDatabaseSessions([60124], [{ ...rows[0], correct_server: false }]));
});
