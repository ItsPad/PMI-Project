const express = require('express');
const { getDb } = require('../config/firebase');
const { getAllProfiles, updateProfile, toPublicProfile } = require('../services/profileService');
const { dispatchNotification } = require('../services/notificationService');
const { saveMedia } = require('../services/mediaStorage');
const { sanitizeWeatherSnapshot, formatWeatherSummaryText } = require('../services/weatherService');
const { getThaiDateKey, formatThaiDateTime } = require('../utils/pressure');
const { FAMILY_ROOM_ID, createChatMessage } = require('../utils/chatHelpers');

const router = express.Router();

const DAILY_QUESTIONS = [
  'วันนี้มีเรื่องเล็กๆ อะไรที่ทำให้ยิ้มได้บ้าง? 😊',
  'มื้ออร่อยที่สุดของวันนี้คือเมนูอะไร? 🍲',
  'วันหยุดนี้ถ้าไปเที่ยวด้วยกัน อยากไปที่ไหนที่สุด? 🚗',
  'ตอนนี้ในหัวกำลังคิดถึงเรื่องอะไรอยู่? 💭',
  'อยากบอกขอบคุณเรื่องอะไรกับคนในบ้านวันนี้? 💚',
  'ถ้าให้เลือกกินของหวาน 1 อย่างตอนนี้ จะเลือกอะไร? 🍰',
  'วันนี้ได้พักผ่อนหรือนอนหลับสบายไหม? 🌙',
  'มีเพลงหรือหนังเรื่องไหนที่ช่วงนี้ชอบเป็นพิเศษไหม? 🎬',
  'อยากให้มื้อเย็นหน้าบ้านเราทำกับข้าวอะไรดี? 🍳',
  'วันนี้มีเรื่องอะไรอยากเล่าให้คนในบ้านฟังบ้าง? 🗣️',
  'อากาศวันนี้เป็นยังไงบ้าง ดูแลตัวเองกันด้วยนะ ☀️',
  'ความทรงจำกับครอบครัวที่นึกถึงทีไรก็ยิ้มคือเรื่องอะไร? 🏡',
];

function getQuestionForDateKey(dateKey) {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 100000;
  }
  return DAILY_QUESTIONS[hash % DAILY_QUESTIONS.length];
}

// ดึงคำถามประจำวัน + คำตอบของทุกคนในบ้าน
router.get('/moments/daily-prompt', async (req, res) => {
  try {
    const db = getDb();
    const dateKey = getThaiDateKey(new Date());
    const [docSnap, profiles] = await Promise.all([
      db.collection('daily_prompts').doc(dateKey).get(),
      getAllProfiles(),
    ]);

    const profileMap = profiles.reduce((acc, p) => {
      acc[p.id] = toPublicProfile(p);
      return acc;
    }, {});

    const question = docSnap.exists
      ? docSnap.data().question
      : getQuestionForDateKey(dateKey);

    const rawAnswers = docSnap.exists && Array.isArray(docSnap.data().answers)
      ? docSnap.data().answers
      : [];

    const answers = rawAnswers.map((a) => ({
      ...a,
      author: profileMap[a.userId] || { id: a.userId, displayName: a.userId },
    }));

    res.status(200).json({ dateKey, question, answers });
  } catch (error) {
    console.error('❌ โหลดคำถามประจำวันไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถโหลดคำถามประจำวันได้' });
  }
});

// ตอบคำถามประจำวัน
router.post('/moments/daily-prompt/answer', async (req, res) => {
  const { userId, text } = req.body;
  if (!userId || !text || !text.trim()) {
    return res.status(400).json({ message: '⚠️ กรุณาพิมพ์คำตอบก่อนส่งน้า' });
  }

  try {
    const db = getDb();
    const dateKey = getThaiDateKey(new Date());
    const ref = db.collection('daily_prompts').doc(dateKey);
    const snap = await ref.get();

    const question = snap.exists ? snap.data().question : getQuestionForDateKey(dateKey);
    const existing = snap.exists && Array.isArray(snap.data().answers) ? snap.data().answers : [];

    const cleanText = text.trim().slice(0, 200);
    const filtered = existing.filter((a) => a.userId !== userId);
    filtered.push({
      userId,
      text: cleanText,
      createdAt: formatThaiDateTime(new Date()),
    });

    await ref.set({ dateKey, question, answers: filtered, updatedAt: new Date() }, { merge: true });

    res.status(201).json({
      message: '💬 บันทึกคำตอบประจำวันเรียบร้อยแล้ว!',
      dateKey,
      question,
      answers: filtered,
    });
  } catch (error) {
    console.error('❌ บันทึกคำตอบประจำวันไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถบันทึกคำตอบได้' });
  }
});

// ดึงวันสำคัญและนับถอยหลัง
router.get('/moments/events', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('family_events').get();
    const todayKey = getThaiDateKey(new Date());
    const todayDate = new Date(`${todayKey}T00:00:00+07:00`);

    const events = snap.docs
      .map((doc) => {
        const d = doc.data();
        let targetDate = new Date(`${d.eventDate}T00:00:00+07:00`);

        // ถ้าตั้งให้วนทุกปี (เช่น วันเกิด) และผ่านปีนี้ไปแล้ว ให้ขยับไปปีหน้า
        if (d.repeatYearly && targetDate < todayDate) {
          const [, mm, dd] = String(d.eventDate).split('-');
          const thisYearTarget = new Date(`${todayDate.getFullYear()}-${mm}-${dd}T00:00:00+07:00`);
          targetDate =
            thisYearTarget >= todayDate
              ? thisYearTarget
              : new Date(`${todayDate.getFullYear() + 1}-${mm}-${dd}T00:00:00+07:00`);
        }

        const diffDays = Math.ceil((targetDate.getTime() - todayDate.getTime()) / (24 * 60 * 60 * 1000));
        return {
          id: doc.id,
          title: d.title,
          emoji: d.emoji || '🎉',
          eventDate: d.eventDate,
          repeatYearly: Boolean(d.repeatYearly),
          createdBy: d.createdBy || null,
          daysLeft: diffDays,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);

    res.status(200).json(events);
  } catch (error) {
    console.error('❌ โหลดวันสำคัญไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถโหลดวันสำคัญได้' });
  }
});

// เพิ่มวันสำคัญของบ้าน
router.post('/moments/events', async (req, res) => {
  const { title, emoji = '🎂', eventDate, repeatYearly = false, createdBy = null } = req.body;
  if (!title || !eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุชื่อวันสำคัญและวันที่ (YYYY-MM-DD)' });
  }

  try {
    const db = getDb();
    const payload = {
      title: String(title).trim().slice(0, 80),
      emoji: String(emoji).slice(0, 8),
      eventDate,
      repeatYearly: Boolean(repeatYearly),
      createdBy,
      createdAt: new Date(),
    };
    const ref = await db.collection('family_events').add(payload);
    res.status(201).json({ message: '📅 เพิ่มวันสำคัญเรียบร้อย!', event: { id: ref.id, ...payload } });
  } catch (error) {
    res.status(500).json({ message: '❌ ไม่สามารถเพิ่มวันสำคัญได้' });
  }
});

// ลบวันสำคัญ
router.delete('/moments/events/:id', async (req, res) => {
  try {
    const db = getDb();
    await db.collection('family_events').doc(req.params.id).delete();
    res.status(200).json({ message: '🗑️ ลบวันสำคัญเรียบร้อย' });
  } catch {
    res.status(500).json({ message: '❌ ลบวันสำคัญไม่สำเร็จ' });
  }
});

// ปุ่มส่งความคิดถึง 1 แตะ (Miss You Poke)
router.post('/moments/poke', async (req, res) => {
  const { fromUserId, toUserId } = req.body;
  if (!fromUserId || !toUserId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุผู้ส่งและผู้รับ' });
  }

  try {
    const profiles = await getAllProfiles();
    const sender = profiles.find((p) => p.id === fromUserId);
    const receiver = profiles.find((p) => p.id === toUserId);
    if (!sender || !receiver) {
      return res.status(404).json({ message: '⚠️ ไม่พบสมาชิกที่ระบุ' });
    }

    await dispatchNotification({
      title: `💓 ${sender.displayName} กำลังคิดถึงคุณนะ!`,
      body: `${sender.displayName} แตะส่งความคิดถึงให้ ${receiver.displayName} จากหน้าบ้าน 🏡💕`,
      category: 'care',
      targetUserIds: [toUserId],
      senderUserId: fromUserId,
      channels: ['in_app', 'web_push', 'line'],
    });

    // ส่งข้อความน่ารักๆ เข้าห้องกลุ่มด้วย
    await createChatMessage({
      roomId: FAMILY_ROOM_ID,
      senderId: fromUserId,
      type: 'quick',
      text: `💓 ส่งความคิดถึงไปหา ${receiver.displayName} น้าาา`,
    });

    res.status(200).json({
      message: `💓 ส่งความคิดถึงไปหา ${receiver.displayName} เรียบร้อยแล้ว!`,
    });
  } catch (error) {
    console.error('❌ ส่งความคิดถึงไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ส่งความคิดถึงไม่สำเร็จ' });
  }
});

// ================= ระบบเช็คอินประจำวัน (บังคับพิมพ์ข้อความ + ถ่ายรูป/เลือกรูป) =================
const CHECKINS_COLLECTION = 'family_checkins';

// ดึงรายการเช็คอินวันนี้และล่าสุดของทุกคนในบ้าน
router.get('/moments/checkins', async (req, res) => {
  try {
    const db = getDb();
    const todayKey = getThaiDateKey(new Date());
    const [snap, profiles] = await Promise.all([
      db.collection(CHECKINS_COLLECTION).orderBy('createdAt', 'desc').limit(30).get(),
      getAllProfiles(),
    ]);

    const profileMap = profiles.reduce((acc, p) => {
      acc[p.id] = toPublicProfile(p);
      return acc;
    }, {});

    const checkins = snap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        userId: d.userId,
        author: profileMap[d.userId] || { id: d.userId, displayName: d.userId },
        text: d.text || '',
        moodEmoji: d.moodEmoji || '📍',
        mediaId: d.mediaId || null,
        imageUrl: d.imageUrl || null,
        weather: d.weather || null,
        dateKey: d.dateKey || getThaiDateKey(d.createdAt),
        reactions: Array.isArray(d.reactions) ? d.reactions : [],
        createdAtFormatted: formatThaiDateTime(d.createdAt),
      };
    });

    const todayCheckins = checkins.filter((c) => c.dateKey === todayKey);
    const checkedInUserIds = Array.from(new Set(todayCheckins.map((c) => c.userId)));

    res.status(200).json({
      todayKey,
      checkedInUserIds,
      checkedInCount: checkedInUserIds.length,
      totalMembers: profiles.length,
      checkins,
    });
  } catch (error) {
    console.error('❌ โหลดรายการเช็คอินไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถโหลดรายการเช็คอินได้' });
  }
});

// สร้างเช็คอินใหม่ (บังคับทั้งข้อความ text และรูปภาพ imageDataUrl + แนบฝุ่น/อากาศได้)
router.post('/moments/checkins', async (req, res) => {
  const { userId, text, imageDataUrl, moodEmoji = '📍', weather = null } = req.body;

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ message: '⚠️ กรุณาระบุสมาชิกผู้เช็คอิน' });
  }

  const cleanText = typeof text === 'string' ? text.trim().slice(0, 240) : '';
  if (!cleanText) {
    return res.status(400).json({ message: '⚠️ กรุณาพิมพ์ข้อความเช็คอินก่อนส่งด้วยน้า ✍️' });
  }

  if (!imageDataUrl || typeof imageDataUrl !== 'string') {
    return res.status(400).json({
      message: '⚠️ กรุณาถ่ายรูปจากกล้องหรือเลือกรูปจากแกลเลอรี่เพื่อเช็คอินด้วยน้า 📷',
    });
  }

  try {
    const db = getDb();
    const profiles = await getAllProfiles();
    const author = profiles.find((p) => p.id === userId);
    if (!author) {
      return res.status(404).json({ message: '⚠️ ไม่พบสมาชิกนี้ในระบบ' });
    }

    // บันทึกรูปภาพผ่าน MediaStorage Adapter (และขึ้นในอัลบั้มครอบครัวอัตโนมัติ)
    const savedMedia = await saveMedia({
      uploaderId: userId,
      dataUrl: imageDataUrl,
      caption: `📍 เช็คอิน: ${cleanText}`,
      roomId: FAMILY_ROOM_ID,
      isPublicAlbum: true,
    });

    const now = new Date();
    const dateKey = getThaiDateKey(now);
    const cleanEmoji = typeof moodEmoji === 'string' && moodEmoji.trim() ? moodEmoji.trim().slice(0, 8) : '📍';
    const cleanWeather = weather ? sanitizeWeatherSnapshot(weather) : null;

    const docData = {
      userId,
      text: cleanText,
      moodEmoji: cleanEmoji,
      mediaId: savedMedia.id,
      imageUrl: savedMedia.imageUrl,
      weather: cleanWeather,
      dateKey,
      reactions: [],
      createdAt: now,
    };

    const ref = await db.collection(CHECKINS_COLLECTION).add(docData);

    // อัปเดตฟองคำพูดสถานะบนหน้าบ้านให้อัตโนมัติ
    const updatedProfile = await updateProfile(userId, {
      moodStatus: `${cleanEmoji} ${cleanText}`.slice(0, 60),
    });

    // ส่งการ์ดเช็คอินเข้าแชทกลุ่มบ้านเราด้วย
    createChatMessage({
      roomId: FAMILY_ROOM_ID,
      senderId: userId,
      type: 'image',
      text: cleanWeather
        ? `${cleanEmoji} เช็คอินวันนี้: ${cleanText}\n${formatWeatherSummaryText(cleanWeather)}`
        : `${cleanEmoji} เช็คอินวันนี้: ${cleanText}`,
      mediaId: savedMedia.id,
      imageUrl: savedMedia.imageUrl,
      weatherPayload: cleanWeather,
    }).catch((err) => console.warn('⚠️ โพสต์เช็คอินลงแชทไม่สำเร็จ:', err.message));

    // แจ้งเตือนสมาชิกในบ้าน + ส่งเข้า Discord Webhook พร้อมแนบรูปเช็คอินและสภาพอากาศ/ฝุ่น
    const otherIds = profiles.filter((p) => p.id !== userId).map((p) => p.id);
    const discordFields = [
      { name: '👤 สมาชิก', value: author.displayName, inline: true },
      { name: '😊 อารมณ์', value: cleanEmoji, inline: true },
      { name: '🕒 เวลาเช็คอิน', value: formatThaiDateTime(now), inline: true },
      { name: '💬 ข้อความ', value: cleanText, inline: false },
    ];

    if (cleanWeather) {
      discordFields.push(
        { name: '📍 พื้นที่เช็คอิน', value: cleanWeather.locationName, inline: true },
        {
          name: '🌡️ อากาศตอนนี้',
          value: `${cleanWeather.weatherEmoji} ${cleanWeather.weatherText}${
            cleanWeather.temperature !== null ? ` (${cleanWeather.temperature}°C)` : ''
          }`,
          inline: true,
        },
        {
          name: '😷 ค่าฝุ่น PM2.5',
          value:
            cleanWeather.pm25 !== null
              ? `${cleanWeather.pm25} µg/m³ (${cleanWeather.pm25Emoji} ${cleanWeather.pm25Label})`
              : 'ไม่มีข้อมูล',
          inline: true,
        }
      );
    }

    dispatchNotification({
      title: `📍 ${author.displayName} เช็คอินวันนี้แล้ว!`,
      body: cleanWeather
        ? `${cleanEmoji} "${cleanText}"\n${formatWeatherSummaryText(cleanWeather)}`
        : `${cleanEmoji} "${cleanText}"`,
      category: 'checkin',
      targetUserIds: otherIds.length > 0 ? otherIds : ['all'],
      senderUserId: userId,
      channels: ['in_app', 'discord', 'web_push', 'line'],
      discordFields,
      discordImageDataUrl: imageDataUrl,
      discordImageUrl: savedMedia.imageUrl,
      metadata: { checkinId: ref.id },
    }).catch((err) => console.warn('⚠️ ส่งแจ้งเตือนเช็คอินไม่สำเร็จ:', err.message));

    res.status(201).json({
      message: '📍 เช็คอินวันนี้พร้อมรูปภาพเรียบร้อยแล้ว! เก่งมากเลย 💚',
      checkin: {
        id: ref.id,
        ...docData,
        author: toPublicProfile(updatedProfile || author),
        createdAtFormatted: formatThaiDateTime(now),
      },
      profile: toPublicProfile(updatedProfile || author),
    });
  } catch (error) {
    console.error('❌ บันทึกเช็คอินไม่สำเร็จ:', error.message);
    res.status(400).json({ message: `⚠️ ${error.message}` });
  }
});

// กดรีแอคชันให้การ์ดเช็คอิน
router.post('/moments/checkins/:id/react', async (req, res) => {
  const { id } = req.params;
  const { userId, emoji = '❤️' } = req.body;
  if (!userId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId' });
  }

  try {
    const db = getDb();
    const ref = db.collection(CHECKINS_COLLECTION).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ message: '⚠️ ไม่พบรายการเช็คอินนี้' });
    }

    const current = Array.isArray(snap.data().reactions) ? snap.data().reactions : [];
    const idx = current.findIndex((r) => r.userId === userId && r.emoji === emoji);
    const updated =
      idx >= 0 ? current.filter((_, i) => i !== idx) : [...current, { userId, emoji }];

    await ref.update({ reactions: updated });
    res.status(200).json({ id, reactions: updated });
  } catch (error) {
    console.error('❌ กดรีแอคชันเช็คอินไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถกดรีแอคชันได้' });
  }
});

module.exports = router;
