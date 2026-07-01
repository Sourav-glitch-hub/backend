/**
 * One-time script to create the first admin account.
 * Usage: npm run seed:admin
 * Reads ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD from .env
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('[Seed] Connected to MongoDB');

    const existing = await User.findOne({ email: process.env.ADMIN_EMAIL });
    if (existing) {
      console.log('[Seed] Admin already exists:', existing.email);
      process.exit(0);
    }

    const admin = await User.create({
      name: process.env.ADMIN_NAME || 'Super Admin',
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      role: 'admin',
      isEmailVerified: true,
    });

    console.log('[Seed] Admin created successfully:', admin.email);
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Failed to create admin:', err.message);
    process.exit(1);
  }
};

seedAdmin();
