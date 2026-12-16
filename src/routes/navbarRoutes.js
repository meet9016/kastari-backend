const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const {
  getNavbarItems,
  getNavbarItemById,
  saveNavbarItem,
  deleteNavbarItem
} = require('../controllers/navbarController');

const router = express.Router();

router.get('/', getNavbarItems);
router.get('/:id', getNavbarItemById);
router.post('/', protect, requirePermission('navbar.add'), parseForm, saveNavbarItem);
router.put('/:id', protect, requirePermission('navbar.edit'), parseForm, saveNavbarItem);
router.delete('/:id', protect, requirePermission('navbar.delete'), deleteNavbarItem);

module.exports = router;
