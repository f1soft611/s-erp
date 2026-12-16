/** 화면 모듈 ID 중 정책 모듈 코드와 이름이 다른 것. 나머지는 대문자로 바꾼 값이 정책 모듈 코드다. */
const POLICY_MODULE_CODES: Readonly<Record<string, string>> = {
  CO: 'COMMON',
  PR: 'PRODUCTION',
};

/** 화면 모듈 ID(예: co, materials) 또는 정책 모듈 코드를 정책 관리의 모듈 코드(`GRID_DECIMAL_{코드}`)로 바꾼다. 빈 값이면 null. */
export function resolveGridDecimalModuleCode(moduleId: string | null | undefined): string | null {
  const code = (moduleId ?? '').trim().toUpperCase();
  if (!code) return null;
  return POLICY_MODULE_CODES[code] ?? code;
}
