const express = require('express');
const {
  verifyAdminPin,
  createAdminToken,
  requireAdmin,
  isDefaultPin,
} = require('../middleware/adminAuth');
const {
  getChannelCapabilities,
  dispatchNotification,
  getNotificationLogs,
} = require('../services/notificationService');
const {
  listSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  processDueSchedules,
} = require('../services/scheduleService');
const { getAllProfiles, updateProfile } = require('../services/profileService');

const router = express.Router();

// เข้าสู่ระบบหลังบ้านด้วย Admin PIN
router.post('/login', (req, res) => {
  const { pin } = req.body;
  if (!verifyAdminPin(String(pin || ''))) {
    return res.status(401).json({ message: '❌ รหัส Admin PIN ไม่ถูกต้อง' });
  }
  const token = createAdminToken('admin');
  res.status(200).json({
    message: '✅ เข้าสู่ระบบหลังบ้านเรียบร้อย',
    token,
    usingDefaultPin: isDefaultPin(),
  });
});

// ทุก route ด้านล่างต้องผ่าน Admin Auth
router.use(requireAdmin);

// สถานะช่องทางการแจ้งเตือนและภาพรวมระบบหลังบ้าน
router.get('/status', async (req, res) => {
  try {
    const [profiles, schedules, logs] = await Promise.all([
      getAllProfiles(true),
      listSchedules(),
      getNotificationLogs(10),
    ]);
    res.status(200).json({
      channels: getChannelCapabilities(),
      usingDefaultPin: isDefaultPin(),
      memberCount: profiles.length,
      scheduleCount: schedules.length,
      activeScheduleCount: schedules.filter((s) => s.enabled).length,
      recentLogCount: logs.length,
    });
  } catch (error) {
    console.error('❌ ดึงสถานะหลังบ้านไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงสถานะระบบหลังบ้านได้' });
  }
});

// ส่งแจ้งเตือนทันที (Broadcast หรือระบุรายคน)
router.post('/notifications/send', async (req, res) => {
  const { title, body, category, targetUserIds, channels } = req.body;

  if (!title || !body) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุหัวข้อและข้อความแจ้งเตือน' });
  }

  const validChannels = ['in_app', 'discord', 'line', 'web_push'];
  const selectedChannels = Array.isArray(channels)
    ? channels.filter((c) => validChannels.includes(c))
    : ['in_app', 'discord', 'line', 'web_push'];

  if (selectedChannels.length === 0) {
    return res.status(400).json({ message: '⚠️ กรุณาเลือกอย่างน้อย 1 ช่องทางจัดส่ง' });
  }

  const resolvedTargets =
    Array.isArray(targetUserIds) && targetUserIds.length > 0 ? targetUserIds : ['all'];

  try {
    const notification = await dispatchNotification({
      title: String(title).trim().slice(0, 120),
      body: String(body).trim().slice(0, 500),
      category: category || 'broadcast',
      targetUserIds: resolvedTargets,
      senderUserId: 'admin',
      channels: selectedChannels,
    });

    res.status(201).json({
      message: '🚀 ส่งแจ้งเตือนเรียบร้อยแล้ว!',
      notification,
    });
  } catch (error) {
    console.error('❌ ส่งแจ้งเตือนจากหลังบ้านไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ เกิดข้อผิดพลาดในการส่งแจ้งเตือน' });
  }
});

// ประวัติการส่งแจ้งเตือน (Delivery Logs)
router.get('/notifications/logs', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 40, 1), 100);
    const logs = await getNotificationLogs(limit);
    res.status(200).json(logs);
  } catch (error) {
    console.error('❌ ดึงประวัติแจ้งเตือนไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงประวัติแจ้งเตือนได้' });
  }
});

// ส่งซ้ำจากรายการเดิม
router.post('/notifications/:id/retry', async (req, res) => {
  try {
    const logs = await getNotificationLogs(100);
    const original = logs.find((l) => l.id === req.params.id);
    if (!original) {
      return res.status(404).json({ message: '⚠️ ไม่พบประวัติแจ้งเตือนที่ต้องการส่งซ้ำ' });
    }
    const resent = await dispatchNotification({
      title: original.title,
      body: original.body,
      category: original.category,
      targetUserIds: original.targetUserIds,
      senderUserId: 'admin',
      channels: original.channels,
      metadata: { retryOf: original.id },
    });
    res.status(201).json({
      message: '🔄 ส่งแจ้งเตือนซ้ำเรียบร้อยแล้ว!',
      notification: resent,
    });
  } catch (error) {
    console.error('❌ ส่งแจ้งเตือนซ้ำไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถส่งแจ้งเตือนซ้ำได้' });
  }
});

// --- จัดการตารางแจ้งเตือนอัตโนมัติ (Schedules) ---
router.get('/schedules', async (req, res) => {
  try {
    const schedules = await listSchedules();
    res.status(200).json(schedules);
  } catch (error) {
    console.error('❌ ดึงตารางแจ้งเตือนไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงตารางแจ้งเตือนได้' });
  }
});

router.post('/schedules', async (req, res) => {
  try {
    const created = await createSchedule(req.body);
    res.status(201).json({
      message: '⏰ สร้างตารางแจ้งเตือนเรียบร้อย!',
      schedule: created,
    });
  } catch (error) {
    res.status(400).json({ message: `⚠️ ${error.message}` });
  }
});

router.patch('/schedules/:id', async (req, res) => {
  try {
    const updated = await updateSchedule(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ message: '⚠️ ไม่พบตารางแจ้งเตือนนี้' });
    }
    res.status(200).json({
      message: '✅ อัปเดตตารางแจ้งเตือนแล้ว',
      schedule: updated,
    });
  } catch (error) {
    res.status(400).json({ message: `⚠️ ${error.message}` });
  }
});

router.delete('/schedules/:id', async (req, res) => {
  try {
    await deleteSchedule(req.params.id);
    res.status(200).json({ message: '🗑️ ลบตารางแจ้งเตือนเรียบร้อย' });
  } catch (error) {
    res.status(500).json({ message: '❌ ไม่สามารถลบตารางแจ้งเตือนได้' });
  }
});

// ทดสอบรันตารางแจ้งเตือนทันที (ทั้งหมดที่ถึงเวลา หรือระบุ scheduleId)
router.post('/schedules/run-now', async (req, res) => {
  try {
    const { scheduleId } = req.body || {};
    const report = await processDueSchedules({ forceScheduleId: scheduleId || null });
    res.status(200).json({
      message: `✅ ตรวจสอบและประมวลผลแล้ว (${report.processedCount} รายการ)`,
      report,
    });
  } catch (error) {
    console.error('❌ รันตารางแจ้งเตือนไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ เกิดข้อผิดพลาดในการรันตารางแจ้งเตือน' });
  }
});

// --- จัดการข้อมูลสมาชิกและช่องทางแจ้งเตือน (LINE User ID / Reminder Toggle) ---
router.get('/users', async (req, res) => {
  try {
    const profiles = await getAllProfiles(true);
    res.status(200).json(
      profiles.map((p) => ({
        id: p.id,
        displayName: p.displayName,
        role: p.role,
        emoji: p.emoji,
        avatar: p.avatar,
        isAdmin: p.isAdmin,
        lineUserId: p.lineUserId || '',
        reminderEnabled: p.reminderEnabled !== false,
        pushDeviceCount: (p.pushSubscriptions || []).length,
      }))
    );
  } catch (error) {
    console.error('❌ ดึงข้อมูลสมาชิกไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงข้อมูลสมาชิกได้' });
  }
});

router.patch('/users/:userId', async (req, res) => {
  const { userId } = req.params;
  const { lineUserId, reminderEnabled, displayName, role } = req.body;
  try {
    const updated = await updateProfile(userId, {
      lineUserId,
      reminderEnabled,
      displayName,
      role,
    });
    if (!updated) {
      return res.status(404).json({ message: '⚠️ ไม่พบสมาชิกนี้' });
    }
    res.status(200).json({
      message: '✅ อัปเดตการตั้งค่าสมาชิกแล้ว',
      user: {
        id: updated.id,
        displayName: updated.displayName,
        role: updated.role,
        lineUserId: updated.lineUserId || '',
        reminderEnabled: updated.reminderEnabled !== false,
        pushDeviceCount: (updated.pushSubscriptions || []).length,
      },
    });
  } catch (error) {
    res.status(400).json({ message: `⚠️ ${error.message}` });
  }
});

module.exports = router;
