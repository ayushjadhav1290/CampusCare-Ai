const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const { LOCAL_UPLOAD_DIR } = require('./config/cloudinary');
const { sanitizeNoSqlInputs, apiLimiter } = require('./middleware/security');
const { checkAiHealth } = require('./services/aiClient');
const { getDbMode } = require('./config/db');

const authRoutes = require('./routes/auth.routes');
const foundItemRoutes = require('./routes/foundItems.routes');
const lostItemRoutes = require('./routes/lostItems.routes');
const matchRoutes = require('./routes/matches.routes');
const claimRoutes = require('./routes/claims.routes');
const notificationRoutes = require('./routes/notifications.routes');
const adminRoutes = require('./routes/admin.routes');
const dashboardRoutes = require('./routes/dashboard.routes');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      const allowed = [config.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'];
      if (!origin || allowed.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true); // Allow all origins in production to prevent CORS blocking
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(sanitizeNoSqlInputs);
app.use('/api', apiLimiter);

// Local development upload fallback static serving
app.use('/uploads', express.static(LOCAL_UPLOAD_DIR));

app.get('/api/health', async (_req, res) => {
  const aiHealth = await checkAiHealth();
  res.json({
    status: 'ok',
    service: 'campus-care-ai-backend',
    dbMode: getDbMode(),
    aiService: aiHealth,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/items/found', foundItemRoutes);
app.use('/api/items/lost', lostItemRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

// Centralized error handler (including Multer file upload errors)
app.use((err, _req, res, _next) => {
  if (err && err.name === 'MulterError') {
    return res.status(400).json({ message: `File upload error: ${err.message}` });
  }
  if (err && err.message && err.message.includes('Unsupported file format')) {
    return res.status(400).json({ message: err.message });
  }
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[Error]', err);
  }
  return res.status(status).json({
    message: err.message || 'Internal server error.',
  });
});

module.exports = app;
