const NavbarItem = require('../models/navbarModel');
const Banner = require('../models/bannerModel');
const Activity = require('../models/activityModel');
const NewsEvent = require('../models/newsEventModel');
const { apiResponse } = require('../utils/apiResponse');
const { formatConfig, getOrCreateConfig } = require('./configController');
const { formatNavbarItem } = require('./navbarController');
const { formatBanner } = require('./bannerController');
const { formatActivity } = require('./activityController');
const { formatNewsEvent } = require('./newsEventController');

const activeQuery = { $or: [{ status: 1 }, { status: '1' }, { status: { $exists: false } }, { status: null }] };

const getPublicHome = async (req, res) => {
  try {
    const [config, navItems, banners, activities, newsEvents] = await Promise.all([
      getOrCreateConfig(),
      NavbarItem.find(activeQuery).sort({ order: 1, createdAt: 1 }).lean(),
      Banner.find(activeQuery).sort({ order: 1, _id: -1 }).lean(),
      Activity.find(activeQuery).sort({ order: 1, _id: -1 }).lean(),
      NewsEvent.find(activeQuery).sort({ date: -1, order: 1, _id: -1 }).lean()
    ]);

    const formattedNavbar = navItems.map((item) => {
      const formatted = formatNavbarItem(req, item);
      formatted.sub_items = (formatted.sub_items || []).filter((sub) => Number(sub.status ?? 1) === 1);
      return formatted;
    });

    return apiResponse(res, 200, 'Public home data retrieved successfully', {
      siteConfig: formatConfig(req, config),
      navbar: formattedNavbar,
      banners: banners.map((item) => formatBanner(req, item)),
      activities: activities.map((item) => formatActivity(req, item)),
      newsEvents: newsEvents.map((item) => formatNewsEvent(req, item))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving public home data', { error: error.message });
  }
};

module.exports = {
  getPublicHome
};
