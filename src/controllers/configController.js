const Config = require('../models/configModel');
const { publicUrl } = require('../utils/apiResponse');

const extractIframeSrc = (raw = '') => {
  const str = String(raw || '').trim();
  const match = str.match(/src=["']([^"']+)["']/i);
  return match ? match[1].trim() : str;
};

const parseStringArray = (raw) => {
  if (raw === undefined || raw === null) return [];
  if (Array.isArray(raw)) return raw.map((v) => String(v || '').trim()).filter(Boolean);
  const str = String(raw).trim();
  if (!str) return [];
  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed)) return parsed.map((v) => String(v || '').trim()).filter(Boolean);
  } catch (_) {}
  return [str];
};

const formatConfig = (req, config) => {
  if (!config) return null;
  const obj = config.toObject ? config.toObject() : { ...config };

  if (obj.webLogo) obj.webLogo = publicUrl(req, obj.webLogo);
  if (obj.favicon) obj.favicon = publicUrl(req, obj.favicon);
  if (obj.cta_image) obj.cta_image = publicUrl(req, obj.cta_image);

  const rawImages = Array.isArray(obj.cta_images) ? obj.cta_images : [];
  obj.cta_images = rawImages.map((img) => publicUrl(req, img)).filter(Boolean);
  if (obj.cta_images.length === 0 && obj.cta_image) {
    obj.cta_images = [obj.cta_image];
  } else if (!obj.cta_image && obj.cta_images.length > 0) {
    obj.cta_image = obj.cta_images[0];
  }

  return obj;
};

const getOrCreateConfig = async () => {
  let config = await Config.findOne();
  if (!config) {
    config = new Config({ name: 'Shri Surat Kshatriya Samaj Trust' });
    await config.save();
  }
  return config;
};

const getConfig = async (req, res) => {
  try {
    const config = await getOrCreateConfig();
    res.status(200).json({
      status: 200,
      message: 'Configuration retrieved successfully',
      data: formatConfig(req, config)
    });
  } catch (error) {
    res.status(500).json({
      status: 500,
      message: 'Error retrieving configuration',
      error: error.message
    });
  }
};

const updateConfig = async (req, res) => {
  try {
    const payload = { ...req.body };
    if (payload.map_embed_url !== undefined) {
      payload.map_embed_url = extractIframeSrc(payload.map_embed_url);
    }

    if (payload.cta_images !== undefined || payload.cta_images_files !== undefined) {
      const existingList = parseStringArray(payload.cta_images);
      const uploadedList = parseStringArray(payload.cta_images_files);
      const merged = [...existingList, ...uploadedList].filter(Boolean);
      payload.cta_images = merged;
      payload.cta_image = merged[0] || '';
      delete payload.cta_images_files;
    } else if (payload.cta_image !== undefined && !Array.isArray(payload.cta_images)) {
      const single = String(payload.cta_image || '').trim();
      payload.cta_images = single ? [single] : [];
    }

    let config = await Config.findOne();
    if (!config) {
      config = new Config(payload);
    } else {
      config.set(payload);
    }

    await config.save();
    res.status(200).json({
      status: 200,
      message: 'Configuration updated successfully',
      data: formatConfig(req, config)
    });
  } catch (error) {
    console.error('[updateConfig] error:', error);
    res.status(500).json({
      status: 500,
      message: 'Error updating configuration',
      error: error.message
    });
  }
};

module.exports = {
  formatConfig,
  getOrCreateConfig,
  getConfig,
  updateConfig
};
