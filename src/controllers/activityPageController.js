const ActivityPage = require('../models/activityPageModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');

const DEFAULT_ACTIVITY_PAGES = [
  {
    slug: 'samuh-lagan',
    hero_subtitle: 'Activities',
    hero_title: 'Samuh Lagan',
    hero_breadcrumb_label: 'Samuh Lagan',
    description: '',
    order: 1,
    status: 1
  },
  {
    slug: 'digital-x-ray-machine',
    hero_subtitle: 'Activities',
    hero_title: 'Digital X-Ray Machine',
    hero_breadcrumb_label: 'Digital X-Ray Machine',
    description: '',
    order: 2,
    status: 1
  },
  {
    slug: 'free-eye-checkup',
    hero_subtitle: 'Activities',
    hero_title: 'Free Eye Checkup',
    hero_breadcrumb_label: 'Free Eye Checkup',
    description: '',
    order: 3,
    status: 1
  },
  {
    slug: 'vidhyarthi-utkarsh-yojna',
    hero_subtitle: 'Activities',
    hero_title: 'Vidhyarthi Utkarsh Yojna',
    hero_breadcrumb_label: 'Vidhyarthi Utkarsh Yojna',
    description: '',
    order: 4,
    status: 1
  },
  {
    slug: 'garden',
    hero_subtitle: 'Activities',
    hero_title: 'Garden',
    hero_breadcrumb_label: 'Garden',
    description: '',
    order: 5,
    status: 1
  }
];

const normalizeSlug = (raw = '') =>
  String(raw)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

const formatItem = (req, item = {}, idx = 0) => ({
  _id: item._id ? String(item._id) : undefined,
  title: String(item.title || '').trim(),
  image: publicUrl(req, item.image || ''),
  order: Number(item.order ?? idx + 1),
  status: Number(item.status ?? 1)
});

const formatActivityPage = (req, doc, { onlyActiveItems = false } = {}) => {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  let items = Array.isArray(obj.items)
    ? obj.items.map((item, idx) => formatItem(req, item, idx)).sort((a, b) => a.order - b.order)
    : [];
  if (onlyActiveItems) {
    items = items.filter((item) => Number(item.status ?? 1) === 1 && item.image);
  }
  return {
    _id: obj._id ? String(obj._id) : undefined,
    slug: obj.slug || '',
    hero_subtitle: obj.hero_subtitle ?? 'Activities',
    hero_title: obj.hero_title ?? '',
    hero_breadcrumb_label: obj.hero_breadcrumb_label || obj.hero_title || '',
    description: obj.description || '',
    items,
    order: Number(obj.order ?? 0),
    status: Number(obj.status ?? 1),
    updatedAt: obj.updatedAt || ''
  };
};

const ensureDefaultPages = async () => {
  for (const def of DEFAULT_ACTIVITY_PAGES) {
    const exists = await ActivityPage.findOne({ slug: def.slug });
    if (!exists) {
      await ActivityPage.create({ ...def, items: [] });
    }
  }
};

const getActivityPages = async (req, res) => {
  try {
    await ensureDefaultPages();
    const docs = await ActivityPage.find().sort({ order: 1, hero_title: 1 }).lean();
    return apiResponse(
      res,
      200,
      'Activity pages retrieved successfully',
      docs.map((doc) => formatActivityPage(req, doc))
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving activity pages', { error: error.message });
  }
};

const getActivityPageBySlug = async (req, res) => {
  try {
    const slug = normalizeSlug(req.params.slug);
    if (!slug) return apiResponse(res, 400, 'Invalid activity page slug');

    let doc = await ActivityPage.findOne({ slug });
    if (!doc) {
      const def = DEFAULT_ACTIVITY_PAGES.find((p) => p.slug === slug);
      if (def) {
        doc = await ActivityPage.create({ ...def, items: [] });
      } else {
        return apiResponse(res, 404, 'Activity page not found');
      }
    }

    return apiResponse(res, 200, 'Activity page retrieved successfully', formatActivityPage(req, doc));
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving activity page', { error: error.message });
  }
};

const getPublicActivityPage = async (req, res) => {
  try {
    const slug = normalizeSlug(req.params.slug);
    if (!slug) return apiResponse(res, 400, 'Invalid activity page slug');

    let doc = await ActivityPage.findOne({ slug });
    if (!doc) {
      const def = DEFAULT_ACTIVITY_PAGES.find((p) => p.slug === slug);
      if (def) {
        doc = await ActivityPage.create({ ...def, items: [] });
      } else {
        return apiResponse(res, 404, 'Activity page not found');
      }
    }

    return apiResponse(
      res,
      200,
      'Activity page retrieved successfully',
      formatActivityPage(req, doc, { onlyActiveItems: true })
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving activity page', { error: error.message });
  }
};

const saveActivityPageMeta = async (req, res) => {
  try {
    const slug = normalizeSlug(req.params.slug || req.body.slug);
    if (!slug) return apiResponse(res, 400, 'Valid slug is required');

    let doc = await ActivityPage.findOne({ slug });
    const isNew = !doc;
    if (!doc) doc = new ActivityPage({ slug, items: [] });

    const body = req.body || {};
    if (body.hero_subtitle !== undefined) doc.hero_subtitle = String(body.hero_subtitle).trim();
    if (body.hero_title !== undefined) {
      const title = String(body.hero_title).trim();
      if (!title) return apiResponse(res, 400, 'Page title is required');
      doc.hero_title = title;
    } else if (isNew) {
      return apiResponse(res, 400, 'Page title is required');
    }
    if (body.hero_breadcrumb_label !== undefined) {
      doc.hero_breadcrumb_label = String(body.hero_breadcrumb_label).trim();
    }
    if (body.description !== undefined) doc.description = String(body.description).trim();
    if (body.order !== undefined) doc.order = Number(body.order);
    if (body.status !== undefined) doc.status = Number(body.status);

    await doc.save();
    return apiResponse(
      res,
      isNew ? 201 : 200,
      'Activity page saved successfully',
      formatActivityPage(req, doc)
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error saving activity page', { error: error.message });
  }
};

const addActivityPageItem = async (req, res) => {
  try {
    const slug = normalizeSlug(req.params.slug);
    const doc = await ActivityPage.findOne({ slug });
    if (!doc) return apiResponse(res, 404, 'Activity page not found');

    const image = req.body.image || req.body.image_url || '';
    if (!image) return apiResponse(res, 400, 'Photo image is required');

    const title = req.body.title !== undefined ? String(req.body.title).trim() : doc.hero_title;
    const order = req.body.order !== undefined ? Number(req.body.order) : (doc.items?.length || 0) + 1;
    const status = req.body.status !== undefined ? Number(req.body.status) : 1;

    doc.items.push({ title, image, order, status });
    await doc.save();
    return apiResponse(
      res,
      201,
      'Photo added successfully',
      formatActivityPage(req, doc)
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error adding photo', { error: error.message });
  }
};

const updateActivityPageItem = async (req, res) => {
  try {
    const slug = normalizeSlug(req.params.slug);
    const doc = await ActivityPage.findOne({ slug });
    if (!doc) return apiResponse(res, 404, 'Activity page not found');

    const item = doc.items.id(req.params.itemId);
    if (!item) return apiResponse(res, 404, 'Photo item not found');

    if (req.body.title !== undefined) item.title = String(req.body.title).trim();
    if (req.body.order !== undefined) item.order = Number(req.body.order);
    if (req.body.status !== undefined) item.status = Number(req.body.status);
    if (req.body.image || req.body.image_url) {
      item.image = req.body.image || req.body.image_url;
    }

    await doc.save();
    return apiResponse(
      res,
      200,
      'Photo updated successfully',
      formatActivityPage(req, doc)
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error updating photo', { error: error.message });
  }
};

const deleteActivityPageItem = async (req, res) => {
  try {
    const slug = normalizeSlug(req.params.slug);
    const doc = await ActivityPage.findOne({ slug });
    if (!doc) return apiResponse(res, 404, 'Activity page not found');

    const item = doc.items.id(req.params.itemId);
    if (!item) return apiResponse(res, 404, 'Photo item not found');

    item.deleteOne();
    await doc.save();
    return apiResponse(
      res,
      200,
      'Photo deleted successfully',
      formatActivityPage(req, doc)
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting photo', { error: error.message });
  }
};

module.exports = {
  DEFAULT_ACTIVITY_PAGES,
  formatActivityPage,
  getActivityPages,
  getActivityPageBySlug,
  getPublicActivityPage,
  saveActivityPageMeta,
  addActivityPageItem,
  updateActivityPageItem,
  deleteActivityPageItem
};
