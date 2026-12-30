const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const communityRequestSchema = new mongoose.Schema({
  request_code: {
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
  requester_name: {
    type: String,
    required: [true, 'Requester name is required'],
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
  request_type: {
    type: String,
    enum: ['Help', 'Medical', 'Education', 'Financial Aid', 'Complaint', 'Suggestion', 'Membership', 'General'],
    default: 'General',
    index: true
  },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High', 'Urgent'],
    default: 'Medium',
    index: true
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'in_review', 'approved', 'resolved', 'rejected'],
    default: 'pending',
    index: true
  },
  admin_remarks: {
    type: String,
    default: '',
    trim: true
  },
  handled_by_name: {
    type: String,
    default: '',
    trim: true
  },
  resolved_at: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  strict: false,
  id: false
});

module.exports = createTenantProxy('CommunityRequest', communityRequestSchema);
