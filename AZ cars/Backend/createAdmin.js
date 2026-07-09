/**
 * Admin Seeder
 * Run: node createAdmin
 *
 * Creates / resets the admin account:
 *   Email (ID) : admin@azdrive.com
 *   Password   : AnjaliMijar
 *   Role       : admin
 *
 * On the LOGIN page (index.html) and admin.html, enter:
 *   ID / Email → admin@azdrive.com
 *   Password   → AnjaliMijar
 */

require('dotenv').config();
const mongoose  = require('mongoose');
const User      = require('./models/User');
const connectDB = require('./config/db');

const ADMIN_EMAIL    = 'admin@azdrive.com';
const ADMIN_PASSWORD = 'AnjaliMijar';
const ADMIN_NAME     = 'Admin';

(async () => {
  await connectDB();
  try {
    let admin = await User.findOne({ email: ADMIN_EMAIL }).select('+password');

    if (admin) {
      admin.password   = ADMIN_PASSWORD;
      admin.role       = 'admin';
      admin.isVerified = true;
      await admin.save();
      console.log('✅  Admin account updated successfully.');
    } else {
      admin = await User.create({
        name: ADMIN_NAME, email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD, role: 'admin', isVerified: true,
      });
      console.log('✅  Admin account created successfully.');
    }

    console.log('\n   Login Email : admin@azdrive.com');
    console.log('   Password    : AnjaliMijar');
    console.log('   Role        : admin\n');
  } catch (err) {
    console.error('❌  Error:', err.message);
  } finally {
    await mongoose.disconnect();
    console.log('🔌  Done.');
  }
})();