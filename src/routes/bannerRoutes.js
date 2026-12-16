const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { postUpload } = require('../middleware/upload');
const {
  getBanners,
  getBannerById,
  saveBanner,
  deleteBanner
} = require('../controllers/bannerController');

const router = express.Router();

router.get('/', getBanners);
router.get('/:id', getBannerById);
router.post('/', protect, requirePermission('banners.add'), postUpload, saveBanner);
router.put('/:id', protect, requirePermission('banners.edit'), postUpload, saveBanner);
router.delete('/:id', protect, requirePermission('banners.delete'), deleteBanner);

module.exports = router;
