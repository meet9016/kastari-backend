const ManagementMember = require('../models/managementMemberModel');
const ManagementPage = require('../models/managementPageModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const {
  findRecordById,
  nextPublicId,
  imageFromRequest,
  getByIdHandler,
  deleteHandler
} = require('../utils/crudHelper');

const VALID_CATEGORIES = ['trustee-and-ex-president', 'managing-committee'];

const DEFAULT_PAGES = {
  'trustee-and-ex-president': {
    hero_subtitle: 'Management',
    hero_title: 'Trustee & EX-President',
    hero_breadcrumb_label: 'Trustee & EX-President',
    status: 1
  },
  'managing-committee': {
    hero_subtitle: 'Management',
    hero_title: 'Managing Committee',
    hero_breadcrumb_label: 'Managing Committee',
    status: 1
  }
};

const DEFAULT_MEMBERS = {
  'trustee-and-ex-president': [
    { name: 'Bharatbhai Ramanlal Vanawala', designation: 'Trustee' },
    { name: 'Chhayal Rohitkumar Zaveri', designation: 'Trustee' },
    { name: 'Dilipbhai Jayantilal Dhamanwala', designation: 'Trustee' },
    { name: 'Garshil Jyotindrabhai Kekhadia', designation: 'Vice President' },
    { name: 'Harishbhai Natvarlal Bachkaniwala', designation: 'Trustee' },
    { name: 'Late. Chandravandan Mohanlal Hathiwala', designation: 'Ex-President' },
    { name: 'Late. Jyotindra Bhagwandas Lekhadia', designation: 'Ex-President' },
    { name: 'Late. Surajram Hiralal Bachkaniwala', designation: 'EX-President' },
    { name: 'Mukeshchandra Balvantrai Rotiwala', designation: 'Trustee' },
    { name: 'Nimeshbhai Surajram Bachkaniwala', designation: 'Trustee' },
    { name: 'Nirmalkumar Vrajlal Vakharia', designation: 'Trustee' },
    { name: 'Rajnikant Surajram Bachkaniwala', designation: 'President' },
    { name: 'Surendra Ramanlal Singapuri', designation: 'Trustee' }
  ],
  'managing-committee': [
    { name: 'Ashaben Dhansukhlal Kapadia', designation: 'Managing Committee' },
    { name: 'Ashish Madanlal Rangoonwala', designation: 'Managing Committee' },
    { name: 'Atulbhai Champaklal Sodiwala', designation: 'Managing Committee' },
    { name: 'Bhartiben Shantilal Mandviwala', designation: 'Managing Committee' },
    { name: 'Bipinbhai Jayantilal Lakdawala', designation: 'Managing Committee' },
    { name: 'Hemantkumar Amrutlal Gajjar', designation: 'Managing Committee' },
    { name: 'Kanchanlal Khushaldas Vakharia', designation: 'Managing Committee' },
    { name: 'Maheshchandra Navinchandra Kapadia', designation: 'Managing Committee' },
    { name: 'Mayurkumar Nareshchandra Mavapuri', designation: 'Managing Committee' },
    { name: 'Nitinkumar Thakordas Bharucha', designation: 'Managing Committee' },
    { name: 'Parsottamdas Balvantram Gonawala', designation: 'Managing Committee' },
    { name: 'Rajendra Punamchand Lalwala', designation: 'Managing Committee' },
    { name: 'Shailesh Pranlal Gonawala', designation: 'Managing Committee' },
    { name: 'Shailesh Shashikant Jariwala', designation: 'Managing Committee' }
  ]
};

const normalizeCategory = (raw) => {
  const cat = String(raw || '').trim().toLowerCase();
  return VALID_CATEGORIES.includes(cat) ? cat : '';
};

const formatMember = (req, item = {}) => ({
  id: item.id || String(item._id),
  _id: String(item._id),
  category: item.category || '',
  name: item.name || '',
  designation: item.designation || '',
  image: publicUrl(req, item.image || ''),
  order: Number(item.order ?? 0),
  status: Number(item.status ?? 1),
  createdAt: item.createdAt || ''
});

const formatPage = (doc = {}, category = '') => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const defaults = DEFAULT_PAGES[category] || {
    hero_subtitle: 'Management',
    hero_title: category,
    hero_breadcrumb_label: category,
    status: 1
  };
  return {
    category: obj.category || category,
    hero_subtitle: obj.hero_subtitle ?? defaults.hero_subtitle,
    hero_title: obj.hero_title ?? defaults.hero_title,
    hero_breadcrumb_label: obj.hero_breadcrumb_label ?? defaults.hero_breadcrumb_label,
    status: Number(obj.status ?? 1),
    updatedAt: obj.updatedAt || ''
  };
};

const getOrCreatePage = async (category) => {
  let doc = await ManagementPage.findOne({ category });
  if (!doc) {
    const defaults = DEFAULT_PAGES[category];
    doc = new ManagementPage({ category, ...defaults });
    await doc.save();
  }
  return doc;
};

const getMembers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.category) {
      const cat = normalizeCategory(req.query.category);
      if (!cat) return apiResponse(res, 400, 'Invalid management category');
      filter.category = cat;
    }
    if (req.query.status !== undefined && req.query.status !== '') {
      filter.status = Number(req.query.status);
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(String(req.query.search).trim(), 'i');
      filter.$or = [{ name: regex }, { designation: regex }];
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), 500);
    const items = await ManagementMember.find(filter)
      .sort({ order: 1, name: 1, _id: 1 })
      .limit(limit)
      .lean();

    return apiResponse(
      res,
      200,
      'Management members retrieved successfully',
      items.map((item) => formatMember(req, item))
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving management members', { error: error.message });
  }
};

const saveMember = async (req, res) => {
  try {
    const existing = req.params.id ? await findRecordById(ManagementMember, req.params.id) : null;
    if (req.params.id && !existing) {
      return apiResponse(res, 404, 'Management member not found');
    }

    const categoryRaw = req.body.category !== undefined ? req.body.category : existing?.category;
    const category = normalizeCategory(categoryRaw);
    if (!category) {
      return apiResponse(res, 400, 'Valid category is required (trustee-and-ex-president or managing-committee)');
    }

    const name = req.body.name !== undefined ? String(req.body.name).trim() : (existing?.name || '');
    if (!name) {
      return apiResponse(res, 400, 'Member name is required');
    }

    const doc = existing || new ManagementMember();
    if (!doc.id) doc.id = await nextPublicId(ManagementMember, 'MGM');

    doc.category = category;
    doc.name = name;
    doc.designation = req.body.designation !== undefined ? String(req.body.designation).trim() : (existing?.designation || '');
    doc.image = imageFromRequest(req, existing?.image || '');
    doc.order = req.body.order !== undefined ? Number(req.body.order) : (existing?.order ?? 0);
    doc.status = req.body.status !== undefined ? Number(req.body.status) : (existing?.status ?? 1);

    await doc.save();
    return apiResponse(
      res,
      existing ? 200 : 201,
      'Management member saved successfully',
      formatMember(req, doc.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error saving management member', { error: error.message });
  }
};

const getPageConfig = async (req, res) => {
  try {
    const category = normalizeCategory(req.params.category);
    if (!category) return apiResponse(res, 400, 'Invalid management category');
    const doc = await getOrCreatePage(category);
    return apiResponse(res, 200, 'Management page retrieved successfully', formatPage(doc, category));
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving management page', { error: error.message });
  }
};

const savePageConfig = async (req, res) => {
  try {
    const category = normalizeCategory(req.params.category);
    if (!category) return apiResponse(res, 400, 'Invalid management category');

    const doc = await getOrCreatePage(category);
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
    if (body.status !== undefined) doc.status = Number(body.status);

    await doc.save();
    return apiResponse(res, 200, 'Management page updated successfully', formatPage(doc, category));
  } catch (error) {
    return apiResponse(res, 500, 'Error updating management page', { error: error.message });
  }
};

const getPublicManagementPage = async (req, res) => {
  try {
    const category = normalizeCategory(req.params.category);
    if (!category) return apiResponse(res, 400, 'Invalid management category');

    const activeQuery = {
      category,
      $or: [{ status: 1 }, { status: '1' }, { status: { $exists: false } }, { status: null }]
    };

    const [pageDoc, members] = await Promise.all([
      getOrCreatePage(category),
      ManagementMember.find(activeQuery).sort({ order: 1, name: 1, _id: 1 }).lean()
    ]);

    return apiResponse(res, 200, 'Management data retrieved successfully', {
      page: formatPage(pageDoc, category),
      members: members.map((item) => formatMember(req, item))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error retrieving management data', { error: error.message });
  }
};

module.exports = {
  VALID_CATEGORIES,
  DEFAULT_PAGES,
  DEFAULT_MEMBERS,
  formatMember,
  formatPage,
  getOrCreatePage,
  getMembers,
  getMemberById: getByIdHandler(ManagementMember, formatMember, 'Management member'),
  saveMember,
  deleteMember: deleteHandler(ManagementMember, 'Management member'),
  getPageConfig,
  savePageConfig,
  getPublicManagementPage
};
