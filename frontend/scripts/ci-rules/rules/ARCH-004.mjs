import { lineOfNode, moduleReferences, resolveImport } from '../lib/ast.mjs';

export const id = 'ARCH-004';

// pages/<업무A> 가 pages/<업무B> 를 직접 import 하면 업무 간 결합이 생긴다. 공통이면 shared 로 승격한다.
export function check(file) {
  const own = /^src\/pages\/([^/]+)\//.exec(file.path);
  if (!file.ast || !own) return [];
  const hits = [];
  for (const ref of moduleReferences(file)) {
    const target = resolveImport(file.path, ref.specifier);
    const other = target ? /^src\/pages\/([^/]+)\//.exec(target) : null;
    if (other && other[1] !== own[1]) {
      hits.push({ line: lineOfNode(file, ref.node), message: `${own[1]} 화면이 ${other[1]} 업무를 직접 import 합니다(${ref.specifier}). 공통이면 shared 로 승격하세요` });
    }
  }
  return hits;
}
