const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const managementMemberSchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: ['trustee-and-ex-president', 'managing-committee'],
    index: true
  },
  name: {
    type: String,
    required: [true, 'Member name is required'],
    trim: true
  },
  designation: {
    type: String,
    default: '',
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  order: {
    type: Number,
    default: 0,
    index: true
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

module.exports = createTenantProxy('ManagementMember', managementMemberSchema);
