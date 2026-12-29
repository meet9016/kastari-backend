const { createTenantProxy } = require('../utils/tenantContext');
const mongoose = require('mongoose');

const aboutStatSchema = new mongoose.Schema({
  value: {
    type: Number,
    default: 0
  },
  suffix: {
    type: String,
    default: '+',
    trim: true
  },
  label: {
    type: String,
    required: true,
    trim: true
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

const aboutPrincipleSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    default: '',
    trim: true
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

const DEFAULT_ABOUT_STATS = [
  { value: 65250, suffix: '+', label: 'Number of Members', order: 1, status: 1 },
  { value: 12000, suffix: '+', label: 'Patients Treated', order: 2, status: 1 },
  { value: 500, suffix: '+', label: 'Programs & Events', order: 3, status: 1 },
  { value: 70, suffix: '+', label: 'Number of Years', order: 4, status: 1 }
];

const DEFAULT_ABOUT_PRINCIPLES = [
  {
    title: 'Our Mission',
    content: 'To serve society with dedication, unity, and commitment by promoting education, healthcare, social welfare, and community development while supporting every member.',
    order: 1,
    status: 1
  },
  {
    title: 'Our Vision',
    content: 'To build a strong, united, and progressive community where everyone enjoys equal opportunities, social harmony, respect, and a brighter future.',
    order: 2,
    status: 1
  },
  {
    title: 'Our Values',
    content: 'We believe in unity, integrity, equality, respect, and selfless service while preserving our cultural heritage and working together for the progress and well-being of society.',
    order: 3,
    status: 1
  }
];

const DEFAULT_DESCRIPTION = [
  'Established in 1961, Shri Surat Kshatriya Samaj Trust has a rich legacy of community service, unity, and social development.',
  'Over the years, the Trust has grown into a strong platform dedicated to bringing the community together. Continuing this successful journey, the Trust has taken a new initiative by introducing a website with the vision of bringing all community members, information, activities, and services under one roof.',
  'The primary objective of this initiative is to strengthen community connections, promote unity, share important information, and make it easier for members to stay informed and connected through a single digital platform.'
].join('\n\n');

const aboutUsSchema = new mongoose.Schema({
  hero_subtitle: {
    type: String,
    default: 'What Do We',
    trim: true
  },
  hero_title: {
    type: String,
    default: 'About Us',
    trim: true
  },
  hero_breadcrumb_label: {
    type: String,
    default: 'About Us',
    trim: true
  },
  section_subtitle: {
    type: String,
    default: 'About Me',
    trim: true
  },
  section_title: {
    type: String,
    default: 'About Shri Surat Kshatriya Samaj Trust',
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  description: {
    type: String,
    default: DEFAULT_DESCRIPTION
  },
  stats: {
    type: [aboutStatSchema],
    default: DEFAULT_ABOUT_STATS
  },
  show_stats: {
    type: Boolean,
    default: true
  },
  principles_subtitle: {
    type: String,
    default: 'About Our Practice',
    trim: true
  },
  principles_title: {
    type: String,
    default: 'Our Guiding Principles – Mission, Vision & Values',
    trim: true
  },
  principles: {
    type: [aboutPrincipleSchema],
    default: DEFAULT_ABOUT_PRINCIPLES
  },
  show_principles: {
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

const AboutUsModel = createTenantProxy('AboutUs', aboutUsSchema);
AboutUsModel.DEFAULT_ABOUT_STATS = DEFAULT_ABOUT_STATS;
AboutUsModel.DEFAULT_ABOUT_PRINCIPLES = DEFAULT_ABOUT_PRINCIPLES;
AboutUsModel.DEFAULT_DESCRIPTION = DEFAULT_DESCRIPTION;

module.exports = AboutUsModel;
