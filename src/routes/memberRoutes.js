const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const {
  getMembers,
  getMemberById,
  saveMember,
  updateRegistrationStatus,
  toggleMemberStatus,
  deleteMember,
  getFamilies
} = require('../controllers/memberController');

router.get('/families', protect, requirePermission('family-matrimonial.list'), getFamilies);
router.get('/', protect, requirePermission('members.list'), getMembers);
router.get('/:id', protect, requirePermission('members.list'), getMemberById);
router.post('/', protect, requirePermission('members.add'), parseForm, saveMember);
router.put('/:id', protect, requirePermission('members.edit'), parseForm, saveMember);
router.patch('/:id/registration-status', protect, requirePermission('members.edit'), parseForm, updateRegistrationStatus);
router.patch('/:id/status', protect, requirePermission('members.edit'), parseForm, toggleMemberStatus);
router.delete('/:id', protect, requirePermission('members.delete'), deleteMember);

module.exports = router;
