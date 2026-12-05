export function validateOrigins(frontend, backend) {
  const parse = (input) => {
    let url;
    try { url = new URL(input); } catch { throw new RangeError('Invalid local origin'); }
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port
        || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new RangeError('Only explicit loopback HTTP origins are permitted');
    }
    return url.origin;
  };
  const front = parse(frontend);
  const back = parse(backend);
  if (front === back) throw new RangeError('Frontend and backend must use separate ports');
  return { frontend: front, backend: back };
}

export function assertLoopbackSockets(netstat, backendPort) {
  if (!Number.isInteger(backendPort) || backendPort < 1 || backendPort > 65535) throw new RangeError('Invalid port');
  const rows = String(netstat).split(/\r?\n/).map((line) => line.trim().split(/\s+/))
    .filter((parts) => parts.length === 5 && parts[0] === 'TCP');
  const listeners = rows.filter((parts) => parts[1] === `127.0.0.1:${backendPort}` && parts[3] === 'LISTENING');
  if (listeners.length !== 1) throw new Error('Backend is not bound exclusively to the expected loopback port');
  const pid = listeners[0][4];
  if (rows.some((parts) => parts[3] === 'LISTENING' && parts[4] === pid
      && !parts[1].startsWith('127.0.0.1:'))) {
    throw new Error('Backend also listens on another address');
  }
  const connections = rows.filter((parts) => parts[4] === pid && parts[3] === 'ESTABLISHED');
  const dbConnections = connections.filter((parts) => parts[1].startsWith('127.0.0.1:') && parts[2] === '127.0.0.1:55432');
  if (!dbConnections.length || connections.some((parts) => !dbConnections.includes(parts)
      && !(parts[1] === `127.0.0.1:${backendPort}` && parts[2].startsWith('127.0.0.1:')))) {
    throw new Error('Backend sockets are not restricted to the test DB port and local clients');
  }
  return { pid: Number(pid), dbClientPorts: dbConnections.map((parts) => Number(parts[1].split(':').pop())) };
}

export function assertDatabaseSessions(clientPorts, rows) {
  if (!Array.isArray(clientPorts) || !clientPorts.length || !Array.isArray(rows)) {
    throw new Error('Backend database sessions could not be verified');
  }
  for (const port of clientPorts) {
    const matches = rows.filter((row) => row.client_port === port);
    if (matches.length !== 1 || !['correct_server', 'correct_database', 'safe_role', 'other_db_denied', 'file_program_denied']
      .every((field) => matches[0][field] === true)) {
      throw new Error('Backend database identity or permissions could not be verified');
    }
  }
}
