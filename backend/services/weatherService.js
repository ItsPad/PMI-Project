// บริการดึงสภาพอากาศ + ค่าฝุ่น PM2.5 + ชื่อสถานที่ภาษาไทย (ใช้ Open-Meteo & BigDataCloud ฟรี ไม่ต้องใช้ API Key)

const weatherCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000; // แคชพิกัดใกล้เคียง 10 นาที

// เกณฑ์ค่าฝุ่น PM2.5 มาตรฐานประเทศไทย (µg/m³)
function assessThaiPM25(pm25) {
  if (pm25 === null || pm25 === undefined || Number.isNaN(Number(pm25))) {
    return {
      level: 'unknown',
      label: 'ไม่มีข้อมูลฝุ่น',
      emoji: '🌫️',
      advice: 'ดูแลสุขภาพด้วยนะจ๊ะ',
      colorHex: '#64748B',
      discordColor: 9807270,
      isHigh: false,
    };
  }

  const val = Number(pm25);
  if (val <= 15.0) {
    return {
      level: 'excellent',
      label: 'อากาศดีมาก',
      emoji: '🟦',
      advice: 'อากาศสะอาดสดชื่น สูดอากาศได้เต็มปอดเลย!',
      colorHex: '#0284C7',
      discordColor: 3447003,
      isHigh: false,
    };
  }
  if (val <= 25.0) {
    return {
      level: 'good',
      label: 'อากาศดี',
      emoji: '🟩',
      advice: 'อากาศดี ทำกิจกรรมนอกบ้านได้ตามปกติจ้า',
      colorHex: '#10B981',
      discordColor: 3066993,
      isHigh: false,
    };
  }
  if (val <= 37.5) {
    return {
      level: 'moderate',
      label: 'ฝุ่นปานกลาง',
      emoji: '🟨',
      advice: 'เริ่มมีฝุ่นเล็กน้อย ผู้สูงอายุไม่ควรอยู่กลางแจ้งนานเกินไปนะ',
      colorHex: '#D97706',
      discordColor: 15844367,
      isHigh: false,
    };
  }
  if (val <= 75.0) {
    return {
      level: 'unhealthy_sensitive',
      label: 'ฝุ่นเริ่มมีผลต่อสุขภาพ',
      emoji: '🟧',
      advice: 'ฝุ่นเยอะ! ออกข้างนอกอย่าลืมใส่หน้ากากกันฝุ่น PM2.5 นะจ๊ะ 😷',
      colorHex: '#EA580C',
      discordColor: 15105570,
      isHigh: true,
    };
  }
  return {
    level: 'unhealthy',
    label: 'ฝุ่นหนาอันตราย!',
    emoji: '🟥',
    advice: 'ฝุ่นสูงมาก! งดออกกลางแจ้ง ปิดหน้าต่าง และเปิดเครื่องฟอกอากาศนะ 🚨😷',
    colorHex: '#E11D48',
    discordColor: 15158332,
    isHigh: true,
  };
}

// แปลรหัสสภาพอากาศ WMO เป็นภาษาไทยที่เข้าใจง่าย
function describeWeatherCode(code) {
  const c = Number(code);
  if (c === 0) return { text: 'ท้องฟ้าแจ่มใส', emoji: '☀️' };
  if (c === 1 || c === 2) return { text: 'มีเมฆบางส่วน', emoji: '⛅' };
  if (c === 3) return { text: 'มีเมฆมาก', emoji: '☁️' };
  if (c === 45 || c === 48) return { text: 'มีหมอก', emoji: '🌫️' };
  if ([51, 53, 55, 56, 57].includes(c)) return { text: 'ฝนปรอยๆ', emoji: '🌦️' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(c)) {
    return { text: 'ฝนตก (อย่าลืมพกร่มน้า)', emoji: '🌧️' };
  }
  if ([95, 96, 99].includes(c)) {
    return { text: 'ฝนฟ้าคะนอง (ระวังฟ้าร้องนะ)', emoji: '⛈️' };
  }
  return { text: 'อากาศทั่วไป', emoji: '🌤️' };
}

// แปลงพิกัด lat/lon เป็นชื่อเขต/อำเภอ/จังหวัดภาษาไทย
async function reverseGeocodeThai(lat, lon) {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lon)}&localityLanguage=th`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      const parts = [data.locality || data.city, data.principalSubdivision]
        .map((s) => (s || '').trim())
        .filter(Boolean);
      const unique = Array.from(new Set(parts));
      if (unique.length > 0) {
        return unique.join(', ');
      }
    }
  } catch {
    // fallback ด้านล่าง
  }
  return `พิกัด ${Number(lat).toFixed(3)}, ${Number(lon).toFixed(3)}`;
}

async function getWeatherAndAirByCoords(lat, lon, overridePlaceName = '') {
  const numLat = Number(lat);
  const numLon = Number(lon);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLon) || Math.abs(numLat) > 90 || Math.abs(numLon) > 180) {
    throw new Error('พิกัดตำแหน่งไม่ถูกต้อง');
  }

  // ปัดทศนิยม 2 ตำแหน่ง (~1 กม.) สำหรับใช้เป็นคีย์แคช
  const cacheKey = `${numLat.toFixed(2)},${numLon.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return overridePlaceName
      ? { ...cached.data, locationName: overridePlaceName }
      : cached.data;
  }

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${numLat}&longitude=${numLon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=Asia%2FBangkok`;
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${numLat}&longitude=${numLon}&current=pm2_5,pm10,us_aqi&timezone=Asia%2FBangkok`;

  const [weatherRes, airRes, placeName] = await Promise.all([
    fetch(weatherUrl, { signal: AbortSignal.timeout(7000) }),
    fetch(airUrl, { signal: AbortSignal.timeout(7000) }).catch(() => null),
    overridePlaceName ? Promise.resolve(overridePlaceName) : reverseGeocodeThai(numLat, numLon),
  ]);

  if (!weatherRes || !weatherRes.ok) {
    throw new Error('ไม่สามารถดึงข้อมูลสภาพอากาศได้ในขณะนี้');
  }

  const weatherJson = await weatherRes.json();
  const airJson = airRes && airRes.ok ? await airRes.json() : null;

  const currentW = weatherJson.current || {};
  const currentA = airJson?.current || {};

  const temp = currentW.temperature_2m !== undefined ? Math.round(currentW.temperature_2m) : null;
  const feelsLike =
    currentW.apparent_temperature !== undefined ? Math.round(currentW.apparent_temperature) : temp;
  const humidity =
    currentW.relative_humidity_2m !== undefined ? Math.round(currentW.relative_humidity_2m) : null;
  const windSpeed =
    currentW.wind_speed_10m !== undefined ? Math.round(currentW.wind_speed_10m) : null;

  const pm25 =
    currentA.pm2_5 !== undefined && currentA.pm2_5 !== null
      ? Math.round(Number(currentA.pm2_5) * 10) / 10
      : null;
  const pm10 =
    currentA.pm10 !== undefined && currentA.pm10 !== null
      ? Math.round(Number(currentA.pm10) * 10) / 10
      : null;
  const usAqi =
    currentA.us_aqi !== undefined && currentA.us_aqi !== null ? Math.round(currentA.us_aqi) : null;

  const weatherDesc = describeWeatherCode(currentW.weather_code);
  const pm25Meta = assessThaiPM25(pm25);

  const snapshot = {
    locationName: placeName,
    latitude: numLat,
    longitude: numLon,
    temperature: temp,
    feelsLike,
    humidity,
    windSpeed,
    weatherCode: currentW.weather_code ?? 0,
    weatherText: weatherDesc.text,
    weatherEmoji: weatherDesc.emoji,
    pm25,
    pm10,
    usAqi,
    pm25Level: pm25Meta.level,
    pm25Label: pm25Meta.label,
    pm25Emoji: pm25Meta.emoji,
    pm25Advice: pm25Meta.advice,
    pm25IsHigh: pm25Meta.isHigh,
    discordColor: pm25Meta.discordColor,
    fetchedAt: new Date().toISOString(),
  };

  weatherCache.set(cacheKey, { cachedAt: Date.now(), data: snapshot });
  return snapshot;
}

// ค้นหาสภาพอากาศและค่าฝุ่นจากชื่อจังหวัด/อำเภอ/สถานที่ (กรณีอุปกรณ์ไม่มี GPS)
async function getWeatherByPlaceQuery(query) {
  const q = String(query || '').trim();
  if (!q) {
    throw new Error('กรุณาพิมพ์ชื่อจังหวัดหรือเขตที่ต้องการค้นหา');
  }

  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    q
  )}&count=1&language=th&format=json`;
  const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(6000) });
  if (!geoRes.ok) {
    throw new Error('ค้นหาสถานที่นี้ไม่สำเร็จ');
  }
  const geoJson = await geoRes.json();
  const first = geoJson?.results?.[0];
  if (!first) {
    throw new Error(`ไม่พบสถานที่ชื่อ "${q}" ลองพิมพ์ชื่อจังหวัดหรืออำเภออีกครั้งน้า`);
  }

  const placeLabel = [first.name, first.admin1].filter(Boolean).join(', ');
  return getWeatherAndAirByCoords(first.latitude, first.longitude, placeLabel);
}

// Sanitize ข้อมูลสภาพอากาศที่ส่งมาจาก Frontend ก่อนบันทึกลง DB
function sanitizeWeatherSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const pm25 = raw.pm25 !== null && raw.pm25 !== undefined ? Number(raw.pm25) : null;
  const pm25Meta = assessThaiPM25(pm25);
  return {
    locationName: String(raw.locationName || 'ตำแหน่งปัจจุบัน').slice(0, 100),
    temperature: raw.temperature !== null && raw.temperature !== undefined ? Number(raw.temperature) : null,
    feelsLike: raw.feelsLike !== null && raw.feelsLike !== undefined ? Number(raw.feelsLike) : null,
    humidity: raw.humidity !== null && raw.humidity !== undefined ? Number(raw.humidity) : null,
    weatherText: String(raw.weatherText || 'อากาศทั่วไป').slice(0, 60),
    weatherEmoji: String(raw.weatherEmoji || '🌤️').slice(0, 8),
    pm25: Number.isFinite(pm25) ? pm25 : null,
    pm10: raw.pm10 !== null && raw.pm10 !== undefined && Number.isFinite(Number(raw.pm10)) ? Number(raw.pm10) : null,
    pm25Level: pm25Meta.level,
    pm25Label: pm25Meta.label,
    pm25Emoji: pm25Meta.emoji,
    pm25Advice: pm25Meta.advice,
    pm25IsHigh: pm25Meta.isHigh,
    discordColor: pm25Meta.discordColor,
  };
}

function formatWeatherSummaryText(w) {
  if (!w) return '';
  const tempStr = w.temperature !== null ? `${w.temperature}°C` : '';
  const pmStr =
    w.pm25 !== null ? `ฝุ่น PM2.5: ${w.pm25} µg/m³ (${w.pm25Emoji} ${w.pm25Label})` : '';
  return [`📍 ${w.locationName}`, `${w.weatherEmoji} ${w.weatherText} ${tempStr}`.trim(), pmStr]
    .filter(Boolean)
    .join(' • ');
}

module.exports = {
  assessThaiPM25,
  describeWeatherCode,
  getWeatherAndAirByCoords,
  getWeatherByPlaceQuery,
  sanitizeWeatherSnapshot,
  formatWeatherSummaryText,
};
