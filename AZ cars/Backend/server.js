require('dotenv').config();
const express      = require('express');
const cookieParser = require('cookie-parser');
const cors         = require('cors');
const path         = require('path');
const connectDB    = require('./config/db');

const authRouter     = require('./routes/auth');
const adminRouter    = require('./routes/admin-routes');
const bookingsRouter = require('./routes/bookings');

const app  = express();
const PORT = process.env.PORT || 3100;

connectDB();

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── Serve static HTML frontend from /public ────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ── API Routes ─────────────────────────────────────────────────────────────
app.use('/api/auth',     authRouter);
app.use('/api/admin',    adminRouter);
app.use('/api/bookings', bookingsRouter);

// ── Page routes (serve HTML files) ────────────────────────────────────────
app.get('/',              (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/fleet',         (req, res) => res.sendFile(path.join(__dirname, 'public', 'fleet.html')));
app.get('/booking',       (req, res) => res.sendFile(path.join(__dirname, 'public', 'booking.html')));
app.get('/mybookings',    (req, res) => res.sendFile(path.join(__dirname, 'public', 'mybookings.html')));
app.get('/admin',         (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

// Fallback → index
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => {
  console.log(`🚀  Server running  →  http://localhost:${PORT}`);

});