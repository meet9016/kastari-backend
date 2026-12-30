const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { getReportSummary, getExportData } = require('../controllers/reportController');

router.get('/summary', protect, requirePermission('reports.list'), getReportSummary);
router.get('/export/:type', protect, requirePermission('reports.list'), getExportData);

module.exports = router;
