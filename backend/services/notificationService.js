const { getDb } = require('../config/firebase');
const { getAllProfiles } = require('./profileService');
const { PRESSURE_COLORS, formatThaiDateTime } = require('../utils/pressure');

let webpush = null;
try {
  webpush = require('web-push');
} catch {
  console.warn('⚠️ ไม่พบแพ็กเกจ web-push — ช่องทาง Web Push จะถูกข้ามจนกว่าจะติดตั้ง');
}

const NOTIFICATIONS_COLLECTION = 'notifications';

let vapidConfigured = false;
function ensureVapidConfigured() {
  if (vapidConfigured) return true;
  if (!webpush) return false;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:family@pmi-project.local';
  if (pub && priv) {
    webpush.setVapidDetails(subject, pub, priv);
    vapidConfigured = true;
    return true;
  }
  return false;
}

function getChannelCapabilities() {
  return {
    in_app: { configured: true, label: 'แจ้งเตือนในแอป (In-App)' },
    discord: {
      configured: Boolean(process.env.DISCORD_WEBHOOK_URL),
      label: 'Discord Webhook',
    },
    line: {
      configured: Boolean(process.env.LINE_CHANNEL_ACCESS_TOKEN),
      hasGroupId: Boolean(process.env.LINE_FAMILY_GROUP_ID),
      label: 'LINE Messaging API',
    },
    web_push: {
      configured: Boolean(webpush && process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
      label: 'Web Push (PWA)',
    },
  };
}

// --- 1. ส่งไปที่ Discord Webhook (รองรับทั้งข้อความ Embed และแนบรูปภาพ) ---
async function sendToDiscord({
  title,
  body,
  category,
  fields = [],
  color,
  imageDataUrl = null,
  imageUrl = null,
}) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return { status: 'skipped', reason: 'ยังไม่ได้ตั้งค่า DISCORD_WEBHOOK_URL' };
  }

  const categoryColorMap = {
    alert: 15158332, // แดง
    care: 15277667, // ชมพู
    checkin: 16098851, // ส้มอบอุ่น
    reminder: 15844367, // เหลือง
    broadcast: 3066993, // เขียว
    pressure: 3447003, // ฟ้า
  };

  const embed = {
    title: title || '🔔 แจ้งเตือนจากบ้านของเรา',
    description: body || undefined,
    color: color || categoryColorMap[category] || 3066993,
    timestamp: new Date().toISOString(),
  };

  if (fields.length > 0) {
    embed.fields = fields;
  }

  try {
    // กรณีมีรูปภาพ base64 (เช่น ตอนเช็คอิน) — แนบไฟล์ไปกับ multipart/form-data เพื่อให้รูปขึ้นบน Discord ทันทีทั้ง Local และ Production
    const dataMatch =
      typeof imageDataUrl === 'string'
        ? imageDataUrl.match(/^data:(image\/([a-zA-Z0-9.+-]+));base64,(.+)$/)
        : null;

    let response;
    if (dataMatch && typeof FormData !== 'undefined' && typeof Blob !== 'undefined') {
      const mimeType = dataMatch[1].toLowerCase();
      const rawSubType = dataMatch[2].toLowerCase().replace('jpeg', 'jpg');
      const ext = ['jpg', 'png', 'webp', 'gif'].includes(rawSubType) ? rawSubType : 'jpg';
      const filename = `checkin.${ext}`;
      const buffer = Buffer.from(dataMatch[3], 'base64');

      embed.image = { url: `attachment://${filename}` };

      const form = new FormData();
      form.append('payload_json', JSON.stringify({ embeds: [embed] }));
      form.append('files[0]', new Blob([buffer], { type: mimeType }), filename);

      response = await fetch(webhookUrl, {
        method: 'POST',
        body: form,
      });
    } else {
      if (typeof imageUrl === 'string' && /^https?:\/\//i.test(imageUrl)) {
        embed.image = { url: imageUrl };
      }
      response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embeds: [embed] }),
      });
    }

    if (response.ok) {
      return { status: 'sent' };
    }
    const errText = await response.text().catch(() => response.statusText);
    return { status: 'failed', reason: `HTTP ${response.status}: ${errText.slice(0, 120)}` };
  } catch (error) {
    return { status: 'failed', reason: error.message };
  }
}

// --- 2. ส่งผ่าน LINE Messaging API (Push / Multicast) ---
async function sendToLine({ title, body, targetProfiles, isBroadcastAll }) {
  const accessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!accessToken) {
    return { status: 'skipped', reason: 'ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN' };
  }

  const messageText = title ? `${title}\n${body || ''}`.trim() : body || 'แจ้งเตือนจากสมุดสุขภาพครอบครัว';
  const familyGroupId = process.env.LINE_FAMILY_GROUP_ID;

  // ถ้าส่งถึงทุกคนและมี LINE_FAMILY_GROUP_ID ให้ส่งเข้ากลุ่มครอบครัวโดยตรง (ประหยัดโควต้าข้อความ)
  if (isBroadcastAll && familyGroupId) {
    try {
      const res = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          to: familyGroupId,
          messages: [{ type: 'text', text: messageText }],
        }),
      });
      if (res.ok) return { status: 'sent', target: 'family_group' };
      const errText = await res.text().catch(() => res.statusText);
      return { status: 'failed', reason: `LINE Push HTTP ${res.status}: ${errText.slice(0, 120)}` };
    } catch (error) {
      return { status: 'failed', reason: error.message };
    }
  }

  // ส่งรายคนผ่าน Multicast สำหรับคนที่มี lineUserId
  const lineUserIds = Array.from(
    new Set(targetProfiles.map((p) => p.lineUserId).filter(Boolean))
  );

  if (lineUserIds.length === 0) {
    // Fallback ไปที่กลุ่มครอบครัวถ้ามี
    if (familyGroupId) {
      try {
        const res = await fetch('https://api.line.me/v2/bot/message/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            to: familyGroupId,
            messages: [{ type: 'text', text: messageText }],
          }),
        });
        if (res.ok) return { status: 'sent', target: 'family_group_fallback' };
        const errText = await res.text().catch(() => res.statusText);
        return { status: 'failed', reason: `LINE Push HTTP ${res.status}: ${errText.slice(0, 120)}` };
      } catch (error) {
        return { status: 'failed', reason: error.message };
      }
    }
    return { status: 'skipped', reason: 'ยังไม่มีการผูก LINE User ID หรือ LINE_FAMILY_GROUP_ID' };
  }

  try {
    const res = await fetch('https://api.line.me/v2/bot/message/multicast', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        to: lineUserIds,
        messages: [{ type: 'text', text: messageText }],
      }),
    });
    if (res.ok) return { status: 'sent', recipients: lineUserIds.length };
    const errText = await res.text().catch(() => res.statusText);
    return { status: 'failed', reason: `LINE Multicast HTTP ${res.status}: ${errText.slice(0, 120)}` };
  } catch (error) {
    return { status: 'failed', reason: error.message };
  }
}

// --- 3. ส่งผ่าน Web Push (PWA) ---
async function sendToWebPush({ title, body, targetProfiles, url = '/' }) {
  if (!ensureVapidConfigured()) {
    return { status: 'skipped', reason: 'ยังไม่ได้ตั้งค่า VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY' };
  }

  const subscriptions = targetProfiles.flatMap((p) => p.pushSubscriptions || []);
  if (subscriptions.length === 0) {
    return { status: 'skipped', reason: 'ยังไม่มีอุปกรณ์ที่สมัครรับ Web Push' };
  }

  const payload = JSON.stringify({
    title: title || 'สมุดสุขภาพครอบครัว',
    body: body || '',
    url,
    timestamp: Date.now(),
  });

  let sentCount = 0;
  let failedCount = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, payload);
        sentCount++;
      } catch (err) {
        failedCount++;
        console.warn('⚠️ Web Push ส่งไม่สำเร็จ:', err.statusCode || err.message);
      }
    })
  );

  if (sentCount > 0 && failedCount === 0) {
    return { status: 'sent', recipients: sentCount };
  }
  if (sentCount > 0 && failedCount > 0) {
    return { status: 'partial', recipients: sentCount, failed: failedCount };
  }
  return { status: 'failed', reason: `ส่งไม่สำเร็จ ${failedCount} อุปกรณ์` };
}

// --- ศูนย์กลางการส่งแจ้งเตือนหลายช่องทาง ---
async function dispatchNotification({
  title,
  body,
  category = 'broadcast',
  targetUserIds = ['all'],
  senderUserId = 'system',
  channels = ['in_app', 'discord', 'line', 'web_push'],
  discordFields = [],
  discordColor = null,
  discordImageDataUrl = null,
  discordImageUrl = null,
  metadata = {},
}) {
  const db = getDb();
  const allProfiles = await getAllProfiles();
  const isBroadcastAll = targetUserIds.includes('all');

  const targetProfiles = isBroadcastAll
    ? allProfiles
    : allProfiles.filter((p) => targetUserIds.includes(p.id));

  const resolvedTargetIds = isBroadcastAll
    ? ['all']
    : targetProfiles.map((p) => p.id);

  const deliveryStatus = {};

  if (channels.includes('in_app')) {
    deliveryStatus.in_app = { status: 'sent' };
  }

  const externalTasks = [];

  if (channels.includes('discord')) {
    externalTasks.push(
      sendToDiscord({
        title,
        body,
        category,
        fields: discordFields,
        color: discordColor,
        imageDataUrl: discordImageDataUrl,
        imageUrl: discordImageUrl,
      }).then((res) => {
        deliveryStatus.discord = res;
      })
    );
  }

  if (channels.includes('line')) {
    externalTasks.push(
      sendToLine({
        title,
        body,
        targetProfiles,
        isBroadcastAll,
      }).then((res) => {
        deliveryStatus.line = res;
      })
    );
  }

  if (channels.includes('web_push')) {
    externalTasks.push(
      sendToWebPush({
        title,
        body,
        targetProfiles,
      }).then((res) => {
        deliveryStatus.web_push = res;
      })
    );
  }

  await Promise.all(externalTasks);

  const now = new Date();
  const docData = {
    title,
    body,
    category,
    targetUserIds: resolvedTargetIds,
    senderUserId,
    channels,
    deliveryStatus,
    readBy: [],
    metadata,
    createdAt: now,
  };

  const docRef = await db.collection(NOTIFICATIONS_COLLECTION).add(docData);

  return {
    id: docRef.id,
    ...docData,
    createdAtFormatted: formatThaiDateTime(now),
  };
}

// --- Helper สำหรับแจ้งเตือนตอนบันทึกความดัน ---
async function notifyPressureSubmission({
  userId,
  userName,
  systolic,
  diastolic,
  pulse,
  feeling,
  note,
  tookMedication,
  assessment,
  isUrgent,
}) {
  const allProfiles = await getAllProfiles();
  const otherUserIds = allProfiles.filter((p) => p.id !== userId).map((p) => p.id);

  const fields = [
    { name: '👤 สมาชิก', value: userName, inline: true },
    { name: '🩺 ความดัน', value: `${systolic} / ${diastolic} mmHg`, inline: true },
    { name: '📊 ผลประเมิน', value: assessment, inline: true },
  ];

  if (pulse) fields.push({ name: '💓 ชีพจร', value: `${pulse} bpm`, inline: true });
  if (feeling) fields.push({ name: '😊 ความรู้สึก', value: feeling, inline: true });
  if (tookMedication) fields.push({ name: '💊 การทานยา', value: 'ทานยาแล้ว', inline: true });
  if (note) fields.push({ name: '💌 ข้อความถึงบ้าน', value: note, inline: false });

  const title = isUrgent
    ? `🚨 แจ้งเตือนห่วงใย: ${userName} (${assessment})`
    : `🔔 ${userName} จดความดันแล้ว!`;

  const bodyParts = [`ความดัน ${systolic}/${diastolic} mmHg (${assessment})`];
  if (feeling) bodyParts.push(`รู้สึก: ${feeling}`);
  if (note) bodyParts.push(`"${note}"`);
  if (isUrgent) bodyParts.push('💚 แนะนำให้ทักหรือโทรถามไถ่กันหน่อยนะ');

  return dispatchNotification({
    title,
    body: bodyParts.join(' • '),
    category: isUrgent ? 'alert' : 'pressure',
    targetUserIds: otherUserIds.length > 0 ? otherUserIds : ['all'],
    senderUserId: userId,
    channels: isUrgent
      ? ['in_app', 'discord', 'line', 'web_push']
      : ['in_app', 'discord'],
    discordFields: fields,
    discordColor: PRESSURE_COLORS[assessment] || 3447003,
    metadata: { systolic, diastolic, assessment, isUrgent },
  });
}

// --- ดึงประวัติการแจ้งเตือนทั้งหมด (สำหรับ Admin) ---
async function getNotificationLogs(limitCount = 40) {
  const db = getDb();
  const snapshot = await db
    .collection(NOTIFICATIONS_COLLECTION)
    .orderBy('createdAt', 'desc')
    .limit(limitCount)
    .get();

  return snapshot.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      title: d.title,
      body: d.body,
      category: d.category,
      targetUserIds: d.targetUserIds || ['all'],
      senderUserId: d.senderUserId || 'system',
      channels: d.channels || [],
      deliveryStatus: d.deliveryStatus || {},
      readBy: d.readBy || [],
      createdAt: d.createdAt ? d.createdAt.toDate().toISOString() : null,
      createdAtFormatted: formatThaiDateTime(d.createdAt),
    };
  });
}

// --- ดึงแจ้งเตือน In-App สำหรับผู้ใช้คนหนึ่ง ---
async function getUserNotifications(userId, limitCount = 25) {
  const logs = await getNotificationLogs(60);
  return logs
    .filter(
      (n) =>
        (n.channels || []).includes('in_app') &&
        ((n.targetUserIds || []).includes('all') || (n.targetUserIds || []).includes(userId)) &&
        n.senderUserId !== userId
    )
    .slice(0, limitCount)
    .map((n) => ({
      ...n,
      isRead: (n.readBy || []).includes(userId),
    }));
}

async function markNotificationRead(notificationId, userId) {
  const db = getDb();
  const ref = db.collection(NOTIFICATIONS_COLLECTION).doc(notificationId);
  const doc = await ref.get();
  if (!doc.exists) return false;

  const currentReadBy = doc.data().readBy || [];
  if (!currentReadBy.includes(userId)) {
    currentReadBy.push(userId);
    await ref.update({ readBy: currentReadBy });
  }
  return true;
}

async function markAllNotificationsRead(userId) {
  const db = getDb();
  const userNotifs = await getUserNotifications(userId, 50);
  const unread = userNotifs.filter((n) => !n.isRead);
  if (unread.length === 0) return 0;

  const batch = db.batch();
  for (const n of unread) {
    const ref = db.collection(NOTIFICATIONS_COLLECTION).doc(n.id);
    const updatedReadBy = Array.from(new Set([...(n.readBy || []), userId]));
    batch.update(ref, { readBy: updatedReadBy });
  }
  await batch.commit();
  return unread.length;
}

module.exports = {
  getChannelCapabilities,
  dispatchNotification,
  notifyPressureSubmission,
  getNotificationLogs,
  getUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getVapidPublicKey: () => process.env.VAPID_PUBLIC_KEY || '',
};
