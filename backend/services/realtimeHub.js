// ศูนย์กลาง Real-time ผ่าน SSE (Server-Sent Events)
// ไม่ต้องใช้ WebSocket เพิ่ม ทำงานได้ดีบน Render HTTP proxy และประหยัด Firestore reads

const clients = new Map(); // clientId -> { res, userId }
let nextClientId = 1;

function registerClient(userId, res) {
  const id = `sse-${nextClientId++}`;
  clients.set(id, { res, userId });

  // ส่ง heartbeat ทุก 25 วินาทีเพื่อกัน proxy ตัดการเชื่อมต่อ
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      removeClient(id);
    }
  }, 25 * 1000);
  heartbeat.unref?.();

  const cleanup = () => {
    clearInterval(heartbeat);
    removeClient(id);
  };

  return { id, cleanup };
}

function removeClient(id) {
  clients.delete(id);
}

function sendEventToClient(res, eventName, payload) {
  res.write(`event: ${eventName}\n`);
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

// ส่ง event ให้เฉพาะสมาชิกที่เกี่ยวข้อง (หรือทุกคนถ้า targetUserIds === null)
function broadcastEvent(eventName, payload, targetUserIds = null) {
  for (const [id, client] of clients.entries()) {
    if (targetUserIds && !targetUserIds.includes(client.userId)) {
      continue;
    }
    try {
      sendEventToClient(client.res, eventName, payload);
    } catch {
      clients.delete(id);
    }
  }
}

function getOnlineUserIds() {
  return Array.from(new Set(Array.from(clients.values()).map((c) => c.userId)));
}

module.exports = {
  registerClient,
  broadcastEvent,
  getOnlineUserIds,
};
