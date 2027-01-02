const mongoose = require('mongoose');
const User = require('../models/userModels');
const { apiResponse, fullName, publicUrl } = require('../utils/apiResponse');
const { buildPagedQuery, buildSearchClause, fileUrlFromReq } = require('../utils/moduleHelpers');

const VALID_REG_STATUSES = ['in_progress', 'pending_review', 'approved', 'rejected', 'needs_correction'];

const formatMember = (req, u = {}) => ({
  id: String(u._id || u.id || ''),
  _id: String(u._id || ''),
  member_id: u.member_id || '',
  parent_member_id: u.parent_member_id || null,
  first_name: u.first_name || '',
  middle_name: u.middle_name || '',
  last_name: u.last_name || '',
  full_name: fullName(u) || u.first_name || '',
  email: u.email || '',
  number: u.number || '',
  gender: u.gender || '',
  dob: u.dob || null,
  anniversary: u.anniversary || null,
  blood_group: u.blood_group || '',
  marital_status: u.marital_status || '',
  peta_jati: u.peta_jati || '',
  father_husband_name: u.father_husband_name || '',
  relation: u.relation || 'Self',
  familyHead: Boolean(u.familyHead),
  family_head: u.family_head || null,
  occupation: u.occupation || '',
  occupation_type: u.occupation_type || '',
  address: u.address || '',
  village: u.village || '',
  taluka: u.taluka || '',
  district: u.district || '',
  city: u.city || '',
  state: u.state || '',
  country: u.country || '',
  pincode: u.pincode || '',
  profile_image: publicUrl(req, u.profile_image || u.image || ''),
  registration_status: u.registration_status || 'in_progress',
  rejection_reason: u.rejection_reason || '',
  correction_remarks: u.correction_remarks || '',
  is_committee: Boolean(u.is_committee),
  committee_role: u.committee_role || '',
  role_id: u.role_id ? (typeof u.role_id === 'object' ? { id: String(u.role_id._id), name: u.role_id.name } : String(u.role_id)) : null,
  status: Number(u.status ?? 0),
  createdAt: u.createdAt || null,
  updatedAt: u.updatedAt || null
});

const getNextMemberId = async () => {
  const users = await User.find({ member_id: /^\d+$/ }).select('member_id').lean();
  const maxId = users.reduce((max, u) => {
    const n = Number(u.member_id);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return String(maxId + 1);
};

const getMembers = async (req, res) => {
  try {
    const { search, status, registration_status, gender, marital_status, city, village, family_head, tree, page, limit } = req.query;
    const clauses = [];

    const searchClause = buildSearchClause(search, [
      'member_id', 'first_name', 'middle_name', 'last_name', 'email', 'number', 'city', 'village', 'occupation', 'peta_jati'
    ]);
    if (searchClause) clauses.push(searchClause);

    if (status !== undefined && status !== '') {
      clauses.push({ status: Number(status) });
    }
    if (registration_status && VALID_REG_STATUSES.includes(String(registration_status))) {
      clauses.push({ registration_status: String(registration_status) });
    }
    if (gender) clauses.push({ gender: String(gender) });
    if (marital_status) clauses.push({ marital_status: String(marital_status) });
    if (city) clauses.push({ city: new RegExp(String(city).trim(), 'i') });
    if (village) clauses.push({ village: new RegExp(String(village).trim(), 'i') });
    if (family_head === 'true' || family_head === '1') {
      clauses.push({ $or: [{ familyHead: true }, { parent_member_id: null }, { parent_member_id: '' }] });
    }

    const isTreeMode = tree === 'true' || tree === '1';
    const effectiveLimit = isTreeMode ? 1000 : (limit || 15);
    const effectivePage = isTreeMode ? 1 : page;

    const [{ items, pagination }, totalCount, approvedCount, pendingCount, rejectedCount, correctionCount, activeCount] = await Promise.all([
      buildPagedQuery(User, {
        clauses,
        page: effectivePage,
        limit: effectiveLimit,
        sort: { createdAt: -1, _id: -1 },
        select: '-password',
        populate: { path: 'role_id', select: 'name' }
      }),
      User.countDocuments(),
      User.countDocuments({ registration_status: 'approved' }),
      User.countDocuments({ registration_status: { $in: ['pending_review', 'in_progress'] } }),
      User.countDocuments({ registration_status: 'rejected' }),
      User.countDocuments({ registration_status: 'needs_correction' }),
      User.countDocuments({ status: 1 })
    ]);

    return apiResponse(res, 200, 'Members fetched successfully', {
      items: items.map((u) => formatMember(req, u)),
      summary: {
        total: totalCount,
        approved: approvedCount,
        pending: pendingCount,
        rejected: rejectedCount,
        needs_correction: correctionCount,
        active: activeCount
      }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching members', { error: error.message });
  }
};

const getMemberById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.isValidObjectId(id) ? { _id: id } : { member_id: String(id) };
    const member = await User.findOne(query).select('-password').populate('role_id', 'name').lean();
    if (!member) return apiResponse(res, 404, 'Member not found');

    const familyMembers = member.member_id
      ? await User.find({
          $or: [
            { parent_member_id: member.member_id },
            ...(member.parent_member_id ? [{ member_id: member.parent_member_id }, { parent_member_id: member.parent_member_id }] : [])
          ],
          _id: { $ne: member._id }
        }).select('-password').lean()
      : [];

    return apiResponse(res, 200, 'Member fetched successfully', {
      ...formatMember(req, member),
      family_members: familyMembers.map((fm) => formatMember(req, fm))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching member', { error: error.message });
  }
};

const saveMember = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    const existing = isEdit
      ? await User.findOne(mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { member_id: req.params.id })
      : null;

    if (isEdit && !existing) {
      return apiResponse(res, 404, 'Member not found');
    }

    const body = req.body || {};
    const first_name = body.first_name !== undefined ? String(body.first_name).trim() : (existing?.first_name || '');
    const number = body.number !== undefined ? String(body.number).trim() : (existing?.number || '');

    if (!first_name) return apiResponse(res, 400, 'First name is required');
    if (!number) return apiResponse(res, 400, 'Mobile number is required');

    if (body.email && String(body.email).trim()) {
      const normalizedEmail = String(body.email).trim().toLowerCase();
      const dup = await User.findOne({
        email: normalizedEmail,
        ...(existing ? { _id: { $ne: existing._id } } : {})
      }).lean();
      if (dup) return apiResponse(res, 400, 'A member with this email already exists');
    }

    const doc = existing || new User();
    if (!doc.member_id) {
      doc.member_id = body.member_id ? String(body.member_id).trim() : await getNextMemberId();
    }

    const stringFields = [
      'middle_name', 'last_name', 'peta_jati', 'gender', 'blood_group',
      'marital_status', 'father_husband_name', 'relation', 'occupation',
      'occupation_type', 'address', 'village', 'taluka', 'district',
      'city', 'state', 'country', 'pincode', 'rejection_reason', 'correction_remarks'
    ];
    doc.first_name = first_name;
    doc.number = number;
    if (body.email !== undefined) {
      doc.email = String(body.email).trim() ? String(body.email).trim().toLowerCase() : undefined;
    }
    stringFields.forEach((field) => {
      if (body[field] !== undefined) doc[field] = String(body[field] ?? '').trim();
    });

    if (body.dob !== undefined) doc.dob = body.dob ? new Date(body.dob) : null;
    if (body.anniversary !== undefined) doc.anniversary = body.anniversary ? new Date(body.anniversary) : null;
    if (body.familyHead !== undefined) doc.familyHead = body.familyHead === true || body.familyHead === 'true';
    if (body.parent_member_id !== undefined) {
      const pmId = String(body.parent_member_id || '').trim();
      doc.parent_member_id = pmId || null;
      if (pmId) {
        const head = await User.findOne({ member_id: pmId }).select('first_name middle_name last_name').lean();
        if (head) doc.family_head = { id: head._id, name: fullName(head) };
      } else {
        doc.family_head = { id: null, name: '' };
      }
    }

    if (body.registration_status !== undefined && VALID_REG_STATUSES.includes(String(body.registration_status))) {
      doc.registration_status = String(body.registration_status);
    } else if (!isEdit) {
      doc.registration_status = 'approved';
    }

    if (body.status !== undefined) {
      doc.status = Number(body.status);
    } else if (!isEdit) {
      doc.status = doc.registration_status === 'approved' ? 1 : 0;
    }

    if (!isEdit && body.password && String(body.password).trim()) {
      doc.password = String(body.password).trim();
    } else if (isEdit && body.password && String(body.password).trim().length >= 5) {
      doc.password = String(body.password).trim();
    }

    const uploaded = fileUrlFromReq(req, 'profile_image', existing?.profile_image || existing?.image || '');
    if (req.file || body.remove_image === 'true' || body.remove_image === true || body.profile_image !== undefined) {
      doc.profile_image = uploaded;
      doc.image = uploaded;
    }

    await doc.save();
    return apiResponse(
      res,
      isEdit ? 200 : 201,
      isEdit ? 'Member updated successfully' : 'Member created successfully',
      formatMember(req, doc.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error saving member', { error: error.message });
  }
};

const updateRegistrationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const nextStatus = String(req.body.registration_status || req.body.status || '').trim();
    const remarks = String(req.body.remarks || req.body.rejection_reason || req.body.correction_remarks || '').trim();

    if (!VALID_REG_STATUSES.includes(nextStatus)) {
      return apiResponse(res, 400, 'Invalid registration status');
    }

    const query = mongoose.isValidObjectId(id) ? { _id: id } : { member_id: String(id) };
    const member = await User.findOne(query);
    if (!member) return apiResponse(res, 404, 'Member not found');

    member.registration_status = nextStatus;
    if (nextStatus === 'approved') {
      member.status = 1;
      member.rejection_reason = '';
      member.correction_remarks = '';
    } else if (nextStatus === 'rejected') {
      member.status = 0;
      member.rejection_reason = remarks;
    } else if (nextStatus === 'needs_correction') {
      member.correction_remarks = remarks;
    }

    await member.save();
    return apiResponse(
      res,
      200,
      nextStatus === 'approved'
        ? 'Member registration approved!'
        : nextStatus === 'rejected'
          ? 'Member registration rejected'
          : 'Registration status updated',
      formatMember(req, member.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error updating registration status', { error: error.message });
  }
};

const toggleMemberStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.isValidObjectId(id) ? { _id: id } : { member_id: String(id) };
    const member = await User.findOne(query);
    if (!member) return apiResponse(res, 404, 'Member not found');

    member.status = req.body.status !== undefined ? Number(req.body.status) : (Number(member.status) === 1 ? 0 : 1);
    await member.save();
    return apiResponse(res, 200, 'Member status updated', formatMember(req, member.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error toggling member status', { error: error.message });
  }
};

const deleteMember = async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.isValidObjectId(id) ? { _id: id } : { member_id: String(id) };
    const deleted = await User.findOneAndDelete(query);
    if (!deleted) return apiResponse(res, 404, 'Member not found');
    return apiResponse(res, 200, 'Member deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting member', { error: error.message });
  }
};

// Families view derived directly from User hierarchy (familyHead / parent_member_id)
const getFamilies = async (req, res) => {
  try {
    const { search, city, page, limit } = req.query;
    const clauses = [
      {
        $or: [
          { familyHead: true },
          { parent_member_id: null },
          { parent_member_id: '' }
        ]
      }
    ];

    const searchClause = buildSearchClause(search, [
      'member_id', 'first_name', 'middle_name', 'last_name', 'number', 'city', 'village', 'peta_jati'
    ]);
    if (searchClause) clauses.push(searchClause);
    if (city) clauses.push({ city: new RegExp(String(city).trim(), 'i') });

    const { items: heads, pagination } = await buildPagedQuery(User, {
      clauses,
      page,
      limit: limit || 15,
      sort: { createdAt: -1, _id: -1 },
      select: '-password'
    });

    const headMemberIds = heads.map((h) => h.member_id).filter(Boolean);
    const dependents = headMemberIds.length > 0
      ? await User.find({ parent_member_id: { $in: headMemberIds } }).select('-password').lean()
      : [];

    const byHead = dependents.reduce((acc, d) => {
      const key = String(d.parent_member_id);
      if (!acc[key]) acc[key] = [];
      acc[key].push(formatMember(req, d));
      return acc;
    }, {});

    const families = heads.map((h) => {
      const membersList = byHead[String(h.member_id)] || [];
      return {
        id: String(h._id),
        member_id: h.member_id,
        head_name: fullName(h) || h.first_name,
        head: formatMember(req, h),
        phone: h.number || '',
        city: h.city || '',
        village: h.village || '',
        peta_jati: h.peta_jati || '',
        members_count: membersList.length + 1,
        dependents: membersList
      };
    });

    const [totalHeads, totalMembers] = await Promise.all([
      User.countDocuments({ $or: [{ familyHead: true }, { parent_member_id: null }, { parent_member_id: '' }] }),
      User.countDocuments()
    ]);

    return apiResponse(res, 200, 'Families fetched successfully', {
      items: families,
      summary: {
        total_families: totalHeads,
        total_members: totalMembers,
        avg_size: totalHeads > 0 ? Number((totalMembers / totalHeads).toFixed(1)) : 0
      }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching families', { error: error.message });
  }
};

module.exports = {
  getMembers,
  getMemberById,
  saveMember,
  updateRegistrationStatus,
  toggleMemberStatus,
  deleteMember,
  getFamilies
};
