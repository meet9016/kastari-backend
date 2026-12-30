const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const citySchema = new mongoose.Schema({
  state_id: {
    type: String,
    required: [true, 'State is required'],
    trim: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'City name is required'],
    trim: true
  },
  city: {
    type: String,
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
  id: false,
  collection: 'cities'
});

module.exports = createTenantProxy('City', citySchema);
