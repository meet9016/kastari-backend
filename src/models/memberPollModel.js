const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const memberPollSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  options: {
    type: [{
      text: { type: String, required: true, trim: true },
      votes: { type: [String], default: [] }
    }],
    default: []
  },
  created_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  created_by_name: { type: String, default: '', trim: true },
  start_at: { type: Date, default: null, index: true },
  end_at: { type: Date, default: null, index: true },
  status: { type: Number, default: 1, index: true }
}, {
  timestamps: true,
  strict: false,
  id: false,
  collection: 'memberpolls'
});

module.exports = createTenantProxy('MemberPoll', memberPollSchema);
