import { useCallback, useEffect, useState } from 'react';
import { fetchWeatherByCoordsSmart } from '../../utils/weatherClient';
import {
  HOUSE_CONFIG,
  resolveFestival,
  resolveTimeOfDay,
  resolveWeatherKind,
} from './houseTheme';

const WEATHER_CACHE_KEY = 'houseWeatherCache';
const PREFS_KEY = 'houseScenePrefs';
const WEATHER_TTL = 30 * 60 * 1000;

const DEFAULT_PREFS = { weather: 'auto', festival: 'auto', mode: HOUSE_CONFIG.sceneMode || '3d' };

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

/**
 * รวมบรรยากาศของฉากบ้าน: ช่วงเวลา + อากาศจริงที่ตำแหน่งบ้าน + เทศกาลตามวันที่
 * และค่าที่ผู้ใช้เลือกดูเอง (เก็บไว้ในเครื่อง)
 */
export default function useHouseAtmosphere() {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState(() => {
    const cached = readJson(WEATHER_CACHE_KEY);
    return cached?.data || null;
  });
  const [prefs, setPrefsState] = useState(() => ({ ...DEFAULT_PREFS, ...(readJson(PREFS_KEY) || {}) }));

  // อัปเดตช่วงเวลา/เทศกาลทุกนาที
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // ดึงอากาศจริง (แคช 30 นาที)
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const cached = readJson(WEATHER_CACHE_KEY);
      if (cached?.data && Date.now() - cached.at < WEATHER_TTL) {
        setWeather(cached.data);
        return;
      }
      const { lat, lon } = HOUSE_CONFIG.location || {};
      if (lat === undefined || lon === undefined) return;
      try {
        const data = await fetchWeatherByCoordsSmart(lat, lon);
        if (cancelled || !data) return;
        setWeather(data);
        localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
      } catch (err) {
        console.warn('ดึงสภาพอากาศของบ้านไม่สำเร็จ:', err.message);
      }
    };
    load();
    const timer = setInterval(load, WEATHER_TTL);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const setPrefs = useCallback((patch) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const autoWeatherKind = resolveWeatherKind(weather);
  const autoFestival = resolveFestival(now);

  return {
    timeOfDay: resolveTimeOfDay(now),
    weather,
    weatherKind: prefs.weather === 'auto' ? autoWeatherKind : prefs.weather,
    autoWeatherKind,
    festival: prefs.festival === 'auto' ? autoFestival : prefs.festival === 'none' ? null : prefs.festival,
    autoFestival,
    prefs,
    setPrefs,
  };
}

export function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    const gl = window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl'));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}
