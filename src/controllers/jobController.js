const mongoose = require('mongoose');
const JobListing = require('../models/jobListingModel');
const { apiResponse } = require('../utils/apiResponse');
const { buildPagedQuery, buildSearchClause, nextSequentialCode } = require('../utils/moduleHelpers');

const formatJob = (j = {}) => ({
  id: String(j._id || j.id || ''),
  job_code: j.job_code || '',
  posted_by_id: j.posted_by_id ? String(j.posted_by_id) : '',
  posted_by_name: j.posted_by_name || '',
  title: j.title || '',
  company_name: j.company_name || '',
  job_type: j.job_type || 'Full Time',
  category: j.category || 'General',
  experience: j.experience || '',
  salary_range: j.salary_range || '',
  qualification: j.qualification || '',
  location: j.location || '',
  description: j.description || '',
  skills: j.skills || '',
  contact_email: j.contact_email || '',
  contact_phone: j.contact_phone || '',
  apply_link: j.apply_link || '',
  last_date: j.last_date || null,
  approval_status: j.approval_status || 'pending',
  admin_remarks: j.admin_remarks || '',
  status: Number(j.status ?? 1),
  createdAt: j.createdAt || null
});

const getJobs = async (req, res) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    await JobListing.updateMany(
      { status: 1, last_date: { $ne: null, $lt: startOfToday } },
      { $set: { status: 0 } }
    );

    const { search, job_type, approval_status, status, page, limit } = req.query;
    const clauses = [];

    const searchClause = buildSearchClause(search, [
      'job_code', 'title', 'company_name', 'location', 'category', 'skills', 'posted_by_name'
    ]);
    if (searchClause) clauses.push(searchClause);
    if (job_type) clauses.push({ job_type: String(job_type) });
    if (approval_status && ['pending', 'approved', 'rejected'].includes(String(approval_status))) {
      clauses.push({ approval_status: String(approval_status) });
    }
    if (status !== undefined && status !== '') clauses.push({ status: Number(status) });

    const [{ items, pagination }, total, approved, pending, rejected] = await Promise.all([
      buildPagedQuery(JobListing, { clauses, page, limit: limit || 15, sort: { createdAt: -1, _id: -1 } }),
      JobListing.countDocuments(),
      JobListing.countDocuments({ approval_status: 'approved' }),
      JobListing.countDocuments({ approval_status: 'pending' }),
      JobListing.countDocuments({ approval_status: 'rejected' })
    ]);

    return apiResponse(res, 200, 'Jobs fetched successfully', {
      items: items.map(formatJob),
      summary: { total, approved, pending, rejected }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching jobs', { error: error.message });
  }
};

const saveJob = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid job ID');
    const existing = isEdit ? await JobListing.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Job listing not found');

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim() : (existing?.title || '');
    const company_name = body.company_name !== undefined ? String(body.company_name).trim() : (existing?.company_name || '');
    if (!title) return apiResponse(res, 400, 'Job title is required');
    if (!company_name) return apiResponse(res, 400, 'Company name is required');

    const doc = existing || new JobListing();
    if (!doc.job_code) {
      doc.job_code = await nextSequentialCode(JobListing, 'job_code', 'JOB', 1001);
    }

    doc.title = title;
    doc.company_name = company_name;
    [
      'posted_by_name', 'job_type', 'category', 'experience', 'salary_range', 'qualification',
      'location', 'description', 'skills', 'contact_email', 'contact_phone', 'apply_link', 'admin_remarks'
    ].forEach((f) => {
      if (body[f] !== undefined) doc[f] = String(body[f] ?? '').trim();
    });
    if (body.last_date !== undefined) doc.last_date = body.last_date ? new Date(body.last_date) : null;
    if (body.approval_status && ['pending', 'approved', 'rejected'].includes(String(body.approval_status))) {
      doc.approval_status = String(body.approval_status);
    }
    if (body.status !== undefined) doc.status = Number(body.status);

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Job updated successfully' : 'Job created successfully', formatJob(doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving job listing', { error: error.message });
  }
};

const updateJobApproval = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid job ID');
    const nextStatus = String(req.body.approval_status || '').trim();
    if (!['pending', 'approved', 'rejected'].includes(nextStatus)) {
      return apiResponse(res, 400, 'Invalid approval status');
    }

    const doc = await JobListing.findById(id);
    if (!doc) return apiResponse(res, 404, 'Job listing not found');
    doc.approval_status = nextStatus;
    if (req.body.admin_remarks !== undefined) doc.admin_remarks = String(req.body.admin_remarks).trim();
    await doc.save();
    return apiResponse(res, 200, `Job ${nextStatus}`, formatJob(doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error updating job approval', { error: error.message });
  }
};

const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid job ID');
    const deleted = await JobListing.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Job listing not found');
    return apiResponse(res, 200, 'Job deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting job listing', { error: error.message });
  }
};

module.exports = { getJobs, saveJob, updateJobApproval, deleteJob };
