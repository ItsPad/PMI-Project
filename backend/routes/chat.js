const express = require('express');
const { getDb } = require('../config/firebase');
const { getAllProfiles, getProfileById, toPublicProfile } = require('../services/profileService');
const { registerClient, broadcastEvent, getOnlineUserIds } = require('../services/realtimeHub');
const { dispatchNotification } = require('../services/notificationService');
const { saveMedia } = require('../services/mediaStorage');
const { sanitizeWeatherSnapshot, formatWeatherSummaryText } = require('../services/weatherService');
const { formatThaiDateTime } = require('../utils/pressure');
const {
  FAMILY_ROOM_ID,
  makeDmRoomId,
  canAccessRoom,
  createChatMessage,
} = require('../utils/chatHelpers');

const router = express.Router();

// SSE Stream สำหรับแชทเรียลไทม์ + สถานะออนไลน์
router.get('/chat/stream', (req, res) => {
  const { userId } = req.query;
  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const { cleanup } = registerClient(userId, res);

  res.write(`event: connected\ndata: ${JSON.stringify({ userId, onlineUserIds: getOnlineUserIds() })}\n\n`);
  broadcastEvent('presence', { onlineUserIds: getOnlineUserIds() });

  req.on('close', () => {
    cleanup();
    broadcastEvent('presence', { onlineUserIds: getOnlineUserIds() });
  });
});

// ดึงรายการห้องแชทของสมาชิก (ห้องรวมครอบครัว + ห้อง 1-1 กับสมาชิกทุกคน)
router.get('/chat/rooms/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const db = getDb();
    const profiles = await getAllProfiles();
    const current = profiles.find((p) => p.id === userId);
    if (!current) {
      return res.status(404).json({ message: '⚠️ ไม่พบสมาชิกนี้' });
    }

    const roomIds = [
      FAMILY_ROOM_ID,
      ...profiles.filter((p) => p.id !== userId).map((p) => makeDmRoomId(userId, p.id)),
    ];

    const roomSnaps = await Promise.all(
      roomIds.map((id) => db.collection('chat_rooms').doc(id).get())
    );
    const roomDataMap = {};
    roomSnaps.forEach((snap) => {
      if (snap.exists) {
        roomDataMap[snap.id] = snap.data();
      }
    });

    const onlineIds = getOnlineUserIds();

    const rooms = [
      {
        roomId: FAMILY_ROOM_ID,
        isDm: false,
        title: '🏡 กลุ่มบ้านเรา',
        subtitle: 'ห้องแชทรวมทุกคนในครอบครัว',
        peerProfile: null,
        isOnline: onlineIds.length > 1,
        lastMessageText: roomDataMap[FAMILY_ROOM_ID]?.lastMessageText || 'เริ่มคุยกันเลย!',
        lastSenderId: roomDataMap[FAMILY_ROOM_ID]?.lastSenderId || null,
        updatedAt: roomDataMap[FAMILY_ROOM_ID]?.updatedAt
          ? formatThaiDateTime(roomDataMap[FAMILY_ROOM_ID].updatedAt)
          : '',
      },
      ...profiles
        .filter((p) => p.id !== userId)
        .map((peer) => {
          const dmId = makeDmRoomId(userId, peer.id);
          const data = roomDataMap[dmId];
          return {
            roomId: dmId,
            isDm: true,
            title: peer.displayName,
            subtitle: peer.moodStatus || peer.role || 'แชทส่วนตัว 1-1',
            peerProfile: toPublicProfile(peer),
            isOnline: onlineIds.includes(peer.id),
            lastMessageText: data?.lastMessageText || `ทักแชทส่วนตัวกับ ${peer.displayName}`,
            lastSenderId: data?.lastSenderId || null,
            updatedAt: data?.updatedAt ? formatThaiDateTime(data.updatedAt) : '',
          };
        }),
    ];

    res.status(200).json({ onlineUserIds: onlineIds, rooms });
  } catch (error) {
    console.error('❌ ดึงรายการห้องแชทไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถดึงรายการห้องแชทได้' });
  }
});

// ดึงข้อความในห้องแชท (ตรวจสิทธิ์สำหรับห้อง 1-1)
router.get('/chat/messages', async (req, res) => {
  const roomId = req.query.roomId || FAMILY_ROOM_ID;
  const userId = req.query.userId;
  const limitCount = Math.min(Math.max(parseInt(req.query.limit, 10) || 40, 1), 100);

  if (!userId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId' });
  }

  try {
    const db = getDb();
    const profiles = await getAllProfiles();
    const allIds = profiles.map((p) => p.id);
    const access = canAccessRoom(roomId, userId, allIds);
    if (!access) {
      return res.status(403).json({ message: '🔒 คุณไม่มีสิทธิ์เข้าดูห้องแชทนี้' });
    }

    const profileMap = profiles.reduce((acc, p) => {
      acc[p.id] = toPublicProfile(p);
      return acc;
    }, {});

    const snap = await db
      .collection('chat_rooms')
      .doc(roomId)
      .collection('messages')
      .orderBy('createdAt', 'desc')
      .limit(limitCount)
      .get();

    const messages = snap.docs
      .map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          roomId,
          senderId: d.senderId,
          sender: profileMap[d.senderId] || { id: d.senderId, displayName: d.senderId },
          type: d.type || 'text',
          text: d.text || '',
          mediaId: d.mediaId || null,
          imageUrl: d.imageUrl || null,
          giftId: d.giftId || null,
          giftPayload: d.giftPayload || null,
          weatherPayload: d.weatherPayload || null,
          replyTo: d.replyTo || null,
          reactions: Array.isArray(d.reactions) ? d.reactions : [],
          createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : null,
          createdAtFormatted: formatThaiDateTime(d.createdAt),
        };
      })
      .reverse(); // เรียงจากเก่าไปใหม่สำหรับแสดงในหน้าแชท

    res.status(200).json({ roomId, isDm: access.isDm, messages });
  } catch (error) {
    console.error('❌ ดึงข้อความแชทไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถโหลดข้อความแชทได้' });
  }
});

// ส่งข้อความ (ข้อความ / ปุ่มทักด่วน / รูปภาพ / สภาพอากาศและค่าฝุ่น)
router.post('/chat/messages', async (req, res) => {
  const {
    roomId = FAMILY_ROOM_ID,
    senderId,
    type = 'text',
    text = '',
    imageDataUrl,
    weatherPayload,
    replyTo,
  } = req.body;

  if (!senderId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุผู้ส่ง' });
  }

  try {
    const profiles = await getAllProfiles();
    const allIds = profiles.map((p) => p.id);
    const access = canAccessRoom(roomId, senderId, allIds);
    if (!access) {
      return res.status(403).json({ message: '🔒 คุณไม่มีสิทธิ์ส่งข้อความในห้องนี้' });
    }

    const senderProfile = profiles.find((p) => p.id === senderId);
    let mediaId = null;
    let imageUrl = null;
    let resolvedType = type;
    const cleanWeather = weatherPayload ? sanitizeWeatherSnapshot(weatherPayload) : null;

    if (imageDataUrl) {
      const saved = await saveMedia({
        uploaderId: senderId,
        dataUrl: imageDataUrl,
        caption: text,
        roomId,
        // เฉพาะรูปในห้องกลุ่มบ้านเราเท่านั้นที่จะขึ้นในอัลบั้มรวม (ห้อง 1-1 เก็บเป็นส่วนตัว)
        isPublicAlbum: !access.isDm,
      });
      mediaId = saved.id;
      imageUrl = saved.imageUrl;
      resolvedType = 'image';
    } else if (cleanWeather) {
      resolvedType = 'weather';
    } else if (!text || !text.trim()) {
      return res.status(400).json({ message: '⚠️ กรุณาพิมพ์ข้อความหรือเลือกรูปภาพ' });
    }

    const { message, roomInfo } = await createChatMessage({
      roomId,
      senderId,
      type: resolvedType,
      text,
      mediaId,
      imageUrl,
      weatherPayload: cleanWeather,
      replyTo: replyTo || null,
    });

    // ส่งแจ้งเตือนไปหาคนอื่นในห้อง (และส่งเข้า Discord หากแชร์ในห้องรวมบ้านเรา)
    const recipients = roomInfo.participants.filter((id) => id !== senderId);
    if (recipients.length > 0 || (resolvedType === 'weather' && !roomInfo.isDm)) {
      const notifTitle =
        resolvedType === 'weather'
          ? `🌤️ ${senderProfile.displayName} แชร์สภาพอากาศ & ค่าฝุ่นตรงที่อยู่!`
          : roomInfo.isDm
          ? `💬 ข้อความส่วนตัวจาก ${senderProfile.displayName}`
          : `🏡 ${senderProfile.displayName} ส่งข้อความในกลุ่มบ้านเรา`;

      const notifBody =
        resolvedType === 'weather'
          ? `${formatWeatherSummaryText(cleanWeather)}${text ? `\n💬 "${text}"` : ''}\n💚 ${cleanWeather.pm25Advice}`
          : resolvedType === 'image'
          ? text
            ? `📷 ส่งรูปภาพ: ${text}`
            : '📷 ส่งรูปภาพใหม่ให้ดู!'
          : text;

      const channelsToSend =
        resolvedType === 'weather' && !roomInfo.isDm
          ? ['in_app', 'discord', 'web_push', ...(cleanWeather.pm25IsHigh ? ['line'] : [])]
          : ['in_app', 'web_push'];

      const discordFields =
        resolvedType === 'weather' && cleanWeather
          ? [
              { name: '👤 ผู้ส่ง', value: senderProfile.displayName, inline: true },
              { name: '📍 พื้นที่', value: cleanWeather.locationName, inline: true },
              {
                name: '🌡️ สภาพอากาศ',
                value: `${cleanWeather.weatherEmoji} ${cleanWeather.weatherText}${
                  cleanWeather.temperature !== null ? ` (${cleanWeather.temperature}°C)` : ''
                }`,
                inline: true,
              },
              {
                name: '😷 ค่าฝุ่น PM2.5',
                value:
                  cleanWeather.pm25 !== null
                    ? `${cleanWeather.pm25} µg/m³ — ${cleanWeather.pm25Emoji} ${cleanWeather.pm25Label}`
                    : 'ไม่มีข้อมูล',
                inline: true,
              },
              { name: '💚 คำแนะนำ', value: cleanWeather.pm25Advice, inline: false },
            ]
          : [];

      dispatchNotification({
        title: notifTitle,
        body: notifBody,
        category: cleanWeather?.pm25IsHigh ? 'alert' : 'care',
        targetUserIds: recipients.length > 0 ? recipients : ['all'],
        senderUserId: senderId,
        channels: channelsToSend,
        discordFields,
        discordColor: cleanWeather?.discordColor || null,
        metadata: { roomId, messageId: message.id },
      }).catch((err) => console.warn('⚠️ ส่งแจ้งเตือนแชทไม่สำเร็จ:', err.message));
    }

    res.status(201).json({ message });
  } catch (error) {
    console.error('❌ ส่งข้อความไม่สำเร็จ:', error.message);
    res.status(400).json({ message: `⚠️ ${error.message}` });
  }
});

// กดรีแอคชันอิโมจิบนข้อความ
router.post('/chat/messages/:id/react', async (req, res) => {
  const { id } = req.params;
  const { roomId = FAMILY_ROOM_ID, userId, emoji = '❤️' } = req.body;

  if (!userId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId' });
  }

  try {
    const db = getDb();
    const profiles = await getAllProfiles();
    const allIds = profiles.map((p) => p.id);
    const access = canAccessRoom(roomId, userId, allIds);
    if (!access) {
      return res.status(403).json({ message: '🔒 ไม่มีสิทธิ์เข้าถึงห้องนี้' });
    }

    const msgRef = db.collection('chat_rooms').doc(roomId).collection('messages').doc(id);
    const snap = await msgRef.get();
    if (!snap.exists) {
      return res.status(404).json({ message: '⚠️ ไม่พบข้อความนี้' });
    }

    const currentReactions = Array.isArray(snap.data().reactions) ? snap.data().reactions : [];
    const existingIdx = currentReactions.findIndex(
      (r) => r.userId === userId && r.emoji === emoji
    );

    let updatedReactions;
    if (existingIdx >= 0) {
      // กดซ้ำ = ยกเลิกรีแอคชัน
      updatedReactions = currentReactions.filter((_, i) => i !== existingIdx);
    } else {
      updatedReactions = [...currentReactions, { userId, emoji }];
    }

    await msgRef.update({ reactions: updatedReactions });

    broadcastEvent(
      'message_reaction',
      { roomId, messageId: id, reactions: updatedReactions },
      access.participants
    );

    res.status(200).json({ messageId: id, reactions: updatedReactions });
  } catch (error) {
    console.error('❌ กดรีแอคชันไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถกดรีแอคชันได้' });
  }
});

// ลบข้อความของตัวเอง
router.delete('/chat/messages/:id', async (req, res) => {
  const { id } = req.params;
  const roomId = req.query.roomId || FAMILY_ROOM_ID;
  const userId = req.query.userId;

  if (!userId) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุ userId' });
  }

  try {
    const db = getDb();
    const profiles = await getAllProfiles();
    const allIds = profiles.map((p) => p.id);
    const access = canAccessRoom(roomId, userId, allIds);
    if (!access) {
      return res.status(403).json({ message: '🔒 ไม่มีสิทธิ์เข้าถึงห้องนี้' });
    }

    const msgRef = db.collection('chat_rooms').doc(roomId).collection('messages').doc(id);
    const snap = await msgRef.get();
    if (!snap.exists) {
      return res.status(404).json({ message: '⚠️ ไม่พบข้อความนี้' });
    }

    const userProfile = await getProfileById(userId);
    if (snap.data().senderId !== userId && !userProfile?.isAdmin) {
      return res.status(403).json({ message: '🔒 ลบได้เฉพาะข้อความของตัวเองเท่านั้น' });
    }

    await msgRef.delete();
    broadcastEvent('message_deleted', { roomId, messageId: id }, access.participants);
    res.status(200).json({ message: '🗑️ ลบข้อความแล้ว' });
  } catch (error) {
    console.error('❌ ลบข้อความไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ ไม่สามารถลบข้อความได้' });
  }
});

module.exports = router;
