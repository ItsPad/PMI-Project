import { api } from '../services/api';

function assessThaiPM25Browser(pm25) {
  if (pm25 === null || pm25 === undefined || Number.isNaN(Number(pm25))) {
    return {
      level: 'unknown',
      label: 'ไม่มีข้อมูลฝุ่น',
      emoji: '🌫️',
      advice: 'ดูแลสุขภาพด้วยนะจ๊ะ',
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
      discordColor: 15105570,
      isHigh: true,
    };
  }
  return {
    level: 'unhealthy',
    label: 'ฝุ่นหนาอันตราย!',
    emoji: '🟥',
    advice: 'ฝุ่นสูงมาก! งดออกกลางแจ้ง ปิดหน้าต่าง และเปิดเครื่องฟอกอากาศนะ 🚨😷',
    discordColor: 15158332,
    isHigh: true,
  };
}

function describeWeatherCodeBrowser(code) {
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

async function fetchDirectFromBrowser(lat, lon, overridePlaceName = '') {
  const latFixed = Number(Number(lat).toFixed(4));
  const lonFixed = Number(Number(lon).toFixed(4));

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latFixed}&longitude=${lonFixed}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=Asia%2FBangkok`;
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latFixed}&longitude=${lonFixed}&current=pm2_5,pm10,us_aqi&timezone=Asia%2FBangkok`;
  const geoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latFixed}&longitude=${lonFixed}&localityLanguage=th`;

  const [wRes, aRes, gRes] = await Promise.all([
    fetch(weatherUrl).catch(() => null),
    fetch(airUrl).catch(() => null),
    overridePlaceName ? Promise.resolve(null) : fetch(geoUrl).catch(() => null),
  ]);

  if (!wRes || !wRes.ok) {
    throw new Error('ไม่สามารถดึงข้อมูลสภาพอากาศได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้งน้า');
  }

  const wJson = await wRes.json();
  const aJson = aRes && aRes.ok ? await aRes.json() : null;
  const gJson = gRes && gRes.ok ? await gRes.json() : null;

  let locationName = overridePlaceName;
  if (!locationName && gJson) {
    const parts = [gJson.locality || gJson.city, gJson.principalSubdivision]
      .map((s) => (s || '').trim())
      .filter(Boolean);
    locationName = Array.from(new Set(parts)).join(', ');
  }
  if (!locationName) {
    locationName = `พิกัด ${latFixed}, ${lonFixed}`;
  }

  const cw = wJson.current || {};
  const ca = aJson?.current || {};
  const temp = cw.temperature_2m !== undefined ? Math.round(cw.temperature_2m) : null;
  const pm25 =
    ca.pm2_5 !== undefined && ca.pm2_5 !== null ? Math.round(Number(ca.pm2_5) * 10) / 10 : null;

  const wDesc = describeWeatherCodeBrowser(cw.weather_code);
  const pmMeta = assessThaiPM25Browser(pm25);

  return {
    locationName,
    latitude: latFixed,
    longitude: lonFixed,
    temperature: temp,
    feelsLike: cw.apparent_temperature !== undefined ? Math.round(cw.apparent_temperature) : temp,
    humidity: cw.relative_humidity_2m !== undefined ? Math.round(cw.relative_humidity_2m) : null,
    windSpeed: cw.wind_speed_10m !== undefined ? Math.round(cw.wind_speed_10m) : null,
    weatherCode: cw.weather_code ?? 0,
    weatherText: wDesc.text,
    weatherEmoji: wDesc.emoji,
    pm25,
    pm10: ca.pm10 !== undefined && ca.pm10 !== null ? Math.round(Number(ca.pm10) * 10) / 10 : null,
    usAqi: ca.us_aqi !== undefined && ca.us_aqi !== null ? Math.round(ca.us_aqi) : null,
    pm25Level: pmMeta.level,
    pm25Label: pmMeta.label,
    pm25Emoji: pmMeta.emoji,
    pm25Advice: pmMeta.advice,
    pm25IsHigh: pmMeta.isHigh,
    discordColor: pmMeta.discordColor,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * ดึงอากาศ + ค่าฝุ่น PM2.5 แบบฉลาด:
 * ลองเรียกผ่าน Backend ก่อน -> หากเซิร์ฟเวอร์ติด Rate Limit (เช่น บน Render) จะดึงตรงจากเบราว์เซอร์ให้อัตโนมัติทันที!
 */
export async function fetchWeatherByCoordsSmart(lat, lon) {
  try {
    const data = await api.getWeatherCurrent(lat, lon);
    // หาก Backend ได้อากาศจาก MET fallback แต่ไม่ได้ฝุ่น PM2.5 ลองเติมค่าฝุ่นจากเบราว์เซอร์ให้ครบ
    if (data && data.pm25 === null) {
      const browserCopy = await fetchDirectFromBrowser(lat, lon, data.locationName).catch(() => null);
      if (browserCopy && browserCopy.pm25 !== null) {
        return {
          ...data,
          pm25: browserCopy.pm25,
          pm10: browserCopy.pm10,
          pm25Level: browserCopy.pm25Level,
          pm25Label: browserCopy.pm25Label,
          pm25Emoji: browserCopy.pm25Emoji,
          pm25Advice: browserCopy.pm25Advice,
          pm25IsHigh: browserCopy.pm25IsHigh,
          discordColor: browserCopy.discordColor,
        };
      }
    }
    return data;
  } catch (backendErr) {
    console.warn('Backend weather failed, falling back to direct browser fetch:', backendErr.message);
    return fetchDirectFromBrowser(lat, lon);
  }
}

export async function fetchWeatherByPlaceSmart(query) {
  const q = String(query || '').trim();
  if (!q) throw new Error('กรุณาพิมพ์ชื่อจังหวัดหรือเขตที่ต้องการค้นหา');

  try {
    return await api.searchWeatherByPlace(q);
  } catch (backendErr) {
    console.warn('Backend place search failed, falling back to direct browser geocoding:', backendErr.message);
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q
      )}&count=1&language=th&format=json`
    );
    if (!geoRes.ok) throw new Error('ค้นหาสถานที่นี้ไม่สำเร็จ');
    const geoJson = await geoRes.json();
    const first = geoJson?.results?.[0];
    if (!first) {
      throw new Error(`ไม่พบสถานที่ชื่อ "${q}" ลองพิมพ์ชื่อจังหวัดหรืออำเภออีกครั้งน้า`);
    }
    const label = [first.name, first.admin1].filter(Boolean).join(', ');
    return fetchDirectFromBrowser(first.latitude, first.longitude, label);
  }
}
