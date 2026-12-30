const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const donorSchema = new mongoose.Schema({
  receipt_no: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  donor_name: {
    type: String,
    required: [true, 'Donor name is required'],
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
  city: {
    type: String,
    default: '',
    trim: true
  },
  pan_number: {
    type: String,
    default: '',
    trim: true,
    uppercase: true
  },
  amount: {
    type: Number,
    required: [true, 'Donation amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  currency: {
    type: String,
    default: 'INR',
    trim: true
  },
  donation_type: {
    type: String,
    enum: ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Online', 'In-Kind'],
    default: 'UPI',
    index: true
  },
  purpose: {
    type: String,
    default: 'General Fund',
    trim: true,
    index: true
  },
  donation_date: {
    type: Date,
    default: Date.now,
    index: true
  },
  reference_no: {
    type: String,
    default: '',
    trim: true
  },
  notes: {
    type: String,
    default: '',
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  is_anonymous: {
    type: Boolean,
    default: false
  },
  payment_status: {
    type: String,
    enum: ['received', 'pending', 'verified', 'cancelled'],
    default: 'received',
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

module.exports = createTenantProxy('Donor', donorSchema);
