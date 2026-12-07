const { connectDB, disconnectDB } = require('../config/db');
const { seedDemoData } = require('./seedData');

(async () => {
  try {
    await connectDB();
    const res = await seedDemoData();
    console.log('Seed result:', res);
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
})();
