const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const { getJobs, saveJob, updateJobApproval, deleteJob } = require('../controllers/jobController');

router.get('/', protect, requirePermission('business-jobs.list'), getJobs);
router.post('/', protect, requirePermission('business-jobs.add'), parseForm, saveJob);
router.put('/:id', protect, requirePermission('business-jobs.edit'), parseForm, saveJob);
router.patch('/:id/approval', protect, requirePermission('business-jobs.edit'), parseForm, updateJobApproval);
router.delete('/:id', protect, requirePermission('business-jobs.delete'), deleteJob);

module.exports = router;
