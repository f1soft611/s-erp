import { lineOfNode, moduleReferences, resolveImport } from '../lib/ast.mjs';

export const id = 'ARCH-003';

// src/shared 는 여러 화면이 쓰는 공통 계층이므로 src/pages 를 import(역의존)하지 않는다.
export function check(file) {
  if (!file.ast || !file.path.startsWith('src/shared/')) return [];
  const hits = [];
  for (const ref of moduleReferences(file)) {
    const target = resolveImport(file.path, ref.specifier);
    if (target && target.startsWith('src/pages/')) {
      hits.push({ line: lineOfNode(file, ref.node), message: `shared 가 pages 를 import 합니다(${ref.specifier}). 공통 코드는 shared 안에 두세요` });
    }
  }
  return hits;
}
