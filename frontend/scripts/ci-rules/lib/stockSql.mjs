import { JSDOM } from 'jsdom';
import { lineOfIndex } from './stripComments.mjs';

export const STOCK_TABLES = ['tb_stock_onhand', 'tb_stock_ledger', 'tb_stock_monthly'];
export const ENGINE_BIZ = 'stock/ledger';

const parser = new (new JSDOM('').window.DOMParser)();
const containers = new Set(['if', 'choose', 'when', 'otherwise', 'where', 'set', 'trim', 'foreach']);
const statementTags = new Set(['select', 'insert', 'update', 'delete', 'selectKey']);

export function isEngineBiz(biz) {
  return biz === ENGINE_BIZ || biz?.startsWith(`${ENGINE_BIZ}/`);
}

export function isMapperXml(path) {
  return path.endsWith('.xml') && path.includes('/mapper/');
}

export function mapperBizDir(path) {
  const m = path.match(/\/mapper\/let\/(.+)\/[^/]+\.xml$/);
  return m ? m[1] : null;
}

function parseMapper(text) {
  const document = parser.parseFromString(text, 'application/xml');
  if (document.querySelector('parsererror')) return null;
  return document.documentElement;
}

function namespaceOf(text) {
  return /<mapper\b[^>]*\bnamespace\s*=\s*["']([^"']+)["']/i.exec(text)?.[1] ?? '';
}

function resolveFragment(ref, namespace, root, files) {
  const fullName = ref.includes('.') ? ref : `${namespace}.${ref}`;
  const dot = fullName.lastIndexOf('.');
  const targetNamespace = fullName.slice(0, dot);
  const id = fullName.slice(dot + 1);
  const candidates = targetNamespace === namespace
    ? [root]
    : files.filter((f) => namespaceOf(f.text) === targetNamespace).map((f) => parseMapper(f.text));
  if (candidates.length !== 1 || !candidates[0]) return null;
  return [...candidates[0].children].find((node) => node.tagName === 'sql' && node.getAttribute('id') === id) ?? null;
}

function expand(node, namespace, root, files, stack) {
  if (node.nodeType === 3 || node.nodeType === 4) return { texts: [node.nodeValue], uncertain: false };
  if (node.nodeType !== 1) return { texts: [''], uncertain: false };
  if (node.tagName === 'include') {
    const ref = node.getAttribute('refid');
    if (!ref || ref.includes('${') || node.children.length > 0) return { texts: [''], uncertain: true };
    const key = ref.includes('.') ? ref : `${namespace}.${ref}`;
    if (stack.has(key)) return { texts: [''], uncertain: true };
    const fragment = resolveFragment(ref, namespace, root, files);
    if (!fragment) return { texts: [''], uncertain: true };
    const next = new Set(stack);
    next.add(key);
    const fragmentRoot = fragment.ownerDocument.documentElement;
    return expandChildren(fragment, fragmentRoot.getAttribute('namespace') ?? '', fragmentRoot, files, next);
  }
  if (node.tagName === 'choose') {
    const branches = [...node.children].map((child) => expand(child, namespace, root, files, stack));
    if (!node.querySelector(':scope > otherwise')) branches.push({ texts: [''], uncertain: false });
    const texts = branches.flatMap((branch) => branch.texts);
    return { texts: texts.slice(0, 128), uncertain: texts.length > 128 || branches.some((branch) => branch.uncertain) };
  }
  if (!containers.has(node.tagName) && !statementTags.has(node.tagName) && node.tagName !== 'sql') {
    return { texts: [''], uncertain: true };
  }
  const result = expandChildren(node, namespace, root, files, stack);
  if (node.tagName === 'trim' || node.tagName === 'foreach') {
    result.texts = result.texts.map((text) => `${node.getAttribute('prefix') ?? node.getAttribute('open') ?? ''} ${text} ${node.getAttribute('suffix') ?? node.getAttribute('close') ?? ''}`);
  }
  if (node.tagName === 'if') result.texts = result.texts.map((text) => ` __stock_conditional__ ${text} `);
  return result;
}

function expandChildren(node, namespace, root, files, stack) {
  let texts = [''];
  let uncertain = false;
  for (const child of node.childNodes) {
    const part = expand(child, namespace, root, files, stack);
    uncertain ||= part.uncertain;
    if (texts.length * part.texts.length > 128) uncertain = true;
    texts = texts.flatMap((before) => part.texts.map((after) => `${before} ${after}`)).slice(0, 128);
  }
  return { texts, uncertain };
}

function scrubSql(sql) {
  let text = '';
  let uncertain = false;
  const mask = (value) => value.replace(/[^\n]/g, ' ');
  for (let i = 0; i < sql.length;) {
    const start = i;
    if (sql.startsWith('--', i)) {
      i = sql.indexOf('\n', i);
      if (i < 0) i = sql.length;
      text += mask(sql.slice(start, i));
    } else if (sql.startsWith('/*', i)) {
      i += 2;
      let depth = 1;
      while (i < sql.length && depth) {
        if (sql.startsWith('/*', i)) { depth++; i += 2; }
        else if (sql.startsWith('*/', i)) { depth--; i += 2; }
        else i++;
      }
      uncertain ||= depth !== 0;
      text += mask(sql.slice(start, i));
    } else if (sql[i] === "'" || sql[i] === '"') {
      const quote = sql[i++];
      const escape = quote === "'" && /[Ee]/.test(sql[start - 1] ?? '')
        && !/[A-Za-z0-9_$]/.test(sql[start - 2] ?? '');
      let closed = false;
      while (i < sql.length) {
        if (escape && sql[i] === '\\') { i += 2; continue; }
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) { i += 2; continue; }
          i++;
          closed = true;
          break;
        }
        i++;
      }
      uncertain ||= !closed;
      const value = sql.slice(start, i);
      if (quote === "'") text += mask(value);
      else {
        uncertain ||= value.includes('${');
        text += /^"[A-Za-z_][A-Za-z0-9_$]*"$/.test(value) ? value : '"__stock_quoted__"';
      }
    } else if (sql.startsWith('#{', i)) {
      const end = sql.indexOf('}', i + 2);
      if (end < 0) { uncertain = true; break; }
      i = end + 1;
      text += '__stock_parameter__';
    } else if (sql[i] === '$') {
      const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i))?.[0];
      if (!tag) { text += sql[i++]; continue; }
      const end = sql.indexOf(tag, i + tag.length);
      if (end < 0) { uncertain = true; text += mask(sql.slice(i)); break; }
      i = end + tag.length;
      text += mask(sql.slice(start, i));
    } else {
      text += sql[i++];
    }
  }
  return { text, uncertain };
}

export function extractStatements(xmlText, files = []) {
  const root = parseMapper(xmlText);
  if (!root) return [{ line: 1, uncertain: true, sql: '', verb: null, table: null }];
  if (root.tagName !== 'mapper') return [];
  const namespace = root.getAttribute('namespace') ?? '';
  const starts = [...xmlText.matchAll(/<(select|insert|update|delete|selectKey)\b[^>]*>/g)];
  let statementIndex = 0;
  const out = [];
  for (const node of root.querySelectorAll('select, insert, update, delete, selectKey')) {
    const start = starts[statementIndex++];
    const line = lineOfIndex(xmlText, start?.index ?? 0);
    const expanded = expandChildren(node, namespace, root, files, new Set());
    const identifier = '(?:"(?:[^"]|"")*"|[A-Za-z_][A-Za-z0-9_$]*)';
    const write = '(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM|MERGE(?:\\s+INTO)?)';
    const re = new RegExp(`(?<!")\\b(${write})\\s+(?:ONLY\\s+)?(${identifier}(?:\\s*\\.\\s*${identifier})*)`, 'gi');
    for (const text of expanded.texts) {
      const scrubbed = scrubSql(text);
      const sql = scrubbed.text;
      const uncertain = expanded.uncertain || scrubbed.uncertain || /\$\{/.test(sql)
        || new RegExp(`\\b${write}\\s+(?:ONLY\\s+)?__stock_parameter__\\b`, 'i').test(sql)
        || new RegExp(`\\b${write}\\s+(?:ONLY\\s+)?(?:${identifier}\\s*)?__stock_conditional__`, 'i').test(sql)
        || /\b(?:INSERT|DELETE)\s+__stock_conditional__\b/i.test(sql);
      const matches = [...sql.matchAll(re)].filter((m) => !/^(?:set|__stock_conditional__)$/i.test(m[2]));
      const unrecognized = /(?<!")\b(?:TRUNCATE|CALL|EXECUTE|EXEC|CREATE|ALTER|DROP|COPY)\b(?!")/i.test(sql)
        || sql.split(';').some((part) => {
          const command = part.replace(/^\s*(?:__stock_conditional__\s*)*/, '').trim();
          return command !== '' && !/^(?:SELECT|WITH|INSERT|UPDATE|DELETE|MERGE)\b/i.test(command);
        })
        || (!['select', 'selectKey'].includes(node.tagName) && !matches.length);
      if (uncertain || unrecognized) out.push({ line, sql, uncertain: true, verb: null, table: null });
      for (const match of matches) {
        const table = match[2].split('.').pop().trim().replace(/^"|"$/g, '').replace(/""/g, '"').toLowerCase();
        const command = match[1].toUpperCase().split(/\s+/)[0];
        const bodyStart = (start?.index ?? 0) + (start?.[0].length ?? 0);
        const verbInOriginal = new RegExp(`\\b${command}\\b`, 'i').exec(xmlText.slice(bodyStart));
        out.push({ line: verbInOriginal ? lineOfIndex(xmlText, bodyStart + verbInOriginal.index) : line, sql, uncertain: false, verb: command, table });
      }
    }
  }
  return out;
}
