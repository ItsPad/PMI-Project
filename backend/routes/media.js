const express = require('express');
const {
  saveMedia,
  getMediaById,
  getFamilyAlbum,
  getActiveStorageDriver,
} = require('../services/mediaStorage');
const { getAllProfiles, toPublicProfile } = require('../services/profileService');

const router = express.Router();

// อัปโหลดรูปภาพลงอัลบั้มครอบครัวโดยตรง
router.post('/media/upload', async (req, res) => {
  const { uploaderId, dataUrl, caption = '' } = req.body;
  if (!uploaderId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุผู้อัปโหลด' });
  }

  try {
    const saved = await saveMedia({
      uploaderId,
      dataUrl,
      caption,
      roomId: 'family',
      isPublicAlbum: true,
    });
    res.status(201).json({
      message: '📸 อัปโหลดรูปลงอัลบั้มครอบครัวเรียบร้อย!',
      media: saved,
    });
  } catch (error) {
    res.status(400).json({ message: `⚠️ ${error.message}` });
  }
});

// เสิร์ฟรูปภาพจาก Firestore (หรือ redirect หากใช้ Cloudinary)
router.get('/media/:id', async (req, res) => {
  try {
    const media = await getMediaById(req.params.id);
    if (!media) {
      return res.status(404).send('Image not found');
    }

    if (media.externalUrl) {
      return res.redirect(302, media.externalUrl);
    }

    if (!media.dataBase64) {
      return res.status(404).send('Image data missing');
    }

    const buffer = Buffer.from(media.dataBase64, 'base64');
    res.setHeader('Content-Type', media.mimeType || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(buffer);
  } catch (error) {
    console.error('❌ โหลดรูปภาพไม่สำเร็จ:', error.message);
    res.status(500).send('Failed to load image');
  }
});

// ดึงอัลบั้มความทรงจำของครอบครัว
router.get('/album', async (req, res) => {
  try {
    const [items, profiles] = await Promise.all([getFamilyAlbum(50), getAllProfiles()]);
    const profileMap = profiles.reduce((acc, p) => {
      acc[p.id] = toPublicProfile(p);
      return acc;
    }, {});

    const photos = items.map((item) => ({
      ...item,
      uploader: profileMap[item.uploaderId] || { id: item.uploaderId, displayName: item.uploaderId },
    }));

    res.status(200).json({
      storageDriver: getActiveStorageDriver(),
      photos,
    });
  } catch (error) {
    console.error('❌ โหลดอัลบั้มไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถโหลดอัลบั้มรูปครอบครัวได้' });
  }
});

module.exports = router;
