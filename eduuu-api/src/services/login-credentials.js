const { createHmac, randomBytes } = require('node:crypto');

function createLoginId() {
  let value = '';
  while (value.length < 8) {
    value += randomBytes(12).toString('base64url').replace(/[^a-zA-Z0-9]/g, '');
  }
  return value.slice(0, 8).toUpperCase();
}

function hashLoginId(schoolId, loginId) {
  return createHmac('sha256', process.env.JWT_SECRET)
    .update(`${schoolId}\0${loginId.trim().toUpperCase()}`)
    .digest('hex');
}

module.exports = { createLoginId, hashLoginId };
