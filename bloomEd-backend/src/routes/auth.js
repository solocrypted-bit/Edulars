const bcrypt = require('bcryptjs');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { signToken, authenticate, asyncHandler } = require('../middleware/auth');
const { School, User } = require('../models');
const { hashLoginId } = require('../services/login-credentials');
const { runAsSuperAdmin, runWithTenant } = require('../services/tenant-context');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Try again later.' }
});
/**
 * @openapi
 * /api/auth/branding:
 *   get:
 *     tags: [Auth]
 *     summary: Return public bloomEd branding
 *     responses:
 *       200:
 *         description: Public login-page branding
 */
router.get('/branding', asyncHandler(async (req, res) => {
  return res.json({
    schoolName: 'bloomEd',
    schoolLogoData: ''
  });
}));

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login to the bloomEd API
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [accountType, schoolId, password]
 *             properties:
 *               accountType: { type: string, enum: [admin, community] }
 *               schoolId: { type: string }
 *               adminId: { type: string, description: Required for administrator sign-in }
 *               email: { type: string, format: email }
 *               password: { type: string, format: password }
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials
 */
router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { accountType, schoolId: submittedSchoolId, adminId, email, password } = req.body || {};
  const schoolId = typeof submittedSchoolId === 'string' ? submittedSchoolId.trim() : '';
  if (!schoolId || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'School ID and password are required' });
  }

  let user;
  if (accountType === 'admin') {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedAdminId = typeof adminId === 'string' ? adminId.trim() : '';
    if (!normalizedEmail || !normalizedAdminId) {
      return res.status(400).json({ message: 'Email, school ID, administrator ID, and password are required' });
    }
    user = await runAsSuperAdmin(async () =>
      await User.findOne({
        id: normalizedAdminId,
        schoolId,
        email: normalizedEmail,
        role: 'admin'
      }).select('+passwordHash')
    );
  } else if (accountType === 'community') {
    const loginId = password.trim().toUpperCase();
    const loginIdHash = hashLoginId(schoolId, loginId);
    user = await runWithTenant(schoolId, async () =>
      await User.findOne({
        schoolId,
        loginIdHash,
        role: { $in: ['teacher', 'student', 'parent'] }
      }).select('+passwordHash')
    );
  } else {
    return res.status(400).json({ message: 'Choose an administrator or school community sign-in option' });
  }

  const passwordToCheck = accountType === 'community' ? password.trim().toUpperCase() : password;
  if (!user || user.status !== 'active' || !(await bcrypt.compare(passwordToCheck, user.passwordHash))) {
    return res.status(401).json({ message: 'Invalid school ID or login credentials' });
  }
  const school = await runAsSuperAdmin(() =>
    School.findOne({ id: schoolId }).select('status').lean()
  );
  if (!school || school.status !== 'active') {
    return res.status(401).json({ message: 'Invalid school ID or login credentials' });
  }

  const token = signToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    schoolId: user.schoolId,
    authVersion: user.authVersion || 0
  });

  return res.status(200).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      schoolId: user.schoolId,
      delegatedFeatures: user.delegatedFeatures || []
    }
  });
}));

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Return the authenticated user's current profile
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Current account profile
 *       401:
 *         description: Missing, invalid, or expired token
 */
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const user = await User.findOne({ id: req.user.id }).lean();
  if (!user || user.status !== 'active') {
    return res.status(401).json({ message: 'Account is unavailable' });
  }

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      schoolId: user.schoolId,
      delegatedFeatures: user.delegatedFeatures || []
    }
  });
}));

module.exports = router;
