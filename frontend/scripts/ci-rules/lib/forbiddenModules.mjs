import { lineOfNode, moduleReferences } from './ast.mjs';

// 금지 모듈 import·require 검사(UI-002, LIB-001 공용).
// options: { modules: Array<{ name, reason }>, allowedFiles?: string[] }
export function checkForbiddenModules(file, options) {
  const modules = options.modules ?? [];
  if (!file.ast || modules.length === 0 || (options.allowedFiles ?? []).includes(file.path)) return [];
  const hits = [];
  for (const ref of moduleReferences(file)) {
    const banned = modules.find((m) => ref.specifier === m.name || ref.specifier.startsWith(`${m.name}/`));
    if (banned) hits.push({ line: lineOfNode(file, ref.node), message: `금지 라이브러리 ${banned.name}: ${banned.reason}` });
  }
  return hits.sort((a, b) => a.line - b.line);
}
