const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const galleryPhotoSchema = new mongoose.Schema({
  title: {
    type: String,
    default: '',
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  order: {
    type: Number,
    default: 0
  },
  status: {
    type: Number,
    default: 1
  }
}, { _id: true });

const activityPageSchema = new mongoose.Schema({
  slug: {
    type: String,
    required: [true, 'Slug is required'],
    unique: true,
    trim: true,
    lowercase: true,
    index: true
  },
  hero_subtitle: {
    type: String,
    default: 'Activities',
    trim: true
  },
  hero_title: {
    type: String,
    required: [true, 'Page title is required'],
    trim: true
  },
  hero_breadcrumb_label: {
    type: String,
    default: '',
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  items: {
    type: [galleryPhotoSchema],
    default: []
  },
  order: {
    type: Number,
    default: 0
  },
  status: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true,
  strict: false,
  id: false
});

module.exports = createTenantProxy('ActivityPage', activityPageSchema);
