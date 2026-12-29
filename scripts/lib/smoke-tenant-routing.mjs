// smoke-tenant-routing.sh 가 띄운 일회용 앱에 HTTP 로 확인한다.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const [base, dbPort] = process.argv.slice(2);
const sql = (db, query) => execFileSync(process.env.PSQL,
  ['-h', '127.0.0.1', '-p', dbPort, '-U', 'spike', '-d', db, '-tAc', query], { encoding: 'utf8' }).trim();

async function call(method, path, { token, body, status = 200 } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { ...(token && { Authorization: token }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  assert.equal(response.status, status, `${method} ${path} → ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}
const login = (id, password, tenantCode) =>
  call('POST', '/auth/login-jwt', { body: { id, password, tenantCode, tenantId: 1 } });
const ok = (label) => console.log(`ok - ${label}`);

const platform = await login('f1soft', 'platform-test-only', 'T0000000000');
assert.equal(platform.resultCode, '200', JSON.stringify(platform));
ok('등록되지 않은 코드는 중앙 DB에서 로그인');

const created = await call('POST', '/api/v1/system/tenant-databases', {
  token: platform.jToken,
  body: {
    company: { companyName: '확인상사', businessNo: '555-55-55555', ceoName: '대표', zipCode: '00000',
      address: '주소', addressDetail: '', businessType: '업태', businessItem: '종목', phone: '02-000-0000', fax: '' },
    admin: { adminName: '관리자', adminEmail: 'admin@example.com', loginId: 'admin.kim' },
  },
});
const item = created.result.item;
assert.equal(item.dbStatus, 'NORMAL', JSON.stringify(item));
ok('API로 테넌트 DB 생성');

const listed = (await call('GET', '/api/v1/system/tenant-databases', { token: platform.jToken })).result.resultList
  .find((row) => row.tenantId === item.tenantId);
assert.equal(listed.pendingCount, 0, JSON.stringify(listed));
const migrated = (await call('POST', `/api/v1/system/tenant-databases/${item.tenantId}/migrate`,
  { token: platform.jToken, body: {} })).result.item;
assert.equal(migrated.success, true, JSON.stringify(migrated));
assert.equal(migrated.appliedVersion, listed.appliedVersion);
ok('마이그레이션 API: 대기 없음, 다시 적용해도 버전 유지');

const code = 'T5555555555';
const db = 'serp_t5555555555';
const tenantPlatform = await login('f1soft', 'platform-test-only', code);
assert.equal(tenantPlatform.resultCode, '200', JSON.stringify(tenantPlatform));
assert.equal(tenantPlatform.resultVO.tenantId, item.tenantId);
await call('GET', '/api/v1/menus/my', { token: tenantPlatform.jToken });
const employees = await call('GET', '/api/v1/hr/employees', { token: tenantPlatform.jToken });
assert.match(JSON.stringify(employees), /admin\.kim|관리자/);
ok('새 테넌트 로그인, 메뉴·사원 조회');

const admin = await login('admin.kim', item.temporaryPassword, code);
assert.equal(admin.resultCode, '200', JSON.stringify(admin));
const hash = () => sql(db, "SELECT password_hash FROM tb_login_account WHERE login_code='admin.kim'");
const before = hash();
await call('PUT', '/api/v1/users/me/password', {
  token: admin.jToken,
  body: { currentPassword: item.temporaryPassword, newPassword: 'Changed-Passw0rd!', newPasswordConfirm: 'Changed-Passw0rd!' },
});
assert.notEqual(hash(), before);
assert.equal((await login('admin.kim', 'Changed-Passw0rd!', code)).resultCode, '200');
ok('저장이 테넌트 DB에 반영');

assert.equal(sql('s-erp_central', "SELECT count(*) FROM tb_login_account WHERE tenant_id <> 1"), '0');
assert.equal(sql('s-erp_central', `SELECT count(*) FROM tb_system_access_log WHERE tenant_id = ${item.tenantId}`), '0');
assert.equal(sql(db, "SELECT count(*) FROM tb_system_access_log WHERE event_cd='LOGIN_OK'"), '3');
ok('중앙 DB에는 새 테넌트의 계정·이력이 없음');

// 로그인 없이 여는 링크: 표시된 테넌트 DB에서 찾는다.
const shareToken = `${item.tenantId}~${'A'.repeat(22)}`;
const codeHash = createHash('sha256').update('saltABCD2345').digest('hex');
sql(db, `INSERT INTO tb_common_share_link (share_token, link_scope, tenant_id, doc_type, doc_ref_id, doc_title,
  payload, code_salt, code_hash, expires_at, created_by) VALUES ('${shareToken}', 'EXTERNAL', ${item.tenantId},
  'SALES_STATEMENT', 1, 'doc', '{"a":1}', 'salt', '${codeHash}', now() + interval '1 day', 'admin.kim')`);
assert.equal((await call('GET', `/api/public/short-links/${shareToken}`)).result.scope, 'EXTERNAL');
assert.equal((await call('GET', `/api/public/shares/${shareToken}`)).result.available, true);
const opened = await call('POST', `/api/public/shares/${shareToken}/verify`, { body: { code: 'ABCD2345' } });
assert.deepEqual(opened.result.payload, { a: 1 });
assert.equal((await call('GET', `/api/public/shares/${'A'.repeat(22)}`)).result.available, false);
ok('테넌트 DB의 공유 링크를 로그인 없이 열람');

// 테넌트 DB의 알림 대기 목록도 예약 작업이 처리한다(푸시는 꺼져 있어 받는 사람 없음으로 끝난다).
sql(db, `WITH n AS (INSERT INTO tb_notification (tenant_id, recipient_user_id, event_type, source_type, source_id,
  title, summary) SELECT tenant_id, user_id, 'SCHEDULE_SHARED', 'SCHEDULE', 1, 't', 's' FROM tb_user LIMIT 1
  RETURNING notification_id) INSERT INTO tb_push_outbox (notification_id) SELECT notification_id FROM n`);
const outbox = () => sql(db, 'SELECT status FROM tb_push_outbox');
for (let i = 0; i < 20 && outbox() === 'PENDING'; i += 1) await new Promise((done) => setTimeout(done, 1000));
assert.equal(outbox(), 'NO_RECIPIENT');
ok('테넌트 DB의 알림 대기 목록 처리');

const refresh = () => call('POST', '/auth/refresh', { body: { refreshToken: tenantPlatform.refreshToken } });
assert.equal((await refresh()).resultCode, '200');
assert.equal((await login('admin.kim', 'x', 'T0000000000')).resultCode, '300');
sql('s-erp_central', `UPDATE tb_system_tenant_db SET use_at='N' WHERE tenant_id = ${item.tenantId}`);
assert.equal((await refresh()).resultCode, '401');
assert.equal((await login('f1soft', 'platform-test-only', code)).resultCode, '300');
await call('GET', '/api/v1/hr/employees', { token: tenantPlatform.jToken, status: 401 });
assert.equal((await call('GET', `/api/public/shares/${shareToken}`)).result.available, false);
ok('미사용 테넌트는 갱신·로그인·요청 거부');
