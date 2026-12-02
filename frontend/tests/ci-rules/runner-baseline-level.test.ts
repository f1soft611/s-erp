import { describe, expect, it } from 'vitest';
import { makeFile } from './helpers';
// @ts-expect-error .mjs 모듈
import { exitCodeOf, runRules } from '../../scripts/ci-rules/run.mjs';

const catalog = [{ id: 'FAKE-001', level: 'blocking', fix: '고치세요', tool: 't' }];
const rule = { id: 'FAKE-001', check: (f: { path: string }) => (f.path.includes('bad') ? [{ line: 1, message: '위반' }] : []) };
const src = (path: string) => ({ ...(makeFile(path, 'x') as object), repoPath: path });
const baseline = { 'FAKE-001': ['src/bad1.ts'] };
const run = (config: object, files: unknown[], extra: object = {}) =>
  runRules({ files, rules: [rule], config, catalog, exceptions: [], baseline, ...extra });
type V = { rule: string; level: string; file: string; message: string };

describe('baselineLevel: warning', () => {
  const config = { 'FAKE-001': { baseline: true, baselineLevel: 'warning' } };

  it('reports baseline files as warnings with the frozen notice and keeps new files blocking', () => {
    const v: V[] = run(config, [src('src/bad1.ts'), src('src/bad2.ts')]);
    const frozen = v.find((x) => x.file === 'src/bad1.ts');
    const fresh = v.find((x) => x.file === 'src/bad2.ts');
    expect(frozen?.level).toBe('warning');
    expect(frozen?.message).toContain('위반');
    expect(frozen?.message).toContain('기존 화면: 기준선 동결');
    expect(fresh?.level).toBe('blocking');
    expect(fresh?.message).toBe('위반');
  });

  it('does not fail the exit code when only frozen warnings remain', () => {
    expect(exitCodeOf(run(config, [src('src/bad1.ts')]))).toBe(0);
    expect(exitCodeOf(run(config, [src('src/bad1.ts'), src('src/bad2.ts')]))).toBe(1);
  });

  it('keeps the legacy behavior (silently ignored) without the option', () => {
    const v: V[] = run({ 'FAKE-001': { baseline: true } }, [src('src/bad1.ts'), src('src/bad2.ts')]);
    expect(v.map((x) => x.file)).toEqual(['src/bad2.ts']);
  });

  it('still reports EXC-003 for a resolved baseline entry', () => {
    const v: V[] = run(config, [src('src/good.ts')], { baseline: { 'FAKE-001': ['src/good.ts'] } });
    expect(v.map((x) => x.rule)).toEqual(['EXC-003']);
  });

  it('lets a rule exception suppress the frozen warning', () => {
    const v: V[] = run(config, [src('src/bad1.ts')], { exceptions: [{ rule: 'FAKE-001', file: 'src/bad1.ts', reason: '사유' }] });
    expect(v).toEqual([]);
  });

  it('reports nothing when the rule is off', () => {
    const v: V[] = run({ 'FAKE-001': { level: 'off', baseline: true, baselineLevel: 'warning' } }, [src('src/bad1.ts')]);
    expect(v).toEqual([]);
  });
});
