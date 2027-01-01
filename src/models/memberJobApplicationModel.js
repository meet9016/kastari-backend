const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const memberJobApplicationSchema = new mongoose.Schema({
  job_id: { type: mongoose.Schema.Types.ObjectId, ref: 'JobListing', required: true, index: true },
  job_title: { type: String, default: '', trim: true },
  company_name: { type: String, default: '', trim: true },
  applicant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  applicant_name: { type: String, required: true, trim: true },
  email: { type: String, default: '', trim: true, lowercase: true },
  phone: { type: String, default: '', trim: true },
  resume_url: { type: String, default: '', trim: true },
  cover_note: { type: String, default: '', trim: true },
  status: { type: String, enum: ['submitted', 'shortlisted', 'rejected'], default: 'submitted' }
}, {
  timestamps: true,
  strict: false,
  id: false,
  collection: 'memberjobapplications'
});

module.exports = createTenantProxy('MemberJobApplication', memberJobApplicationSchema);
