import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeFile } from './helpers';
// @ts-expect-error .mjs 모듈
import * as ui007 from '../../scripts/ci-rules/rules/UI-007.mjs';
// @ts-expect-error .mjs 모듈
import { runRules } from '../../scripts/ci-rules/run.mjs';

const PANEL = "export const A = () => <PostDetailPanel title='x'>본문</PostDetailPanel>;";
const WITH_COMMENTS = "export const A = () => <PostDetailPanel title='x'><OwnerCommentsSection ownerType='SALES_ORDER' ownerId='1' /></PostDetailPanel>;";
const config = JSON.parse(readFileSync('scripts/ci-rules/rules.config.json', 'utf8'));
const catalog = JSON.parse(readFileSync('scripts/ci-rules/catalog.json', 'utf8'));
const options = config['UI-007'];
const check = (path: string, text: string) => ui007.check(makeFile(path, text), options) as { line: number; message: string }[];
const src = (path: string, text: string) => ({ ...(makeFile(path, text) as object), repoPath: `frontend/${path}` });

describe('UI-007 상세 패널 공통 댓글', () => {
  it('flags_postDetailPanel_withoutOwnerCommentsSection', () => {
    const hits = check('src/pages/sales/foo/FooDetailPanel.tsx', PANEL);
    expect(hits).toHaveLength(1);
    expect(hits[0].message).toContain('OwnerCommentsSection');
  });

  it('passes_whenOwnerCommentsSectionUsed', () => {
    expect(check('src/pages/sales/foo/FooDetailPanel.tsx', WITH_COMMENTS)).toEqual([]);
  });

  it('ignores_filesWithoutPostDetailPanel', () => {
    expect(check('src/pages/sales/foo/Other.tsx', 'export const A = () => <div />;')).toEqual([]);
  });

  it('exemptsGroupwareDirs', () => {
    expect(check('src/pages/groupware/community/notice/Notice.tsx', PANEL)).toEqual([]);
  });

  it('baselineFreezesExistingFiles_andReportsNewOnes', () => {
    const old = 'src/pages/materials/order/status/components/OldPanel.tsx';
    const fresh = 'src/pages/sales/new/status/NewPanel.tsx';
    const run = (files: unknown[], baseline: object) =>
      runRules({ files, rules: [ui007], config, catalog, exceptions: [], baseline }) as { rule: string; level: string; file: string }[];
    const baseline = { 'UI-007': [`frontend/${old}`] };
    const v = run([src(old, PANEL), src(fresh, PANEL)], baseline);
    expect(v.find((x) => x.file === `frontend/${old}`)?.level).toBe('warning');
    expect(v.find((x) => x.file === `frontend/${fresh}`)?.level).toBe('blocking');
    const resolved = run([src(old, WITH_COMMENTS)], baseline);
    expect(resolved.map((x) => x.rule)).toEqual(['EXC-003']);
  });

  it('level_isBlocking', () => {
    const entry = catalog.find((c: { id: string }) => c.id === 'UI-007');
    expect(entry.level).toBe('blocking');
    expect(entry.implemented).toBe('runner');
    expect(options).toMatchObject({ baseline: true, baselineLevel: 'warning', exemptDirs: ['src/pages/groupware/'] });
  });
});
