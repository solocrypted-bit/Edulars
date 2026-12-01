const { getTenantContext } = require('../services/tenant-context');

function tenantIdOrFail() {
  const context = getTenantContext();
  if (!context || context.isSuperAdmin || !context.schoolId) {
    throw new Error('A school context is required for this database operation.');
  }
  return context.schoolId;
}

function tenantPlugin(schema) {
  schema.add({
    schoolId: { type: String, required: true, index: true }
  });

  schema.pre('validate', function enforceTenantBeforeValidation() {
    const context = getTenantContext();
    if (context?.isSuperAdmin) {
      if (!this.schoolId) {
        throw new Error('A school is required for this record.');
      }
      return;
    }
    const schoolId = tenantIdOrFail();
    if (this.schoolId && this.schoolId !== schoolId) {
      throw new Error('A record cannot be moved between schools.');
    }
    this.schoolId = schoolId;
  });

  schema.pre('insertMany', function enforceTenantOnInsertMany(next, documents) {
    try {
      const schoolId = tenantIdOrFail();
      for (const document of documents) {
        if (document.schoolId && document.schoolId !== schoolId) {
          throw new Error('A record cannot be created for another school.');
        }
        document.schoolId = schoolId;
      }
      next();
    } catch (error) {
      next(error);
    }
  });

  for (const operation of [
    'countDocuments',
    'deleteMany',
    'deleteOne',
    'distinct',
    'find',
    'findOne',
    'findOneAndDelete',
    'findOneAndReplace',
    'findOneAndUpdate',
    'replaceOne',
    'updateMany',
    'updateOne'
  ]) {
    schema.pre(operation, function scopeQuery() {
      const context = getTenantContext();
      if (context?.isSuperAdmin) return;
      const schoolId = tenantIdOrFail();
      this.setQuery({ ...this.getFilter(), schoolId });

      const update = this.getUpdate();
      if (!update) return;
      if (Array.isArray(update)) {
        throw new Error('Aggregation-pipeline updates are not supported for school records.');
      }
      if (Object.keys(update).some((key) => key.startsWith('$'))) {
        for (const operator of Object.keys(update)) {
          if (update[operator] && typeof update[operator] === 'object') {
            for (const [field, value] of Object.entries(update[operator])) {
              if (field === 'schoolId' || (operator === '$rename' && value === 'schoolId')) {
                delete update[operator][field];
              }
            }
            if (Object.keys(update[operator]).length === 0) delete update[operator];
          }
        }
        update.$setOnInsert = { ...update.$setOnInsert, schoolId };
      } else {
        delete update.schoolId;
        update.schoolId = schoolId;
      }
      this.setUpdate(update);
    });
  }

  schema.pre('estimatedDocumentCount', function rejectUnscopedEstimate() {
    const context = getTenantContext();
    if (!context?.isSuperAdmin) {
      throw new Error('Estimated counts are not available for school-scoped records.');
    }
  });

  schema.pre('aggregate', function scopeAggregate() {
    const context = getTenantContext();
    if (context?.isSuperAdmin) return;
    this.pipeline().unshift({ $match: { schoolId: tenantIdOrFail() } });
  });
}

module.exports = tenantPlugin;
