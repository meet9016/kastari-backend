const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { postUpload } = require('../middleware/upload');
const {
  getActivities,
  getActivityById,
  saveActivity,
  deleteActivity
} = require('../controllers/activityController');

const router = express.Router();

router.get('/', getActivities);
router.get('/:id', getActivityById);
router.post('/', protect, requirePermission('activities.add'), postUpload, saveActivity);
router.put('/:id', protect, requirePermission('activities.edit'), postUpload, saveActivity);
router.delete('/:id', protect, requirePermission('activities.delete'), deleteActivity);

module.exports = router;
