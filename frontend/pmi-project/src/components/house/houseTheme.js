/**
 * 🎨 HOUSE DEV CONFIG — ไฟล์ตั้งค่าสำหรับ Dev แต่งบ้านโดยเฉพาะ!
 *
 * Dev สามารถแก้สีบ้าน ธีมเทศกาล ป้ายหน้าบ้าน ของตกแต่ง หรือสลับไปใช้รูปบ้านสำเร็จรูปได้ที่ไฟล์นี้ไฟล์เดียว
 * โดยไม่กระทบกับโค้ดแชท ของขวัญ หรือระบบหลังบ้านเลย
 */

export const HOUSE_CONFIG = {
  // ป้ายชื่อหน้าบ้าน
  houseSignText: 'บ้านศรีนรัตน์',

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
