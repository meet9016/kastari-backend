const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const memberFamilyRequestSchema = new mongoose.Schema({
  from_user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  from_member_id: { type: String, default: '', trim: true },
  from_name: { type: String, default: '', trim: true },
  to_user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  to_member_id: { type: String, default: '', trim: true },
  invite_name: { type: String, default: '', trim: true },
  invite_phone: { type: String, default: '', trim: true },
  invite_email: { type: String, default: '', trim: true, lowercase: true },
  relation: { type: String, required: true, trim: true },
  request_type: { type: String, enum: ['link_member', 'invite_new'], default: 'link_member' },
  message: { type: String, default: '', trim: true },
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending', index: true }
}, {
  timestamps: true,
  strict: false,
  id: false,
  collection: 'memberfamilyrequests'
});

module.exports = createTenantProxy('MemberFamilyRequest', memberFamilyRequestSchema);
