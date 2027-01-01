const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const matrimonialInterestSchema = new mongoose.Schema({
  from_user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  from_profile_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MatrimonialProfile', default: null },
  from_name: { type: String, default: '', trim: true },
  to_user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  to_profile_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MatrimonialProfile', required: true, index: true },
  to_name: { type: String, default: '', trim: true },
  message: { type: String, default: '', trim: true },
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending', index: true }
}, {
  timestamps: true,
  strict: false,
  id: false,
  collection: 'matrimonialinterests'
});

module.exports = createTenantProxy('MatrimonialInterest', matrimonialInterestSchema);
