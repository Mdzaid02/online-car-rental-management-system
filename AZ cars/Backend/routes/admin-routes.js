// ─────────────────────────────────────────────────────────────────────────────
// Backend/routes/admin.js
// Admin-only API routes for AZ Drive
// Mount in server.js: app.use('/api/admin', require('./routes/admin'));
// ─────────────────────────────────────────────────────────────────────────────

const express  = require('express');
const User     = require('../models/User');
const Booking  = require('../models/Booking');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

// All admin routes require authentication + admin role
router.use(protect, adminOnly);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/users
// List all users (paginated)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip  = (page - 1) * limit;
    const total = await User.countDocuments();
    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    res.json({ success: true, data: users, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/admin/users/:id/role
// Change a user's role
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/users/:id/role', async (req, res) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/bookings
// List all bookings (paginated, filterable)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/bookings', async (req, res) => {
  try {
    const page   = parseInt(req.query.page)   || 1;
    const limit  = parseInt(req.query.limit)  || 50;
    const skip   = (page - 1) * limit;
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      filter.$or = [
        { bookingId: { $regex: req.query.search, $options: 'i' } },
        { 'personal.email': { $regex: req.query.search, $options: 'i' } },
        { 'personal.firstName': { $regex: req.query.search, $options: 'i' } },
        { 'car.name': { $regex: req.query.search, $options: 'i' } },
      ];
    }
    const total    = await Booking.countDocuments(filter);
    const bookings = await Booking.find(filter)
      .populate('userId', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    res.json({ success: true, data: bookings, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/admin/bookings/:id/status
// Update booking status
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/bookings/:id/status', async (req, res) => {
  try {
    const { status, adminNotes } = req.body;
    const valid = ['pending', 'confirmed', 'active', 'completed', 'cancelled'];
    if (!valid.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const update = { status };
    if (adminNotes !== undefined) update.adminNotes = adminNotes;
    const booking = await Booking.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/stats
// Dashboard stats summary
// ─────────────────────────────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const [totalBookings, pendingBookings, activeBookings, completedBookings, cancelledBookings, totalUsers] = await Promise.all([
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'pending' }),
      Booking.countDocuments({ status: 'active' }),
      Booking.countDocuments({ status: 'completed' }),
      Booking.countDocuments({ status: 'cancelled' }),
      User.countDocuments({ role: 'user' }),
    ]);
    // Revenue from completed bookings
    const revenueAgg = await Booking.aggregate([
      { $match: { status: { $in: ['completed', 'active'] } } },
      { $group: { _id: null, total: { $sum: '$pricing.total' } } },
    ]);
    const revenue = revenueAgg[0]?.total || 0;
    res.json({ success: true, stats: { totalBookings, pendingBookings, activeBookings, completedBookings, cancelledBookings, totalUsers, revenue } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;