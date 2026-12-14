import React, { useState } from 'react';
import AvatarRenderer from '../AvatarRenderer';
import {
  HOUSE_CONFIG,
  HOUSE_THEMES,
  resolveActiveHouseTheme,
} from './houseTheme';
import { SkyLayer, HouseStructureLayer, DecorationsLayer } from './HouseLayers';

/**
 * 🏡 FamilyHouseScene — Modular Composite ของหน้าบ้านครอบครัว
 *
 * Dev สามารถปรับแต่งหน้าตาบ้านได้ง่ายๆ ที่ `src/components/house/houseTheme.js`
 * และแยกชิ้นส่วนวาดฉากไว้ที่ `src/components/house/HouseLayers.jsx`
 *
 * Props:
 * - profiles: รายชื่อสมาชิกครอบครัวทั้งหมด
 * - currentUserId: userId ของคนที่ล็อกอินอยู่
 * - onlineUserIds: รายชื่อคนที่ออนไลน์อยู่ตอนนี้
 * - onStartDm(profile): เปิดแชทส่วนตัว 1-1 กับคนนั้น
 * - onOpenGift(profile): เปิดหน้าส่งของขวัญให้คนนั้น
 * - onSendPoke(profile): กดส่งความคิดถึง 1 แตะ
 * - onUpdateMood(moodText): อัปเดตฟองคำพูดสถานะของตัวเอง
 */
export default function FamilyHouseScene({
  profiles = [],
  currentUserId,
  onlineUserIds = [],
  onStartDm,
  onOpenGift,
  onSendPoke,
  onUpdateMood,
}) {
  const [selectedThemeKey, setSelectedThemeKey] = useState(HOUSE_CONFIG.defaultTheme);
  const [selectedMember, setSelectedMember] = useState(null);
  const [editingMood, setEditingMood] = useState(false);
  const [moodDraft, setMoodDraft] = useState('');

  const theme = resolveActiveHouseTheme(selectedThemeKey);
  const currentProfile = profiles.find((p) => p.id === currentUserId);

  const cycleTheme = () => {
    const order = ['auto', 'cozy', 'sunset', 'night', 'christmas'];
    const idx = order.indexOf(selectedThemeKey);
    setSelectedThemeKey(order[(idx + 1) % order.length]);
  };

  const handleSaveMood = async (e) => {
    e.preventDefault();
    if (onUpdateMood) {
      await onUpdateMood(moodDraft.trim());
    }
    setEditingMood(false);
  };

  return (
    <div className="bg-white rounded-[2.5rem] shadow-lg shadow-emerald-100/60 border-4 border-white overflow-hidden">
      {/* ฉากบ้านหลัก (SVG Layered หรือ Custom Artwork) */}
      <div
        className="relative w-full"
        style={{
          background: `linear-gradient(180deg, ${theme.skyFrom} 0%, ${theme.skyTo} 100%)`,
        }}
      >
        {/* ปุ่มเปลี่ยนบรรยากาศหน้าบ้าน */}
        <div className="absolute top-3 left-3 right-3 z-10 flex justify-between items-center pointer-events-none">
          <span className="pointer-events-auto px-3 py-1 rounded-full bg-white/85 backdrop-blur-sm text-xs font-bold text-emerald-800 shadow-sm">
            🏡 {HOUSE_CONFIG.houseSignText}
          </span>
          <button
            type="button"
            onClick={cycleTheme}
            className="pointer-events-auto px-3 py-1 rounded-full bg-white/85 hover:bg-white backdrop-blur-sm text-xs font-bold text-gray-700 shadow-sm active:scale-95 transition-all"
            title="เปลี่ยนบรรยากาศหน้าบ้าน"
          >
            {selectedThemeKey === 'auto' ? '🌈 อัตโนมัติ' : HOUSE_THEMES[selectedThemeKey]?.label}
          </button>
        </div>

        {/* ตัวบ้าน */}
        {HOUSE_CONFIG.useCustomArtwork ? (
          <img
            src={HOUSE_CONFIG.customArtworkUrl}
            alt={HOUSE_CONFIG.houseSignText}
            className="w-full h-56 sm:h-64 object-cover"
          />
        ) : (
          <svg
            viewBox="0 0 400 250"
            className="w-full h-56 sm:h-64 block"
            xmlns="http://www.w3.org/2000/svg"
          >
            <SkyLayer theme={theme} />
            <DecorationsLayer theme={theme} decorations={HOUSE_CONFIG.decorations} />
            <HouseStructureLayer
              theme={theme}
              signText={HOUSE_CONFIG.houseSignText}
              showChimneySmoke={HOUSE_CONFIG.decorations.showChimneySmoke}
              showFairyLights={HOUSE_CONFIG.decorations.showFairyLights}
            />
          </svg>
        )}

        {/* พร็อพเพิ่มเติมที่ Dev ตั้งไว้ใน houseTheme.js */}
        {HOUSE_CONFIG.decorations.extraProps?.map((prop, i) => (
          <div
            key={i}
            className={`absolute pointer-events-none ${prop.size || 'text-2xl'}`}
            style={{ left: prop.x, top: prop.y }}
          >
            {prop.emoji}
          </div>
        ))}
      </div>

      {/* สนามหญ้าสมาชิกทั้ง 4 คนหน้าบ้าน (แตะอวตารเพื่อทักแชท / ส่งของขวัญ / ส่งความคิดถึง) */}
      <div className="p-4 bg-gradient-to-b from-emerald-50/70 to-white">
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="text-xs font-bold text-emerald-700">
            👨‍👩‍👧‍👦 แตะที่ตัวละครเพื่อทักแชท 1-1 หรือส่งของขวัญ
          </div>
          <button
            type="button"
            onClick={() => {
              setMoodDraft(currentProfile?.moodStatus || '');
              setEditingMood((prev) => !prev);
            }}
            className="text-xs font-bold text-emerald-600 bg-emerald-100/80 hover:bg-emerald-200 px-2.5 py-1 rounded-full transition-colors"
          >
            💭 ตั้งสถานะฉัน
          </button>
        </div>

        {/* ช่องตั้งสถานะฟองคำพูดของตัวเอง */}
        {editingMood && (
          <form onSubmit={handleSaveMood} className="mb-3 flex gap-2 bg-white p-2 rounded-2xl border-2 border-emerald-100">
            <input
              type="text"
              maxLength={60}
              value={moodDraft}
              onChange={(e) => setMoodDraft(e.target.value)}
              placeholder="ตอนนี้กำลังทำอะไรอยู่? เช่น จิบกาแฟ ☕"
              className="flex-1 px-2.5 py-1.5 text-sm text-gray-700 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-emerald-500 text-white rounded-xl text-xs font-bold"
            >
              บันทึก
            </button>
          </form>
        )}

        <div className="grid grid-cols-4 gap-2">
          {profiles.map((member) => {
            const isMe = member.id === currentUserId;
            const isOnline = onlineUserIds.includes(member.id) || isMe;
            const isSelected = selectedMember?.id === member.id;

            return (
              <button
                key={member.id}
                type="button"
                onClick={() =>
                  setSelectedMember(isSelected ? null : member)
                }
                className={`relative flex flex-col items-center p-2 rounded-2xl transition-all active:scale-95 ${
                  isSelected
                    ? 'bg-emerald-100/80 ring-2 ring-emerald-400'
                    : 'hover:bg-emerald-50'
                }`}
              >
                {/* ฟองคำพูดสถานะล่าสุด */}
                {member.moodStatus && (
                  <div className="mb-1 px-2 py-0.5 bg-white border border-emerald-100 rounded-xl text-[10px] text-gray-600 font-medium shadow-xs max-w-full truncate">
                    {member.moodStatus}
                  </div>
                )}

                <div className="relative">
                  <AvatarRenderer avatar={member.avatar} size={58} />
                  {isOnline && (
                    <span
                      className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full"
                      title="ออนไลน์อยู่"
                    />
                  )}
                </div>

                <div className="text-xs font-bold text-gray-800 truncate w-full text-center mt-1">
                  {member.displayName || member.name}
                </div>
                {isMe && (
                  <span className="text-[10px] text-emerald-600 font-bold">(ฉัน)</span>
                )}
              </button>
            );
          })}
        </div>

        {/* แผงคำสั่งด่วนเมื่อแตะอวตารคนในบ้าน */}
        {selectedMember && (
          <div className="mt-3 p-3.5 rounded-2xl bg-white border-2 border-emerald-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="font-bold text-gray-800 text-sm">
                {selectedMember.displayName || selectedMember.name}{' '}
                <span className="text-xs font-normal text-gray-400">
                  • {selectedMember.role || 'สมาชิกครอบครัว'}
                </span>
              </div>
              {selectedMember.moodStatus && (
                <div className="text-xs text-emerald-600 mt-0.5">
                  💭 “{selectedMember.moodStatus}”
                </div>
              )}
            </div>

            {selectedMember.id !== currentUserId ? (
              <div className="flex flex-wrap gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onStartDm?.(selectedMember);
                    setSelectedMember(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
                >
                  💬 แชท 1-1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenGift?.(selectedMember);
                    setSelectedMember(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-600 text-white text-xs font-bold"
                >
                  🎁 ส่งของขวัญ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSendPoke?.(selectedMember);
                    setSelectedMember(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold"
                >
                  💓 คิดถึงนะ
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMoodDraft(currentProfile?.moodStatus || '');
                  setEditingMood(true);
                  setSelectedMember(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-700 text-xs font-bold self-start sm:self-auto"
              >
                ✏️ แก้สถานะของฉัน
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
