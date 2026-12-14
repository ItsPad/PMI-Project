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
 * ออกแบบส่วนการ์ดสมาชิกเป็น 2x2 ปุ่มใหญ่ อ่านง่าย และมีหน้าต่างกดทักทายชัดเจนสำหรับผู้สูงอายุ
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
    <div className="bg-white rounded-[2.2rem] shadow-md border-4 border-white overflow-hidden">
      {/* ฉากบ้านหลัก (SVG Layered หรือ Custom Artwork สำหรับ Dev) */}
      <div
        className="relative w-full"
        style={{
          background: `linear-gradient(180deg, ${theme.skyFrom} 0%, ${theme.skyTo} 100%)`,
        }}
      >
        <div className="absolute top-3 left-3 right-3 z-10 flex justify-between items-center pointer-events-none">
          <span className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-sm text-sm font-extrabold text-emerald-800 shadow-sm">
            🏡 {HOUSE_CONFIG.houseSignText}
          </span>
          <button
            type="button"
            onClick={cycleTheme}
            className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white backdrop-blur-sm text-xs sm:text-sm font-bold text-gray-700 shadow-sm active:scale-95 transition-all"
          >
            {selectedThemeKey === 'auto' ? '🌈 บรรยากาศอัตโนมัติ' : HOUSE_THEMES[selectedThemeKey]?.label}
          </button>
        </div>

        {HOUSE_CONFIG.useCustomArtwork ? (
          <img
            src={HOUSE_CONFIG.customArtworkUrl}
            alt={HOUSE_CONFIG.houseSignText}
            className="w-full h-52 sm:h-60 object-cover"
          />
        ) : (
          <svg
            viewBox="0 0 400 250"
            className="w-full h-52 sm:h-60 block"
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

      {/* สมาชิกในบ้าน: จัดเป็นตาราง 2x2 การ์ดใหญ่ ตัวหนังสือชัด กดง่าย */}
      <div className="p-4 bg-gradient-to-b from-emerald-50/70 to-white">
        <div className="text-center mb-3">
          <span className="inline-block bg-emerald-100 text-emerald-800 text-sm font-bold px-4 py-1.5 rounded-full">
            👨‍👩‍👧‍👦 แตะที่คนในบ้าน เพื่อทักคุยหรือส่งของขวัญ
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {profiles.map((member) => {
            const isMe = member.id === currentUserId;
            const isOnline = onlineUserIds.includes(member.id) || isMe;

            return (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  if (isMe) {
                    setMoodDraft(currentProfile?.moodStatus || '');
                    setEditingMood(true);
                  } else {
                    setSelectedMember(member);
                  }
                }}
                className="flex flex-col items-center p-3.5 rounded-2xl bg-white border-2 border-emerald-100 hover:border-emerald-400 shadow-xs transition-all active:scale-95 text-center"
              >
                <div className="relative mb-1.5">
                  <AvatarRenderer avatar={member.avatar} size={64} />
                  {isOnline && (
                    <span
                      className="absolute bottom-0.5 right-0.5 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full"
                      title="ออนไลน์อยู่"
                    />
                  )}
                </div>

                <div className="text-base sm:text-lg font-extrabold text-gray-800 truncate w-full">
                  {member.displayName || member.name}
                </div>

                <div className="text-xs text-gray-500 truncate w-full min-h-[18px] mt-0.5">
                  {member.moodStatus ? `“${member.moodStatus}”` : member.role || 'สมาชิกครอบครัว'}
                </div>

                <div
                  className={`mt-2 w-full py-1.5 rounded-xl text-xs sm:text-sm font-bold ${
                    isMe
                      ? 'bg-gray-100 text-gray-700'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {isMe ? '✏️ ตั้งข้อความฉัน' : '👆 กดทักทาย'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modal ตั้งสถานะสั้นๆ ของตัวเอง (ตัวใหญ่ กดง่าย) */}
      {editingMood && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-xl font-extrabold text-gray-800 text-center">
              💭 ตอนนี้กำลังทำอะไรอยู่จ๊ะ?
            </h3>
            <form onSubmit={handleSaveMood} className="space-y-4">
              <input
                type="text"
                maxLength={60}
                value={moodDraft}
                onChange={(e) => setMoodDraft(e.target.value)}
                placeholder="เช่น กำลังจิบกาแฟ ☕ หรือ พักผ่อนอยู่บ้าน"
                className="w-full p-4 bg-emerald-50/50 border-2 border-emerald-200 rounded-2xl text-base font-medium text-gray-800 focus:outline-none focus:border-emerald-500 focus:bg-white"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingMood(false)}
                  className="py-3.5 rounded-2xl bg-gray-100 text-gray-700 font-bold text-base"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="py-3.5 rounded-2xl bg-emerald-500 text-white font-bold text-base shadow-md"
                >
                  บันทึกเลย ✓
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal ปุ่มใหญ่เมื่อแตะคนในบ้าน — เข้าใจทันทีว่ากดทำอะไรได้บ้าง */}
      {selectedMember && (
        <div
          onClick={() => setSelectedMember(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[2.2rem] sm:rounded-[2.2rem] max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex flex-col items-center text-center">
              <AvatarRenderer avatar={selectedMember.avatar} size={84} />
              <h3 className="text-2xl font-extrabold text-gray-800 mt-2">
                {selectedMember.displayName || selectedMember.name}
              </h3>
              {selectedMember.moodStatus && (
                <p className="text-sm text-emerald-700 bg-emerald-50 px-3.5 py-1 rounded-full mt-1 font-medium">
                  “{selectedMember.moodStatus}”
                </p>
              )}
            </div>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  onStartDm?.(selectedMember);
                  setSelectedMember(null);
                }}
                className="w-full py-4 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-lg flex items-center justify-center gap-2.5 shadow-md active:scale-98"
              >
                <span className="text-2xl">💬</span>
                <span>แชทส่วนตัวกับ {selectedMember.displayName}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenGift?.(selectedMember);
                  setSelectedMember(null);
                }}
                className="w-full py-4 px-5 rounded-2xl bg-pink-500 hover:bg-pink-600 text-white font-extrabold text-lg flex items-center justify-center gap-2.5 shadow-md active:scale-98"
              >
                <span className="text-2xl">🎁</span>
                <span>ส่งของขวัญให้ {selectedMember.displayName}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSendPoke?.(selectedMember);
                  setSelectedMember(null);
                }}
                className="w-full py-4 px-5 rounded-2xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-extrabold text-lg flex items-center justify-center gap-2.5 active:scale-98"
              >
                <span className="text-2xl">💓</span>
                <span>กดส่งคำว่า “คิดถึงนะ”</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="w-full py-3.5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-base"
              >
                ปิดหน้าต่างนี้
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
