/**
 * routes/admin.js
 *
 * All routes here are protected — only users with role === 'admin' can access them.
 * Mount in server.js as:  app.use('/api/admin', adminRouter);
 */

const express    = require('express');
const { protect, adminOnly } = require('../middleware/auth');
const User       = require('../models/User');

const router = express.Router();

// Apply protect + adminOnly to every route in this file
router.use(protect, adminOnly);

// GET /api/admin/dashboard  — basic admin info
router.get('/dashboard', (req, res) => {
  res.json({
    success: true,
    message: `Welcome, ${req.user.name}! You are logged in as admin.`,
    user: {
      id   : req.user._id,
      name : req.user.name,
      email: req.user.email,
      role : req.user.role,
    },
  });
});

// GET /api/admin/users  — list all users
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json({ success: true, count: users.length, users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;