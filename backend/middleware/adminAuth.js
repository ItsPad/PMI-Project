const crypto = require('crypto');

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 วัน

function getAdminPin() {
  return (process.env.ADMIN_PIN || '1234').trim();
}

function getSigningSecret() {
  return process.env.ADMIN_TOKEN_SECRET || `pmi-admin-secret-${getAdminPin()}`;
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function createAdminToken(actor = 'admin') {
  return signToken({
    role: 'admin',
    actor,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  });
}

function verifyAdminPin(pin) {
  if (!pin || typeof pin !== 'string') return false;
  const expected = getAdminPin();
  const a = Buffer.from(pin.trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
  const token =
    req.headers['x-admin-token'] ||
    (req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null);

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({
      message: '🔒 กรุณาเข้าสู่ระบบหลังบ้านด้วยรหัส Admin PIN ก่อนดำเนินการ',
    });
  }
  req.admin = decoded;
  next();
}

function requireCronSecret(req, res, next) {
  const configuredSecret = process.env.CRON_SECRET;
  const providedSecret = req.headers['x-cron-secret'] || req.query.secret;

  if (!configuredSecret) {
    // อนุญาตเฉพาะ local หรือผ่าน admin token หากยังไม่ได้ตั้ง CRON_SECRET
    const adminToken = req.headers['x-admin-token'];
    if (verifyToken(adminToken)) {
      return next();
    }
    return res.status(503).json({
      message: '⚠️ ยังไม่ได้ตั้งค่า CRON_SECRET ใน Environment Variables',
    });
  }

  if (!providedSecret || providedSecret !== configuredSecret) {
    return res.status(401).json({ message: '🔒 Cron secret ไม่ถูกต้อง' });
  }
  next();
}

module.exports = {
  createAdminToken,
  verifyAdminPin,
  verifyToken,
  requireAdmin,
  requireCronSecret,
  isDefaultPin: () => !process.env.ADMIN_PIN,
};
