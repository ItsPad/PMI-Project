import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const CATEGORY_STYLE = {
  alert: { icon: '🚨', bg: 'bg-rose-50 border-rose-200', badge: 'bg-rose-100 text-rose-700', label: 'แจ้งเตือนห่วงใย' },
  care: { icon: '💌', bg: 'bg-pink-50 border-pink-200', badge: 'bg-pink-100 text-pink-700', label: 'กำลังใจครอบครัว' },
  checkin: { icon: '📍', bg: 'bg-amber-50 border-amber-200', badge: 'bg-amber-100 text-amber-800', label: 'เช็คอินวันนี้' },
  reminder: { icon: '⏰', bg: 'bg-amber-50 border-amber-200', badge: 'bg-amber-100 text-amber-700', label: 'เตือนประจำวัน' },
  broadcast: { icon: '📢', bg: 'bg-emerald-50 border-emerald-200', badge: 'bg-emerald-100 text-emerald-700', label: 'ประกาศจากบ้าน' },
  pressure: { icon: '🩺', bg: 'bg-sky-50 border-sky-200', badge: 'bg-sky-100 text-sky-700', label: 'บันทึกความดัน' },
};

export default function NotificationCenter({
  profile,
  notifications,
  unreadCount,
  onRefresh,
}) {
  const [pushStatus, setPushStatus] = useState('idle'); // idle | enabled | unsupported | no_vapid | error
  const [pushMsg, setPushMsg] = useState('');

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('unsupported');
      return;
    }
    if (Notification.permission === 'granted') {
      setPushStatus('enabled');
    }
  }, []);

  const handleEnablePush = async () => {
    setPushMsg('');
    try {
      const vapid = await api.getVapidPublicKey();
      if (!vapid.enabled || !vapid.publicKey) {
        setPushStatus('no_vapid');
        setPushMsg('หลังบ้านยังไม่ได้ตั้งค่า VAPID Key สำหรับ Web Push (แต่ยังรับแจ้งเตือนในแอป/LINE/Discord ได้ปกติ)');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushMsg('กรุณากดอนุญาตการแจ้งเตือนในเบราว์เซอร์ก่อนนะคะ');
        return;
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapid.publicKey),
      });

      const res = await api.subscribePush(profile.id, sub.toJSON());
      setPushStatus('enabled');
      setPushMsg(res.message || '🔔 เปิดรับแจ้งเตือนบนเครื่องนี้เรียบร้อย!');
    } catch (err) {
      setPushStatus('error');
      setPushMsg(err.message || 'เปิดรับแจ้งเตือนไม่สำเร็จ');
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.markNotificationRead(id, profile.id);
      onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead(profile.id);
      onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-5">
      {/* การ์ดเปิดรับแจ้งเตือนบนมือถือ (Web Push PWA) */}
      <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
              <span>📱</span> แจ้งเตือนเด้งบนมือถือเครื่องนี้
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              รับแจ้งเตือนเตือนทานยา วัดความดัน และกำลังใจจากครอบครัวแม้อยู่นอกแอป
            </p>
          </div>
          {pushStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnablePush}
              className={`px-4 py-2 rounded-2xl text-sm font-bold shrink-0 transition-all active:scale-95 ${
                pushStatus === 'enabled'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm'
              }`}
            >
              {pushStatus === 'enabled' ? 'เปิดแล้ว ✅' : 'เปิดแจ้งเตือน 🔔'}
            </button>
          )}
        </div>
        {pushStatus === 'unsupported' && (
          <p className="text-xs text-amber-600 mt-2">
            เบราว์เซอร์นี้ยังไม่รองรับ Web Push (ถ้าใช้ iPhone ให้กด “เพิ่มไปยังหน้าจอโฮม” ก่อนน้า)
          </p>
        )}
        {pushMsg && <p className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-xl mt-3 font-medium">{pushMsg}</p>}
      </div>

      {/* หัวข้อกล่องแจ้งเตือน */}
      <div className="flex items-center justify-between px-2">
        <h2 className="text-xl font-bold text-gray-700 flex items-center gap-2">
          <span>🔔</span> กล่องแจ้งเตือน ({unreadCount} ยังไม่อ่าน)
        </h2>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
          >
            อ่านทั้งหมด ✓
          </button>
        )}
      </div>

      {/* รายการแจ้งเตือน */}
      {notifications.length === 0 ? (
        <div className="bg-white p-10 rounded-[2.5rem] text-center border-4 border-dashed border-emerald-100">
          <div className="text-5xl mb-2 opacity-60">🕊️</div>
          <p className="text-emerald-500 font-medium">ยังไม่มีแจ้งเตือนใหม่ในตอนนี้จ้า</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const style = CATEGORY_STYLE[n.category] || CATEGORY_STYLE.broadcast;
            return (
              <div
                key={n.id}
                onClick={() => !n.isRead && handleMarkRead(n.id)}
                className={`p-4 rounded-[1.8rem] border-2 transition-all cursor-pointer ${
                  n.isRead
                    ? 'bg-white border-white opacity-80'
                    : `${style.bg} shadow-sm`
                }`}
              >
                <div className="flex justify-between items-start gap-2 mb-1.5">
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${style.badge}`}>
                    {style.icon} {style.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-gray-400">{n.createdAtFormatted}</span>
                    {!n.isRead && <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />}
                  </div>
                </div>
                <div className="font-bold text-gray-800 text-base">{n.title}</div>
                <div className="text-sm text-gray-600 mt-1 whitespace-pre-line">{n.body}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
