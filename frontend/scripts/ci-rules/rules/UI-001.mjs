import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-001';

// '@mui/material' 또는 '@mui/material/<Component>'
const MUI_MODULE = /^@mui\/material(?:\/(\w+))?$/;

// options: { replacements: Array<{ component, use, allowedFiles? }> }
export function check(file, options) {
  if (!file.ast) return [];
  const hits = [];
  for (const rule of options.replacements ?? []) {
    if ((rule.allowedFiles ?? []).includes(file.path)) continue;
    const message = `${rule.component} 직접 사용 금지: ${rule.use}를 사용하세요`;
    const specifierName = (el) => (el.propertyName ?? el.name).text;
    walk(file.ast, (node) => {
      const isImport = ts.isImportDeclaration(node);
      if (!(isImport || ts.isExportDeclaration(node)) || !node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier)) return;
      const match = MUI_MODULE.exec(node.moduleSpecifier.text);
      if (!match) return;
      const clause = isImport ? node.importClause : node;
      if (isImport && (!clause || clause.isTypeOnly)) return;
      if (!isImport && node.isTypeOnly) return;
      if (isImport && clause.name && match[1] === rule.component) hits.push({ line: lineOfNode(file, node), message });
      const named = isImport ? clause.namedBindings : node.exportClause;
      const elements = named && (ts.isNamedImports(named) || ts.isNamedExports(named)) ? named.elements : [];
      for (const el of elements) {
        if (!el.isTypeOnly && specifierName(el) === rule.component) hits.push({ line: lineOfNode(file, el), message });
      }
    });
  }
  return hits.sort((a, b) => a.line - b.line);
}
