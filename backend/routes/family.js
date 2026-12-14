const express = require('express');
const { getDb } = require('../config/firebase');
const { getAllProfiles, getProfileById, toPublicProfile } = require('../services/profileService');
const { dispatchNotification } = require('../services/notificationService');
const {
  getPressureAssessment,
  formatThaiDateTime,
  getThaiDateKey,
  calculateStreak,
} = require('../utils/pressure');

const router = express.Router();

const REACTION_LABELS = {
  love: '❤️ เป็นห่วงนะ',
  clap: '👏 เก่งมาก!',
  water: '💧 ดื่มน้ำเยอะๆ นะ',
  hug: '🫂 กอดๆ น้า',
};

// กระดานครอบครัว: ดึงสถานะของสมาชิกทั้งบ้านใน 1 ครั้ง
router.get('/family/overview', async (req, res) => {
  try {
    const db = getDb();
    const [profiles, bpSnapshot] = await Promise.all([
      getAllProfiles(),
      db.collection('blood_pressure').orderBy('timestamp', 'desc').limit(120).get(),
    ]);

    const todayKey = getThaiDateKey(new Date());
    const entriesByUser = {};
    const recentFeed = [];

    bpSnapshot.docs.forEach((doc) => {
      const d = doc.data();
      if (!entriesByUser[d.userId]) {
        entriesByUser[d.userId] = [];
      }
      const formatted = {
        id: doc.id,
        userId: d.userId,
        systolic: d.systolic,
        diastolic: d.diastolic,
        pulse: d.pulse ?? null,
        feeling: d.feeling || null,
        note: d.note || null,
        tookMedication: Boolean(d.tookMedication),
        assessment: d.assessment || getPressureAssessment(d.systolic, d.diastolic),
        reactions: Array.isArray(d.reactions) ? d.reactions : [],
        date: formatThaiDateTime(d.timestamp),
        dateKey: getThaiDateKey(d.timestamp),
        timestamp: d.timestamp,
      };
      entriesByUser[d.userId].push(formatted);
      if (recentFeed.length < 15) {
        recentFeed.push(formatted);
      }
    });

    const profileMap = profiles.reduce((acc, p) => {
      acc[p.id] = toPublicProfile(p);
      return acc;
    }, {});

    const members = profiles.map((p) => {
      const userEntries = entriesByUser[p.id] || [];
      const latest = userEntries[0] || null;
      const checkedInToday = userEntries.some((e) => e.dateKey === todayKey);
      const streak = calculateStreak(userEntries.map((e) => e.timestamp));

      return {
        profile: toPublicProfile(p),
        checkedInToday,
        streak,
        latestEntry: latest
          ? {
              id: latest.id,
              systolic: latest.systolic,
              diastolic: latest.diastolic,
              pulse: latest.pulse,
              feeling: latest.feeling,
              note: latest.note,
              tookMedication: latest.tookMedication,
              assessment: latest.assessment,
              date: latest.date,
              reactions: latest.reactions,
            }
          : null,
      };
    });

    const enrichedFeed = recentFeed.map((item) => ({
      id: item.id,
      userId: item.userId,
      author: profileMap[item.userId] || { id: item.userId, displayName: item.userId, emoji: '😊' },
      systolic: item.systolic,
      diastolic: item.diastolic,
      pulse: item.pulse,
      feeling: item.feeling,
      note: item.note,
      tookMedication: item.tookMedication,
      assessment: item.assessment,
      date: item.date,
      reactions: item.reactions.map((r) => ({
        ...r,
        fromName: profileMap[r.fromUserId]?.displayName || r.fromUserId,
        fromAvatar: profileMap[r.fromUserId]?.avatar || null,
      })),
    }));

    const checkedInCount = members.filter((m) => m.checkedInToday).length;

    res.status(200).json({
      todayKey,
      checkedInCount,
      totalMembers: members.length,
      members,
      recentFeed: enrichedFeed,
    });
  } catch (error) {
    console.error('❌ ดึงข้อมูลกระดานครอบครัวไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงข้อมูลกระดานครอบครัวได้' });
  }
});

// ส่งกำลังใจหรือโน้ตห่วงใยให้บันทึกของคนในครอบครัว
router.post('/pressures/:id/react', async (req, res) => {
  const { id } = req.params;
  const { fromUserId, type, message } = req.body;

  if (!fromUserId || typeof fromUserId !== 'string') {
    return res.status(400).json({ message: '⚠️ กรุณาระบุผู้ส่งกำลังใจ' });
  }

  const reactionType = REACTION_LABELS[type] ? type : 'love';
  const cleanMessage = typeof message === 'string' ? message.trim().slice(0, 160) : '';

  try {
    const db = getDb();
    const [senderProfile, docSnap] = await Promise.all([
      getProfileById(fromUserId),
      db.collection('blood_pressure').doc(id).get(),
    ]);

    if (!senderProfile) {
      return res.status(404).json({ message: '⚠️ ไม่พบโปรไฟล์ผู้ส่ง' });
    }
    if (!docSnap.exists) {
      return res.status(404).json({ message: '⚠️ ไม่พบบันทึกความดันที่ต้องการส่งกำลังใจ' });
    }

    const entryData = docSnap.data();
    const existingReactions = Array.isArray(entryData.reactions) ? entryData.reactions : [];

    const newReaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fromUserId,
      type: reactionType,
      label: REACTION_LABELS[reactionType],
      message: cleanMessage,
      createdAt: formatThaiDateTime(new Date()),
    };

    const updatedReactions = [...existingReactions.slice(-19), newReaction];
    await db.collection('blood_pressure').doc(id).update({ reactions: updatedReactions });

    // ส่งแจ้งเตือนไปหาเจ้าของบันทึก (ถ้าไม่ได้กดให้ตัวเอง)
    if (entryData.userId && entryData.userId !== fromUserId) {
      const targetProfile = await getProfileById(entryData.userId);
      const targetName = targetProfile?.displayName || entryData.userId;
      const bodyText = cleanMessage
        ? `${senderProfile.displayName} ส่ง ${REACTION_LABELS[reactionType]} ถึง${targetName}: "${cleanMessage}"`
        : `${senderProfile.displayName} ส่ง ${REACTION_LABELS[reactionType]} ให้บันทึกความดันของคุณ`;

      dispatchNotification({
        title: `💌 กำลังใจจาก ${senderProfile.displayName}`,
        body: bodyText,
        category: 'care',
        targetUserIds: [entryData.userId],
        senderUserId: fromUserId,
        channels: ['in_app', 'web_push', 'line'],
        metadata: { entryId: id, reactionType },
      }).catch((err) => console.warn('⚠️ ส่งแจ้งเตือนกำลังใจไม่สำเร็จ:', err.message));
    }

    res.status(201).json({
      message: '💌 ส่งกำลังใจเรียบร้อยแล้ว!',
      reaction: {
        ...newReaction,
        fromName: senderProfile.displayName,
        fromAvatar: senderProfile.avatar,
      },
    });
  } catch (error) {
    console.error('❌ ส่งกำลังใจไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถส่งกำลังใจได้' });
  }
});

module.exports = router;
