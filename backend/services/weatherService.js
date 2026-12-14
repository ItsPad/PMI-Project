// บริการดึงสภาพอากาศ + ค่าฝุ่น PM2.5 + ชื่อสถานที่ภาษาไทย
// ออกแบบให้ทนทานสูง (Multi-layer Fallback):
// 1. Open-Meteo Forecast + Air Quality (พร้อม retry & User-Agent)
// 2. Fallback ไปยัง MET Norway (api.met.no) อัตโนมัติหาก Open-Meteo ติด Rate Limit (เช่น บน Render Shared IP)

const weatherCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000; // แคชพิกัดใกล้เคียง 10 นาที

const DEFAULT_HEADERS = {
  'User-Agent': 'PMI-FamilyHub/1.0 (https://pmi-project.onrender.com)',
  Accept: 'application/json',
};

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

function describeMetSymbol(symbolCode = '') {
  const s = String(symbolCode).toLowerCase();
  if (s.includes('thunder')) return { text: 'ฝนฟ้าคะนอง (ระวังฟ้าร้องนะ)', emoji: '⛈️', code: 95 };
  if (s.includes('heavyrain') || s.includes('rain')) return { text: 'ฝนตก (อย่าลืมพกร่มน้า)', emoji: '🌧️', code: 63 };
  if (s.includes('lightrain') || s.includes('drizzle')) return { text: 'ฝนปรอยๆ', emoji: '🌦️', code: 53 };
  if (s.includes('fog')) return { text: 'มีหมอก', emoji: '🌫️', code: 45 };
  if (s.includes('cloudy') && !s.includes('partly')) return { text: 'มีเมฆมาก', emoji: '☁️', code: 3 };
  if (s.includes('partlycloudy') || s.includes('fair')) return { text: 'มีเมฆบางส่วน', emoji: '⛅', code: 2 };
  if (s.includes('clearsky')) return { text: 'ท้องฟ้าแจ่มใส', emoji: '☀️', code: 0 };
  return { text: 'อากาศทั่วไป', emoji: '🌤️', code: 1 };
}

async function fetchJsonWithRetry(url, timeoutMs = 8000, retries = 1) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: DEFAULT_HEADERS,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) {
        return await res.json();
      }
      const errBody = await res.text().catch(() => '');
      lastErr = new Error(`HTTP ${res.status}: ${errBody.slice(0, 140)}`);
      // ถ้าโดน 400 ไม่ต้อง retry แต่ถ้า 429/5xx ลองใหม่หลังรอสั้นๆ
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        break;
      }
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  throw lastErr || new Error('Fetch failed');
}

// Fallback สภาพอากาศจาก MET Norway (ฟรี เสถียร ไม่บล็อก Render Shared IP)
async function fetchWeatherFromMetNorway(latFixed, lonFixed) {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${latFixed}&lon=${lonFixed}`;
  const json = await fetchJsonWithRetry(url, 8000, 0);
  const firstEntry = json?.properties?.timeseries?.[0];
  const details = firstEntry?.data?.instant?.details || {};
  const symbol =
    firstEntry?.data?.next_1_hours?.summary?.symbol_code ||
    firstEntry?.data?.next_6_hours?.summary?.symbol_code ||
    '';

  const desc = describeMetSymbol(symbol);
  const temp = details.air_temperature !== undefined ? Math.round(details.air_temperature) : null;
  return {
    temperature: temp,
    feelsLike: temp,
    humidity: details.relative_humidity !== undefined ? Math.round(details.relative_humidity) : null,
    windSpeed: details.wind_speed !== undefined ? Math.round(details.wind_speed * 3.6) : null, // m/s -> km/h
    weatherCode: desc.code,
    weatherText: desc.text,
    weatherEmoji: desc.emoji,
    provider: 'met_norway',
  };
}

// ดึงสภาพอากาศหลักจาก Open-Meteo พร้อม Fallback ไป MET Norway
async function fetchWeatherCore(latFixed, lonFixed) {
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latFixed}&longitude=${lonFixed}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=Asia%2FBangkok`;
  try {
    const weatherJson = await fetchJsonWithRetry(weatherUrl, 7000, 1);
    const currentW = weatherJson.current || {};
    const temp = currentW.temperature_2m !== undefined ? Math.round(currentW.temperature_2m) : null;
    const desc = describeWeatherCode(currentW.weather_code);
    return {
      temperature: temp,
      feelsLike:
        currentW.apparent_temperature !== undefined
          ? Math.round(currentW.apparent_temperature)
          : temp,
      humidity:
        currentW.relative_humidity_2m !== undefined
          ? Math.round(currentW.relative_humidity_2m)
          : null,
      windSpeed:
        currentW.wind_speed_10m !== undefined ? Math.round(currentW.wind_speed_10m) : null,
      weatherCode: currentW.weather_code ?? 0,
      weatherText: desc.text,
      weatherEmoji: desc.emoji,
      provider: 'open_meteo',
    };
  } catch (openMeteoErr) {
    console.warn(`⚠️ Open-Meteo forecast ไม่สำเร็จ (${openMeteoErr.message}) — สลับใช้ MET Norway fallback`);
    return fetchWeatherFromMetNorway(latFixed, lonFixed);
  }
}

// ดึงค่าฝุ่น PM2.5 จาก Open-Meteo Air Quality
async function fetchAirQualityCore(latFixed, lonFixed) {
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latFixed}&longitude=${lonFixed}&current=pm2_5,pm10,us_aqi&timezone=Asia%2FBangkok`;
  try {
    const airJson = await fetchJsonWithRetry(airUrl, 7000, 1);
    const currentA = airJson?.current || {};
    return {
      pm25:
        currentA.pm2_5 !== undefined && currentA.pm2_5 !== null
          ? Math.round(Number(currentA.pm2_5) * 10) / 10
          : null,
      pm10:
        currentA.pm10 !== undefined && currentA.pm10 !== null
          ? Math.round(Number(currentA.pm10) * 10) / 10
          : null,
      usAqi:
        currentA.us_aqi !== undefined && currentA.us_aqi !== null
          ? Math.round(currentA.us_aqi)
          : null,
    };
  } catch (airErr) {
    console.warn(`⚠️ ดึงค่าฝุ่น PM2.5 ไม่สำเร็จ (${airErr.message})`);
    return { pm25: null, pm10: null, usAqi: null };
  }
}

async function reverseGeocodeThai(latFixed, lonFixed) {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      latFixed
    )}&longitude=${encodeURIComponent(lonFixed)}&localityLanguage=th`;
    const data = await fetchJsonWithRetry(url, 5000, 0);
    const parts = [data.locality || data.city, data.principalSubdivision]
      .map((s) => (s || '').trim())
      .filter(Boolean);
    const unique = Array.from(new Set(parts));
    if (unique.length > 0) {
      return unique.join(', ');
    }
  } catch {
    // fallback ด้านล่าง
  }
  return `พิกัด ${latFixed}, ${lonFixed}`;
}

async function getWeatherAndAirByCoords(lat, lon, overridePlaceName = '') {
  const numLat = Number(lat);
  const numLon = Number(lon);
  if (
    !Number.isFinite(numLat) ||
    !Number.isFinite(numLon) ||
    Math.abs(numLat) > 90 ||
    Math.abs(numLon) > 180
  ) {
    const err = new Error('พิกัดตำแหน่งไม่ถูกต้อง');
    err.isClientError = true;
    throw err;
  }

  // ปัดทศนิยม 4 ตำแหน่ง (~11 เมตร) เพื่อป้องกัน URL ยาวเกินจำเป็นและลดปัญหากับ API ภายนอก
  const latFixed = Number(numLat.toFixed(4));
  const lonFixed = Number(numLon.toFixed(4));

  const cacheKey = `${numLat.toFixed(2)},${numLon.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return overridePlaceName
      ? { ...cached.data, locationName: overridePlaceName }
      : cached.data;
  }

  const [weatherPart, airPart, placeName] = await Promise.all([
    fetchWeatherCore(latFixed, lonFixed).catch((err) => {
      console.error('❌ ทั้ง Open-Meteo และ MET Norway ล้มเหลว:', err.message);
      return null;
    }),
    fetchAirQualityCore(latFixed, lonFixed),
    overridePlaceName ? Promise.resolve(overridePlaceName) : reverseGeocodeThai(latFixed, lonFixed),
  ]);

  if (!weatherPart && airPart.pm25 === null) {
    throw new Error('บริการข้อมูลสภาพอากาศภายนอกขัดข้องชั่วคราว');
  }

  const pm25Meta = assessThaiPM25(airPart.pm25);

  const snapshot = {
    locationName: placeName,
    latitude: latFixed,
    longitude: lonFixed,
    temperature: weatherPart?.temperature ?? null,
    feelsLike: weatherPart?.feelsLike ?? null,
    humidity: weatherPart?.humidity ?? null,
    windSpeed: weatherPart?.windSpeed ?? null,
    weatherCode: weatherPart?.weatherCode ?? 0,
    weatherText: weatherPart?.weatherText || 'สภาพอากาศปัจจุบัน',
    weatherEmoji: weatherPart?.weatherEmoji || '🌤️',
    pm25: airPart.pm25,
    pm10: airPart.pm10,
    usAqi: airPart.usAqi,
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

async function getWeatherByPlaceQuery(query) {
  const q = String(query || '').trim();
  if (!q) {
    const err = new Error('กรุณาพิมพ์ชื่อจังหวัดหรือเขตที่ต้องการค้นหา');
    err.isClientError = true;
    throw err;
  }

  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    q
  )}&count=1&language=th&format=json`;
  const geoJson = await fetchJsonWithRetry(geoUrl, 6000, 1);
  const first = geoJson?.results?.[0];
  if (!first) {
    const err = new Error(`ไม่พบสถานที่ชื่อ "${q}" ลองพิมพ์ชื่อจังหวัดหรืออำเภออีกครั้งน้า`);
    err.isClientError = true;
    throw err;
  }

  const placeLabel = [first.name, first.admin1].filter(Boolean).join(', ');
  return getWeatherAndAirByCoords(first.latitude, first.longitude, placeLabel);
}

function sanitizeWeatherSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const pm25 = raw.pm25 !== null && raw.pm25 !== undefined ? Number(raw.pm25) : null;
  const pm25Meta = assessThaiPM25(pm25);
  return {
    locationName: String(raw.locationName || 'ตำแหน่งปัจจุบัน').slice(0, 100),
    temperature:
      raw.temperature !== null && raw.temperature !== undefined ? Number(raw.temperature) : null,
    feelsLike:
      raw.feelsLike !== null && raw.feelsLike !== undefined ? Number(raw.feelsLike) : null,
    humidity: raw.humidity !== null && raw.humidity !== undefined ? Number(raw.humidity) : null,
    weatherText: String(raw.weatherText || 'อากาศทั่วไป').slice(0, 60),
    weatherEmoji: String(raw.weatherEmoji || '🌤️').slice(0, 8),
    pm25: Number.isFinite(pm25) ? pm25 : null,
    pm10:
      raw.pm10 !== null && raw.pm10 !== undefined && Number.isFinite(Number(raw.pm10))
        ? Number(raw.pm10)
        : null,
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
