const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Notification title is required'],
    trim: true
  },
  message: {
    type: String,
    required: [true, 'Notification message is required'],
    trim: true
  },
  category: {
    type: String,
    enum: ['General', 'Announcement', 'Event', 'Approval', 'Reminder', 'Alert', 'Emergency'],
    default: 'General',
    index: true
  },
  audience: {
    type: String,
    enum: ['all_members', 'approved_members', 'committee_members', 'specific_member'],
    default: 'all_members',
    index: true
  },
  target_user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  target_user_name: {
    type: String,
    default: '',
    trim: true
  },
  channel: {
    type: String,
    enum: ['in_app', 'push', 'sms', 'email', 'all'],
    default: 'in_app'
  },
  delivery_status: {
    type: String,
    enum: ['draft', 'sent', 'scheduled', 'failed'],
    default: 'sent',
    index: true
  },
  recipient_count: {
    type: Number,
    default: 0
  },
  scheduled_at: {
    type: Date,
    default: null
  },
  sent_at: {
    type: Date,
    default: null
  },
  created_by_name: {
    type: String,
    default: '',
    trim: true
  }
}, {
  timestamps: true,
  strict: false,
  id: false
});

module.exports = createTenantProxy('Notification', notificationSchema);
