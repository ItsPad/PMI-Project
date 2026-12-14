export const getPressureAssessment = (sys, dia) => {
  if (!sys || !dia) return '';
  if (sys < 90 || dia < 60) return 'ความดันต่ำ';
  if (sys > 140 || dia > 90) return 'ความดันสูง';
  if (sys >= 130 || dia >= 85) return 'ค่อนข้างสูง';
  if (sys >= 120 && dia >= 80) return 'ปกติ-สูง';
  return 'ปกติ';
};

export const getAssessmentMeta = (assessment) => {
  switch (assessment) {
    case 'ความดันสูง':
      return {
        label: 'ความดันสูง (พักผ่อนเยอะๆ น้า)',
        shortLabel: 'ความดันสูง',
        textClass: 'text-rose-600',
        bgClass: 'bg-rose-100',
        borderClass: 'border-rose-200',
        icon: '🚨',
      };
    case 'ค่อนข้างสูง':
      return {
        label: 'ค่อนข้างสูง (ลดเค็มพักผ่อนหน่อยน้า)',
        shortLabel: 'ค่อนข้างสูง',
        textClass: 'text-amber-600',
        bgClass: 'bg-amber-100',
        borderClass: 'border-amber-200',
        icon: '⚠️',
      };
    case 'ปกติ-สูง':
      return {
        label: 'ปกติ-สูง (ดูแลตัวเองต่อเนื่องจ้า)',
        shortLabel: 'ปกติ-สูง',
        textClass: 'text-yellow-700',
        bgClass: 'bg-yellow-100',
        borderClass: 'border-yellow-200',
        icon: '🌤️',
      };
    case 'ความดันต่ำ':
      return {
        label: 'ความดันค่อนข้างต่ำ (ดื่มน้ำพักผ่อนน้า)',
        shortLabel: 'ความดันต่ำ',
        textClass: 'text-sky-600',
        bgClass: 'bg-sky-100',
        borderClass: 'border-sky-200',
        icon: '❄️',
      };
    default:
      return {
        label: 'ปกติดีเยี่ยม เก่งมาก!',
        shortLabel: 'ปกติ',
        textClass: 'text-emerald-600',
        bgClass: 'bg-emerald-100',
        borderClass: 'border-emerald-200',
        icon: '🌟',
      };
  }
};

export const safeSplitDateTime = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') {
    return { datePart: 'ไม่ทราบวัน', timePart: '--:--' };
  }
  const parts = dateStr.trim().split(/\s+/);
  return {
    datePart: parts[0] || 'ไม่ทราบวัน',
    timePart: parts[1] ? parts[1].slice(0, 5) : '--:--',
  };
};

export const FEELING_OPTIONS = [
  { value: 'สดชื่น', emoji: '🥰', label: 'สดชื่น' },
  { value: 'ปกติ', emoji: '🙂', label: 'ปกติดี' },
  { value: 'ปวดหัว', emoji: '🤕', label: 'ปวดหัว/มึน' },
  { value: 'อ่อนเพลีย', emoji: '🫠', label: 'อ่อนเพลีย' },
];

export const REACTION_OPTIONS = [
  { type: 'love', emoji: '❤️', label: 'เป็นห่วงนะ' },
  { type: 'clap', emoji: '👏', label: 'เก่งมาก!' },
  { type: 'water', emoji: '💧', label: 'ดื่มน้ำเยอะๆ' },
  { type: 'hug', emoji: '🫂', label: 'กอดๆ น้า' },
];
