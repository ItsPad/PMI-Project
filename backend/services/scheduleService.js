const { getDb } = require('../config/firebase');
const { getAllProfiles } = require('./profileService');
const { dispatchNotification } = require('./notificationService');
const { getThaiNowInfo, getThaiDateKey, formatThaiDateTime } = require('../utils/pressure');

const SCHEDULES_COLLECTION = 'notification_schedules';

function parseHHMMToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = timeStr.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

async function listSchedules() {
  const db = getDb();
  const snapshot = await db.collection(SCHEDULES_COLLECTION).get();
  return snapshot.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        name: d.name || 'การแจ้งเตือนอัตโนมัติ',
        title: d.title || '',
        body: d.body || '',
        timeOfDay: d.timeOfDay || '08:00',
        daysOfWeek: Array.isArray(d.daysOfWeek) ? d.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
        targetUserIds: Array.isArray(d.targetUserIds) ? d.targetUserIds : ['all'],
        channels: Array.isArray(d.channels) ? d.channels : ['in_app', 'discord', 'line', 'web_push'],
        onlyIfNotLoggedToday: Boolean(d.onlyIfNotLoggedToday),
        enabled: d.enabled !== false,
        lastRunDate: d.lastRunDate || null,
        lastRunAt: d.lastRunAt ? formatThaiDateTime(d.lastRunAt) : null,
      };
    })
    .sort((a, b) => a.timeOfDay.localeCompare(b.timeOfDay));
}

async function createSchedule(input) {
  const db = getDb();
  if (parseHHMMToMinutes(input.timeOfDay) === null) {
    throw new Error('รูปแบบเวลาต้องเป็น HH:MM (เช่น 08:00 หรือ 20:30)');
  }
  if (!input.title || !input.body) {
    throw new Error('กรุณาระบุหัวข้อและข้อความแจ้งเตือน');
  }

  const payload = {
    name: (input.name || input.title).trim(),
    title: input.title.trim(),
    body: input.body.trim(),
    timeOfDay: input.timeOfDay.trim(),
    daysOfWeek: Array.isArray(input.daysOfWeek) && input.daysOfWeek.length > 0
      ? input.daysOfWeek.map(Number)
      : [0, 1, 2, 3, 4, 5, 6],
    targetUserIds: Array.isArray(input.targetUserIds) && input.targetUserIds.length > 0
      ? input.targetUserIds
      : ['all'],
    channels: Array.isArray(input.channels) && input.channels.length > 0
      ? input.channels
      : ['in_app', 'discord', 'line', 'web_push'],
    onlyIfNotLoggedToday: Boolean(input.onlyIfNotLoggedToday),
    enabled: input.enabled !== false,
    lastRunDate: null,
    lastRunAt: null,
    createdAt: new Date(),
  };

  const ref = await db.collection(SCHEDULES_COLLECTION).add(payload);
  return { id: ref.id, ...payload };
}

async function updateSchedule(id, updates) {
  const db = getDb();
  const ref = db.collection(SCHEDULES_COLLECTION).doc(id);
  const existing = await ref.get();
  if (!existing.exists) return null;

  const payload = { updatedAt: new Date() };
  if (typeof updates.name === 'string') payload.name = updates.name.trim();
  if (typeof updates.title === 'string') payload.title = updates.title.trim();
  if (typeof updates.body === 'string') payload.body = updates.body.trim();
  if (typeof updates.timeOfDay === 'string') {
    if (parseHHMMToMinutes(updates.timeOfDay) === null) {
      throw new Error('รูปแบบเวลาต้องเป็น HH:MM');
    }
    payload.timeOfDay = updates.timeOfDay.trim();
  }
  if (Array.isArray(updates.daysOfWeek)) payload.daysOfWeek = updates.daysOfWeek.map(Number);
  if (Array.isArray(updates.targetUserIds)) payload.targetUserIds = updates.targetUserIds;
  if (Array.isArray(updates.channels)) payload.channels = updates.channels;
  if (typeof updates.onlyIfNotLoggedToday === 'boolean') {
    payload.onlyIfNotLoggedToday = updates.onlyIfNotLoggedToday;
  }
  if (typeof updates.enabled === 'boolean') payload.enabled = updates.enabled;

  await ref.update(payload);
  const updated = await ref.get();
  return { id: updated.id, ...updated.data() };
}

async function deleteSchedule(id) {
  const db = getDb();
  await db.collection(SCHEDULES_COLLECTION).doc(id).delete();
  return true;
}

// หา userId ที่บันทึกความดันวันนี้แล้ว (เวลาไทย)
async function getUsersLoggedToday(todayKey) {
  const db = getDb();
  const snapshot = await db
    .collection('blood_pressure')
    .orderBy('timestamp', 'desc')
    .limit(60)
    .get();

  const loggedToday = new Set();
  snapshot.docs.forEach((doc) => {
    const d = doc.data();
    if (d.timestamp && getThaiDateKey(d.timestamp) === todayKey) {
      loggedToday.add(d.userId);
    }
  });
  return loggedToday;
}

// ประมวลผลตารางเวลาทั้งหมด (เรียกจาก External Cron หรือปุ่มรันทดสอบในหน้า Admin)
async function processDueSchedules({ forceScheduleId = null } = {}) {
  const db = getDb();
  const nowInfo = getThaiNowInfo(new Date());
  const schedules = await listSchedules();
  const allProfiles = await getAllProfiles();
  const loggedTodaySet = await getUsersLoggedToday(nowInfo.dateKey);

  const results = [];

  for (const sched of schedules) {
    const isForced = forceScheduleId && sched.id === forceScheduleId;

    if (!isForced) {
      if (!sched.enabled) continue;
      if (sched.lastRunDate === nowInfo.dateKey) continue; // ส่งไปแล้ววันนี้
      if (!sched.daysOfWeek.includes(nowInfo.dayOfWeek)) continue;

      const schedMinutes = parseHHMMToMinutes(sched.timeOfDay);
      if (schedMinutes === null) continue;
      // รันเมื่อถึงเวลาหรือเลยมาไม่เกิน 60 นาที (รองรับ Cron ที่ยิงทุก 15-30 นาที)
      const diff = nowInfo.totalMinutes - schedMinutes;
      if (diff < 0 || diff > 60) continue;
    }

    // กรองผู้รับที่เปิดรับการแจ้งเตือน
    let candidateProfiles = sched.targetUserIds.includes('all')
      ? allProfiles
      : allProfiles.filter((p) => sched.targetUserIds.includes(p.id));

    candidateProfiles = candidateProfiles.filter((p) => p.reminderEnabled !== false);

    if (sched.onlyIfNotLoggedToday) {
      candidateProfiles = candidateProfiles.filter((p) => !loggedTodaySet.has(p.id));
    }

    if (candidateProfiles.length === 0) {
      results.push({
        scheduleId: sched.id,
        name: sched.name,
        status: 'skipped',
        reason: 'ทุกคนวัดความดันวันนี้เรียบร้อยแล้ว หรือปิดรับแจ้งเตือน',
      });
      if (!isForced) {
        await db.collection(SCHEDULES_COLLECTION).doc(sched.id).update({
          lastRunDate: nowInfo.dateKey,
          lastRunAt: new Date(),
        });
      }
      continue;
    }

    const recipientNames = candidateProfiles.map((p) => p.displayName).join(', ');
    const targetIds =
      candidateProfiles.length === allProfiles.length && sched.targetUserIds.includes('all')
        ? ['all']
        : candidateProfiles.map((p) => p.id);

    const personalizedBody = sched.onlyIfNotLoggedToday
      ? `${sched.body}\n(รอเช็คอินวันนี้: ${recipientNames})`
      : sched.body;

    const notif = await dispatchNotification({
      title: sched.title,
      body: personalizedBody,
      category: 'reminder',
      targetUserIds: targetIds,
      senderUserId: 'scheduler',
      channels: sched.channels,
      metadata: { scheduleId: sched.id, scheduleName: sched.name },
    });

    if (!isForced) {
      await db.collection(SCHEDULES_COLLECTION).doc(sched.id).update({
        lastRunDate: nowInfo.dateKey,
        lastRunAt: new Date(),
      });
    }

    results.push({
      scheduleId: sched.id,
      name: sched.name,
      status: 'sent',
      notificationId: notif.id,
      recipients: recipientNames,
      deliveryStatus: notif.deliveryStatus,
    });
  }

  return {
    checkedAtThai: `${nowInfo.dateKey} ${nowInfo.timeHHMM}`,
    processedCount: results.length,
    results,
  };
}

module.exports = {
  listSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  processDueSchedules,
};
