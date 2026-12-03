const POLICY_ERROR = 'Test database SQL policy violation';
const IDENTIFIER_ERROR = 'Invalid identifier';
const SUPPORTED_OBJECTS = new Set([
  'table',
  'index',
  'sequence',
  'view',
  'schema',
]);
const UNSAFE_FUNCTIONS = new Set([
  'dblink',
  'dblink_connect',
  'dblink_connect_u',
  'dblink_disconnect',
  'dblink_exec',
  'lo_export',
  'lo_import',
  'pg_cancel_backend',
  'pg_execute_server_program',
  'pg_log_backend_memory_contexts',
  'pg_ls_dir',
  'pg_read_binary_file',
  'pg_read_file',
  'pg_reload_conf',
  'pg_rotate_logfile',
  'pg_signal_backend',
  'pg_stat_file',
  'pg_terminate_backend',
  'pg_write_binary_file',
  'pg_write_file',
  'set_config',
]);

function tokenize(sql: string): string[] {
  const tokens: string[] = [];
  let index = 0;

  while (index < sql.length) {
    const character = sql[index];

    if (/\s/.test(character)) {
      index += 1;
      continue;
    }

    if (character === "'" || character === '"') {
      const quote = character;
      index += 1;
      const contentStart = index;
      let closed = false;

      while (index < sql.length) {
        if (sql[index] === quote) {
          if (sql[index + 1] === quote) {
            index += 2;
          } else {
            index += 1;
            closed = true;
            break;
          }
        } else {
          index += 1;
        }
      }

      if (!closed) {
        throw new Error(POLICY_ERROR);
      }
      if (quote === '"') {
        tokens.push(
          sql.slice(contentStart, index - 1).replace(/""/g, '"').toLowerCase(),
        );
      }
      continue;
    }

    if ('(),'.includes(character)) {
      tokens.push(character);
      index += 1;
      continue;
    }

    if (/[A-Za-z_]/.test(character)) {
      const start = index;
      index += 1;
      while (index < sql.length && /[A-Za-z0-9_$]/.test(sql[index])) {
        index += 1;
      }
      tokens.push(sql.slice(start, index).toLowerCase());
      continue;
    }

    index += 1;
  }

  return tokens;
}

function skipParenthesized(tokens: string[], start: number): number {
  if (tokens[start] !== '(') {
    return -1;
  }

  let depth = 1;
  let index = start + 1;
  while (index < tokens.length && depth > 0) {
    if (tokens[index] === '(') depth += 1;
    if (tokens[index] === ')') depth -= 1;
    index += 1;
  }

  return depth === 0 ? index : -1;
}

function isValidCteSelect(tokens: string[]): boolean {
  let index = tokens[1] === 'recursive' ? 2 : 1;

  while (index < tokens.length) {
    const name = tokens[index];
    if (!name || !/^[a-z_][a-z0-9_$]*$/.test(name)) {
      return false;
    }
    index += 1;

    if (tokens[index] === '(') {
      index = skipParenthesized(tokens, index);
      if (index < 0) return false;
    }

    if (tokens[index] !== 'as') return false;
    index += 1;
    if (tokens[index] === 'not' && tokens[index + 1] === 'materialized') {
      index += 2;
    } else if (tokens[index] === 'materialized') {
      index += 1;
    }

    index = skipParenthesized(tokens, index);
    if (index < 0) return false;
    if (tokens[index] !== ',') break;
    index += 1;
  }

  return tokens[index] === 'select';
}

function isSupportedCreate(tokens: string[]): boolean {
  let objectIndex = 1;

  if (tokens[1] === 'or' && tokens[2] === 'replace') {
    objectIndex = 3;
    return tokens[objectIndex] === 'view';
  }

  if (tokens[objectIndex] === 'unique') {
    objectIndex += 1;
  }

  return SUPPORTED_OBJECTS.has(tokens[objectIndex] ?? '');
}

function isSupportedAlterOrDrop(tokens: string[]): boolean {
  return SUPPORTED_OBJECTS.has(tokens[1] ?? '');
}

export function validateWriteSql(sql: string): string {
  const statement = sql.trim();
  if (
    !statement ||
    statement.includes(';') ||
    statement.includes('--') ||
    statement.includes('/*') ||
    statement.includes('*/')
  ) {
    throw new Error(POLICY_ERROR);
  }

  const tokens = tokenize(statement);
  const command = tokens[0];
  if (
    !command ||
    tokens.includes('concurrently') ||
    tokens.some((token) => UNSAFE_FUNCTIONS.has(token))
  ) {
    throw new Error(POLICY_ERROR);
  }

  if (
    (command === 'insert' ||
      command === 'update' ||
      command === 'delete' ||
      command === 'merge') &&
    tokens.includes('returning')
  ) {
    throw new Error(POLICY_ERROR);
  }

  if (command === 'with' && !isValidCteSelect(tokens)) {
    throw new Error(POLICY_ERROR);
  }

  const supported =
    command === 'select' ||
    command === 'with' ||
    command === 'insert' ||
    command === 'update' ||
    command === 'delete' ||
    command === 'merge' ||
    (command === 'create' && isSupportedCreate(tokens)) ||
    ((command === 'alter' || command === 'drop') &&
      isSupportedAlterOrDrop(tokens)) ||
    (command === 'truncate' &&
      (tokens[1] === 'table' || tokens.length > 1));

  if (!supported) {
    throw new Error(POLICY_ERROR);
  }

  return statement;
}

export function isCursorQuery(sql: string): boolean {
  const command = tokenize(sql.trim())[0];
  return command === 'select' || command === 'with';
}

export function validateIdentifier(value: string): string {
  if (!/^[A-Za-z0-9_]+$/.test(value)) {
    throw new Error(IDENTIFIER_ERROR);
  }

  return value;
}
