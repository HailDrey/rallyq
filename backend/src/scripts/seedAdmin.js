const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User');

dotenv.config();

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected for Seeding...');

    // Check if admin user already exists
    const adminExists = await User.findOne({ role: 'admin' });

    if (adminExists) {
      console.log(`An admin account already exists: username is '${adminExists.username}'. Skipping seed.`);
      process.exit(0);
    }

    // Create default admin
    const defaultAdmin = await User.create({
      username: 'admin',
      password: 'admin123',
      name: 'RallyQ Manager',
      role: 'admin',
    });

    console.log('Default Admin Account Seeded successfully!');
    console.log('Username: admin');
    console.log('Password: admin123');
    process.exit(0);
  } catch (error) {
    console.error(`Seeding error: ${error.message}`);
    process.exit(1);
  }
};

seedAdmin();
