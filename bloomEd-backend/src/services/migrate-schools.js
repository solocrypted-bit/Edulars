const { randomUUID } = require('node:crypto');
const {
  AdminRegistration,
  AssignmentSubmission,
  ClassRecord,
  Invoice,
  School,
  SchoolSettings,
  User
} = require('../models');
const { tenantModels } = require('./tenant-models');

async function migrateLegacySchoolData() {
  const [legacyDocument, legacyRegistration] = await Promise.all([
    Promise.all(
      tenantModels.map((Model) => Model.collection.findOne({ schoolId: { $exists: false } }))
    ),
    AdminRegistration.collection.findOne({ schoolId: { $exists: false } })
  ]);
  const hasLegacyRecords = legacyDocument.some(Boolean) || Boolean(legacyRegistration);
  if (hasLegacyRecords) {
    let legacySchool = await School.findOne({ legacy: true }).lean();
    if (!legacySchool) {
      const [settings, admin, pending] = await Promise.all([
        SchoolSettings.collection.findOne({ key: 'global' }),
        User.collection.findOne({ role: 'admin', status: 'active' }),
        legacyRegistration ? Promise.resolve(legacyRegistration) : AdminRegistration.findOne({}).lean()
      ]);
      const schoolId = randomUUID();
      const schoolName = settings?.schoolName || pending?.schoolName || 'bloomEd School';
      const hasActiveAdmin = Boolean(admin);
      const school = await School.create({
        id: schoolId,
        schoolName,
        schoolLogoData: settings?.schoolLogoData || pending?.schoolLogoData || '',
        status: hasActiveAdmin ? 'active' : pending ? 'pending_email_verification' : 'active',
        adminName: admin?.name || pending?.name || '',
        adminEmail: admin?.email || pending?.email || '',
        ownerAdminId: admin?.id || null,
        legacy: true,
        ...(pending && !hasActiveAdmin ? { pendingExpiresAt: pending.expiresAt } : {})
      });
      legacySchool = school.toObject();
      console.log(`Migrating existing school records to school ${schoolId} (${schoolName}).`);
    }

    await AdminRegistration.collection.updateMany(
      { schoolId: { $exists: false } },
      { $set: { schoolId: legacySchool.id } }
    );
    for (const Model of tenantModels) {
      await Model.collection.updateMany(
        { schoolId: { $exists: false } },
        { $set: { schoolId: legacySchool.id } }
      );
    }
  }

  const legacyIndexes = [
    [ClassRecord, 'name_1'],
    [SchoolSettings, 'key_1'],
    [AssignmentSubmission, 'assignmentId_1_studentId_1'],
    [Invoice, 'studentId_1_snapshotKey_1'],
    [AdminRegistration, 'key_1']
  ];
  for (const [Model, indexName] of legacyIndexes) {
    const collectionExists = await Model.db.db
      .listCollections({ name: Model.collection.name }, { nameOnly: true })
      .hasNext();
    if (!collectionExists) continue;
    const indexes = await Model.collection.indexes();
    if (indexes.some((index) => index.name === indexName)) {
      await Model.collection.dropIndex(indexName);
    }
  }
}

module.exports = { migrateLegacySchoolData };
