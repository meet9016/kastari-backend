const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const stateSchema = new mongoose.Schema({
  country_id: {
    type: String,
    required: [true, 'Country is required'],
    trim: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'State name is required'],
    trim: true
  },
  state: {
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
  collection: 'states'
});

module.exports = createTenantProxy('State', stateSchema);
