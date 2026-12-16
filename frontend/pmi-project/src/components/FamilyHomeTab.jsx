import React, { useState, useEffect, useCallback } from 'react';
import FamilyHouseScene from './house/FamilyHouseScene';
import AvatarRenderer from './AvatarRenderer';
import GiftPickerModal from './GiftPickerModal';
import CheckInModal from './CheckInModal';
import Modal, { ModalHeader } from './ui/Modal';
import { useConfirm, useToast } from './ui/UIProvider';
import { api, resolveMediaUrl } from '../services/api';

const CHECKIN_REACTIONS = [
  { emoji: '❤️', label: 'รักเลย' },
  { emoji: '👏', label: 'เก่งมาก' },
  { emoji: '🥰', label: 'น่ารัก' },
  { emoji: '😂', label: 'ขำจัง' },
];

const EVENT_EMOJIS = ['🎂', '🍽️', '🚗', '🩺', '🎉'];
const PREVIEW_COUNT = 2;

/** การ์ดหัวข้อมาตรฐานของหน้าบ้าน — พื้นขาว ขอบบาง หัวข้อ + ปุ่มรองด้านขวา */
function SectionCard({ title, action, children }) {
  return (
    <section className="bg-white p-5 rounded-card border border-gray-100 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-3 min-h-10">
        <h2 className="text-xl font-extrabold text-gray-800">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** ปุ่มรองสีเขียวแบบตัวหนังสือ (ใช้มุมขวาของการ์ด) */
function TextButton({ children, ...props }) {
  return (
    <button
      type="button"
      className="px-3 py-2 -mr-2 rounded-xl text-base font-bold text-emerald-700 hover:bg-emerald-50"
      {...props}
    >
      {children}
    </button>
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
      {expanded ? 'ย่อกลับ' : `ดูทั้งหมด ${total} รายการ`}
    </button>
  );
}

function daysLeftLabel(daysLeft) {
  if (daysLeft === 0) return 'วันนี้!';
  if (daysLeft > 0) return `อีก ${daysLeft} วัน`;
  return 'ผ่านแล้ว';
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
  const [showEventManager, setShowEventManager] = useState(false);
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
  const upcomingEvents = events.filter((ev) => ev.daysLeft >= 0).slice(0, 3);

  return (
    <div className="space-y-4">
      {/* 1. บ้าน + คนในบ้าน (แตะรูปเพื่อทักทาย, ✓ = เช็คอินแล้ว) */}
      <FamilyHouseScene
        profiles={profiles}
        currentUserId={currentProfile.id}
        onlineUserIds={onlineUserIds}
        checkedInUserIds={checkedInIds}
        onStartDm={handleStartDm}
        onOpenGift={(member) => setGiftTarget(member)}
        onSendPoke={handleSendPoke}
        onUpdateMood={handleUpdateMood}
      />

      {/* 2. เช็คอินวันนี้ — สิ่งที่ต้องทำวันนี้ (ปุ่มเหลืองมีแค่ปุ่มเดียวในหน้า) */}
      <SectionCard
        title={`เช็คอินวันนี้ · ${checkinData.checkedInCount}/${checkinData.totalMembers}`}
        action={
          hasCheckedInToday && <TextButton onClick={() => setShowCheckInModal(true)}>+ เพิ่มรูป</TextButton>
        }
      >
        {!hasCheckedInToday && (
          <button
            type="button"
            onClick={() => setShowCheckInModal(true)}
            className="w-full p-4 bg-amber-400 hover:bg-amber-300 text-amber-950 rounded-2xl flex items-center gap-3.5 text-left active:scale-98 transition-all"
          >
            <span className="text-4xl" aria-hidden="true">
              📸
            </span>
            <span className="flex-1">
              <span className="block text-xl font-extrabold leading-snug">เช็คอินของฉัน</span>
              <span className="block text-sm font-medium">ถ่ายรูป + เล่าสั้นๆ ให้คนในบ้านดู</span>
            </span>
            <span className="text-2xl font-extrabold" aria-hidden="true">
              ›
            </span>
          </button>
        )}

        {checkins.length === 0 ? (
          <p className="text-base text-gray-600 text-center py-2">วันนี้ยังไม่มีใครเช็คอิน</p>
        ) : (
          <div className="space-y-5">
            {visibleCheckins.map((item) => (
              <article key={item.id} className="space-y-3">
                <div className="flex items-center gap-3">
                  <AvatarRenderer avatar={item.author?.avatar} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-gray-800 text-base truncate">
                      {item.author?.displayName || item.userId}{' '}
                      <span aria-hidden="true">{item.moodEmoji}</span>
                    </div>
                    <div className="text-sm text-gray-500">{item.createdAtFormatted}</div>
                  </div>
                </div>

                {item.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(resolveMediaUrl(item.imageUrl))}
                    className="block w-full cursor-zoom-in rounded-2xl overflow-hidden"
                    aria-label="ดูรูปขนาดเต็ม"
                  >
                    <img
                      src={resolveMediaUrl(item.imageUrl)}
                      alt={item.text}
                      loading="lazy"
                      className="w-full max-h-72 object-cover bg-gray-100"
                    />
                  </button>
                )}

                <p className="text-lg text-gray-800 leading-relaxed">{item.text}</p>

                <div className="flex flex-wrap gap-2">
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
                        aria-label={`${label}${count > 0 ? ` ${count} คน` : ''}`}
                        onClick={() => handleReactCheckin(item.id, emoji)}
                        className={`h-11 min-w-14 px-3 rounded-full border-2 flex items-center justify-center gap-1.5 text-base font-bold transition-all active:scale-95 ${
                          reactedByMe
                            ? 'bg-pink-50 border-pink-300 text-pink-800'
                            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span className="text-xl leading-none" aria-hidden="true">
                          {emoji}
                        </span>
                        {count > 0 && <span>{count}</span>}
                      </button>
                    );
                  })}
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

      {/* 3. คำถามชวนคุยวันนี้ */}
      <SectionCard
        title="ชวนคุยวันนี้"
        action={
          hasAnsweredToday &&
          !isEditingAnswer && (
            <TextButton
              onClick={() => {
                setAnswerText(answers.find((a) => a.userId === currentProfile.id)?.text || '');
                setIsEditingAnswer(true);
              }}
            >
              แก้คำตอบ
            </TextButton>
          )
        }
      >
        <p className="text-xl font-bold text-gray-800 leading-snug">
          {promptData?.question || 'วันนี้มีเรื่องอะไรที่ทำให้ยิ้มได้บ้าง? 😊'}
        </p>

        {(!hasAnsweredToday || isEditingAnswer) && (
          <form onSubmit={handleAnswerPrompt} className="flex gap-2">
            <label htmlFor="daily-answer" className="sr-only">
              คำตอบของคุณ
            </label>
            <input
              id="daily-answer"
              type="text"
              maxLength={200}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="พิมพ์คำตอบ..."
              className="flex-1 min-w-0 px-4 h-13 bg-gray-50 border-2 border-gray-200 rounded-2xl text-base text-gray-800 focus:outline-none focus:border-emerald-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={isAnswering || !answerText.trim()}
              className="px-5 h-13 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-200 disabled:text-gray-500 text-white rounded-2xl text-base font-extrabold shrink-0"
            >
              {isAnswering ? 'กำลังส่ง...' : 'ส่ง'}
            </button>
          </form>
        )}

        {answers.length > 0 && (
          <div className="space-y-3">
            <ul className="divide-y divide-gray-100">
              {visibleAnswers.map((ans) => (
                <li key={ans.userId} className="flex items-start gap-3 py-3 first:pt-0">
                  <AvatarRenderer avatar={ans.author?.avatar} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-gray-600">{ans.author?.displayName || ans.userId}</div>
                    <div className="text-base text-gray-800">{ans.text}</div>
                  </div>
                </li>
              ))}
            </ul>
            <ShowMoreButton
              expanded={showAllAnswers}
              total={answers.length}
              onToggle={() => setShowAllAnswers((v) => !v)}
            />
          </div>
        )}
      </SectionCard>

      {/* 4. วันสำคัญที่กำลังจะมาถึง (เพิ่ม/ลบ อยู่ในหน้าต่าง "จัดการ") */}
      <SectionCard
        title="วันสำคัญ"
        action={<TextButton onClick={() => setShowEventManager(true)}>{events.length ? 'จัดการ' : '+ เพิ่ม'}</TextButton>}
      >
        {upcomingEvents.length === 0 ? (
          <p className="text-base text-gray-600">ยังไม่มีวันสำคัญเร็วๆ นี้</p>
        ) : (
          <ul className="space-y-3">
            {upcomingEvents.map((ev) => (
              <li key={ev.id} className="flex items-center gap-3">
                <span className="text-3xl" aria-hidden="true">
                  {ev.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-gray-800 text-base truncate">{ev.title}</div>
                  <div className="text-sm text-gray-500">{ev.eventDate}</div>
                </div>
                <span
                  className={`text-sm font-extrabold px-3 py-1 rounded-full shrink-0 ${
                    ev.daysLeft === 0 ? 'bg-rose-100 text-rose-700' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {daysLeftLabel(ev.daysLeft)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* 5. อัลบั้มรูปครอบครัว */}
      <SectionCard title="อัลบั้มบ้านเรา" action={<TextButton onClick={onOpenAlbum}>ดูทั้งหมด</TextButton>}>
        {albumPreview.length === 0 ? (
          <button
            type="button"
            onClick={onOpenAlbum}
            className="w-full py-6 rounded-2xl border-2 border-dashed border-gray-200 text-base text-gray-600 font-bold hover:bg-gray-50 transition-colors"
          >
            + เพิ่มรูปครอบครัว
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

      {/* หน้าต่างจัดการวันสำคัญ: เพิ่ม + ลบ */}
      <Modal
        isOpen={showEventManager}
        onClose={() => setShowEventManager(false)}
        variant="sheet"
        labelledBy="event-manager-title"
        panelClassName="p-5 sm:p-6 space-y-5"
      >
        <ModalHeader
          id="event-manager-title"
          icon="📅"
          title="วันสำคัญของบ้าน"
          subtitle="วันเกิด วันนัดหมอ หรือนัดกินข้าว"
          onClose={() => setShowEventManager(false)}
          className=""
        />

        <form onSubmit={handleCreateEvent} className="p-4 bg-gray-50 rounded-2xl space-y-3">
          <div className="flex gap-2" role="radiogroup" aria-label="ไอคอน">
            {EVENT_EMOJIS.map((emo) => (
              <button
                key={emo}
                type="button"
                role="radio"
                aria-checked={evEmoji === emo}
                onClick={() => setEvEmoji(emo)}
                className={`w-12 h-12 rounded-xl text-2xl border-2 ${
                  evEmoji === emo ? 'bg-white border-emerald-500' : 'border-transparent'
                }`}
              >
                {emo}
              </button>
            ))}
          </div>
          <input
            type="text"
            aria-label="ชื่อวันสำคัญ"
            maxLength={80}
            value={evTitle}
            onChange={(e) => setEvTitle(e.target.value)}
            placeholder="เช่น วันเกิดคุณแม่"
            className="w-full px-4 h-12 bg-white border-2 border-gray-200 rounded-xl text-base focus:outline-none focus:border-emerald-500"
          />
          <div className="flex items-center gap-3">
            <input
              type="date"
              aria-label="วันที่"
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              className="flex-1 min-w-0 px-3 h-12 bg-white border-2 border-gray-200 rounded-xl text-base"
            />
            <label className="flex items-center gap-2 text-base font-bold text-gray-700 shrink-0">
              <input
                type="checkbox"
                checked={evYearly}
                onChange={(e) => setEvYearly(e.target.checked)}
                className="w-5 h-5 accent-emerald-600"
              />
              ทุกปี
            </label>
          </div>
          <button
            type="submit"
            disabled={!evTitle.trim() || !evDate}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-200 disabled:text-gray-500 text-white rounded-xl text-base font-extrabold"
          >
            บันทึกวันสำคัญ
          </button>
        </form>

        {events.length > 0 && (
          <ul className="divide-y divide-gray-100">
            {events.map((ev) => (
              <li key={ev.id} className="flex items-center gap-3 py-2.5">
                <span className="text-2xl" aria-hidden="true">
                  {ev.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-gray-800 text-base truncate">{ev.title}</div>
                  <div className="text-sm text-gray-500">
                    {ev.eventDate} · {daysLeftLabel(ev.daysLeft)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(ev)}
                  className="px-3 h-10 rounded-xl text-base font-bold text-rose-600 hover:bg-rose-50 shrink-0"
                >
                  ลบ
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>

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
