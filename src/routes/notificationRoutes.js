const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const { getNotifications, sendNotification, deleteNotification } = require('../controllers/notificationController');

router.get('/', protect, requirePermission('notifications.list'), getNotifications);
router.post('/', protect, requirePermission('notifications.add'), parseForm, sendNotification);
router.delete('/:id', protect, requirePermission('notifications.delete'), deleteNotification);

module.exports = router;
