const express = require('express');
const {
  getUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getVapidPublicKey,
} = require('../services/notificationService');
const { addPushSubscription } = require('../services/profileService');

const router = express.Router();

// ดึงแจ้งเตือน In-App ของสมาชิก
router.get('/notifications/user/:userId', async (req, res) => {
  try {
    const notifications = await getUserNotifications(req.params.userId, 30);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.status(200).json({ unreadCount, notifications });
  } catch (error) {
    console.error('❌ ดึงแจ้งเตือนไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงรายการแจ้งเตือนได้' });
  }
});

// ทำเครื่องหมายว่าอ่านแล้ว 1 รายการ
router.patch('/notifications/:id/read', async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId' });
  }
  try {
    const ok = await markNotificationRead(req.params.id, userId);
    if (!ok) {
      return res.status(404).json({ message: '⚠️ ไม่พบรายการแจ้งเตือนนี้' });
    }
    res.status(200).json({ message: '✅ อ่านแล้ว' });
  } catch (error) {
    console.error('❌ อัปเดตสถานะอ่านไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถอัปเดตสถานะได้' });
  }
});

// ทำเครื่องหมายว่าอ่านทั้งหมดแล้ว
router.patch('/notifications/user/:userId/read-all', async (req, res) => {
  try {
    const updatedCount = await markAllNotificationsRead(req.params.userId);
    res.status(200).json({ message: '✅ อ่านทั้งหมดแล้ว', updatedCount });
  } catch (error) {
    console.error('❌ อัปเดตอ่านทั้งหมดไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถอัปเดตสถานะได้' });
  }
});

// ดึง VAPID Public Key สำหรับสมัคร Web Push (PWA)
router.get('/push/vapid-public-key', (req, res) => {
  const publicKey = getVapidPublicKey();
  res.status(200).json({
    enabled: Boolean(publicKey),
    publicKey,
  });
});

// บันทึก Web Push Subscription ของอุปกรณ์
router.post('/push/subscribe', async (req, res) => {
  const { userId, subscription } = req.body;
  if (!userId || !subscription?.endpoint || !subscription?.keys) {
    return res.status(400).json({ message: '⚠️ ข้อมูล Push Subscription ไม่ครบถ้วน' });
  }
  try {
    const count = await addPushSubscription(userId, subscription);
    if (count === null) {
      return res.status(404).json({ message: '⚠️ ไม่พบสมาชิกนี้ในระบบ' });
    }
    res.status(201).json({
      message: '🔔 เปิดรับแจ้งเตือนบนอุปกรณ์นี้เรียบร้อยแล้ว!',
      deviceCount: count,
    });
  } catch (error) {
    console.error('❌ บันทึก Push Subscription ไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถบันทึกการตั้งค่าแจ้งเตือนได้' });
  }
});

module.exports = router;
