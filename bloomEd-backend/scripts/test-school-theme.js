const assert = require('node:assert/strict');
const { SchoolSettings } = require('../src/models');
const { validateSchoolLogo } = require('../src/services/school-logo');

function createSettings(primaryColor) {
  return new SchoolSettings({
    schoolId: 'school-test',
    key: 'global',
    schoolName: 'Test School',
    academicYear: '2026/2027',
    term: 'First Term',
    language: 'English',
    timezone: 'UTC',
    ...(primaryColor === undefined ? {} : { primaryColor })
  });
}

assert.equal(createSettings().primaryColor, '#16a34a');
assert.equal(createSettings('#123ABC').validateSync(), undefined);
assert.ok(createSettings('red').validateSync().errors.primaryColor);
assert.equal(validateSchoolLogo(''), '');
assert.equal(validateSchoolLogo('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');
assert.throws(() => validateSchoolLogo('data:image/png;base64,YWJj'), /contents do not match/);
assert.throws(() => validateSchoolLogo('data:image/svg+xml;base64,PHN2Zz4='), /PNG, JPEG, or WebP/);
const oversizedPng = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  Buffer.alloc(1024 * 1024 - 7)
]).toString('base64');
assert.throws(() => validateSchoolLogo(`data:image/png;base64,${oversizedPng}`), /no larger than 1 MB/);

console.log('School theme model checks passed.');
