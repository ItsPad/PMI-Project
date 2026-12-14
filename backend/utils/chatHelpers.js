const { getDb } = require('../config/firebase');
const { getAllProfiles, toPublicProfile } = require('../services/profileService');
const { broadcastEvent } = require('../services/realtimeHub');
const { formatThaiDateTime } = require('./pressure');

const FAMILY_ROOM_ID = 'family';

function makeDmRoomId(userA, userB) {
  const sorted = [String(userA), String(userB)].sort();
  return `dm_${sorted[0]}_${sorted[1]}`;
}

function parseRoomParticipants(roomId, allUserIds) {
  if (roomId === FAMILY_ROOM_ID) {
    return { isDm: false, participants: allUserIds };
  }
  if (typeof roomId === 'string' && roomId.startsWith('dm_')) {
    const parts = roomId.slice(3).split('_');
    if (parts.length === 2 && allUserIds.includes(parts[0]) && allUserIds.includes(parts[1])) {
      return { isDm: true, participants: parts };
    }
  }
  return null;
}

function canAccessRoom(roomId, userId, allUserIds) {
  const parsed = parseRoomParticipants(roomId, allUserIds);
  if (!parsed) return null;
  if (parsed.isDm && !parsed.participants.includes(userId)) {
    return null;
  }
  return parsed;
}

async function createChatMessage({
  roomId = FAMILY_ROOM_ID,
  senderId,
  type = 'text',
  text = '',
  mediaId = null,
  imageUrl = null,
  giftId = null,
  giftPayload = null,
  weatherPayload = null,
  replyTo = null,
}) {
  const db = getDb();
  const profiles = await getAllProfiles();
  const allIds = profiles.map((p) => p.id);
  const roomInfo = parseRoomParticipants(roomId, allIds);
  if (!roomInfo) {
    throw new Error('ไม่พบห้องแชทที่ระบุ');
  }

  const now = new Date();
  const msgDoc = {
    roomId,
    senderId,
    type,
    text: typeof text === 'string' ? text.trim().slice(0, 1000) : '',
    mediaId: mediaId || null,
    imageUrl: imageUrl || null,
    giftId: giftId || null,
    giftPayload: giftPayload || null,
    weatherPayload: weatherPayload || null,
    replyTo: replyTo || null,
    reactions: [],
    createdAt: now,
  };

  const roomRef = db.collection('chat_rooms').doc(roomId);
  const msgRef = await roomRef.collection('messages').add(msgDoc);

  // อัปเดต summary ของห้องเพื่อแสดง preview บนแถบเลือกห้อง
  let previewText = msgDoc.text;
  if (!previewText) {
    if (type === 'image') previewText = '📷 ส่งรูปภาพ';
    else if (type === 'gift') previewText = `🎁 ส่ง${giftPayload?.giftName || 'ของขวัญ'}`;
    else if (type === 'weather') previewText = `🌤️ แชร์สภาพอากาศ/ฝุ่น (${weatherPayload?.locationName || ''})`;
    else if (type === 'health_alert') previewText = '🩺 อัปเดตสุขภาพ';
  }

  await roomRef.set(
    {
      roomId,
      isDm: roomInfo.isDm,
      participants: roomInfo.participants,
      lastMessageId: msgRef.id,
      lastMessageText: previewText.slice(0, 80),
      lastMessageType: type,
      lastSenderId: senderId,
      updatedAt: now,
    },
    { merge: true }
  );

  const profileMap = profiles.reduce((acc, p) => {
    acc[p.id] = toPublicProfile(p);
    return acc;
  }, {});

  const enriched = {
    id: msgRef.id,
    ...msgDoc,
    sender: profileMap[senderId] || { id: senderId, displayName: senderId },
    createdAt: now.toISOString(),
    createdAtFormatted: formatThaiDateTime(now),
  };

  // ส่ง realtime ผ่าน SSE เฉพาะสมาชิกในห้องนั้น (ปลอดภัยสำหรับห้อง 1-1)
  broadcastEvent('new_message', enriched, roomInfo.participants);

  return { message: enriched, roomInfo };
}

module.exports = {
  FAMILY_ROOM_ID,
  makeDmRoomId,
  parseRoomParticipants,
  canAccessRoom,
  createChatMessage,
};
