import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error .mjs 모듈
import { collectFiles, listScannablePaths } from '../../scripts/ci-rules/run.mjs';

// 스캔 대상은 git 이 추적하거나 아직 추적 전이지만 무시되지 않은 파일이다.
// .gitignore 로 무시되는 로컬 전용 파일(application-dev.properties 등)은 CI 에 없으므로 검사하지 않는다.
function makeRepo(): string {
  const root = mkdtempSync(join(tmpdir(), 'ci-scan-'));
  execFileSync('git', ['init', '-q'], { cwd: root });
  const res = join(root, 'backend', 'src', 'main', 'resources');
  mkdirSync(res, { recursive: true });
  mkdirSync(join(root, 'frontend', 'src'), { recursive: true });
  writeFileSync(join(root, '.gitignore'), 'backend/src/main/resources/application-dev.properties\n');
  writeFileSync(join(res, 'application.properties'), 'a=b');
  writeFileSync(join(res, 'application-dev.properties'), 'secret=x');
  writeFileSync(join(root, 'frontend', 'src', 'tracked.ts'), 'export {};');
  execFileSync('git', ['add', '.gitignore', 'backend/src/main/resources/application.properties', 'frontend/src/tracked.ts'], { cwd: root });
  writeFileSync(join(root, 'frontend', 'src', 'untracked-new.ts'), 'export {};');
  return root;
}

describe('listScannablePaths', () => {
  it('includes tracked and untracked-but-not-ignored files, and excludes ignored files', () => {
    const set: Set<string> = listScannablePaths(makeRepo());
    expect(set.has('frontend/src/tracked.ts')).toBe(true);
    expect(set.has('frontend/src/untracked-new.ts')).toBe(true);
    expect(set.has('backend/src/main/resources/application.properties')).toBe(true);
    expect(set.has('backend/src/main/resources/application-dev.properties')).toBe(false);
  });
  it('returns null outside a git repository (no filtering)', () => {
    expect(listScannablePaths(mkdtempSync(join(tmpdir(), 'ci-nogit-')))).toBeNull();
  });
});

describe('collectFiles with a scannable set', () => {
  it('skips ignored local files but keeps new untracked sources', () => {
    const root = makeRepo();
    const paths = collectFiles(root, listScannablePaths(root)).map((f: { repoPath: string }) => f.repoPath).sort();
    expect(paths).toEqual([
      'backend/src/main/resources/application.properties',
      'frontend/src/tracked.ts',
      'frontend/src/untracked-new.ts',
    ]);
  });
  it('reads everything when no set is given', () => {
    const root = makeRepo();
    expect(collectFiles(root).map((f: { repoPath: string }) => f.repoPath)).toContain('backend/src/main/resources/application-dev.properties');
  });
});
