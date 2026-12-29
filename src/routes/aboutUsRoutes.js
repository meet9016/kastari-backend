const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { postUpload } = require('../middleware/upload');
const { getAboutUs, saveAboutUs } = require('../controllers/aboutUsController');

const router = express.Router();

router.get('/', getAboutUs);
router.put('/', protect, requirePermission('about-us.edit'), postUpload, saveAboutUs);
router.post('/', protect, requirePermission('about-us.edit'), postUpload, saveAboutUs);

module.exports = router;
