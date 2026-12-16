const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { postUpload } = require('../middleware/upload');
const {
  getNewsEvents,
  getNewsEventById,
  saveNewsEvent,
  deleteNewsEvent
} = require('../controllers/newsEventController');

const router = express.Router();

router.get('/', getNewsEvents);
router.get('/:id', getNewsEventById);
router.post('/', protect, requirePermission('news-events.add'), postUpload, saveNewsEvent);
router.put('/:id', protect, requirePermission('news-events.edit'), postUpload, saveNewsEvent);
router.delete('/:id', protect, requirePermission('news-events.delete'), deleteNewsEvent);

module.exports = router;
