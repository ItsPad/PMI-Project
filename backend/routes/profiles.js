const express = require('express');
const {
  getAllProfiles,
  getProfileById,
  updateProfile,
  toPublicProfile,
} = require('../services/profileService');
const { AVATAR_CATALOG } = require('../utils/avatarCatalog');

const router = express.Router();

// ดึงแคตตาล็อกของแต่งตัวทั้งหมด
router.get('/avatar-catalog', (req, res) => {
  res.status(200).json(AVATAR_CATALOG);
});

// ดึงโปรไฟล์สมาชิกทุกคนในครอบครัว
router.get('/profiles', async (req, res) => {
  try {
    const profiles = await getAllProfiles();
    res.status(200).json(profiles.map(toPublicProfile));
  } catch (error) {
    console.error('❌ ดึงข้อมูลโปรไฟล์ไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงข้อมูลโปรไฟล์ครอบครัวได้' });
  }
});

// ดึงโปรไฟล์รายบุคคล
router.get('/profiles/:userId', async (req, res) => {
  try {
    const profile = await getProfileById(req.params.userId);
    if (!profile) {
      return res.status(404).json({ message: '⚠️ ไม่พบโปรไฟล์ที่ต้องการ' });
    }
    res.status(200).json(toPublicProfile(profile));
  } catch (error) {
    console.error('❌ ดึงโปรไฟล์ไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงโปรไฟล์ได้' });
  }
});

// อัปเดต Username (displayName), คำบรรยาย (role) และชุดแต่งตัวอวตาร
router.patch('/profiles/:userId', async (req, res) => {
  const { userId } = req.params;
  const { displayName, role, moodStatus, avatar, reminderEnabled } = req.body;

  try {
    const existing = await getProfileById(userId);
    if (!existing) {
      return res.status(404).json({ message: '⚠️ ไม่พบโปรไฟล์ที่ต้องการแก้ไข' });
    }

    const updated = await updateProfile(userId, {
      displayName,
      role,
      moodStatus,
      avatar,
      reminderEnabled,
    });

    res.status(200).json({
      message: '✨ บันทึกโปรไฟล์และชุดแต่งตัวเรียบร้อยแล้ว!',
      profile: toPublicProfile(updated),
    });
  } catch (error) {
    console.error('❌ อัปเดตโปรไฟล์ไม่สำเร็จ:', error.message);
    const status = error.message.includes('ความยาว') || error.message.includes('ไม่เกิน') ? 400 : 500;
    res.status(status).json({ message: `⚠️ ${error.message}` });
  }
});

module.exports = router;
