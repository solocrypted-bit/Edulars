const ADMIN_ACCESS_FEATURES = [
  'student_directory',
  'teacher_directory',
  'class_management',
  'academics',
  'finance',
  'reports',
  'school_life'
];

function hasAdminFeature(user, feature) {
  return user?.role === 'admin' ||
    (user?.role === 'teacher' && Array.isArray(user.delegatedFeatures) &&
      user.delegatedFeatures.includes(feature));
}

module.exports = { ADMIN_ACCESS_FEATURES, hasAdminFeature };
