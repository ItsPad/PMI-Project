import React, { useState, useEffect, useCallback } from 'react';
import FamilyHouseScene from './house/FamilyHouseScene';
import AvatarRenderer from './AvatarRenderer';
import GiftPickerModal from './GiftPickerModal';
import CheckInModal from './CheckInModal';
import { api, resolveMediaUrl } from '../services/api';

const CHECKIN_REACTIONS = ['❤️', '🥰', '👏', '😂'];

export default function FamilyHomeTab({
  currentProfile,
  profiles = [],
  onlineUserIds = [],
  onOpenChatRoom,
  onOpenAlbum,
  onGoToHealth,
  onProfileUpdated,
  onGiftCelebration,
}) {
  const [promptData, setPromptData] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);

  const [albumPreview, setAlbumPreview] = useState([]);
  const [events, setEvents] = useState([]);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evEmoji, setEvEmoji] = useState('🎂');
  const [evYearly, setEvYearly] = useState(true);

  const [giftTarget, setGiftTarget] = useState(null);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [checkinData, setCheckinData] = useState({
    checkedInUserIds: [],
    checkedInCount: 0,
    totalMembers: 4,
    checkins: [],
  });
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadHomeWidgets = useCallback(async () => {
    try {
      const [promptRes, albumRes, eventsRes, checkinsRes] = await Promise.all([
        api.getDailyPrompt(),
        api.getAlbum(),
        api.getEvents(),
        api.getCheckins(),
      ]);
      setPromptData(promptRes);
      setAlbumPreview((albumRes.photos || []).slice(0, 4));
      setEvents(eventsRes || []);
      if (checkinsRes) setCheckinData(checkinsRes);
    } catch (err) {
      console.warn('โหลดข้อมูลหน้าบ้านบางส่วนไม่สำเร็จ:', err.message);
    }
  }, []);

  useEffect(() => {
    loadHomeWidgets();
  }, [loadHomeWidgets]);

  const handleStartDm = (member) => {
    const sorted = [currentProfile.id, member.id].sort();
    onOpenChatRoom?.(`dm_${sorted[0]}_${sorted[1]}`);
  };

  const handleSendPoke = async (member) => {
    try {
      const res = await api.sendPoke(currentProfile.id, member.id);
      showToast(res.message || `💓 ส่งความคิดถึงให้ ${member.displayName} แล้ว!`);
    } catch (err) {
      showToast(err.message || 'ส่งความคิดถึงไม่สำเร็จ');
    }
  };

  const handleUpdateMood = async (moodText) => {
    try {
      const res = await api.updateProfile(currentProfile.id, { moodStatus: moodText });
      onProfileUpdated?.(res.profile);
      showToast('💭 อัปเดตสถานะบนหน้าบ้านแล้ว!');
    } catch (err) {
      showToast(err.message || 'อัปเดตสถานะไม่สำเร็จ');
    }
  };

  const handleAnswerPrompt = async (e) => {
    e.preventDefault();
    if (!answerText.trim() || isAnswering) return;
    setIsAnswering(true);
    try {
      await api.answerDailyPrompt({
        userId: currentProfile.id,
        text: answerText.trim(),
      });
      setAnswerText('');
      showToast('💬 ตอบคำถามประจำวันแล้ว!');
      loadHomeWidgets();
    } catch (err) {
      showToast(err.message || 'บันทึกคำตอบไม่สำเร็จ');
    } finally {
      setIsAnswering(false);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!evTitle.trim() || !evDate) return;
    try {
      await api.createEvent({
        title: evTitle.trim(),
        emoji: evEmoji,
        eventDate: evDate,
        repeatYearly: evYearly,
        createdBy: currentProfile.id,
      });
      setEvTitle('');
      setEvDate('');
      setShowAddEvent(false);
      showToast('📅 เพิ่มวันสำคัญของบ้านแล้ว!');
      loadHomeWidgets();
    } catch (err) {
      showToast(err.message || 'เพิ่มวันสำคัญไม่สำเร็จ');
    }
  };

  const handleDeleteEvent = async (id) => {
    if (!window.confirm('ลบวันสำคัญนี้ใช่ไหมคะ?')) return;
    try {
      await api.deleteEvent(id);
      loadHomeWidgets();
    } catch {
      // ignore
    }
  };

  const handleReactCheckin = async (checkinId, emoji) => {
    try {
      const res = await api.reactToCheckin(checkinId, {
        userId: currentProfile.id,
        emoji,
      });
      setCheckinData((prev) => ({
        ...prev,
        checkins: prev.checkins.map((c) =>
          c.id === checkinId ? { ...c, reactions: res.reactions } : c
        ),
      }));
    } catch {
      // ignore
    }
  };

  const hasCheckedInToday = (checkinData.checkedInUserIds || []).includes(currentProfile.id);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="p-3.5 rounded-2xl bg-pink-100 text-pink-700 text-sm font-bold text-center shadow-sm">
          {toast}
        </div>
      )}

      {/* 🏡 1. ฉากบ้านครอบครัว (Modular Composite สำหรับ Dev แต่งบ้านโดยเฉพาะ) */}
      <FamilyHouseScene
        profiles={profiles}
        currentUserId={currentProfile.id}
        onlineUserIds={onlineUserIds}
        onStartDm={handleStartDm}
        onOpenGift={(member) => setGiftTarget(member)}
        onSendPoke={handleSendPoke}
        onUpdateMood={handleUpdateMood}
      />

      {/* ทางลัดสื่อสารเร็ว 3 ปุ่มใหญ่ (เช็คอิน + แชท + ส่งของขวัญ) */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => setShowCheckInModal(true)}
          className="w-full p-4 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-white rounded-[2rem] shadow-md shadow-amber-200/70 flex items-center justify-between px-5 font-bold active:scale-98 transition-all"
        >
          <div className="flex items-center gap-3 text-left">
            <span className="text-3xl">📍</span>
            <div>
              <div className="text-lg font-extrabold leading-tight">
                {hasCheckedInToday ? 'เช็คอินเพิ่มอีกครั้ง 📸' : 'เช็คอินวันนี้เลย! 📸✍️'}
              </div>
              <div className="text-xs text-amber-50 font-medium">
                ถ่ายรูปจากกล้องหรือเลือกรูป + พิมพ์เล่าให้บ้านฟัง (วันนี้แล้ว {checkinData.checkedInCount}/{checkinData.totalMembers} คน)
              </div>
            </div>
          </div>
          <span className="text-2xl">➜</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onOpenChatRoom?.('family')}
            className="p-3.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-[1.8rem] shadow-md shadow-emerald-200 flex items-center justify-center gap-2 font-bold text-base active:scale-95 transition-all"
          >
            <span className="text-2xl">💬</span>
            <span>เข้าแชทบ้านเรา</span>
          </button>
          <button
            type="button"
            onClick={() => setGiftTarget({ id: 'all', displayName: 'ทุกคนในบ้าน' })}
            className="p-3.5 bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white rounded-[1.8rem] shadow-md shadow-pink-200 flex items-center justify-center gap-2 font-bold text-base active:scale-95 transition-all"
          >
            <span className="text-2xl">🎁</span>
            <span>ส่งของขวัญฟรี</span>
          </button>
        </div>
      </div>

      {/* 📍 ฟีดเช็คอินพร้อมรูปภาพของบ้านเรา */}
      <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-gray-800 flex items-center gap-2">
              <span>📍</span> เช็คอินบ้านเราวันนี้
            </h3>
            <p className="text-xs text-gray-400">
              ใครเช็คอินแล้วบ้าง ({checkinData.checkedInCount}/{checkinData.totalMembers} คน)
            </p>
          </div>
          <div className="flex -space-x-1.5">
            {profiles.map((m) => {
              const done = (checkinData.checkedInUserIds || []).includes(m.id);
              return (
                <div
                  key={m.id}
                  title={`${m.displayName}: ${done ? 'เช็คอินแล้ว' : 'ยังไม่เช็คอิน'}`}
                  className={`relative rounded-full p-0.5 ${
                    done ? 'ring-2 ring-emerald-400' : 'opacity-45 grayscale'
                  }`}
                >
                  <AvatarRenderer avatar={m.avatar} size={30} />
                </div>
              );
            })}
          </div>
        </div>

        {(checkinData.checkins || []).length === 0 ? (
          <button
            type="button"
            onClick={() => setShowCheckInModal(true)}
            className="w-full py-7 rounded-2xl border-2 border-dashed border-amber-200 bg-amber-50/40 text-amber-700 text-sm font-bold hover:bg-amber-50 transition-colors"
          >
            📸 ยังไม่มีใครเช็คอินเลย แตะเพื่อเช็คอินคนแรกของบ้าน!
          </button>
        ) : (
          <div className="space-y-4">
            {(checkinData.checkins || []).slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="rounded-[1.8rem] border-2 border-emerald-50 bg-emerald-50/20 overflow-hidden"
              >
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarRenderer avatar={item.author?.avatar} size={40} />
                    <div className="min-w-0">
                      <div className="font-bold text-gray-800 text-sm truncate">
                        {item.author?.displayName || item.userId}
                      </div>
                      <div className="text-[11px] text-gray-400">{item.createdAtFormatted}</div>
                    </div>
                  </div>
                  <span className="text-2xl shrink-0">{item.moodEmoji}</span>
                </div>

                {item.imageUrl && (
                  <img
                    src={resolveMediaUrl(item.imageUrl)}
                    alt={item.text}
                    loading="lazy"
                    onClick={() => setLightboxUrl(resolveMediaUrl(item.imageUrl))}
                    className="w-full max-h-72 object-cover cursor-zoom-in bg-gray-100"
                  />
                )}

                <div className="p-3.5 space-y-2.5 bg-white">
                  <div className="text-sm sm:text-base font-medium text-gray-800">
                    {item.text}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CHECKIN_REACTIONS.map((emoji) => {
                      const count = (item.reactions || []).filter((r) => r.emoji === emoji).length;
                      const reactedByMe = (item.reactions || []).some(
                        (r) => r.emoji === emoji && r.userId === currentProfile.id
                      );
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleReactCheckin(item.id, emoji)}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                            reactedByMe
                              ? 'bg-pink-100 border-pink-300 text-pink-700'
                              : 'bg-gray-50 border-gray-100 text-gray-600 hover:bg-pink-50'
                          }`}
                        >
                          {emoji} {count > 0 ? count : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 💭 2. คำถามชวนคุยประจำวัน */}
      <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-3.5">
        <div className="flex items-center gap-2">
          <span className="text-2xl">💭</span>
          <div>
            <div className="text-xs font-bold text-emerald-500">คำถามชวนคุยประจำวัน</div>
            <h3 className="text-base sm:text-lg font-extrabold text-gray-800">
              {promptData?.question || 'วันนี้มีเรื่องอะไรที่ทำให้ยิ้มได้บ้าง? 😊'}
            </h3>
          </div>
        </div>

        <form onSubmit={handleAnswerPrompt} className="flex gap-2">
          <input
            type="text"
            maxLength={200}
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="พิมพ์คำตอบสั้นๆ แชร์ให้คนในบ้านอ่าน..."
            className="flex-1 px-4 py-2.5 bg-emerald-50/50 border-2 border-emerald-100 rounded-2xl text-sm focus:outline-none focus:border-emerald-400 focus:bg-white"
          />
          <button
            type="submit"
            disabled={isAnswering || !answerText.trim()}
            className="px-4 py-2.5 bg-emerald-500 disabled:bg-emerald-200 text-white rounded-2xl text-sm font-bold shrink-0"
          >
            ตอบ ✨
          </button>
        </form>

        {promptData?.answers && promptData.answers.length > 0 && (
          <div className="space-y-2 pt-1">
            {promptData.answers.map((ans) => (
              <div
                key={ans.userId}
                className="flex items-start gap-2.5 bg-amber-50/60 p-3 rounded-2xl border border-amber-100/70"
              >
                <AvatarRenderer avatar={ans.author?.avatar} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gray-800">
                    {ans.author?.displayName || ans.userId}{' '}
                    <span className="font-normal text-gray-400">• {ans.createdAt}</span>
                  </div>
                  <div className="text-sm text-gray-700 mt-0.5">{ans.text}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 📸 3. อัลบั้มความทรงจำล่าสุด */}
      <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-extrabold text-gray-800 flex items-center gap-2">
            <span>📸</span> ความทรงจำบ้านเรา
          </h3>
          <button
            type="button"
            onClick={onOpenAlbum}
            className="text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
          >
            ดูทั้งหมด ➜
          </button>
        </div>

        {albumPreview.length === 0 ? (
          <button
            type="button"
            onClick={onOpenAlbum}
            className="w-full py-6 rounded-2xl border-2 border-dashed border-emerald-100 text-sm text-emerald-500 font-medium hover:bg-emerald-50/40 transition-colors"
          >
            📷 ยังไม่มีรูปในอัลบั้ม แตะเพื่อเพิ่มรูปแรกของบ้านเรา!
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {albumPreview.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={onOpenAlbum}
                className="aspect-square rounded-2xl overflow-hidden bg-gray-100"
              >
                <img
                  src={resolveMediaUrl(photo.imageUrl)}
                  alt={photo.caption || 'รูปครอบครัว'}
                  className="w-full h-full object-cover hover:scale-105 transition-transform"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 📅 4. ปฏิทินวันสำคัญ & นับถอยหลัง */}
      <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-gray-800 flex items-center gap-2">
            <span>📅</span> วันสำคัญ & นัดหมายบ้านเรา
          </h3>
          <button
            type="button"
            onClick={() => setShowAddEvent((prev) => !prev)}
            className="text-xs font-bold px-3 py-1.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700"
          >
            {showAddEvent ? 'ปิด' : '➕ เพิ่มวันสำคัญ'}
          </button>
        </div>

        {showAddEvent && (
          <form onSubmit={handleCreateEvent} className="p-3.5 bg-sky-50/60 rounded-2xl space-y-2.5">
            <div className="flex gap-2">
              <select
                value={evEmoji}
                onChange={(e) => setEvEmoji(e.target.value)}
                className="px-2.5 py-2 bg-white border border-sky-200 rounded-xl text-lg"
              >
                <option value="🎂">🎂</option>
                <option value="🍽️">🍽️</option>
                <option value="🚗">🚗</option>
                <option value="🩺">🩺</option>
                <option value="🎉">🎉</option>
              </select>
              <input
                type="text"
                maxLength={80}
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="เช่น วันเกิดคุณแม่, นัดกินหมูกระทะ"
                className="flex-1 px-3 py-2 bg-white border border-sky-200 rounded-xl text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="flex-1 px-3 py-2 bg-white border border-sky-200 rounded-xl text-sm"
              />
              <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
                <input
                  type="checkbox"
                  checked={evYearly}
                  onChange={(e) => setEvYearly(e.target.checked)}
                  className="accent-sky-500"
                />
                วนทุกปี
              </label>
              <button
                type="submit"
                className="px-4 py-2 bg-sky-500 text-white rounded-xl text-xs font-bold"
              >
                บันทึก
              </button>
            </div>
          </form>
        )}

        {events.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-3">
            ยังไม่มีวันสำคัญ กด “➕ เพิ่มวันสำคัญ” เพื่อเก็บวันเกิดหรือวันนัดทานข้าวกันนะ 🎂
          </p>
        ) : (
          <div className="space-y-2">
            {events.slice(0, 5).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between p-3 rounded-2xl bg-gray-50/80 border border-gray-100"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-2xl">{ev.emoji}</span>
                  <div className="min-w-0">
                    <div className="font-bold text-gray-800 text-sm truncate">{ev.title}</div>
                    <div className="text-[11px] text-gray-400">{ev.eventDate}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      ev.daysLeft === 0
                        ? 'bg-rose-100 text-rose-600'
                        : ev.daysLeft > 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {ev.daysLeft === 0
                      ? 'วันนี้เลย! 🎉'
                      : ev.daysLeft > 0
                      ? `อีก ${ev.daysLeft} วัน`
                      : 'ผ่านมาแล้ว'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev.id)}
                    className="text-xs text-gray-400 hover:text-rose-500"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 🩺 มุมสุขภาพแบบกะทัดรัด (เรื่องรอง) */}
      <button
        type="button"
        onClick={onGoToHealth}
        className="w-full p-4 bg-white/80 hover:bg-white rounded-[2rem] border-2 border-emerald-100 flex items-center justify-between text-left transition-all active:scale-98"
      >
        <div className="flex items-center gap-3">
          <span className="text-2xl bg-emerald-50 w-11 h-11 rounded-2xl flex items-center justify-center">
            🩺
          </span>
          <div>
            <div className="font-bold text-gray-700 text-sm">มุมดูแลสุขภาพ & จดความดัน</div>
            <div className="text-xs text-gray-400">บันทึกความดัน ดูกราฟ และสรุปพบแพทย์</div>
          </div>
        </div>
        <span className="text-emerald-400 font-bold text-lg pr-1">➜</span>
      </button>

      {/* Modal ส่งของขวัญด่วนจากหน้าบ้าน */}
      <GiftPickerModal
        isOpen={Boolean(giftTarget)}
        onClose={() => setGiftTarget(null)}
        currentProfile={currentProfile}
        profiles={profiles}
        defaultRecipientId={giftTarget?.id || 'all'}
        onGiftSent={(giftInfo) => {
          onGiftCelebration?.(giftInfo);
        }}
      />

      {/* Modal เช็คอิน (บังคับพิมพ์ข้อความ + ถ่ายรูป/เลือกรูป) */}
      <CheckInModal
        isOpen={showCheckInModal}
        onClose={() => setShowCheckInModal(false)}
        currentProfile={currentProfile}
        onCheckedIn={(res) => {
          if (res?.profile) onProfileUpdated?.(res.profile);
          showToast(res?.message || '📍 เช็คอินวันนี้เรียบร้อยแล้ว!');
          loadHomeWidgets();
        }}
      />

      {/* Lightbox ดูรูปเช็คอินเต็มจอ */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl('')}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="Full check-in photo"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
