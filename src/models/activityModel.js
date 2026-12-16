const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  title: {
    type: String,
    required: [true, 'Activity title is required'],
    trim: true
  },
  subtitle: {
    type: String,
    default: '',
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  link: {
    type: String,
    default: '',
    trim: true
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

module.exports = createTenantProxy('Activity', activitySchema);
