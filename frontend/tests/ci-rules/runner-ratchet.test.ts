import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeFile } from './helpers';
// @ts-expect-error .mjs 모듈
import { collectFiles, listTrackedPaths, runRules } from '../../scripts/ci-rules/run.mjs';
// @ts-expect-error .mjs 모듈
import * as qual001 from '../../scripts/ci-rules/rules/QUAL-001.mjs';

const SCRIPT_DIR = join(__dirname, '..', '..', 'scripts', 'ci-rules');
const catalog = [
  { id: 'FAKE-001', level: 'warning', fix: '고치세요', tool: 't' },
  { id: 'PATH-001', level: 'blocking', fix: '이동하세요', tool: 't' },
];
const sourceRule = { id: 'FAKE-001', check: (f: { path: string }) => (f.path.includes('bad') ? [{ line: 1, message: '위반' }] : []) };
const pathRule = {
  id: 'PATH-001',
  appliesTo: 'paths',
  check: (f: { path: string }, _o: object, ctx: { allPaths: Set<string> }) =>
    f.path === 'a/x.sql' && !ctx.allPaths.has('b/x.sql') ? [{ line: 1, message: '짝 파일 없음' }] : [],
};
const src = (path: string) => ({ ...(makeFile(path, 'x') as object), repoPath: path });
const pathOnly = (path: string) => ({ path, repoPath: path, text: '', ast: null, code: null, pathOnly: true });

describe('ratchet baseline', () => {
  it('suppresses baseline files and reports files not in the baseline', () => {
    const files = [src('src/bad1.ts'), src('src/bad2.ts')];
    const v = runRules({ files, rules: [sourceRule], config: { 'FAKE-001': { baseline: true } }, catalog, exceptions: [], baseline: { 'FAKE-001': ['src/bad1.ts'] } });
    expect(v.map((x: { file: string }) => x.file)).toEqual(['src/bad2.ts']);
  });
  it('ignores baseline entries when the rule is not marked as baseline', () => {
    const v = runRules({ files: [src('src/bad1.ts')], rules: [sourceRule], config: {}, catalog, exceptions: [], baseline: { 'FAKE-001': ['src/bad1.ts'] } });
    expect(v).toHaveLength(1);
  });
  it('warns when a baseline file no longer violates', () => {
    const v = runRules({ files: [src('src/good.ts')], rules: [sourceRule], config: { 'FAKE-001': { baseline: true } }, catalog, exceptions: [], baseline: { 'FAKE-001': ['src/good.ts'] } });
    expect(v).toHaveLength(1);
    expect(v[0].rule).toBe('EXC-003');
    expect(v[0].level).toBe('warning');
  });

  it('warns when a frozen QUAL-001 file grows beyond its line-count baseline', () => {
    const path = 'frontend/src/pages/Large.tsx';
    const file = { ...(makeFile('src/pages/Large.tsx', `${'const a = 1;\n'.repeat(1002)}`) as object), repoPath: path };
    const violations = runRules({
      files: [file],
      rules: [{ id: 'QUAL-001', check: qual001.check }],
      config: { 'QUAL-001': { baseline: true, maxLines: 1000 } },
      catalog: [{ id: 'QUAL-001', level: 'warning', fix: '분리하세요', tool: 'ci-rules' }],
      exceptions: [],
      baseline: { 'QUAL-001': [path], _lineCounts: { 'QUAL-001': { [path]: 1001 } } },
    });
    expect(violations).toHaveLength(1);
    expect(violations[0].rule).toBe('QUAL-001');
    expect(violations[0].level).toBe('warning');
    expect(violations[0].message).toContain('1001');
    expect(violations[0].message).toContain('1002');
  });

  it('rejects a QUAL-001 baseline file without an integer line count', () => {
    const path = 'frontend/src/pages/Large.tsx';
    const file = { ...(makeFile('src/pages/Large.tsx', `${'const a = 1;\n'.repeat(1001)}`) as object), repoPath: path };
    expect(() => runRules({
      files: [file],
      rules: [{ id: 'QUAL-001', check: qual001.check }],
      config: { 'QUAL-001': { baseline: true, maxLines: 1000 } },
      catalog: [{ id: 'QUAL-001', level: 'warning', fix: '분리하세요', tool: 'ci-rules' }],
      exceptions: [],
      baseline: { 'QUAL-001': [path], _lineCounts: { 'QUAL-001': {} } },
    })).toThrow('QUAL-001 기준 줄 수가 없습니다');
  });

  it('does not report QUAL-001 growth when a frozen file is unchanged or smaller', () => {
    const path = 'frontend/src/pages/Large.tsx';
    const catalog = [{ id: 'QUAL-001', level: 'warning', fix: '분리하세요', tool: 'ci-rules' }];
    const baseline = { 'QUAL-001': [path], _lineCounts: { 'QUAL-001': { [path]: 1001 } } };
    const run = (lineCount: number) => runRules({
      files: [{ ...(makeFile('src/pages/Large.tsx', `${'const a = 1;\n'.repeat(lineCount)}`) as object), repoPath: path }],
      rules: [{ id: 'QUAL-001', check: qual001.check }],
      config: { 'QUAL-001': { baseline: true, maxLines: 1000 } },
      catalog,
      exceptions: [],
      baseline,
    });
    expect(run(1001).filter((v: { rule: string }) => v.rule === 'QUAL-001')).toEqual([]);
    expect(run(1000).filter((v: { rule: string }) => v.rule === 'QUAL-001')).toEqual([]);
  });

  it('still warns for a new file over the QUAL-001 limit', () => {
    const path = 'frontend/src/pages/NewLarge.tsx';
    const violations = runRules({
      files: [{ ...(makeFile('src/pages/NewLarge.tsx', `${'const a = 1;\n'.repeat(1001)}`) as object), repoPath: path }],
      rules: [{ id: 'QUAL-001', check: qual001.check }],
      config: { 'QUAL-001': { baseline: true, maxLines: 1000 } },
      catalog: [{ id: 'QUAL-001', level: 'warning', fix: '분리하세요', tool: 'ci-rules' }],
      exceptions: [],
      baseline: { 'QUAL-001': [], _lineCounts: { 'QUAL-001': {} } },
    });
    expect(violations.map((v: { rule: string }) => v.rule)).toEqual(['QUAL-001']);
  });
});

describe('path rules', () => {
  it('give path rules only path entries and source rules only source files', () => {
    const files = [src('src/bad1.ts'), pathOnly('a/x.sql'), pathOnly('src/bad3.ts')];
    const v = runRules({ files, rules: [sourceRule, pathRule], config: {}, catalog, exceptions: [] });
    expect(v.map((x: { rule: string; file: string }) => `${x.rule}:${x.file}`).sort()).toEqual(['FAKE-001:src/bad1.ts', 'PATH-001:a/x.sql']);
  });
  it('lets a path rule look at all tracked paths', () => {
    const files = [pathOnly('a/x.sql'), pathOnly('b/x.sql')];
    expect(runRules({ files, rules: [pathRule], config: {}, catalog, exceptions: [] })).toEqual([]);
  });
});

describe('collectFiles / listTrackedPaths', () => {
  it('collects mapper xml and properties as text sources', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-res-'));
    const res = join(root, 'backend', 'src', 'main', 'resources');
    mkdirSync(join(res, 'egovframework', 'mapper', 'x'), { recursive: true });
    writeFileSync(join(res, 'egovframework', 'mapper', 'x', 'A_SQL.xml'), '<mapper/>');
    writeFileSync(join(res, 'logback-spring.xml'), '<x/>');
    writeFileSync(join(res, 'application.properties'), 'a=b');
    const paths = collectFiles(root).map((f: { path: string }) => f.path).sort();
    expect(paths).toEqual([
      'backend/src/main/resources/application.properties',
      'backend/src/main/resources/egovframework/mapper/x/A_SQL.xml',
    ]);
  });
  it('lists tracked paths including non ASCII names, and [] outside a git repo', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-git-'));
    expect(listTrackedPaths(root)).toEqual([]);
    execFileSync('git', ['init', '-q'], { cwd: root });
    mkdirSync(join(root, 'docs'), { recursive: true });
    writeFileSync(join(root, 'docs', '한글_문서.md'), 'x');
    execFileSync('git', ['add', '-A'], { cwd: root });
    expect(listTrackedPaths(root)).toEqual(['docs/한글_문서.md']);
  });
});

describe('CLI --write-baseline', () => {
  it('writes the violating files of baseline rules and then passes with it', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-bl-'));
    mkdirSync(join(root, 'frontend', 'src', 'pages'), { recursive: true });
    writeFileSync(join(root, 'frontend', 'src', 'pages', 'Old.tsx'), 'export const a = <Snackbar />;');
    writeFileSync(join(root, 'config.json'), JSON.stringify({ 'UI-005': { baseline: true } }));
    writeFileSync(join(root, 'exceptions.json'), '[]');
    writeFileSync(join(root, 'baseline.json'), JSON.stringify({ _lineCounts: { 'QUAL-001': { 'frontend/src/pages/Old.tsx': 1001 } } }));
    const common = [join(SCRIPT_DIR, 'run.mjs'), '--root', root, '--config', join(root, 'config.json'), '--exceptions', join(root, 'exceptions.json'), '--baseline', join(root, 'baseline.json')];
    const before = spawnSync(process.execPath, common, { encoding: 'utf8' });
    expect(before.stdout).toContain('UI-005');
    const written = spawnSync(process.execPath, [...common, '--write-baseline'], { encoding: 'utf8' });
    expect(written.status).toBe(0);
    expect(written.stdout).not.toContain('_lineCounts');
    expect(JSON.parse(readFileSync(join(root, 'baseline.json'), 'utf8'))).toEqual({
      'UI-005': ['frontend/src/pages/Old.tsx'],
      _lineCounts: { 'QUAL-001': { 'frontend/src/pages/Old.tsx': 1001 } },
    });
    const after = spawnSync(process.execPath, common, { encoding: 'utf8' });
    expect(after.stdout).not.toContain('UI-005 ');
  });

  it('updates only QUAL-001 line counts without changing baseline path lists', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-quality-bl-'));
    const file = join(root, 'frontend', 'src', 'pages', 'Large.tsx');
    mkdirSync(join(root, 'frontend', 'src', 'pages'), { recursive: true });
    writeFileSync(file, 'const a = 1;\n'.repeat(1001));
    const baselinePath = join(root, 'baseline.json');
    writeFileSync(baselinePath, JSON.stringify({
      'QUAL-001': ['frontend/src/pages/Large.tsx'],
      'UI-005': ['frontend/src/pages/Older.tsx'],
      _lineCounts: { 'QUAL-001': { 'frontend/src/pages/Large.tsx': 1000 } },
    }));
    writeFileSync(join(root, 'config.json'), JSON.stringify({ 'QUAL-001': { baseline: true, maxLines: 1000 } }));
    writeFileSync(join(root, 'exceptions.json'), '[]');
    const result = spawnSync(process.execPath, [
      join(SCRIPT_DIR, 'run.mjs'), '--root', root,
      '--config', join(root, 'config.json'),
      '--exceptions', join(root, 'exceptions.json'),
      '--baseline', baselinePath,
      '--write-quality-line-baseline',
    ], { encoding: 'utf8' });
    expect(result.status).toBe(0);
    expect(JSON.parse(readFileSync(baselinePath, 'utf8'))).toEqual({
      'QUAL-001': ['frontend/src/pages/Large.tsx'],
      'UI-005': ['frontend/src/pages/Older.tsx'],
      _lineCounts: { 'QUAL-001': { 'frontend/src/pages/Large.tsx': 1001 } },
    });
  });

  it('fails without partially writing when a QUAL-001 baseline source is missing', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-quality-missing-'));
    const baselinePath = join(root, 'baseline.json');
    const original = {
      'QUAL-001': ['frontend/src/pages/Missing.tsx'],
      _lineCounts: { 'QUAL-001': {} },
    };
    writeFileSync(baselinePath, JSON.stringify(original));
    writeFileSync(join(root, 'config.json'), JSON.stringify({ 'QUAL-001': { baseline: true, maxLines: 1000 } }));
    writeFileSync(join(root, 'exceptions.json'), '[]');
    const result = spawnSync(process.execPath, [
      join(SCRIPT_DIR, 'run.mjs'), '--root', root,
      '--config', join(root, 'config.json'),
      '--exceptions', join(root, 'exceptions.json'),
      '--baseline', baselinePath,
      '--write-quality-line-baseline',
    ], { encoding: 'utf8' });
    expect(result.status).not.toBe(0);
    expect(result.stderr + result.stdout).toContain('Missing.tsx');
    expect(JSON.parse(readFileSync(baselinePath, 'utf8'))).toEqual(original);
  });
});
