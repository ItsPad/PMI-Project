const express = require('express');
const { getDb } = require('../config/firebase');
const { GIFT_CATALOG, GIFT_MAP } = require('../utils/giftCatalog');
const { getAllProfiles, toPublicProfile } = require('../services/profileService');
const { dispatchNotification } = require('../services/notificationService');
const { broadcastEvent } = require('../services/realtimeHub');
const { formatThaiDateTime } = require('../utils/pressure');
const { FAMILY_ROOM_ID, makeDmRoomId, createChatMessage } = require('../utils/chatHelpers');

const router = express.Router();
const GIFTS_COLLECTION = 'family_gifts';

// แคตตาล็อกของขวัญและคูปองทั้งหมด (ฟรีทุกชิ้น)
router.get('/gifts/catalog', (req, res) => {
  res.status(200).json(GIFT_CATALOG);
});

// ดึงประวัติของขวัญและคูปองของครอบครัว / ของฉัน
router.get('/gifts', async (req, res) => {
  const { userId } = req.query;
  try {
    const db = getDb();
    const [snap, profiles] = await Promise.all([
      db.collection(GIFTS_COLLECTION).orderBy('createdAt', 'desc').limit(80).get(),
      getAllProfiles(),
    ]);

    const profileMap = profiles.reduce((acc, p) => {
      acc[p.id] = toPublicProfile(p);
      return acc;
    }, {});

    const allGifts = snap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        fromUserId: d.fromUserId,
        fromProfile: profileMap[d.fromUserId] || { id: d.fromUserId, displayName: d.fromUserId },
        toUserId: d.toUserId,
        toProfile:
          d.toUserId === 'all'
            ? { id: 'all', displayName: 'ทุกคนในบ้าน' }
            : profileMap[d.toUserId] || { id: d.toUserId, displayName: d.toUserId },
        giftItemId: d.giftItemId,
        giftName: d.giftName,
        giftEmoji: d.giftEmoji,
        isCoupon: Boolean(d.isCoupon),
        accent: d.accent || '#F43F5E',
        message: d.message || '',
        roomId: d.roomId || FAMILY_ROOM_ID,
        status: d.status || 'sent',
        redeemedAt: d.redeemedAt ? formatThaiDateTime(d.redeemedAt) : null,
        redeemedBy: d.redeemedBy || null,
        createdAtFormatted: formatThaiDateTime(d.createdAt),
      };
    });

    if (!userId) {
      return res.status(200).json({ gifts: allGifts });
    }

    const received = allGifts.filter(
      (g) => (g.toUserId === userId || g.toUserId === 'all') && g.fromUserId !== userId
    );
    const sent = allGifts.filter((g) => g.fromUserId === userId);
    const activeCoupons = received.filter((g) => g.isCoupon && g.status !== 'redeemed');

    res.status(200).json({
      received,
      sent,
      activeCoupons,
      allGifts,
    });
  } catch (error) {
    console.error('❌ โหลดข้อมูลของขวัญไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถโหลดคลังของขวัญได้' });
  }
});

// ส่งของขวัญหรือคูปองความรัก (ฟรีทุกชิ้น ไม่ต้องใช้แต้ม!)
router.post('/gifts/send', async (req, res) => {
  const { fromUserId, toUserId = 'all', giftItemId, message = '', roomId } = req.body;

  if (!fromUserId || !giftItemId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุผู้ส่งและของขวัญที่ต้องการ' });
  }

  const giftDef = GIFT_MAP[giftItemId];
  if (!giftDef) {
    return res.status(400).json({ message: '⚠️ ไม่พบของขวัญรายการนี้' });
  }

  try {
    const db = getDb();
    const profiles = await getAllProfiles();
    const sender = profiles.find((p) => p.id === fromUserId);
    if (!sender) {
      return res.status(404).json({ message: '⚠️ ไม่พบโปรไฟล์ผู้ส่ง' });
    }

    const receiver = toUserId === 'all' ? null : profiles.find((p) => p.id === toUserId);
    if (toUserId !== 'all' && !receiver) {
      return res.status(404).json({ message: '⚠️ ไม่พบโปรไฟล์ผู้รับ' });
    }

    const cleanMsg = typeof message === 'string' ? message.trim().slice(0, 200) : '';
    const resolvedRoomId =
      roomId || (toUserId === 'all' ? FAMILY_ROOM_ID : makeDmRoomId(fromUserId, toUserId));

    const now = new Date();
    const giftDoc = {
      fromUserId,
      toUserId,
      giftItemId: giftDef.id,
      giftName: giftDef.name,
      giftEmoji: giftDef.emoji,
      isCoupon: giftDef.isCoupon,
      accent: giftDef.accent,
      message: cleanMsg,
      roomId: resolvedRoomId,
      status: 'sent',
      redeemedAt: null,
      redeemedBy: null,
      createdAt: now,
    };

    const ref = await db.collection(GIFTS_COLLECTION).add(giftDoc);

    // โพสต์การ์ดของขวัญลงในห้องแชทด้วย (ทั้งกลุ่มหรือ 1-1)
    const recipientName = receiver ? receiver.displayName : 'ทุกคนในบ้าน';
    await createChatMessage({
      roomId: resolvedRoomId,
      senderId: fromUserId,
      type: 'gift',
      text: cleanMsg || `ส่ง ${giftDef.emoji} ${giftDef.name} ให้${recipientName}`,
      giftId: ref.id,
      giftPayload: {
        id: ref.id,
        giftItemId: giftDef.id,
        giftName: giftDef.name,
        giftEmoji: giftDef.emoji,
        isCoupon: giftDef.isCoupon,
        accent: giftDef.accent,
        toUserId,
        toName: recipientName,
        status: 'sent',
      },
    });

    // ยิงแจ้งเตือนให้ผู้รับ
    const targetIds =
      toUserId === 'all'
        ? profiles.filter((p) => p.id !== fromUserId).map((p) => p.id)
        : [toUserId];

    if (targetIds.length > 0) {
      dispatchNotification({
        title: `🎁 ${sender.displayName} ส่ง${giftDef.name}ให้คุณ!`,
        body: cleanMsg
          ? `${giftDef.emoji} "${cleanMsg}"`
          : `${giftDef.emoji} เปิดแอปมาดูของขวัญจาก ${sender.displayName} กันเถอะ!`,
        category: 'care',
        targetUserIds: targetIds,
        senderUserId: fromUserId,
        channels: ['in_app', 'web_push', 'line'],
        metadata: { giftId: ref.id, roomId: resolvedRoomId },
      }).catch((err) => console.warn('⚠️ ส่งแจ้งเตือนของขวัญไม่สำเร็จ:', err.message));
    }

    res.status(201).json({
      message: `🎁 ส่ง ${giftDef.emoji} ${giftDef.name} เรียบร้อยแล้ว!`,
      gift: {
        id: ref.id,
        ...giftDoc,
        fromProfile: toPublicProfile(sender),
        toProfile: receiver
          ? toPublicProfile(receiver)
          : { id: 'all', displayName: 'ทุกคนในบ้าน' },
        createdAtFormatted: formatThaiDateTime(now),
      },
    });
  } catch (error) {
    console.error('❌ ส่งของขวัญไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถส่งของขวัญได้' });
  }
});

// ผู้รับกดแลกใช้คูปองความรัก!
router.post('/gifts/:id/redeem', async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุผู้ใช้ที่กดแลกคูปอง' });
  }

  try {
    const db = getDb();
    const ref = db.collection(GIFTS_COLLECTION).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ message: '⚠️ ไม่พบคูปองนี้' });
    }

    const gift = snap.data();
    if (!gift.isCoupon) {
      return res.status(400).json({ message: '⚠️ ของขวัญชิ้นนี้ไม่ใช่คูปองสำหรับแลกใช้' });
    }
    if (gift.status === 'redeemed') {
      return res.status(400).json({ message: 'ℹ️ คูปองนี้ถูกใช้ไปแล้วจ้า' });
    }
    if (gift.toUserId !== 'all' && gift.toUserId !== userId) {
      return res.status(403).json({ message: '🔒 เฉพาะผู้รับคูปองเท่านั้นที่กดใช้ได้' });
    }

    const profiles = await getAllProfiles();
    const redeemer = profiles.find((p) => p.id === userId);
    const sender = profiles.find((p) => p.id === gift.fromUserId);
    const now = new Date();

    await ref.update({
      status: 'redeemed',
      redeemedAt: now,
      redeemedBy: userId,
    });

    const roomId = gift.roomId || FAMILY_ROOM_ID;
    await createChatMessage({
      roomId,
      senderId: userId,
      type: 'text',
      text: `🎟️ กดใช้ "${gift.giftEmoji} ${gift.giftName}" จาก ${sender?.displayName || gift.fromUserId} แล้วนะ! เตรียมตัวจัดให้เลย 😆💚`,
    });

    broadcastEvent('gift_redeemed', { giftId: id, roomId, redeemedBy: userId });

    if (gift.fromUserId && gift.fromUserId !== userId) {
      dispatchNotification({
        title: `🎟️ ${redeemer?.displayName || userId} กดใช้คูปองของคุณแล้ว!`,
        body: `คูปอง "${gift.giftEmoji} ${gift.giftName}" ถูกกดใช้แล้ว รีบไปจัดให้เลยน้า 💚`,
        category: 'care',
        targetUserIds: [gift.fromUserId],
        senderUserId: userId,
        channels: ['in_app', 'web_push', 'line', 'discord'],
        metadata: { giftId: id },
      }).catch((err) => console.warn('⚠️ ส่งแจ้งเตือนใช้คูปองไม่สำเร็จ:', err.message));
    }

    res.status(200).json({
      message: `🎟️ ใช้คูปอง "${gift.giftName}" เรียบร้อยแล้ว! แจ้งเตือนไปหาคนให้แล้วนะ`,
      redeemedAt: formatThaiDateTime(now),
    });
  } catch (error) {
    console.error('❌ กดใช้คูปองไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถกดใช้คูปองได้' });
  }
});

module.exports = router;
