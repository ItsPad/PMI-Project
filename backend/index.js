require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { initFirebase } = require('./config/firebase');
const { apiLimiter } = require('./middleware/rateLimiter');
const { isDefaultPin } = require('./middleware/adminAuth');

const profileRoutes = require('./routes/profiles');
const pressureRoutes = require('./routes/pressures');
const familyRoutes = require('./routes/family');
const notificationRoutes = require('./routes/notifications');
const chatRoutes = require('./routes/chat');
const mediaRoutes = require('./routes/media');
const giftRoutes = require('./routes/gifts');
const momentRoutes = require('./routes/moments');
const weatherRoutes = require('./routes/weather');
const adminRoutes = require('./routes/admin');
const cronRoutes = require('./routes/cron');

const app = express();
const PORT = process.env.PORT || 3000;

// --- ความปลอดภัยและ Proxy Config (สำคัญสำหรับ Render) ---
app.disable('x-powered-by');
app.set('trust proxy', 1);

// --- เชื่อมต่อ Firebase Firestore ---
try {
  initFirebase();
} catch (error) {
  console.error('❌ FATAL ERROR: ไม่สามารถเชื่อมต่อ Firebase ได้:', error.message);
  process.exit(1);
}

if (isDefaultPin()) {
  console.warn('⚠️ ยังไม่ได้ตั้งค่า ADMIN_PIN ใน .env — กำลังใช้รหัสเริ่มต้น "1234" (แนะนำให้ตั้งค่าใหม่สำหรับใช้งานจริง)');
}

// --- Request Logging ---
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
  });
  next();
});

// --- CORS Setup ---
const allowedOrigins = [
  'https://pmi-project.onrender.com',
  'https://pmi-project-frontend.onrender.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.EXTRA_ALLOWED_ORIGINS
    ? process.env.EXTRA_ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : []),
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS policy: ไม่อนุญาตให้เชื่อมต่อจาก Origin ${origin}`));
      }
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-token', 'x-cron-secret'],
  })
);

app.use(express.json({ limit: '4mb' }));
app.use('/api/', apiLimiter);

// --- Health Check ---
app.get('/', (req, res) => {
  res.status(200).send('🎉 PMI Project Family Hub Backend กำลังทำงาน! (v6 Family House + Chat + Gifts + Health)');
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', version: '6.0.0', timestamp: new Date().toISOString() });
});

// --- API Routes ---
app.use('/api', profileRoutes);
app.use('/api', pressureRoutes);
app.use('/api', familyRoutes);
app.use('/api', notificationRoutes);
app.use('/api', chatRoutes);
app.use('/api', mediaRoutes);
app.use('/api', giftRoutes);
app.use('/api', momentRoutes);
app.use('/api', weatherRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/cron', cronRoutes);

// --- Global Error Handler (เหลือชุดเดียว ไม่ซ้ำซ้อน) ---
app.use((err, req, res, next) => {
  console.error('🔥 [Global Error Handler]:', err.message);
  if (err.message && err.message.startsWith('CORS policy')) {
    return res.status(403).json({ message: err.message });
  }
  res.status(500).json({
    message: '❌ เกิดข้อผิดพลาดภายในระบบเซิร์ฟเวอร์',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// --- Start Server ---
app.listen(PORT, () => {
  console.log(`🚀 PMI Family Backend running on http://localhost:${PORT}`);
});
