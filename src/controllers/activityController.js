const Activity = require('../models/activityModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const {
  findRecordById,
  nextPublicId,
  imageFromRequest,
  listHandler,
  getByIdHandler,
  deleteHandler
} = require('../utils/crudHelper');

const formatActivity = (req, item = {}) => ({
  id: item.id || String(item._id),
  _id: String(item._id),
  title: item.title || '',
  subtitle: item.subtitle || '',
  description: item.description || '',
  image: publicUrl(req, item.image || ''),
  link: item.link || '',
  order: Number(item.order ?? 0),
  status: Number(item.status ?? 1),
  createdAt: item.createdAt || ''
});

const saveActivity = async (req, res) => {
  try {
    const existing = req.params.id ? await findRecordById(Activity, req.params.id) : null;
    if (req.params.id && !existing) {
      return apiResponse(res, 404, 'Activity not found');
    }

    const title = req.body.title !== undefined ? String(req.body.title).trim() : (existing?.title || '');
    if (!title) {
      return apiResponse(res, 400, 'Activity title is required');
    }

    const image = imageFromRequest(req, existing?.image || '');

    const doc = existing || new Activity();
    if (!doc.id) doc.id = await nextPublicId(Activity, 'ACT');

    doc.title = title;
    doc.subtitle = req.body.subtitle !== undefined ? String(req.body.subtitle).trim() : (existing?.subtitle || '');
    doc.description = req.body.description !== undefined ? String(req.body.description).trim() : (existing?.description || '');
    doc.image = image;
    doc.link = req.body.link !== undefined ? String(req.body.link).trim() : (existing?.link || '');
    doc.order = req.body.order !== undefined ? Number(req.body.order) : (existing?.order ?? 0);
    doc.status = req.body.status !== undefined ? Number(req.body.status) : (existing?.status ?? 1);

    await doc.save();
    return apiResponse(
      res,
      existing ? 200 : 201,
      'Activity saved successfully',
      formatActivity(req, doc.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error saving activity', { error: error.message });
  }
};

module.exports = {
  formatActivity,
  getActivities: listHandler(Activity, formatActivity, 'Activities', {
    searchFields: ['title', 'subtitle', 'description'],
    defaultSort: { order: 1, _id: -1 },
    defaultLimit: 50
  }),
  getActivityById: getByIdHandler(Activity, formatActivity, 'Activity'),
  saveActivity,
  deleteActivity: deleteHandler(Activity, 'Activity')
};
