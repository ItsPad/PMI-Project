/**
 * 🎨 HOUSE DEV CONFIG — ไฟล์ตั้งค่าสำหรับ Dev แต่งบ้านโดยเฉพาะ!
 *
 * Dev สามารถแก้สีบ้าน ธีมเทศกาล ป้ายหน้าบ้าน ของตกแต่ง หรือสลับไปใช้รูปบ้านสำเร็จรูปได้ที่ไฟล์นี้ไฟล์เดียว
 * โดยไม่กระทบกับโค้ดแชท ของขวัญ หรือระบบหลังบ้านเลย
 */

export const HOUSE_CONFIG = {
  // ป้ายชื่อหน้าบ้าน
  houseSignText: 'บ้านศรีนรัตน์',

  // ตำแหน่งบ้าน ใช้ดึงสภาพอากาศจริงมาแสดงบนฉากบ้าน 3D (ไม่ต้องขอ GPS จากผู้ใช้)
  // เปลี่ยนเป็นพิกัดบ้านจริงได้ เช่น เปิด Google Maps > คลิกขวาที่บ้าน > คัดลอกพิกัด
  location: { lat: 13.7563, lon: 100.5018, name: 'กรุงเทพฯ' },

  // ฉากบ้าน: '3d' (บ้าน low-poly เคลื่อนไหว ปรับตามอากาศ/เทศกาล) | 'flat' (ภาพ SVG แบบเดิม เบาเครื่อง)
  sceneMode: '3d',

  // โหมดธีม: 'auto' (เปลี่ยนตามเวลาจริง เช้า/กลางวัน/เย็น/กลางคืน) | 'cozy' | 'sunset' | 'night' | 'christmas'
  defaultTheme: 'auto',

  // หาก Dev อยากใช้รูปบ้านสำเร็จรูป (เช่น '/srinarat-home-christmas.png') ให้เปลี่ยนเป็น true
  useCustomArtwork: false,
  customArtworkUrl: '/srinarat-home-christmas.png',

  // ของตกแต่งหน้าบ้าน (เปิด/ปิดหรือเปลี่ยนอิโมจิได้ตามใจ Dev!)
  decorations: {
    showGardenTree: true,
    showFlowers: true,
    showMailbox: true,
    showChimneySmoke: true,
    showFairyLights: true, // แสดงไฟประดับหน้าบ้าน
    petEmoji: '🐶', // สัตว์เลี้ยงหน้าบ้าน (ใส่ '' เพื่อซ่อน)
    extraProps: [
      // เพิ่มพร็อพตกแต่งเพิ่มเติมได้อิสระ เช่น { emoji: '🎄', x: '82%', y: '56%', size: 'text-3xl' }
    ],
  },
};

export const HOUSE_THEMES = {
  cozy: {
    id: 'cozy',
    label: '☀️ กลางวันสดใส',
    skyFrom: '#BAE6FD',
    skyTo: '#F0FDF4',
    grassFrom: '#86EFAC',
    grassTo: '#34D399',
    roofColor: '#F43F5E',
    roofTrim: '#FFE4E6',
    wallColor: '#FFFBEB',
    doorColor: '#B45309',
    windowGlow: '#FEF08A',
    isNight: false,
    showSnow: false,
  },
  sunset: {
    id: 'sunset',
    label: '🌇 ยามเย็นอบอุ่น',
    skyFrom: '#FDA4AF',
    skyTo: '#FDE68A',
    grassFrom: '#6EE7B7',
    grassTo: '#10B981',
    roofColor: '#E11D48',
    roofTrim: '#FFF1F2',
    wallColor: '#FEF3C7',
    doorColor: '#92400E',
    windowGlow: '#FDE047',
    isNight: false,
    showSnow: false,
  },
  night: {
    id: 'night',
    label: '🌙 กลางคืนแสนสบาย',
    skyFrom: '#1E293B',
    skyTo: '#334155',
    grassFrom: '#065F46',
    grassTo: '#064E3B',
    roofColor: '#BE123C',
    roofTrim: '#FECDD3',
    wallColor: '#E2E8F0',
    doorColor: '#78350F',
    windowGlow: '#FACC15',
    isNight: true,
    showSnow: false,
  },
  christmas: {
    id: 'christmas',
    label: '🎄 เทศกาลคริสต์มาส',
    skyFrom: '#0F172A',
    skyTo: '#1E3A5F',
    grassFrom: '#E0F2FE',
    grassTo: '#BAE6FD',
    roofColor: '#DC2626',
    roofTrim: '#FFFFFF',
    wallColor: '#FEF2F2',
    doorColor: '#15803D',
    windowGlow: '#FDE047',
    isNight: true,
    showSnow: true,
  },
};

export function resolveActiveHouseTheme(themeKey = HOUSE_CONFIG.defaultTheme) {
  if (themeKey !== 'auto' && HOUSE_THEMES[themeKey]) {
    return HOUSE_THEMES[themeKey];
  }
  const hour = new Date().getHours();
  if (hour >= 19 || hour < 5) return HOUSE_THEMES.night;
  if (hour >= 16 && hour < 19) return HOUSE_THEMES.sunset;
  return HOUSE_THEMES.cozy;
}


/* =====================================================================
 * 🌦️ บรรยากาศสำหรับบ้าน 3D: ช่วงเวลา × สภาพอากาศ × เทศกาล
 * ===================================================================== */

/** ช่วงเวลาของวัน */
export const TIME_OF_DAY_LABELS = {
  dawn: '🌅 เช้าตรู่',
  day: '☀️ กลางวัน',
  sunset: '🌇 ยามเย็น',
  night: '🌙 กลางคืน',
};

export function resolveTimeOfDay(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 7) return 'dawn';
  if (h >= 7 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'sunset';
  return 'night';
}

/** สภาพอากาศที่ฉากบ้านรองรับ */
export const WEATHER_KINDS = {
  clear: { label: 'แจ่มใส', emoji: '☀️' },
  cloudy: { label: 'มีเมฆ', emoji: '⛅' },
  rain: { label: 'ฝนตก', emoji: '🌧️' },
  storm: { label: 'พายุฝน', emoji: '⛈️' },
  fog: { label: 'หมอก', emoji: '🌫️' },
  haze: { label: 'ฝุ่นเยอะ', emoji: '😷' },
  snow: { label: 'หิมะ', emoji: '❄️' },
};

/** แปลงข้อมูลอากาศจาก weatherClient (รหัส WMO + PM2.5) เป็นประเภทอากาศของฉาก */
export function resolveWeatherKind(weather) {
  if (!weather) return 'clear';
  const c = Number(weather.weatherCode);
  if ([95, 96, 99].includes(c)) return 'storm';
  if ([71, 73, 75, 77, 85, 86].includes(c)) return 'snow';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return 'rain';
  if (c === 45 || c === 48) return 'fog';
  if (weather.pm25IsHigh) return 'haze';
  if (c === 2 || c === 3) return 'cloudy';
  return 'clear';
}

/**
 * 🎉 เทศกาล — ฉากบ้านจะแต่งให้อัตโนมัติตามวันที่
 * - ranges: ช่วงวันที่ประจำทุกปี รูปแบบ 'MM-DD' (ข้ามปีได้ เช่น 12-31 ถึง 01-03)
 * - dates: เทศกาลตามจันทรคติ ใส่วันหลักของแต่ละปี + จำนวนวันก่อน/หลังที่จะแต่งบ้าน
 *   (ถ้าเพิ่มปีใหม่ ให้เติมวันที่ในตารางนี้)
 * เรียงตามลำดับความสำคัญ: ถ้าช่วงทับกัน อันที่อยู่บนกว่าจะชนะ
 */
export const FESTIVALS = {
  newyear: {
    label: '🎆 ปีใหม่',
    greeting: 'สวัสดีปีใหม่ 🎉',
    ranges: [{ from: '12-31', to: '01-03' }],
  },
  chinese_new_year: {
    label: '🧧 ตรุษจีน',
    greeting: 'ซินเจียยู่อี่ ซินนี้ฮวดไช้ 🧧',
    dates: { 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03' },
    daysBefore: 3,
    daysAfter: 3,
  },
  valentine: {
    label: '💕 วาเลนไทน์',
    greeting: 'รักทุกคนในบ้านนะ 💕',
    ranges: [{ from: '02-13', to: '02-15' }],
  },
  songkran: {
    label: '💦 สงกรานต์',
    greeting: 'สุขสันต์วันสงกรานต์ 💦',
    ranges: [{ from: '04-11', to: '04-16' }],
  },
  loykrathong: {
    label: '🪷 ลอยกระทง',
    greeting: 'สุขสันต์วันลอยกระทง 🪷',
    dates: { 2025: '11-05', 2026: '11-24', 2027: '11-13', 2028: '11-02', 2029: '11-21', 2030: '11-10' },
    daysBefore: 2,
    daysAfter: 1,
  },
  christmas: {
    label: '🎄 คริสต์มาส',
    greeting: 'Merry Christmas 🎄',
    ranges: [{ from: '12-01', to: '12-30' }],
  },
};

const mmdd = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function inRange(key, { from, to }) {
  return from <= to ? key >= from && key <= to : key >= from || key <= to;
}

export function resolveFestival(date = new Date()) {
  const key = mmdd(date);
  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  for (const [id, fest] of Object.entries(FESTIVALS)) {
    if (fest.ranges?.some((r) => inRange(key, r))) return id;
    if (fest.dates) {
      // เช็คปีนี้และปีถัดไป (เผื่อเทศกาลต้นปีที่เริ่มแต่งตั้งแต่ปลายปีก่อน)
      for (const year of [date.getFullYear(), date.getFullYear() + 1]) {
        const md = fest.dates[year];
        if (!md) continue;
        const [m, d] = md.split('-').map(Number);
        const diffDays = Math.round((dayStart - new Date(year, m - 1, d)) / 86400000);
        if (diffDays >= -(fest.daysBefore || 0) && diffDays <= (fest.daysAfter || 0)) return id;
      }
    }
  }
  return null;
}

/** เลือกธีม SVG แบบเดิมให้ใกล้เคียงบรรยากาศ (ใช้ตอนโหลดบ้าน 3D หรือเครื่องไม่รองรับ WebGL) */
export function resolveFlatThemeKey({ timeOfDay, festival }) {
  if (festival === 'christmas') return 'christmas';
  if (timeOfDay === 'night') return 'night';
  if (timeOfDay === 'sunset' || timeOfDay === 'dawn') return 'sunset';
  return 'cozy';
}
