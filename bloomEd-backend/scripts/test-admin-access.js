const assert = require('node:assert/strict');
const { authorize } = require('../src/middleware/auth');
const { ADMIN_ACCESS_FEATURES } = require('../src/services/admin-access');

function isAuthorized(user, roles, feature) {
  let allowed = false;
  let statusCode;
  authorize(roles, feature)(
    { user },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json() {}
    },
    () => {
      allowed = true;
    }
  );
  return { allowed, statusCode };
}

const teacher = { role: 'teacher', delegatedFeatures: ['finance'] };
assert.equal(isAuthorized(teacher, ['admin'], 'finance').allowed, true);
assert.deepEqual(isAuthorized(teacher, ['admin'], 'reports'), { allowed: false, statusCode: 403 });
assert.deepEqual(isAuthorized({ role: 'teacher', delegatedFeatures: [] }, ['admin'], 'finance'), {
  allowed: false,
  statusCode: 403
});
assert.deepEqual(isAuthorized({ role: 'parent', delegatedFeatures: ['finance'] }, ['admin'], 'finance'), {
  allowed: false,
  statusCode: 403
});
assert.equal(isAuthorized({ role: 'admin' }, ['admin'], 'finance').allowed, true);
assert.equal(isAuthorized(teacher, ['teacher']).allowed, true);
assert.equal(ADMIN_ACCESS_FEATURES.length, 7);

console.log('Delegated admin access checks passed.');
