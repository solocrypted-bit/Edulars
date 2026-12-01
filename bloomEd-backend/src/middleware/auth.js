const jwt = require('jsonwebtoken');
const { School, User } = require('../models');
const { runAsSuperAdmin, runWithTenant } = require('../services/tenant-context');
const { hasAdminFeature } = require('../services/admin-access');

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '8h' });
}

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization token is missing' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role === 'super_admin' && decoded.id === 'super-admin') {
      return runAsSuperAdmin(() => {
        req.user = decoded;
        return next();
      });
    }
    if (typeof decoded.id !== 'string' || typeof decoded.schoolId !== 'string' ||
        !['admin', 'teacher', 'student', 'parent'].includes(decoded.role)) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    return runWithTenant(decoded.schoolId, async () => {
      try {
        const [user, school] = await Promise.all([
          User.findOne({ id: decoded.id }).select('role status authVersion delegatedFeatures').lean(),
          School.findOne({ id: decoded.schoolId }).select('status').lean()
        ]);
        if (!user || user.status !== 'active' || user.role !== decoded.role ||
            (user.authVersion || 0) !== (decoded.authVersion || 0) ||
            !school || school.status !== 'active') {
          return res.status(401).json({ message: 'Account or school is unavailable' });
        }
        req.user = { ...decoded, delegatedFeatures: user.delegatedFeatures || [] };
        return next();
      } catch (error) {
        return next(error);
      }
    });
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function authorize(roles = [], delegatedFeature = null) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!roles.length) {
      return next();
    }

    const requiredFeatures = Array.isArray(delegatedFeature)
      ? delegatedFeature
      : [delegatedFeature];
    if (roles.includes(req.user.role) ||
        requiredFeatures.some(feature => feature && hasAdminFeature(req.user, feature))) {
      return next();
    }

    return res.status(403).json({ message: 'You do not have access to this resource' });
  };
}

function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

module.exports = { signToken, authenticate, authorize, asyncHandler };
