const config = require('./config/env');
const { connectDB } = require('./config/db');
const { seedDemoData } = require('./scripts/seedData');
const app = require('./app');

async function start() {
  try {
    await connectDB();
    if (config.seedDemoData) {
      const seedResult = await seedDemoData();
      if (seedResult.seeded) {
        console.log('[Seed] Demo campus accounts and sample items created.');
      }
    }

    app.listen(config.port, () => {
      console.log(`[Backend] Campus Care AI API listening on http://localhost:${config.port}`);
    });
  } catch (err) {
    console.error('[Startup] Fatal error:', err);
    process.exit(1);
  }
}

start();
