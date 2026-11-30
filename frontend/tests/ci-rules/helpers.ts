// CI 규칙 테스트 공용 도우미. 규칙 스크립트는 .mjs(타입 선언 없음)라 느슨하게 타입을 둔다.
// @ts-expect-error .mjs 모듈
import { parseSource } from '../../scripts/ci-rules/lib/ast.mjs';

export type Hit = { line: number; message: string };
export type RuleModule = { id: string; check: (file: unknown, options: object) => Hit[] };

/** 경로와 소스 문자열로 규칙 검사용 파일 객체를 만든다. */
export function makeFile(path: string, text: string): unknown {
  return parseSource(path, text);
}

/** 규칙 모듈의 check 를 파일 하나에 적용한다. */
export function run(rule: RuleModule, path: string, text: string, options: object = {}): Hit[] {
  return rule.check(makeFile(path, text), options);
}
