const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const matrimonialProfileSchema = new mongoose.Schema({
  profile_code: {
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
  member_id: {
    type: String,
    default: '',
    trim: true
  },
  full_name: {
    type: String,
    required: [true, 'Full name is required'],
    trim: true
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other'],
    default: 'Male',
    index: true
  },
  dob: {
    type: Date,
    default: null
  },
  age: {
    type: Number,
    default: null
  },
  height: {
    type: String,
    default: '',
    trim: true
  },
  marital_status: {
    type: String,
    enum: ['Never Married', 'Divorced', 'Widowed', 'Awaiting Divorce', 'Separated'],
    default: 'Never Married',
    index: true
  },
  education: {
    type: String,
    default: '',
    trim: true
  },
  occupation: {
    type: String,
    default: '',
    trim: true
  },
  annual_income: {
    type: String,
    default: '',
    trim: true
  },
  gotra: {
    type: String,
    default: '',
    trim: true
  },
  native_village: {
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
  father_name: {
    type: String,
    default: '',
    trim: true
  },
  mother_name: {
    type: String,
    default: '',
    trim: true
  },
  siblings: {
    type: String,
    default: '',
    trim: true
  },
  contact_number: {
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
  about: {
    type: String,
    default: '',
    trim: true
  },
  partner_preferences: {
    type: String,
    default: '',
    trim: true
  },
  photo: {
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

module.exports = createTenantProxy('MatrimonialProfile', matrimonialProfileSchema);
