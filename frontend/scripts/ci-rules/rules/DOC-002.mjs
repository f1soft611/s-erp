export const id = 'DOC-002';
export const appliesTo = 'paths';

// 날짜별 작업 문서 파일명: YYYYMMDD_NNN_제목_<문서유형>.md (AGENTS.md, 팀 확정 2026-11-30: 한글 3종만 허용)
// 폴더와 유형이 맞아야 하고(directions=작업지시서, plan=계획서, spec=상세사양서), 파일명 날짜는 폴더 날짜와 같아야 한다.
const TYPE_BY_FOLDER = { directions: '작업지시서', plan: '계획서', spec: '상세사양서' };

export function check(file) {
  const m = /^docs\/(directions|plan|spec)\/(\d{8})\/([^/]+\.md)$/.exec(file.path);
  if (!m) return [];
  const [, folder, date, name] = m;
  const type = TYPE_BY_FOLDER[folder];
  const parsed = /^(\d{8})_\d{3}_.+_(작업지시서|계획서|상세사양서)\.md$/.exec(name);
  if (!parsed) return [{ line: 1, message: `문서 파일명 형식 위반: YYYYMMDD_NNN_제목_${type}.md 형식이어야 합니다` }];
  if (parsed[2] !== type) return [{ line: 1, message: `docs/${folder} 폴더의 문서 유형은 ${type} 이어야 합니다(현재 ${parsed[2]})` }];
  if (parsed[1] !== date) return [{ line: 1, message: `파일명 날짜(${parsed[1]})가 폴더 날짜(${date})와 다릅니다` }];
  return [];
}
