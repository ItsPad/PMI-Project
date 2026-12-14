// แคตตาล็อกของขวัญและคูปองความรัก (ส่งฟรีทุกชิ้น ไม่มีระบบแต้ม!)
const GIFT_CATALOG = [
  // หมวดของขวัญอบอุ่น
  {
    id: 'bouquet',
    name: 'ช่อดอกไม้แห่งรัก',
    emoji: '💐',
    category: 'warm',
    isCoupon: false,
    description: 'ส่งดอกไม้สวยๆ แทนคำขอบคุณและกำลังใจ',
    accent: '#F43F5E',
  },
  {
    id: 'coffee',
    name: 'กาแฟอุ่นๆ ยามเช้า',
    emoji: '☕',
    category: 'warm',
    isCoupon: false,
    description: 'ขอให้วันนี้สดชื่นและมีพลังเต็มเปี่ยม',
    accent: '#D97706',
  },
  {
    id: 'boba',
    name: 'ชานมไข่มุกเติมหวาน',
    emoji: '🧋',
    category: 'warm',
    isCoupon: false,
    description: 'เติมความหวานให้หัวใจสักแก้วนะ',
    accent: '#F59E0B',
  },
  {
    id: 'cake',
    name: 'เค้กชิ้นโปรด',
    emoji: '🍰',
    category: 'warm',
    isCoupon: false,
    description: 'ฉลองวันดีๆ หรือเติมรอยยิ้มให้กัน',
    accent: '#EC4899',
  },
  {
    id: 'fruit_basket',
    name: 'ตะกร้าผลไม้สุขภาพ',
    emoji: '🍎',
    category: 'warm',
    isCoupon: false,
    description: 'ขอให้ร่างกายแข็งแรงสดใสทุกวัน',
    accent: '#10B981',
  },
  {
    id: 'big_hug',
    name: 'กอดแน่นๆ 1 ที',
    emoji: '🤗',
    category: 'warm',
    isCoupon: false,
    description: 'ส่งอ้อมกอดอุ่นๆ ข้ามหน้าจอไปให้เลย',
    accent: '#8B5CF6',
  },

  // หมวดคูปองความรักใช้ได้จริงในชีวิตประจำวัน
  {
    id: 'coupon_massage',
    name: 'คูปองนวดไหล่ 15 นาที',
    emoji: '💆',
    category: 'coupon',
    isCoupon: true,
    description: 'ใช้แลกบริการนวดไหล่-บ่า ผ่อนคลายได้จริง!',
    accent: '#6366F1',
  },
  {
    id: 'coupon_meal',
    name: 'คูปองเลี้ยงข้าว 1 มื้อ',
    emoji: '🍲',
    category: 'coupon',
    isCoupon: true,
    description: 'อยากกินอะไรบอกได้เลย เดี๋ยวจัดให้!',
    accent: '#EA580C',
  },
  {
    id: 'coupon_trip',
    name: 'คูปองพาไปเที่ยว/คาเฟ่',
    emoji: '🚗',
    category: 'coupon',
    isCoupon: true,
    description: 'วันหยุดนี้อยากไปไหน กดใช้คูปองนี้ได้เลย',
    accent: '#0EA5E9',
  },
  {
    id: 'coupon_chore',
    name: 'คูปองช่วยทำงานบ้าน',
    emoji: '🧹',
    category: 'coupon',
    isCoupon: true,
    description: 'ล้างจาน กวาดบ้าน หรือช่วยถือของ จัดให้หมด!',
    accent: '#14B8A6',
  },
  {
    id: 'coupon_movie',
    name: 'คูปองดูหนังด้วยกัน',
    emoji: '🎬',
    category: 'coupon',
    isCoupon: true,
    description: 'เลือกเรื่องที่อยากดูแล้วมานั่งดูด้วยกันนะ',
    accent: '#A855F7',
  },
];

const GIFT_MAP = GIFT_CATALOG.reduce((acc, g) => {
  acc[g.id] = g;
  return acc;
}, {});

module.exports = {
  GIFT_CATALOG,
  GIFT_MAP,
};
