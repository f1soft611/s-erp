// 규칙이 공통으로 쓰는 AST 도우미. TypeScript 컴파일러 API(프로젝트에 이미 설치됨)를 사용한다.
import { posix } from 'node:path';
import ts from 'typescript';
import { stripComments } from './stripComments.mjs';

export { ts };

// 경로와 소스로 검사용 파일 객체를 만든다.
// ts/tsx 는 ast(ts.SourceFile)를, java 는 주석·문자열을 제거한 code 를 제공한다.
export function parseSource(path, text) {
  const file = { path, text, ast: null, code: null };
  if (/\.tsx?$/.test(path)) {
    const kind = path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    file.ast = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  } else if (path.endsWith('.java')) {
    file.code = stripComments(text, { blankStrings: true });
  }
  return file;
}

// 노드 시작 위치의 1부터 시작하는 줄 번호.
export function lineOfNode(file, node) {
  return file.ast.getLineAndCharacterOfPosition(node.getStart(file.ast)).line + 1;
}

// 모든 하위 노드를 방문한다.
export function walk(node, visit) {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

// import/export from/동적 import()/require() 의 모듈 이름 목록.
export function moduleReferences(file) {
  const refs = [];
  walk(file.ast, (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      refs.push({ specifier: node.moduleSpecifier.text, node });
    } else if (ts.isCallExpression(node) && node.arguments.length > 0 && ts.isStringLiteralLike(node.arguments[0])) {
      const callee = node.expression;
      if (callee.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(callee) && callee.text === 'require')) {
        refs.push({ specifier: node.arguments[0].text, node });
      }
    }
  });
  return refs;
}

// 상대 import 를 frontend 기준 경로(`src/...`)로 해석한다. 상대 경로가 아니면 null.
export function resolveImport(filePath, specifier) {
  if (!specifier.startsWith('.')) return null;
  return posix.normalize(posix.join(posix.dirname(filePath), specifier));
}

// 같은 이름이 파일 안에서 매개변수·변수·함수·import 로 선언되어 있는지(전역 이름을 가리는 경우).
// 스코프를 정밀하게 따지지 않고 파일 어디든 선언이 있으면 가려진 것으로 보아, 오탐으로 병합이 막히는 일을 피한다.
export function isShadowed(file, name) {
  let found = false;
  walk(file.ast, (node) => {
    if (found) return;
    const declared =
      (ts.isParameter(node) || ts.isVariableDeclaration(node) || ts.isImportSpecifier(node) || ts.isImportClause(node) || ts.isNamespaceImport(node)) &&
      node.name &&
      ts.isIdentifier(node.name) &&
      node.name.text === name;
    const declaredFunction = ts.isFunctionDeclaration(node) && node.name && node.name.text === name;
    if (declared || declaredFunction) found = true;
  });
  return found;
}

// window.x / globalThis.x 처럼 전역 객체의 멤버 접근인지.
export function isGlobalMember(expression, names) {
  return (
    ts.isPropertyAccessExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    ['window', 'globalThis', 'self'].includes(expression.expression.text) &&
    names.includes(expression.name.text)
  );
}
