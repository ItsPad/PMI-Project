const crypto = require('crypto');
const { getDb } = require('../config/firebase');
const { formatThaiDateTime } = require('../utils/pressure');

const MEDIA_COLLECTION = 'chat_media';
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 750 * 1024; // 750 KB หลังบีบอัด (ปลอดภัยกับ Firestore 1MB limit)

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

async function uploadToCloudinary(dataUri) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'pmi-family';

  const sigBase = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(sigBase).digest('hex');

  const form = new URLSearchParams();
  form.append('file', dataUri);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Cloudinary upload failed: ${errText.slice(0, 120)}`);
  }

  const json = await res.json();
  return json.secure_url;
}

/**
 * อัปโหลดรูปภาพ (รับ dataUrl ที่บีบอัดมาจากฝั่ง Frontend)
 * - ถ้าตั้งค่า Cloudinary env ไว้ จะอัปโหลดไป Cloudinary (25 GB ฟรี)
 * - ถ้าไม่ได้ตั้ง จะเก็บใน Firestore Collection `chat_media` อัตโนมัติ (ใช้งานได้ทันที)
 */
async function saveMedia({
  uploaderId,
  dataUrl,
  caption = '',
  roomId = 'family',
  isPublicAlbum = true,
}) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    throw new Error('กรุณาเลือกรูปภาพก่อนอัปโหลด');
  }

  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('รูปแบบไฟล์รูปภาพไม่ถูกต้อง');
  }

  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];

  if (!ALLOWED_MIME.includes(mimeType)) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPEG, PNG, WebP หรือ GIF');
  }

  const byteSize = Buffer.byteLength(base64Data, 'base64');
  if (byteSize > MAX_BYTES) {
    throw new Error('ไฟล์รูปภาพมีขนาดใหญ่เกินไป (กรุณาย่อรูปไม่เกิน 750 KB)');
  }

  const db = getDb();
  const now = new Date();
  let storageDriver = 'firestore';
  let externalUrl = null;

  if (isCloudinaryConfigured()) {
    externalUrl = await uploadToCloudinary(dataUrl);
    storageDriver = 'cloudinary';
  }

  const docPayload = {
    uploaderId,
    roomId,
    isPublicAlbum: Boolean(isPublicAlbum),
    caption: typeof caption === 'string' ? caption.trim().slice(0, 160) : '',
    mimeType,
    storageDriver,
    externalUrl,
    // เก็บ base64 เฉพาะเมื่อใช้โหมด firestore
    dataBase64: storageDriver === 'firestore' ? base64Data : null,
    byteSize,
    createdAt: now,
  };

  const docRef = await db.collection(MEDIA_COLLECTION).add(docPayload);

  return {
    id: docRef.id,
    imageUrl: externalUrl || `/api/media/${docRef.id}`,
    storageDriver,
    caption: docPayload.caption,
    createdAtFormatted: formatThaiDateTime(now),
  };
}

async function getMediaById(mediaId) {
  const db = getDb();
  const snap = await db.collection(MEDIA_COLLECTION).doc(mediaId).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

async function getFamilyAlbum(limitCount = 40) {
  const db = getDb();
  const snap = await db
    .collection(MEDIA_COLLECTION)
    .orderBy('createdAt', 'desc')
    .limit(limitCount * 2)
    .get();

  return snap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .filter((item) => item.isPublicAlbum !== false)
    .slice(0, limitCount)
    .map((item) => ({
      id: item.id,
      uploaderId: item.uploaderId,
      caption: item.caption || '',
      imageUrl: item.externalUrl || `/api/media/${item.id}`,
      createdAtFormatted: formatThaiDateTime(item.createdAt),
    }));
}

module.exports = {
  saveMedia,
  getMediaById,
  getFamilyAlbum,
  getActiveStorageDriver: () => (isCloudinaryConfigured() ? 'cloudinary' : 'firestore'),
};
