const mongoose = require('mongoose');
const MatrimonialProfile = require('../models/matrimonialModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const { buildPagedQuery, buildSearchClause, nextSequentialCode, fileUrlFromReq, computeAgeFromDob } = require('../utils/moduleHelpers');

const formatProfile = (req, p = {}) => ({
  id: String(p._id || p.id || ''),
  profile_code: p.profile_code || '',
  user_id: p.user_id ? String(p.user_id) : '',
  member_id: p.member_id || '',
  full_name: p.full_name || '',
  gender: p.gender || 'Male',
  dob: p.dob || null,
  age: p.age ?? computeAgeFromDob(p.dob),
  height: p.height || '',
  marital_status: p.marital_status || 'Never Married',
  education: p.education || '',
  occupation: p.occupation || '',
  annual_income: p.annual_income || '',
  gotra: p.gotra || '',
  native_village: p.native_village || '',
  city: p.city || '',
  state: p.state || '',
  country: p.country || '',
  father_name: p.father_name || '',
  mother_name: p.mother_name || '',
  siblings: p.siblings || '',
  contact_number: p.contact_number || '',
  email: p.email || '',
  about: p.about || '',
  partner_preferences: p.partner_preferences || '',
  photo: publicUrl(req, p.photo || ''),
  approval_status: p.approval_status || 'pending',
  admin_remarks: p.admin_remarks || '',
  status: Number(p.status ?? 1),
  createdAt: p.createdAt || null
});

const getProfiles = async (req, res) => {
  try {
    const { search, gender, marital_status, approval_status, status, page, limit } = req.query;
    const clauses = [];

    const searchClause = buildSearchClause(search, [
      'profile_code', 'full_name', 'education', 'occupation', 'city', 'native_village', 'gotra', 'contact_number'
    ]);
    if (searchClause) clauses.push(searchClause);
    if (gender) clauses.push({ gender: String(gender) });
    if (marital_status) clauses.push({ marital_status: String(marital_status) });
    if (approval_status && ['pending', 'approved', 'rejected'].includes(String(approval_status))) {
      clauses.push({ approval_status: String(approval_status) });
    }
    if (status !== undefined && status !== '') clauses.push({ status: Number(status) });

    const [{ items, pagination }, total, approved, pending, rejected] = await Promise.all([
      buildPagedQuery(MatrimonialProfile, { clauses, page, limit: limit || 15, sort: { createdAt: -1, _id: -1 } }),
      MatrimonialProfile.countDocuments(),
      MatrimonialProfile.countDocuments({ approval_status: 'approved' }),
      MatrimonialProfile.countDocuments({ approval_status: 'pending' }),
      MatrimonialProfile.countDocuments({ approval_status: 'rejected' })
    ]);

    return apiResponse(res, 200, 'Matrimonial profiles fetched successfully', {
      items: items.map((p) => formatProfile(req, p)),
      summary: { total, approved, pending, rejected }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching matrimonial profiles', { error: error.message });
  }
};

const saveProfile = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) {
      return apiResponse(res, 400, 'Invalid profile ID');
    }
    const existing = isEdit ? await MatrimonialProfile.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Matrimonial profile not found');

    const body = req.body || {};
    const full_name = body.full_name !== undefined ? String(body.full_name).trim() : (existing?.full_name || '');
    if (!full_name) return apiResponse(res, 400, 'Full name is required');

    const doc = existing || new MatrimonialProfile();
    if (!doc.profile_code) {
      doc.profile_code = await nextSequentialCode(MatrimonialProfile, 'profile_code', 'MAT', 1001);
    }

    doc.full_name = full_name;
    const fields = [
      'member_id', 'gender', 'height', 'marital_status', 'education', 'occupation',
      'annual_income', 'gotra', 'native_village', 'city', 'state', 'country', 'father_name',
      'mother_name', 'siblings', 'contact_number', 'email', 'about', 'partner_preferences',
      'admin_remarks'
    ];
    fields.forEach((f) => {
      if (body[f] !== undefined) doc[f] = String(body[f] ?? '').trim();
    });
    if (body.dob !== undefined) {
      doc.dob = body.dob ? new Date(body.dob) : null;
      doc.age = body.age !== undefined && body.age !== '' ? Number(body.age) : computeAgeFromDob(doc.dob);
    } else if (body.age !== undefined && body.age !== '') {
      doc.age = Number(body.age);
    }
    if (body.approval_status && ['pending', 'approved', 'rejected'].includes(String(body.approval_status))) {
      doc.approval_status = String(body.approval_status);
    }
    if (body.status !== undefined) doc.status = Number(body.status);

    const photo = fileUrlFromReq(req, 'photo', existing?.photo || '');
    if (req.file || body.remove_photo === 'true' || body.remove_image === 'true' || body.photo !== undefined) {
      doc.photo = photo;
    }

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Profile updated successfully' : 'Profile created successfully', formatProfile(req, doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving matrimonial profile', { error: error.message });
  }
};

const updateApproval = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid profile ID');
    const nextStatus = String(req.body.approval_status || '').trim();
    if (!['pending', 'approved', 'rejected'].includes(nextStatus)) {
      return apiResponse(res, 400, 'Invalid approval status');
    }

    const doc = await MatrimonialProfile.findById(id);
    if (!doc) return apiResponse(res, 404, 'Matrimonial profile not found');

    doc.approval_status = nextStatus;
    if (req.body.admin_remarks !== undefined) doc.admin_remarks = String(req.body.admin_remarks).trim();
    await doc.save();
    return apiResponse(res, 200, `Profile ${nextStatus}`, formatProfile(req, doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error updating approval status', { error: error.message });
  }
};

const deleteProfile = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid profile ID');
    const deleted = await MatrimonialProfile.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Matrimonial profile not found');
    return apiResponse(res, 200, 'Matrimonial profile deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting matrimonial profile', { error: error.message });
  }
};

module.exports = { getProfiles, saveProfile, updateApproval, deleteProfile };
