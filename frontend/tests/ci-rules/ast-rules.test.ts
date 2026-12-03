import { describe, expect, it } from 'vitest';
import { run } from './helpers';
// @ts-expect-error .mjs 모듈
import * as api001 from '../../scripts/ci-rules/rules/API-001.mjs';
// @ts-expect-error .mjs 모듈
import * as ui001 from '../../scripts/ci-rules/rules/UI-001.mjs';
// @ts-expect-error .mjs 모듈
import * as ui002 from '../../scripts/ci-rules/rules/UI-002.mjs';
// @ts-expect-error .mjs 모듈
import * as ui003 from '../../scripts/ci-rules/rules/UI-003.mjs';
// @ts-expect-error .mjs 모듈
import * as ux001 from '../../scripts/ci-rules/rules/UX-001.mjs';
// @ts-expect-error .mjs 모듈
import * as ui009 from '../../scripts/ci-rules/rules/UI-009.mjs';
// @ts-expect-error .mjs 모듈
import * as lib001 from '../../scripts/ci-rules/rules/LIB-001.mjs';

const PAGE = 'src/pages/a/Page.tsx';

describe('API-001 직접 API 호출', () => {
  const opts = { allowedDirs: ['src/shared/services/'] };
  it('flags fetch with the right line', () => {
    const v = run(api001, PAGE, "const a = 1;\nawait fetch('/x');", opts);
    expect(v).toHaveLength(1);
    expect(v[0].line).toBe(2);
  });
  it('flags window.fetch, axios import and XMLHttpRequest', () => {
    expect(run(api001, PAGE, "window.fetch('/x');", opts)).toHaveLength(1);
    expect(run(api001, PAGE, "import axios from 'axios';", opts)).toHaveLength(1);
    expect(run(api001, PAGE, 'const x = new XMLHttpRequest();', opts)).toHaveLength(1);
  });
  it('allows allowedDirs, comments, strings and refetch()', () => {
    expect(run(api001, 'src/shared/services/apiClient.ts', "await fetch('/x');", opts)).toEqual([]);
    expect(run(api001, PAGE, "// fetch('/x')\nconst s = 'fetch(x)';\nrefetch(1);", opts)).toEqual([]);
  });
  it('works without options', () => {
    expect(run(api001, PAGE, 'const a = 1;')).toEqual([]);
  });
});

describe('UI-001 공통 Dialog', () => {
  const opts = {
    replacements: [{ component: 'Dialog', use: 'CommonDialog', allowedFiles: ['src/shared/components/CommonDialog.tsx'] }],
  };
  it('flags Dialog import and names the replacement', () => {
    const v = run(ui001, PAGE, "import { Box, Dialog } from '@mui/material';", opts);
    expect(v).toHaveLength(1);
    expect(v[0].message).toContain('CommonDialog');
  });
  it('reports the line of the specifier in a multi-line import', () => {
    const v = run(ui001, PAGE, "import {\n  Box,\n  Dialog,\n} from '@mui/material';", opts);
    expect(v.map((x) => x.line)).toEqual([3]);
  });
  it('flags alias, default import of the sub path and re-export', () => {
    expect(run(ui001, PAGE, "import { Dialog as D } from '@mui/material';", opts)).toHaveLength(1);
    expect(run(ui001, PAGE, "import Dialog from '@mui/material/Dialog';", opts)).toHaveLength(1);
    expect(run(ui001, PAGE, "export { Dialog } from '@mui/material';", opts)).toHaveLength(1);
  });
  it('allows type imports, similar names and allowedFiles', () => {
    expect(run(ui001, PAGE, "import type { DialogProps } from '@mui/material/Dialog';", opts)).toEqual([]);
    expect(run(ui001, PAGE, "import { DialogTitle } from '@mui/material';", opts)).toEqual([]);
    expect(run(ui001, 'src/shared/components/CommonDialog.tsx', "import { Dialog } from '@mui/material';", opts)).toEqual([]);
  });
  it('passes when replacements are missing', () => {
    expect(run(ui001, PAGE, "import { Dialog } from '@mui/material';")).toEqual([]);
  });
});

describe('UI-002 공통 Grid / LIB-001 금지 라이브러리', () => {
  const opts = { modules: [{ name: 'ag-grid-community', reason: 'F1Grid를 사용하세요' }] };
  it('flags named, side-effect sub path, dynamic, require and re-export', () => {
    expect(run(ui002, PAGE, "import { A } from 'ag-grid-community';", opts)).toHaveLength(1);
    expect(run(ui002, PAGE, "import 'ag-grid-community/styles/a.css';", opts)).toHaveLength(1);
    expect(run(ui002, PAGE, "const g = await import('ag-grid-community');", opts)).toHaveLength(1);
    expect(run(ui002, PAGE, "const g = require('ag-grid-community');", opts)).toHaveLength(1);
    expect(run(ui002, PAGE, "export * from 'ag-grid-community';", opts)).toHaveLength(1);
  });
  it('includes the reason in the message', () => {
    expect(run(ui002, PAGE, "import x from 'ag-grid-community';", opts)[0].message).toContain('F1Grid');
  });
  it('does not match modules that only share a prefix or commented imports', () => {
    expect(run(ui002, PAGE, "import x from 'ag-grid-community-extras';", opts)).toEqual([]);
    expect(run(ui002, PAGE, "// import x from 'ag-grid-community';", opts)).toEqual([]);
  });
  it('honors allowedFiles and passes with empty or missing modules', () => {
    const o = { ...opts, allowedFiles: ['src/legacy/G.tsx'] };
    expect(run(ui002, 'src/legacy/G.tsx', "import x from 'ag-grid-community';", o)).toEqual([]);
    expect(run(ui002, PAGE, "import x from 'ag-grid-community';", { modules: [] })).toEqual([]);
    expect(run(lib001, PAGE, "import x from 'anything';")).toEqual([]);
  });
  it('LIB-001 uses its own module list', () => {
    expect(run(lib001, PAGE, "import x from 'moment';", { modules: [{ name: 'moment', reason: 'dayjs 사용' }] })).toHaveLength(1);
  });
});

describe('UI-003 브라우저 기본 대화상자', () => {
  it('flags window.confirm / alert / prompt and bare alert()', () => {
    expect(run(ui003, PAGE, "window.confirm('x');")).toHaveLength(1);
    expect(run(ui003, PAGE, "globalThis.alert('x');")).toHaveLength(1);
    expect(run(ui003, PAGE, "prompt('x');")).toHaveLength(1);
    expect(run(ui003, PAGE, "alert('x');")).toHaveLength(1);
  });
  it('allows the confirm hook, event.prompt() and comments', () => {
    expect(run(ui003, PAGE, 'const ok = await confirm({ title: "t" });')).toEqual([]);
    expect(run(ui003, PAGE, 'await installEvent.prompt();')).toEqual([]);
    expect(run(ui003, PAGE, "// window.confirm('x')")).toEqual([]);
  });
});

describe('UX-001 연결 실패 메시지 건너뛰기', () => {
  it('flags skipping the message on a network error in a page', () => {
    const v = run(ux001, 'src/pages/a/useX.ts', 'try {} catch (e) {\n  if (!isApiNetworkError(e)) setError(msg);\n}');
    expect(v.map((x) => x.line)).toEqual([2]);
  });
  it('flags the block form too', () => {
    expect(run(ux001, 'src/pages/a/useX.ts', 'if (!isApiNetworkError(e)) {\n  setError(msg);\n}')).toHaveLength(1);
  });
  it('allows always setting the message, other conditions and comments', () => {
    expect(run(ux001, 'src/pages/a/useX.ts', 'setError(msg);')).toEqual([]);
    expect(run(ux001, 'src/pages/a/useX.ts', 'if (!isApiNetworkError(e)) logIt(e);')).toEqual([]);
    expect(run(ux001, 'src/pages/a/useX.ts', '// if (!isApiNetworkError(e)) setError(msg);')).toEqual([]);
  });
  it('does not check files outside src/pages', () => {
    expect(run(ux001, 'src/shared/hooks/useX.ts', 'if (!isApiNetworkError(e)) setError(msg);')).toEqual([]);
  });
});

describe('review fixes: local names that shadow globals', () => {
  it('API-001 ignores a parameter or local named fetch', () => {
    expect(run(api001, PAGE, 'export function a(fetch: () => void) { fetch(); }')).toEqual([]);
    expect(run(api001, PAGE, 'const fetch = makeFetch(); fetch();')).toEqual([]);
    expect(run(api001, PAGE, "import { fetch } from './mock'; fetch();")).toEqual([]);
  });
  it('UI-003 ignores a parameter or local named alert', () => {
    expect(run(ui003, PAGE, 'function a(alert: (m: string) => void) { alert("ok"); }')).toEqual([]);
  });
  it('UX-001 does not flag when the else branch also saves the message', () => {
    expect(run(ux001, 'src/pages/a/useX.ts', 'if (!isApiNetworkError(e)) { setError(a); } else { setError(b); }')).toEqual([]);
  });
});

describe('UI-009 이동 주소 대상 ID 노출 금지', () => {
  const opts = { allowedParams: ['pushNotificationId'] };
  it('flags string and template route paths carrying an id query', () => {
    expect(run(ui009, PAGE, "navigate('/groupware/doc/write?approvalId=1');", opts)).toHaveLength(1);
    expect(run(ui009, PAGE, 'navigate(`/sales/order/status?salesOrderId=${id}`);', opts)).toHaveLength(1);
    expect(run(ui009, PAGE, "const p = '/a/b?x=1&roomId=2';", opts)).toHaveLength(1);
  });
  it('reports the line of the literal', () => {
    const v = run(ui009, PAGE, "const a = 1;\nnavigate('/m?messageId=3');", opts);
    expect(v[0].line).toBe(2);
  });
  it('allows state navigation, short links, server api paths and allowedParams', () => {
    expect(run(ui009, PAGE, "navigate('/sales/order/status', { state: { shortLinkDetail: { contentId: 1 } } });", opts)).toEqual([]);
    expect(run(ui009, PAGE, "navigate('/s/abc');", opts)).toEqual([]);
    expect(run(ui009, PAGE, "apiGet('/api/v1/approvals?approvalId=1');", opts)).toEqual([]);
    expect(run(ui009, PAGE, "navigate('/groupware/notifications?pushNotificationId=5');", opts)).toEqual([]);
  });
  it('ignores non-id queries, comments and test files outside src', () => {
    expect(run(ui009, PAGE, "navigate('/a?scope=x');\n// '/a?approvalId=1'", opts)).toEqual([]);
    expect(run(ui009, 'tests/x.test.ts', "navigate('/a?approvalId=1');", opts)).toEqual([]);
  });
});
