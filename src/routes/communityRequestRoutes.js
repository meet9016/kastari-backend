const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const { getRequests, saveRequest, updateRequestStatus, deleteRequest } = require('../controllers/communityRequestController');

router.get('/', protect, requirePermission('donors-requests.list'), getRequests);
router.post('/', protect, requirePermission('donors-requests.add'), parseForm, saveRequest);
router.put('/:id', protect, requirePermission('donors-requests.edit'), parseForm, saveRequest);
router.patch('/:id/status', protect, requirePermission('donors-requests.edit'), parseForm, updateRequestStatus);
router.delete('/:id', protect, requirePermission('donors-requests.delete'), deleteRequest);

module.exports = router;
