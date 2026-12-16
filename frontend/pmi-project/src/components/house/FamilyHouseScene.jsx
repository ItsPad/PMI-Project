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
 * - แถวรูปคนในบ้าน (✓ = เช็คอินวันนี้แล้ว) แตะเพื่อแชท/ส่งของขวัญ/ส่งคิดถึง
 */
export default function FamilyHouseScene({
  profiles = [],
  currentUserId,
  onlineUserIds = [],
  onStartDm,
  onOpenGift,
  onSendPoke,
  onUpdateMood,
  checkedInUserIds = [],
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
    <div className="bg-white rounded-card border border-gray-100 shadow-xs overflow-hidden">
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

        {/* ปุ่มเดียวบนฉาก: สภาพอากาศ (แตะเพื่อเปลี่ยนบรรยากาศบ้าน) */}
        <button
          type="button"
          onClick={() => setShowAtmosphere(true)}
          aria-label={`บรรยากาศบ้าน: ${weatherInfo.label}${festivalInfo ? ` ช่วง${festivalInfo.label}` : ''} แตะเพื่อเปลี่ยน`}
          className="absolute top-3 right-3 z-10 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white backdrop-blur-sm text-base font-bold text-gray-800 shadow-sm active:scale-95 transition-all"
        >
          <span aria-hidden="true">{weatherInfo.emoji}</span>
          {showTemp ? ` ${weather.temperature}°` : ` ${weatherInfo.label}`}
        </button>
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

      {/* คนในบ้าน: แถวรูปเดียว แตะเพื่อทักทาย / ✓ = เช็คอินวันนี้แล้ว */}
      <ul className="flex justify-around gap-1 px-2 pt-4 pb-3" aria-label="คนในบ้าน แตะเพื่อทักทาย">
        {profiles.map((member) => {
          const isMe = member.id === currentUserId;
          const checkedIn = checkedInUserIds.includes(member.id);
          const name = isMe ? 'ฉัน' : member.displayName || member.name;
          return (
            <li key={member.id} className="min-w-0 flex-1 max-w-24">
              <button
                type="button"
                onClick={() => {
                  if (isMe) {
                    setMoodDraft(currentProfile?.moodStatus || '');
                    setEditingMood(true);
                  } else {
                    setSelectedMember(member);
                  }
                }}
                aria-label={`${member.displayName || member.name}${isMe ? ' (ฉัน) แตะเพื่อตั้งสถานะ' : ''}${checkedIn ? ' เช็คอินวันนี้แล้ว' : ''}`}
                className="w-full flex flex-col items-center gap-1 p-1.5 rounded-2xl hover:bg-gray-50 active:scale-95 transition-transform"
              >
                <span className="relative">
                  <AvatarRenderer avatar={member.avatar} size={60} />
                  {checkedIn && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-emerald-500 text-white text-xs font-bold flex items-center justify-center border-2 border-white"
                      aria-hidden="true"
                    >
                      ✓
                    </span>
                  )}
                </span>
                <span className="text-sm font-bold text-gray-800 truncate w-full text-center">{name}</span>
              </button>
            </li>
          );
        })}
      </ul>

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
              <p className="text-sm text-gray-600 mt-0.5">
                {onlineUserIds.includes(selectedMember.id) ? '🟢 ออนไลน์อยู่' : selectedMember.role || 'สมาชิกครอบครัว'}
              </p>
              {selectedMember.moodStatus && (
                <p className="text-base text-gray-800 bg-gray-50 px-4 py-1.5 rounded-full mt-2">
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
                <span className="text-2xl" aria-hidden="true">💬</span>
                <span>แชทส่วนตัวกับ {selectedMember.displayName}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenGift?.(selectedMember);
                  setSelectedMember(null);
                }}
                className="w-full py-4 px-5 rounded-2xl bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-800 font-extrabold text-lg flex items-center justify-center gap-2.5 active:scale-98"
              >
                <span className="text-2xl" aria-hidden="true">🎁</span>
                <span>ส่งของขวัญให้ {selectedMember.displayName}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSendPoke?.(selectedMember);
                  setSelectedMember(null);
                }}
                className="w-full py-4 px-5 rounded-2xl bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-800 font-extrabold text-lg flex items-center justify-center gap-2.5 active:scale-98"
              >
                <span className="text-2xl" aria-hidden="true">💓</span>
                <span>กดส่งคำว่า “คิดถึงนะ”</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="w-full py-3 rounded-2xl text-gray-600 hover:bg-gray-100 font-bold text-base"
              >
                ปิด
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
