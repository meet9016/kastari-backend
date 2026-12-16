const NavbarItem = require('../models/navbarModel');
const { apiResponse } = require('../utils/apiResponse');
const {
  findRecordById,
  nextPublicId,
  listHandler,
  getByIdHandler,
  deleteHandler
} = require('../utils/crudHelper');

const formatSubItem = (sub = {}) => ({
  _id: sub._id ? String(sub._id) : undefined,
  label: sub.label || '',
  link: sub.link || '#',
  order: Number(sub.order ?? 0),
  open_in_new_tab: Boolean(sub.open_in_new_tab),
  status: Number(sub.status ?? 1)
});

const formatNavbarItem = (req, item = {}) => ({
  id: item.id || String(item._id),
  _id: String(item._id),
  label: item.label || '',
  link: item.link || '#',
  order: Number(item.order ?? 0),
  open_in_new_tab: Boolean(item.open_in_new_tab),
  sub_items: Array.isArray(item.sub_items)
    ? item.sub_items.map(formatSubItem).sort((a, b) => a.order - b.order)
    : [],
  status: Number(item.status ?? 1),
  createdAt: item.createdAt || ''
});

const parseSubItems = (raw, fallback = []) => {
  if (raw === undefined) return fallback;
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch (_) {
      list = [];
    }
  }
  if (!Array.isArray(list)) return fallback;
  return list
    .filter((sub) => sub && String(sub.label || '').trim())
    .map((sub, idx) => ({
      label: String(sub.label).trim(),
      link: String(sub.link || '#').trim(),
      order: Number(sub.order ?? idx),
      open_in_new_tab: sub.open_in_new_tab === true || sub.open_in_new_tab === 'true',
      status: sub.status !== undefined ? Number(sub.status) : 1
    }));
};

const saveNavbarItem = async (req, res) => {
  try {
    const existing = req.params.id ? await findRecordById(NavbarItem, req.params.id) : null;
    if (req.params.id && !existing) {
      return apiResponse(res, 404, 'Navbar item not found');
    }

    const label = req.body.label !== undefined ? String(req.body.label).trim() : (existing?.label || '');
    if (!label) {
      return apiResponse(res, 400, 'Menu label is required');
    }

    const doc = existing || new NavbarItem();
    if (!doc.id) doc.id = await nextPublicId(NavbarItem, 'NAV');

    doc.label = label;
    doc.link = req.body.link !== undefined ? String(req.body.link).trim() || '#' : (existing?.link || '#');
    doc.order = req.body.order !== undefined ? Number(req.body.order) : (existing?.order ?? 0);
    doc.open_in_new_tab = req.body.open_in_new_tab !== undefined
      ? (req.body.open_in_new_tab === true || req.body.open_in_new_tab === 'true')
      : Boolean(existing?.open_in_new_tab);
    doc.sub_items = parseSubItems(req.body.sub_items, existing?.sub_items || []);
    doc.status = req.body.status !== undefined ? Number(req.body.status) : (existing?.status ?? 1);

    await doc.save();
    return apiResponse(
      res,
      existing ? 200 : 201,
      'Navbar item saved successfully',
      formatNavbarItem(req, doc.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error saving navbar item', { error: error.message });
  }
};

module.exports = {
  formatNavbarItem,
  getNavbarItems: listHandler(NavbarItem, formatNavbarItem, 'Navbar items', {
    searchFields: ['label', 'link'],
    defaultSort: { order: 1, createdAt: 1 },
    defaultLimit: 100
  }),
  getNavbarItemById: getByIdHandler(NavbarItem, formatNavbarItem, 'Navbar item'),
  saveNavbarItem,
  deleteNavbarItem: deleteHandler(NavbarItem, 'Navbar item')
};
