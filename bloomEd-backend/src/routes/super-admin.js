const { randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { signToken, authenticate, authorize, asyncHandler } = require('../middleware/auth');
const { mongoose } = require('../config/db');
const { AdminRegistration, School, SchoolSettings, Teacher, User } = require('../models');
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

function normalizedEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw statusError('Enter a valid teacher email address.', 400);
  }
  return email;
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

router.get('/schools/:schoolId/teachers', authenticate, authorize(['super_admin']), asyncHandler(async (req, res) => {
  const email = normalizedEmail(req.query.email);
  const school = await School.findOne({ id: req.params.schoolId }).select('id schoolName').lean();
  if (!school) throw statusError('School was not found.', 404);

  const teachers = await runWithTenant(school.id, async () => {
    const accountByEmail = await User.findOne({ email }).select('id name email role status').lean();
    const teacherFilter = accountByEmail
      ? { $or: [{ email }, { userId: accountByEmail.id }] }
      : { email };
    const profiles = await Teacher.find(teacherFilter)
      .select('id userId name email subject phone qualification experience classNames status createdAt updatedAt')
      .sort({ createdAt: -1 })
      .lean();
    const linkedUserIds = [...new Set(profiles.map((teacher) => teacher.userId).filter(Boolean))];
    const linkedUsers = linkedUserIds.length
      ? await User.find({ id: { $in: linkedUserIds } }).select('id name email role status').lean()
      : [];
    const linkedUsersById = new Map(linkedUsers.map((user) => [user.id, user]));

    if (!profiles.length) {
      if (!accountByEmail) return [];
      const isTeacherAccount = accountByEmail.role === 'teacher';
      return [{
        id: accountByEmail.id,
        profileExists: false,
        name: accountByEmail.name,
        email: accountByEmail.email,
        subject: '',
        phone: '',
        qualification: '',
        experience: 0,
        classNames: [],
        status: 'missing',
        accountStatus: accountByEmail.status,
        recoverable: isTeacherAccount,
        recoveryUnavailableReason: isTeacherAccount
          ? ''
          : `This email belongs to a ${accountByEmail.role} account in this school, not a teacher account.`
      }];
    }

    return profiles.map((teacher) => {
      const linkedUser = teacher.userId ? linkedUsersById.get(teacher.userId) : null;
      const user = linkedUser || (teacher.email === email ? accountByEmail : null);
      const accountEmailMatches = user?.role === 'teacher' && user.email === email;
      const profileMatches = teacher.email === email || teacher.userId === user?.id;
      const recoverable = Boolean(
        accountEmailMatches &&
        profileMatches &&
        (teacher.status !== 'active' || user.status !== 'active')
      );
      let recoveryUnavailableReason = '';
      if (accountByEmail && accountByEmail.role !== 'teacher') {
        recoveryUnavailableReason = `This email belongs to a ${accountByEmail.role} account in this school, not a teacher account.`;
      } else if (!accountEmailMatches) {
        recoveryUnavailableReason = 'No matching teacher login account is linked to this profile.';
      } else if (!recoverable) {
        recoveryUnavailableReason = 'This teacher profile and login account are already active.';
      }

      return {
        id: teacher.id,
        profileExists: true,
        name: teacher.name,
        email: teacher.email,
        subject: teacher.subject,
        phone: teacher.phone,
        qualification: teacher.qualification,
        experience: teacher.experience,
        classNames: teacher.classNames,
        status: teacher.status,
        accountStatus: user?.status || 'missing',
        recoverable,
        recoveryUnavailableReason,
        createdAt: teacher.createdAt,
        updatedAt: teacher.updatedAt
      };
    });
  });

  return res.json({ school: { id: school.id, schoolName: school.schoolName }, teachers });
}));

router.post('/schools/:schoolId/teachers/:teacherId/recover', authenticate, authorize(['super_admin']), asyncHandler(async (req, res) => {
  const email = normalizedEmail(req.body?.email);
  const school = await School.findOne({ id: req.params.schoolId }).select('id').lean();
  if (!school) throw statusError('School was not found.', 404);

  const session = await mongoose.startSession();
  let recoveredTeacher;
  let profileCreated = false;
  try {
    await session.withTransaction(async () => {
      await runWithTenant(school.id, async () => {
        let teacher = await Teacher.findOne({ id: req.params.teacherId }).session(session);
        let user;
        if (teacher) {
          user = teacher.userId
            ? await User.findOne({ id: teacher.userId }).session(session)
            : await User.findOne({ email, role: 'teacher' }).session(session);
          if (!user && teacher.email === email) {
            user = await User.findOne({ email, role: 'teacher' }).session(session);
          }
          if (!user || user.role !== 'teacher' || user.email !== email ||
              (teacher.email !== email && teacher.userId !== user.id)) {
            throw statusError('No matching teacher login account is linked to this profile in this school.', 409);
          }
          if (teacher.status === 'active' && user.status === 'active') {
            throw statusError('This teacher profile and login account are already active.', 409);
          }
        } else {
          user = await User.findOne({
            id: req.params.teacherId,
            email,
            role: 'teacher'
          }).session(session);
          if (!user) throw statusError('No teacher record linked to this email was found in this school.', 404);

          teacher = await Teacher.findOne({ userId: user.id }).session(session);
          if (!teacher) {
            const [createdTeacher] = await Teacher.create([{
              id: randomUUID(),
              userId: user.id,
              name: user.name,
              email,
              subject: 'Not provided',
              phone: '',
              qualification: '',
              classNames: [],
              status: 'active'
            }], { session });
            teacher = createdTeacher;
            profileCreated = true;
          }
        }

        const accountWasInactive = user.status !== 'active';
        teacher.userId = user.id;
        teacher.email = email;
        teacher.status = 'active';
        user.status = 'active';
        if (accountWasInactive || !profileCreated) {
          user.authVersion = (user.authVersion || 0) + 1;
        }
        await teacher.save({ session });
        await user.save({ session });

        recoveredTeacher = {
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          status: teacher.status,
          profileCreated
        };
      });
    });
  } finally {
    await session.endSession();
  }

  return res.json({
    message: profileCreated
      ? 'Teacher profile created from the matching login account.'
      : 'Teacher record and login account recovered.',
    profileCreated,
    teacher: recoveredTeacher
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
