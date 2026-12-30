const mongoose = require('mongoose');
const Role = require('../models/roleModel');
const User = require('../models/userModels');
const CommitteeMember = require('../models/committeeMemberModel');
const Config = require('../models/configModel');
const { ACTIONS, PERMISSIONS, PERMISSION_MODULES, ALL_PERMISSION_KEYS } = require('../config/permissions');
const { apiResponse, fullName } = require('../utils/apiResponse');

const formatRole = (r = {}) => ({
  id: String(r._id || r.id || ''),
  name: r.name || '',
  description: r.description || '',
  role_type: r.role_type || 'general',
  is_trust_role: Boolean(r.is_trust_role),
  permissions: Array.isArray(r.permissions) ? r.permissions : [],
  permission_count: Array.isArray(r.permissions) ? r.permissions.length : 0,
  status: Number(r.status ?? 1),
  createdAt: r.createdAt || null
});

const getPermissionsConfig = async (req, res) => {
  return apiResponse(res, 200, 'Permissions config retrieved', {
    actions: ACTIONS,
    modules: PERMISSION_MODULES,
    permissions: PERMISSIONS
  });
};

const getRoles = async (req, res) => {
  try {
    const roles = await Role.find().sort({ createdAt: -1, _id: -1 }).lean();
    return apiResponse(res, 200, 'Roles fetched successfully', roles.map(formatRole));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching roles', { error: error.message });
  }
};

const saveRole = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid role ID');
    const existing = isEdit ? await Role.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Role not found');

    const body = req.body || {};
    const name = body.name !== undefined ? String(body.name).trim() : (existing?.name || '');
    if (!name) return apiResponse(res, 400, 'Role name is required');

    const duplicate = await Role.findOne({
      name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      ...(existing ? { _id: { $ne: existing._id } } : {})
    }).lean();
    if (duplicate) return apiResponse(res, 400, 'A role with this name already exists');

    let permissions = existing?.permissions || [];
    if (body.permissions !== undefined) {
      const rawPerms = Array.isArray(body.permissions)
        ? body.permissions
        : String(body.permissions || '').split(',').map((p) => p.trim()).filter(Boolean);
      permissions = [...new Set(rawPerms.filter((p) => ALL_PERMISSION_KEYS.includes(p)))];
    }

    const doc = existing || new Role();
    doc.name = name;
    if (body.description !== undefined) doc.description = String(body.description || '').trim();
    if (body.role_type !== undefined) doc.role_type = body.role_type === 'trust' ? 'trust' : 'general';
    doc.is_trust_role = doc.role_type === 'trust';
    doc.permissions = permissions;
    if (body.status !== undefined) doc.status = Number(body.status);

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Role updated successfully' : 'Role created successfully', formatRole(doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving role', { error: error.message });
  }
};

const deleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid role ID');
    const deleted = await Role.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Role not found');
    await User.updateMany({ role_id: deleted._id }, { $set: { role_id: null } });
    await CommitteeMember.updateMany({ role_id: deleted._id }, { $set: { role_id: null } });
    return apiResponse(res, 200, 'Role deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting role', { error: error.message });
  }
};

const getAdminUsers = async (req, res) => {
  try {
    const [users, committee] = await Promise.all([
      User.find({ is_committee: true }).select('-password').populate('role_id', 'name status').lean(),
      CommitteeMember.find().select('-password').populate('role_id', 'name status').lean()
    ]);

    const mappedUsers = users.map((u) => ({
      id: String(u._id),
      source: 'user',
      name: fullName(u) || u.first_name || '',
      email: u.email || '',
      number: u.number || '',
      designation: u.committee_role || 'Admin',
      role_id: u.role_id ? String(u.role_id._id) : '',
      role_name: u.role_id?.name || 'Full Admin',
      status: Number(u.status ?? 1),
      createdAt: u.createdAt || null
    }));

    const mappedCommittee = committee.map((c) => ({
      id: String(c._id),
      source: 'committee',
      name: `${c.first_name || ''} ${c.last_name || ''}`.trim(),
      email: c.email || '',
      number: c.number || '',
      designation: c.designation || 'Committee Admin',
      role_id: c.role_id ? String(c.role_id._id) : '',
      role_name: c.role_id?.name || 'Full Admin',
      status: Number(c.status ?? 1),
      createdAt: c.createdAt || null
    }));

    return apiResponse(res, 200, 'Admin users fetched successfully', [...mappedUsers, ...mappedCommittee]);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching admin users', { error: error.message });
  }
};

const updateAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid user ID');
    const body = req.body || {};

    let record = await User.findById(id);
    let isCM = false;
    if (!record) {
      record = await CommitteeMember.findById(id);
      isCM = true;
    }
    if (!record) return apiResponse(res, 404, 'Admin user not found');

    if (body.role_id !== undefined) {
      record.role_id = body.role_id && mongoose.isValidObjectId(body.role_id) ? body.role_id : null;
    }
    if (body.designation !== undefined) {
      if (isCM) record.designation = String(body.designation).trim();
      else record.committee_role = String(body.designation).trim();
    }
    if (body.status !== undefined) record.status = Number(body.status);
    if (body.password && String(body.password).trim().length >= 5) {
      if (isCM) {
        const bcrypt = require('bcryptjs');
        const salt = await bcrypt.genSalt(10);
        record.password = await bcrypt.hash(String(body.password).trim(), salt);
      } else {
        record.password = String(body.password).trim();
      }
    }

    await record.save();
    return apiResponse(res, 200, 'Admin user updated successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error updating admin user', { error: error.message });
  }
};

const deleteAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid user ID');
    const user = await User.findById(id);
    if (user) {
      user.is_committee = false;
      user.role_id = null;
      await user.save();
      return apiResponse(res, 200, 'Admin access removed from user');
    }
    const cm = await CommitteeMember.findByIdAndDelete(id);
    if (!cm) return apiResponse(res, 404, 'Admin user not found');
    return apiResponse(res, 200, 'Admin user deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error removing admin user', { error: error.message });
  }
};

const DEFAULT_APP_SETTINGS = {
  allow_public_registration: true,
  require_registration_approval: true,
  enable_matrimonial: true,
  enable_business_directory: true,
  enable_job_portal: true,
  enable_donations: true,
  enable_community_requests: true,
  maintenance_mode: false,
  maintenance_message: 'We are currently performing scheduled maintenance. Please check back soon.',
  app_version: '1.0.0',
  support_email: 'info@kshatriyasamaaj.org',
  support_phone: '+91 261 2325686'
};

const getAppSettings = async (req, res) => {
  try {
    let config = await Config.findOne().lean();
    if (!config) {
      config = await Config.create({ name: 'Shri Surat Kshatriya Samaj Trust' });
      config = config.toObject();
    }

    const result = {};
    Object.keys(DEFAULT_APP_SETTINGS).forEach((k) => {
      result[k] = config[k] !== undefined ? config[k] : DEFAULT_APP_SETTINGS[k];
    });

    return apiResponse(res, 200, 'Application settings fetched', result);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching application settings', { error: error.message });
  }
};

const updateAppSettings = async (req, res) => {
  try {
    let config = await Config.findOne();
    if (!config) {
      config = new Config({ name: 'Shri Surat Kshatriya Samaj Trust' });
    }

    const updates = {};
    Object.keys(DEFAULT_APP_SETTINGS).forEach((k) => {
      if (req.body[k] !== undefined) {
        if (typeof DEFAULT_APP_SETTINGS[k] === 'boolean') {
          updates[k] = req.body[k] === true || req.body[k] === 'true';
        } else {
          updates[k] = String(req.body[k] ?? '').trim();
        }
      }
    });

    config.set(updates);
    await config.save();

    const result = {};
    Object.keys(DEFAULT_APP_SETTINGS).forEach((k) => {
      result[k] = config[k] !== undefined ? config[k] : DEFAULT_APP_SETTINGS[k];
    });

    return apiResponse(res, 200, 'Application settings updated successfully', result);
  } catch (error) {
    return apiResponse(res, 500, 'Error updating application settings', { error: error.message });
  }
};

module.exports = {
  getPermissionsConfig,
  getRoles,
  saveRole,
  deleteRole,
  getAdminUsers,
  updateAdminUser,
  deleteAdminUser,
  getAppSettings,
  updateAppSettings
};
