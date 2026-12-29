const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { postUpload } = require('../middleware/upload');
const {
  getMembers,
  getMemberById,
  saveMember,
  deleteMember,
  getPageConfig,
  savePageConfig
} = require('../controllers/managementController');

const router = express.Router();

// Page config routes MUST come before /:id
router.get('/pages/:category', getPageConfig);
router.put('/pages/:category', protect, requirePermission('management.edit'), savePageConfig);
router.post('/pages/:category', protect, requirePermission('management.edit'), savePageConfig);

// Members CRUD
router.get('/', getMembers);
router.get('/:id', getMemberById);
router.post('/', protect, requirePermission('management.add'), postUpload, saveMember);
router.put('/:id', protect, requirePermission('management.edit'), postUpload, saveMember);
router.delete('/:id', protect, requirePermission('management.delete'), deleteMember);

module.exports = router;
