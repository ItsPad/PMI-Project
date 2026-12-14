const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

let db = null;

function loadServiceAccount() {
  // 1. รองรับ JSON string จาก Environment Variable (เหมาะสำหรับ Render / Cloud)
  const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (serviceAccountString) {
    return {
      credential: JSON.parse(serviceAccountString),
      source: 'FIREBASE_SERVICE_ACCOUNT (env)',
    };
  }

  // 2. รองรับชื่อไฟล์ JSON ในโฟลเดอร์ backend/ (เหมาะสำหรับ Local Development)
  const filename = process.env.FIREBASE_SERVICE_ACCOUNT_FILENAME;
  if (filename) {
    const filePath = path.isAbsolute(filename)
      ? filename
      : path.join(__dirname, '..', filename);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      return {
        credential: JSON.parse(raw),
        source: `file: ${filename}`,
      };
    }
    throw new Error(`ไม่พบไฟล์ Service Account ที่ ${filePath}`);
  }

  throw new Error(
    'ไม่พบ FIREBASE_SERVICE_ACCOUNT หรือ FIREBASE_SERVICE_ACCOUNT_FILENAME ใน Environment Variables'
  );
}

function initFirebase() {
  if (db) return db;

  const { credential, source } = loadServiceAccount();
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(credential),
    });
  }
  db = admin.firestore();
  console.log(`✅ เชื่อมต่อ Firebase Firestore เรียบร้อยแล้ว (${source})`);
  return db;
}

module.exports = {
  initFirebase,
  admin,
  getDb: () => {
    if (!db) {
      return initFirebase();
    }
    return db;
  },
};
