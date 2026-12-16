const Config = require('../models/configModel');
const { publicUrl } = require('../utils/apiResponse');

const formatConfig = (req, config) => {
  if (!config) return null;
  const obj = config.toObject ? config.toObject() : { ...config };

  if (obj.webLogo) obj.webLogo = publicUrl(req, obj.webLogo);
  if (obj.favicon) obj.favicon = publicUrl(req, obj.favicon);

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
    let config = await Config.findOne();
    if (!config) {
      config = new Config({ ...req.body });
    } else {
      config.set({ ...req.body });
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
