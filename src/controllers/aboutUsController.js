const AboutUs = require('../models/aboutUsModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const { imageFromRequest } = require('../utils/crudHelper');

const parseJsonArray = (raw, fallback = []) => {
  if (raw === undefined) return fallback;
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }
  return Array.isArray(list) ? list : fallback;
};

const parseBoolean = (raw, fallback = true) => {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  const normalized = String(raw).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(normalized)) return true;
  if (['false', '0', 'no'].includes(normalized)) return false;
  return fallback;
};

const formatStat = (stat = {}, idx = 0) => ({
  _id: stat._id ? String(stat._id) : undefined,
  value: Number(stat.value ?? 0),
  suffix: stat.suffix !== undefined && stat.suffix !== null ? String(stat.suffix) : '+',
  label: String(stat.label || '').trim(),
  order: Number(stat.order ?? idx + 1),
  status: Number(stat.status ?? 1)
});

const formatPrinciple = (item = {}, idx = 0) => ({
  _id: item._id ? String(item._id) : undefined,
  title: String(item.title || '').trim(),
  content: String(item.content || '').trim(),
  order: Number(item.order ?? idx + 1),
  status: Number(item.status ?? 1)
});

const formatAboutUs = (req, doc, { onlyActive = false } = {}) => {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : { ...doc };

  let stats = Array.isArray(obj.stats)
    ? obj.stats.map(formatStat).sort((a, b) => a.order - b.order)
    : [];
  let principles = Array.isArray(obj.principles)
    ? obj.principles.map(formatPrinciple).sort((a, b) => a.order - b.order)
    : [];

  if (onlyActive) {
    stats = stats.filter((s) => Number(s.status ?? 1) === 1);
    principles = principles.filter((p) => Number(p.status ?? 1) === 1);
  }

  return {
    _id: obj._id ? String(obj._id) : undefined,
    hero_subtitle: obj.hero_subtitle ?? 'What Do We',
    hero_title: obj.hero_title ?? 'About Us',
    hero_breadcrumb_label: obj.hero_breadcrumb_label ?? 'About Us',
    section_subtitle: obj.section_subtitle ?? 'About Me',
    section_title: obj.section_title ?? 'About Shri Surat Kshatriya Samaj Trust',
    image: publicUrl(req, obj.image || ''),
    description: obj.description ?? AboutUs.DEFAULT_DESCRIPTION,
    stats,
    show_stats: obj.show_stats !== undefined ? Boolean(obj.show_stats) : true,
    principles_subtitle: obj.principles_subtitle ?? 'About Our Practice',
    principles_title: obj.principles_title ?? 'Our Guiding Principles – Mission, Vision & Values',
    principles,
    show_principles: obj.show_principles !== undefined ? Boolean(obj.show_principles) : true,
    status: Number(obj.status ?? 1),
    updatedAt: obj.updatedAt || ''
  };
};

const getOrCreateAboutUs = async () => {
  let doc = await AboutUs.findOne();
  if (!doc) {
    doc = new AboutUs({
      hero_subtitle: 'What Do We',
      hero_title: 'About Us',
      hero_breadcrumb_label: 'About Us',
      section_subtitle: 'About Me',
      section_title: 'About Shri Surat Kshatriya Samaj Trust',
      image: '',
      description: AboutUs.DEFAULT_DESCRIPTION,
      stats: AboutUs.DEFAULT_ABOUT_STATS,
      show_stats: true,
      principles_subtitle: 'About Our Practice',
      principles_title: 'Our Guiding Principles – Mission, Vision & Values',
      principles: AboutUs.DEFAULT_ABOUT_PRINCIPLES,
      show_principles: true,
      status: 1
    });
    await doc.save();
  }
  return doc;
};

const getAboutUs = async (req, res) => {
  try {
    const doc = await getOrCreateAboutUs();
    return apiResponse(res, 200, 'About Us retrieved successfully', formatAboutUs(req, doc));
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving About Us content', { error: error.message });
  }
};

const saveAboutUs = async (req, res) => {
  try {
    const doc = await getOrCreateAboutUs();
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

    if (body.description !== undefined) {
      doc.description = String(body.description);
    }

    doc.image = imageFromRequest(req, doc.image || '');

    if (body.stats !== undefined) {
      const rawStats = parseJsonArray(body.stats, doc.stats || []);
      doc.stats = rawStats
        .filter((s) => s && String(s.label || '').trim())
        .map((s, idx) => ({
          value: Number.isFinite(Number(s.value)) ? Number(s.value) : 0,
          suffix: s.suffix !== undefined && s.suffix !== null ? String(s.suffix).trim() : '+',
          label: String(s.label).trim(),
          order: Number.isFinite(Number(s.order)) ? Number(s.order) : idx + 1,
          status: s.status !== undefined ? Number(s.status) : 1
        }));
    }

    if (body.show_stats !== undefined) {
      doc.show_stats = parseBoolean(body.show_stats, doc.show_stats);
    }

    if (body.principles_subtitle !== undefined) {
      doc.principles_subtitle = String(body.principles_subtitle).trim();
    }
    if (body.principles_title !== undefined) {
      doc.principles_title = String(body.principles_title).trim();
    }

    if (body.principles !== undefined) {
      const rawPrinciples = parseJsonArray(body.principles, doc.principles || []);
      doc.principles = rawPrinciples
        .filter((p) => p && String(p.title || '').trim())
        .map((p, idx) => ({
          title: String(p.title).trim(),
          content: String(p.content || '').trim(),
          order: Number.isFinite(Number(p.order)) ? Number(p.order) : idx + 1,
          status: p.status !== undefined ? Number(p.status) : 1
        }));
    }

    if (body.show_principles !== undefined) {
      doc.show_principles = parseBoolean(body.show_principles, doc.show_principles);
    }

    if (body.status !== undefined) {
      doc.status = Number(body.status);
    }

    await doc.save();
    return apiResponse(res, 200, 'About Us updated successfully', formatAboutUs(req, doc));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving About Us content', { error: error.message });
  }
};

module.exports = {
  formatAboutUs,
  getOrCreateAboutUs,
  getAboutUs,
  saveAboutUs
};
