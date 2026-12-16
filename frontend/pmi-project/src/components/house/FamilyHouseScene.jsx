import React, { Suspense, lazy, useState } from 'react';
import AvatarRenderer from '../AvatarRenderer';
import Modal, { ModalHeader } from '../ui/Modal';
import {
  FESTIVALS,
  HOUSE_CONFIG,
  TIME_OF_DAY_LABELS,
  WEATHER_KINDS,
  resolveActiveHouseTheme,
  resolveFlatThemeKey,
} from './houseTheme';
import { SkyLayer, HouseStructureLayer, DecorationsLayer } from './HouseLayers';
import useHouseAtmosphere, { isWebGLAvailable } from './useHouseAtmosphere';

// Three.js โหลดแยกเฉพาะตอนจะแสดงบ้าน 3D (ไม่ถ่วงการเปิดแอปครั้งแรก)
const LowPolyHouse3D = lazy(() => import('./LowPolyHouse3D'));

const SCENE_HEIGHT = 'h-60 sm:h-72';

/** บ้าน SVG แบบเดิม — ใช้ตอนโหลดบ้าน 3D, เครื่องไม่รองรับ WebGL หรือผู้ใช้เลือกภาพนิ่ง */
function FlatHouse({ themeKey }) {
  const theme = resolveActiveHouseTheme(themeKey);
  return (
    <div
      className="relative w-full"
      style={{ background: `linear-gradient(180deg, ${theme.skyFrom} 0%, ${theme.skyTo} 100%)` }}
    >
      {HOUSE_CONFIG.useCustomArtwork ? (
        <img
          src={HOUSE_CONFIG.customArtworkUrl}
          alt={HOUSE_CONFIG.houseSignText}
          className={`w-full ${SCENE_HEIGHT} object-cover`}
        />
      ) : (
        <svg viewBox="0 0 400 250" className={`w-full ${SCENE_HEIGHT} block`} xmlns="http://www.w3.org/2000/svg">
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
  );
}

function OptionButton({ selected, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`px-3 py-2.5 rounded-xl text-sm font-bold border-2 text-left transition-colors ${
        selected
          ? 'bg-emerald-500 border-emerald-500 text-white'
          : 'bg-white border-gray-200 text-gray-700 hover:border-emerald-300'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * 🏡 FamilyHouseScene — ฉากบ้านครอบครัว + การ์ดสมาชิก
 *
 * - บ้าน 3D low-poly ปรับตามช่วงเวลา สภาพอากาศจริง และเทศกาล (lowPolyWorld.js)
 * - ตั้งค่าตำแหน่งบ้าน / เทศกาล / โหมดฉาก ได้ที่ houseTheme.js
 * - การ์ดสมาชิก 2x2 ปุ่มใหญ่ อ่านง่ายสำหรับผู้สูงอายุ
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
  const [selectedMember, setSelectedMember] = useState(null);
  const [editingMood, setEditingMood] = useState(false);
  const [moodDraft, setMoodDraft] = useState('');
  const [showAtmosphere, setShowAtmosphere] = useState(false);
  const [webglOk, setWebglOk] = useState(() => isWebGLAvailable());

  const atmosphere = useHouseAtmosphere();
  const { timeOfDay, weather, weatherKind, festival, prefs, setPrefs, autoFestival, autoWeatherKind } = atmosphere;
  const currentProfile = profiles.find((p) => p.id === currentUserId);

  const use3d = prefs.mode === '3d' && webglOk && !HOUSE_CONFIG.useCustomArtwork;
  const flatThemeKey = resolveFlatThemeKey({ timeOfDay, festival });
  const baseWeatherInfo = WEATHER_KINDS[weatherKind] || WEATHER_KINDS.clear;
  // กลางคืนท้องฟ้าโปร่ง แสดงพระจันทร์แทนพระอาทิตย์
  const weatherInfo =
    timeOfDay === 'night' && weatherKind === 'clear' ? { ...baseWeatherInfo, emoji: '🌙' } : baseWeatherInfo;
  const showTemp = prefs.weather === 'auto' && weather?.temperature !== null && weather?.temperature !== undefined;
  const festivalInfo = festival ? FESTIVALS[festival] : null;

  const sceneLabel = [
    `บ้าน ${HOUSE_CONFIG.houseSignText}`,
    TIME_OF_DAY_LABELS[timeOfDay],
    `อากาศ${weatherInfo.label}`,
    festivalInfo ? `แต่งบ้านช่วง${festivalInfo.label}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const handleSaveMood = async (e) => {
    e.preventDefault();
    if (onUpdateMood) {
      await onUpdateMood(moodDraft.trim());
    }
    setEditingMood(false);
  };

  return (
    <div className="bg-white rounded-card shadow-md border-4 border-white overflow-hidden">
      {/* ฉากบ้านหลัก */}
      <div className="relative w-full">
        {use3d ? (
          <Suspense fallback={<FlatHouse themeKey={flatThemeKey} />}>
            <LowPolyHouse3D
              className={`w-full ${SCENE_HEIGHT}`}
              timeOfDay={timeOfDay}
              weatherKind={weatherKind}
              festival={festival}
              ariaLabel={sceneLabel}
              onError={() => setWebglOk(false)}
            />
          </Suspense>
        ) : (
          <FlatHouse themeKey={flatThemeKey} />
        )}

        <div className="absolute top-3 left-3 right-3 z-10 flex justify-between items-start gap-2 pointer-events-none">
          <span className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-sm text-sm font-extrabold text-emerald-800 shadow-sm">
            🏡 {HOUSE_CONFIG.houseSignText}
          </span>
          <button
            type="button"
            onClick={() => setShowAtmosphere(true)}
            aria-label={`บรรยากาศบ้าน: ${weatherInfo.label} แตะเพื่อเปลี่ยน`}
            className="pointer-events-auto shrink-0 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white backdrop-blur-sm text-sm font-bold text-gray-800 shadow-sm active:scale-95 transition-all"
          >
            <span aria-hidden="true">{weatherInfo.emoji}</span> {weatherInfo.label}
            {showTemp && ` ${weather.temperature}°`}
          </button>
        </div>

        {festivalInfo && (
          <div className="absolute bottom-3 left-3 z-10 px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-sm text-sm font-extrabold text-rose-700 shadow-sm pointer-events-none">
            {festivalInfo.greeting}
          </div>
        )}
      </div>

      {/* หน้าต่างเลือกบรรยากาศบ้าน */}
      <Modal
        isOpen={showAtmosphere}
        onClose={() => setShowAtmosphere(false)}
        variant="sheet"
        labelledBy="atmosphere-title"
        panelClassName="p-5 sm:p-6 space-y-5"
      >
        <ModalHeader
          id="atmosphere-title"
          icon="🌈"
          title="บรรยากาศบ้าน"
          subtitle="บ้านจะเปลี่ยนตามอากาศจริงและเทศกาลให้เอง หรือเลือกดูแบบอื่นได้"
          onClose={() => setShowAtmosphere(false)}
          className=""
        />

        <section className="space-y-2">
          <h4 className="text-base font-extrabold text-gray-800">สภาพอากาศ</h4>
          <OptionButton selected={prefs.weather === 'auto'} onClick={() => setPrefs({ weather: 'auto' })}>
            ✨ ตามอากาศจริงที่{HOUSE_CONFIG.location?.name || 'บ้าน'}
            {weather && ` (ตอนนี้ ${WEATHER_KINDS[autoWeatherKind]?.label}${weather.temperature != null ? ` ${weather.temperature}°` : ''})`}
          </OptionButton>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(WEATHER_KINDS).map(([id, w]) => (
              <OptionButton key={id} selected={prefs.weather === id} onClick={() => setPrefs({ weather: id })}>
                {w.emoji} {w.label}
              </OptionButton>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h4 className="text-base font-extrabold text-gray-800">เทศกาล</h4>
          <div className="grid grid-cols-2 gap-2">
            <OptionButton selected={prefs.festival === 'auto'} onClick={() => setPrefs({ festival: 'auto' })}>
              ✨ ตามวันที่{autoFestival ? ` (${FESTIVALS[autoFestival].label})` : ''}
            </OptionButton>
            <OptionButton selected={prefs.festival === 'none'} onClick={() => setPrefs({ festival: 'none' })}>
              🏠 ไม่แต่งบ้าน
            </OptionButton>
            {Object.entries(FESTIVALS).map(([id, f]) => (
              <OptionButton key={id} selected={prefs.festival === id} onClick={() => setPrefs({ festival: id })}>
                {f.label}
              </OptionButton>
            ))}
          </div>
        </section>

        {webglOk && !HOUSE_CONFIG.useCustomArtwork && (
          <section className="space-y-2">
            <h4 className="text-base font-extrabold text-gray-800">รูปแบบบ้าน</h4>
            <div className="grid grid-cols-2 gap-2">
              <OptionButton selected={prefs.mode === '3d'} onClick={() => setPrefs({ mode: '3d' })}>
                🏡 บ้าน 3 มิติ (เคลื่อนไหว)
              </OptionButton>
              <OptionButton selected={prefs.mode === 'flat'} onClick={() => setPrefs({ mode: 'flat' })}>
                🖼️ ภาพนิ่ง (ประหยัดแบต)
              </OptionButton>
            </div>
          </section>
        )}

        <button
          type="button"
          onClick={() => setShowAtmosphere(false)}
          className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-base"
        >
          เสร็จแล้ว
        </button>
      </Modal>

      {/* สมาชิกในบ้าน: จัดเป็นตาราง 2x2 การ์ดใหญ่ ตัวหนังสือชัด กดง่าย */}
      <div className="p-4 bg-gradient-to-b from-emerald-50/70 to-white">
        <h2 className="text-lg font-extrabold text-gray-800 mb-3 px-1">คนในบ้าน</h2>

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
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="text-base sm:text-lg font-extrabold text-gray-800 truncate w-full">
                  {member.displayName || member.name}
                </div>

                {isOnline && !isMe && <span className="sr-only">(ออนไลน์อยู่)</span>}
                <div className="text-xs text-gray-600 truncate w-full min-h-5 mt-0.5">
                  {member.moodStatus ? `“${member.moodStatus}”` : member.role || 'สมาชิกครอบครัว'}
                </div>

                <div
                  className={`mt-2 w-full py-1.5 rounded-xl text-xs sm:text-sm font-bold ${
                    isMe
                      ? 'bg-gray-100 text-gray-700'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {isMe ? '✏️ ตั้งสถานะ' : '👆 กดทักทาย'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modal ตั้งสถานะสั้นๆ ของตัวเอง (ตัวใหญ่ กดง่าย) */}
      <Modal
        isOpen={editingMood}
        onClose={() => setEditingMood(false)}
        size="sm"
        labelledBy="mood-modal-title"
        panelClassName="p-6 space-y-4"
      >
            <h3 id="mood-modal-title" className="text-xl font-extrabold text-gray-800 text-center">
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
      </Modal>

      {/* Modal ปุ่มใหญ่เมื่อแตะคนในบ้าน — เข้าใจทันทีว่ากดทำอะไรได้บ้าง */}
      <Modal
        isOpen={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        variant="sheet"
        size="md"
        labelledBy="member-modal-title"
        panelClassName="p-6 space-y-4"
      >
        {selectedMember && (
          <>
            <div className="flex flex-col items-center text-center">
              <AvatarRenderer avatar={selectedMember.avatar} size={84} />
              <h3 id="member-modal-title" className="text-2xl font-extrabold text-gray-800 mt-2">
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
          </>
        )}
      </Modal>
    </div>
  );
}
