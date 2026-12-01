const assert = require('node:assert/strict');
const {
  Assignment,
  Student
} = require('../src/models');
const { runAsSuperAdmin, runWithTenant } = require('../src/services/tenant-context');

async function runHook(
  Model,
  operation,
  query,
  context = callback => runWithTenant('school-a', callback)
) {
  const hookName = operation === 'aggregate'
    ? 'scopeAggregate'
    : operation === 'estimatedDocumentCount'
      ? 'rejectUnscopedEstimate'
      : 'scopeQuery';
  const hook = Model.schema.s.hooks._pres.get(operation)
    ?.find((registered) => registered.fn.name === hookName);
  assert.ok(hook, `tenant middleware is registered for ${operation}`);
  return context(() => hook.fn.call(query));
}

async function verifyQueryScoping() {
  const operations = [
    ['find', () => Student.find({ id: 'student-a', schoolId: 'school-b' })],
    ['findOne', () => Student.findOne({ id: 'student-a', schoolId: 'school-b' })],
    ['countDocuments', () => Student.countDocuments({ schoolId: 'school-b' })],
    ['deleteMany', () => Student.deleteMany({ schoolId: 'school-b' })],
    ['deleteOne', () => Student.deleteOne({ schoolId: 'school-b' })],
    ['findOneAndDelete', () => Student.findOneAndDelete({ schoolId: 'school-b' })],
    ['distinct', () => Student.distinct('name', { schoolId: 'school-b' })]
  ];

  for (const [operation, createQuery] of operations) {
    const query = createQuery();
    await runHook(Student, operation, query);
    assert.equal(query.getFilter().schoolId, 'school-a', `${operation} is scoped to the current school`);
  }
}

async function verifyWriteScoping() {
  const updateOperations = [
    ['updateOne', () => Student.updateOne(
      { id: 'student-a', schoolId: 'school-b' },
      {
        $set: { name: 'Updated', schoolId: 'school-b' },
        $unset: { schoolId: 1 },
        $rename: { schoolId: 'other', name: 'schoolId' }
      },
      { upsert: true }
    )],
    ['updateMany', () => Student.updateMany(
      { schoolId: 'school-b' },
      { $set: { name: 'Updated', schoolId: 'school-b' } }
    )],
    ['findOneAndUpdate', () => Student.findOneAndUpdate(
      { id: 'student-a', schoolId: 'school-b' },
      { $set: { name: 'Updated', schoolId: 'school-b' } }
    )]
  ];

  for (const [operation, createQuery] of updateOperations) {
    const query = createQuery();
    await runHook(Student, operation, query);
    assert.equal(query.getFilter().schoolId, 'school-a');
    const update = query.getUpdate();
    assert.equal(update.$set?.schoolId, undefined);
    assert.equal(update.$setOnInsert?.schoolId, 'school-a');
    assert.equal(update.$unset?.schoolId, undefined);
    assert.equal(update.$rename?.schoolId, undefined);
    assert.equal(update.$rename?.name, undefined);
  }

  const replacement = Student.replaceOne(
    { id: 'student-a', schoolId: 'school-b' },
    { id: 'student-a', name: 'Replacement', schoolId: 'school-b' }
  );
  await runHook(Student, 'replaceOne', replacement);
  assert.equal(replacement.getFilter().schoolId, 'school-a');
  assert.equal(replacement.getUpdate().schoolId, 'school-a');

  const findAndReplace = Student.findOneAndReplace(
    { id: 'student-a', schoolId: 'school-b' },
    { id: 'student-a', name: 'Replacement', schoolId: 'school-b' }
  );
  await runHook(Student, 'findOneAndReplace', findAndReplace);
  assert.equal(findAndReplace.getFilter().schoolId, 'school-a');
  assert.equal(findAndReplace.getUpdate().schoolId, 'school-a');
}

async function verifyAggregateScoping() {
  const aggregate = Assignment.aggregate([{ $group: { _id: '$className' } }]);
  await runHook(Assignment, 'aggregate', aggregate);
  assert.deepEqual(aggregate.pipeline()[0], { $match: { schoolId: 'school-a' } });
}

async function verifyFailClosedAndPrivilegedScopes() {
  const unscopedQuery = Student.findOne({ id: 'student-a' });
  await assert.rejects(
    runHook(Student, 'findOne', unscopedQuery, callback => callback()),
    /school context is required/
  );

  const estimate = Student.estimatedDocumentCount();
  await assert.rejects(
    runHook(Student, 'estimatedDocumentCount', estimate),
    /Estimated counts are not available/
  );

  const adminQuery = Student.findOne({ id: 'student-a' });
  await runHook(Student, 'findOne', adminQuery, callback => runAsSuperAdmin(callback));
  assert.equal(adminQuery.getFilter().schoolId, undefined);
}

async function verifyDocumentTenantAssignment() {
  const document = new Student({
    id: 'student-a',
    name: 'Student A',
    className: 'Class A',
    gradeLevel: 'Grade 1'
  });
  await runWithTenant('school-a', () => document.validate());
  assert.equal(document.schoolId, 'school-a');

  const mismatchedDocument = new Student({
    id: 'student-b',
    name: 'Student B',
    className: 'Class B',
    gradeLevel: 'Grade 1',
    schoolId: 'school-b'
  });
  await assert.rejects(
    runWithTenant('school-a', () => mismatchedDocument.validate()),
    /cannot be moved between schools/
  );
}

(async () => {
  await verifyQueryScoping();
  await verifyWriteScoping();
  await verifyAggregateScoping();
  await verifyFailClosedAndPrivilegedScopes();
  await verifyDocumentTenantAssignment();
  console.log('Tenant isolation middleware checks passed.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
