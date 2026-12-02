import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeFile } from './helpers';
// @ts-expect-error .mjs 모듈
import * as ui008 from '../../scripts/ci-rules/rules/UI-008.mjs';
// @ts-expect-error .mjs 모듈
import { buildChangeDocContext, runRules } from '../../scripts/ci-rules/run.mjs';

const config = JSON.parse(readFileSync('scripts/ci-rules/rules.config.json', 'utf8'));
const catalog = JSON.parse(readFileSync('scripts/ci-rules/catalog.json', 'utf8'));
const options = config['UI-008'];
const CHANGE_DOC_PATH = 'backend/src/main/java/egovframework/let/system/history/change/service/ChangeDoc.java';
const realChangeDoc = readFileSync(`../${CHANGE_DOC_PATH}`, 'utf8');
const ctx = { changeDocNames: new Set(['SALES_ORDER', 'SALES_QUOTATION']), changeDocReferenced: new Set(['SALES_ORDER']) };
const panel = (history: string) => `export const A = () => <PostDetailPanel title='x'>${history}</PostDetailPanel>;`;
const PATH = 'src/pages/sales/foo/FooDetailPanel.tsx';
const check = (path: string, text: string, c: object = ctx) => ui008.check(makeFile(path, text), options, c) as { line: number; message: string }[];
const src = (path: string, text: string) => ({ ...(makeFile(path, text) as object), repoPath: `frontend/${path}` });

describe('UI-008 상세 패널 변경 이력', () => {
  it('flags_postDetailPanel_withoutChangeHistoryPanel', () => {
    const hits = check(PATH, panel('본문'));
    expect(hits).toHaveLength(1);
    expect(hits[0].message).toContain('ChangeHistoryPanel');
  });

  it('flags_docTypeExpression_notLiteral', () => {
    expect(check(PATH, panel('<ChangeHistoryPanel docType={type} docId={1} />'))).toHaveLength(1);
  });

  it('flags_docTypeNotInChangeDoc', () => {
    expect(check(PATH, panel('<ChangeHistoryPanel docType="UNKNOWN" docId={1} />'))).toHaveLength(1);
  });

  it('flags_docTypeNotReferencedByBackend', () => {
    expect(check(PATH, panel('<ChangeHistoryPanel docType="SALES_QUOTATION" docId={1} />'))).toHaveLength(1);
  });

  it('passes_whenRegisteredAndReferenced', () => {
    expect(check(PATH, panel('<ChangeHistoryPanel docType="SALES_ORDER" docId={1} />'))).toEqual([]);
    expect(check(PATH, panel("<ChangeHistoryPanel docType={'SALES_ORDER'} docId={1} />"))).toEqual([]);
  });

  it('ignores_filesWithoutPostDetailPanel', () => {
    expect(check('src/pages/sales/foo/Other.tsx', 'export const A = () => <div />;')).toEqual([]);
  });

  it('exemptsGroupwareDirs', () => {
    expect(check('src/pages/groupware/community/notice/Notice.tsx', panel('본문'))).toEqual([]);
  });

  it('baselineFreezes_salesFourPanelsMaterialsQuality_andReportsNew', () => {
    const frozen = JSON.parse(readFileSync('scripts/ci-rules/baseline.json', 'utf8'))['UI-008'] as string[];
    expect(frozen.filter((p) => p.includes('/pages/sales/'))).toHaveLength(4);
    expect(frozen.filter((p) => p.includes('/pages/materials/'))).toHaveLength(5);
    expect(frozen.filter((p) => p.includes('/pages/quality/'))).toHaveLength(1);
    expect(frozen.some((p) => p.includes('SalesOrder') || p.includes('groupware'))).toBe(false);

    const old = 'src/pages/materials/order/status/components/OldPanel.tsx';
    const fresh = 'src/pages/sales/new/status/NewPanel.tsx';
    const javaFile = (path: string, text: string) => ({ ...(makeFile(path, text) as object), repoPath: path });
    const backend = [
      javaFile(CHANGE_DOC_PATH, realChangeDoc),
      javaFile('backend/src/main/java/a/OrderServiceImpl.java', 'class O { void f() { h.recordUpdate(ChangeDoc.SALES_ORDER, 1); } }'),
    ];
    const run = (files: unknown[], baseline: object) =>
      runRules({ files: [...backend, ...files], rules: [ui008], config, catalog, exceptions: [], baseline }) as { rule: string; level: string; file: string }[];
    const baseline = { 'UI-008': [`frontend/${old}`] };
    const v = run([src(old, panel('x')), src(fresh, panel('x'))], baseline);
    expect(v.find((x) => x.file === `frontend/${old}`)?.level).toBe('warning');
    expect(v.find((x) => x.file === `frontend/${fresh}`)?.level).toBe('blocking');
    const resolved = run([src(old, panel('<ChangeHistoryPanel docType="SALES_ORDER" docId={1} />'))], baseline);
    expect(resolved.map((x) => x.rule)).toEqual(['EXC-003']);
  });

  it('ctx_parsesChangeDocEnumAndReferences', () => {
    const java = (path: string, text: string) => ({ ...(makeFile(path, text) as object), repoPath: path });
    const built = buildChangeDocContext([
      java(CHANGE_DOC_PATH, realChangeDoc),
      java('backend/src/main/java/a/FooServiceImpl.java', 'class F { void f() { history.recordUpdate(ChangeDoc.SALES_ORDER, 1); // ChangeDoc.COMMENTED\n } }'),
      java('backend/src/main/java/a/Bar.java', 'class B { Object o = ChangeDoc.OTHER_DOC; }'),
    ]) as { changeDocNames: Set<string>; changeDocReferenced: Set<string> };
    expect(built.changeDocNames.has('SALES_ORDER')).toBe(true);
    expect(built.changeDocNames.has('ChangeDoc')).toBe(false);
    expect([...built.changeDocReferenced].sort()).toEqual(['OTHER_DOC', 'SALES_ORDER']);
    expect((buildChangeDocContext([]) as { changeDocNames: Set<string> }).changeDocNames.size).toBe(0);
  });

  it('level_isBlocking', () => {
    const entry = catalog.find((c: { id: string }) => c.id === 'UI-008');
    expect(entry.level).toBe('blocking');
    expect(entry.implemented).toBe('runner');
    expect(options).toMatchObject({ baseline: true, baselineLevel: 'warning', exemptDirs: ['src/pages/groupware/'] });
  });
});
