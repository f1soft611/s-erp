// smoke-tenant-routing.sh 가 띄운 일회용 앱에 HTTP 로 확인한다.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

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

const refresh = () => call('POST', '/auth/refresh', { body: { refreshToken: tenantPlatform.refreshToken } });
assert.equal((await refresh()).resultCode, '200');
assert.equal((await login('admin.kim', 'x', 'T0000000000')).resultCode, '300');
sql('s-erp_central', `UPDATE tb_system_tenant_db SET use_at='N' WHERE tenant_id = ${item.tenantId}`);
assert.equal((await refresh()).resultCode, '401');
assert.equal((await login('f1soft', 'platform-test-only', code)).resultCode, '300');
await call('GET', '/api/v1/hr/employees', { token: tenantPlatform.jToken, status: 401 });
ok('미사용 테넌트는 갱신·로그인·요청 거부');
