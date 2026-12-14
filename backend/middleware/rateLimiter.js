// Rate Limiter แบบ In-Memory พร้อมระบบล้างหน่วยความจำอัตโนมัติ
const requestCounts = new Map();
const WINDOW_MS = 15 * 60 * 1000; // 15 นาที
const MAX_REQUESTS = 300; // เพิ่มให้เพียงพอสำหรับ Family Board + Admin + Polling

// ล้าง entry ที่หมดอายุทุก 10 นาที เพื่อป้องกัน Memory Leak
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of requestCounts.entries()) {
    if (now - record.startTime > WINDOW_MS) {
      requestCounts.delete(ip);
    }
  }
}, 10 * 60 * 1000).unref();

const apiLimiter = (req, res, next) => {
  // ยกเว้น cron endpoint ที่มี secret ตรวจเอง
  if (req.path.startsWith('/cron/')) {
    return next();
  }

  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();

  if (!requestCounts.has(ip)) {
    requestCounts.set(ip, { count: 1, startTime: now });
    return next();
  }

  const record = requestCounts.get(ip);
  if (now - record.startTime > WINDOW_MS) {
    record.count = 1;
    record.startTime = now;
    return next();
  }

  if (record.count >= MAX_REQUESTS) {
    return res.status(429).json({
      message: '⚠️ ขออภัย คุณเรียกใช้งาน API บ่อยเกินไป โปรดลองใหม่ในอีกสักครู่',
    });
  }

  record.count++;
  next();
};

module.exports = { apiLimiter };
