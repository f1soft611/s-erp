// S-ERP 공통 개발 규칙 검사 러너.
// - 규칙은 rules/<규칙ID>.mjs (export id, check(file, options)) 이고, 이름·수준·수정 가이드는 catalog.json 에서 가져온다.
// - 수준 변경(warning → blocking)은 rules.config.json 의 `<규칙ID>.level`, 예외는 exceptions.json 에서만 관리한다.
// - blocking 위반이 있으면 종료 코드 1, warning 만 있으면 0 이다.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseSource } from './lib/ast.mjs';
import { isEngineBiz, isMapperXml } from './lib/stockSql.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));

function walkFiles(dir, extensions, out) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) continue; // 링크는 순환·저장소 밖 참조 위험이 있어 따라가지 않는다.
    if (stat.isDirectory()) walkFiles(path, extensions, out);
    else if (extensions.some((ext) => name.endsWith(ext))) out.push(path);
  }
  return out;
}

// 저장소 루트에서 frontend/src와 F1-Grid 패키지(ts, tsx), backend/src/main/java(java)를 읽는다.
// frontend 파일의 path 는 `src/...`(frontend 기준), repoPath 는 저장소 루트 기준이다.
export function collectFiles(repoRoot, scannable = null) {
  const toRel = (base, full) => full.slice(base.length).replace(/\\/g, '/').replace(/^\/+/, '');
  const files = [];
  const frontend = join(repoRoot, 'frontend');
  if (existsSync(join(frontend, 'src'))) {
    for (const full of walkFiles(join(frontend, 'src'), ['.ts', '.tsx'], []).sort()) {
      const path = toRel(frontend, full);
      files.push({ ...parseSource(path, readFileSync(full, 'utf8')), repoPath: `frontend/${path}` });
    }
  }
  const gridRoot = join(frontend, 'packages', 'f1-grid', 'src');
  if (existsSync(gridRoot)) {
    for (const full of walkFiles(gridRoot, ['.ts', '.tsx'], []).sort()) {
      const relative = toRel(gridRoot, full);
      const path = relative.startsWith('common/')
        ? `src/shared/components/${relative.slice('common/'.length)}`
        : `src/shared/components/f1-grid/${relative}`;
      files.push({ ...parseSource(path, readFileSync(full, 'utf8')), repoPath: `frontend/packages/f1-grid/src/${relative}` });
    }
  }
  const javaRoot = join(repoRoot, 'backend', 'src', 'main', 'java');
  if (existsSync(javaRoot)) {
    for (const full of walkFiles(javaRoot, ['.java'], []).sort()) {
      const path = toRel(repoRoot, full);
      files.push({ ...parseSource(path, readFileSync(full, 'utf8')), repoPath: path });
    }
  }
  // 백엔드 설정(properties)과 Mapper XML 은 텍스트로 읽는다(규칙이 path 로 대상을 고른다).
  const resources = join(repoRoot, 'backend', 'src', 'main', 'resources');
  if (existsSync(resources)) {
    const texts = readdirSync(resources).filter((n) => n.endsWith('.properties')).map((n) => join(resources, n));
    const mapperRoot = join(resources, 'egovframework', 'mapper');
    if (existsSync(mapperRoot)) texts.push(...walkFiles(mapperRoot, ['.xml'], []));
    for (const full of texts.sort()) {
      const path = toRel(repoRoot, full);
      files.push({ ...parseSource(path, readFileSync(full, 'utf8')), repoPath: path });
    }
  }
  // scannable 이 주어지면 그 집합에 없는 파일(.gitignore 로 무시되는 로컬 전용 파일 등)은 검사하지 않는다.
  return scannable ? files.filter((f) => scannable.has(f.repoPath)) : files;
}

// 검사 대상 경로: git 이 추적하거나 아직 추적 전이지만 무시되지 않은 파일. git 저장소가 아니면 null(필터 없음).
// .gitignore 대상 파일(application-dev.properties 등)은 CI 체크아웃에 없으므로 로컬 결과와 CI 결과가 같도록 제외한다.
export function listScannablePaths(repoRoot) {
  try {
    const out = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    return new Set(out.split('\0').filter(Boolean));
  } catch {
    return null;
  }
}

// git 이 추적하는 모든 경로(경로 규칙 입력). git 저장소가 아니거나 git 이 없으면 빈 목록.
export function listTrackedPaths(repoRoot) {
  try {
    const out = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z'], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\0').filter(Boolean);
  } catch {
    return [];
  }
}

// rules/*.mjs 를 이름순으로 불러온다. 폴더가 없으면 빈 목록.
export async function loadRules(rulesDir) {
  if (!existsSync(rulesDir)) return [];
  const names = readdirSync(rulesDir).filter((n) => n.endsWith('.mjs')).sort();
  const rules = [];
  for (const name of names) {
    const mod = await import(pathToFileURL(join(rulesDir, name)).href);
    rules.push({ id: mod.id, check: mod.check, appliesTo: mod.appliesTo ?? 'source' });
  }
  return rules;
}

// 예외 파일 경로를 저장소 루트 기준 `/` 경로로 맞춘다(`src/...` 로 적으면 frontend/ 를 붙인다).
function normalizeRepoPath(path) {
  const slashed = String(path).replace(/\\/g, '/');
  return slashed.startsWith('src/') ? `frontend/${slashed}` : slashed;
}

// ChangeDoc.java 의 enum 상수 이름과, 그 밖의 Java 파일에서 `ChangeDoc.<이름>` 으로 참조된 이름을 모은다(UI-008).
export function buildChangeDocContext(files) {
  const changeDocNames = new Set();
  const changeDocReferenced = new Set();
  for (const f of files.filter((x) => x.code !== null && x.path.endsWith('.java'))) {
    if (f.path.endsWith('/ChangeDoc.java')) {
      const body = f.code.slice(Math.max(0, f.code.search(/\benum\s+ChangeDoc\b/))).replace(/^[^{]*\{/, '');
      const constants = body.includes(';') ? body.slice(0, body.indexOf(';')) : body;
      for (const m of constants.matchAll(/\b([A-Z][A-Z0-9_]*)\s*\(/g)) changeDocNames.add(m[1]);
    } else {
      for (const m of f.code.matchAll(/\bChangeDoc\.([A-Z][A-Z0-9_]*)\b/g)) changeDocReferenced.add(m[1]);
    }
  }
  return { changeDocNames, changeDocReferenced };
}

// 서비스 계층에서 StockLedgerService의 post/reverse 호출이 있는 업무 폴더를 모은다(STOCK-002).
// Mapper `mapper/let/<biz>/` 는 Java `let/<biz>/service/` 와 짝이다. 엔진(stock/ledger) 자신은 제외한다.
export function buildStockContext(files) {
  const stockLinkedBizDirs = new Set();
  for (const f of files.filter((x) => x.code !== null && x.path.endsWith(".java"))) {
    const m = f.path.match(/\/egovframework\/let\/(.+?)\/service\//);
    if (!m || isEngineBiz(m[1])) continue;
    const names = [...f.code.matchAll(/\bStockLedgerService\s+([A-Za-z_$][\w$]*)\b/g)].map((hit) => hit[1]);
    if (names.some((name) => {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\s*\\.\\s*(?:post|reverse)\\s*\\(`).test(f.code);
    })) stockLinkedBizDirs.add(m[1]);
  }
  return { stockLinkedBizDirs, stockMapperFiles: files.filter((f) => !f.pathOnly && isMapperXml(f.path)) };
}

// 규칙을 모든 파일에 적용하고 설정(수준 변경)·중앙 예외를 반영한 위반 목록을 돌려준다.
// Violation = { rule, level('blocking'|'warning'), file, line, message, fix, tool }
// - 규칙의 appliesTo 가 'paths' 이면 git 추적 경로 항목(pathOnly)만, 아니면 소스 파일만 받는다. 경로 규칙은 3번째 인자 ctx.allPaths 로 전체 경로를 볼 수 있다.
// - config[규칙ID].baseline 이 true 이면 baseline[규칙ID] 에 적힌 기존 위반 파일은 동결(무시)하고 신규 위반만 보고한다.
//   위반이 사라진 baseline 항목은 EXC-003(warning)으로 정리를 안내한다.
export function runRules({ files, rules, config, catalog, exceptions, baseline = {} }) {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const found = [];
  const offRules = new Set();
  const ctx = {
    allPaths: new Set(files.filter((f) => f.pathOnly).map((f) => f.path)),
    // 컨트롤러 소스(주석·문자열 제외)에 나타난 모든 타입 이름: 컨트롤러가 API 로 노출하는 VO 를 가려내는 데 쓴다.
    controllerTypes: new Set(
      files.filter((f) => f.code !== null && f.path.includes('/controller/') && f.path.endsWith('.java')).flatMap((f) => f.code.match(/\b[A-Z][A-Za-z0-9_]*\b/g) ?? []),
    ),
    ...buildChangeDocContext(files),
    ...buildStockContext(files),
  };
  for (const rule of rules) {
    const entry = byId.get(rule.id) ?? {};
    const level = config[rule.id]?.level ?? entry.level ?? 'blocking';
    // 오타로 규칙이 조용히 약해지지 않도록 허용 값 외에는 실패시킨다.
    if (!['blocking', 'warning', 'off'].includes(level)) {
      throw new Error(`규칙 ${rule.id}의 level 이 올바르지 않습니다: ${level} (blocking | warning | off)`);
    }
    if (level === 'off') {
      offRules.add(rule.id);
      continue;
    }
    const wantsPaths = rule.appliesTo === 'paths';
    for (const file of files) {
      if (Boolean(file.pathOnly) !== wantsPaths) continue;
      for (const hit of rule.check(file, config[rule.id] ?? {}, ctx)) {
        found.push({
          rule: rule.id,
          level,
          file: file.repoPath ?? file.path,
          line: hit.line,
          lineCount: hit.lineCount,
          message: hit.message,
          fix: entry.fix ?? '',
          tool: entry.tool ?? '',
        });
      }
    }
  }

  const result = [];
  const used = new Set();
  const validExceptions = [];
  for (const [index, ex] of exceptions.entries()) {
    if (typeof ex.reason === 'string' && ex.reason.trim() !== '') {
      validExceptions.push({ ex, index });
    } else {
      result.push({
        rule: 'EXC-001', level: 'blocking', file: 'frontend/scripts/ci-rules/exceptions.json', line: 1,
        message: `예외 사유가 없습니다: ${ex.rule} ${ex.file}`, fix: 'exceptions.json 항목에 reason 을 적으세요.', tool: 'ci-rules',
      });
    }
  }
  // 기준선(baseline): 동결된 기존 위반 파일은 제외한다.
  const frozen = (ruleId) => (config[ruleId]?.baseline === true ? new Set((baseline[ruleId] ?? []).map(normalizeRepoPath)) : new Set());
  const baselineLineCount = (ruleId, file) => {
    const counts = baseline._lineCounts?.[ruleId] ?? {};
    const path = Object.keys(counts).find((candidate) => normalizeRepoPath(candidate) === normalizeRepoPath(file));
    return path === undefined ? undefined : counts[path];
  };
  if (config['QUAL-001']?.baseline === true && Array.isArray(baseline['QUAL-001'])) {
    for (const path of baseline['QUAL-001']) {
      const count = baselineLineCount('QUAL-001', path);
      if (!Number.isInteger(count) || count < 0) {
        throw new Error(`QUAL-001 기준 줄 수가 없습니다: ${path}. --write-quality-line-baseline 으로 기준선을 갱신하세요.`);
      }
    }
  }
  const stillViolating = new Map();
  for (const v of found) {
    if (!stillViolating.has(v.rule)) stillViolating.set(v.rule, new Set());
    stillViolating.get(v.rule).add(normalizeRepoPath(v.file));
  }
  const afterBaseline = [];
  for (const v of found) {
    if (!frozen(v.rule).has(normalizeRepoPath(v.file))) {
      afterBaseline.push(v);
      continue;
    }
    if (config[v.rule]?.baselineLevel === 'warning') {
      // baselineLevel === 'warning' 이면 동결 파일의 위반을 버리지 않고 경고로 보고한다(규칙별 옵트인).
      afterBaseline.push({ ...v, level: 'warning', message: `${v.message} — 기존 화면: 기준선 동결 (개선 후 baseline.json 에서 제거)` });
      continue;
    }
    if (v.rule !== 'QUAL-001') continue;
    const originalLines = baselineLineCount(v.rule, v.file);
    if (typeof originalLines !== 'number' || typeof v.lineCount !== 'number' || v.lineCount <= originalLines) continue;
    v.message = `기준선 ${originalLines}줄에서 ${v.lineCount}줄로 ${v.lineCount - originalLines}줄 증가했습니다(한도 ${config[v.rule]?.maxLines ?? 1000}줄). 파일을 분리하세요`;
    afterBaseline.push(v);
  }
  for (const ruleId of Object.keys(baseline)) {
    if (config[ruleId]?.baseline !== true || offRules.has(ruleId)) continue;
    for (const path of baseline[ruleId]) {
      if (!stillViolating.get(ruleId)?.has(normalizeRepoPath(path))) {
        result.push({
          rule: 'EXC-003', level: 'warning', file: 'frontend/scripts/ci-rules/baseline.json', line: 1,
          message: `기준선 항목이 더 이상 위반이 아닙니다: ${ruleId} ${path}`,
          fix: 'baseline.json 에서 삭제하거나 `npm run ci:rules -- --write-baseline` 으로 다시 만드세요.', tool: 'ci-rules',
        });
      }
    }
  }
  for (const v of afterBaseline) {
    const covering =validExceptions.find(({ ex }) => ex.rule === v.rule && normalizeRepoPath(ex.file) === normalizeRepoPath(v.file) && (ex.line === undefined || ex.line === v.line));
    if (covering) used.add(covering.index);
    else result.push(v);
  }
  for (const { ex, index } of validExceptions) {
    // 꺼진 규칙의 예외는 의도된 상태이므로 미사용 경고를 내지 않는다.
    if (!used.has(index) && !offRules.has(ex.rule)) {
      result.push({
        rule: 'EXC-002', level: 'warning', file: 'frontend/scripts/ci-rules/exceptions.json', line: 1,
        message: `사용되지 않는 예외입니다: ${ex.rule} ${ex.file}${ex.line ? `:${ex.line}` : ''}`,
        fix: '더 이상 필요 없으면 exceptions.json 에서 삭제하세요.', tool: 'ci-rules',
      });
    }
  }
  return result;
}

export const exitCodeOf = (violations) => (violations.some((v) => v.level === 'blocking') ? 1 : 0);

// 소스 코드의 문자열이 메시지에 섞여도 로그 줄이 늘어나 워크플로 명령(::)으로 해석되지 않게 한 줄로 만든다.
const oneLine = (text) => String(text).replace(/[\r\n]+/g, ' ');

export function formatViolation(v) {
  const label = v.level === 'blocking' ? 'BLOCKING' : 'WARNING ';
  return `[${label}] ${v.rule} ${oneLine(v.file)}:${v.line}\n    ${oneLine(v.message)}\n    수정: ${oneLine(v.fix)}  (검사: ${oneLine(v.tool)})`;
}

// GitHub Actions 워크플로 명령(PR 파일 탭·체크 요약에 위치와 함께 표시된다).
export function toAnnotation(v) {
  const kind = v.level === 'blocking' ? 'error' : 'warning';
  const text = `${v.message} — ${v.fix}`.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  // 속성 값은 쉼표·콜론도 이스케이프해야 속성이 깨지지 않는다.
  const attr = (value) => String(value).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/,/g, '%2C').replace(/:/g, '%3A');
  return `::${kind} file=${attr(v.file)},line=${v.line},title=${attr(v.rule)}::${text}`;
}

// 체크 요약(GITHUB_STEP_SUMMARY)용 마크다운.
export function toSummary(violations, { rules, files }) {
  const blocking = violations.filter((v) => v.level === 'blocking').length;
  const warning = violations.length - blocking;
  const lines = [`## 공통 개발 규칙 검사`, '', `규칙 ${rules}개, 파일 ${files}개 — 차단 ${blocking}건, 경고 ${warning}건`, ''];
  if (violations.length > 0) {
    lines.push('| 규칙 | 수준 | 위치 | 내용 | 수정 방법 |', '| --- | --- | --- | --- | --- |');
    for (const v of violations) {
      const cell = (text) => oneLine(text).replace(/\|/g, '\\|');
      lines.push(`| ${v.rule} | ${v.level === 'blocking' ? '차단' : '경고'} | ${cell(v.file)}:${v.line} | ${cell(v.message)} | ${cell(v.fix)} |`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function argValue(argv, name) {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

async function main(argv) {
  const root = resolve(argValue(argv, '--root') ?? join(SCRIPT_DIR, '..', '..', '..'));
  const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const config = readJson(argValue(argv, '--config') ?? join(SCRIPT_DIR, 'rules.config.json'));
  const exceptionsPath = argValue(argv, '--exceptions') ?? join(SCRIPT_DIR, 'exceptions.json');
  const exceptions = existsSync(exceptionsPath) ? readJson(exceptionsPath) : [];
  const catalog = readJson(join(SCRIPT_DIR, 'catalog.json'));
  const rules = await loadRules(join(SCRIPT_DIR, 'rules'));
  const trackedPaths = listTrackedPaths(root).map((path) => ({ path, repoPath: path, text: '', ast: null, code: null, pathOnly: true }));
  const sourceFiles = collectFiles(root, listScannablePaths(root));
  const files = [...sourceFiles, ...trackedPaths];
  const baselinePath = argValue(argv, '--baseline') ?? join(SCRIPT_DIR, 'baseline.json');
  const readBaseline = () => existsSync(baselinePath) ? readJson(baselinePath) : {};

  if (argv.includes('--write-quality-line-baseline')) {
    const previous = readBaseline();
    const qualityPaths = previous['QUAL-001'];
    if (!Array.isArray(qualityPaths)) throw new Error('baseline.json 에 QUAL-001 파일 목록이 없습니다.');
    const sourceByPath = new Map(sourceFiles.map((file) => [normalizeRepoPath(file.repoPath ?? file.path), file]));
    const counts = {};
    for (const path of qualityPaths) {
      const file = sourceByPath.get(normalizeRepoPath(path));
      if (!file || typeof file.text !== 'string') throw new Error(`QUAL-001 기준선 파일을 읽을 수 없습니다: ${path}`);
      const lineCount = file.text.endsWith('\n') ? file.text.split('\n').length - 1 : file.text.split('\n').length;
      counts[path] = lineCount;
    }
    const next = {
      ...previous,
      _lineCounts: {
        ...previous._lineCounts,
        'QUAL-001': Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))),
      },
    };
    writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`QUAL-001 줄 수 기준선을 기록했습니다: ${baselinePath} (${qualityPaths.length}개 파일)`);
    return;
  }

  // 기준선 생성: baseline:true 규칙의 현재 위반 파일을 baseline.json 에 기록한다(기존 위반 동결).
  if (argv.includes('--write-baseline')) {
    const current = runRules({ files, rules, config, catalog, exceptions: [], baseline: {} });
    const out = {};
    for (const v of current) {
      if (config[v.rule]?.baseline === true) (out[v.rule] ??= new Set()).add(v.file);
    }
    const sorted = Object.fromEntries(Object.keys(out).sort().map((id) => [id, [...out[id]].sort()]));
    const previousLineCounts = readBaseline()._lineCounts;
    if (previousLineCounts) sorted._lineCounts = previousLineCounts;
    writeFileSync(baselinePath, `${JSON.stringify(sorted, null, 2)}\n`);
    console.log(`기준선을 기록했습니다: ${baselinePath} (${Object.keys(out).sort().map((id) => `${id} ${out[id].size}건`).join(', ') || '없음'})`);
    return;
  }
  const baseline = existsSync(baselinePath) ? readJson(baselinePath) : {};

  const violations = runRules({ files, rules, config, catalog, exceptions, baseline });
  for (const v of violations) console.log(formatViolation(v));
  if (process.env.GITHUB_ACTIONS) for (const v of violations) console.log(toAnnotation(v));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, toSummary(violations, { rules: rules.length, files: sourceFiles.length }));

  const blocking = violations.filter((v) => v.level === 'blocking').length;
  const warning = violations.length - blocking;
  if (blocking > 0) console.log(`\n✗ 차단 ${blocking}건, 경고 ${warning}건 (규칙 ${rules.length}개, 파일 ${sourceFiles.length}개)`);
  else console.log(`\n✓ 규칙 ${rules.length}개, 파일 ${sourceFiles.length}개 통과 (경고 ${warning}건)`);
  process.exitCode = exitCodeOf(violations);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await main(process.argv.slice(2));
}
