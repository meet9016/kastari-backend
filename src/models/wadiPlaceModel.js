const mongoose = require('mongoose');
const { createTenantProxy } = require('../utils/tenantContext');

const wadiPlaceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Place name is required'],
    trim: true,
    unique: true
  },
  slug: {
    type: String,
    trim: true,
    default: ''
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  capacity: {
    type: String,
    trim: true,
    default: ''
  },
  order: {
    type: Number,
    default: 0
  },
  status: {
    type: Number,
    default: 1,
    index: true
  }
}, {
  timestamps: true,
  id: false
});

module.exports = createTenantProxy('WadiPlace', wadiPlaceSchema);
