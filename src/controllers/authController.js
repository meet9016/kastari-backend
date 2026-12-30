const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/userModels');
const CommitteeMember = require('../models/committeeMemberModel');
const Config = require('../models/configModel');
const { apiResponse, fullName } = require('../utils/apiResponse');
const { getRolePermissions, isSuperAdminUser } = require('../middleware/auth');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/authConfig');
const { splitFullName } = require('../utils/adminHelpers');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const buildAuthUserPayload = (record, { isCommittee = false, permissions = [] } = {}) => {
  const name = fullName(record) || record.name || '';
  const roleObj = record.role_id && typeof record.role_id === 'object' ? record.role_id : null;
  const roleId = roleObj
    ? String(roleObj._id || roleObj.id || '')
    : (record.role_id ? String(record.role_id) : null);
  const roleName = roleObj?.name || '';
  const effectiveIsCommittee = Boolean(isCommittee || record.is_committee);
  const superAdmin = isSuperAdminUser({
    ...record,
    is_committee: effectiveIsCommittee
  });
  const canAccessAdmin = Boolean(
    superAdmin ||
    effectiveIsCommittee ||
    permissions.length > 0
  );

  return {
    id: record.id || String(record._id),
    member_id: record.member_id || '',
    name,
    full_name: name,
    email: record.email || '',
    mobile_number: record.number || '',
    role: superAdmin ? 'admin' : (canAccessAdmin ? 'staff' : 'user'),
    role_id: roleId,
    role_name: roleName,
    committee_role: record.committee_role || record.designation || '',
    is_committee: effectiveIsCommittee,
    is_super_admin: superAdmin,
    permissions
  };
};

const signAuthToken = (id) => jwt.sign({ id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

const getNextMemberId = async () => {
  const users = await User.find({ member_id: /^\d+$/ }).select('member_id').lean();
  const highestId = users.reduce((max, u) => {
    const num = Number(u.member_id);
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  return String(highestId + 1);
};

const register = async (req, res) => {
  try {
    const rawFullName = req.body.full_name ?? req.body.name ?? '';
    const rawEmail = req.body.email ?? '';
    const rawMobile = req.body.mobile_number ?? req.body.mobile ?? req.body.phone ?? req.body.number ?? '';
    const password = req.body.password ?? '';
    const confirmPassword = req.body.confirm_password ?? req.body.confirmPassword;

    const fullNameTrimmed = String(rawFullName).trim();
    const emailNormalized = String(rawEmail).trim().toLowerCase();
    const mobileNormalized = String(rawMobile).replace(/\s+/g, '').trim();

    if (!fullNameTrimmed) {
      return apiResponse(res, 400, 'Full name is required');
    }
    if (!emailNormalized || !EMAIL_REGEX.test(emailNormalized)) {
      return apiResponse(res, 400, 'Please enter a valid email address');
    }
    if (!mobileNormalized || !/^\+?\d{10,15}$/.test(mobileNormalized)) {
      return apiResponse(res, 400, 'Please enter a valid mobile number (10-15 digits)');
    }
    if (!password || String(password).length < 6) {
      return apiResponse(res, 400, 'Password must be at least 6 characters');
    }
    if (confirmPassword !== undefined && String(password) !== String(confirmPassword)) {
      return apiResponse(res, 400, 'Password and confirm password do not match');
    }

    const existingEmail = await User.findOne({ email: emailNormalized }).lean();
    if (existingEmail) {
      return apiResponse(res, 400, 'An account with this email already exists');
    }

    const existingCommittee = await CommitteeMember.findOne({ email: emailNormalized }).lean();
    if (existingCommittee) {
      return apiResponse(res, 400, 'An account with this email already exists');
    }

    const { first_name, middle_name, last_name } = splitFullName(fullNameTrimmed);
    const member_id = await getNextMemberId();

    const appConfig = await Config.findOne().select('require_registration_approval').lean();
    const requireApproval = appConfig ? appConfig.require_registration_approval !== false : true;

    const newUser = new User({
      member_id,
      first_name: first_name || fullNameTrimmed,
      middle_name,
      last_name,
      email: emailNormalized,
      number: mobileNormalized,
      password: String(password),
      is_committee: false,
      registration_step: 1,
      registration_status: requireApproval ? 'pending_review' : 'approved',
      status: requireApproval ? 0 : 1
    });

    await newUser.save();

    if (requireApproval) {
      return apiResponse(
        res,
        201,
        'Your registration request has been sent. Please wait for admin approval.',
        {
          pending_approval: true,
          registration_status: 'pending_review',
          user: {
            name: fullName(newUser),
            email: newUser.email,
            mobile_number: newUser.number
          }
        }
      );
    }

    const token = signAuthToken(newUser._id);
    const userPayload = buildAuthUserPayload(newUser.toObject(), {
      isCommittee: false,
      permissions: []
    });

    return apiResponse(res, 201, 'Registration successful', {
      token,
      user: userPayload
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error registering user', { error: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password.trim()) {
      return apiResponse(res, 400, 'Email address and password are required');
    }

    const emailQuery = email.trim().toLowerCase();

    const cm = await CommitteeMember.findOne({ email: emailQuery }).select('+password').populate('role_id');
    if (cm && cm.password) {
      const isMatch = await bcrypt.compare(password, cm.password);
      if (isMatch) {
        if (Number(cm.status ?? 1) !== 1) {
          return apiResponse(res, 403, 'Access denied: Your account is inactive.');
        }
        const permissions = getRolePermissions(cm);
        const token = signAuthToken(cm._id);
        return apiResponse(res, 200, 'Login successful', {
          token,
          user: buildAuthUserPayload(cm.toObject(), { isCommittee: true, permissions })
        });
      }
    }

    const user = await User.findOne({ email: emailQuery }).populate('role_id');
    if (user && user.password) {
      const isMatch = await bcrypt.compare(password, user.password);
      if (isMatch) {
        const isRegularUser = !user.is_committee && !user.is_super_admin && !user.role_id;
        if (isRegularUser && (user.registration_status === 'pending_review' || user.registration_status === 'in_progress')) {
          return apiResponse(
            res,
            403,
            'Your registration request has been sent. Please wait for admin approval.',
            {
              pending_approval: true,
              registration_status: user.registration_status
            }
          );
        }
        if (isRegularUser && user.registration_status === 'rejected') {
          const reason = user.rejection_reason ? ` Reason: ${user.rejection_reason}` : '';
          return apiResponse(
            res,
            403,
            `Your registration request was rejected by the admin.${reason}`,
            {
              pending_approval: false,
              registration_status: 'rejected',
              rejection_reason: user.rejection_reason || ''
            }
          );
        }
        if (isRegularUser && user.registration_status === 'needs_correction') {
          const remarks = user.correction_remarks ? ` Remarks: ${user.correction_remarks}` : '';
          return apiResponse(
            res,
            403,
            `Your registration request needs correction. Please contact the admin.${remarks}`,
            {
              pending_approval: false,
              registration_status: 'needs_correction',
              correction_remarks: user.correction_remarks || ''
            }
          );
        }
        if (Number(user.status ?? 1) !== 1) {
          return apiResponse(res, 403, 'Access denied: Your account is inactive.');
        }
        const permissions = getRolePermissions(user);
        const token = signAuthToken(user._id);
        return apiResponse(res, 200, 'Login successful', {
          token,
          user: buildAuthUserPayload(user.toObject(), {
            isCommittee: Boolean(user.is_committee),
            permissions
          })
        });
      }
    }

    return apiResponse(res, 400, 'Invalid email or password');
  } catch (error) {
    return apiResponse(res, 500, 'Error logging in', { error: error.message });
  }
};

const me = (req, res) => {
  const user = req.user;
  if (!user) {
    return apiResponse(res, 401, 'Unauthorized');
  }

  const permissions = getRolePermissions(user);
  const userData = buildAuthUserPayload(user, {
    isCommittee: Boolean(user.is_committee),
    permissions
  });

  return apiResponse(res, 200, 'Profile fetched', userData);
};

const forgotPassword = async (req, res) => {
  try {
    const emailNormalized = String(req.body.email || '').trim().toLowerCase();
    const mobileNormalized = String(req.body.mobile_number || req.body.number || '').replace(/\s+/g, '').trim();
    const newPassword = String(req.body.new_password || req.body.password || '');
    const confirmPassword = req.body.confirm_password;

    if (!emailNormalized || !EMAIL_REGEX.test(emailNormalized)) {
      return apiResponse(res, 400, 'Please enter a valid email address');
    }
    if (!mobileNormalized) {
      return apiResponse(res, 400, 'Registered mobile number is required');
    }
    if (!newPassword || newPassword.length < 6) {
      return apiResponse(res, 400, 'New password must be at least 6 characters');
    }
    if (confirmPassword !== undefined && newPassword !== String(confirmPassword)) {
      return apiResponse(res, 400, 'Passwords do not match');
    }

    const user = await User.findOne({ email: emailNormalized, number: mobileNormalized });
    if (!user) {
      return apiResponse(res, 404, 'No account found matching this email and mobile number');
    }

    user.password = newPassword;
    await user.save();

    return apiResponse(res, 200, 'Password reset successful. Please log in with your new password.');
  } catch (error) {
    return apiResponse(res, 500, 'Error resetting password', { error: error.message });
  }
};

module.exports = {
  register,
  login,
  me,
  forgotPassword
};
