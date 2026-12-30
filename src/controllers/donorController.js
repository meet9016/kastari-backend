const mongoose = require('mongoose');
const Donor = require('../models/donorModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const { buildPagedQuery, buildSearchClause, nextSequentialCode, fileUrlFromReq } = require('../utils/moduleHelpers');

const formatDonor = (req, d = {}) => ({
  id: String(d._id || d.id || ''),
  receipt_no: d.receipt_no || '',
  user_id: d.user_id ? String(d.user_id) : '',
  donor_name: d.donor_name || '',
  phone: d.phone || '',
  email: d.email || '',
  city: d.city || '',
  pan_number: d.pan_number || '',
  amount: Number(d.amount ?? 0),
  currency: d.currency || 'INR',
  donation_type: d.donation_type || 'UPI',
  purpose: d.purpose || 'General Fund',
  donation_date: d.donation_date || d.createdAt || null,
  reference_no: d.reference_no || '',
  notes: d.notes || '',
  image: publicUrl(req, d.image || ''),
  is_anonymous: Boolean(d.is_anonymous),
  payment_status: d.payment_status || 'received',
  status: Number(d.status ?? 1),
  createdAt: d.createdAt || null
});

const getDonors = async (req, res) => {
  try {
    const { search, donation_type, purpose, payment_status, page, limit } = req.query;
    const clauses = [];

    const searchClause = buildSearchClause(search, [
      'receipt_no', 'donor_name', 'phone', 'email', 'city', 'purpose', 'reference_no'
    ]);
    if (searchClause) clauses.push(searchClause);
    if (donation_type) clauses.push({ donation_type: String(donation_type) });
    if (purpose) clauses.push({ purpose: new RegExp(String(purpose).trim(), 'i') });
    if (payment_status && ['received', 'pending', 'verified', 'cancelled'].includes(String(payment_status))) {
      clauses.push({ payment_status: String(payment_status) });
    }

    const [{ items, pagination }, totalCount, amountAgg, verifiedCount, pendingCount] = await Promise.all([
      buildPagedQuery(Donor, { clauses, page, limit: limit || 15, sort: { donation_date: -1, createdAt: -1 } }),
      Donor.countDocuments(),
      Donor.aggregate([
        { $match: { payment_status: { $ne: 'cancelled' } } },
        { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
      ]),
      Donor.countDocuments({ payment_status: { $in: ['received', 'verified'] } }),
      Donor.countDocuments({ payment_status: 'pending' })
    ]);

    return apiResponse(res, 200, 'Donors fetched successfully', {
      items: items.map((d) => formatDonor(req, d)),
      summary: {
        total_donations: totalCount,
        total_amount: Number(amountAgg[0]?.totalAmount || 0),
        verified_count: verifiedCount,
        pending_count: pendingCount
      }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching donors', { error: error.message });
  }
};

const saveDonor = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid donor ID');
    const existing = isEdit ? await Donor.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Donation record not found');

    const body = req.body || {};
    const donor_name = body.donor_name !== undefined ? String(body.donor_name).trim() : (existing?.donor_name || '');
    const amount = body.amount !== undefined ? Number(body.amount) : Number(existing?.amount ?? NaN);
    if (!donor_name) return apiResponse(res, 400, 'Donor name is required');
    if (!Number.isFinite(amount) || amount < 0) return apiResponse(res, 400, 'Valid donation amount is required');

    const doc = existing || new Donor();
    if (!doc.receipt_no) {
      doc.receipt_no = await nextSequentialCode(Donor, 'receipt_no', 'DON', 1001);
    }

    doc.donor_name = donor_name;
    doc.amount = amount;
    ['phone', 'email', 'city', 'pan_number', 'currency', 'donation_type', 'purpose', 'reference_no', 'notes'].forEach((f) => {
      if (body[f] !== undefined) doc[f] = String(body[f] ?? '').trim();
    });
    if (body.donation_date !== undefined) doc.donation_date = body.donation_date ? new Date(body.donation_date) : new Date();
    if (body.is_anonymous !== undefined) doc.is_anonymous = body.is_anonymous === true || body.is_anonymous === 'true';
    if (body.payment_status && ['received', 'pending', 'verified', 'cancelled'].includes(String(body.payment_status))) {
      doc.payment_status = String(body.payment_status);
    }
    if (body.status !== undefined) doc.status = Number(body.status);

    const img = fileUrlFromReq(req, 'image', existing?.image || '');
    if (req.file || body.remove_image === 'true' || body.remove_image === true || body.image !== undefined) {
      doc.image = img;
    }

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Donation updated successfully' : 'Donation recorded successfully', formatDonor(req, doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving donation', { error: error.message });
  }
};

const deleteDonor = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid donor ID');
    const deleted = await Donor.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Donation record not found');
    return apiResponse(res, 200, 'Donation record deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting donation record', { error: error.message });
  }
};

module.exports = { getDonors, saveDonor, deleteDonor };
