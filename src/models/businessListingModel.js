const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const businessListingSchema = new mongoose.Schema({
  business_code: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  owner_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  owner_name: {
    type: String,
    required: [true, 'Owner name is required'],
    trim: true
  },
  business_name: {
    type: String,
    required: [true, 'Business name is required'],
    trim: true
  },
  category: {
    type: String,
    default: 'Services',
    trim: true,
    index: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  phone: {
    type: String,
    default: '',
    trim: true
  },
  email: {
    type: String,
    default: '',
    trim: true,
    lowercase: true
  },
  website: {
    type: String,
    default: '',
    trim: true
  },
  address: {
    type: String,
    default: '',
    trim: true
  },
  city: {
    type: String,
    default: '',
    trim: true
  },
  state: {
    type: String,
    default: '',
    trim: true
  },
  logo: {
    type: String,
    default: ''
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

module.exports = createTenantProxy('BusinessListing', businessListingSchema);
