const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const memberEventRsvpSchema = new mongoose.Schema({
  event_id: { type: String, required: true, index: true },
  event_title: { type: String, default: '', trim: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  user_name: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  guests_count: { type: Number, default: 1, min: 1 },
  status: { type: String, enum: ['going', 'interested', 'cancelled'], default: 'going' },
  notes: { type: String, default: '', trim: true }
}, {
  timestamps: true,
  strict: false,
  id: false,
  collection: 'membereventrsvps'
});

module.exports = createTenantProxy('MemberEventRsvp', memberEventRsvpSchema);
