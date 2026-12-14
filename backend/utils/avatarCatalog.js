// แคตตาล็อกของแต่งตัวอวตาร (ใช้ร่วมกันระหว่าง validation ฝั่ง Backend และ UI ฝั่ง Frontend)
const AVATAR_CATALOG = {
  skinColors: [
    { id: '#FFE0C4', label: 'ผิวขาวอมชมพู' },
    { id: '#F7CCA6', label: 'ผิวขาวเหลือง' },
    { id: '#E5AE80', label: 'ผิวสองสี' },
    { id: '#C68652', label: 'ผิวแทน' },
    { id: '#8D5524', label: 'ผิวเข้ม' },
  ],
  hairStyles: [
    { id: 'short', label: 'ผมสั้นเรียบร้อย' },
    { id: 'bob', label: 'ผมบ๊อบน่ารัก' },
    { id: 'long', label: 'ผมยาวสลวย' },
    { id: 'bun', label: 'มวยผมคุณแม่' },
    { id: 'curly', label: 'ผมหยิกฟู' },
    { id: 'spiky', label: 'ผมตั้งเท่ๆ' },
    { id: 'parted', label: 'แสกข้างสุภาพ' },
  ],
  hairColors: [
    { id: '#2D2424', label: 'ดำธรรมชาติ' },
    { id: '#5C4033', label: 'น้ำตาลเข้ม' },
    { id: '#8D6E63', label: 'น้ำตาลอ่อน' },
    { id: '#CBD5E1', label: 'สีเงิน/ดอกเลา' },
    { id: '#D97706', label: 'ทองคาราเมล' },
    { id: '#EC4899', label: 'ชมพูพาสเทล' },
  ],
  outfits: [
    { id: 'tshirt', label: 'เสื้อยืดสบายๆ' },
    { id: 'sweater', label: 'สเวตเตอร์อบอุ่น' },
    { id: 'collar', label: 'เสื้อคอปกสุภาพ' },
    { id: 'overalls', label: 'เอี๊ยมสุดน่ารัก' },
    { id: 'scarf', label: 'เสื้อพร้อมผ้าพันคอ', unlockStreak: 3 },
    { id: 'royal', label: 'ชุดสูท/เดรสหรู', unlockStreak: 7 },
  ],
  outfitColors: [
    { id: '#10B981', label: 'เขียวมิ้นท์' },
    { id: '#F43F5E', label: 'ชมพูกุหลาบ' },
    { id: '#3B82F6', label: 'ฟ้าสดใส' },
    { id: '#F59E0B', label: 'เหลืองมัสตาร์ด' },
    { id: '#8B5CF6', label: 'ม่วงลาเวนเดอร์' },
    { id: '#334155', label: 'กรมท่า' },
  ],
  eyewear: [
    { id: 'none', label: 'ไม่ใส่แว่น' },
    { id: 'round', label: 'แว่นกลม' },
    { id: 'square', label: 'แว่นเหลี่ยม' },
    { id: 'sunglasses', label: 'แว่นกันแดดเท่ๆ' },
    { id: 'heart', label: 'แว่นหัวใจ', unlockStreak: 3 },
  ],
  headwear: [
    { id: 'none', label: 'ไม่ใส่หมวก' },
    { id: 'bow', label: 'โบว์น่ารัก 🎀' },
    { id: 'flower', label: 'ดอกไม้ทัดหู 🌸' },
    { id: 'cap', label: 'หมวกแก๊ป 🧢' },
    { id: 'beanie', label: 'หมวกไหมพรม 🧶' },
    { id: 'santa', label: 'หมวกซานต้า 🎅' },
    { id: 'crown', label: 'มงกุฎทอง 👑', unlockStreak: 7 },
    { id: 'halo', label: 'วงแหวนนางฟ้า 😇', unlockStreak: 14 },
  ],
  bgColors: [
    { id: '#D1FAE5', label: 'มิ้นท์ละมุน' },
    { id: '#FCE7F3', label: 'ชมพูนมเย็น' },
    { id: '#DBEAFE', label: 'ฟ้าพาสเทล' },
    { id: '#FEF3C7', label: 'ครีมวนิลา' },
    { id: '#EDE9FE', label: 'ม่วงอ่อน' },
    { id: '#FFEDD5', label: 'พีชอุ่นๆ' },
  ],
  frames: [
    { id: 'none', label: 'ไม่มีกรอบ' },
    { id: 'dots', label: 'ลายจุดพาสเทล' },
    { id: 'hearts', label: 'กรอบหัวใจ ❤️' },
    { id: 'stars', label: 'กรอบดาววิ้ง ✨', unlockStreak: 3 },
    { id: 'rainbow', label: 'กรอบสายรุ้ง 🌈', unlockStreak: 7 },
  ],
};

const getUnlockedItemIdsByStreak = (streak = 0) => {
  const unlocked = [];
  const checkList = [
    ...AVATAR_CATALOG.outfits,
    ...AVATAR_CATALOG.eyewear,
    ...AVATAR_CATALOG.headwear,
    ...AVATAR_CATALOG.frames,
  ];
  for (const item of checkList) {
    if (item.unlockStreak && streak >= item.unlockStreak) {
      unlocked.push(item.id);
    }
  }
  return unlocked;
};

const isValidOption = (list, value) => list.some((item) => item.id === value);

const sanitizeAvatar = (input = {}, fallback = {}) => {
  return {
    skinColor: isValidOption(AVATAR_CATALOG.skinColors, input.skinColor)
      ? input.skinColor
      : fallback.skinColor || '#F7CCA6',
    hairStyle: isValidOption(AVATAR_CATALOG.hairStyles, input.hairStyle)
      ? input.hairStyle
      : fallback.hairStyle || 'short',
    hairColor: isValidOption(AVATAR_CATALOG.hairColors, input.hairColor)
      ? input.hairColor
      : fallback.hairColor || '#2D2424',
    outfit: isValidOption(AVATAR_CATALOG.outfits, input.outfit)
      ? input.outfit
      : fallback.outfit || 'tshirt',
    outfitColor: isValidOption(AVATAR_CATALOG.outfitColors, input.outfitColor)
      ? input.outfitColor
      : fallback.outfitColor || '#10B981',
    eyewear: isValidOption(AVATAR_CATALOG.eyewear, input.eyewear)
      ? input.eyewear
      : fallback.eyewear || 'none',
    headwear: isValidOption(AVATAR_CATALOG.headwear, input.headwear)
      ? input.headwear
      : fallback.headwear || 'none',
    bgColor: isValidOption(AVATAR_CATALOG.bgColors, input.bgColor)
      ? input.bgColor
      : fallback.bgColor || '#D1FAE5',
    frame: isValidOption(AVATAR_CATALOG.frames, input.frame)
      ? input.frame
      : fallback.frame || 'none',
  };
};

module.exports = {
  AVATAR_CATALOG,
  getUnlockedItemIdsByStreak,
  sanitizeAvatar,
};
