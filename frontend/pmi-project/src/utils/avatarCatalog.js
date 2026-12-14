export const FALLBACK_AVATAR_CATALOG = {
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

export const DEFAULT_AVATAR = {
  skinColor: '#F7CCA6',
  hairStyle: 'short',
  hairColor: '#2D2424',
  outfit: 'tshirt',
  outfitColor: '#10B981',
  eyewear: 'none',
  headwear: 'none',
  bgColor: '#D1FAE5',
  frame: 'none',
};

export const isItemUnlocked = (item, unlockedItems = [], currentStreak = 0) => {
  if (!item.unlockStreak) return true;
  return currentStreak >= item.unlockStreak || unlockedItems.includes(item.id);
};

export const getRandomAvatar = (catalog, unlockedItems = [], currentStreak = 0) => {
  const pick = (arr) => {
    const allowed = arr.filter((i) => isItemUnlocked(i, unlockedItems, currentStreak));
    const pool = allowed.length > 0 ? allowed : arr;
    return pool[Math.floor(Math.random() * pool.length)].id;
  };
  return {
    skinColor: pick(catalog.skinColors),
    hairStyle: pick(catalog.hairStyles),
    hairColor: pick(catalog.hairColors),
    outfit: pick(catalog.outfits),
    outfitColor: pick(catalog.outfitColors),
    eyewear: pick(catalog.eyewear),
    headwear: pick(catalog.headwear),
    bgColor: pick(catalog.bgColors),
    frame: pick(catalog.frames),
  };
};
