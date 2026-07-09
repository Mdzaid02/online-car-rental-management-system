const express = require('express');
const path    = require('path');
const fs      = require('fs');
const Booking = require('../models/Booking');
const { protect, optionalAuth, adminOnly } = require('../middleware/auth');
const { uploadAll } = require('../middleware/upload');

const router = express.Router();

// Generate booking ID: AZD-XXXXXX
const genBookingId = () => 'AZD-' + Math.floor(100000 + Math.random() * 900000);

// Sanitize file info for DB storage
const fileInfo = (f) => f ? {
  originalName: f.originalname,
  storedName:   f.filename,
  path:         f.path,
  mimetype:     f.mimetype,
  size:         f.size,
} : null;

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/bookings
// Create a new booking with documents + live photo
// ─────────────────────────────────────────────────────────────────────────────
router.post('/', optionalAuth, (req, res) => {
  uploadAll(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    try {
      const b = req.body;

      // ── Validate required fields ──────────────────────────────
      const required = ['firstName','lastName','email','phone','pickupDate','returnDate','dlNumber','dlExpiry','idNumber','carName','carPrice'];
      const missing  = required.filter(f => !b[f] || String(b[f]).trim() === '');
      if (missing.length) {
        return res.status(400).json({ success: false, message: `Missing required fields: ${missing.join(', ')}` });
      }

      const pickup = new Date(b.pickupDate);
      const ret    = new Date(b.returnDate);
      if (isNaN(pickup) || isNaN(ret)) {
        return res.status(400).json({ success: false, message: 'Invalid date format' });
      }
      if (ret <= pickup) {
        return res.status(400).json({ success: false, message: 'Return date must be after pickup date' });
      }

      const days = Math.ceil((ret - pickup) / (1000 * 60 * 60 * 24));

      // ── Check uploaded files ──────────────────────────────────
      const files   = req.files || {};
      const dlFile  = files.dlFile  ? files.dlFile[0]  : null;
      const idFile  = files.idFile  ? files.idFile[0]  : null;
      const selfie  = files.livePhoto ? files.livePhoto[0] : null;

      if (!dlFile) return res.status(400).json({ success: false, message: 'Driving licence copy is required' });
      if (!idFile) return res.status(400).json({ success: false, message: 'ID document copy is required' });
      if (!selfie) return res.status(400).json({ success: false, message: 'Live photo (selfie) is required' });

      // ── Parse add-ons ─────────────────────────────────────────
      let addons = [];
      try { addons = b.addons ? JSON.parse(b.addons) : []; }
      catch (_) { addons = []; }
      const addonsTotal = addons.reduce((s, a) => s + (Number(a.price) || 0), 0);

      // ── Pricing ───────────────────────────────────────────────
      const dailyRate  = Number(b.carPrice);
      const baseAmount = dailyRate * days;
      const subtotal   = baseAmount + addonsTotal;
      const tax        = Math.round(subtotal * 0.18);
      const deposit    = Math.round(dailyRate * 0.5);
      const total      = subtotal + tax + deposit;

      // ── Build unique booking ID (retry on collision) ──────────
      let bookingId, exists = true;
      while (exists) {
        bookingId = genBookingId();
        exists = await Booking.exists({ bookingId });
      }

      // ── Create booking document ───────────────────────────────
      const booking = await Booking.create({
        bookingId,
        userId: req.user ? req.user._id : null,

        car: {
          name:     b.carName,
          sub:      b.carSub      || '',
          price:    dailyRate,
          badge:    b.carBadge    || '',
          img:      b.carImg      || '',
          category: b.carCategory || '',
        },

        personal: {
          firstName: b.firstName.trim(),
          lastName:  b.lastName.trim(),
          email:     b.email.trim().toLowerCase(),
          phone:     b.phone.trim(),
          address:   (b.address || '').trim(),
        },

        rental: {
          pickupDate:     pickup,
          returnDate:     ret,
          pickupTime:     b.pickupTime     || '10:00',
          pickupLocation: b.pickupLocation || '',
          days,
        },

        documents: {
          dlNumber: b.dlNumber.trim().toUpperCase(),
          dlExpiry: new Date(b.dlExpiry),
          idType:   b.idType   || 'aadhaar',
          idNumber: b.idNumber.trim(),
          dlFile:   fileInfo(dlFile),
          idFile:   fileInfo(idFile),
        },

        livePhoto: {
          path:       selfie.path,
          capturedAt: new Date(),
        },

        addons,

        specialRequests: (b.specialRequests || '').trim(),

        pricing: { dailyRate, days, baseAmount, addonsTotal, subtotal, tax, deposit, total },

        status: 'pending',
      });

      res.status(201).json({
        success: true,
        message: 'Booking confirmed!',
        booking: {
          bookingId:  booking.bookingId,
          status:     booking.status,
          car:        booking.car.name,
          pickup:     booking.rental.pickupDate,
          returnDate: booking.rental.returnDate,
          days:       booking.rental.days,
          total:      booking.pricing.total,
          createdAt:  booking.createdAt,
        },
      });

    } catch (err) {
      console.error('Booking error:', err);
      res.status(500).json({ success: false, message: 'Server error: ' + err.message });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/bookings/my  — logged-in user's own bookings
// ─────────────────────────────────────────────────────────────────────────────
router.get('/my', protect, async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .select('-documents.dlFile.path -documents.idFile.path -livePhoto.path');

    res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/bookings/:bookingId  — get single booking by ID
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:bookingId', optionalAuth, async (req, res) => {
  try {
    const booking = await Booking.findOne({ bookingId: req.params.bookingId });
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // Only the owner or admin can view full details
    const isOwner = req.user && (
      String(booking.userId) === String(req.user._id) ||
      booking.personal.email === req.user.email
    );
    const isAdmin = req.user && req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      // Return limited info for unauthenticated lookup
      return res.json({
        success: true,
        booking: {
          bookingId: booking.bookingId,
          status:    booking.status,
          car:       booking.car.name,
          pickup:    booking.rental.pickupDate,
          returnDate:booking.rental.returnDate,
        },
      });
    }

    res.json({ success: true, booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/bookings  — ADMIN: all bookings
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = status ? { status } : {};

    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('userId', 'name email');

    const total = await Booking.countDocuments(filter);

    res.json({ success: true, total, page: Number(page), bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/bookings/:bookingId/status  — ADMIN: update booking status
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/:bookingId/status', protect, adminOnly, async (req, res) => {
  try {
    const { status, adminNotes } = req.body;
    const allowed = ['pending', 'confirmed', 'active', 'completed', 'cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }

    const booking = await Booking.findOneAndUpdate(
      { bookingId: req.params.bookingId },
      { status, ...(adminNotes ? { adminNotes } : {}) },
      { new: true }
    );
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    res.json({ success: true, booking: { bookingId: booking.bookingId, status: booking.status } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/bookings/file/:type/:filename  — ADMIN: serve uploaded files
// ─────────────────────────────────────────────────────────────────────────────
router.get('/file/:type/:filename', protect, adminOnly, (req, res) => {
  const { type, filename } = req.params;
  if (!['documents', 'photos'].includes(type)) {
    return res.status(400).json({ success: false, message: 'Invalid file type' });
  }
  // Prevent path traversal
  const safeName = path.basename(filename);
  const filePath = path.join(__dirname, '..', 'uploads', type, safeName);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'File not found' });
  }
  res.sendFile(filePath);
});

module.exports = router;
