const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const {
  getPolls,
  createPoll,
  updatePoll,
  togglePollStatus,
  deletePoll
} = require('../controllers/pollController');

router.get('/', protect, requirePermission('polls.list'), getPolls);
router.post('/', protect, requirePermission('polls.add'), parseForm, createPoll);
router.put('/:id', protect, requirePermission('polls.edit'), parseForm, updatePoll);
router.patch('/:id/status', protect, requirePermission('polls.edit'), parseForm, togglePollStatus);
router.delete('/:id', protect, requirePermission('polls.delete'), deletePoll);

module.exports = router;
