const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const countrySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Country name is required'],
    trim: true
  },
  country: {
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
  collection: 'countries'
});

module.exports = createTenantProxy('Country', countrySchema);
