const THAI_TIMEZONE = 'Asia/Bangkok';

const PRESSURE_COLORS = {
  'ความดันสูง': 15158332, // แดง
  'ค่อนข้างสูง': 15105570, // ส้ม
  'ปกติ-สูง': 15844367, // เหลือง
  'ปกติ': 3066993, // เขียว
  'ความดันต่ำ': 3447003, // ฟ้า
};

const getPressureAssessment = (sys, dia) => {
  if (!sys || !dia) return '';
  if (sys < 90 || dia < 60) return 'ความดันต่ำ';
  if (sys > 140 || dia > 90) return 'ความดันสูง';
  if (sys >= 130 || dia >= 85) return 'ค่อนข้างสูง';
  if (sys >= 120 || dia >= 80) return 'ปกติ-สูง';
  return 'ปกติ';
};

const isUrgentReading = (sys, dia, feeling) => {
  const assessment = getPressureAssessment(sys, dia);
  const urgentPressure = assessment === 'ความดันสูง' || assessment === 'ความดันต่ำ';
  const urgentFeeling = feeling === 'ปวดหัว' || feeling === 'อ่อนเพลีย';
  return {
    isUrgent: urgentPressure || urgentFeeling,
    urgentPressure,
    urgentFeeling,
    assessment,
  };
};

const formatThaiDateTime = (dateInput) => {
  if (!dateInput) return 'ไม่ทราบเวลา';
  const date = typeof dateInput.toDate === 'function' ? dateInput.toDate() : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'ไม่ทราบเวลา';

  const datePart = new Intl.DateTimeFormat('th-TH', {
    timeZone: THAI_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('th-TH', {
    timeZone: THAI_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${datePart} ${timePart}`;
};

// คืนค่า YYYY-MM-DD ตามเวลาประเทศไทย
const getThaiDateKey = (dateInput = new Date()) => {
  const date = typeof dateInput.toDate === 'function' ? dateInput.toDate() : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: THAI_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
};

// คืนค่า { dateKey, timeHHMM, dayOfWeek } ตามเวลาประเทศไทย (0=อาทิตย์ ... 6=เสาร์)
const getThaiNowInfo = (now = new Date()) => {
  const dateKey = getThaiDateKey(now);
  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: THAI_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const hh = timeParts.find((p) => p.type === 'hour')?.value || '00';
  const mm = timeParts.find((p) => p.type === 'minute')?.value || '00';

  const weekdayStr = new Intl.DateTimeFormat('en-US', {
    timeZone: THAI_TIMEZONE,
    weekday: 'short',
  }).format(now);
  const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  return {
    dateKey,
    timeHHMM: `${hh}:${mm}`,
    totalMinutes: parseInt(hh, 10) * 60 + parseInt(mm, 10),
    dayOfWeek: dayMap[weekdayStr] ?? 0,
  };
};

// คำนวณ Streak (จำนวนวันที่บันทึกต่อเนื่องนับจากวันนี้หรือเมื่อวาน)
const calculateStreak = (timestamps) => {
  if (!Array.isArray(timestamps) || timestamps.length === 0) return 0;

  const uniqueDays = Array.from(
    new Set(timestamps.map((ts) => getThaiDateKey(ts)).filter(Boolean))
  ).sort((a, b) => (a < b ? 1 : -1)); // ล่าสุดก่อน

  if (uniqueDays.length === 0) return 0;

  const todayKey = getThaiDateKey(new Date());
  const yesterdayDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const yesterdayKey = getThaiDateKey(yesterdayDate);

  // ถ้าล่าสุดไม่ใช่วันนี้หรือเมื่อวาน streak = 0
  if (uniqueDays[0] !== todayKey && uniqueDays[0] !== yesterdayKey) {
    return 0;
  }

  let streak = 1;
  let current = new Date(`${uniqueDays[0]}T12:00:00+07:00`);

  for (let i = 1; i < uniqueDays.length; i++) {
    const expectedPrev = new Date(current.getTime() - 24 * 60 * 60 * 1000);
    const expectedKey = getThaiDateKey(expectedPrev);
    if (uniqueDays[i] === expectedKey) {
      streak++;
      current = expectedPrev;
    } else {
      break;
    }
  }

  return streak;
};

module.exports = {
  THAI_TIMEZONE,
  PRESSURE_COLORS,
  getPressureAssessment,
  isUrgentReading,
  formatThaiDateTime,
  getThaiDateKey,
  getThaiNowInfo,
  calculateStreak,
};
