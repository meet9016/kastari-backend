const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const {
  getPermissionsConfig,
  getRoles,
  saveRole,
  deleteRole,
  getAdminUsers,
  updateAdminUser,
  deleteAdminUser,
  getAppSettings,
  updateAppSettings
} = require('../controllers/roleController');

router.get('/permissions', protect, requirePermission('roles.list'), getPermissionsConfig);
router.get('/admin-users', protect, requirePermission('roles.list'), getAdminUsers);
router.put('/admin-users/:id', protect, requirePermission('roles.edit'), parseForm, updateAdminUser);
router.delete('/admin-users/:id', protect, requirePermission('roles.delete'), deleteAdminUser);
router.get('/app-settings', protect, requirePermission('roles.list'), getAppSettings);
router.put('/app-settings', protect, requirePermission('roles.edit'), parseForm, updateAppSettings);

router.get('/', protect, requirePermission('roles.list'), getRoles);
router.post('/', protect, requirePermission('roles.add'), parseForm, saveRole);
router.put('/:id', protect, requirePermission('roles.edit'), parseForm, saveRole);
router.delete('/:id', protect, requirePermission('roles.delete'), deleteRole);

module.exports = router;
