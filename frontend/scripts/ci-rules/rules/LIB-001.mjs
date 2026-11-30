import { checkForbiddenModules } from '../lib/forbiddenModules.mjs';

export const id = 'LIB-001';

// options: { modules: Array<{ name, reason }>, allowedFiles?: string[] }  (팀이 확정한 금지 라이브러리)
export function check(file, options) {
  return checkForbiddenModules(file, options);
}
