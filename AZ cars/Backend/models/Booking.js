const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema(
  {
    // Generated booking reference
    bookingId: {
      type: String,
      required: true,
      unique: true,
    },

    // Linked user (optional — guests allowed)
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // ── Car Details (snapshot at booking time) ──────────────────
    car: {
      name:    { type: String, required: true },
      sub:     { type: String },
      price:   { type: Number, required: true }, // price per day
      badge:   { type: String },
      img:     { type: String },
      category:{ type: String },
    },

    // ── Personal Information ────────────────────────────────────
    personal: {
      firstName: { type: String, required: true, trim: true },
      lastName:  { type: String, required: true, trim: true },
      email:     { type: String, required: true, trim: true, lowercase: true },
      phone:     { type: String, required: true, trim: true },
      address:   { type: String, trim: true, default: '' },
    },

    // ── Rental Dates ────────────────────────────────────────────
    rental: {
      pickupDate:     { type: Date, required: true },
      returnDate:     { type: Date, required: true },
      pickupTime:     { type: String, default: '10:00' },
      pickupLocation: { type: String, default: '' },
      days:           { type: Number, required: true, min: 1 },
    },

    // ── Identity & Documents ────────────────────────────────────
    documents: {
      dlNumber:  { type: String, required: true, trim: true },
      dlExpiry:  { type: Date,   required: true },
      idType:    { type: String, enum: ['aadhaar', 'passport', 'pan', 'voter'], default: 'aadhaar' },
      idNumber:  { type: String, required: true, trim: true },

      // Uploaded file paths (stored on server)
      dlFile: {
        originalName: String,
        storedName:   String,
        path:         String,
        mimetype:     String,
        size:         Number,
      },
      idFile: {
        originalName: String,
        storedName:   String,
        path:         String,
        mimetype:     String,
        size:         Number,
      },
    },

    // ── Live Selfie Photo ───────────────────────────────────────
    livePhoto: {
      path:      { type: String, default: null },
      capturedAt:{ type: Date,   default: null },
    },

    // ── Add-ons ─────────────────────────────────────────────────
    addons: [
      {
        name:  { type: String },
        price: { type: Number },
      },
    ],

    specialRequests: {
      type: String,
      trim: true,
      default: '',
    },

    // ── Pricing Breakdown ───────────────────────────────────────
    pricing: {
      dailyRate:   { type: Number },
      days:        { type: Number },
      baseAmount:  { type: Number },
      addonsTotal: { type: Number, default: 0 },
      subtotal:    { type: Number },
      tax:         { type: Number },
      deposit:     { type: Number },
      total:       { type: Number },
    },

    // ── Status ──────────────────────────────────────────────────
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'active', 'completed', 'cancelled'],
      default: 'pending',
    },

    // Admin notes
    adminNotes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

// Index for fast lookups
// Note: bookingId already indexed via unique:true above — no duplicate needed
BookingSchema.index({ userId: 1 });
BookingSchema.index({ 'personal.email': 1 });
BookingSchema.index({ status: 1 });
BookingSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Booking', BookingSchema);
