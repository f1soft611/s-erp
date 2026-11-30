import { lineOfNode, moduleReferences, resolveImport } from '../lib/ast.mjs';

export const id = 'API-002';

// 화면 컴포넌트·훅은 apiClient 를 직접 쓰지 않고 해당 기능의 services/ 를 거친다.
export function check(file) {
  if (!file.ast || !file.path.startsWith('src/pages/') || file.path.includes('/services/')) return [];
  const hits = [];
  for (const ref of moduleReferences(file)) {
    const target = resolveImport(file.path, ref.specifier);
    if (target && /^src\/shared\/services\/apiClient(\.[tj]sx?)?$/.test(target)) {
      hits.push({ line: lineOfNode(file, ref.node), message: 'apiClient 를 화면에서 직접 import 합니다. 기능의 services/ 함수를 거치세요' });
    }
  }
  return hits;
}
