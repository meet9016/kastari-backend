const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const memberCommunityPostSchema = new mongoose.Schema({
  author_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  author_name: { type: String, default: '', trim: true },
  post_type: {
    type: String,
    enum: ['blog', 'discussion', 'achievement', 'birthday_wish', 'anniversary_wish'],
    default: 'discussion',
    index: true
  },
  title: { type: String, required: true, trim: true },
  content: { type: String, default: '', trim: true },
  image: { type: String, default: '' },
  target_member_name: { type: String, default: '', trim: true },
  likes: { type: [String], default: [] },
  comments: {
    type: [{
      user_id: { type: String, default: '' },
      user_name: { type: String, default: '' },
      text: { type: String, default: '' },
      createdAt: { type: Date, default: Date.now }
    }],
    default: []
  },
  status: { type: Number, default: 1, index: true }
}, {
  timestamps: true,
  strict: false,
  id: false,
  collection: 'membercommunityposts'
});

module.exports = createTenantProxy('MemberCommunityPost', memberCommunityPostSchema);
