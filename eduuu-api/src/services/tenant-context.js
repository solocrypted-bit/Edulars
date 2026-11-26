const { AsyncLocalStorage } = require('node:async_hooks');

const storage = new AsyncLocalStorage();

function runWithTenant(schoolId, callback) {
  return storage.run({ schoolId, isSuperAdmin: false }, callback);
}

function runAsSuperAdmin(callback) {
  return storage.run({ schoolId: null, isSuperAdmin: true }, callback);
}

function getTenantContext() {
  return storage.getStore();
}

module.exports = { getTenantContext, runAsSuperAdmin, runWithTenant };
