const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { postUpload } = require('../middleware/upload');
const {
  getActivityPages,
  getActivityPageBySlug,
  saveActivityPageMeta,
  addActivityPageItem,
  updateActivityPageItem,
  deleteActivityPageItem
} = require('../controllers/activityPageController');

const router = express.Router();

router.get('/', getActivityPages);
router.get('/:slug', getActivityPageBySlug);
router.put('/:slug', protect, requirePermission('activities.edit'), saveActivityPageMeta);
router.post('/', protect, requirePermission('activities.add'), saveActivityPageMeta);

router.post('/:slug/items', protect, requirePermission('activities.add'), postUpload, addActivityPageItem);
router.put('/:slug/items/:itemId', protect, requirePermission('activities.edit'), postUpload, updateActivityPageItem);
router.delete('/:slug/items/:itemId', protect, requirePermission('activities.delete'), deleteActivityPageItem);

module.exports = router;
