const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const { getDonors, saveDonor, deleteDonor } = require('../controllers/donorController');

router.get('/', protect, requirePermission('donors-requests.list'), getDonors);
router.post('/', protect, requirePermission('donors-requests.add'), parseForm, saveDonor);
router.put('/:id', protect, requirePermission('donors-requests.edit'), parseForm, saveDonor);
router.delete('/:id', protect, requirePermission('donors-requests.delete'), deleteDonor);

module.exports = router;
