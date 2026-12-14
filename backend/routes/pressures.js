const express = require('express');
const { getDb } = require('../config/firebase');
const { getDisplayName, updateProfile, getProfileById } = require('../services/profileService');
const { notifyPressureSubmission } = require('../services/notificationService');
const {
  getPressureAssessment,
  isUrgentReading,
  formatThaiDateTime,
  calculateStreak,
} = require('../utils/pressure');
const { getUnlockedItemIdsByStreak } = require('../utils/avatarCatalog');
const { FAMILY_ROOM_ID, createChatMessage } = require('../utils/chatHelpers');

const router = express.Router();

function formatPressureDoc(doc) {
  const d = doc.data();
  const assessment = d.assessment || getPressureAssessment(d.systolic, d.diastolic);
  return {
    id: doc.id,
    userId: d.userId,
    systolic: d.systolic,
    diastolic: d.diastolic,
    pulse: d.pulse ?? null,
    feeling: d.feeling || null,
    note: d.note || null,
    tookMedication: Boolean(d.tookMedication),
    assessment,
    reactions: Array.isArray(d.reactions) ? d.reactions : [],
    date: formatThaiDateTime(d.timestamp),
    isoDate: d.timestamp?.toDate ? d.timestamp.toDate().toISOString() : null,
  };
}

// บันทึกข้อมูลความดันใหม่
router.post('/submit-pressure', async (req, res) => {
  const { systolic, diastolic, pulse, userId, feeling, note, tookMedication } = req.body;

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId' });
  }

  const profile = await getProfileById(userId);
  if (!profile) {
    return res.status(404).json({ message: '⚠️ ไม่พบสมาชิกครอบครัวนี้ในระบบ' });
  }

  if (
    typeof systolic !== 'number' ||
    typeof diastolic !== 'number' ||
    !Number.isFinite(systolic) ||
    !Number.isFinite(diastolic) ||
    systolic <= 0 ||
    diastolic <= 0 ||
    systolic > 300 ||
    diastolic > 200
  ) {
    return res.status(400).json({
      message: '⚠️ กรุณาระบุค่าความดันตัวบน (1-300) และตัวล่าง (1-200) ให้ถูกต้อง',
    });
  }

  let pulseVal = null;
  if (pulse !== undefined && pulse !== null && pulse !== '') {
    const parsedPulse = Number(pulse);
    if (!Number.isFinite(parsedPulse) || parsedPulse < 30 || parsedPulse > 220) {
      return res.status(400).json({ message: '⚠️ ค่าชีพจรต้องอยู่ระหว่าง 30 - 220 ครั้ง/นาที' });
    }
    pulseVal = Math.round(parsedPulse);
  }

  const noteValue = typeof note === 'string' && note.trim() ? note.trim().slice(0, 200) : null;
  const feelingValue = typeof feeling === 'string' && feeling.trim() ? feeling.trim().slice(0, 50) : null;
  const medValue = Boolean(tookMedication);

  try {
    const db = getDb();
    const timestamp = new Date();
    const { isUrgent, assessment } = isUrgentReading(systolic, diastolic, feelingValue);

    const docRef = await db.collection('blood_pressure').add({
      userId,
      systolic: Math.round(systolic),
      diastolic: Math.round(diastolic),
      pulse: pulseVal,
      feeling: feelingValue,
      note: noteValue,
      tookMedication: medValue,
      assessment,
      reactions: [],
      timestamp,
    });

    console.log(`✅ บันทึกข้อมูลของ ${userId} (ID: ${docRef.id}) เรียบร้อย`);

    // คำนวณ Streak และปลดล็อกของแต่งตัวพิเศษถ้าถึงเกณฑ์
    let streak = 1;
    let newlyUnlocked = [];
    try {
      const recentSnap = await db
        .collection('blood_pressure')
        .where('userId', '==', userId)
        .orderBy('timestamp', 'desc')
        .limit(40)
        .get();
      streak = calculateStreak(recentSnap.docs.map((d) => d.data().timestamp));
      const eligibleItems = getUnlockedItemIdsByStreak(streak);
      const currentUnlocked = profile.unlockedItems || [];
      newlyUnlocked = eligibleItems.filter((item) => !currentUnlocked.includes(item));
      if (newlyUnlocked.length > 0) {
        await updateProfile(userId, { unlockedItems: newlyUnlocked });
      }
    } catch (streakErr) {
      console.warn('⚠️ คำนวณ streak ไม่สำเร็จ:', streakErr.message);
    }

    const newEntry = {
      id: docRef.id,
      userId,
      systolic: Math.round(systolic),
      diastolic: Math.round(diastolic),
      pulse: pulseVal,
      feeling: feelingValue,
      note: noteValue,
      tookMedication: medValue,
      assessment,
      reactions: [],
      date: formatThaiDateTime(timestamp),
      isoDate: timestamp.toISOString(),
    };

    // ส่งแจ้งเตือนแบบ async (ไม่ให้ผู้ใช้ต้องรอ)
    getDisplayName(userId)
      .then((userName) => {
        if (isUrgent) {
          createChatMessage({
            roomId: FAMILY_ROOM_ID,
            senderId: userId,
            type: 'health_alert',
            text: `🚨 บันทึกความดัน ${newEntry.systolic}/${newEntry.diastolic} mmHg (${assessment})${feelingValue ? ` • รู้สึก: ${feelingValue}` : ''} — ฝากคนในบ้านทักถามไถ่กันหน่อยนะ 💚`,
          }).catch(() => {});
        }
        return notifyPressureSubmission({
          userId,
          userName,
          systolic: newEntry.systolic,
          diastolic: newEntry.diastolic,
          pulse: pulseVal,
          feeling: feelingValue,
          note: noteValue,
          tookMedication: medValue,
          assessment,
          isUrgent,
        });
      })
      .catch((notifyError) => {
        console.error('❌ เกิด Error ตอนส่งแจ้งเตือน:', notifyError.message);
      });

    res.status(201).json({
      message: isUrgent
        ? '✅ บันทึกเรียบร้อย และส่งแจ้งเตือนห่วงใยให้คนในบ้านแล้วนะ 💚'
        : '✅ บันทึกข้อมูลเรียบร้อย!',
      newEntry,
      streak,
      newlyUnlocked,
      isUrgent,
    });
  } catch (error) {
    console.error('❌ เกิดข้อผิดพลาดในการบันทึกข้อมูลลง Firestore:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถบันทึกข้อมูลลง Firebase ได้' });
  }
});

// ดึงประวัติความดันย้อนหลังตาม userId
router.get('/pressures/:userId', async (req, res) => {
  const { userId } = req.params;
  const limitCount = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 60);

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId ให้ถูกต้อง' });
  }

  try {
    const db = getDb();
    const snapshot = await db
      .collection('blood_pressure')
      .where('userId', '==', userId)
      .orderBy('timestamp', 'desc')
      .limit(limitCount)
      .get();

    if (snapshot.empty) {
      return res.status(200).json([]);
    }

    const data = snapshot.docs.map(formatPressureDoc);
    res.status(200).json(data);
  } catch (error) {
    console.error('❌ เกิดข้อผิดพลาดในการดึงข้อมูลย้อนหลัง:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงข้อมูลจาก Firestore ได้' });
  }
});

// คำนวณสถิติเฉลี่ย (7 ครั้งล่าสุด + Streak)
router.get('/stats/:userId', async (req, res) => {
  const { userId } = req.params;
  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId ให้ถูกต้อง' });
  }

  try {
    const db = getDb();
    const snapshot = await db
      .collection('blood_pressure')
      .where('userId', '==', userId)
      .orderBy('timestamp', 'desc')
      .limit(30)
      .get();

    if (snapshot.empty) {
      return res.status(200).json({ avgSys: 0, avgDia: 0, avgPulse: 0, count: 0, streak: 0, assessment: '' });
    }

    const recent7 = snapshot.docs.slice(0, 7);
    let totalSys = 0;
    let totalDia = 0;
    let totalPulse = 0;
    let pulseCount = 0;

    recent7.forEach((doc) => {
      const d = doc.data();
      totalSys += d.systolic;
      totalDia += d.diastolic;
      if (d.pulse) {
        totalPulse += d.pulse;
        pulseCount++;
      }
    });

    const count = recent7.length;
    const avgSys = count > 0 ? Math.round(totalSys / count) : 0;
    const avgDia = count > 0 ? Math.round(totalDia / count) : 0;
    const avgPulse = pulseCount > 0 ? Math.round(totalPulse / pulseCount) : 0;
    const streak = calculateStreak(snapshot.docs.map((d) => d.data().timestamp));

    res.status(200).json({
      avgSys,
      avgDia,
      avgPulse,
      count,
      streak,
      assessment: getPressureAssessment(avgSys, avgDia),
    });
  } catch (error) {
    console.error('❌ เกิดข้อผิดพลาดในการคำนวณสถิติ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงข้อมูลสถิติได้' });
  }
});

// สรุปสำหรับพบแพทย์ (7 วัน / 30 วัน)
router.get('/summary/:userId', async (req, res) => {
  const { userId } = req.params;
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 90);

  try {
    const db = getDb();
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const snapshot = await db
      .collection('blood_pressure')
      .where('userId', '==', userId)
      .orderBy('timestamp', 'desc')
      .limit(100)
      .get();

    const entries = snapshot.docs
      .filter((doc) => {
        const ts = doc.data().timestamp?.toDate?.();
        return ts && ts >= cutoff;
      })
      .map(formatPressureDoc);

    if (entries.length === 0) {
      return res.status(200).json({
        days,
        count: 0,
        avgSys: 0,
        avgDia: 0,
        minSys: 0,
        maxSys: 0,
        minDia: 0,
        maxDia: 0,
        medicationDays: 0,
        highCount: 0,
        entries: [],
      });
    }

    const sysList = entries.map((e) => e.systolic);
    const diaList = entries.map((e) => e.diastolic);
    const avgSys = Math.round(sysList.reduce((a, b) => a + b, 0) / entries.length);
    const avgDia = Math.round(diaList.reduce((a, b) => a + b, 0) / entries.length);
    const highCount = entries.filter((e) => e.systolic > 140 || e.diastolic > 90).length;
    const medicationDays = entries.filter((e) => e.tookMedication).length;

    res.status(200).json({
      days,
      count: entries.length,
      avgSys,
      avgDia,
      assessment: getPressureAssessment(avgSys, avgDia),
      minSys: Math.min(...sysList),
      maxSys: Math.max(...sysList),
      minDia: Math.min(...diaList),
      maxDia: Math.max(...diaList),
      highCount,
      medicationDays,
      entries,
    });
  } catch (error) {
    console.error('❌ สร้างสรุปพบแพทย์ไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงรายงานสรุปได้' });
  }
});

// ลบข้อมูลความดัน
router.delete('/pressures/:id', async (req, res) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ ID ของเอกสาร' });
  }
  try {
    const db = getDb();
    const docRef = db.collection('blood_pressure').doc(id);
    await docRef.delete();
    console.log(`🗑️ ลบข้อมูล (ID: ${id}) เรียบร้อย`);
    res.status(200).json({ message: 'ลบข้อมูลเรียบร้อย' });
  } catch (error) {
    console.error('❌ เกิดข้อผิดพลาดในการลบข้อมูล:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถลบข้อมูลได้' });
  }
});

module.exports = router;
