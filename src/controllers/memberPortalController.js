const mongoose = require('mongoose');
const User = require('../models/userModels');
const MatrimonialProfile = require('../models/matrimonialModel');
const MatrimonialInterest = require('../models/matrimonialInterestModel');
const MemberFamilyRequest = require('../models/memberFamilyRequestModel');
const MemberCommunityPost = require('../models/memberCommunityPostModel');
const MemberEventRsvp = require('../models/memberEventRsvpModel');
const MemberJobApplication = require('../models/memberJobApplicationModel');
const MemberPoll = require('../models/memberPollModel');
const { deactivateExpiredPolls } = require('./pollController');
const BusinessListing = require('../models/businessListingModel');
const JobListing = require('../models/jobListingModel');
const Donor = require('../models/donorModel');
const CommunityRequest = require('../models/communityRequestModel');
const NewsEvent = require('../models/newsEventModel');
const Notification = require('../models/notificationModel');
const Banner = require('../models/bannerModel');
const ActivityPage = require('../models/activityPageModel');
const ManagementMember = require('../models/managementMemberModel');
const WadiPlace = require('../models/wadiPlaceModel');
const { apiResponse, fullName, publicUrl } = require('../utils/apiResponse');
const { buildSearchClause, escapeRegExp, nextSequentialCode, fileUrlFromReq, computeAgeFromDob } = require('../utils/moduleHelpers');

const currentUserId = (req) => String(req.user?._id || req.user?.id || '');
const currentUserName = (req) => req.user?.name || fullName(req.user) || 'Member';
const DEFAULT_PRIVACY = { show_phone: true, show_email: true, show_address: false, show_dob: true, show_in_directory: true };

const formatSelfProfile = (req, u = {}) => ({
  id: String(u._id || u.id || ''),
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
  occupation: u.occupation || '',
  address: u.address || '',
  village: u.village || '',
  country: u.country || '',
  state: u.state || '',
  city: u.city || '',
  pincode: u.pincode || '',
  relation: u.relation || 'Self',
  familyHead: Boolean(u.familyHead),
  profile_image: publicUrl(req, u.profile_image || u.image || ''),
  registration_status: u.registration_status || 'approved',
  status: Number(u.status ?? 1),
  privacy: { ...DEFAULT_PRIVACY, ...(u.privacy || {}) },
  createdAt: u.createdAt || null
});

const formatDirectoryMember = (req, u = {}, isSelf = false) => {
  const privacy = { ...DEFAULT_PRIVACY, ...(u.privacy || {}) };
  return {
    id: String(u._id || ''),
    member_id: u.member_id || '',
    full_name: fullName(u) || u.first_name || '',
    gender: u.gender || '',
    blood_group: u.blood_group || '',
    marital_status: u.marital_status || '',
    occupation: u.occupation || '',
    village: u.village || '',
    city: u.city || '',
    state: u.state || '',
    country: u.country || '',
    number: (isSelf || privacy.show_phone) ? (u.number || '') : '',
    email: (isSelf || privacy.show_email) ? (u.email || '') : '',
    address: (isSelf || privacy.show_address) ? (u.address || '') : '',
    dob: (isSelf || privacy.show_dob) ? (u.dob || null) : null,
    profile_image: publicUrl(req, u.profile_image || u.image || ''),
    relation: u.relation || 'Self',
    familyHead: Boolean(u.familyHead),
    parent_member_id: u.parent_member_id || null
  };
};

// ============ 1. OVERVIEW ============
const getOverview = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const [
      membersCount,
      businessesCount,
      jobsCount,
      eventsCount,
      matrimonialCount,
      notificationsCount,
      recentNews,
      recentNotifications,
      birthdayUsers
    ] = await Promise.all([
      User.countDocuments({ status: 1, registration_status: 'approved' }),
      BusinessListing.countDocuments({ owner_id: uid }),
      JobListing.countDocuments({ posted_by_id: uid }),
      NewsEvent.countDocuments({ status: 1, category: 'Event' }),
      MatrimonialProfile.countDocuments({ user_id: uid }),
      Notification.countDocuments({
        delivery_status: 'sent',
        $or: [
          { audience: { $in: ['all_members', 'approved_members'] } },
          ...(mongoose.isValidObjectId(uid) ? [{ target_user_id: uid }] : [])
        ]
      }),
      NewsEvent.find({ status: 1 }).sort({ date: -1, _id: -1 }).limit(4).lean(),
      Notification.find({
        delivery_status: 'sent',
        $or: [
          { audience: { $in: ['all_members', 'approved_members'] } },
          ...(mongoose.isValidObjectId(uid) ? [{ target_user_id: uid }] : [])
        ]
      }).sort({ sent_at: -1, createdAt: -1 }).limit(4).lean(),
      User.find({ status: 1, $or: [{ dob: { $ne: null } }, { anniversary: { $ne: null } }] })
        .select('first_name middle_name last_name dob anniversary profile_image image city village')
        .limit(200)
        .lean()
    ]);

    const today = new Date();
    const celebrations = [];
    birthdayUsers.forEach((u) => {
      const name = fullName(u) || u.first_name;
      if (u.dob) {
        const d = new Date(u.dob);
        if (!Number.isNaN(d.getTime())) {
          const next = new Date(today.getFullYear(), d.getMonth(), d.getDate());
          if (next < new Date(today.getFullYear(), today.getMonth(), today.getDate())) next.setFullYear(today.getFullYear() + 1);
          const diffDays = Math.round((next - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
          if (diffDays <= 30) {
            celebrations.push({ id: `${u._id}-bday`, type: 'birthday', name, date: u.dob, daysAway: diffDays, city: u.city || u.village || '', image: publicUrl(req, u.profile_image || u.image || '') });
          }
        }
      }
      if (u.anniversary) {
        const d = new Date(u.anniversary);
        if (!Number.isNaN(d.getTime())) {
          const next = new Date(today.getFullYear(), d.getMonth(), d.getDate());
          if (next < new Date(today.getFullYear(), today.getMonth(), today.getDate())) next.setFullYear(today.getFullYear() + 1);
          const diffDays = Math.round((next - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
          if (diffDays <= 30) {
            celebrations.push({ id: `${u._id}-ann`, type: 'anniversary', name, date: u.anniversary, daysAway: diffDays, city: u.city || u.village || '', image: publicUrl(req, u.profile_image || u.image || '') });
          }
        }
      }
    });
    celebrations.sort((a, b) => a.daysAway - b.daysAway);

    return apiResponse(res, 200, 'Overview fetched', {
      counts: { members: membersCount, businesses: businessesCount, jobs: jobsCount, events: eventsCount, matrimonial: matrimonialCount, notifications: notificationsCount },
      recentNews: recentNews.map((n) => ({ id: n.id || String(n._id), title: n.title, category: n.category || 'News', date: n.date || n.createdAt, location: n.location || '', image: publicUrl(req, n.image || '') })),
      recentNotifications: recentNotifications.map((n) => ({ id: String(n._id), title: n.title, message: n.message, category: n.category, sent_at: n.sent_at || n.createdAt })),
      celebrations: celebrations.slice(0, 8)
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error loading overview', { error: error.message });
  }
};

// ============ 2. PROFILE, PRIVACY & DIGITAL ID CARD ============
const getMyProfile = async (req, res) => {
  try {
    const u = await User.findById(currentUserId(req)).select('-password').lean();
    if (!u) return apiResponse(res, 404, 'Member profile not found');
    return apiResponse(res, 200, 'Profile fetched', formatSelfProfile(req, u));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching profile', { error: error.message });
  }
};

const updateMyProfile = async (req, res) => {
  try {
    const u = await User.findById(currentUserId(req));
    if (!u) return apiResponse(res, 404, 'Member profile not found');

    const body = req.body || {};
    ['first_name', 'middle_name', 'last_name', 'gender', 'blood_group', 'marital_status', 'occupation', 'address', 'village', 'country', 'state', 'city', 'pincode'].forEach((f) => {
      if (body[f] !== undefined) u[f] = String(body[f] ?? '').trim();
    });
    if (body.number !== undefined && String(body.number).trim()) u.number = String(body.number).trim();
    if (body.dob !== undefined) u.dob = body.dob ? new Date(body.dob) : null;
    if (body.anniversary !== undefined) u.anniversary = body.anniversary ? new Date(body.anniversary) : null;

    if (body.privacy !== undefined) {
      let parsed = body.privacy;
      if (typeof parsed === 'string') {
        try { parsed = JSON.parse(parsed); } catch (_) { parsed = null; }
      }
      if (parsed && typeof parsed === 'object') {
        u.privacy = {
          show_phone: Boolean(parsed.show_phone),
          show_email: Boolean(parsed.show_email),
          show_address: Boolean(parsed.show_address),
          show_dob: Boolean(parsed.show_dob),
          show_in_directory: Boolean(parsed.show_in_directory)
        };
      }
    }

    const uploaded = fileUrlFromReq(req, 'profile_image', u.profile_image || u.image || '');
    if (req.file || body.remove_image === 'true' || body.profile_image !== undefined) {
      u.profile_image = uploaded;
      u.image = uploaded;
    }

    await u.save();
    return apiResponse(res, 200, 'Profile updated successfully', formatSelfProfile(req, u.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error updating profile', { error: error.message });
  }
};

// ============ 3. MEMBER DIRECTORY ============
const getNextMemberIdForPortal = async () => {
  const users = await User.find({ member_id: /^\d+$/ }).select('member_id').lean();
  const maxId = users.reduce((max, u) => {
    const n = Number(u.member_id);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return String(maxId + 1);
};

const getDirectory = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const { search, city, village, blood_group, gender } = req.query;

    const me = mongoose.isValidObjectId(uid)
      ? await User.findById(uid).select('_id member_id parent_member_id').lean()
      : null;

    // Collect logged-in member's own ID and all descendants added under them (BFS, cycle-safe)
    const myMemberObjectIds = new Set(me ? [String(me._id)] : []);
    if (me?.member_id) {
      const seenMid = new Set([String(me.member_id)]);
      let frontier = [String(me.member_id)];
      for (let depth = 0; depth < 6 && frontier.length > 0; depth += 1) {
        const kids = await User.find({ parent_member_id: { $in: frontier } }).select('_id member_id').lean();
        const nextFrontier = [];
        kids.forEach((k) => {
          myMemberObjectIds.add(String(k._id));
          const km = String(k.member_id || '').trim();
          if (km && !seenMid.has(km)) {
            seenMid.add(km);
            nextFrontier.push(km);
          }
        });
        frontier = nextFrontier;
      }
    }

    const clauses = [
      { status: 1 },
      { registration_status: 'approved' },
      // Always exclude Super Admin accounts from User Panel Member Directory
      { is_super_admin: { $ne: true } },
      { role: { $ne: 'superadmin' } },
      { email: { $ne: 'admin@gmail.com' } },
      { $or: [{ 'privacy.show_in_directory': { $ne: false } }, { _id: mongoose.isValidObjectId(uid) ? new mongoose.Types.ObjectId(uid) : null }] }
    ];
    const searchClause = buildSearchClause(search, ['member_id', 'first_name', 'middle_name', 'last_name', 'city', 'village', 'occupation', 'blood_group', 'relation']);
    if (searchClause) clauses.push(searchClause);
    if (city) clauses.push({ city: new RegExp(`^${escapeRegExp(String(city).trim())}$`, 'i') });
    if (village) clauses.push({ village: new RegExp(escapeRegExp(String(village).trim()), 'i') });
    if (blood_group) clauses.push({ blood_group: String(blood_group).trim() });
    if (gender) clauses.push({ gender: String(gender).trim() });

    const users = await User.find({ $and: clauses }).select('-password').sort({ first_name: 1 }).limit(500).lean();
    return apiResponse(res, 200, 'Directory fetched', users.map((u) => {
      const idStr = String(u._id);
      const isSelf = idStr === uid;
      const isMine = myMemberObjectIds.has(idStr) || String(u.created_by_user_id || '') === uid;
      return {
        ...formatDirectoryMember(req, u, isSelf),
        ...(isMine
          ? {
              first_name: u.first_name || '',
              middle_name: u.middle_name || '',
              last_name: u.last_name || '',
              pincode: u.pincode || '',
              number: u.number || '',
              email: u.email || '',
              address: u.address || '',
              dob: u.dob || null
            }
          : {}),
        is_self: isSelf,
        is_my_member: isMine,
        can_edit: isMine,
        can_delete: isMine && !isSelf
      };
    }));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching directory', { error: error.message });
  }
};

const getMyDescendantIds = async (me) => {
  const descendantObjIds = new Set();
  if (!me?.member_id) return descendantObjIds;
  const seenMid = new Set([String(me.member_id)]);
  let frontier = [String(me.member_id)];
  for (let depth = 0; depth < 6 && frontier.length > 0; depth += 1) {
    const kids = await User.find({ parent_member_id: { $in: frontier } }).select('_id member_id').lean();
    const nextFrontier = [];
    kids.forEach((k) => {
      descendantObjIds.add(String(k._id));
      const km = String(k.member_id || '').trim();
      if (km && !seenMid.has(km)) {
        seenMid.add(km);
        nextFrontier.push(km);
      }
    });
    frontier = nextFrontier;
  }
  return descendantObjIds;
};

const addMyMember = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const me = mongoose.isValidObjectId(uid) ? await User.findById(uid) : null;
    if (!me) return apiResponse(res, 404, 'Logged-in member not found');

    const body = req.body || {};
    const first_name = String(body.first_name || '').trim();
    const number = String(body.number || '').replace(/\s+/g, '').trim();
    const email = String(body.email || '').trim().toLowerCase();

    if (!first_name) return apiResponse(res, 400, 'First name is required.');
    if (!number || !/^\+?\d{10,15}$/.test(number)) {
      return apiResponse(res, 400, 'Valid 10-digit mobile number is required.');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return apiResponse(res, 400, 'Please enter a valid email address.');
    }
    if (email) {
      const existing = await User.findOne({ email }).select('_id').lean();
      if (existing) return apiResponse(res, 400, 'Email address already exists.');
    }

    // Ensure logged-in member has a numeric member_id to attach children under
    if (!me.member_id) {
      me.member_id = await getNextMemberIdForPortal();
      await me.save();
    }

    const member_id = await getNextMemberIdForPortal();
    const profileImage = fileUrlFromReq(req, 'profile_image', '');

    const doc = await User.create({
      member_id,
      parent_member_id: String(me.member_id),
      familyHead: false,
      family_head: { id: me._id, name: fullName(me) || me.first_name || '' },
      created_by_user_id: String(me._id),
      first_name,
      middle_name: String(body.middle_name || '').trim(),
      last_name: String(body.last_name || '').trim(),
      number,
      email: email || undefined,
      password: String(body.password || '12345').trim() || '12345',
      gender: String(body.gender || 'Male').trim(),
      dob: body.dob ? new Date(body.dob) : null,
      blood_group: String(body.blood_group || '').trim(),
      marital_status: String(body.marital_status || 'Unmarried').trim(),
      relation: String(body.relation || 'Son').trim() || 'Member',
      occupation: String(body.occupation || '').trim(),
      village: String(body.village || '').trim(),
      country: String(body.country || '').trim(),
      state: String(body.state || '').trim(),
      city: String(body.city || '').trim(),
      pincode: String(body.pincode || '').trim(),
      address: String(body.address || '').trim(),
      profile_image: profileImage,
      image: profileImage,
      registration_status: 'approved',
      status: 1
    });

    return apiResponse(res, 201, 'Member added under your account successfully!', {
      ...formatDirectoryMember(req, doc.toObject(), false),
      is_self: false,
      is_my_member: true,
      can_edit: true,
      can_delete: true
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error adding member', { error: error.message });
  }
};

const updateMyMember = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid member ID.');

    const me = mongoose.isValidObjectId(uid) ? await User.findById(uid).select('_id member_id').lean() : null;
    if (!me) return apiResponse(res, 404, 'Logged-in member not found.');

    const target = await User.findById(id);
    if (!target) return apiResponse(res, 404, 'Member not found.');

    const isSelf = String(target._id) === String(me._id);
    const descendantIds = await getMyDescendantIds(me);
    const isAllowed = isSelf || descendantIds.has(String(target._id)) || String(target.created_by_user_id || '') === uid;
    if (!isAllowed) {
      return apiResponse(res, 403, 'You can only edit your own profile or members added under your account.');
    }

    const body = req.body || {};
    if (body.first_name !== undefined) {
      const fn = String(body.first_name || '').trim();
      if (!fn) return apiResponse(res, 400, 'First name is required.');
      target.first_name = fn;
    }
    if (body.middle_name !== undefined) target.middle_name = String(body.middle_name || '').trim();
    if (body.last_name !== undefined) target.last_name = String(body.last_name || '').trim();

    if (body.number !== undefined) {
      const num = String(body.number || '').replace(/\s+/g, '').trim();
      if (!num || !/^\+?\d{10,15}$/.test(num)) {
        return apiResponse(res, 400, 'Valid 10-digit mobile number is required.');
      }
      target.number = num;
    }

    if (body.email !== undefined) {
      const em = String(body.email || '').trim().toLowerCase();
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        return apiResponse(res, 400, 'Please enter a valid email address.');
      }
      if (em) {
        const dup = await User.findOne({ email: em, _id: { $ne: target._id } }).select('_id').lean();
        if (dup) return apiResponse(res, 400, 'Email address already exists.');
        target.email = em;
      } else {
        target.email = undefined;
      }
    }

    if (body.gender !== undefined) target.gender = String(body.gender || '').trim();
    if (body.dob !== undefined) target.dob = body.dob ? new Date(body.dob) : null;
    if (body.blood_group !== undefined) target.blood_group = String(body.blood_group || '').trim();
    if (body.marital_status !== undefined) target.marital_status = String(body.marital_status || '').trim();
    if (body.relation !== undefined && !isSelf) target.relation = String(body.relation || 'Member').trim() || 'Member';
    if (body.occupation !== undefined) target.occupation = String(body.occupation || '').trim();
    if (body.village !== undefined) target.village = String(body.village || '').trim();
    if (body.country !== undefined) target.country = String(body.country || '').trim();
    if (body.state !== undefined) target.state = String(body.state || '').trim();
    if (body.city !== undefined) target.city = String(body.city || '').trim();
    if (body.pincode !== undefined) target.pincode = String(body.pincode || '').trim();
    if (body.address !== undefined) target.address = String(body.address || '').trim();

    if (req.file) {
      const uploaded = fileUrlFromReq(req, 'profile_image', target.profile_image || target.image || '');
      target.profile_image = uploaded;
      target.image = uploaded;
    } else if (body.remove_image === 'true') {
      target.profile_image = '';
      target.image = '';
    }

    await target.save();
    return apiResponse(res, 200, 'Member updated successfully!', {
      ...formatDirectoryMember(req, target.toObject(), isSelf),
      is_self: isSelf,
      is_my_member: true,
      can_edit: true,
      can_delete: !isSelf
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating member', { error: error.message });
  }
};

const deleteMyMember = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid member ID.');

    const me = mongoose.isValidObjectId(uid) ? await User.findById(uid).select('_id member_id').lean() : null;
    if (!me) return apiResponse(res, 404, 'Logged-in member not found.');

    if (String(id) === String(me._id)) {
      return apiResponse(res, 400, 'You cannot delete your own account.');
    }

    const target = await User.findById(id).lean();
    if (!target) return apiResponse(res, 404, 'Member not found.');

    const descendantIds = await getMyDescendantIds(me);
    const isAllowed = descendantIds.has(String(target._id)) || String(target.created_by_user_id || '') === uid;
    if (!isAllowed) {
      return apiResponse(res, 403, 'You can only delete members added under your account.');
    }

    if (target.member_id) {
      await User.updateMany(
        { parent_member_id: String(target.member_id) },
        { $set: { parent_member_id: target.parent_member_id || String(me.member_id || '') } }
      );
    }

    await User.findByIdAndDelete(id);
    return apiResponse(res, 200, 'Member deleted successfully!');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting member', { error: error.message });
  }
};

// ============ 4. FAMILY TREE (MULTI-GENERATION) ============
const getMyFamily = async (req, res) => {
  try {
    const me = await User.findById(currentUserId(req)).select('-password').lean();
    if (!me) return apiResponse(res, 404, 'Member not found');

    // Walk UP to find the top-most ancestor / family head (cycle-safe)
    let root = me;
    const seenUp = new Set([String(me.member_id || '')]);
    for (let depth = 0; depth < 6; depth += 1) {
      const pid = String(root.parent_member_id || '').trim();
      if (!pid || seenUp.has(pid)) break;
      const parent = await User.findOne({ member_id: pid }).select('-password').lean();
      if (!parent) break;
      seenUp.add(String(parent.member_id));
      root = parent;
    }

    // Walk DOWN to fetch all descendants across generations (BFS, cycle-safe)
    const allDescendants = [];
    const seenDown = new Set([String(root.member_id || '')]);
    let frontier = root.member_id ? [String(root.member_id)] : [];

    for (let depth = 0; depth < 6 && frontier.length > 0; depth += 1) {
      const children = await User.find({ parent_member_id: { $in: frontier } }).select('-password').lean();
      const nextFrontier = [];
      for (const child of children) {
        const cid = String(child.member_id || child._id);
        if (!seenDown.has(cid)) {
          seenDown.add(cid);
          allDescendants.push(child);
          if (child.member_id) nextFrontier.push(String(child.member_id));
        }
      }
      frontier = nextFrontier;
    }

    const uid = String(me._id);
    const mapMember = (u) => ({
      ...formatDirectoryMember(req, u, String(u._id) === uid),
      parent_member_id: u.parent_member_id || null,
      relation: u.relation || (String(u._id) === String(root._id) ? 'Family Head' : ''),
      familyHead: Boolean(u.familyHead),
      marital_status: u.marital_status || '',
      is_self: String(u._id) === uid
    });

    return apiResponse(res, 200, 'Family tree fetched', {
      head: mapMember(root),
      members: allDescendants.map(mapMember),
      current_member_id: me.member_id || ''
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching family tree', { error: error.message });
  }
};

const sendFamilyRequest = async (req, res) => {
  try {
    const me = await User.findById(currentUserId(req)).select('member_id first_name middle_name last_name').lean();
    if (!me) return apiResponse(res, 404, 'Member not found');

    const body = req.body || {};
    const relation = String(body.relation || '').trim();
    if (!relation) return apiResponse(res, 400, 'Relation is required');

    const request_type = body.request_type === 'invite_new' ? 'invite_new' : 'link_member';
    let targetUser = null;

    if (request_type === 'link_member') {
      const targetMemberId = String(body.to_member_id || '').trim();
      if (!targetMemberId) return apiResponse(res, 400, 'Please enter Member ID to link');
      if (targetMemberId === me.member_id) return apiResponse(res, 400, 'You cannot link yourself');
      targetUser = await User.findOne({ member_id: targetMemberId }).select('member_id first_name middle_name last_name').lean();
      if (!targetUser) return apiResponse(res, 404, 'No member found with this Member ID');
    } else if (!String(body.invite_name || '').trim()) {
      return apiResponse(res, 400, 'Invitee name is required');
    }

    const doc = await MemberFamilyRequest.create({
      from_user_id: me._id,
      from_member_id: me.member_id || '',
      from_name: fullName(me),
      to_user_id: targetUser?._id || null,
      to_member_id: targetUser?.member_id || String(body.to_member_id || '').trim(),
      invite_name: targetUser ? fullName(targetUser) : String(body.invite_name || '').trim(),
      invite_phone: String(body.invite_phone || '').trim(),
      invite_email: String(body.invite_email || '').trim().toLowerCase(),
      relation,
      request_type,
      message: String(body.message || '').trim(),
      status: 'pending'
    });

    return apiResponse(res, 201, request_type === 'link_member' ? 'Family link request sent!' : 'Family invitation sent!', { ...doc.toObject(), id: String(doc._id) });
  } catch (error) {
    return apiResponse(res, 500, 'Error sending family request', { error: error.message });
  }
};

const respondFamilyRequest = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid request ID');
    const action = req.body.status === 'accepted' ? 'accepted' : 'rejected';

    const doc = await MemberFamilyRequest.findById(id);
    if (!doc) return apiResponse(res, 404, 'Family request not found');
    const uid = currentUserId(req);
    if (String(doc.to_user_id || '') !== uid && String(doc.to_member_id || '') !== String(req.user?.member_id || '')) {
      return apiResponse(res, 403, 'Not authorized to respond to this request');
    }

    doc.status = action;
    await doc.save();

    if (action === 'accepted' && doc.request_type === 'link_member' && doc.from_member_id) {
      const targetUser = await User.findById(uid);
      const fromUser = await User.findOne({ member_id: doc.from_member_id }).lean();
      if (targetUser && fromUser) {
        const rootId = fromUser.parent_member_id || fromUser.member_id;
        targetUser.parent_member_id = rootId;
        targetUser.relation = doc.relation;
        targetUser.familyHead = false;
        targetUser.family_head = { id: fromUser._id, name: fullName(fromUser) };
        await targetUser.save();
      }
    }

    return apiResponse(res, 200, `Request ${action}`, { ...doc.toObject(), id: String(doc._id) });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating family request', { error: error.message });
  }
};

// ============ 5. MATRIMONIAL ============
const getMatrimonialData = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const { search, gender, marital_status, city, min_age, max_age } = req.query;
    const clauses = [{ status: 1 }, { approval_status: 'approved' }];
    const sc = buildSearchClause(search, ['profile_code', 'full_name', 'education', 'occupation', 'city', 'native_village', 'gotra']);
    if (sc) clauses.push(sc);
    if (gender) clauses.push({ gender: String(gender) });
    if (marital_status) clauses.push({ marital_status: String(marital_status) });
    if (city) clauses.push({ city: new RegExp(`^${escapeRegExp(String(city).trim())}$`, 'i') });
    if (min_age) clauses.push({ age: { $gte: Number(min_age) } });
    if (max_age) clauses.push({ age: { $lte: Number(max_age) } });

    const [profiles, myProfiles, sentInterests, receivedInterests] = await Promise.all([
      MatrimonialProfile.find({ $and: clauses }).sort({ createdAt: -1 }).limit(100).lean(),
      MatrimonialProfile.find({ user_id: uid }).sort({ createdAt: -1 }).lean(),
      MatrimonialInterest.find({ from_user_id: uid }).sort({ createdAt: -1 }).lean(),
      MatrimonialInterest.find({ to_user_id: uid }).sort({ createdAt: -1 }).lean()
    ]);

    const fmt = (p) => ({ ...p, id: String(p._id), photo: publicUrl(req, p.photo || '') });
    return apiResponse(res, 200, 'Matrimonial data fetched', {
      profiles: profiles.map(fmt),
      myProfiles: myProfiles.map(fmt),
      sentInterests: sentInterests.map((i) => ({ ...i, id: String(i._id) })),
      receivedInterests: receivedInterests.map((i) => ({ ...i, id: String(i._id) }))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching matrimonial data', { error: error.message });
  }
};

const saveMyBiodata = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const isEdit = Boolean(req.params.id);
    const existing = isEdit && mongoose.isValidObjectId(req.params.id)
      ? await MatrimonialProfile.findOne({ _id: req.params.id, user_id: uid })
      : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Biodata profile not found');

    const body = req.body || {};
    const full_name = body.full_name !== undefined ? String(body.full_name).trim() : (existing?.full_name || '');
    if (!full_name) return apiResponse(res, 400, 'Full name is required');

    const doc = existing || new MatrimonialProfile();
    if (!doc.profile_code) doc.profile_code = await nextSequentialCode(MatrimonialProfile, 'profile_code', 'MAT', 1001);
    doc.user_id = uid;
    doc.member_id = req.user?.member_id || '';
    doc.full_name = full_name;
    ['gender', 'height', 'marital_status', 'education', 'occupation', 'annual_income', 'gotra', 'native_village', 'country', 'state', 'city', 'father_name', 'mother_name', 'siblings', 'contact_number', 'email', 'about', 'partner_preferences'].forEach((f) => {
      if (body[f] !== undefined) doc[f] = String(body[f] ?? '').trim();
    });
    if (body.dob !== undefined) {
      doc.dob = body.dob ? new Date(body.dob) : null;
      doc.age = body.age ? Number(body.age) : computeAgeFromDob(doc.dob);
    } else if (body.age) doc.age = Number(body.age);
    if (body.status !== undefined) doc.status = Number(body.status);
    if (!isEdit) doc.approval_status = 'pending';

    const photo = fileUrlFromReq(req, 'photo', existing?.photo || '');
    if (req.file || body.remove_photo === 'true' || body.photo !== undefined) doc.photo = photo;

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Biodata updated!' : 'Biodata submitted for admin approval!', { ...doc.toObject(), id: String(doc._id), photo: publicUrl(req, doc.photo || '') });
  } catch (error) {
    return apiResponse(res, 500, 'Error saving biodata', { error: error.message });
  }
};

const sendInterest = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const { to_profile_id, message } = req.body || {};
    if (!to_profile_id || !mongoose.isValidObjectId(to_profile_id)) return apiResponse(res, 400, 'Invalid target profile');

    const target = await MatrimonialProfile.findById(to_profile_id).lean();
    if (!target) return apiResponse(res, 404, 'Profile not found');

    const dup = await MatrimonialInterest.findOne({ from_user_id: uid, to_profile_id: target._id }).lean();
    if (dup) return apiResponse(res, 400, 'Interest already sent to this profile');

    const doc = await MatrimonialInterest.create({
      from_user_id: uid,
      from_name: currentUserName(req),
      to_user_id: target.user_id || null,
      to_profile_id: target._id,
      to_name: target.full_name,
      message: String(message || '').trim(),
      status: 'pending'
    });
    return apiResponse(res, 201, 'Interest sent successfully!', { ...doc.toObject(), id: String(doc._id) });
  } catch (error) {
    return apiResponse(res, 500, 'Error sending interest', { error: error.message });
  }
};

const respondInterest = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid interest ID');
    const doc = await MatrimonialInterest.findById(id);
    if (!doc) return apiResponse(res, 404, 'Interest not found');
    if (String(doc.to_user_id || '') !== currentUserId(req)) return apiResponse(res, 403, 'Not authorized');

    doc.status = req.body.status === 'accepted' ? 'accepted' : 'rejected';
    await doc.save();
    return apiResponse(res, 200, `Interest ${doc.status}`, { ...doc.toObject(), id: String(doc._id) });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating interest', { error: error.message });
  }
};

// ============ 6. COMMUNITY ============
const getCommunityFeed = async (req, res) => {
  try {
    const uid = currentUserId(req);
    await deactivateExpiredPolls();
    const now = new Date();
    const [newsEvents, myRsvps, allRsvps, posts, polls, notifications, albums, myRequests] = await Promise.all([
      NewsEvent.find({ status: 1 }).sort({ date: -1, _id: -1 }).limit(50).lean(),
      MemberEventRsvp.find({ user_id: uid }).lean(),
      MemberEventRsvp.aggregate([{ $match: { status: 'going' } }, { $group: { _id: '$event_id', count: { $sum: '$guests_count' } } }]),
      MemberCommunityPost.find({ author_id: uid }).sort({ createdAt: -1 }).limit(50).lean(),
      MemberPoll.find({
        $and: [
          { $or: [{ start_at: null }, { start_at: { $exists: false } }, { start_at: { $lte: now } }] },
          {
            $or: [
              { status: 1 },
              { end_at: { $ne: null, $lte: now } }
            ]
          }
        ]
      }).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.find({
        delivery_status: 'sent',
        $or: [{ audience: { $in: ['all_members', 'approved_members'] } }, ...(mongoose.isValidObjectId(uid) ? [{ target_user_id: uid }] : [])]
      }).sort({ sent_at: -1, createdAt: -1 }).limit(30).lean(),
      ActivityPage.find({ status: 1 }).lean(),
      CommunityRequest.find({ user_id: uid }).sort({ createdAt: -1 }).limit(30).lean()
    ]);

    const rsvpCountMap = new Map(allRsvps.map((r) => [String(r._id), r.count]));
    const myRsvpMap = new Map(myRsvps.map((r) => [String(r.event_id), r]));

    return apiResponse(res, 200, 'Community data fetched', {
      newsEvents: newsEvents.map((n) => {
        const eid = n.id || String(n._id);
        return {
          id: eid,
          title: n.title,
          description: n.description || '',
          category: n.category || 'News',
          date: n.date || n.createdAt,
          location: n.location || '',
          image: publicUrl(req, n.image || ''),
          rsvp_count: rsvpCountMap.get(eid) || 0,
          my_rsvp: myRsvpMap.get(eid)?.status || ''
        };
      }),
      posts: posts.map((p) => ({ ...p, id: String(p._id), image: publicUrl(req, p.image || ''), liked_by_me: (p.likes || []).includes(uid), likes_count: (p.likes || []).length })),
      polls: polls.map((p) => {
        const endDate = p.end_at ? new Date(p.end_at) : null;
        const isExpired = Boolean(endDate && !isNaN(endDate.getTime()) && endDate.getTime() <= now.getTime());
        return {
          id: String(p._id),
          question: p.question,
          description: p.description || '',
          created_by_name: p.created_by_name || 'Admin',
          status: isExpired ? 0 : Number(p.status ?? 1),
          is_expired: isExpired,
          schedule_state: isExpired ? 'ended' : 'live',
          start_at: p.start_at ? new Date(p.start_at).toISOString() : null,
          end_at: endDate && !isNaN(endDate.getTime()) ? endDate.toISOString() : null,
          createdAt: p.createdAt || null,
          total_votes: (p.options || []).reduce((s, o) => s + (o.votes || []).length, 0),
          options: (p.options || []).map((o) => ({ id: String(o._id), text: o.text, votes_count: (o.votes || []).length, voted_by_me: (o.votes || []).includes(uid) }))
        };
      }),
      notifications: notifications.map((n) => ({ id: String(n._id), title: n.title, message: n.message, category: n.category, sent_at: n.sent_at || n.createdAt })),
      albums: albums.map((a) => ({
        slug: a.slug,
        title: a.hero_title || a.title || a.slug,
        subtitle: a.hero_subtitle || '',
        items: (Array.isArray(a.items) ? a.items : []).map((it) => ({ ...it, image: publicUrl(req, it.image || it.url || '') }))
      })),
      myRequests: myRequests.map((r) => ({ ...r, id: String(r._id) }))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error loading community feed', { error: error.message });
  }
};

const rsvpEvent = async (req, res) => {
  try {
    const { event_id, event_title, guests_count, status, notes } = req.body || {};
    if (!event_id) return apiResponse(res, 400, 'Event ID is required');
    const uid = currentUserId(req);

    const doc = await MemberEventRsvp.findOneAndUpdate(
      { event_id: String(event_id), user_id: uid },
      {
        $set: {
          event_title: String(event_title || '').trim(),
          user_name: currentUserName(req),
          phone: req.user?.number || '',
          guests_count: Math.max(1, Number(guests_count || 1)),
          status: ['going', 'interested', 'cancelled'].includes(status) ? status : 'going',
          notes: String(notes || '').trim()
        }
      },
      { upsert: true, new: true }
    );
    return apiResponse(res, 200, doc.status === 'going' ? 'Registered for event!' : 'RSVP updated', { ...doc.toObject(), id: String(doc._id) });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating RSVP', { error: error.message });
  }
};

const createPost = async (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) return apiResponse(res, 400, 'Title is required');

    const post_type = ['blog', 'discussion', 'achievement', 'birthday_wish', 'anniversary_wish'].includes(body.post_type)
      ? body.post_type
      : 'discussion';

    const doc = await MemberCommunityPost.create({
      author_id: currentUserId(req),
      author_name: currentUserName(req),
      post_type,
      title,
      content: String(body.content || '').trim(),
      target_member_name: String(body.target_member_name || '').trim(),
      image: fileUrlFromReq(req, 'image', '')
    });
    return apiResponse(res, 201, 'Posted successfully!', { ...doc.toObject(), id: String(doc._id), image: publicUrl(req, doc.image || '') });
  } catch (error) {
    return apiResponse(res, 500, 'Error creating post', { error: error.message });
  }
};

const toggleLikePost = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid post ID');
    const doc = await MemberCommunityPost.findById(id);
    if (!doc) return apiResponse(res, 404, 'Post not found');
    const uid = currentUserId(req);
    const hasLiked = doc.likes.includes(uid);
    doc.likes = hasLiked ? doc.likes.filter((x) => x !== uid) : [...doc.likes, uid];
    await doc.save();
    return apiResponse(res, 200, hasLiked ? 'Unliked' : 'Liked', { likes_count: doc.likes.length, liked_by_me: !hasLiked });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating like', { error: error.message });
  }
};

const commentPost = async (req, res) => {
  try {
    const { id } = req.params;
    const text = String(req.body.text || '').trim();
    if (!mongoose.isValidObjectId(id) || !text) return apiResponse(res, 400, 'Comment text is required');
    const doc = await MemberCommunityPost.findById(id);
    if (!doc) return apiResponse(res, 404, 'Post not found');
    doc.comments.push({ user_id: currentUserId(req), user_name: currentUserName(req), text, createdAt: new Date() });
    await doc.save();
    return apiResponse(res, 201, 'Comment added', { comments: doc.comments });
  } catch (error) {
    return apiResponse(res, 500, 'Error adding comment', { error: error.message });
  }
};

const createPoll = async (req, res) => {
  return apiResponse(res, 403, 'Only admins can create polls.');
};

const votePoll = async (req, res) => {
  try {
    const { id } = req.params;
    const { option_id } = req.body || {};
    if (!mongoose.isValidObjectId(id) || !option_id) return apiResponse(res, 400, 'Invalid poll vote');
    const doc = await MemberPoll.findById(id);
    if (!doc) return apiResponse(res, 404, 'Poll not found');
    if (doc.start_at && new Date(doc.start_at).getTime() > Date.now()) {
      return apiResponse(res, 400, 'This poll has not started yet.');
    }
    if (doc.end_at && new Date(doc.end_at).getTime() <= Date.now()) {
      if (Number(doc.status ?? 1) === 1) {
        doc.status = 0;
        await doc.save();
      }
      return apiResponse(res, 400, 'This poll has ended and is no longer accepting votes.');
    }
    if (Number(doc.status ?? 1) !== 1) return apiResponse(res, 404, 'Poll not found or inactive');
    const uid = currentUserId(req);
    doc.options.forEach((opt) => {
      opt.votes = (opt.votes || []).filter((v) => v !== uid);
      if (String(opt._id) === String(option_id)) opt.votes.push(uid);
    });
    await doc.save();
    return apiResponse(res, 200, 'Vote recorded!');
  } catch (error) {
    return apiResponse(res, 500, 'Error voting', { error: error.message });
  }
};

const submitMemberRequest = async (req, res) => {
  try {
    const body = req.body || {};
    const subject = String(body.subject || '').trim();
    if (!subject) return apiResponse(res, 400, 'Subject is required');

    const request_code = await nextSequentialCode(CommunityRequest, 'request_code', 'REQ', 1001);
    const doc = await CommunityRequest.create({
      request_code,
      user_id: currentUserId(req),
      requester_name: currentUserName(req),
      phone: String(body.phone || req.user?.number || '').trim(),
      email: req.user?.email || '',
      request_type: String(body.request_type || 'Help').trim(),
      priority: String(body.priority || 'Medium').trim(),
      subject,
      description: String(body.description || '').trim(),
      status: 'pending'
    });
    return apiResponse(res, 201, 'Request submitted successfully!', { ...doc.toObject(), id: String(doc._id) });
  } catch (error) {
    return apiResponse(res, 500, 'Error submitting request', { error: error.message });
  }
};

const deactivateExpiredJobs = async () => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  await JobListing.updateMany(
    { status: 1, last_date: { $ne: null, $lt: startOfToday } },
    { $set: { status: 0 } }
  );
};

// ============ 7. BUSINESS & CAREER ============
const getBusinessCareer = async (req, res) => {
  try {
    const uid = currentUserId(req);
    await deactivateExpiredJobs();
    const [businesses, jobs, banners, myApplications] = await Promise.all([
      BusinessListing.find({ status: 1 }).sort({ createdAt: -1 }).limit(200).lean(),
      JobListing.find({ status: 1 }).sort({ createdAt: -1 }).limit(200).lean(),
      Banner.find({ status: 1 }).sort({ order: 1, _id: -1 }).limit(5).lean(),
      MemberJobApplication.find({ applicant_id: uid }).sort({ createdAt: -1 }).lean()
    ]);

    return apiResponse(res, 200, 'Business & career fetched', {
      businesses: businesses.map((b) => ({
        ...b,
        id: String(b._id),
        logo: publicUrl(req, b.logo || ''),
        is_mine: Boolean(uid && String(b.owner_id || '') === uid)
      })),
      jobs: jobs.map((j) => ({
        ...j,
        id: String(j._id),
        is_mine: Boolean(uid && String(j.posted_by_id || '') === uid)
      })),
      banners: banners.map((b) => ({ id: String(b._id), title: b.title || '', subtitle: b.subtitle || '', image: publicUrl(req, b.image || ''), link: b.link || '' })),
      myApplications: myApplications.map((a) => ({ ...a, id: String(a._id) }))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error loading business & career', { error: error.message });
  }
};

const addMyBusiness = async (req, res) => {
  try {
    const body = req.body || {};
    const business_name = String(body.business_name || '').trim();
    if (!business_name) return apiResponse(res, 400, 'Business name is required');

    const business_code = await nextSequentialCode(BusinessListing, 'business_code', 'BIZ', 1001);
    const doc = await BusinessListing.create({
      business_code,
      owner_id: currentUserId(req),
      owner_name: String(body.owner_name || currentUserName(req)).trim(),
      business_name,
      category: String(body.category || 'Services').trim(),
      description: String(body.description || '').trim(),
      phone: String(body.phone || req.user?.number || '').trim(),
      email: String(body.email || req.user?.email || '').trim(),
      website: String(body.website || '').trim(),
      address: String(body.address || '').trim(),
      country: String(body.country || '').trim(),
      state: String(body.state || '').trim(),
      city: String(body.city || '').trim(),
      logo: fileUrlFromReq(req, 'logo', ''),
      approval_status: 'approved',
      status: 1
    });
    return apiResponse(res, 201, 'Business listing added!', { ...doc.toObject(), id: String(doc._id), logo: publicUrl(req, doc.logo || '') });
  } catch (error) {
    return apiResponse(res, 500, 'Error adding business', { error: error.message });
  }
};

const updateMyBusiness = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid business ID');
    const doc = await BusinessListing.findById(id);
    if (!doc) return apiResponse(res, 404, 'Business not found');
    if (String(doc.owner_id || '') !== currentUserId(req)) {
      return apiResponse(res, 403, 'You can only edit your own business listing');
    }

    const body = req.body || {};
    const business_name = body.business_name !== undefined ? String(body.business_name || '').trim() : doc.business_name;
    if (!business_name) return apiResponse(res, 400, 'Business name is required');
    doc.business_name = business_name;

    ['category', 'description', 'phone', 'email', 'website', 'address', 'country', 'state', 'city'].forEach((field) => {
      if (body[field] !== undefined) doc[field] = String(body[field] ?? '').trim();
    });

    if (req.file || body.remove_logo === 'true') {
      doc.logo = fileUrlFromReq(req, 'logo', doc.logo || '');
    }

    await doc.save();
    return apiResponse(res, 200, 'Business updated successfully!', {
      ...doc.toObject(),
      id: String(doc._id),
      logo: publicUrl(req, doc.logo || ''),
      is_mine: true
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating business', { error: error.message });
  }
};

const deleteMyBusiness = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid business ID');
    const doc = await BusinessListing.findById(id);
    if (!doc) return apiResponse(res, 404, 'Business not found');
    if (String(doc.owner_id || '') !== currentUserId(req)) {
      return apiResponse(res, 403, 'You can only delete your own business listing');
    }

    await BusinessListing.findByIdAndDelete(id);
    return apiResponse(res, 200, 'Business deleted successfully!');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting business', { error: error.message });
  }
};

const addMyJob = async (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const company_name = String(body.company_name || '').trim();
    if (!title || !company_name) return apiResponse(res, 400, 'Job title and company name are required');

    const job_code = await nextSequentialCode(JobListing, 'job_code', 'JOB', 1001);
    const doc = await JobListing.create({
      job_code,
      posted_by_id: currentUserId(req),
      posted_by_name: currentUserName(req),
      title,
      company_name,
      job_type: String(body.job_type || 'Full Time').trim(),
      experience: String(body.experience || '').trim(),
      salary_range: String(body.salary_range || '').trim(),
      qualification: String(body.qualification || '').trim(),
      location: String(body.location || '').trim(),
      skills: String(body.skills || '').trim(),
      description: String(body.description || '').trim(),
      contact_phone: String(body.contact_phone || req.user?.number || '').trim(),
      contact_email: String(body.contact_email || req.user?.email || '').trim(),
      apply_link: String(body.apply_link || '').trim(),
      last_date: body.last_date ? new Date(body.last_date) : null,
      approval_status: 'approved',
      status: (() => {
        if (!body.last_date) return 1;
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        return new Date(body.last_date) < startOfToday ? 0 : 1;
      })()
    });
    return apiResponse(res, 201, 'Job posted successfully!', { ...doc.toObject(), id: String(doc._id), is_mine: true });
  } catch (error) {
    return apiResponse(res, 500, 'Error posting job', { error: error.message });
  }
};

const updateMyJob = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid job ID');
    const doc = await JobListing.findById(id);
    if (!doc) return apiResponse(res, 404, 'Job not found');
    if (String(doc.posted_by_id || '') !== currentUserId(req)) {
      return apiResponse(res, 403, 'You can only edit your own job listing');
    }

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title || '').trim() : doc.title;
    const company_name = body.company_name !== undefined ? String(body.company_name || '').trim() : doc.company_name;
    if (!title || !company_name) return apiResponse(res, 400, 'Job title and company name are required');
    doc.title = title;
    doc.company_name = company_name;

    ['job_type', 'experience', 'salary_range', 'qualification', 'location', 'skills', 'description', 'contact_phone', 'contact_email', 'apply_link'].forEach((field) => {
      if (body[field] !== undefined) doc[field] = String(body[field] ?? '').trim();
    });
    if (body.last_date !== undefined) {
      doc.last_date = body.last_date ? new Date(body.last_date) : null;
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      if (doc.last_date && doc.last_date < startOfToday) {
        doc.status = 0;
      } else if (doc.status === 0) {
        doc.status = 1;
      }
    }

    await doc.save();
    return apiResponse(res, 200, 'Job updated successfully!', { ...doc.toObject(), id: String(doc._id), is_mine: true });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating job', { error: error.message });
  }
};

const deleteMyJob = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid job ID');
    const doc = await JobListing.findById(id);
    if (!doc) return apiResponse(res, 404, 'Job not found');
    if (String(doc.posted_by_id || '') !== currentUserId(req)) {
      return apiResponse(res, 403, 'You can only delete your own job listing');
    }

    await JobListing.findByIdAndDelete(id);
    return apiResponse(res, 200, 'Job deleted successfully!');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting job', { error: error.message });
  }
};

const applyForJob = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid job ID');
    const job = await JobListing.findById(id).lean();
    if (!job) return apiResponse(res, 404, 'Job not found');
    const uid = currentUserId(req);

    const dup = await MemberJobApplication.findOne({ job_id: job._id, applicant_id: uid }).lean();
    if (dup) return apiResponse(res, 400, 'You have already applied for this job');

    const resumeUrl = fileUrlFromReq(req, 'resume', String(req.body.resume_url || '').trim());
    const doc = await MemberJobApplication.create({
      job_id: job._id,
      job_title: job.title,
      company_name: job.company_name,
      applicant_id: uid,
      applicant_name: currentUserName(req),
      email: String(req.body.email || req.user?.email || '').trim(),
      phone: String(req.body.phone || req.user?.number || '').trim(),
      resume_url: resumeUrl,
      cover_note: String(req.body.cover_note || '').trim(),
      status: 'submitted'
    });
    return apiResponse(res, 201, 'Application submitted successfully!', { ...doc.toObject(), id: String(doc._id) });
  } catch (error) {
    return apiResponse(res, 500, 'Error submitting application', { error: error.message });
  }
};

// ============ 8. COMMITTEE, DONORS & FACILITIES ============
const getCommitteeDonorsFacilities = async (req, res) => {
  try {
    const uid = currentUserId(req);
    const [committee, donors, venues] = await Promise.all([
      ManagementMember.find({ status: 1 }).sort({ category: 1, order: 1, name: 1 }).lean(),
      Donor.find({ status: 1 }).sort({ donation_date: -1, createdAt: -1 }).limit(300).lean(),
      WadiPlace.find({ status: 1 }).sort({ order: 1, name: 1 }).lean()
    ]);

    return apiResponse(res, 200, 'Committee, donors & venues fetched', {
      committee: committee.map((m) => ({ id: String(m._id), category: m.category, name: m.name, designation: m.designation || '', image: publicUrl(req, m.image || '') })),
      donors: donors.map((d) => ({
        id: String(d._id),
        user_id: d.user_id ? String(d.user_id) : '',
        receipt_no: d.receipt_no || '',
        donor_name: d.donor_name || '',
        city: d.city || '',
        amount: Number(d.amount || 0),
        donation_type: d.donation_type || '',
        purpose: d.purpose || '',
        donation_date: d.donation_date || d.createdAt,
        image: publicUrl(req, d.image || ''),
        is_mine: Boolean(uid && String(d.user_id || '') === uid)
      })),
      venues: venues.map((v) => ({ id: String(v._id), name: v.name, description: v.description || '', capacity: v.capacity || '' }))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error loading data', { error: error.message });
  }
};

const submitDonationRequest = async (req, res) => {
  try {
    const body = req.body || {};
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return apiResponse(res, 400, 'Valid donation amount is required');

    const receipt_no = await nextSequentialCode(Donor, 'receipt_no', 'DON', 1001);
    const doc = await Donor.create({
      receipt_no,
      user_id: currentUserId(req),
      donor_name: String(body.donor_name || currentUserName(req)).trim(),
      phone: String(body.phone || req.user?.number || '').trim(),
      city: String(body.city || req.user?.city || '').trim(),
      amount,
      donation_type: String(body.donation_type || 'UPI').trim(),
      purpose: String(body.purpose || 'General Fund').trim(),
      reference_no: String(body.reference_no || '').trim(),
      notes: String(body.notes || '').trim(),
      image: fileUrlFromReq(req, 'image', ''),
      payment_status: 'pending',
      status: 1
    });
    return apiResponse(res, 201, 'Donation request submitted! Admin will verify it shortly.', { id: String(doc._id), receipt_no });
  } catch (error) {
    return apiResponse(res, 500, 'Error submitting donation request', { error: error.message });
  }
};

module.exports = {
  getOverview,
  getMyProfile,
  updateMyProfile,
  getDirectory,
  addMyMember,
  updateMyMember,
  deleteMyMember,
  getMyFamily,
  sendFamilyRequest,
  respondFamilyRequest,
  getMatrimonialData,
  saveMyBiodata,
  sendInterest,
  respondInterest,
  getCommunityFeed,
  rsvpEvent,
  createPost,
  toggleLikePost,
  commentPost,
  createPoll,
  votePoll,
  submitMemberRequest,
  getBusinessCareer,
  addMyBusiness,
  updateMyBusiness,
  deleteMyBusiness,
  addMyJob,
  updateMyJob,
  deleteMyJob,
  applyForJob,
  getCommitteeDonorsFacilities,
  submitDonationRequest
};
