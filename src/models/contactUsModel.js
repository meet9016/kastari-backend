const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const DEFAULT_MAP_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d518.5763858311573!2d72.83373303506795!3d21.185873267820206!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be04e5876e4a705%3A0xef097e0a87780ef5!2sShri%20Surat%20Kshatriya%20Samaj%20Trust!5e0!3m2!1sen!2sin!4v1796364825494!5m2!1sen!2sin';

const contactUsSchema = new mongoose.Schema({
  hero_subtitle: {
    type: String,
    default: 'What Do We',
    trim: true
  },
  hero_title: {
    type: String,
    default: 'Contact Us',
    trim: true
  },
  hero_breadcrumb_label: {
    type: String,
    default: 'Contact Us',
    trim: true
  },
  section_subtitle: {
    type: String,
    default: 'Write a Message',
    trim: true
  },
  section_title: {
    type: String,
    default: 'Get In Touch',
    trim: true
  },
  description: {
    type: String,
    default: "Have a question, suggestion, or just want to say hi? We're here and happy to hear from you!",
    trim: true
  },
  address: {
    type: String,
    default: 'Singapuri Wadi, Salabatpura, Surat - 395003.',
    trim: true
  },
  email: {
    type: String,
    default: 'info@kshatriyasamaaj.org',
    trim: true
  },
  phone: {
    type: String,
    default: '+91 261 2325686',
    trim: true
  },
  instagram_label: {
    type: String,
    default: '',
    trim: true
  },
  instagram_url: {
    type: String,
    default: '',
    trim: true
  },
  timing: {
    type: String,
    default: '',
    trim: true
  },
  map_embed_url: {
    type: String,
    default: DEFAULT_MAP_EMBED_URL,
    trim: true
  },
  show_map: {
    type: Boolean,
    default: true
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

const ContactUsModel = createTenantProxy('ContactUs', contactUsSchema);
ContactUsModel.DEFAULT_MAP_EMBED_URL = DEFAULT_MAP_EMBED_URL;

module.exports = ContactUsModel;
