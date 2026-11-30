import { lineOfIndex } from '../lib/stripComments.mjs';

export const id = 'ARCH-002';

// Controller → Service → Mapper/DAO 방향만 허용한다.
// Controller 가 Mapper(domain.repository, mapper, dao)를 직접 쓰거나 Service 가 Controller 를 import 하면 위반이다.
const CONTROLLER_FORBIDDEN = /^\s*import\s+(?:static\s+)?[\w.]*\.(?:domain\.repository|mapper|dao)\.[\w.*]+\s*;/gm;
const SERVICE_FORBIDDEN = /^\s*import\s+(?:static\s+)?[\w.]*\.controller\.[\w.*]+\s*;/gm;

export function check(file) {
  if (file.code === null || !file.path.endsWith('.java')) return [];
  const isController = file.path.includes('/controller/');
  const isService = file.path.includes('/service/');
  const hits = [];
  if (isController) {
    for (const m of file.code.matchAll(CONTROLLER_FORBIDDEN)) {
      hits.push({ line: lineOfIndex(file.code, m.index + m[0].indexOf('import')), message: 'Controller 가 Mapper/DAO 를 직접 사용합니다. Service 를 거치세요' });
    }
  }
  if (isService) {
    for (const m of file.code.matchAll(SERVICE_FORBIDDEN)) {
      hits.push({ line: lineOfIndex(file.code, m.index + m[0].indexOf('import')), message: 'Service 가 Controller 를 import 합니다(계층 역의존)' });
    }
  }
  return hits;
}
