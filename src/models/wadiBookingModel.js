const mongoose = require('mongoose');
const { createTenantProxy } = require('../utils/tenantContext');

const wadiBookingSchema = new mongoose.Schema({
  booking_code: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  user_name: {
    type: String,
    required: true,
    trim: true
  },
  user_email: {
    type: String,
    trim: true,
    lowercase: true,
    default: ''
  },
  user_mobile: {
    type: String,
    required: true,
    trim: true
  },
  place_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WadiPlace',
    required: true,
    index: true
  },
  place_name: {
    type: String,
    required: true,
    trim: true
  },
  booking_date: {
    type: String, // YYYY-MM-DD
    required: true,
    trim: true,
    index: true
  },
  slot: {
    type: String,
    enum: ['Full Day', 'Morning', 'Evening'],
    default: 'Full Day'
  },
  event_type: {
    type: String,
    trim: true,
    default: 'Social Event'
  },
  guests_count: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending',
    index: true
  },
  admin_remarks: {
    type: String,
    trim: true,
    default: ''
  },
  reviewed_by: {
    type: String,
    default: ''
  },
  reviewed_by_name: {
    type: String,
    default: ''
  },
  reviewed_at: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  id: false
});

wadiBookingSchema.index({ place_id: 1, booking_date: 1, status: 1 });

module.exports = createTenantProxy('WadiBooking', wadiBookingSchema);
