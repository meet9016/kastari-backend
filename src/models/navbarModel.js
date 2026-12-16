const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const navbarSubItemSchema = new mongoose.Schema({
  label: {
    type: String,
    required: true,
    trim: true
  },
  link: {
    type: String,
    default: '#',
    trim: true
  },
  order: {
    type: Number,
    default: 0
  },
  open_in_new_tab: {
    type: Boolean,
    default: false
  },
  status: {
    type: Number,
    default: 1
  }
}, { _id: true });

const navbarSchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  label: {
    type: String,
    required: [true, 'Menu label is required'],
    trim: true
  },
  link: {
    type: String,
    default: '#',
    trim: true
  },
  order: {
    type: Number,
    default: 0,
    index: true
  },
  open_in_new_tab: {
    type: Boolean,
    default: false
  },
  sub_items: {
    type: [navbarSubItemSchema],
    default: []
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

module.exports = createTenantProxy('NavbarItem', navbarSchema);
