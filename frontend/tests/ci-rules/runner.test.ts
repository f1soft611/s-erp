import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeFile } from './helpers';
// @ts-expect-error .mjs 모듈
import { collectFiles, exitCodeOf, formatViolation, loadRules, runRules, toAnnotation, toSummary } from '../../scripts/ci-rules/run.mjs';

const SCRIPT_DIR = join(__dirname, '..', '..', 'scripts', 'ci-rules');
const catalog = [
  { id: 'FAKE-001', name: '가짜', level: 'blocking', fix: '고치세요', tool: 'test' },
  { id: 'FAKE-002', name: '가짜 경고', level: 'warning', fix: '검토하세요', tool: 'test' },
];
const rule = (id: string, line = 1) => ({ id, check: () => [{ line, message: '위반' }] });
const file = (text = 'a\nb\nc') => makeFile('src/a.ts', text);

describe('runRules', () => {
  it('attaches level, fix and tool from the catalog', () => {
    const v = runRules({ files: [file()], rules: [rule('FAKE-001', 3)], config: {}, catalog, exceptions: [] });
    expect(v).toEqual([
      { rule: 'FAKE-001', level: 'blocking', file: 'src/a.ts', line: 3, message: '위반', fix: '고치세요', tool: 'test' },
    ]);
  });
  it('lets config override the level and turn a rule off', () => {
    const warn = runRules({ files: [file()], rules: [rule('FAKE-001')], config: { 'FAKE-001': { level: 'warning' } }, catalog, exceptions: [] });
    expect(warn[0].level).toBe('warning');
    const off = runRules({ files: [file()], rules: [rule('FAKE-001')], config: { 'FAKE-001': { level: 'off' } }, catalog, exceptions: [] });
    expect(off).toEqual([]);
  });
  it('uses repoPath as the reported file when present', () => {
    const f = { ...(file() as object), repoPath: 'frontend/src/a.ts' };
    const v = runRules({ files: [f], rules: [rule('FAKE-001')], config: {}, catalog, exceptions: [] });
    expect(v[0].file).toBe('frontend/src/a.ts');
  });
  it('removes a violation covered by a central exception with a reason', () => {
    const exceptions = [{ rule: 'FAKE-001', file: 'src/a.ts', reason: '검토 완료' }];
    expect(runRules({ files: [file()], rules: [rule('FAKE-001')], config: {}, catalog, exceptions })).toEqual([]);
  });
  it('scopes an exception to a line when line is given', () => {
    const exceptions = [{ rule: 'FAKE-001', file: 'src/a.ts', line: 2, reason: '검토 완료' }];
    const v = runRules({ files: [file()], rules: [rule('FAKE-001', 3)], config: {}, catalog, exceptions });
    expect(v.map((x: { rule: string }) => x.rule).sort()).toEqual(['EXC-002', 'FAKE-001']);
  });
  it('rejects an exception without a reason (blocking) and keeps the violation', () => {
    const exceptions = [{ rule: 'FAKE-001', file: 'src/a.ts', reason: '' }];
    const v = runRules({ files: [file()], rules: [rule('FAKE-001')], config: {}, catalog, exceptions });
    const ids = v.map((x: { rule: string }) => x.rule).sort();
    expect(ids).toEqual(['EXC-001', 'FAKE-001']);
    expect(v.find((x: { rule: string }) => x.rule === 'EXC-001').level).toBe('blocking');
  });
  it('warns about an unused exception', () => {
    const exceptions = [{ rule: 'FAKE-001', file: 'src/none.ts', reason: '예전 예외' }];
    const v = runRules({ files: [file()], rules: [], config: {}, catalog, exceptions });
    expect(v).toHaveLength(1);
    expect(v[0].rule).toBe('EXC-002');
    expect(v[0].level).toBe('warning');
  });
});

describe('report helpers', () => {
  const blocking = { rule: 'FAKE-001', level: 'blocking', file: 'frontend/src/a.ts', line: 3, message: '위반 100%', fix: '고치세요', tool: 'test' };
  const warning = { ...blocking, rule: 'FAKE-002', level: 'warning' };
  it('exitCodeOf fails only for blocking violations', () => {
    expect(exitCodeOf([warning])).toBe(0);
    expect(exitCodeOf([warning, blocking])).toBe(1);
    expect(exitCodeOf([])).toBe(0);
  });
  it('formatViolation shows level, id, location, message, fix and tool', () => {
    const text = formatViolation(blocking);
    for (const part of ['BLOCKING', 'FAKE-001', 'frontend/src/a.ts:3', '위반 100%', '고치세요', 'test']) expect(text).toContain(part);
  });
  it('toAnnotation builds an escaped GitHub annotation', () => {
    expect(toAnnotation(blocking)).toBe('::error file=frontend/src/a.ts,line=3,title=FAKE-001::위반 100%25 — 고치세요');
    expect(toAnnotation(warning).startsWith('::warning ')).toBe(true);
  });
  it('toSummary renders a markdown table', () => {
    const md = toSummary([blocking, warning], { rules: 2, files: 10 });
    expect(md).toContain('| FAKE-001 |');
    expect(md).toContain('차단 1건');
    expect(md).toContain('경고 1건');
  });
});

describe('collectFiles / loadRules', () => {
  it('scans relocated grid package source with its legacy rule path', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-grid-rules-'));
    const dir = join(root, 'frontend', 'packages', 'f1-grid', 'src', 'core');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'F1Grid.tsx'), 'export const grid = 1;');
    const files = collectFiles(root).map((f: { path: string; repoPath: string }) => [f.path, f.repoPath]);
    expect(files).toContainEqual([
      'src/shared/components/f1-grid/core/F1Grid.tsx',
      'frontend/packages/f1-grid/src/core/F1Grid.tsx',
    ]);
  });

  it('collects frontend ts/tsx and backend java with repo relative paths', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-rules-'));
    mkdirSync(join(root, 'frontend', 'src', 'a'), { recursive: true });
    mkdirSync(join(root, 'backend', 'src', 'main', 'java', 'x'), { recursive: true });
    writeFileSync(join(root, 'frontend', 'src', 'a', 'b.tsx'), 'export {};');
    writeFileSync(join(root, 'frontend', 'src', 'd.css'), 'z');
    writeFileSync(join(root, 'backend', 'src', 'main', 'java', 'x', 'C.java'), 'class C {}');
    const files = collectFiles(root).map((f: { path: string; repoPath: string }) => [f.path, f.repoPath]);
    expect(files).toEqual([
      ['src/a/b.tsx', 'frontend/src/a/b.tsx'],
      ['backend/src/main/java/x/C.java', 'backend/src/main/java/x/C.java'],
    ]);
  });
  it('returns [] for a missing rules directory', async () => {
    expect(await loadRules(join(tmpdir(), 'no-such-ci-rules-dir'))).toEqual([]);
  });
});

describe('catalog consistency', () => {
  const catalogJson = JSON.parse(readFileSync(join(SCRIPT_DIR, 'catalog.json'), 'utf8')) as Array<{
    id: string; level: string; implemented: string; fix: string;
  }>;
  it('has unique ids and the required fields', () => {
    const ids = catalogJson.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of catalogJson) {
      for (const key of ['id', 'name', 'description', 'scope', 'level', 'implemented', 'tool', 'source', 'violation', 'allowed', 'exception', 'fix']) {
        expect(c, `${c.id}.${key}`).toHaveProperty(key);
      }
      expect(['blocking', 'warning', 'ai', 'manual', 'pending']).toContain(c.level);
    }
  });
  it('matches the rule files one to one', async () => {
    const files = readdirSync(join(SCRIPT_DIR, 'rules')).filter((n) => n.endsWith('.mjs')).map((n) => n.replace('.mjs', '')).sort();
    const runnerIds = catalogJson.filter((c) => c.implemented === 'runner').map((c) => c.id).sort();
    expect(files).toEqual(runnerIds);
    const rules = await loadRules(join(SCRIPT_DIR, 'rules'));
    expect(rules.map((r: { id: string }) => r.id).sort()).toEqual(runnerIds);
  });
  it('documents every catalog id in docs/ci/ci-rules.md', () => {
    const doc = readFileSync(join(__dirname, '..', '..', '..', 'docs', 'ci', 'ci-rules.md'), 'utf8');
    for (const c of catalogJson) expect(doc, c.id).toContain(c.id);
  });
});

describe('CLI', () => {
  it('does not ignore the default rule runner configuration files', () => {
    const root = join(__dirname, '..', '..', '..');
    const ignoreRules = spawnSync('git', [
      'check-ignore',
      '--no-index',
      '--verbose',
      'frontend/scripts/ci-rules/catalog.json',
      'frontend/scripts/ci-rules/rules.config.json',
      'frontend/scripts/ci-rules/exceptions.json',
    ], { cwd: root, encoding: 'utf8' });

    expect(ignoreRules.stdout).toContain('!scripts/ci-rules/*.json');
    expect(ignoreRules.stdout.trim().split(/\r?\n/)).toHaveLength(3);
  });

  const cli = (root: string, files: Record<string, string>, config = '{}') => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(root, path, '..'), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    writeFileSync(join(root, 'config.json'), config);
    writeFileSync(join(root, 'exceptions.json'), '[]');
    return spawnSync(process.execPath, [
      join(SCRIPT_DIR, 'run.mjs'), '--root', root, '--config', join(root, 'config.json'), '--exceptions', join(root, 'exceptions.json'),
    ], { encoding: 'utf8' });
  };
  it('passes a clean project', () => {
    const r = cli(mkdtempSync(join(tmpdir(), 'ci-cli-')), { 'frontend/src/ok.ts': 'export const a = 1;' });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('통과');
  });
  it('fails on a blocking violation and shows rule id and location', () => {
    const r = cli(mkdtempSync(join(tmpdir(), 'ci-cli-')), { 'frontend/src/pages/Bad.tsx': "await fetch('/x');" });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('API-001');
    expect(r.stdout).toContain('frontend/src/pages/Bad.tsx:1');
  });
  it('does not fail on warning-only violations', () => {
    const r = cli(mkdtempSync(join(tmpdir(), 'ci-cli-')), { 'frontend/src/pages/W.tsx': 'eval(x);' });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('SEC-003');
    expect(r.stdout).toContain('WARNING');
  });
});

describe('review fixes: runner hardening', () => {
  it('fails fast on an invalid level in the config', () => {
    expect(() => runRules({ files: [file()], rules: [rule('FAKE-001')], config: { 'FAKE-001': { level: 'Blocking' } }, catalog, exceptions: [] })).toThrow(/level/);
  });
  it('accepts exception paths written relative to frontend or with backslashes', () => {
    const f = { ...(file() as object), repoPath: 'frontend/src/a.ts' };
    for (const path of ['src/a.ts', 'frontend\\src\\a.ts', 'frontend/src/a.ts']) {
      const v = runRules({ files: [f], rules: [rule('FAKE-001')], config: {}, catalog, exceptions: [{ rule: 'FAKE-001', file: path, reason: '검토 완료' }] });
      expect(v, path).toEqual([]);
    }
  });
  it('does not report exceptions of a rule that is turned off', () => {
    const v = runRules({ files: [file()], rules: [rule('FAKE-001')], config: { 'FAKE-001': { level: 'off' } }, catalog, exceptions: [{ rule: 'FAKE-001', file: 'src/a.ts', reason: '검토 완료' }] });
    expect(v).toEqual([]);
  });
  it('keeps log lines and annotations from being injected through messages or paths', () => {
    const v = { rule: 'SEC-001', level: 'warning', file: 'frontend/src/a,b:c.ts', line: 1, message: '키 a\n::error::x', fix: '고치세요|확인', tool: 't' };
    expect(formatViolation(v)).not.toMatch(/\n::/);
    expect(toAnnotation(v)).toContain('file=frontend/src/a%2Cb%3Ac.ts');
    expect(toAnnotation(v)).not.toContain('\n');
    expect(toSummary([v], { rules: 1, files: 1 })).toContain('고치세요\\|확인');
  });
});
