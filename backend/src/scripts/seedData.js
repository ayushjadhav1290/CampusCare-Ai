const bcrypt = require('bcrypt');
const User = require('../models/User');
const { ROLES } = require('../constants/domain');

async function seedDemoData() {
  // Ensure the primary admin account exists
  const adminEmail = 'ayush.jadhav@indiraicem.ac.in';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Campus@2026', 10);
    await User.create({
      name: 'Ayush Jadhav',
      email: adminEmail,
      passwordHash,
      role: ROLES.ADMIN,
      subRole: 'admin',
      campusId: 'ADM-001',
      department: 'Student Welfare & Administration',
      phone: '+91-9876500001',
    });
    return { seeded: true, reason: 'Admin account created' };
  }

  return { seeded: false, reason: 'Admin account already exists' };
}

module.exports = { seedDemoData };
