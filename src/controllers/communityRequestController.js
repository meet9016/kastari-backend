const mongoose = require('mongoose');
const CommunityRequest = require('../models/communityRequestModel');
const { apiResponse, fullName } = require('../utils/apiResponse');
const { buildPagedQuery, buildSearchClause, nextSequentialCode } = require('../utils/moduleHelpers');

const VALID_STATUSES = ['pending', 'in_review', 'approved', 'resolved', 'rejected'];

const formatRequest = (r = {}) => ({
  id: String(r._id || r.id || ''),
  request_code: r.request_code || '',
  user_id: r.user_id ? String(r.user_id) : '',
  requester_name: r.requester_name || '',
  phone: r.phone || '',
  email: r.email || '',
  request_type: r.request_type || 'General',
  priority: r.priority || 'Medium',
  subject: r.subject || '',
  description: r.description || '',
  status: r.status || 'pending',
  admin_remarks: r.admin_remarks || '',
  handled_by_name: r.handled_by_name || '',
  resolved_at: r.resolved_at || null,
  createdAt: r.createdAt || null
});

const getRequests = async (req, res) => {
  try {
    const { search, request_type, priority, status, page, limit } = req.query;
    const clauses = [];

    const searchClause = buildSearchClause(search, [
      'request_code', 'requester_name', 'subject', 'description', 'phone', 'email', 'request_type'
    ]);
    if (searchClause) clauses.push(searchClause);
    if (request_type) clauses.push({ request_type: String(request_type) });
    if (priority) clauses.push({ priority: String(priority) });
    if (status && VALID_STATUSES.includes(String(status))) clauses.push({ status: String(status) });

    const [{ items, pagination }, total, pending, inReview, resolved, rejected] = await Promise.all([
      buildPagedQuery(CommunityRequest, { clauses, page, limit: limit || 15, sort: { createdAt: -1, _id: -1 } }),
      CommunityRequest.countDocuments(),
      CommunityRequest.countDocuments({ status: 'pending' }),
      CommunityRequest.countDocuments({ status: 'in_review' }),
      CommunityRequest.countDocuments({ status: { $in: ['approved', 'resolved'] } }),
      CommunityRequest.countDocuments({ status: 'rejected' })
    ]);

    return apiResponse(res, 200, 'Community requests fetched successfully', {
      items: items.map(formatRequest),
      summary: { total, pending, in_review: inReview, resolved, rejected }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching community requests', { error: error.message });
  }
};

const saveRequest = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid request ID');
    const existing = isEdit ? await CommunityRequest.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Community request not found');

    const body = req.body || {};
    const requester_name = body.requester_name !== undefined ? String(body.requester_name).trim() : (existing?.requester_name || '');
    const subject = body.subject !== undefined ? String(body.subject).trim() : (existing?.subject || '');
    if (!requester_name) return apiResponse(res, 400, 'Requester name is required');
    if (!subject) return apiResponse(res, 400, 'Subject is required');

    const doc = existing || new CommunityRequest();
    if (!doc.request_code) {
      doc.request_code = await nextSequentialCode(CommunityRequest, 'request_code', 'REQ', 1001);
    }

    doc.requester_name = requester_name;
    doc.subject = subject;
    ['phone', 'email', 'request_type', 'priority', 'description', 'admin_remarks'].forEach((f) => {
      if (body[f] !== undefined) doc[f] = String(body[f] ?? '').trim();
    });
    if (body.status && VALID_STATUSES.includes(String(body.status))) {
      doc.status = String(body.status);
      if (['resolved', 'approved'].includes(doc.status) && !doc.resolved_at) {
        doc.resolved_at = new Date();
        doc.handled_by_name = req.user?.name || fullName(req.user) || 'Admin';
      }
    }

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Request updated successfully' : 'Request added successfully', formatRequest(doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving community request', { error: error.message });
  }
};

const updateRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid request ID');
    const nextStatus = String(req.body.status || '').trim();
    if (!VALID_STATUSES.includes(nextStatus)) {
      return apiResponse(res, 400, 'Invalid request status');
    }

    const doc = await CommunityRequest.findById(id);
    if (!doc) return apiResponse(res, 404, 'Community request not found');

    doc.status = nextStatus;
    if (req.body.admin_remarks !== undefined) doc.admin_remarks = String(req.body.admin_remarks).trim();
    doc.handled_by_name = req.user?.name || fullName(req.user) || 'Admin';
    if (['resolved', 'approved', 'rejected'].includes(nextStatus)) {
      doc.resolved_at = new Date();
    }
    await doc.save();

    return apiResponse(res, 200, `Request marked as ${nextStatus.replace('_', ' ')}`, formatRequest(doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error updating request status', { error: error.message });
  }
};

const deleteRequest = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid request ID');
    const deleted = await CommunityRequest.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Community request not found');
    return apiResponse(res, 200, 'Community request deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting community request', { error: error.message });
  }
};

module.exports = { getRequests, saveRequest, updateRequestStatus, deleteRequest };
