const mongoose = require('mongoose');
const { apiResponse } = require('../utils/apiResponse');
const queryHelper = require('../utils/queryHelper');

const isObjectId = (id) => mongoose.isValidObjectId(id);

const findRecordById = (Model, id) =>
  Model.findOne({
    $or: [
      { id: String(id) },
      ...(isObjectId(id) ? [{ _id: id }] : [])
    ]
  });

const nextPublicId = async (Model, prefix = '') => {
  const count = await Model.countDocuments();
  return `${prefix}${Date.now()}${count}`;
};

const imageFromRequest = (req, fallback = '') => {
  if (req.file) return `/uploads/${req.file.filename}`;
  if (req.body.remove_image === 'true' || req.body.remove_image === true) return '';
  return req.body.image || req.body.image_url || fallback || '';
};

const listHandler = (Model, formatter, label, options = {}) => async (req, res) => {
  try {
    const query = { ...req.query };
    const { data, pagination } = await queryHelper(Model, query, {
      searchFields: options.searchFields || ['title', 'subtitle', 'description', 'label'],
      filterFields: options.filterFields || ['status'],
      defaultSort: options.defaultSort || { order: 1, _id: -1 },
      defaultLimit: options.defaultLimit || 50
    });
    return apiResponse(res, 200, `${label} retrieved successfully`, data.map((row) => formatter(req, row)), pagination);
  } catch (error) {
    return apiResponse(res, 500, `Error retrieving ${label.toLowerCase()}`, { error: error.message });
  }
};

const getByIdHandler = (Model, formatter, label) => async (req, res) => {
  try {
    const existing = await findRecordById(Model, req.params.id).lean();
    if (!existing) return apiResponse(res, 404, `${label} not found`);
    return apiResponse(res, 200, `${label} retrieved successfully`, formatter(req, existing));
  } catch (error) {
    return apiResponse(res, 500, `Error retrieving ${label.toLowerCase()}`, { error: error.message });
  }
};

const deleteHandler = (Model, label) => async (req, res) => {
  try {
    const existing = await findRecordById(Model, req.params.id);
    if (!existing) return apiResponse(res, 404, `${label} not found`);
    await existing.deleteOne();
    return apiResponse(res, 200, `${label} deleted successfully`);
  } catch (error) {
    return apiResponse(res, 500, `Error deleting ${label.toLowerCase()}`, { error: error.message });
  }
};

module.exports = {
  findRecordById,
  nextPublicId,
  imageFromRequest,
  listHandler,
  getByIdHandler,
  deleteHandler
};
