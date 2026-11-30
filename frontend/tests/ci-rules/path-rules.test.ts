import { describe, expect, it } from 'vitest';
// @ts-expect-error .mjs 모듈
import * as repo001 from '../../scripts/ci-rules/rules/REPO-001.mjs';
// @ts-expect-error .mjs 모듈
import * as doc001 from '../../scripts/ci-rules/rules/DOC-001.mjs';
// @ts-expect-error .mjs 모듈
import * as db001 from '../../scripts/ci-rules/rules/DB-001.mjs';

type Hit = { line: number; message: string };
type PathRule = { appliesTo: string; check: (f: unknown, o: object, c: { allPaths: Set<string> }) => Hit[] };
const entry = (path: string) => ({ path, repoPath: path, text: '', ast: null, code: null, pathOnly: true });
const check = (rule: PathRule, path: string, all: string[] = [path], options: object = {}) =>
  rule.check(entry(path), options, { allPaths: new Set(all) });

describe('path rules are path based', () => {
  it('declare appliesTo paths', () => {
    for (const r of [repo001, doc001, db001]) expect((r as PathRule).appliesTo).toBe('paths');
  });
});

describe('REPO-001 커밋된 산출물·비밀 파일', () => {
  it('flags node_modules, build output and secret files', () => {
    for (const p of ['node_modules/.vite/a.json', 'frontend/node_modules/x/index.js', 'backend/target/classes/A.class', 'frontend/dist/index.html', 'backend/.env', 'keys/server.pem', 'a/store.jks']) {
      expect(check(repo001, p), p).toHaveLength(1);
    }
  });
  it('allows source files, env examples and look-alike names', () => {
    for (const p of ['frontend/src/dist/A.ts'.replace('dist', 'distribution'), 'tools/mcp/.env.example', 'docs/target-users.md', 'backend/src/main/java/A.java']) {
      expect(check(repo001, p), p).toEqual([]);
    }
  });
});

describe('DOC-001 결과 문서 경로는 영문', () => {
  it('flags non ASCII folders and screenshot names under docs/result', () => {
    expect(check(doc001, 'docs/result/20261130/한글폴더/a.md')).toHaveLength(1);
    expect(check(doc001, 'docs/result/20261130/slug/화면.png')).toHaveLength(1);
  });
  it('allows Korean document file names and ASCII folders', () => {
    expect(check(doc001, 'docs/result/20261130/slug/20261130_008_CI_결과.md')).toEqual([]);
    expect(check(doc001, 'docs/result/20261130/slug/screenshots/a.png')).toEqual([]);
    expect(check(doc001, 'docs/spec/20261130/한글/a.md')).toEqual([]);
  });
});

describe('DB-001 DB 이력 폴더 규칙', () => {
  const d = 'backend/DATABASE/20261201';
  const m = 'docs/database/20261201';
  const full = [
    `${d}/20261201_001_add_col.sql`, `${d}/20261201_001_change_add_col.md`, `${d}/20261201_001_rollback.sql`,
    `${m}/20261201_001_add_col.sql`, `${m}/20261201_001_change_add_col.md`, `${m}/20261201_001_rollback.sql`,
  ];
  it('passes a complete mirrored set', () => {
    for (const p of full) expect(check(db001, p, full), p).toEqual([]);
  });
  it('flags a missing mirror file in docs/database', () => {
    const all = full.filter((p) => p !== `${m}/20261201_001_rollback.sql`);
    expect(check(db001, `${d}/20261201_001_rollback.sql`, all).map((x) => x.message).join()).toContain('docs/database');
  });
  it('flags a mirror file missing in backend/DATABASE', () => {
    const all = full.filter((p) => p !== `${d}/20261201_001_change_add_col.md`);
    expect(check(db001, `${m}/20261201_001_change_add_col.md`, all)).toHaveLength(1);
  });
  it('flags a set without rollback or change history', () => {
    const all = [`${d}/20261201_002_x.sql`, `${m}/20261201_002_x.sql`];
    const msg = check(db001, `${d}/20261201_002_x.sql`, all).map((x) => x.message).join();
    expect(msg).toContain('롤백');
    expect(msg).toContain('변경 이력');
  });
  it('flags a hyphenated date folder in docs/database', () => {
    expect(check(db001, 'docs/database/2026-08-31/20260831_001_a.sql', ['docs/database/2026-08-31/20260831_001_a.sql']).map((x) => x.message).join()).toContain('YYYYMMDD');
  });
  it('ignores db-schema.md and unrelated paths', () => {
    expect(check(db001, 'docs/database/db-schema.md')).toEqual([]);
    expect(check(db001, 'frontend/src/a.ts')).toEqual([]);
  });
});
