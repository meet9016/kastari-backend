const express = require('express');
const router = express.Router();

const { loginAdmin, updateAdminRecovery, createAdmin, getAdmins, changePassword, updateAdminCredentials } = require('../controllers/adminController');
const { parseForm, upload } = require('../middleware/upload');
const { protect } = require('../middleware/auth');
const { uploadToExternalService } = require('../utils/fileUpload');
const { apiResponse } = require('../utils/apiResponse');

// Auth & Admin
router.post('/register_admin', parseForm, createAdmin);
router.get('/register_admin', getAdmins);
router.get('/get_admins', getAdmins);
router.post('/admin_login', parseForm, loginAdmin);
router.put('/update_admin', parseForm, updateAdminRecovery);
router.post('/change-password', protect, parseForm, changePassword);
router.post('/change-credentials', protect, parseForm, updateAdminCredentials);
router.use('/auth', require('./authRoutes'));

// Dashboard
router.use('/stats', require('./dashboardRoutes'));
router.use('/dashboard', require('./dashboardRoutes'));

// Site / Navbar / Theme Config
router.use('/get_app_theme', require('./configRoutes'));
router.use('/update_app_theme', require('./configRoutes'));
router.use('/site-config', require('./configRoutes'));

// Core Dynamic Modules for Kshatriya Samaj Website
router.use('/navbar', require('./navbarRoutes'));
router.use('/about-us', require('./aboutUsRoutes'));
router.use('/contact-us', require('./contactUsRoutes'));
router.use('/management', require('./managementRoutes'));
router.use('/banners', require('./bannerRoutes'));
router.use('/activities', require('./activityRoutes'));
router.use('/activity-pages', require('./activityPageRoutes'));
router.use('/news-events', require('./newsEventRoutes'));
router.use('/polls', require('./pollRoutes'));
router.use('/bookings', require('./bookingRoutes'));
router.use('/public', require('./publicRoutes'));

// Community Admin Modules
router.use('/members', require('./memberRoutes'));
router.use('/matrimonial', require('./matrimonialRoutes'));
router.use('/businesses', require('./businessRoutes'));
router.use('/jobs', require('./jobRoutes'));
router.use('/donors', require('./donorRoutes'));
router.use('/community-requests', require('./communityRequestRoutes'));
router.use('/notifications', require('./notificationRoutes'));
router.use('/reports', require('./reportRoutes'));
router.use('/roles', require('./roleRoutes'));
router.use('/master', require('./masterRoutes'));
router.use('/member-portal', require('./memberPortalRoutes'));

// File upload proxy
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return apiResponse(res, 400, 'No file provided');
    const folder = req.body.folder_structure || req.body.folder || 'kshatriya-samaj';
    const url = await uploadToExternalService(req.file, folder);
    return apiResponse(res, 200, 'File uploaded successfully', { url, file_url: url });
  } catch (err) {
    return apiResponse(res, 500, err.message || 'Upload failed');
  }
});

module.exports = router;
