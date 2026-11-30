import { checkForbiddenModules } from '../lib/forbiddenModules.mjs';

export const id = 'UI-002';

// options: { modules: Array<{ name, reason }>, allowedFiles?: string[] }  (공통 Grid 외 Grid 라이브러리)
export function check(file, options) {
  return checkForbiddenModules(file, options);
}
