import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { run } from './helpers';
// @ts-expect-error .mjs 모듈
import * as arch002 from '../../scripts/ci-rules/rules/ARCH-002.mjs';
// @ts-expect-error .mjs 모듈
import * as arch003 from '../../scripts/ci-rules/rules/ARCH-003.mjs';
// @ts-expect-error .mjs 모듈
import * as arch004 from '../../scripts/ci-rules/rules/ARCH-004.mjs';
// @ts-expect-error .mjs 모듈
import * as api002 from '../../scripts/ci-rules/rules/API-002.mjs';
// @ts-expect-error .mjs 모듈
import * as ui005 from '../../scripts/ci-rules/rules/UI-005.mjs';
// @ts-expect-error .mjs 모듈
import * as ui006 from '../../scripts/ci-rules/rules/UI-006.mjs';
// @ts-expect-error .mjs 모듈
import * as be001 from '../../scripts/ci-rules/rules/BE-001.mjs';
// @ts-expect-error .mjs 모듈
import * as sec005 from '../../scripts/ci-rules/rules/SEC-005.mjs';
// @ts-expect-error .mjs 모듈
import * as sec006 from '../../scripts/ci-rules/rules/SEC-006.mjs';

const CTRL = 'backend/src/main/java/egovframework/let/a/controller/AController.java';
const IMPL = 'backend/src/main/java/egovframework/let/a/service/impl/AServiceImpl.java';

describe('ARCH-002 백엔드 계층 의존', () => {
  it('flags a controller importing a mapper/repository/dao', () => {
    expect(run(arch002, CTRL, 'import egovframework.let.a.domain.repository.AMapper;\nclass A {}')).toHaveLength(1);
    expect(run(arch002, CTRL, 'import egovframework.let.a.mapper.AMapper;')).toHaveLength(1);
    expect(run(arch002, CTRL, 'import egovframework.let.a.dao.ADao;')).toHaveLength(1);
  });
  it('flags a service importing a controller', () => {
    expect(run(arch002, IMPL, 'import egovframework.let.a.controller.AController;')).toHaveLength(1);
  });
  it('allows the normal direction, comments and other layers', () => {
    expect(run(arch002, CTRL, 'import egovframework.let.a.service.AService;')).toEqual([]);
    expect(run(arch002, IMPL, 'import egovframework.let.a.domain.repository.AMapper;')).toEqual([]);
    expect(run(arch002, CTRL, '// import egovframework.let.a.mapper.AMapper;')).toEqual([]);
  });
});

describe('SEC-005 Mapper XML ${}', () => {
  const X = 'backend/src/main/resources/egovframework/mapper/let/A_SQL.xml';
  it('flags ${} string substitution with its line', () => {
    const v = run(sec005, X, '<select>\n  select * from t where a = ${name}\n</select>');
    expect(v.map((x) => x.line)).toEqual([2]);
  });
  it('allows #{} bindings, xml comments and non-mapper files', () => {
    expect(run(sec005, X, '<select>select * from t where a = #{name}</select>')).toEqual([]);
    expect(run(sec005, X, '<!-- ${name} 설명 -->\n<select/>')).toEqual([]);
    expect(run(sec005, 'backend/src/main/resources/logback-spring.xml', '<a>${LOG}</a>')).toEqual([]);
  });
});

describe('ARCH-003 shared → pages 역의존', () => {
  it('flags shared importing pages (relative)', () => {
    expect(run(arch003, 'src/shared/components/A.tsx', "import { X } from '../../pages/sales/x';")).toHaveLength(1);
  });
  it('allows shared → shared and pages → shared', () => {
    expect(run(arch003, 'src/shared/components/A.tsx', "import { X } from '../hooks/useX';")).toEqual([]);
    expect(run(arch003, 'src/pages/sales/A.tsx', "import { X } from '../../shared/hooks/useX';")).toEqual([]);
  });
});

describe('ARCH-004 도메인 간 pages import', () => {
  it('flags a page importing another domain', () => {
    expect(run(arch004, 'src/pages/sales/order/A.tsx', "import { X } from '../../hr/department/x';")).toHaveLength(1);
  });
  it('allows the same domain and shared', () => {
    expect(run(arch004, 'src/pages/sales/order/A.tsx', "import { X } from '../shared/x';")).toEqual([]);
    expect(run(arch004, 'src/pages/sales/order/A.tsx', "import { X } from '../../../shared/x';")).toEqual([]);
  });
  it('keeps stock sources independent of other page domains', () => {
    const root = join(process.cwd(), 'src', 'pages', 'stock');
    const sourceFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
      .flatMap((entry) => entry.isDirectory() ? sourceFiles(join(dir, entry.name)) : /\.(ts|tsx)$/.test(entry.name) ? [join(dir, entry.name)] : []);
    const violations = sourceFiles(root).flatMap((file) => {
      const path = relative(process.cwd(), file).replace(/\\/g, '/');
      return run(arch004, path, readFileSync(file, 'utf8')).map((hit) => `${path}:${hit.line}`);
    });
    expect(violations).toEqual([]);
  });
});

describe('API-002 서비스 계층 경유', () => {
  it('flags apiClient imported from a page component or hook', () => {
    expect(run(api002, 'src/pages/a/B.tsx', "import { apiGet } from '../../shared/services/apiClient';")).toHaveLength(1);
    expect(run(api002, 'src/pages/a/hooks/useB.ts', "import { apiGet } from '../../../shared/services/apiClient';")).toHaveLength(1);
  });
  it('allows apiClient inside a services folder and other files', () => {
    expect(run(api002, 'src/pages/a/services/b.service.ts', "import { apiGet } from '../../../shared/services/apiClient';")).toEqual([]);
    expect(run(api002, 'src/shared/components/A.tsx', "import { apiGet } from '../services/apiClient';")).toEqual([]);
  });
});

describe('UI-005 공통 알림·로딩 대신 직접 사용', () => {
  it('flags Snackbar and CircularProgress elements in pages', () => {
    expect(run(ui005, 'src/pages/a/B.tsx', 'const a = <Snackbar open />;')).toHaveLength(1);
    expect(run(ui005, 'src/pages/a/B.tsx', 'const a = <CircularProgress size={16} />;')).toHaveLength(1);
  });
  it('allows shared components and other elements', () => {
    expect(run(ui005, 'src/shared/context/N.tsx', 'const a = <Snackbar open />;')).toEqual([]);
    expect(run(ui005, 'src/pages/a/B.tsx', 'const a = <AppLoadingSpinner />;')).toEqual([]);
  });
});

describe('UI-006 disableBodyGutters ↔ COMMON_DIALOG_BODY_PADDING', () => {
  it('flags disableBodyGutters without the padding constant in the same file', () => {
    const v = run(ui006, 'src/pages/a/B.tsx', 'const a = (\n  <CommonDialog disableBodyGutters />\n);');
    expect(v.map((x) => x.line)).toEqual([2]);
  });
  it('allows it when the constant is used or the prop is absent', () => {
    expect(run(ui006, 'src/pages/a/B.tsx', 'const a = <CommonDialog disableBodyGutters sx={{ p: COMMON_DIALOG_BODY_PADDING }} />;')).toEqual([]);
    expect(run(ui006, 'src/pages/a/B.tsx', 'const a = <CommonDialog />;')).toEqual([]);
  });
});

describe('BE-001 System.out / printStackTrace', () => {
  it('flags System.out, System.err and printStackTrace', () => {
    expect(run(be001, CTRL, 'System.out.println("x");')).toHaveLength(1);
    expect(run(be001, CTRL, 'System.err.print("x");')).toHaveLength(1);
    expect(run(be001, CTRL, 'e.printStackTrace();')).toHaveLength(1);
  });
  it('allows loggers, comments and strings', () => {
    expect(run(be001, CTRL, 'log.info("x");')).toEqual([]);
    expect(run(be001, CTRL, '// System.out.println("x");\nString s = "e.printStackTrace()";')).toEqual([]);
  });
});

describe('SEC-006 properties 비밀 값', () => {
  const P = 'backend/src/main/resources/application-dev.properties';
  it('flags real looking values and hard coded defaults', () => {
    expect(run(sec006, P, 'Globals.db.Password=Sup3rS3cret99')).toHaveLength(1);
    expect(run(sec006, P, 'Globals.jwt.secret = ${JWT_SECRET:s-erp-local-dev-secret-key}')).toHaveLength(1);
  });
  it('allows placeholders, env only values and empty values', () => {
    expect(run(sec006, P, 'Globals.db.Password=YOUR_DB_PASSWORD')).toEqual([]);
    expect(run(sec006, P, 'Globals.db.Password=${DB_PASSWORD}')).toEqual([]);
    expect(run(sec006, P, 'Globals.db.Password=')).toEqual([]);
    expect(run(sec006, P, 'Globals.db.Password=yourStrong(!)Password')).toEqual([]);
    expect(run(sec006, P, '# Globals.db.Password=Sup3rS3cret99\nGlobals.db.Url=jdbc:x')).toEqual([]);
  });
  it('ignores non properties files', () => {
    expect(run(sec006, 'backend/src/main/java/A.java', 'password=Sup3rS3cret99')).toEqual([]);
  });
});
