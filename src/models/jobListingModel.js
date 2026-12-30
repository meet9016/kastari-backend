const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const jobListingSchema = new mongoose.Schema({
  job_code: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  posted_by_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  posted_by_name: {
    type: String,
    default: '',
    trim: true
  },
  title: {
    type: String,
    required: [true, 'Job title is required'],
    trim: true
  },
  company_name: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true
  },
  job_type: {
    type: String,
    enum: ['Full Time', 'Part Time', 'Contract', 'Internship', 'Freelance', 'Remote'],
    default: 'Full Time',
    index: true
  },
  category: {
    type: String,
    default: 'General',
    trim: true
  },
  experience: {
    type: String,
    default: '',
    trim: true
  },
  salary_range: {
    type: String,
    default: '',
    trim: true
  },
  qualification: {
    type: String,
    default: '',
    trim: true
  },
  location: {
    type: String,
    default: '',
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  skills: {
    type: String,
    default: '',
    trim: true
  },
  contact_email: {
    type: String,
    default: '',
    trim: true,
    lowercase: true
  },
  contact_phone: {
    type: String,
    default: '',
    trim: true
  },
  apply_link: {
    type: String,
    default: '',
    trim: true
  },
  last_date: {
    type: Date,
    default: null
  },
  approval_status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true
  },
  admin_remarks: {
    type: String,
    default: '',
    trim: true
  },
  status: {
    type: Number,
    default: 1,
    index: true
  }
}, {
  timestamps: true,
  strict: false,
  id: false
});

module.exports = createTenantProxy('JobListing', jobListingSchema);
