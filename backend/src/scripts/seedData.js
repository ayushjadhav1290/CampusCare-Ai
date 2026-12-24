const bcrypt = require('bcrypt');
const User = require('../models/User');
const { ROLES } = require('../constants/domain');

async function seedDemoData() {
  // Ensure the primary admin account exists even if other users are already seeded
  const adminEmail = 'ayush.jadhav@indiraicem.ac.in';
  const passwordHash = await bcrypt.hash('Campus@2026', 10);
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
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
  } else {
    // Update password in case it was changed or corrupted
    await User.updateOne({ email: adminEmail }, { $set: { passwordHash } });
  }

  return { seeded: true, reason: 'Admin account ensured' };
}

module.exports = { seedDemoData };
