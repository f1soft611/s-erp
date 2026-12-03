import {
  TEST_DB_HOST,
  TEST_DB_NAME,
  TEST_DB_USER,
} from './config.js';

const PREFLIGHT_ERROR = 'Isolated test database target verification failed';

export interface TargetIdentity {
  database_name: string | null;
  role_name: string | null;
  session_role: string | null;
  server_address: string | null;
  is_superuser: boolean | null;
  can_create_database: boolean | null;
  can_create_role: boolean | null;
  can_replicate: boolean | null;
  can_bypass_rls: boolean | null;
  has_role_membership: boolean | null;
  can_connect_elsewhere: boolean | null;
  has_non_default_extensions: boolean | null;
  can_execute_non_system_functions: boolean | null;
}

interface TargetQueryConnection {
  query(text: string): Promise<{ rows: TargetIdentity[] }>;
}

const TARGET_IDENTITY_QUERY = `
  SELECT current_database() AS database_name,
         current_user AS role_name,
         session_user AS session_role,
         inet_server_addr()::text AS server_address,
         r.rolsuper AS is_superuser,
         r.rolcreatedb AS can_create_database,
         r.rolcreaterole AS can_create_role,
         r.rolreplication AS can_replicate,
         r.rolbypassrls AS can_bypass_rls,
         EXISTS (
           SELECT 1
           FROM pg_auth_members AS membership
           WHERE membership.member = r.oid
         ) AS has_role_membership,
         EXISTS (
           SELECT 1
           FROM pg_database AS db_entry
           WHERE db_entry.datallowconn
             AND db_entry.datname <> current_database()
             AND has_database_privilege(
               current_user,
               db_entry.oid,
               'CONNECT'
             )
         ) AS can_connect_elsewhere,
         EXISTS (
           SELECT 1
           FROM pg_extension AS ext
           WHERE ext.extname <> 'plpgsql'
         ) AS has_non_default_extensions,
         EXISTS (
           SELECT 1
           FROM pg_proc AS proc
           JOIN pg_namespace AS ns
             ON ns.oid = proc.pronamespace
           WHERE ns.nspname NOT IN ('pg_catalog', 'information_schema')
             AND has_function_privilege(
               current_user,
               proc.oid,
               'EXECUTE'
             )
         ) AS can_execute_non_system_functions
  FROM pg_roles AS r
  WHERE r.rolname = current_user
`;

export async function assertSafeTarget(
  connection: TargetQueryConnection,
): Promise<void> {
  let identity: TargetIdentity | undefined;

  try {
    const result = await connection.query(TARGET_IDENTITY_QUERY);
    if (result.rows.length === 1) {
      identity = result.rows[0];
    }
  } catch {
    throw new Error(PREFLIGHT_ERROR);
  }

  if (
    !identity ||
    identity.database_name !== TEST_DB_NAME ||
    identity.role_name !== TEST_DB_USER ||
    identity.session_role !== TEST_DB_USER ||
    identity.server_address !== TEST_DB_HOST ||
    identity.is_superuser !== false ||
    identity.can_create_database !== false ||
    identity.can_create_role !== false ||
    identity.can_replicate !== false ||
    identity.can_bypass_rls !== false ||
    identity.has_role_membership !== false ||
    identity.can_connect_elsewhere !== false ||
    identity.has_non_default_extensions !== false ||
    identity.can_execute_non_system_functions !== false
  ) {
    throw new Error(PREFLIGHT_ERROR);
  }
}
