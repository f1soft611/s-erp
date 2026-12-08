import { describe, expect, it } from 'vitest';
import { makeFile, run } from './helpers';
// @ts-expect-error .mjs 모듈
import * as be002 from '../../scripts/ci-rules/rules/BE-002.mjs';
// @ts-expect-error .mjs 모듈
import * as ui004 from '../../scripts/ci-rules/rules/UI-004.mjs';
// @ts-expect-error .mjs 모듈
import * as qual001 from '../../scripts/ci-rules/rules/QUAL-001.mjs';
// @ts-expect-error .mjs 모듈
import * as doc002 from '../../scripts/ci-rules/rules/DOC-002.mjs';
// @ts-expect-error .mjs 모듈
import { runRules } from '../../scripts/ci-rules/run.mjs';

const VO = 'backend/src/main/java/egovframework/let/a/domain/model/AVO.java';
const CTRL = 'backend/src/main/java/egovframework/let/a/controller/AController.java';

describe('BE-002 컨트롤러가 쓰는 VO의 @Schema', () => {
  const catalog = [{ id: 'BE-002', level: 'warning', fix: 'x', tool: 't' }];
  const go = (voText: string, ctrlText: string) =>
    runRules({
      files: [
        { ...(makeFile(VO, voText) as object), repoPath: VO },
        { ...(makeFile(CTRL, ctrlText) as object), repoPath: CTRL },
      ],
      rules: [{ id: 'BE-002', check: be002.check, appliesTo: 'source' }],
      config: {},
      catalog,
      exceptions: [],
    });
  it('flags a VO used by a controller without @Schema', () => {
    const v = go('public class AVO {}', 'public class AController { public AVO get(AVO vo) { return vo; } }');
    expect(v).toHaveLength(1);
    expect(v[0].file).toBe(VO);
  });
  it('allows a VO with @Schema', () => {
    expect(go('@Schema(description="a")\npublic class AVO {}', 'class AController { AVO get() { return null; } }')).toEqual([]);
  });
  it('allows a VO that no controller references, and ignores names in comments or strings', () => {
    expect(go('public class AVO {}', 'class AController { }')).toEqual([]);
    expect(go('public class AVO {}', '// AVO\nclass AController { String s = "AVO"; }')).toEqual([]);
  });
  it('only checks VO classes under domain/model', () => {
    expect(run(be002, 'backend/src/main/java/a/service/AVO.java', 'class AVO {}', {})).toEqual([]);
  });
});

describe('UI-004 theme 밖의 #hex 색상', () => {
  const P = 'src/pages/a/B.tsx';
  it('flags hex colors in strings, with the right line', () => {
    expect(run(ui004, P, "const a = '#475569';").map((x) => x.line)).toEqual([1]);
    expect(run(ui004, P, 'const a = <Box sx={{\n  color: "#FFF",\n  background: `linear-gradient(#e2e8f0, #fff)`,\n}} />;').map((x) => x.line)).toEqual([2, 3]);
    expect(run(ui004, P, "const a = '#12345678';")).toHaveLength(1);
  });
  it('allows theme files, tokens, anchors and comments', () => {
    expect(run(ui004, 'src/theme/theme.ts', "const a = '#475569';")).toEqual([]);
    expect(run(ui004, P, "const a = theme.palette.primary.main;\nconst b = '#section';\nconst c = 'issue #123';")).toEqual([]);
    expect(run(ui004, P, "// '#475569'")).toEqual([]);
  });
  it('ignores files outside src', () => {
    expect(run(ui004, 'scripts/a.ts', "const a = '#475569';")).toEqual([]);
  });
});

describe('QUAL-001 파일 길이', () => {
  const text = (n: number) => `${'const a = 1;\n'.repeat(n)}`;
  it('flags files longer than maxLines (default 1000)', () => {
    expect(run(qual001, 'src/A.tsx', text(1001))).toHaveLength(1);
    expect(run(qual001, 'backend/src/main/java/A.java', text(1500), { maxLines: 1200 })).toHaveLength(1);
  });
  it('allows files within the limit and non source files', () => {
    expect(run(qual001, 'src/A.tsx', text(1000))).toEqual([]);
    expect(run(qual001, 'backend/src/main/resources/a.properties', text(5000))).toEqual([]);
  });
});

describe('DOC-002 날짜 문서 파일명', () => {
  const entry = (path: string) => ({ path, repoPath: path, text: '', ast: null, code: null, pathOnly: true });
  const c = (path: string) => doc002.check(entry(path), {}, { allPaths: new Set([path]) });
  it('declares appliesTo paths', () => {
    expect(doc002.appliesTo).toBe('paths');
  });
  it('allows the Korean three types that match the folder', () => {
    expect(c('docs/directions/20261130/20261130_008_CI_규칙검사_작업지시서.md')).toEqual([]);
    expect(c('docs/plan/20261130/20261130_008_CI_규칙검사_계획서.md')).toEqual([]);
    expect(c('docs/spec/20261130/20261130_008_CI_규칙검사_상세사양서.md')).toEqual([]);
  });
  it('flags English suffixes, wrong type for the folder, and a date that differs from the folder', () => {
    expect(c('docs/spec/20261016/20261016_011_document_notice_spec.md')).toHaveLength(1);
    expect(c('docs/plan/20261130/20261130_008_CI_규칙검사_작업지시서.md')).toHaveLength(1);
    expect(c('docs/spec/20261130/20261129_008_CI_규칙검사_상세사양서.md')).toHaveLength(1);
  });
  it('ignores samples at the folder root, non md files and other folders', () => {
    expect(c('docs/spec/sample_상세사양서.md')).toEqual([]);
    expect(c('docs/spec/20261130/attachment.png')).toEqual([]);
    expect(c('docs/result/20261130/x/a.md')).toEqual([]);
  });
});

// @ts-expect-error .mjs 모듈
import * as ui010 from '../../scripts/ci-rules/rules/UI-010.mjs';

describe('UI-010 저장 후 그리드 재마운트 키는 매번 고유', () => {
  const P = 'src/pages/co/x/hooks/useEditor.ts';
  it('flags a key that repeats for the same item', () => {
    const hits = run(ui010, P, 'setLoadKey(k);\napplyContent(h, rows, `item-${saved.id}`);');
    expect(hits.map((x) => x.line)).toEqual([2]);
  });
  it('allows keys with Date.now() or a counter ref', () => {
    expect(run(ui010, P, 'setLoadKey(k);\na(`item-${id}-${Date.now()}`);\nb(`new-${Date.now()}`);\nc(`item-${id}-a${applySeq.current}`);')).toEqual([]);
  });
  it('ignores files that do not use setLoadKey or are outside src/pages', () => {
    expect(run(ui010, P, 'a(`item-${id}`);')).toEqual([]);
    expect(run(ui010, 'src/shared/x.ts', 'setLoadKey(k); a(`item-${id}`);')).toEqual([]);
  });
});
