const bcrypt = require('bcryptjs');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { signToken, authenticate, authorize, asyncHandler } = require('../middleware/auth');
const { mongoose } = require('../config/db');
const { AdminRegistration, School, SchoolSettings, User } = require('../models');
const { createLoginId } = require('../services/login-credentials');
const { tenantModels } = require('../services/tenant-models');
const { runWithTenant } = require('../services/tenant-context');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many super-admin login attempts. Try again later.' }
});

function statusError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function configuredCredentials() {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const passwordHash = process.env.SUPER_ADMIN_PASSWORD_HASH;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof passwordHash !== 'string' || !/^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(passwordHash)) {
    return null;
  }
  return { email, passwordHash };
}

function schoolAbbreviation(schoolName) {
  const words = schoolName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().match(/[A-Z0-9]+/g) || [];
  const abbreviation = words.length > 1
    ? words.map((word) => word[0]).join('').slice(0, 6)
    : (words[0] || '').slice(0, 6);
  return abbreviation || 'SCHOOL';
}

async function createUniqueIds(abbreviation) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const schoolId = `${abbreviation}-${createLoginId()}`;
    const adminId = `${abbreviation}-${createLoginId()}`;
    const [schoolExists, adminExists] = await Promise.all([
      School.exists({ id: schoolId }),
      User.exists({ id: adminId })
    ]);
    if (!schoolExists && !adminExists) return { schoolId, adminId };
  }
  throw statusError('Could not generate unique school and administrator IDs. Try again.', 503);
}

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const credentials = configuredCredentials();
  if (!credentials) {
    throw statusError('Super-admin access is not configured on this server.', 503);
  }

  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' ||
      Buffer.byteLength(password, 'utf8') > 72) {
    throw statusError('Email and password are required.', 400);
  }

  const passwordMatches = await bcrypt.compare(password, credentials.passwordHash);
  if (email.trim().toLowerCase() !== credentials.email || !passwordMatches) {
    throw statusError('Invalid email or password.', 401);
  }

  const user = {
    id: 'super-admin',
    name: 'Super Admin',
    email: credentials.email,
    role: 'super_admin'
  };
  return res.json({
    token: signToken(user),
    user
  });
}));

router.post('/schools', authenticate, authorize(['super_admin']), asyncHandler(async (req, res) => {
  const { schoolName, adminName, email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (typeof schoolName !== 'string' || !schoolName.trim() || schoolName.trim().length > 120 ||
      typeof adminName !== 'string' || !adminName.trim() || adminName.trim().length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254 ||
      typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw statusError('Enter a school name, administrator name, valid email, and password of 12 to 72 bytes.', 400);
  }
  if (await User.exists({ email: normalizedEmail })) {
    throw statusError('An account with that email already exists.', 409);
  }

  const abbreviation = schoolAbbreviation(schoolName.trim());
  const { schoolId, adminId } = await createUniqueIds(abbreviation);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await School.create([{
        id: schoolId,
        schoolName: schoolName.trim(),
        status: 'active',
        adminName: adminName.trim(),
        adminEmail: normalizedEmail,
        ownerAdminId: adminId
      }], { session });
      await runWithTenant(schoolId, async () => {
        await User.create([{
          id: adminId,
          schoolId,
          name: adminName.trim(),
          email: normalizedEmail,
          passwordHash: await bcrypt.hash(password, 12),
          role: 'admin',
          status: 'active',
          emailVerified: true
        }], { session });
        await SchoolSettings.create([{
          key: 'global',
          schoolName: schoolName.trim(),
          academicYear: `${new Date().getUTCFullYear()}/${new Date().getUTCFullYear() + 1}`,
          term: 'First Term',
          language: 'English',
          timezone: 'Africa/Lagos'
        }], { session });
      });
    });
  } finally {
    await session.endSession();
  }

  return res.status(201).json({
    message: 'School and verified administrator created.',
    school: { id: schoolId, schoolName: schoolName.trim(), status: 'active' },
    admin: { id: adminId, name: adminName.trim(), email: normalizedEmail, status: 'active', emailVerified: true }
  });
}));

router.get('/schools', authenticate, authorize(['super_admin']), asyncHandler(async (req, res) => {
  const schools = await School.find({})
    .sort({ createdAt: -1 })
    .limit(500)
    .select('-schoolLogoData')
    .lean();
  const schoolIds = schools.map((school) => school.id);
  const admins = schoolIds.length
    ? await User.find({ schoolId: { $in: schoolIds }, role: 'admin' })
      .select('id schoolId name email status emailVerified createdAt')
      .sort({ createdAt: -1 })
      .lean()
    : [];
  const adminsBySchool = new Map();
  for (const admin of admins) {
    const schoolAdmins = adminsBySchool.get(admin.schoolId) || [];
    schoolAdmins.push({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      status: admin.status,
      emailVerified: admin.emailVerified,
      createdAt: admin.createdAt
    });
    adminsBySchool.set(admin.schoolId, schoolAdmins);
  }
  const result = schools.map((school) => ({
    id: school.id,
    schoolName: school.schoolName,
    status: school.status,
    adminName: school.adminName,
    adminEmail: school.adminEmail,
    pendingExpiresAt: school.pendingExpiresAt,
    createdAt: school.createdAt,
    updatedAt: school.updatedAt,
    admins: adminsBySchool.get(school.id) || []
  }));
  return res.json({
    schools: result,
    totals: {
      schools: result.length,
      active: result.filter((school) => school.status === 'active').length,
      pending: result.filter((school) =>
        school.status === 'pending_email_verification' &&
        (!school.pendingExpiresAt || school.pendingExpiresAt > new Date())
      ).length,
      admins: admins.length
    }
  });
}));

router.delete('/schools/:schoolId', authenticate, authorize(['super_admin']), asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  let schoolName;
  try {
    await session.withTransaction(async () => {
      const school = await School.findOne({ id: req.params.schoolId }).session(session);
      if (!school) throw statusError('School was not found.', 404);

      for (const Model of tenantModels) {
        await Model.deleteMany({ schoolId: school.id }, { session });
      }
      await AdminRegistration.deleteMany({ schoolId: school.id }, { session });
      await School.deleteOne({ id: school.id }, { session });
      schoolName = school.schoolName;
    });
  } finally {
    await session.endSession();
  }

  return res.json({ message: `School "${schoolName}" and its records were deleted.` });
}));

router.patch('/schools/:schoolId/status', authenticate, authorize(['super_admin']), asyncHandler(async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'suspended'].includes(status)) {
    throw statusError('School status must be active or suspended.', 400);
  }

  const school = await School.findOne({ id: req.params.schoolId });
  if (!school) throw statusError('School was not found.', 404);
  if (school.status === 'pending_email_verification') {
    throw statusError('A school cannot be managed until its administrator verifies the registration email.', 409);
  }
  if (status === 'active') {
    const activeAdmin = await User.exists({
      schoolId: school.id,
      role: 'admin',
      status: 'active'
    });
    if (!activeAdmin) {
      throw statusError('Activate at least one school administrator before activating this school.', 409);
    }
  }
  school.status = status;
  if (status === 'active') school.pendingExpiresAt = undefined;
  await school.save();
  return res.json({ message: 'School status updated.', status: school.status });
}));

router.patch('/schools/:schoolId/admins/:adminId', authenticate, authorize(['super_admin']), asyncHandler(async (req, res) => {
  const { password, status } = req.body || {};
  const hasPassword = typeof password === 'string';
  const hasStatus = typeof status === 'string';
  if ((!hasPassword && !hasStatus) ||
      (hasPassword && (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72)) ||
      (hasStatus && !['active', 'inactive'].includes(status))) {
    throw statusError('Provide an admin status (active or inactive) or a new password of 12 to 72 bytes.', 400);
  }

  const admin = await User.findOne({
    id: req.params.adminId,
    schoolId: req.params.schoolId,
    role: 'admin'
  });
  if (!admin) throw statusError('School administrator was not found.', 404);
  if (hasStatus) admin.status = status;
  if (hasPassword) {
    admin.passwordHash = await bcrypt.hash(password, 12);
    admin.authVersion = (admin.authVersion || 0) + 1;
  }
  await admin.save();

  return res.json({
    message: hasPassword ? 'Administrator password reset.' : 'Administrator status updated.',
    admin: { id: admin.id, name: admin.name, email: admin.email, status: admin.status }
  });
}));

module.exports = router;
