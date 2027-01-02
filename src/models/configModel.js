const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const configSchema = new mongoose.Schema({
  primaryColor: {
    type: String,
    default: '#eaa68b'
  },
  secondaryColor: {
    type: String,
    default: '#363F4B'
  },
  backgroundColor: {
    type: String,
    default: '#FFFFFF'
  },
  textColor: {
    type: String,
    default: '#363F4B'
  },
  buttonColor: {
    type: String,
    default: '#eaa68b'
  },
  fontColor: {
    type: String,
    default: '#FFFFFF'
  },
  borderColor: {
    type: String,
    default: '#EAF5F9'
  },
  gradientStart: {
    type: String,
    default: '#eaa68b'
  },
  gradientEnd: {
    type: String,
    default: '#363F4B'
  },

  webLogo: {
    type: String,
    default: ''
  },
  favicon: {
    type: String,
    default: ''
  },

  name: {
    type: String,
    default: 'Shri Surat Kshatriya Samaj Trust'
  },
  address: {
    type: String,
    default: 'Singapuri Wadi, Salabatpura, Surat - 395003.'
  },
  timing: {
    type: String,
    default: 'Monday - Saturday 08.00 - 18.00'
  },
  email: {
    type: String,
    default: 'info@kshatriyasamaaj.org'
  },
  phone: {
    type: String,
    default: '+91 261 2325686'
  },

  facebook: {
    type: String,
    default: ''
  },
  instagram: {
    type: String,
    default: ''
  },
  youtube: {
    type: String,
    default: ''
  },
  twitter: {
    type: String,
    default: ''
  },
  whatsapp: {
    type: String,
    default: ''
  },

  cta_label: {
    type: String,
    default: 'Book a Wadi'
  },
  cta_link: {
    type: String,
    default: '#'
  },
  cta_title: {
    type: String,
    default: ''
  },
  cta_description: {
    type: String,
    default: ''
  },
  cta_phone: {
    type: String,
    default: ''
  },
  cta_image: {
    type: String,
    default: ''
  },
  cta_images: {
    type: [String],
    default: []
  },
  map_embed_url: {
    type: String,
    default: ''
  },

  activities_subtitle: {
    type: String,
    default: 'Our Activities'
  },
  activities_title: {
    type: String,
    default: 'Kshatriya Samaj Activities'
  },
  news_subtitle: {
    type: String,
    default: 'From the Media'
  },
  news_title: {
    type: String,
    default: 'Latest News & Events'
  },
  news_more_label: {
    type: String,
    default: 'More articles'
  },
  news_more_link: {
    type: String,
    default: '#'
  },
  copyright_text: {
    type: String,
    default: 'Copyright 2026 - Kshatriya Samaj.'
  }
}, {
  timestamps: true,
  strict: false,
  id: false
});

module.exports = createTenantProxy('Config', configSchema);
