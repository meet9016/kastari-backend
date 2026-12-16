const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const newsEventSchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  category: {
    type: String,
    default: 'News',
    trim: true
  },
  date: {
    type: Date,
    default: Date.now,
    index: true
  },
  location: {
    type: String,
    default: '',
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  link: {
    type: String,
    default: '',
    trim: true
  },
  order: {
    type: Number,
    default: 0,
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

module.exports = createTenantProxy('NewsEvent', newsEventSchema);
