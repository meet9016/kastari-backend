const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { getContactUs, saveContactUs } = require('../controllers/contactUsController');

const router = express.Router();

router.get('/', getContactUs);
router.put('/', protect, requirePermission('settings.edit'), saveContactUs);
router.post('/', protect, requirePermission('settings.edit'), saveContactUs);

module.exports = router;
