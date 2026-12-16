import React, { useState, useEffect, useCallback } from 'react';
import FamilyHouseScene from './house/FamilyHouseScene';
import AvatarRenderer from './AvatarRenderer';
import GiftPickerModal from './GiftPickerModal';
import CheckInModal from './CheckInModal';
import { WeatherCard } from './WeatherCard';
import Modal from './ui/Modal';
import { useConfirm, useToast } from './ui/UIProvider';
import { api, resolveMediaUrl } from '../services/api';

const CHECKIN_REACTIONS = [
  { emoji: '❤️', label: 'รักเลย' },
  { emoji: '👏', label: 'เก่งมาก' },
  { emoji: '🥰', label: 'น่ารัก' },
  { emoji: '😂', label: 'ขำจัง' },
];

const PREVIEW_COUNT = 3;

/** การ์ดหัวข้อมาตรฐานของหน้าบ้าน */
function SectionCard({ icon, title, action, children }) {
  return (
    <section className="bg-white p-5 rounded-card shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-gray-800 flex items-center gap-2">
          <span aria-hidden="true">{icon}</span>
          <span>{title}</span>
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ShowMoreButton({ expanded, total, onToggle }) {
  if (total <= PREVIEW_COUNT) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full py-3 rounded-2xl bg-gray-50 hover:bg-gray-100 text-gray-700 text-base font-bold"
    >
      {expanded ? 'ย่อกลับ ▲' : `ดูทั้งหมด ${total} รายการ ▼`}
    </button>
  );
}

export default function FamilyHomeTab({
  currentProfile,
  profiles = [],
  onlineUserIds = [],
  onOpenChatRoom,
  onOpenAlbum,
  onProfileUpdated,
  onGiftCelebration,
}) {
  const toast = useToast();
  const confirm = useConfirm();

  const [promptData, setPromptData] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [isEditingAnswer, setIsEditingAnswer] = useState(false);

  const [albumPreview, setAlbumPreview] = useState([]);
  const [events, setEvents] = useState([]);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evEmoji, setEvEmoji] = useState('🎂');
  const [evYearly, setEvYearly] = useState(true);

  const [giftTarget, setGiftTarget] = useState(null);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [showAllCheckins, setShowAllCheckins] = useState(false);
  const [checkinData, setCheckinData] = useState({
    checkedInUserIds: [],
    checkedInCount: 0,
    totalMembers: 4,
    checkins: [],
  });
  const [lightboxUrl, setLightboxUrl] = useState('');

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
      toast(res.message || `💓 ส่งความคิดถึงให้ ${member.displayName} แล้ว!`);
    } catch (err) {
      toast(err.message || 'ส่งความคิดถึงไม่สำเร็จ', { type: 'error' });
    }
  };

  const handleUpdateMood = async (moodText) => {
    try {
      const res = await api.updateProfile(currentProfile.id, { moodStatus: moodText });
      onProfileUpdated?.(res.profile);
      toast('💭 อัปเดตข้อความบนหน้าบ้านแล้ว!');
    } catch (err) {
      toast(err.message || 'อัปเดตไม่สำเร็จ', { type: 'error' });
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
      setIsEditingAnswer(false);
      toast('💬 ส่งคำตอบเรียบร้อยแล้วจ้า!');
      loadHomeWidgets();
    } catch (err) {
      toast(err.message || 'บันทึกคำตอบไม่สำเร็จ', { type: 'error' });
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
      toast('📅 เพิ่มวันสำคัญของบ้านแล้ว!');
      loadHomeWidgets();
    } catch (err) {
      toast(err.message || 'เพิ่มวันสำคัญไม่สำเร็จ', { type: 'error' });
    }
  };

  const handleDeleteEvent = async (ev) => {
    const ok = await confirm({
      title: `ลบ "${ev.title}" ใช่ไหมคะ?`,
      message: 'วันสำคัญนี้จะหายไปจากหน้าบ้านของทุกคน',
      confirmText: 'ลบเลย',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await api.deleteEvent(ev.id);
      loadHomeWidgets();
    } catch (err) {
      toast(err.message || 'ลบไม่สำเร็จ', { type: 'error' });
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

  const checkedInIds = checkinData.checkedInUserIds || [];
  const hasCheckedInToday = checkedInIds.includes(currentProfile.id);
  const checkins = checkinData.checkins || [];
  const visibleCheckins = showAllCheckins ? checkins : checkins.slice(0, PREVIEW_COUNT);
  const answers = promptData?.answers || [];
  const visibleAnswers = showAllAnswers ? answers : answers.slice(0, PREVIEW_COUNT);
  const hasAnsweredToday = answers.some((a) => a.userId === currentProfile.id);
  const soonEvent = events.find((ev) => ev.daysLeft >= 0 && ev.daysLeft <= 3);

  return (
    <div className="space-y-4">
      {/* 🎉 แจ้งวันสำคัญที่ใกล้มาถึง (ภายใน 3 วัน) */}
      {soonEvent && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3">
          <span className="text-3xl" aria-hidden="true">
            {soonEvent.emoji}
          </span>
          <div className="min-w-0">
            <div className="text-base font-extrabold text-rose-800 truncate">{soonEvent.title}</div>
            <div className="text-sm text-rose-700 font-medium">
              {soonEvent.daysLeft === 0 ? 'วันนี้เลย! 🎉' : `อีก ${soonEvent.daysLeft} วัน`}
            </div>
          </div>
        </div>
      )}

      {/* 🏡 1. ฉากบ้านครอบครัว + การ์ดสมาชิก */}
      <FamilyHouseScene
        profiles={profiles}
        currentUserId={currentProfile.id}
        onlineUserIds={onlineUserIds}
        onStartDm={handleStartDm}
        onOpenGift={(member) => setGiftTarget(member)}
        onSendPoke={handleSendPoke}
        onUpdateMood={handleUpdateMood}
      />

      {/* 📸 2. ปุ่มเช็คอินวันนี้ — สีเหลืองคือ "สิ่งที่ต้องทำวันนี้" ทั้งแอป; เช็คอินแล้วจะลดความเด่นลง */}
      {hasCheckedInToday ? (
        <button
          type="button"
          onClick={() => setShowCheckInModal(true)}
          className="w-full p-4 bg-white rounded-card shadow-sm border-2 border-emerald-200 flex items-center justify-between gap-3 active:scale-98 transition-transform"
        >
          <span className="flex items-center gap-3 text-left">
            <span className="text-3xl" aria-hidden="true">
              ✅
            </span>
            <span>
              <span className="block text-lg font-extrabold text-emerald-800">เช็คอินวันนี้แล้ว</span>
              <span className="block text-sm text-gray-600">อยากเล่าเพิ่ม แตะเพื่อเพิ่มรูปได้อีก</span>
            </span>
          </span>
          <span className="text-emerald-700 font-bold text-base shrink-0">+ เพิ่มรูป</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowCheckInModal(true)}
          className="w-full p-5 bg-amber-400 hover:bg-amber-300 text-amber-950 rounded-card shadow-md shadow-amber-200 flex items-center justify-between gap-3 active:scale-98 transition-all"
        >
          <span className="flex items-center gap-3.5 text-left">
            <span
              className="text-4xl bg-white/50 w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              📸
            </span>
            <span>
              <span className="block text-xl font-extrabold leading-snug">เช็คอินวันนี้</span>
              <span className="block text-sm font-medium">ถ่ายรูป + เล่าสั้นๆ ให้คนในบ้านดู</span>
            </span>
          </span>
          <span className="bg-white text-amber-900 px-4 py-2.5 rounded-xl font-extrabold text-base shrink-0">
            เริ่มเลย
          </span>
        </button>
      )}

      {/* 📍 3. เช็คอินของคนในบ้านวันนี้ */}
      <SectionCard
        icon="📍"
        title="เช็คอินวันนี้"
        action={
          <span className="text-sm font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full">
            {checkinData.checkedInCount}/{checkinData.totalMembers} คน
          </span>
        }
      >
        {/* ใครเช็คอินแล้วบ้าง — รูปอวตารพร้อมเครื่องหมาย */}
        <ul className="flex justify-around gap-2" aria-label="สถานะเช็คอินของแต่ละคน">
          {profiles.map((m) => {
            const done = checkedInIds.includes(m.id);
            return (
              <li key={m.id} className="flex flex-col items-center gap-1 min-w-0">
                <div className={`relative ${done ? '' : 'opacity-45 grayscale'}`}>
                  <AvatarRenderer avatar={m.avatar} size={48} />
                  {done && (
                    <span
                      className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center border-2 border-white"
                      aria-hidden="true"
                    >
                      ✓
                    </span>
                  )}
                </div>
                <span className={`text-xs font-bold truncate max-w-[5rem] ${done ? 'text-gray-800' : 'text-gray-500'}`}>
                  {m.displayName || m.name}
                </span>
                <span className="sr-only">{done ? 'เช็คอินแล้ว' : 'ยังไม่เช็คอิน'}</span>
              </li>
            );
          })}
        </ul>

        {checkins.length === 0 ? (
          <p className="text-base text-gray-600 text-center py-3">
            วันนี้ยังไม่มีใครเช็คอิน เป็นคนแรกของบ้านเลยไหม?
          </p>
        ) : (
          <div className="space-y-4">
            {visibleCheckins.map((item) => (
              <article key={item.id} className="rounded-2xl border border-gray-200 overflow-hidden">
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarRenderer avatar={item.author?.avatar} size={44} />
                    <div className="min-w-0">
                      <div className="font-extrabold text-gray-800 text-base truncate">
                        {item.author?.displayName || item.userId}
                      </div>
                      <div className="text-xs text-gray-500">{item.createdAtFormatted}</div>
                    </div>
                  </div>
                  <span className="text-3xl shrink-0" aria-hidden="true">
                    {item.moodEmoji}
                  </span>
                </div>

                {item.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(resolveMediaUrl(item.imageUrl))}
                    className="block w-full cursor-zoom-in"
                    aria-label="ดูรูปขนาดเต็ม"
                  >
                    <img
                      src={resolveMediaUrl(item.imageUrl)}
                      alt={item.text}
                      loading="lazy"
                      className="w-full max-h-80 object-cover bg-gray-100"
                    />
                  </button>
                )}

                <div className="p-4 space-y-3">
                  <p className="text-base sm:text-lg text-gray-800 leading-relaxed">“{item.text}”</p>
                  {item.weather && <WeatherCard weather={item.weather} compact />}
                  <div className="grid grid-cols-4 gap-1.5">
                    {CHECKIN_REACTIONS.map(({ emoji, label }) => {
                      const count = (item.reactions || []).filter((r) => r.emoji === emoji).length;
                      const reactedByMe = (item.reactions || []).some(
                        (r) => r.emoji === emoji && r.userId === currentProfile.id
                      );
                      return (
                        <button
                          key={emoji}
                          type="button"
                          aria-pressed={reactedByMe}
                          onClick={() => handleReactCheckin(item.id, emoji)}
                          className={`py-2 rounded-xl border-2 flex flex-col items-center justify-center transition-all active:scale-95 ${
                            reactedByMe
                              ? 'bg-pink-50 border-pink-400 text-pink-800'
                              : 'bg-white border-gray-200 text-gray-700 hover:bg-pink-50'
                          }`}
                        >
                          <span className="text-xl leading-none" aria-hidden="true">
                            {emoji}
                          </span>
                          <span className="text-xs font-bold mt-1">
                            {label}
                            {count > 0 && ` ${count}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            ))}
            <ShowMoreButton
              expanded={showAllCheckins}
              total={checkins.length}
              onToggle={() => setShowAllCheckins((v) => !v)}
            />
          </div>
        )}
      </SectionCard>

      {/* 💭 4. คำถามชวนคุยวันนี้ */}
      <SectionCard
        icon="💭"
        title="ชวนคุยวันนี้"
        action={<span className="text-sm font-bold text-gray-600">{answers.length} คำตอบ</span>}
      >
        <p className="p-4 rounded-2xl bg-amber-50 text-lg sm:text-xl font-extrabold text-gray-800 leading-snug">
          {promptData?.question || 'วันนี้มีเรื่องอะไรที่ทำให้ยิ้มได้บ้าง? 😊'}
        </p>

        {hasAnsweredToday && !isEditingAnswer && (
          <button
            type="button"
            onClick={() => {
              setAnswerText(answers.find((a) => a.userId === currentProfile.id)?.text || '');
              setIsEditingAnswer(true);
            }}
            className="text-base font-bold text-emerald-700 underline underline-offset-4"
          >
            ✏️ แก้คำตอบของฉัน
          </button>
        )}

        {(!hasAnsweredToday || isEditingAnswer) && (
          <form onSubmit={handleAnswerPrompt} className="space-y-3">
            <label htmlFor="daily-answer" className="sr-only">
              คำตอบของคุณ
            </label>
            <textarea
              id="daily-answer"
              rows={2}
              maxLength={200}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="พิมพ์คำตอบของคุณตรงนี้..."
              className="w-full p-4 bg-white border-2 border-gray-200 rounded-2xl text-base text-gray-800 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={isAnswering || !answerText.trim()}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-200 disabled:text-gray-500 text-white rounded-2xl text-base font-extrabold"
            >
              {isAnswering ? 'กำลังส่งคำตอบ...' : 'ส่งคำตอบ'}
            </button>
          </form>
        )}

        {answers.length > 0 ? (
          <div className="space-y-2.5">
            {visibleAnswers.map((ans) => (
              <div key={ans.userId} className="flex items-start gap-3 bg-gray-50 p-3.5 rounded-2xl">
                <AvatarRenderer avatar={ans.author?.avatar} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-gray-800">
                    {ans.author?.displayName || ans.userId}{' '}
                    <span className="text-xs font-normal text-gray-500">• {ans.createdAt}</span>
                  </div>
                  <div className="text-base text-gray-700 mt-1">{ans.text}</div>
                </div>
              </div>
            ))}
            <ShowMoreButton
              expanded={showAllAnswers}
              total={answers.length}
              onToggle={() => setShowAllAnswers((v) => !v)}
            />
          </div>
        ) : (
          <p className="text-base text-gray-600 text-center py-2">ยังไม่มีใครตอบ มาตอบเป็นคนแรกกันเลย!</p>
        )}
      </SectionCard>

      {/* 📅 5. วันเกิด & วันนัดหมาย */}
      <SectionCard
        icon="📅"
        title="วันสำคัญของบ้าน"
        action={
          <button
            type="button"
            aria-expanded={showAddEvent}
            onClick={() => setShowAddEvent((prev) => !prev)}
            className="px-4 py-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-sm font-bold"
          >
            {showAddEvent ? 'ปิด' : '+ เพิ่มวัน'}
          </button>
        }
      >
        {showAddEvent && (
          <form onSubmit={handleCreateEvent} className="p-4 bg-sky-50 rounded-2xl space-y-3">
            <div className="flex gap-2">
              <select
                aria-label="ไอคอน"
                value={evEmoji}
                onChange={(e) => setEvEmoji(e.target.value)}
                className="px-3 py-2.5 bg-white border border-sky-200 rounded-xl text-xl"
              >
                <option value="🎂">🎂</option>
                <option value="🍽️">🍽️</option>
                <option value="🚗">🚗</option>
                <option value="🩺">🩺</option>
                <option value="🎉">🎉</option>
              </select>
              <input
                type="text"
                aria-label="ชื่อวันสำคัญ"
                maxLength={80}
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="เช่น วันเกิดคุณแม่"
                className="flex-1 min-w-0 px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-base"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="date"
                aria-label="วันที่"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-base"
              />
              <label className="flex items-center gap-2 text-base font-bold text-gray-700">
                <input
                  type="checkbox"
                  checked={evYearly}
                  onChange={(e) => setEvYearly(e.target.checked)}
                  className="w-5 h-5 accent-sky-500"
                />
                วนทุกปี
              </label>
              <button
                type="submit"
                disabled={!evTitle.trim() || !evDate}
                className="px-5 py-2.5 bg-sky-600 disabled:bg-gray-200 disabled:text-gray-500 text-white rounded-xl text-base font-bold"
              >
                บันทึก
              </button>
            </div>
          </form>
        )}

        {events.length === 0 ? (
          <p className="text-base text-gray-600 text-center py-2">
            ยังไม่มีวันสำคัญ กด “+ เพิ่มวัน” เพื่อบันทึกวันเกิดหรือวันนัดได้เลย
          </p>
        ) : (
          <ul className="space-y-2.5">
            {events.slice(0, 6).map((ev) => (
              <li key={ev.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-3xl" aria-hidden="true">
                    {ev.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-gray-800 text-base truncate">{ev.title}</div>
                    <div className="text-xs text-gray-500">{ev.eventDate}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-sm font-extrabold px-3 py-1 rounded-full ${
                      ev.daysLeft === 0
                        ? 'bg-rose-100 text-rose-700'
                        : ev.daysLeft > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {ev.daysLeft === 0 ? 'วันนี้!' : ev.daysLeft > 0 ? `อีก ${ev.daysLeft} วัน` : 'ผ่านแล้ว'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev)}
                    aria-label={`ลบ ${ev.title}`}
                    className="w-10 h-10 rounded-full text-gray-500 hover:bg-rose-50 hover:text-rose-600 font-bold"
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* 📸 6. อัลบั้มรูปครอบครัว */}
      <SectionCard
        icon="🖼️"
        title="อัลบั้มบ้านเรา"
        action={
          <button
            type="button"
            onClick={onOpenAlbum}
            className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-sm font-bold"
          >
            ดูทั้งหมด
          </button>
        }
      >
        {albumPreview.length === 0 ? (
          <button
            type="button"
            onClick={onOpenAlbum}
            className="w-full py-7 rounded-2xl border-2 border-dashed border-emerald-200 text-base text-emerald-700 font-bold hover:bg-emerald-50 transition-colors"
          >
            📷 แตะเพื่อเปิดอัลบั้มและเพิ่มรูปครอบครัว
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {albumPreview.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={onOpenAlbum}
                className="aspect-square rounded-xl overflow-hidden bg-gray-100"
              >
                <img
                  src={resolveMediaUrl(photo.imageUrl)}
                  alt={photo.caption || 'รูปครอบครัว'}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </SectionCard>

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
          toast(res?.message || '📍 เช็คอินวันนี้เรียบร้อยแล้ว!');
          loadHomeWidgets();
        }}
      />

      {/* Lightbox ดูรูปเต็มจอ */}
      <Modal
        isOpen={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl('')}
        variant="media"
        ariaLabel="ดูรูปขนาดเต็ม"
      >
        <img
          src={lightboxUrl}
          alt="รูปขยาย"
          className="max-w-full max-h-[85dvh] rounded-2xl object-contain"
        />
      </Modal>
    </div>
  );
}
