const User = require('../models/userModels');
const CommitteeMember = require('../models/committeeMemberModel');
const NavbarItem = require('../models/navbarModel');
const Banner = require('../models/bannerModel');
const Activity = require('../models/activityModel');
const NewsEvent = require('../models/newsEventModel');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { apiResponse, fullName, publicUrl } = require('../utils/apiResponse');
const { getRolePermissions, isSuperAdminUser } = require('../middleware/auth');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/authConfig');
const {
  imageFromRequest,
  requestData,
  recoveryKeyFromRequest,
  adminRecoveryQuery,
  resolveRecoveryRoleId
} = require('../utils/adminHelpers');

const createAdmin = async (req, res) => {
  try {
    const {
      first_name,
      middle_name,
      last_name,
      email,
      password,
      number,
      role_id,
      designation,
      status
    } = req.body;

    if (!first_name || !number) {
      return apiResponse(res, 400, 'First name and number are required');
    }
    if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return apiResponse(res, 400, 'Invalid email format');
    }

    if (email && email.trim()) {
      const existingEmail = await User.findOne({ email: email.trim().toLowerCase() });
      if (existingEmail) return apiResponse(res, 400, 'Email already exists');
    }

    const users = await User.find({ member_id: /^\d+$/ }).select('member_id');
    const highestId = users.reduce((max, u) => {
      const num = Number(u.member_id);
      return Number.isFinite(num) && num > max ? num : max;
    }, 0);

    const newUser = new User({
      member_id: String(highestId + 1),
      first_name,
      middle_name: middle_name || '',
      last_name: last_name || '',
      email: email ? email.trim().toLowerCase() : undefined,
      password: password || '123456',
      number: String(number).trim(),
      is_committee: true,
      committee_role: designation || 'Admin',
      role_id: role_id && mongoose.isValidObjectId(role_id) ? role_id : null,
      image: imageFromRequest(req),
      status: status !== undefined ? Number(status) : 1
    });

    await newUser.save();
    return apiResponse(res, 201, 'Admin created successfully', {
      id: newUser._id,
      email: newUser.email,
      name: fullName(newUser)
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error creating admin', { error: error.message });
  }
};

const getAdmins = async (req, res) => {
  try {
    const admins = await User.find({ is_committee: true }).select('-password').lean();
    return apiResponse(res, 200, 'Admins fetched successfully', admins.map((u) => ({
      ...u,
      id: String(u._id),
      image: publicUrl(req, u.image || '')
    })));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching admins', { error: error.message });
  }
};

const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password.trim()) {
      return apiResponse(res, 400, 'Email and password are required');
    }

    const emailQuery = email.trim().toLowerCase();

    const cm = await CommitteeMember.findOne({ email: emailQuery }).select('+password').populate('role_id');
    if (cm && cm.password) {
      const isMatch = await bcrypt.compare(password, cm.password);
      if (isMatch) {
        if (Number(cm.status ?? 1) !== 1) return apiResponse(res, 403, 'Access denied: Your account is inactive.');
        const cmObj = cm.toObject();
        cmObj.is_committee = true;
        const permissions = getRolePermissions(cmObj);
        const superAdmin = isSuperAdminUser(cmObj);
        const roleObj = cmObj.role_id && typeof cmObj.role_id === 'object' ? cmObj.role_id : null;
        const token = jwt.sign({ id: cm._id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
        return apiResponse(res, 200, 'Login successful', {
          token,
          user: {
            id: String(cm._id),
            name: `${cm.first_name} ${cm.last_name || ''}`.trim(),
            email: cm.email,
            role: superAdmin ? 'admin' : 'staff',
            role_id: roleObj ? String(roleObj._id || roleObj.id || '') : (cmObj.role_id ? String(cmObj.role_id) : null),
            role_name: roleObj?.name || '',
            committee_role: cmObj.designation || '',
            is_committee: true,
            is_super_admin: superAdmin,
            permissions
          }
        });
      }
    }

    const u = await User.findOne({ email: emailQuery }).populate('role_id');
    if (u && u.password) {
      const isMatch = await bcrypt.compare(password, u.password);
      if (isMatch) {
        if (Number(u.status ?? 1) !== 1) return apiResponse(res, 403, 'Access denied: Your account is inactive.');
        const uObj = u.toObject();
        const permissions = getRolePermissions(uObj);
        if (!u.is_committee && u.committee_role !== 'Self' && permissions.length === 0) {
          return apiResponse(res, 403, 'Access denied: Insufficient permissions');
        }
        const superAdmin = isSuperAdminUser(uObj);
        const roleObj = uObj.role_id && typeof uObj.role_id === 'object' ? uObj.role_id : null;
        const token = jwt.sign({ id: u._id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
        return apiResponse(res, 200, 'Login successful', {
          token,
          user: {
            id: u.id || String(u._id),
            name: fullName(u),
            email: u.email,
            role: superAdmin ? 'admin' : 'staff',
            role_id: roleObj ? String(roleObj._id || roleObj.id || '') : (uObj.role_id ? String(uObj.role_id) : null),
            role_name: roleObj?.name || '',
            committee_role: uObj.committee_role || '',
            is_committee: Boolean(u.is_committee),
            is_super_admin: superAdmin,
            permissions
          }
        });
      }
    }

    return apiResponse(res, 400, 'Invalid email or password');
  } catch (error) {
    return apiResponse(res, 500, 'Error in login', { error: error.message });
  }
};

const updateAdminRecovery = async (req, res) => {
  try {
    const configuredRecoveryKey = process.env.ADMIN_RECOVERY_KEY;
    if (!configuredRecoveryKey) return apiResponse(res, 503, 'Admin recovery is not configured');
    if (String(recoveryKeyFromRequest(req) || '') !== String(configuredRecoveryKey)) {
      return apiResponse(res, 403, 'Forbidden: Invalid recovery key');
    }

    const data = requestData(req);
    const query = adminRecoveryQuery(data);
    if (!query) return apiResponse(res, 400, 'Admin identifier is required');

    const user = await User.findOne(query);
    if (!user) return apiResponse(res, 404, 'Admin user not found');

    const nextRoleId = await resolveRecoveryRoleId(data);
    if (data.password) user.password = data.password;
    if (nextRoleId !== undefined) user.role_id = nextRoleId;
    if (data.status !== undefined) user.status = Number(data.status);

    await user.save();
    return apiResponse(res, 200, 'Admin updated successfully', { id: String(user._id), email: user.email || '' });
  } catch (error) {
    return apiResponse(res, error.status || 500, error.message || 'Error updating admin recovery details');
  }
};

const getStats = async (req, res) => {
  try {
    const memberExcludeSuperAdmin = {
      is_super_admin: { $ne: true },
      role: { $ne: 'superadmin' },
      email: { $ne: 'admin@gmail.com' }
    };
    const mainMemberFilter = {
      ...memberExcludeSuperAdmin,
      $or: [
        { parent_member_id: null },
        { parent_member_id: '' },
        { parent_member_id: { $exists: false } }
      ]
    };
    const subMemberFilter = {
      ...memberExcludeSuperAdmin,
      parent_member_id: { $nin: [null, ''], $exists: true }
    };

    const [
      navbarTotal,
      navbarActive,
      bannerTotal,
      bannerActive,
      activityTotal,
      activityActive,
      newsEventTotal,
      newsEventActive,
      mainMemberTotal,
      mainMemberActive,
      subMemberTotal,
      subMemberActive,
      recentBanners,
      recentActivities,
      recentNewsEvents
    ] = await Promise.all([
      NavbarItem.countDocuments(),
      NavbarItem.countDocuments({ status: 1 }),
      Banner.countDocuments(),
      Banner.countDocuments({ status: 1 }),
      Activity.countDocuments(),
      Activity.countDocuments({ status: 1 }),
      NewsEvent.countDocuments(),
      NewsEvent.countDocuments({ status: 1 }),
      User.countDocuments(mainMemberFilter),
      User.countDocuments({ ...mainMemberFilter, status: 1 }),
      User.countDocuments(subMemberFilter),
      User.countDocuments({ ...subMemberFilter, status: 1 }),
      Banner.find().sort({ order: 1, _id: -1 }).limit(5).lean(),
      Activity.find().sort({ order: 1, _id: -1 }).limit(5).lean(),
      NewsEvent.find().sort({ date: -1, _id: -1 }).limit(5).lean()
    ]);

    return apiResponse(res, 200, 'Dashboard statistics fetched successfully', {
      counts: {
        navbar: { total: navbarTotal, active: navbarActive },
        banners: { total: bannerTotal, active: bannerActive },
        activities: { total: activityTotal, active: activityActive },
        newsEvents: { total: newsEventTotal, active: newsEventActive },
        mainMembers: { total: mainMemberTotal, active: mainMemberActive },
        subMembers: { total: subMemberTotal, active: subMemberActive }
      },
      recent: {
        banners: recentBanners.map((b) => ({
          id: b.id || String(b._id),
          title: b.title || 'Untitled Banner',
          image: publicUrl(req, b.image || ''),
          status: Number(b.status ?? 1),
          createdAt: b.createdAt
        })),
        activities: recentActivities.map((a) => ({
          id: a.id || String(a._id),
          title: a.title,
          image: publicUrl(req, a.image || ''),
          status: Number(a.status ?? 1),
          createdAt: a.createdAt
        })),
        newsEvents: recentNewsEvents.map((n) => ({
          id: n.id || String(n._id),
          title: n.title,
          date: n.date || n.createdAt,
          category: n.category || 'News',
          image: publicUrl(req, n.image || ''),
          status: Number(n.status ?? 1)
        }))
      }
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error in getting stats', { error: error.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const { new_password, confirm_password } = req.body;
    if (!new_password) return apiResponse(res, 400, 'New password is required');
    if (confirm_password && new_password !== confirm_password) {
      return apiResponse(res, 400, 'Passwords do not match');
    }
    if (new_password.length < 5) {
      return apiResponse(res, 400, 'Password must be at least 5 characters');
    }

    const userId = req.user?._id || req.user?.id;
    if (!userId) return apiResponse(res, 401, 'Unauthorized: User not found in request');

    const user = await User.findById(userId);
    if (user) {
      user.password = new_password;
      await user.save();
      return apiResponse(res, 200, 'Password updated successfully');
    }

    const cm = await CommitteeMember.findById(userId);
    if (!cm) return apiResponse(res, 404, 'Admin user not found');
    cm.password = new_password;
    await cm.save();
    return apiResponse(res, 200, 'Password updated successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error updating password', { error: error.message });
  }
};

const updateAdminCredentials = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) return apiResponse(res, 401, 'Unauthorized: User not found in request');

    const { email, new_password, confirm_password } = req.body || {};
    const wantsEmailChange = email !== undefined && String(email).trim() !== '';
    const wantsPassChange = new_password !== undefined && String(new_password) !== '';

    if (!wantsEmailChange && !wantsPassChange) {
      return apiResponse(res, 400, 'Please provide a new email or password to update.');
    }

    const isSuper = Boolean(req.user?.is_super_admin === true || req.user?.role === 'superadmin');
    if (wantsEmailChange && !isSuper) {
      return apiResponse(res, 403, 'Only Super Admin can change the login email ID.');
    }

    let nextEmail = '';
    if (wantsEmailChange) {
      nextEmail = String(email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return apiResponse(res, 400, 'Please enter a valid email address.');
      }
      const existingUser = await User.findOne({ email: nextEmail, _id: { $ne: userId } }).select('_id').lean();
      const existingCm = await CommitteeMember.findOne({ email: nextEmail, _id: { $ne: userId } }).select('_id').lean();
      if (existingUser || existingCm) {
        return apiResponse(res, 400, 'This email address is already in use by another account.');
      }
    }

    if (wantsPassChange) {
      if (String(new_password).length < 5) {
        return apiResponse(res, 400, 'Password must be at least 5 characters.');
      }
      if (confirm_password !== undefined && String(new_password) !== String(confirm_password)) {
        return apiResponse(res, 400, 'Passwords do not match.');
      }
    }

    let target = await User.findById(userId);
    if (!target) target = await CommitteeMember.findById(userId);
    if (!target) return apiResponse(res, 404, 'Admin account not found.');

    if (wantsEmailChange) target.email = nextEmail;
    if (wantsPassChange) target.password = String(new_password);
    await target.save();

    return apiResponse(res, 200, 'Account credentials updated successfully!', {
      id: String(target._id),
      email: target.email || '',
      name: target.name || fullName(target) || `${target.first_name || ''} ${target.last_name || ''}`.trim()
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error updating account credentials', { error: error.message });
  }
};

module.exports = {
  createAdmin,
  getAdmins,
  loginAdmin,
  updateAdminRecovery,
  getStats,
  changePassword,
  updateAdminCredentials
};
