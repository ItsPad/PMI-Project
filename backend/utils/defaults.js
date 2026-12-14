const DEFAULT_PROFILES = [
  {
    id: 'Nuch',
    displayName: 'คุณนุช',
    emoji: '👩🏻‍🦳',
    role: 'นางเอกของบ้าน',
    isAdmin: false,
    order: 1,
    avatar: {
      skinColor: '#FFE0C4',
      hairStyle: 'bun',
      hairColor: '#CBD5E1',
      outfit: 'sweater',
      outfitColor: '#F43F5E',
      eyewear: 'round',
      headwear: 'flower',
      bgColor: '#FCE7F3',
      frame: 'hearts',
    },
  },
  {
    id: 'Manun',
    displayName: 'คุณมนูญ',
    emoji: '👨🏻‍🦳',
    role: 'พระเอกของบ้าน',
    isAdmin: false,
    order: 2,
    avatar: {
      skinColor: '#F7CCA6',
      hairStyle: 'parted',
      hairColor: '#CBD5E1',
      outfit: 'collar',
      outfitColor: '#3B82F6',
      eyewear: 'square',
      headwear: 'none',
      bgColor: '#DBEAFE',
      frame: 'dots',
    },
  },
  {
    id: 'Pong',
    displayName: 'คุณป้อง',
    emoji: '👨🏻',
    role: 'สมาชิกครอบครัว',
    isAdmin: false,
    order: 3,
    avatar: {
      skinColor: '#F7CCA6',
      hairStyle: 'short',
      hairColor: '#2D2424',
      outfit: 'tshirt',
      outfitColor: '#10B981',
      eyewear: 'none',
      headwear: 'cap',
      bgColor: '#D1FAE5',
      frame: 'none',
    },
  },
  {
    id: 'Pad',
    displayName: 'คุณปัด',
    emoji: '🧑🏻',
    role: 'คนทำแอปสุดเก่ง',
    isAdmin: true,
    order: 4,
    avatar: {
      skinColor: '#FFE0C4',
      hairStyle: 'spiky',
      hairColor: '#2D2424',
      outfit: 'overalls',
      outfitColor: '#8B5CF6',
      eyewear: 'round',
      headwear: 'beanie',
      bgColor: '#EDE9FE',
      frame: 'dots',
    },
  },
];

const DEFAULT_PROFILE_MAP = DEFAULT_PROFILES.reduce((acc, p) => {
  acc[p.id] = p;
  return acc;
}, {});

const VALID_USER_IDS = DEFAULT_PROFILES.map((p) => p.id);

module.exports = {
  DEFAULT_PROFILES,
  DEFAULT_PROFILE_MAP,
  VALID_USER_IDS,
};
