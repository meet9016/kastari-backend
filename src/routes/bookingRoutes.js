const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const {
  getPlaces,
  getAvailability,
  createBooking,
  getMyBookings,
  cancelMyBooking,
  getAllBookings,
  updateBookingStatus,
  deleteBooking
} = require('../controllers/bookingController');

const router = express.Router();

// Public & Member routes
router.get('/places', getPlaces);
router.get('/availability', getAvailability);
router.get('/my', protect, getMyBookings);
router.post('/', protect, parseForm, createBooking);
router.patch('/:id/cancel', protect, cancelMyBooking);

// Admin routes
router.get('/', protect, requirePermission('bookings.list'), getAllBookings);
router.patch('/:id/status', protect, requirePermission('bookings.edit'), parseForm, updateBookingStatus);
router.delete('/:id', protect, requirePermission('bookings.delete'), deleteBooking);

module.exports = router;
