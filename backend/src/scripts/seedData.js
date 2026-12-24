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