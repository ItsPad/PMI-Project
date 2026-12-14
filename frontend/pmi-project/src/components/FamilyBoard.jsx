import React, { useState, useEffect, useCallback } from 'react';
import AvatarRenderer from './AvatarRenderer';
import { api } from '../services/api';
import { getAssessmentMeta, REACTION_OPTIONS } from '../utils/pressure';

export default function FamilyBoard({ currentProfile, onGoToLog }) {
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeNoteEntryId, setActiveNoteEntryId] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [sendingEntryId, setSendingEntryId] = useState(null);
  const [toast, setToast] = useState('');

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.getFamilyOverview();
      setOverview(data);
    } catch (err) {
      console.error('โหลดกระดานครอบครัวไม่สำเร็จ:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const showToast = (text) => {
    setToast(text);
    setTimeout(() => setToast(''), 3000);
  };

  const handleQuickReact = async (entryId, type, message = '') => {
    setSendingEntryId(entryId);
    try {
      await api.reactToPressure(entryId, {
        fromUserId: currentProfile.id,
        type,
        message,
      });
      setActiveNoteEntryId(null);
      setNoteText('');
      showToast('💌 ส่งกำลังใจให้คนในบ้านเรียบร้อยแล้ว!');
      loadOverview();
    } catch (err) {
      showToast(err.message || 'ส่งกำลังใจไม่สำเร็จ ลองใหม่อีกทีน้า');
    } finally {
      setSendingEntryId(null);
    }
  };

  if (isLoading && !overview) {
    return (
      <div className="bg-white p-10 rounded-[2.5rem] text-center shadow-sm border-4 border-white">
        <div className="text-5xl mb-3 animate-bounce">🏡</div>
        <p className="text-emerald-500 font-bold">กำลังเปิดกระดานบ้านเรา...</p>
      </div>
    );
  }

  const members = overview?.members || [];
  const feed = overview?.recentFeed || [];
  const currentMember = members.find((m) => m.profile.id === currentProfile.id);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="p-3.5 rounded-2xl bg-pink-100 text-pink-700 font-bold text-center shadow-sm">
          {toast}
        </div>
      )}

      {/* การ์ดสรุปวันนี้บ้านเรา */}
      <div className="bg-gradient-to-br from-emerald-400 to-teal-500 text-white p-6 rounded-[2.5rem] shadow-lg shadow-emerald-200/60 relative overflow-hidden">
        <div className="flex justify-between items-start gap-3">
          <div>
            <div className="text-emerald-100 text-sm font-bold">🏡 กระดานดูแลกันวันนี้</div>
            <h2 className="text-2xl font-extrabold mt-1">
              เช็คอินแล้ว {overview?.checkedInCount || 0} / {overview?.totalMembers || 4} คน
            </h2>
            <p className="text-emerald-50 text-sm mt-1">
              {overview?.checkedInCount === overview?.totalMembers
                ? 'เยี่ยมมาก! วันนี้ทุกคนในบ้านจดความดันครบแล้ว 🎉'
                : 'ชวนกันมาจดความดันและส่งกำลังใจให้กันนะ 💚'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-lg active:scale-90 transition-all"
            title="รีเฟรช"
          >
            🔄
          </button>
        </div>

        {currentMember && !currentMember.checkedInToday && (
          <button
            type="button"
            onClick={onGoToLog}
            className="mt-4 w-full py-3 bg-white text-emerald-600 rounded-2xl font-bold text-base shadow-sm active:scale-95 transition-all"
          >
            📝 วันนี้คุณยังไม่ได้จดความดัน กดจดเลย!
          </button>
        )}
      </div>

      {/* กริดการ์ดสมาชิกทั้ง 4 คน */}
      <div className="grid grid-cols-2 gap-3.5">
        {members.map(({ profile, checkedInToday, streak, latestEntry }) => {
          const meta = latestEntry ? getAssessmentMeta(latestEntry.assessment) : null;
          return (
            <div
              key={profile.id}
              className={`bg-white p-4 rounded-[2rem] border-4 shadow-sm flex flex-col items-center text-center relative transition-all ${
                checkedInToday ? 'border-emerald-100' : 'border-white'
              }`}
            >
              {/* Badge สถานะวันนี้ */}
              <span
                className={`absolute top-3 right-3 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  checkedInToday
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                {checkedInToday ? '✅ วันนี้แล้ว' : '⏳ รอเช็คอิน'}
              </span>

              <div className="mt-3 mb-2">
                <AvatarRenderer avatar={profile.avatar} size={76} />
              </div>

              <div className="font-bold text-lg text-gray-800 truncate w-full">
                {profile.displayName || profile.name}
              </div>
              <div className="text-xs text-gray-400 truncate w-full mb-2">
                {profile.role || 'สมาชิกครอบครัว'}
              </div>

              {streak > 0 && (
                <div className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full mb-2">
                  🔥 ต่อเนื่อง {streak} วัน
                </div>
              )}

              {latestEntry ? (
                <div className="w-full mt-auto pt-2 border-t border-gray-50">
                  <div className="text-xl font-black text-gray-700">
                    {latestEntry.systolic}/{latestEntry.diastolic}
                  </div>
                  <div
                    className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full mt-1 ${meta.bgClass} ${meta.textClass}`}
                  >
                    {meta.icon} {meta.shortLabel}
                  </div>
                  {latestEntry.feeling && (
                    <div className="text-xs text-gray-500 mt-1">รู้สึก: {latestEntry.feeling}</div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-gray-400 mt-auto pt-2">ยังไม่มีประวัติ</div>
              )}
            </div>
          );
        })}
      </div>

      {/* ฟีดกิจกรรมล่าสุดของครอบครัว + ส่งกำลังใจ */}
      <div>
        <h3 className="text-xl font-bold text-gray-700 mb-3 px-2 flex items-center gap-2">
          <span>💌</span> อัปเดตล่าสุด & ส่งกำลังใจให้กัน
        </h3>

        {feed.length === 0 ? (
          <div className="bg-white p-8 rounded-[2rem] text-center text-gray-400 border-4 border-dashed border-emerald-100">
            ยังไม่มีอัปเดตจากครอบครัว มาเริ่มจดคนแรกกันเถอะ! 🌱
          </div>
        ) : (
          <div className="space-y-4">
            {feed.map((item) => {
              const meta = getAssessmentMeta(item.assessment);
              const isOwn = item.userId === currentProfile.id;
              return (
                <div
                  key={item.id}
                  className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarRenderer avatar={item.author?.avatar} size={50} />
                      <div className="min-w-0">
                        <div className="font-bold text-gray-800 text-lg truncate">
                          {item.author?.displayName || item.userId}
                        </div>
                        <div className="text-xs text-gray-400">{item.date}</div>
                      </div>
                    </div>
                    <div
                      className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${meta.bgClass} ${meta.textClass}`}
                    >
                      {meta.icon} {meta.shortLabel}
                    </div>
                  </div>

                  {/* ตัวเลขความดัน + อาการ + โน้ต */}
                  <div className="bg-emerald-50/50 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2">
                    <div className="text-2xl font-black text-gray-800">
                      {item.systolic}
                      <span className="text-gray-300 mx-1 font-light">/</span>
                      {item.diastolic}{' '}
                      <span className="text-xs font-medium text-gray-400">mmHg</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                      {item.pulse && (
                        <span className="bg-white px-2.5 py-1 rounded-full text-rose-500">
                          💓 {item.pulse}
                        </span>
                      )}
                      {item.feeling && (
                        <span className="bg-white px-2.5 py-1 rounded-full text-gray-600">
                          😊 {item.feeling}
                        </span>
                      )}
                      {item.tookMedication && (
                        <span className="bg-white px-2.5 py-1 rounded-full text-emerald-600">
                          💊 ทานยาแล้ว
                        </span>
                      )}
                    </div>
                  </div>

                  {item.note && (
                    <div className="text-sm text-gray-700 bg-amber-50/70 px-4 py-2.5 rounded-2xl border border-amber-100">
                      💬 “{item.note}”
                    </div>
                  )}

                  {/* รายการกำลังใจที่มีอยู่ */}
                  {item.reactions && item.reactions.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {item.reactions.map((r, idx) => (
                        <div
                          key={r.id || idx}
                          className="flex items-start gap-2 bg-pink-50/60 px-3 py-2 rounded-2xl text-sm"
                        >
                          <span className="font-bold text-pink-700 shrink-0">{r.fromName}:</span>
                          <span className="text-gray-700">
                            {r.label} {r.message ? `“${r.message}”` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* ปุ่มส่งกำลังใจ 1 แตะ */}
                  {!isOwn && (
                    <div className="pt-2 border-t border-gray-100 space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {REACTION_OPTIONS.map((opt) => (
                          <button
                            key={opt.type}
                            type="button"
                            disabled={sendingEntryId === item.id}
                            onClick={() => handleQuickReact(item.id, opt.type)}
                            className="px-3 py-1.5 rounded-full bg-pink-50 hover:bg-pink-100 text-pink-700 text-xs font-bold transition-all active:scale-95"
                          >
                            {opt.emoji} {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setActiveNoteEntryId(activeNoteEntryId === item.id ? null : item.id)
                          }
                          className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-all"
                        >
                          ✍️ พิมพ์ข้อความ
                        </button>
                      </div>

                      {activeNoteEntryId === item.id && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={160}
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            placeholder={`ฝากข้อความห่วงใยถึง ${item.author?.displayName || ''}...`}
                            className="flex-1 px-3.5 py-2 rounded-xl bg-gray-50 border border-emerald-200 text-sm focus:outline-none focus:border-emerald-400"
                          />
                          <button
                            type="button"
                            disabled={sendingEntryId === item.id || !noteText.trim()}
                            onClick={() => handleQuickReact(item.id, 'love', noteText.trim())}
                            className="px-4 py-2 rounded-xl bg-emerald-500 disabled:bg-emerald-200 text-white text-sm font-bold"
                          >
                            ส่ง 💌
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
