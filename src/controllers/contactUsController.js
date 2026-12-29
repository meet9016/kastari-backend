const ContactUs = require('../models/contactUsModel');
const { apiResponse } = require('../utils/apiResponse');

const parseBoolean = (raw, fallback = true) => {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  const v = String(raw).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(v)) return true;
  if (['false', '0', 'no'].includes(v)) return false;
  return fallback;
};

const extractIframeSrc = (raw = '') => {
  const str = String(raw || '').trim();
  const match = str.match(/src=["']([^"']+)["']/i);
  return match ? match[1].trim() : str;
};

const formatContactUs = (doc) => {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  return {
    _id: obj._id ? String(obj._id) : undefined,
    hero_subtitle: obj.hero_subtitle ?? 'What Do We',
    hero_title: obj.hero_title ?? 'Contact Us',
    hero_breadcrumb_label: obj.hero_breadcrumb_label ?? 'Contact Us',
    section_subtitle: obj.section_subtitle ?? 'Write a Message',
    section_title: obj.section_title ?? 'Get In Touch',
    description:
      obj.description ??
      "Have a question, suggestion, or just want to say hi? We're here and happy to hear from you!",
    address: obj.address ?? 'Singapuri Wadi, Salabatpura, Surat - 395003.',
    email: obj.email ?? 'info@kshatriyasamaaj.org',
    phone: obj.phone ?? '+91 261 2325686',
    instagram_label: obj.instagram_label ?? '',
    instagram_url: obj.instagram_url ?? '',
    timing: obj.timing ?? '',
    map_embed_url: obj.map_embed_url ?? ContactUs.DEFAULT_MAP_EMBED_URL,
    show_map: obj.show_map !== undefined ? Boolean(obj.show_map) : true,
    status: Number(obj.status ?? 1),
    updatedAt: obj.updatedAt || ''
  };
};

const getOrCreateContactUs = async () => {
  let doc = await ContactUs.findOne();
  if (!doc) {
    doc = new ContactUs({
      hero_subtitle: 'What Do We',
      hero_title: 'Contact Us',
      hero_breadcrumb_label: 'Contact Us',
      section_subtitle: 'Write a Message',
      section_title: 'Get In Touch',
      description:
        "Have a question, suggestion, or just want to say hi? We're here and happy to hear from you!",
      address: 'Singapuri Wadi, Salabatpura, Surat - 395003.',
      email: 'info@kshatriyasamaaj.org',
      phone: '+91 261 2325686',
      instagram_label: '',
      instagram_url: '',
      timing: '',
      map_embed_url: ContactUs.DEFAULT_MAP_EMBED_URL,
      show_map: true,
      status: 1
    });
    await doc.save();
  }
  return doc;
};

const getContactUs = async (req, res) => {
  try {
    const doc = await getOrCreateContactUs();
    return apiResponse(res, 200, 'Contact Us retrieved successfully', formatContactUs(doc));
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving Contact Us content', { error: error.message });
  }
};

const saveContactUs = async (req, res) => {
  try {
    const doc = await getOrCreateContactUs();
    const body = req.body || {};

    if (body.hero_subtitle !== undefined) doc.hero_subtitle = String(body.hero_subtitle).trim();
    if (body.hero_title !== undefined) {
      const heroTitle = String(body.hero_title).trim();
      if (!heroTitle) return apiResponse(res, 400, 'Hero title is required');
      doc.hero_title = heroTitle;
    }
    if (body.hero_breadcrumb_label !== undefined) {
      doc.hero_breadcrumb_label = String(body.hero_breadcrumb_label).trim();
    }
    if (body.section_subtitle !== undefined) doc.section_subtitle = String(body.section_subtitle).trim();
    if (body.section_title !== undefined) {
      const sectionTitle = String(body.section_title).trim();
      if (!sectionTitle) return apiResponse(res, 400, 'Section title is required');
      doc.section_title = sectionTitle;
    }
    if (body.description !== undefined) doc.description = String(body.description).trim();
    if (body.address !== undefined) doc.address = String(body.address).trim();
    if (body.email !== undefined) doc.email = String(body.email).trim();
    if (body.phone !== undefined) doc.phone = String(body.phone).trim();
    if (body.instagram_label !== undefined) doc.instagram_label = String(body.instagram_label).trim();
    if (body.instagram_url !== undefined) doc.instagram_url = String(body.instagram_url).trim();
    if (body.timing !== undefined) doc.timing = String(body.timing).trim();
    if (body.map_embed_url !== undefined) {
      doc.map_embed_url = extractIframeSrc(body.map_embed_url);
    }
    if (body.show_map !== undefined) doc.show_map = parseBoolean(body.show_map, doc.show_map);
    if (body.status !== undefined) doc.status = Number(body.status);

    await doc.save();
    return apiResponse(res, 200, 'Contact Us updated successfully', formatContactUs(doc));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving Contact Us content', { error: error.message });
  }
};

module.exports = {
  formatContactUs,
  getOrCreateContactUs,
  getContactUs,
  saveContactUs
};
