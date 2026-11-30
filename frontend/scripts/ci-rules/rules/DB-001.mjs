export const id = 'DB-001';
export const appliesTo = 'paths';

// AGENTS.md DB 스키마 관리 규칙:
// - docs/database 와 backend/DATABASE 에 같은 날짜 폴더(YYYYMMDD)·같은 파일을 둔다.
// - 같은 작업 번호(NNN)에 SQL, 변경 이력(.md), 롤백(_rollback.sql)을 함께 둔다.
const BACKEND = 'backend/DATABASE/';
const DOCS = 'docs/database/';

export function check(file, options, ctx) {
  const hits = [];
  const hit = (message) => hits.push({ line: 1, message });

  if (file.path.startsWith(DOCS)) {
    const rel = file.path.slice(DOCS.length);
    const date = rel.split('/')[0];
    if (!rel.includes('/')) return []; // db-schema.md 등 루트 문서
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      hit('날짜 폴더는 YYYYMMDD(하이픈 없음) 형식이어야 합니다');
    } else if (/^\d{8}$/.test(date) && !ctx.allPaths.has(BACKEND + rel)) {
      hit(`backend/DATABASE 에 같은 파일이 없습니다: ${BACKEND}${rel}`);
    }
    return hits;
  }

  if (file.path.startsWith(BACKEND)) {
    const rel = file.path.slice(BACKEND.length);
    if (!rel.includes('/')) return [];
    if (!ctx.allPaths.has(DOCS + rel)) hit(`docs/database 에 같은 파일이 없습니다: ${DOCS}${rel}`);

    // 작업 번호 묶음의 첫 파일에서만 SQL·변경 이력·롤백 구성을 검사한다.
    const [date, name] = rel.split('/');
    const group = /^(\d{8})_(\d{3})_/.exec(name);
    if (group) {
      const prefix = `${BACKEND}${date}/${group[1]}_${group[2]}_`;
      const members = [...ctx.allPaths].filter((p) => p.startsWith(prefix)).sort();
      if (members[0] === file.path) {
        if (!members.some((p) => p.endsWith('_rollback.sql'))) hit(`작업 ${group[1]}_${group[2]} 에 롤백 스크립트(_rollback.sql)가 없습니다`);
        if (!members.some((p) => p.endsWith('.md'))) hit(`작업 ${group[1]}_${group[2]} 에 변경 이력 문서(.md)가 없습니다`);
      }
    }
  }
  return hits;
}
