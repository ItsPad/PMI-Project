import React, { useState, useEffect, useCallback } from 'react';
import AvatarRenderer from './AvatarRenderer';
import { WeatherShareModal } from './WeatherCard';
import { api } from '../services/api';
import { useConfirm } from './ui/UIProvider';

const QUICK_TEMPLATES = [
  {
    label: '🩺 เตือนวัดความดัน',
    title: '🩺 ถึงเวลาวัดความดันแล้วจ้า!',
    body: 'มาจดความดันวันนี้กันเถอะ คนในบ้านรอส่งกำลังใจอยู่นะ 💚',
    category: 'reminder',
  },
  {
    label: '💊 เตือนทานยา',
    title: '💊 อย่าลืมทานยานะคะ',
    body: 'ทานยาให้ตรงเวลา แล้วดื่มน้ำตามเยอะๆ น้า เป็นห่วงจัง 💚',
    category: 'reminder',
  },
  {
    label: '🍚 ชวนทานข้าว',
    title: '🍚 วันนี้ทานข้าวกันหรือยัง?',
    body: 'อย่าลืมทานข้าวให้ครบมื้อนะ ลดเค็ม ลดมัน เพื่อสุขภาพที่ดีของบ้านเรา 🍲',
    category: 'broadcast',
  },
  {
    label: '❤️ คิดถึงทุกคน',
    title: '❤️ คิดถึงทุกคนในบ้านเลย!',
    body: 'แวะเข้ามาเช็คอินและอัปเดตความรู้สึกวันนี้กันหน่อยน้า 🫂',
    category: 'care',
  },
];

const DAY_LABELS = [
  { id: 0, label: 'อา' },
  { id: 1, label: 'จ' },
  { id: 2, label: 'อ' },
  { id: 3, label: 'พ' },
  { id: 4, label: 'พฤ' },
  { id: 5, label: 'ศ' },
  { id: 6, label: 'ส' },
];

const CHANNEL_LIST = [
  { id: 'in_app', label: '🔔 ในแอป' },
  { id: 'discord', label: '🎮 Discord' },
  { id: 'line', label: '💬 LINE' },
  { id: 'web_push', label: '📱 Web Push' },
];

export default function AdminPanel({ onClose }) {
  const confirm = useConfirm();
  const [token, setToken] = useState(() => localStorage.getItem('pmiAdminToken') || '');
  const [pin, setPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [tab, setTab] = useState('send'); // send | schedules | logs | users
  const [status, setStatus] = useState(null);
  const [users, setUsers] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // ฟอร์มส่งแจ้งเตือนทันที
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('broadcast');
  const [targetUserIds, setTargetUserIds] = useState(['all']);
  const [channels, setChannels] = useState(['in_app', 'discord', 'line', 'web_push']);
  const [isSending, setIsSending] = useState(false);
  const [showWeatherModal, setShowWeatherModal] = useState(false);

  // ฟอร์มสร้างตารางเวลาใหม่
  const [schedName, setSchedName] = useState('');
  const [schedTime, setSchedTime] = useState('08:00');
  const [schedTitle, setSchedTitle] = useState('🩺 สวัสดีตอนเช้า อย่าลืมวัดความดันน้า');
  const [schedBody, setSchedBody] = useState('มาเช็คอินความดันตอนเช้ากันเถอะ คนในบ้านเป็นห่วง 💚');
  const [schedDays, setSchedDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [schedOnlyNotLogged, setSchedOnlyNotLogged] = useState(true);
  const [schedChannels, setSchedChannels] = useState(['in_app', 'discord', 'line', 'web_push']);

  // เก็บ LINE User ID ชั่วคราวตอนแก้ไข
  const [lineEdits, setLineEdits] = useState({});

  const showFeedback = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: '', text: '' }), 4500);
  };

  const handleLogoutAdmin = () => {
    localStorage.removeItem('pmiAdminToken');
    setToken('');
  };

  const loadAdminData = useCallback(async () => {
    if (!token) return;
    try {
      const [statusData, usersData, schedulesData, logsData] = await Promise.all([
        api.getAdminStatus(token),
        api.adminGetUsers(token),
        api.adminGetSchedules(token),
        api.adminGetLogs(token),
      ]);
      setStatus(statusData);
      setUsers(usersData);
      setSchedules(schedulesData);
      setLogs(logsData);
      const map = {};
      usersData.forEach((u) => {
        map[u.id] = u.lineUserId || '';
      });
      setLineEdits(map);
    } catch (err) {
      if (err.status === 401) {
        handleLogoutAdmin();
      } else {
        showFeedback('error', err.message || 'โหลดข้อมูลหลังบ้านไม่สำเร็จ');
      }
    }
  }, [token]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await api.adminLogin(pin);
      localStorage.setItem('pmiAdminToken', res.token);
      setToken(res.token);
      setPin('');
    } catch (err) {
      setLoginError(err.message || 'รหัส PIN ไม่ถูกต้อง');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const toggleTarget = (id) => {
    if (id === 'all') {
      setTargetUserIds(['all']);
      return;
    }
    setTargetUserIds((prev) => {
      const withoutAll = prev.filter((x) => x !== 'all');
      if (withoutAll.includes(id)) {
        const next = withoutAll.filter((x) => x !== id);
        return next.length === 0 ? ['all'] : next;
      }
      return [...withoutAll, id];
    });
  };

  const toggleChannel = (list, setList, id) => {
    setList((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSendInstant = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showFeedback('error', 'กรุณากรอกหัวข้อและข้อความแจ้งเตือนก่อนส่ง');
      return;
    }
    setIsSending(true);
    try {
      const res = await api.adminSendNotification(token, {
        title: title.trim(),
        body: body.trim(),
        category,
        targetUserIds,
        channels,
      });
      showFeedback('success', res.message || '🚀 ส่งแจ้งเตือนเรียบร้อยแล้ว!');
      setTitle('');
      setBody('');
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message || 'ส่งแจ้งเตือนไม่สำเร็จ');
    } finally {
      setIsSending(false);
    }
  };

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    try {
      await api.adminCreateSchedule(token, {
        name: schedName.trim() || schedTitle.trim(),
        timeOfDay: schedTime,
        title: schedTitle.trim(),
        body: schedBody.trim(),
        daysOfWeek: schedDays,
        targetUserIds: ['all'],
        channels: schedChannels,
        onlyIfNotLoggedToday: schedOnlyNotLogged,
        enabled: true,
      });
      setSchedName('');
      showFeedback('success', '⏰ เพิ่มตารางแจ้งเตือนอัตโนมัติแล้ว!');
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message || 'สร้างตารางแจ้งเตือนไม่สำเร็จ');
    }
  };

  const handleToggleSchedule = async (sched) => {
    try {
      await api.adminUpdateSchedule(token, sched.id, { enabled: !sched.enabled });
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message);
    }
  };

  const handleDeleteSchedule = async (id) => {
    const ok = await confirm({ title: 'ลบตารางแจ้งเตือนนี้ใช่ไหมคะ?', confirmText: 'ลบเลย', tone: 'danger' });
    if (!ok) return;
    try {
      await api.adminDeleteSchedule(token, id);
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message);
    }
  };

  const handleRunScheduleNow = async (scheduleId = null) => {
    try {
      const res = await api.adminRunSchedulesNow(token, scheduleId);
      showFeedback('success', res.message || 'รันตารางแจ้งเตือนเรียบร้อย!');
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message);
    }
  };

  const handleRetryLog = async (id) => {
    try {
      await api.adminRetryNotification(token, id);
      showFeedback('success', '🔄 ส่งแจ้งเตือนซ้ำเรียบร้อยแล้ว!');
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message);
    }
  };

  const handleSaveUserSettings = async (user) => {
    try {
      await api.adminUpdateUser(token, user.id, {
        lineUserId: lineEdits[user.id] || '',
        reminderEnabled: user.reminderEnabled,
      });
      showFeedback('success', `✅ บันทึกการตั้งค่าของ ${user.displayName} แล้ว`);
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message);
    }
  };

  const handleToggleUserReminder = async (user) => {
    try {
      await api.adminUpdateUser(token, user.id, {
        reminderEnabled: !user.reminderEnabled,
      });
      loadAdminData();
    } catch (err) {
      showFeedback('error', err.message);
    }
  };

  // --- หน้าล็อกอิน Admin PIN ---
  if (!token) {
    return (
      <div className="min-h-screen bg-polka flex items-center justify-center p-4 font-Kanit">
        <div className="bg-white p-8 rounded-card shadow-xl border-4 border-white max-w-sm w-full text-center">
          <div className="text-5xl mb-3">🔐</div>
          <h1 className="text-2xl font-extrabold text-gray-800 mb-1">ระบบหลังบ้านแจ้งเตือน</h1>
          <p className="text-sm text-gray-500 mb-6">
            กรอกรหัส Admin PIN เพื่อจัดการและส่งแจ้งเตือนครอบครัว
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="กรอก Admin PIN"
              className="w-full p-4 bg-emerald-50/50 border-2 border-emerald-100 rounded-2xl text-center text-2xl font-black tracking-widest focus:border-emerald-400 focus:bg-white focus:outline-none"
            />
            {loginError && (
              <div className="text-sm font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              disabled={isLoggingIn || !pin}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-200 text-white rounded-2xl font-bold text-lg shadow-md"
            >
              {isLoggingIn ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบหลังบ้าน 🚀'}
            </button>
          </form>

          <p className="text-xs text-gray-500 mt-4">
            (หากยังไม่ได้ตั้งค่า ADMIN_PIN ใน .env รหัสเริ่มต้นคือ 1234)
          </p>

          <button
            type="button"
            onClick={onClose}
            className="mt-5 text-sm font-bold text-emerald-600 hover:underline"
          >
            ← กลับหน้าแอปครอบครัว
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-polka font-Kanit pb-12">
      {/* Header หลังบ้าน */}
      <div className="bg-slate-800 text-white p-4 sticky top-0 z-20 shadow-md">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">⚙️</span>
            <div>
              <div className="font-bold text-lg leading-tight">ระบบหลังบ้านแจ้งเตือนครอบครัว</div>
              <div className="text-xs text-slate-300">PMI Notification Console</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogoutAdmin}
              className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-rose-600 text-xs font-bold transition-colors"
            >
              ล็อกออก
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-xs font-bold transition-colors"
            >
              กลับหน้าแอป
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-5">
        {/* แจ้งเตือนถ้ายังใช้ PIN เริ่มต้น */}
        {status?.usingDefaultPin && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
            ⚠️ ตอนนี้กำลังใช้ Admin PIN เริ่มต้น (<code>1234</code>) แนะนำให้ตั้งค่า <code>ADMIN_PIN</code> ในไฟล์ <code>.env</code> หรือ Render Environment Variables เพื่อความปลอดภัย
          </div>
        )}

        {/* แถบสถานะช่องทางทั้งหมด */}
        {status?.channels && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(status.channels).map(([key, info]) => (
              <div
                key={key}
                className={`p-3 rounded-2xl border text-center bg-white ${
                  info.configured ? 'border-emerald-200' : 'border-gray-200 opacity-75'
                }`}
              >
                <div className="text-xs font-bold text-gray-700 truncate">{info.label}</div>
                <div
                  className={`text-xs font-bold mt-1 ${
                    info.configured ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                >
                  {info.configured ? '● พร้อมใช้งาน' : '○ ยังไม่ตั้งค่า Env'}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* แท็บเมนูหลักหลังบ้าน */}
        <div className="grid grid-cols-4 gap-1.5 bg-white p-1.5 rounded-2xl shadow-sm border border-emerald-50">
          {[
            { id: 'send', label: 'ส่งทันที', icon: '🚀' },
            { id: 'schedules', label: 'ตั้งเวลา', icon: '⏰' },
            { id: 'logs', label: 'ประวัติส่ง', icon: '📜' },
            { id: 'users', label: 'สมาชิก', icon: '👨‍👩‍👧‍👦' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition-all ${
                tab === t.id
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-gray-500 hover:bg-emerald-50'
              }`}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {feedback.text && (
          <div
            className={`p-3.5 rounded-2xl text-sm font-bold text-center ${
              feedback.type === 'success'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-rose-100 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* ================= TAB 1: ส่งแจ้งเตือนทันที ================= */}
        {tab === 'send' && (
          <form onSubmit={handleSendInstant} className="bg-white p-5 sm:p-6 rounded-card shadow-sm border-4 border-white space-y-5">
            <div>
              <div className="text-sm font-bold text-gray-600 mb-2">✨ เทมเพลตข้อความด่วน</div>
              <div className="flex flex-wrap gap-2">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setTitle(tpl.title);
                      setBody(tpl.body);
                      setCategory(tpl.category);
                    }}
                    className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors"
                  >
                    {tpl.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowWeatherModal(true)}
                  className="px-3 py-1.5 rounded-full bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs font-bold transition-colors"
                >
                  🌤️ ดึงค่าฝุ่น & อากาศตรงนี้
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">👥 เลือกผู้รับ</label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => toggleTarget('all')}
                  className={`px-3.5 py-2 rounded-2xl text-sm font-bold border-2 ${
                    targetUserIds.includes('all')
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'bg-gray-50 border-gray-100 text-gray-600'
                  }`}
                >
                  🏡 ทุกคนในบ้าน
                </button>
                {users.map((u) => {
                  const selected = targetUserIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleTarget(u.id)}
                      className={`px-3 py-1.5 rounded-2xl text-sm font-bold border-2 flex items-center gap-1.5 ${
                        selected
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                          : 'bg-gray-50 border-gray-100 text-gray-600'
                      }`}
                    >
                      <AvatarRenderer avatar={u.avatar} size={24} />
                      <span>{u.displayName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">📡 ช่องทางจัดส่ง</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CHANNEL_LIST.map((ch) => {
                  const checked = channels.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChannel(channels, setChannels, ch.id)}
                      className={`p-2.5 rounded-2xl border-2 text-xs font-bold transition-all ${
                        checked
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                          : 'bg-gray-50 border-gray-100 text-gray-500'
                      }`}
                    >
                      {checked ? '✅ ' : '⬜ '} {ch.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">หัวข้อแจ้งเตือน</label>
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น 💊 อย่าลืมทานยานะคะ"
                  className="w-full p-3.5 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-emerald-400 focus:bg-white focus:outline-none font-bold"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">ข้อความ</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="พิมพ์ข้อความห่วงใยที่ต้องการส่งถึงครอบครัว..."
                  className="w-full p-3.5 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-emerald-400 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSending}
              className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-200 text-white rounded-2xl font-bold text-lg shadow-lg shadow-emerald-200 active:scale-95 transition-all"
            >
              {isSending ? 'กำลังส่งแจ้งเตือน... ⏳' : 'ส่งแจ้งเตือนทันที 🚀'}
            </button>
          </form>
        )}

        {/* ================= TAB 2: ตั้งเวลาแจ้งเตือนอัตโนมัติ ================= */}
        {tab === 'schedules' && (
          <div className="space-y-5">
            <form onSubmit={handleCreateSchedule} className="bg-white p-5 rounded-card shadow-sm border-4 border-white space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-800 text-lg">➕ เพิ่มตารางแจ้งเตือนอัตโนมัติ</h3>
                <button
                  type="button"
                  onClick={() => handleRunScheduleNow(null)}
                  className="px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-700 text-xs font-bold"
                >
                  ▶️ เช็กและรันตารางที่ถึงเวลา
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-600 mb-1">ชื่อตาราง</label>
                  <input
                    type="text"
                    value={schedName}
                    onChange={(e) => setSchedName(e.target.value)}
                    placeholder="เช่น เตือนวัดความดันตอนเช้า"
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">เวลา (เวลาไทย)</label>
                  <input
                    type="time"
                    value={schedTime}
                    onChange={(e) => setSchedTime(e.target.value)}
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={schedTitle}
                  onChange={(e) => setSchedTitle(e.target.value)}
                  placeholder="หัวข้อแจ้งเตือน"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold"
                />
                <textarea
                  rows={2}
                  value={schedBody}
                  onChange={(e) => setSchedBody(e.target.value)}
                  placeholder="ข้อความแจ้งเตือน"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                />
              </div>

              <div>
                <div className="text-xs font-bold text-gray-600 mb-1.5">วันที่ต้องการให้แจ้งเตือน</div>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_LABELS.map((d) => {
                    const active = schedDays.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setSchedDays((prev) =>
                            prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                          )
                        }
                        className={`w-10 h-10 rounded-full text-xs font-bold ${
                          active ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={schedOnlyNotLogged}
                  onChange={(e) => setSchedOnlyNotLogged(e.target.checked)}
                  className="w-5 h-5 accent-emerald-500"
                />
                <span className="text-sm font-bold text-amber-900">
                  🎯 แจ้งเตือนเฉพาะคนที่ยังไม่ได้จดความดันวันนี้เท่านั้น (Smart Reminder)
                </span>
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CHANNEL_LIST.map((ch) => {
                  const checked = schedChannels.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChannel(schedChannels, setSchedChannels, ch.id)}
                      className={`p-2 rounded-xl border text-xs font-bold ${
                        checked
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                          : 'bg-gray-50 border-gray-200 text-gray-500'
                      }`}
                    >
                      {checked ? '✅ ' : '⬜ '} {ch.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-bold text-base"
              >
                บันทึกตารางแจ้งเตือน ⏰
              </button>
            </form>

            {/* รายการตารางเวลาที่มีอยู่ */}
            <div className="space-y-3">
              {schedules.length === 0 ? (
                <div className="bg-white p-8 rounded-card text-center text-gray-500">
                  ยังไม่มีตารางแจ้งเตือนอัตโนมัติ สร้างรายการแรกด้านบนได้เลย!
                </div>
              ) : (
                schedules.map((s) => (
                  <div
                    key={s.id}
                    className={`bg-white p-4 rounded-card border-2 shadow-sm ${
                      s.enabled ? 'border-emerald-100' : 'border-gray-100 opacity-65'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xl font-black text-emerald-600">{s.timeOfDay}</span>
                          <span className="font-bold text-gray-800">{s.name}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1">{s.title} — {s.body}</div>
                        <div className="flex flex-wrap gap-1.5 mt-2 text-xs font-bold">
                          {s.onlyIfNotLoggedToday && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                              🎯 เฉพาะคนยังไม่วัดวันนี้
                            </span>
                          )}
                          {s.lastRunAt && (
                            <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                              รันล่าสุด: {s.lastRunAt}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRunScheduleNow(s.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                          title="ทดสอบส่งตารางนี้ทันที"
                        >
                          ▶️ ส่งเลย
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSchedule(s)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold ${
                            s.enabled
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {s.enabled ? 'เปิดอยู่' : 'ปิดอยู่'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(s.id)}
                          className="p-1.5 rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white text-xs"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 3: ประวัติการส่งแจ้งเตือน (Logs) ================= */}
        {tab === 'logs' && (
          <div className="space-y-3">
            {logs.length === 0 ? (
              <div className="bg-white p-8 rounded-card text-center text-gray-500">
                ยังไม่มีประวัติการส่งแจ้งเตือน
              </div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="bg-white p-4 rounded-card border border-emerald-50 shadow-sm space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-gray-800">{log.title}</div>
                      <div className="text-xs text-gray-500 mt-0.5 whitespace-pre-line">{log.body}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRetryLog(log.id)}
                      className="px-3 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold shrink-0"
                    >
                      🔄 ส่งซ้ำ
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-50 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(log.deliveryStatus || {}).map(([ch, st]) => {
                        const color =
                          st.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-700'
                            : st.status === 'failed'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-gray-100 text-gray-500';
                        return (
                          <span key={ch} title={st.reason || ''} className={`px-2 py-0.5 rounded-full font-bold ${color}`}>
                            {ch}: {st.status}
                            {st.reason ? ` (${st.reason})` : ''}
                          </span>
                        );
                      })}
                    </div>
                    <span className="text-gray-500">{log.createdAtFormatted}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ================= TAB 4: จัดการสมาชิก & ผูก LINE ================= */}
        {tab === 'users' && (
          <div className="space-y-3.5">
            {users.map((u) => (
              <div key={u.id} className="bg-white p-4 rounded-card shadow-sm border border-emerald-50 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AvatarRenderer avatar={u.avatar} size={52} />
                    <div>
                      <div className="font-bold text-gray-800 text-lg">
                        {u.displayName}{' '}
                        <span className="text-xs text-gray-500 font-normal">({u.id})</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        📱 Web Push: {u.pushDeviceCount} เครื่อง
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleUserReminder(u)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      u.reminderEnabled
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {u.reminderEnabled ? '🔔 รับแจ้งเตือน' : '🔕 ปิดเตือน'}
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={lineEdits[u.id] || ''}
                    onChange={(e) => setLineEdits((prev) => ({ ...prev, [u.id]: e.target.value }))}
                    placeholder="LINE User ID รายบุคคล (ขึ้นต้นด้วย U...)"
                    className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveUserSettings(u)}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
                  >
                    บันทึก
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <WeatherShareModal
        isOpen={showWeatherModal}
        onClose={() => setShowWeatherModal(false)}
        mode="pick"
        onConfirmWeather={(w) => {
          const tempStr = w.temperature !== null ? ` (${w.temperature}°C)` : '';
          const pmStr =
            w.pm25 !== null ? `ฝุ่น PM2.5: ${w.pm25} µg/m³ (${w.pm25Label})` : '';
          setTitle(
            w.pm25IsHigh
              ? `😷 แจ้งเตือนค่าฝุ่น PM2.5 — ${w.locationName}`
              : `🌤️ รายงานอากาศ & ค่าฝุ่น — ${w.locationName}`
          );
          setBody(
            [`${w.weatherEmoji} ${w.weatherText}${tempStr}`, pmStr, `💚 ${w.pm25Advice}`]
              .filter(Boolean)
              .join('\n')
          );
          setCategory(w.pm25IsHigh ? 'alert' : 'broadcast');
        }}
      />
    </div>
  );
}
