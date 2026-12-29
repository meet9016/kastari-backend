const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const managementPageSchema = new mongoose.Schema({
  category: {
    type: String,
    required: true,
    unique: true,
    enum: ['trustee-and-ex-president', 'managing-committee'],
    index: true
  },
  hero_subtitle: {
    type: String,
    default: 'Management',
    trim: true
  },
  hero_title: {
    type: String,
    required: true,
    trim: true
  },
  hero_breadcrumb_label: {
    type: String,
    default: '',
    trim: true
  },
  status: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true,
  strict: false,
  id: false
});

module.exports = createTenantProxy('ManagementPage', managementPageSchema);
