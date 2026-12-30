const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/userModels');
const CommitteeMember = require('../models/committeeMemberModel');
const Role = require('../models/roleModel');
const { ALL_PERMISSION_KEYS } = require('../config/permissions');
const { JWT_SECRET } = require('../config/authConfig');

const isInvalidTokenValue = (token) => {
  if (!token) return true;
  const normalized = token.trim().toLowerCase();
  return [
    'bearer',
    'null',
    'undefined',
    '{{token}}',
    '{{toakn}}',
    '{{admin-toakn}}'
  ].includes(normalized);
};

const getTokenFromRequest = (req) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  const tokenHeader = req.headers.token || req.headers['x-auth-token'] || req.headers['x-access-token'];
  const headerValue = authHeader || tokenHeader;

  if (!headerValue || typeof headerValue !== 'string') return null;

  const trimmedHeader = headerValue.trim();
  const bearerMatch = trimmedHeader.match(/^Bearer\s+(.+)$/i);
  const token = (bearerMatch ? bearerMatch[1] : trimmedHeader).trim();

  return isInvalidTokenValue(token) ? null : token;
};

const findUserFromToken = async (decoded) => {
  const conn = mongoose.connection;
  if (!conn) return null;

  const UserModel = conn.models.User || conn.model('User', User.schema);
  const CMModel = conn.models.CommitteeMember || conn.model('CommitteeMember', CommitteeMember.schema);
  // Ensure Role model is registered for populate
  if (!conn.models.Role) conn.model('Role', Role.schema);

  const userId = decoded.id || decoded._id || decoded.userId;

  if (userId && mongoose.isValidObjectId(userId)) {
    const user = await UserModel.findById(userId).select('-password').populate('role_id');
    if (user) return user.toObject();

    const cm = await CMModel.findById(userId).select('-password').populate('role_id');
    if (cm) {
      const obj = cm.toObject();
      obj.is_committee = true;
      return obj;
    }
  }

  if (userId) {
    const user = await UserModel.findOne({ member_id: String(userId) }).select('-password').populate('role_id');
    if (user) return user.toObject();
  }

  return null;
};

const protect = async (req, res, next) => {
  const token = getTokenFromRequest(req);

  if (!token) {
    return res.status(401).json({
      status: 401,
      message: 'Unauthorized: Token missing',
      data: []
    });
  }

  if (token.split('.').length !== 3) {
    return res.status(401).json({
      status: 401,
      message: 'Unauthorized: Invalid or expired token',
      data: []
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = await findUserFromToken(decoded);

    if (!req.user) {
      return res.status(401).json({
        status: 401,
        message: 'Unauthorized: Invalid or expired token',
        data: []
      });
    }

    if (req.user.status !== undefined && req.user.status !== null && Number(req.user.status) !== 1) {
      return res.status(401).json({
        status: 401,
        message: 'Unauthorized: Your account is inactive.',
        data: []
      });
    }

    if (req.user.role_id && req.user.role_id.status === 0) {
      return res.status(401).json({
        status: 401,
        message: 'Unauthorized: Your role has been deactivated.',
        data: []
      });
    }

    return next();
  } catch (error) {
    return res.status(401).json({
      status: 401,
      message: 'Unauthorized: Invalid or expired token',
      data: []
    });
  }
};

const isSuperAdminUser = (user = {}) => {
  if (user.role === 'superadmin' || user.is_super_admin === true) {
    return true;
  }

  // If a role is assigned to the user, strictly enforce that role's permissions
  if (user.role_id) {
    return false;
  }

  return Boolean(
    user.committee_role === 'President' ||
    user.committee_role === 'Admin' ||
    user.is_committee === true
  );
};

const getRolePermissions = (user = {}) => {
  if (isSuperAdminUser(user)) {
    return ALL_PERMISSION_KEYS;
  }

  const assignedRole = user.role_id;
  if (assignedRole && typeof assignedRole === 'object' && Number(assignedRole.status ?? 1) === 1) {
    return Array.isArray(assignedRole.permissions) ? assignedRole.permissions : [];
  }

  return [];
};

const legacyPermissionFor = (permission) => {
  const legacyMap = {
    'navbar.': 'navbar.manage',
    'about-us.': 'about-us.manage',
    'management.': 'management.manage',
    'banners.': 'banners.manage',
    'activities.': 'activities.manage',
    'news-events.': 'news-events.manage',
    'settings.': 'settings.manage',
    'dashboard.view': 'dashboard.view'
  };

  return Object.entries(legacyMap).find(([prefix]) => permission.startsWith(prefix))?.[1] || permission;
};

const requirePermission = (permission) => async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: 401,
      message: 'Unauthorized: User not authenticated',
      data: []
    });
  }

  const permissions = getRolePermissions(req.user);
  const resolvedPermission = typeof permission === 'function' ? permission(req) : permission;
  const required = Array.isArray(resolvedPermission) ? resolvedPermission : [resolvedPermission];
  const accepted = required.flatMap((item) => [item, legacyPermissionFor(item)]);

  if (accepted.some((item) => permissions.includes(item))) {
    return next();
  }

  return res.status(403).json({
    status: 403,
    message: 'Forbidden: You do not have permission for this action',
    data: []
  });
};

module.exports = { getRolePermissions, isSuperAdminUser, protect, getTokenFromRequest, requirePermission };
