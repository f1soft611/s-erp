import { describe, expect, it } from 'vitest';

import {
  isCursorQuery,
  validateIdentifier,
  validateWriteSql,
} from './sqlPolicy.js';

describe('validateWriteSql', () => {
  it.each([
    'SELECT 1',
    'WITH items AS (SELECT 1) SELECT * FROM items',
    'WITH removed AS (DELETE FROM sample RETURNING id) SELECT id FROM removed',
    'INSERT INTO sample (id) VALUES (1)',
    'UPDATE sample SET value = 2 WHERE id = 1',
    'DELETE FROM sample WHERE id = 1',
    'MERGE INTO sample USING source ON sample.id = source.id WHEN MATCHED THEN UPDATE SET value = 2',
    'CREATE TABLE sample (id integer)',
    'CREATE UNIQUE INDEX sample_idx ON sample (id)',
    'CREATE SEQUENCE sample_seq',
    'CREATE OR REPLACE VIEW sample_view AS SELECT 1 AS id',
    'CREATE SCHEMA sample_schema',
    'ALTER TABLE sample ADD COLUMN value text',
    'ALTER INDEX sample_idx RENAME TO sample_idx_new',
    'ALTER SEQUENCE sample_seq RESTART',
    'ALTER VIEW sample_view SET (security_barrier = true)',
    'ALTER SCHEMA sample_schema RENAME TO sample_schema_new',
    'DROP TABLE IF EXISTS sample',
    'DROP INDEX IF EXISTS sample_idx',
    'DROP SEQUENCE IF EXISTS sample_seq',
    'DROP VIEW IF EXISTS sample_view',
    'DROP SCHEMA IF EXISTS sample_schema',
    'TRUNCATE TABLE sample',
  ])('allows one supported statement: %s', (sql) => {
    expect(validateWriteSql(sql)).toBe(sql);
  });

  it.each([
    '',
    '   ',
    'SELECT 1; DROP TABLE sample',
    "SELECT 'semicolon;inside'",
    'SELECT 1 -- comment',
    'SELECT /* comment */ 1',
    'GRANT SELECT ON sample TO public',
    'REVOKE SELECT ON sample FROM public',
    'CREATE DATABASE other_database',
    'ALTER SYSTEM SET work_mem = 1',
    'DROP ROLE sample_role',
    'CREATE FUNCTION sample_function() RETURNS integer LANGUAGE sql AS $$ SELECT 1 $$',
    'CREATE EXTENSION sample_extension',
    'COPY sample TO PROGRAM',
    'CALL sample_procedure()',
    'DO $$ BEGIN END $$',
    'BEGIN',
    'SET ROLE sample_role',
    'EXPLAIN ANALYZE DELETE FROM sample',
    'VACUUM sample',
    'CREATE MATERIALIZED VIEW sample_view AS SELECT 1',
    'CREATE TEMP TABLE sample (id integer)',
    'CREATE INDEX CONCURRENTLY sample_idx ON sample (id)',
    'DROP INDEX CONCURRENTLY sample_idx',
    "SELECT set_config('search_path', 'public', false)",
    "SELECT pg_read_file('/tmp/private')",
    "SELECT dblink_connect('host=remote.example.test')",
    'SELECT pg_terminate_backend(123)',
    'INSERT INTO sample (id) VALUES (1) RETURNING id',
    'UPDATE sample SET id = 2 WHERE id = 1 RETURNING id',
    'DELETE FROM sample WHERE id = 1 RETURNING id',
    'MERGE INTO sample USING source ON sample.id = source.id WHEN MATCHED THEN UPDATE SET value = 2 RETURNING id',
    'WITH removed AS (DELETE FROM sample RETURNING id) DELETE FROM other',
  ])('rejects unsupported or unsafe SQL: %s', (sql) => {
    expect(() => validateWriteSql(sql)).toThrow('Test database SQL policy violation');
  });
});

describe('isCursorQuery', () => {
  it.each([
    'SELECT * FROM sample',
    'WITH items AS (SELECT 1) SELECT * FROM items',
  ])('uses a bounded cursor for row-returning query: %s', (sql) => {
    expect(isCursorQuery(sql)).toBe(true);
  });

  it.each([
    'INSERT INTO sample (id) VALUES (1)',
    'UPDATE sample SET id = 2',
    'DELETE FROM sample',
    'CREATE TABLE sample (id integer)',
  ])('does not use a cursor for command statement: %s', (sql) => {
    expect(isCursorQuery(sql)).toBe(false);
  });
});

describe('validateIdentifier', () => {
  it('accepts simple PostgreSQL identifiers', () => {
    expect(validateIdentifier('sample_table_1')).toBe('sample_table_1');
  });

  it.each(['', 'sample.table', 'sample;drop', 'sample table'])(
    'rejects unsafe identifier %s',
    (identifier) => {
      expect(() => validateIdentifier(identifier)).toThrow(
        'Invalid identifier',
      );
    },
  );
});
