const mongoose = require('mongoose');
const BusinessListing = require('../models/businessListingModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const { buildPagedQuery, buildSearchClause, nextSequentialCode, fileUrlFromReq } = require('../utils/moduleHelpers');

const formatBusiness = (req, b = {}) => ({
  id: String(b._id || b.id || ''),
  business_code: b.business_code || '',
  owner_id: b.owner_id ? String(b.owner_id) : '',
  owner_name: b.owner_name || '',
  business_name: b.business_name || '',
  category: b.category || 'Services',
  description: b.description || '',
  phone: b.phone || '',
  email: b.email || '',
  website: b.website || '',
  address: b.address || '',
  city: b.city || '',
  state: b.state || '',
  country: b.country || '',
  logo: publicUrl(req, b.logo || ''),
  approval_status: b.approval_status || 'pending',
  admin_remarks: b.admin_remarks || '',
  status: Number(b.status ?? 1),
  createdAt: b.createdAt || null
});

const getBusinesses = async (req, res) => {
  try {
    const { search, category, approval_status, status, page, limit } = req.query;
    const clauses = [];

    const searchClause = buildSearchClause(search, [
      'business_code', 'business_name', 'owner_name', 'category', 'city', 'phone', 'email'
    ]);
    if (searchClause) clauses.push(searchClause);
    if (category) clauses.push({ category: String(category) });
    if (approval_status && ['pending', 'approved', 'rejected'].includes(String(approval_status))) {
      clauses.push({ approval_status: String(approval_status) });
    }
    if (status !== undefined && status !== '') clauses.push({ status: Number(status) });

    const [{ items, pagination }, total, approved, pending, rejected] = await Promise.all([
      buildPagedQuery(BusinessListing, { clauses, page, limit: limit || 15, sort: { createdAt: -1, _id: -1 } }),
      BusinessListing.countDocuments(),
      BusinessListing.countDocuments({ approval_status: 'approved' }),
      BusinessListing.countDocuments({ approval_status: 'pending' }),
      BusinessListing.countDocuments({ approval_status: 'rejected' })
    ]);

    return apiResponse(res, 200, 'Businesses fetched successfully', {
      items: items.map((b) => formatBusiness(req, b)),
      summary: { total, approved, pending, rejected }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching businesses', { error: error.message });
  }
};

const saveBusiness = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid business ID');
    const existing = isEdit ? await BusinessListing.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Business listing not found');

    const body = req.body || {};
    const business_name = body.business_name !== undefined ? String(body.business_name).trim() : (existing?.business_name || '');
    const owner_name = body.owner_name !== undefined ? String(body.owner_name).trim() : (existing?.owner_name || '');
    if (!business_name) return apiResponse(res, 400, 'Business name is required');
    if (!owner_name) return apiResponse(res, 400, 'Owner name is required');

    const doc = existing || new BusinessListing();
    if (!doc.business_code) {
      doc.business_code = await nextSequentialCode(BusinessListing, 'business_code', 'BIZ', 1001);
    }

    doc.business_name = business_name;
    doc.owner_name = owner_name;
    ['category', 'description', 'phone', 'email', 'website', 'address', 'city', 'state', 'country', 'admin_remarks'].forEach((f) => {
      if (body[f] !== undefined) doc[f] = String(body[f] ?? '').trim();
    });
    if (body.approval_status && ['pending', 'approved', 'rejected'].includes(String(body.approval_status))) {
      doc.approval_status = String(body.approval_status);
    }
    if (body.status !== undefined) doc.status = Number(body.status);

    const logo = fileUrlFromReq(req, 'logo', existing?.logo || '');
    if (req.file || body.remove_logo === 'true' || body.remove_image === 'true' || body.logo !== undefined) {
      doc.logo = logo;
    }

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Business updated successfully' : 'Business created successfully', formatBusiness(req, doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving business listing', { error: error.message });
  }
};

const updateBusinessApproval = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid business ID');
    const nextStatus = String(req.body.approval_status || '').trim();
    if (!['pending', 'approved', 'rejected'].includes(nextStatus)) {
      return apiResponse(res, 400, 'Invalid approval status');
    }

    const doc = await BusinessListing.findById(id);
    if (!doc) return apiResponse(res, 404, 'Business listing not found');
    doc.approval_status = nextStatus;
    if (req.body.admin_remarks !== undefined) doc.admin_remarks = String(req.body.admin_remarks).trim();
    await doc.save();
    return apiResponse(res, 200, `Business ${nextStatus}`, formatBusiness(req, doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error updating business approval', { error: error.message });
  }
};

const deleteBusiness = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid business ID');
    const deleted = await BusinessListing.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Business listing not found');
    return apiResponse(res, 200, 'Business deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting business listing', { error: error.message });
  }
};

module.exports = { getBusinesses, saveBusiness, updateBusinessApproval, deleteBusiness };
