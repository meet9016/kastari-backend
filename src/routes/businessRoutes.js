const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const { getBusinesses, saveBusiness, updateBusinessApproval, deleteBusiness } = require('../controllers/businessController');

router.get('/', protect, requirePermission('business-jobs.list'), getBusinesses);
router.post('/', protect, requirePermission('business-jobs.add'), parseForm, saveBusiness);
router.put('/:id', protect, requirePermission('business-jobs.edit'), parseForm, saveBusiness);
router.patch('/:id/approval', protect, requirePermission('business-jobs.edit'), parseForm, updateBusinessApproval);
router.delete('/:id', protect, requirePermission('business-jobs.delete'), deleteBusiness);

module.exports = router;
