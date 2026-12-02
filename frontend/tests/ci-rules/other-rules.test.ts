import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { run } from './helpers';
// @ts-expect-error .mjs 모듈
import * as arch001 from '../../scripts/ci-rules/rules/ARCH-001.mjs';
// @ts-expect-error .mjs 모듈
import * as sec001 from '../../scripts/ci-rules/rules/SEC-001.mjs';
// @ts-expect-error .mjs 모듈
import * as sec002 from '../../scripts/ci-rules/rules/SEC-002.mjs';
// @ts-expect-error .mjs 모듈
import * as sec003 from '../../scripts/ci-rules/rules/SEC-003.mjs';
// @ts-expect-error .mjs 모듈
import * as code004 from '../../scripts/ci-rules/rules/CODE-004.mjs';
// @ts-expect-error .mjs 모듈
import * as java8 from '../../scripts/ci-rules/rules/JAVA8-001.mjs';

const PAGE = 'src/pages/a/Page.tsx';

describe('ARCH-001 소스 구조', () => {
  const options = JSON.parse(readFileSync(join(__dirname, '../../scripts/ci-rules/rules.config.json'), 'utf8'))['ARCH-001'];
  const checkPath = (path: string) => arch001.check({ path }, options);

  it('declares itself as a tracked path rule', () => {
    expect(arch001.appliesTo).toBe('paths');
  });

  it('flags legacy frontend, backend source, Mapper, and test paths', () => {
    const legacyPaths = [
      'frontend/src/pages/sales/delivery/plan/Page.tsx',
      'backend/src/main/java/egovframework/let/sales/delivery/DeliveryController.java',
      'backend/src/main/resources/egovframework/mapper/let/sales/delivery/Delivery_SQL.xml',
      'backend/src/test/java/egovframework/let/sales/delivery/DeliveryMapperTest.java',
      'backend/src/main/resources/egovframework/mapper/let/sales/deliveryplan/DeliveryPlan_SQL.xml',
      'backend/src/test/java/egovframework/let/sales/deliveryplan/DeliveryPlanMapperTest.java',
      'backend/src/main/resources/egovframework/mapper/let/sales/statement/Statement_SQL.xml',
      'backend/src/test/java/egovframework/let/sales/statement/StatementMapperTest.java',
    ];
    for (const path of legacyPaths) {
      expect(checkPath(path), path).toHaveLength(1);
    }
  });

  it('allows shipment paths and unrelated backend paths', () => {
    const allowedPaths = [
      'frontend/src/pages/sales/shipment/delivery/status/Page.tsx',
      'backend/src/main/java/egovframework/let/sales/shipment/delivery/DeliveryController.java',
      'backend/src/main/resources/egovframework/mapper/let/sales/shipment/delivery/Delivery_SQL.xml',
      'backend/src/test/java/egovframework/let/sales/shipment/delivery/DeliveryMapperTest.java',
      'backend/src/test/java/egovframework/let/materials/order/OrderTest.java',
    ];
    for (const path of allowedPaths) {
      expect(checkPath(path), path).toEqual([]);
    }
  });
});

describe('SEC-001 Secret 하드코딩', () => {
  it('flags secret-like names with long literal values', () => {
    expect(run(sec001, PAGE, "const apiKey = 'abcdef1234567890abcd';")).toHaveLength(1);
    expect(run(sec001, PAGE, "const cfg = { password: 'Sup3rSecretValue99' };")).toHaveLength(1);
  });
  it('flags known key formats in any string', () => {
    expect(run(sec001, PAGE, "const a = 'AKIAABCDEFGHIJKLMNOP';")).toHaveLength(1);
    expect(run(sec001, PAGE, "const k = '-----BEGIN PRIVATE KEY-----';")).toHaveLength(1);
  });
  it('allows env values, short values, labels and sentences', () => {
    expect(run(sec001, PAGE, 'const apiKey = import.meta.env.VITE_KEY;')).toEqual([]);
    expect(run(sec001, PAGE, "const token = 'abc';")).toEqual([]);
    expect(run(sec001, PAGE, "const passwordLabel = '비밀번호를 입력하세요 (필수)';")).toEqual([]);
    expect(run(sec001, PAGE, "const tokenType = 'Bearer authorization header';")).toEqual([]);
  });
});

describe('SEC-002 민감 정보 로그', () => {
  it('flags sensitive identifiers passed to console', () => {
    expect(run(sec002, PAGE, "console.log('login', accessToken);")).toHaveLength(1);
    expect(run(sec002, PAGE, 'console.error(form.password);')).toHaveLength(1);
  });
  it('allows non sensitive logs and sensitive words inside strings', () => {
    expect(run(sec002, PAGE, "console.log('path', location.pathname);")).toEqual([]);
    expect(run(sec002, PAGE, "console.warn('token expired');")).toEqual([]);
  });
});

describe('SEC-003 위험 패턴', () => {
  it('flags dangerouslySetInnerHTML, eval, new Function and innerHTML', () => {
    expect(run(sec003, PAGE, 'const a = <div dangerouslySetInnerHTML={{ __html: h }} />;')).toHaveLength(1);
    expect(run(sec003, PAGE, 'eval(code);')).toHaveLength(1);
    expect(run(sec003, PAGE, "const f = new Function('a', 'return a');")).toHaveLength(1);
    expect(run(sec003, PAGE, 'el.innerHTML = html;')).toHaveLength(1);
  });
  it('allows safe code', () => {
    expect(run(sec003, PAGE, 'const t = el.textContent;')).toEqual([]);
  });
});

describe('CODE-004 lint disable 주석', () => {
  it('flags a disable comment without rule or reason', () => {
    expect(run(code004, PAGE, '// oxlint-disable-next-line react/only-export-components\nconst a = 1;')).toHaveLength(1);
    expect(run(code004, PAGE, '/* eslint-disable */\nconst a = 1;')).toHaveLength(1);
  });
  it('allows a disable comment with rule and reason', () => {
    expect(run(code004, PAGE, '// oxlint-disable-next-line react/only-export-components -- 테스트에서 함께 사용\nconst a = 1;')).toEqual([]);
  });
});

describe('JAVA8-001 Java 9+ API', () => {
  const J = 'backend/src/main/java/a/B.java';
  it('flags Java 9+ APIs and syntax', () => {
    expect(run(java8, J, 'List<String> a = List.of("a");').length).toBe(1);
    expect(run(java8, J, 'Map<String,String> m = Map.of();').length).toBe(1);
    expect(run(java8, J, 'if (s.isBlank()) {}').length).toBe(1);
    expect(run(java8, J, 'var x = new ArrayList<String>();').length).toBe(1);
    expect(run(java8, J, 'public record Point(int x, int y) {}').length).toBe(1);
    expect(run(java8, J, 'list = stream.map(f).toList();').length).toBe(1);
  });
  it('reports the right line', () => {
    expect(run(java8, J, 'int a = 1;\nint b = 2;\nList<String> x = List.of();')[0].line).toBe(3);
  });
  it('allows Java 8 code, Collectors.toList and comments/strings', () => {
    expect(run(java8, J, 'list = stream.collect(Collectors.toList());')).toEqual([]);
    expect(run(java8, J, '// List.of("a")\nString s = "List.of(x)";')).toEqual([]);
    expect(run(java8, J, 'List<String> a = Arrays.asList("a");')).toEqual([]);
    expect(run(java8, J, 'String variable = "x"; int recordCount = 1;')).toEqual([]);
  });
  it('ignores non java files', () => {
    expect(run(java8, 'src/a.ts', 'List.of(1)')).toEqual([]);
  });
});
