const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const WadiPlace = require('../models/wadiPlaceModel');
const WadiBooking = require('../models/wadiBookingModel');
const { apiResponse, fullName } = require('../utils/apiResponse');
const { escapeRegExp } = require('../utils/adminHelpers');
const { getTokenFromRequest } = require('../middleware/auth');
const { JWT_SECRET } = require('../config/authConfig');

const DEFAULT_PLACES = [
  { name: 'Garden', slug: 'garden', description: 'Open-air garden space for celebrations & functions', order: 1, status: 1 },
  { name: 'Lagna Upvan', slug: 'lagna-upvan', description: 'Dedicated wedding & ceremonial lawn', order: 2, status: 1 },
  { name: 'Kashiba Bhavan', slug: 'kashiba-bhavan', description: 'Spacious community hall for events & gatherings', order: 3, status: 1 },
  { name: 'Mini Garden', slug: 'mini-garden', description: 'Compact garden venue for intimate functions', order: 4, status: 1 },
  { name: 'Dhamanwala AC Hall', slug: 'dhamanwala-ac-hall', description: 'Air-conditioned indoor hall for events & sabhas', order: 5, status: 1 }
];

const VALID_SLOTS = ['Full Day', 'Morning', 'Evening'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;

const ensureDefaultPlaces = async () => {
  const count = await WadiPlace.countDocuments();
  if (count === 0) {
    await WadiPlace.insertMany(DEFAULT_PLACES);
  }
};

const hasSlotConflict = (slotA = 'Full Day', slotB = 'Full Day') => {
  if (slotA === 'Full Day' || slotB === 'Full Day') return true;
  return slotA === slotB;
};

const getTodayIsoDate = () => {
  const now = new Date();
  const offsetMs = 5.5 * 60 * 60 * 1000; // IST
  const ist = new Date(now.getTime() + offsetMs);
  return ist.toISOString().slice(0, 10);
};

const getCurrentMonthStr = () => getTodayIsoDate().slice(0, 7);

const formatPlace = (place = {}) => ({
  id: String(place._id || place.id || ''),
  name: place.name || '',
  slug: place.slug || '',
  description: place.description || '',
  capacity: place.capacity || '',
  order: Number(place.order ?? 0),
  status: Number(place.status ?? 1)
});

const formatBooking = (booking = {}) => ({
  id: String(booking._id || booking.id || ''),
  booking_code: booking.booking_code || '',
  user_id: String(booking.user_id || ''),
  user_name: booking.user_name || '',
  user_email: booking.user_email || '',
  user_mobile: booking.user_mobile || '',
  place_id: String(booking.place_id?._id || booking.place_id || ''),
  place_name: booking.place_name || booking.place_id?.name || '',
  booking_date: booking.booking_date || '',
  slot: booking.slot || 'Full Day',
  event_type: booking.event_type || 'Social Event',
  guests_count: Number(booking.guests_count ?? 0),
  notes: booking.notes || '',
  status: booking.status || 'pending',
  admin_remarks: booking.admin_remarks || '',
  reviewed_by_name: booking.reviewed_by_name || '',
  reviewed_at: booking.reviewed_at || null,
  createdAt: booking.createdAt || null,
  updatedAt: booking.updatedAt || null
});

const getOptionalUserId = (req) => {
  try {
    const token = getTokenFromRequest(req);
    if (!token || token.split('.').length !== 3) return '';
    const decoded = jwt.verify(token, JWT_SECRET);
    return String(decoded.id || decoded._id || decoded.userId || '');
  } catch (_) {
    return '';
  }
};

const getNextBookingCode = async () => {
  const latest = await WadiBooking.findOne({ booking_code: /^WB-\d+$/ })
    .sort({ createdAt: -1, _id: -1 })
    .select('booking_code')
    .lean();

  if (!latest?.booking_code) return 'WB-1001';
  const num = Number(String(latest.booking_code).replace('WB-', ''));
  return `WB-${Number.isFinite(num) ? num + 1 : 1001}`;
};

const getPlaces = async (req, res) => {
  try {
    await ensureDefaultPlaces();
    const places = await WadiPlace.find({ status: 1 }).sort({ order: 1, name: 1 }).lean();
    return apiResponse(res, 200, 'Places fetched successfully', places.map(formatPlace));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching places', { error: error.message });
  }
};

const getAvailability = async (req, res) => {
  try {
    await ensureDefaultPlaces();
    const places = await WadiPlace.find({ status: 1 }).sort({ order: 1, name: 1 }).lean();
    const formattedPlaces = places.map(formatPlace);

    if (formattedPlaces.length === 0) {
      return apiResponse(res, 200, 'Availability fetched', {
        places: [],
        selected_place: null,
        month: getCurrentMonthStr(),
        today: getTodayIsoDate(),
        dates: {}
      });
    }

    const requestedPlaceId = String(req.query.place_id || '').trim();
    const requestedMonth = String(req.query.month || '').trim();
    const month = MONTH_REGEX.test(requestedMonth) ? requestedMonth : getCurrentMonthStr();

    let selectedPlace = formattedPlaces[0];
    if (requestedPlaceId && mongoose.isValidObjectId(requestedPlaceId)) {
      const matched = formattedPlaces.find((p) => p.id === requestedPlaceId);
      if (matched) selectedPlace = matched;
    }

    const optionalUserId = getOptionalUserId(req);
    const monthPrefix = new RegExp(`^${escapeRegExp(month)}-`);

    const approvedBookings = await WadiBooking.find({
      place_id: selectedPlace.id,
      booking_date: monthPrefix,
      status: 'approved'
    })
      .select('booking_date slot')
      .lean();

    const myBookings = optionalUserId && mongoose.isValidObjectId(optionalUserId)
      ? await WadiBooking.find({
          place_id: selectedPlace.id,
          user_id: optionalUserId,
          booking_date: monthPrefix,
          status: { $in: ['pending', 'approved', 'rejected'] }
        })
          .select('booking_date slot status admin_remarks booking_code event_type')
          .lean()
      : [];

    const dates = {};

    const ensureDateEntry = (dateKey) => {
      if (!dates[dateKey]) {
        dates[dateKey] = {
          booked_slots: [],
          is_fully_booked: false,
          my_bookings: []
        };
      }
      return dates[dateKey];
    };

    approvedBookings.forEach((b) => {
      const entry = ensureDateEntry(b.booking_date);
      if (!entry.booked_slots.includes(b.slot)) {
        entry.booked_slots.push(b.slot);
      }
      if (
        entry.booked_slots.includes('Full Day') ||
        (entry.booked_slots.includes('Morning') && entry.booked_slots.includes('Evening'))
      ) {
        entry.is_fully_booked = true;
      }
    });

    myBookings.forEach((b) => {
      const entry = ensureDateEntry(b.booking_date);
      entry.my_bookings.push({
        id: String(b._id),
        booking_code: b.booking_code || '',
        slot: b.slot,
        status: b.status,
        event_type: b.event_type || '',
        admin_remarks: b.admin_remarks || ''
      });
    });

    return apiResponse(res, 200, 'Availability fetched successfully', {
      places: formattedPlaces,
      selected_place: selectedPlace,
      month,
      today: getTodayIsoDate(),
      dates
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching availability', { error: error.message });
  }
};

const createBooking = async (req, res) => {
  try {
    if (!req.user) {
      return apiResponse(res, 401, 'Please login to submit a booking request');
    }

    await ensureDefaultPlaces();

    const placeId = String(req.body.place_id || '').trim();
    const bookingDate = String(req.body.booking_date || '').trim();
    const slot = VALID_SLOTS.includes(req.body.slot) ? req.body.slot : 'Full Day';
    const eventType = String(req.body.event_type || 'Social Event').trim();
    const guestsCount = Number(req.body.guests_count || 0);
    const notes = String(req.body.notes || '').trim();

    const defaultName = req.user.name || fullName(req.user) || '';
    const userName = String(req.body.user_name || defaultName).trim();
    const userEmail = String(req.body.user_email || req.user.email || '').trim().toLowerCase();
    const userMobile = String(req.body.user_mobile || req.user.number || '').replace(/\s+/g, '').trim();

    if (!placeId || !mongoose.isValidObjectId(placeId)) {
      return apiResponse(res, 400, 'Please select a valid Wadi / Place');
    }
    if (!DATE_REGEX.test(bookingDate)) {
      return apiResponse(res, 400, 'Please select a valid booking date (YYYY-MM-DD)');
    }
    const today = getTodayIsoDate();
    if (bookingDate < today) {
      return apiResponse(res, 400, 'Cannot book a past date');
    }
    if (!userName) {
      return apiResponse(res, 400, 'Applicant name is required');
    }
    if (!userMobile || !/^\+?\d{10,15}$/.test(userMobile)) {
      return apiResponse(res, 400, 'Valid 10-digit mobile number is required');
    }

    const place = await WadiPlace.findOne({ _id: placeId, status: 1 }).lean();
    if (!place) {
      return apiResponse(res, 404, 'Selected place not found or inactive');
    }

    const approvedForDate = await WadiBooking.find({
      place_id: place._id,
      booking_date: bookingDate,
      status: 'approved'
    }).lean();

    const hasApprovedConflict = approvedForDate.some((existing) => hasSlotConflict(existing.slot, slot));
    if (hasApprovedConflict) {
      return apiResponse(res, 409, 'This date/slot is already booked and approved.');
    }

    const userId = req.user._id || req.user.id;
    const myPendingForDate = await WadiBooking.find({
      place_id: place._id,
      booking_date: bookingDate,
      user_id: userId,
      status: 'pending'
    }).lean();

    if (myPendingForDate.some((existing) => hasSlotConflict(existing.slot, slot))) {
      return apiResponse(res, 400, 'You already have a pending booking request for this date/slot.');
    }

    const booking_code = await getNextBookingCode();

    const booking = new WadiBooking({
      booking_code,
      user_id: userId,
      user_name: userName,
      user_email: userEmail,
      user_mobile: userMobile,
      place_id: place._id,
      place_name: place.name,
      booking_date: bookingDate,
      slot,
      event_type: eventType || 'Social Event',
      guests_count: Number.isFinite(guestsCount) && guestsCount > 0 ? guestsCount : 0,
      notes,
      status: 'pending'
    });

    await booking.save();

    return apiResponse(
      res,
      201,
      'Booking request submitted successfully! Waiting for admin approval.',
      formatBooking(booking.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error submitting booking request', { error: error.message });
  }
};

const getMyBookings = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return apiResponse(res, 401, 'Unauthorized');
    }

    const bookings = await WadiBooking.find({ user_id: userId })
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return apiResponse(res, 200, 'My bookings fetched successfully', bookings.map(formatBooking));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching your bookings', { error: error.message });
  }
};

const cancelMyBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = String(req.user?._id || req.user?.id || '');

    if (!mongoose.isValidObjectId(id)) {
      return apiResponse(res, 400, 'Invalid booking id');
    }

    const booking = await WadiBooking.findById(id);
    if (!booking) {
      return apiResponse(res, 404, 'Booking request not found');
    }
    if (String(booking.user_id) !== userId) {
      return apiResponse(res, 403, 'You can only cancel your own booking requests');
    }
    if (booking.status !== 'pending') {
      return apiResponse(res, 400, `Cannot cancel a booking that is already ${booking.status}`);
    }

    booking.status = 'cancelled';
    await booking.save();

    return apiResponse(res, 200, 'Booking request cancelled', formatBooking(booking.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error cancelling booking request', { error: error.message });
  }
};

const getAllBookings = async (req, res) => {
  try {
    await ensureDefaultPlaces();

    const { status, place_id, month, search } = req.query;
    const query = {};

    if (status && ['pending', 'approved', 'rejected', 'cancelled'].includes(String(status))) {
      query.status = String(status);
    }
    if (place_id && mongoose.isValidObjectId(String(place_id))) {
      query.place_id = String(place_id);
    }
    if (month && MONTH_REGEX.test(String(month))) {
      query.booking_date = new RegExp(`^${escapeRegExp(String(month))}-`);
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegExp(String(search).trim()), 'i');
      query.$or = [
        { booking_code: regex },
        { user_name: regex },
        { user_email: regex },
        { user_mobile: regex },
        { place_name: regex },
        { event_type: regex }
      ];
    }

    const [items, totalCount, pendingCount, approvedCount, rejectedCount, cancelledCount] = await Promise.all([
      WadiBooking.find(query).sort({ createdAt: -1, _id: -1 }).lean(),
      WadiBooking.countDocuments(),
      WadiBooking.countDocuments({ status: 'pending' }),
      WadiBooking.countDocuments({ status: 'approved' }),
      WadiBooking.countDocuments({ status: 'rejected' }),
      WadiBooking.countDocuments({ status: 'cancelled' })
    ]);

    return apiResponse(res, 200, 'Bookings fetched successfully', {
      items: items.map(formatBooking),
      summary: {
        total: totalCount,
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        cancelled: cancelledCount
      }
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching bookings', { error: error.message });
  }
};

const updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const nextStatus = String(req.body.status || '').toLowerCase().trim();
    const adminRemarks = String(req.body.admin_remarks || '').trim();

    if (!mongoose.isValidObjectId(id)) {
      return apiResponse(res, 400, 'Invalid booking id');
    }
    if (!['approved', 'rejected'].includes(nextStatus)) {
      return apiResponse(res, 400, 'Status must be approved or rejected');
    }

    const booking = await WadiBooking.findById(id);
    if (!booking) {
      return apiResponse(res, 404, 'Booking request not found');
    }

    if (nextStatus === 'approved') {
      const conflictingApproved = await WadiBooking.find({
        _id: { $ne: booking._id },
        place_id: booking.place_id,
        booking_date: booking.booking_date,
        status: 'approved'
      }).lean();

      if (conflictingApproved.some((existing) => hasSlotConflict(existing.slot, booking.slot))) {
        return apiResponse(
          res,
          409,
          `Another booking (${conflictingApproved[0].booking_code}) is already approved for ${booking.place_name} on ${booking.booking_date}.`
        );
      }
    }

    booking.status = nextStatus;
    if (adminRemarks !== undefined) {
      booking.admin_remarks = adminRemarks;
    }
    booking.reviewed_by = String(req.user?._id || req.user?.id || '');
    booking.reviewed_by_name = req.user?.name || fullName(req.user) || 'Admin';
    booking.reviewed_at = new Date();

    await booking.save();

    return apiResponse(
      res,
      200,
      nextStatus === 'approved' ? 'Booking approved and slot locked!' : 'Booking request rejected.',
      formatBooking(booking.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error updating booking status', { error: error.message });
  }
};

const deleteBooking = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return apiResponse(res, 400, 'Invalid booking id');
    }

    const deleted = await WadiBooking.findByIdAndDelete(id);
    if (!deleted) {
      return apiResponse(res, 404, 'Booking not found');
    }

    return apiResponse(res, 200, 'Booking deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting booking', { error: error.message });
  }
};

module.exports = {
  getPlaces,
  getAvailability,
  createBooking,
  getMyBookings,
  cancelMyBooking,
  getAllBookings,
  updateBookingStatus,
  deleteBooking
};
