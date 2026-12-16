const NewsEvent = require('../models/newsEventModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const {
  findRecordById,
  nextPublicId,
  imageFromRequest,
  listHandler,
  getByIdHandler,
  deleteHandler
} = require('../utils/crudHelper');

const formatNewsEvent = (req, item = {}) => ({
  id: item.id || String(item._id),
  _id: String(item._id),
  title: item.title || '',
  description: item.description || '',
  category: item.category || 'News',
  date: item.date || item.createdAt || '',
  location: item.location || '',
  image: publicUrl(req, item.image || ''),
  link: item.link || '',
  order: Number(item.order ?? 0),
  status: Number(item.status ?? 1),
  createdAt: item.createdAt || ''
});

const saveNewsEvent = async (req, res) => {
  try {
    const existing = req.params.id ? await findRecordById(NewsEvent, req.params.id) : null;
    if (req.params.id && !existing) {
      return apiResponse(res, 404, 'News & Event item not found');
    }

    const title = req.body.title !== undefined ? String(req.body.title).trim() : (existing?.title || '');
    if (!title) {
      return apiResponse(res, 400, 'Title is required');
    }

    const doc = existing || new NewsEvent();
    if (!doc.id) doc.id = await nextPublicId(NewsEvent, 'NE');

    doc.title = title;
    doc.description = req.body.description !== undefined ? String(req.body.description).trim() : (existing?.description || '');
    doc.category = req.body.category !== undefined ? String(req.body.category).trim() || 'News' : (existing?.category || 'News');
    doc.date = req.body.date ? new Date(req.body.date) : (existing?.date || new Date());
    doc.location = req.body.location !== undefined ? String(req.body.location).trim() : (existing?.location || '');
    doc.image = imageFromRequest(req, existing?.image || '');
    doc.link = req.body.link !== undefined ? String(req.body.link).trim() : (existing?.link || '');
    doc.order = req.body.order !== undefined ? Number(req.body.order) : (existing?.order ?? 0);
    doc.status = req.body.status !== undefined ? Number(req.body.status) : (existing?.status ?? 1);

    await doc.save();
    return apiResponse(
      res,
      existing ? 200 : 201,
      'News & Event saved successfully',
      formatNewsEvent(req, doc.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error saving news & event', { error: error.message });
  }
};

module.exports = {
  formatNewsEvent,
  getNewsEvents: listHandler(NewsEvent, formatNewsEvent, 'News & Events', {
    searchFields: ['title', 'description', 'category', 'location'],
    filterFields: ['status', 'category'],
    defaultSort: { date: -1, order: 1, _id: -1 },
    defaultLimit: 50
  }),
  getNewsEventById: getByIdHandler(NewsEvent, formatNewsEvent, 'News & Event'),
  saveNewsEvent,
  deleteNewsEvent: deleteHandler(NewsEvent, 'News & Event')
};
