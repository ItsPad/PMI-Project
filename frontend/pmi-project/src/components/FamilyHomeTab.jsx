import React, { useState, useEffect, useCallback } from 'react';
import FamilyHouseScene from './house/FamilyHouseScene';
import AvatarRenderer from './AvatarRenderer';
import GiftPickerModal from './GiftPickerModal';
import CheckInModal from './CheckInModal';
import { WeatherCard } from './WeatherCard';
import { api, resolveMediaUrl } from '../services/api';

const CHECKIN_REACTIONS = [
  { emoji: '❤️', label: 'รักเลย' },
  { emoji: '👏', label: 'เก่งมาก' },
  { emoji: '🥰', label: 'น่ารัก' },
  { emoji: '😂', label: 'ขำจัง' },
];

export default function FamilyHomeTab({
  currentProfile,
  profiles = [],
  onlineUserIds = [],
  onOpenChatRoom,
  onOpenAlbum,
  onProfileUpdated,
  onGiftCelebration,
}) {
  // แบ่งเนื้อหาหน้าบ้านเป็น 3 แท็บย่อย เพื่อไม่ให้หน้ายาวหรือรกเกินไปสำหรับผู้สูงอายุ
  const [homeSubTab, setHomeSubTab] = useState('checkins'); // checkins | question | memories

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
      showToast('💭 อัปเดตข้อความบนหน้าบ้านแล้ว!');
    } catch (err) {
      showToast(err.message || 'อัปเดตไม่สำเร็จ');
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
      showToast('💬 ส่งคำตอบเรียบร้อยแล้วจ้า!');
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
    <div className="space-y-4">
      {toast && (
        <div className="p-4 rounded-2xl bg-pink-100 text-pink-800 text-base font-bold text-center shadow-sm">
          {toast}
        </div>
      )}

      {/* 🏡 1. ฉากบ้านครอบครัว + การ์ดสมาชิก 2x2 */}
      <FamilyHouseScene
        profiles={profiles}
        currentUserId={currentProfile.id}
        onlineUserIds={onlineUserIds}
        onStartDm={handleStartDm}
        onOpenGift={(member) => setGiftTarget(member)}
        onSendPoke={handleSendPoke}
        onUpdateMood={handleUpdateMood}
      />

      {/* 📸 2. ปุ่มเช็คอินวันนี้ — เด่นชัดปุ่มเดียว เข้าใจทันทีว่าต้องกดตรงนี้ */}
      <button
        type="button"
        onClick={() => setShowCheckInModal(true)}
        className="w-full p-5 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-white rounded-[2rem] shadow-lg shadow-amber-200/80 flex items-center justify-between gap-3 active:scale-98 transition-all border-4 border-white"
      >
        <div className="flex items-center gap-3.5 text-left">
          <span className="text-4xl bg-white/25 w-14 h-14 rounded-2xl flex items-center justify-center shrink-0">
            📸
          </span>
          <div>
            <div className="text-xl font-extrabold leading-snug">
              {hasCheckedInToday ? 'เช็คอินวันนี้แล้ว (กดเพิ่มรูปได้)' : 'กดเช็คอินวันนี้!'}
            </div>
            <div className="text-sm text-amber-50 font-medium mt-0.5">
              ถ่ายรูป + พิมพ์เล่าสั้นๆ ให้คนในบ้านดู
            </div>
          </div>
        </div>
        <span className="bg-white text-orange-600 px-3.5 py-2 rounded-xl font-extrabold text-sm shrink-0 shadow-xs">
          กดเลย ➜
        </span>
      </button>

      {/* 🗂️ 3. แท็บเมนูย่อยบนหน้าบ้าน — แบ่งหมวดให้ดูทีละเรื่อง ไม่ยาว ไม่ตาลาย */}
      <div className="bg-white p-2 rounded-[1.8rem] shadow-sm border-2 border-emerald-100">
        <div className="text-center text-xs font-bold text-gray-500 mb-1.5">
          👇 เลือกหมวดที่อยากดู
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            {
              id: 'checkins',
              icon: '📍',
              label: 'รูปเช็คอิน',
              sub: `${checkinData.checkedInCount}/${checkinData.totalMembers} คน`,
            },
            {
              id: 'question',
              icon: '💭',
              label: 'ชวนคุยวันนี้',
              sub: `${promptData?.answers?.length || 0} คำตอบ`,
            },
            {
              id: 'memories',
              icon: '📸',
              label: 'อัลบั้ม & นัด',
              sub: 'รูป/วันเกิด',
            },
          ].map((tab) => {
            const active = homeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHomeSubTab(tab.id)}
                className={`py-2.5 px-2 rounded-2xl flex flex-col items-center justify-center transition-all active:scale-95 ${
                  active
                    ? 'bg-emerald-500 text-white font-extrabold shadow-sm'
                    : 'bg-gray-50 text-gray-600 hover:bg-emerald-50 font-bold'
                }`}
              >
                <span className="text-2xl mb-0.5">{tab.icon}</span>
                <span className="text-sm leading-tight">{tab.label}</span>
                <span
                  className={`text-[11px] mt-0.5 ${
                    active ? 'text-emerald-50' : 'text-gray-400'
                  }`}
                >
                  {tab.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= เนื้อหาแท็บย่อยที่ 1: รูปเช็คอินวันนี้ ================= */}
      {homeSubTab === 'checkins' && (
        <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-4">
          {/* แถบแสดงว่าวันนี้ใครเช็คอินแล้วบ้าง */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
            <div className="text-sm font-extrabold text-emerald-800 mb-2">
              วันนี้เช็คอินแล้ว {checkinData.checkedInCount} จาก {checkinData.totalMembers} คน:
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {profiles.map((m) => {
                const done = (checkinData.checkedInUserIds || []).includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-center gap-2 p-2 rounded-xl text-xs font-bold ${
                      done ? 'bg-white text-emerald-700 shadow-2xs' : 'bg-white/60 text-gray-400'
                    }`}
                  >
                    <span>{done ? '✅' : '⏳'}</span>
                    <span className="truncate">{m.displayName || m.name}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {(checkinData.checkins || []).length === 0 ? (
            <button
              type="button"
              onClick={() => setShowCheckInModal(true)}
              className="w-full py-8 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/50 text-amber-800 text-base font-bold hover:bg-amber-50 transition-colors"
            >
              📸 วันนี้ยังไม่มีรูปเช็คอินเลย
              <br />
              <span className="text-sm font-medium">แตะตรงนี้เพื่อเช็คอินเป็นคนแรกของบ้าน!</span>
            </button>
          ) : (
            <div className="space-y-4">
              {(checkinData.checkins || []).slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="rounded-[1.8rem] border-2 border-emerald-100 bg-white overflow-hidden shadow-xs"
                >
                  <div className="p-3.5 bg-emerald-50/40 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarRenderer avatar={item.author?.avatar} size={46} />
                      <div className="min-w-0">
                        <div className="font-extrabold text-gray-800 text-base truncate">
                          {item.author?.displayName || item.userId}
                        </div>
                        <div className="text-xs text-gray-500">{item.createdAtFormatted}</div>
                      </div>
                    </div>
                    <span className="text-3xl shrink-0">{item.moodEmoji}</span>
                  </div>

                  {item.imageUrl && (
                    <img
                      src={resolveMediaUrl(item.imageUrl)}
                      alt={item.text}
                      loading="lazy"
                      onClick={() => setLightboxUrl(resolveMediaUrl(item.imageUrl))}
                      className="w-full max-h-80 object-cover cursor-zoom-in bg-gray-100"
                    />
                  )}

                  <div className="p-4 space-y-3">
                    <div className="text-base sm:text-lg font-medium text-gray-800 leading-relaxed">
                      “{item.text}”
                    </div>
                    {item.weather && <WeatherCard weather={item.weather} compact />}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {CHECKIN_REACTIONS.map(({ emoji, label }) => {
                        const count = (item.reactions || []).filter((r) => r.emoji === emoji).length;
                        const reactedByMe = (item.reactions || []).some(
                          (r) => r.emoji === emoji && r.userId === currentProfile.id
                        );
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleReactCheckin(item.id, emoji)}
                            className={`py-2 px-2.5 rounded-xl text-sm font-bold border-2 flex items-center justify-center gap-1 transition-all active:scale-95 ${
                              reactedByMe
                                ? 'bg-pink-100 border-pink-400 text-pink-800'
                                : 'bg-gray-50 border-gray-100 text-gray-700 hover:bg-pink-50'
                            }`}
                          >
                            <span>{emoji}</span>
                            <span>{label}</span>
                            {count > 0 && (
                              <span className="ml-0.5 text-pink-600">({count})</span>
                            )}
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
      )}

      {/* ================= เนื้อหาแท็บย่อยที่ 2: คำถามชวนคุยวันนี้ ================= */}
      {homeSubTab === 'question' && (
        <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-4">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-xs font-bold text-amber-700 mb-1">💭 คำถามชวนคุยของบ้านเราวันนี้</div>
            <h3 className="text-lg sm:text-xl font-extrabold text-gray-800 leading-snug">
              {promptData?.question || 'วันนี้มีเรื่องอะไรที่ทำให้ยิ้มได้บ้าง? 😊'}
            </h3>
          </div>

          <form onSubmit={handleAnswerPrompt} className="space-y-3">
            <textarea
              rows={2}
              maxLength={200}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="พิมพ์คำตอบของคุณตรงนี้ แล้วกดส่งให้คนในบ้านอ่าน..."
              className="w-full p-4 bg-emerald-50/40 border-2 border-emerald-200 rounded-2xl text-base text-gray-800 focus:outline-none focus:border-emerald-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={isAnswering || !answerText.trim()}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-2xl text-base font-extrabold shadow-sm"
            >
              {isAnswering ? 'กำลังส่งคำตอบ...' : 'ส่งคำตอบของฉัน ✨'}
            </button>
          </form>

          {promptData?.answers && promptData.answers.length > 0 ? (
            <div className="space-y-2.5 pt-2">
              <div className="text-sm font-bold text-gray-600">คำตอบของคนในบ้าน:</div>
              {promptData.answers.map((ans) => (
                <div
                  key={ans.userId}
                  className="flex items-start gap-3 bg-gray-50 p-3.5 rounded-2xl border border-gray-100"
                >
                  <AvatarRenderer avatar={ans.author?.avatar} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-gray-800">
                      {ans.author?.displayName || ans.userId}{' '}
                      <span className="text-xs font-normal text-gray-400">• {ans.createdAt}</span>
                    </div>
                    <div className="text-base text-gray-700 mt-1">{ans.text}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-4">
              ยังไม่มีใครตอบคำถามวันนี้ มาประเดิมตอบคนแรกกันเลย!
            </p>
          )}
        </div>
      )}

      {/* ================= เนื้อหาแท็บย่อยที่ 3: อัลบั้มรูป & วันสำคัญ ================= */}
      {homeSubTab === 'memories' && (
        <div className="space-y-4">
          {/* อัลบั้มรูปครอบครัว */}
          <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-800 flex items-center gap-2">
                <span>📸</span> อัลบั้มรูปบ้านเรา
              </h3>
              <button
                type="button"
                onClick={onOpenAlbum}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-white text-sm font-bold shadow-xs"
              >
                เปิดดูรูปทั้งหมด ➜
              </button>
            </div>

            {albumPreview.length === 0 ? (
              <button
                type="button"
                onClick={onOpenAlbum}
                className="w-full py-7 rounded-2xl border-2 border-dashed border-emerald-200 text-base text-emerald-600 font-bold hover:bg-emerald-50/40 transition-colors"
              >
                📷 แตะเพื่อเปิดอัลบั้มและเพิ่มรูปครอบครัว
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {albumPreview.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={onOpenAlbum}
                    className="aspect-square rounded-2xl overflow-hidden bg-gray-100 border border-gray-200"
                  >
                    <img
                      src={resolveMediaUrl(photo.imageUrl)}
                      alt={photo.caption || 'รูปครอบครัว'}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* วันสำคัญและนัดหมาย */}
          <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-800 flex items-center gap-2">
                <span>📅</span> วันเกิด & วันนัดหมาย
              </h3>
              <button
                type="button"
                onClick={() => setShowAddEvent((prev) => !prev)}
                className="px-3.5 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 text-sm font-bold"
              >
                {showAddEvent ? 'ปิดช่องเพิ่ม' : '➕ เพิ่มวันสำคัญ'}
              </button>
            </div>

            {showAddEvent && (
              <form onSubmit={handleCreateEvent} className="p-4 bg-sky-50/70 rounded-2xl space-y-3">
                <div className="flex gap-2">
                  <select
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
                    maxLength={80}
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder="ชื่อวัน เช่น วันเกิดคุณแม่"
                    className="flex-1 px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-base"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="date"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-base"
                  />
                  <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                    <input
                      type="checkbox"
                      checked={evYearly}
                      onChange={(e) => setEvYearly(e.target.checked)}
                      className="w-4 h-4 accent-sky-500"
                    />
                    วนทุกปี
                  </label>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-sky-500 text-white rounded-xl text-sm font-bold"
                  >
                    บันทึก
                  </button>
                </div>
              </form>
            )}

            {events.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">
                ยังไม่มีรายการวันสำคัญ กดปุ่ม “➕ เพิ่มวันสำคัญ” เพื่อบันทึกวันเกิดหรือวันนัดได้นะจ๊ะ
              </p>
            ) : (
              <div className="space-y-2.5">
                {events.slice(0, 6).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-3xl">{ev.emoji}</span>
                      <div className="min-w-0">
                        <div className="font-bold text-gray-800 text-base truncate">{ev.title}</div>
                        <div className="text-xs text-gray-500">{ev.eventDate}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`text-sm font-extrabold px-3 py-1 rounded-full ${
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
                        className="w-8 h-8 rounded-full bg-white text-gray-400 hover:text-rose-500 font-bold"
                        title="ลบ"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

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
          setHomeSubTab('checkins');
          loadHomeWidgets();
        }}
      />

      {/* Lightbox ดูรูปเต็มจอ */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl('')}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="รูปขยาย"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
