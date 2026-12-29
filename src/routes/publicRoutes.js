const express = require('express');
const { getPublicHome, getPublicAboutUs } = require('../controllers/publicController');
const { getPublicManagementPage } = require('../controllers/managementController');
const { getPublicActivityPage } = require('../controllers/activityPageController');
const { getContactUs } = require('../controllers/contactUsController');

const router = express.Router();

router.get('/home', getPublicHome);
router.get('/about-us', getPublicAboutUs);
router.get('/contact-us', getContactUs);
router.get('/management/:category', getPublicManagementPage);
router.get('/activity-pages/:slug', getPublicActivityPage);

module.exports = router;
