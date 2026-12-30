const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const {
  getAllLocations,
  getCountries,
  saveCountry,
  deleteCountry,
  getStates,
  saveState,
  deleteState,
  getCities,
  saveCity,
  deleteCity
} = require('../controllers/masterController');

// Dropdown data endpoints (accessible to any authenticated user)
router.get('/locations', protect, getAllLocations);
router.get('/countries', protect, getCountries);
router.get('/states', protect, getStates);
router.get('/cities', protect, getCities);

// Master CRUD endpoints (protected by master permissions)
router.post('/countries', protect, requirePermission('master.add'), parseForm, saveCountry);
router.put('/countries/:id', protect, requirePermission('master.edit'), parseForm, saveCountry);
router.delete('/countries/:id', protect, requirePermission('master.delete'), deleteCountry);

router.post('/states', protect, requirePermission('master.add'), parseForm, saveState);
router.put('/states/:id', protect, requirePermission('master.edit'), parseForm, saveState);
router.delete('/states/:id', protect, requirePermission('master.delete'), deleteState);

router.post('/cities', protect, requirePermission('master.add'), parseForm, saveCity);
router.put('/cities/:id', protect, requirePermission('master.edit'), parseForm, saveCity);
router.delete('/cities/:id', protect, requirePermission('master.delete'), deleteCity);

module.exports = router;
