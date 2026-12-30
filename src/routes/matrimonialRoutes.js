const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const { getProfiles, saveProfile, updateApproval, deleteProfile } = require('../controllers/matrimonialController');

router.get('/', protect, requirePermission('family-matrimonial.list'), getProfiles);
router.post('/', protect, requirePermission('family-matrimonial.add'), parseForm, saveProfile);
router.put('/:id', protect, requirePermission('family-matrimonial.edit'), parseForm, saveProfile);
router.patch('/:id/approval', protect, requirePermission('family-matrimonial.edit'), parseForm, updateApproval);
router.delete('/:id', protect, requirePermission('family-matrimonial.delete'), deleteProfile);

module.exports = router;
