import React, { useState, useEffect, useCallback } from 'react';
import { getCurrentCoords } from '../utils/geolocation';
import {
  fetchWeatherByCoordsSmart,
  fetchWeatherByPlaceSmart,
} from '../utils/weatherClient';

const PM25_STYLES = {
  excellent: {
    bg: 'bg-sky-50 border-sky-200',
    badge: 'bg-sky-500 text-white',
    text: 'text-sky-900',
  },
  good: {
    bg: 'bg-emerald-50 border-emerald-200',
    badge: 'bg-emerald-500 text-white',
    text: 'text-emerald-900',
  },
  moderate: {
    bg: 'bg-amber-50 border-amber-300',
    badge: 'bg-amber-500 text-white',
    text: 'text-amber-900',
  },
  unhealthy_sensitive: {
    bg: 'bg-orange-50 border-orange-300',
    badge: 'bg-orange-500 text-white',
    text: 'text-orange-900',
  },
  unhealthy: {
    bg: 'bg-rose-50 border-rose-300',
    badge: 'bg-rose-600 text-white',
    text: 'text-rose-900',
  },
  unknown: {
    bg: 'bg-gray-50 border-gray-200',
    badge: 'bg-gray-500 text-white',
    text: 'text-gray-800',
  },
};

const QUICK_PLACES = ['กรุงเทพมหานคร', 'นนทบุรี', 'ปทุมธานี', 'สมุทรปราการ', 'เชียงใหม่', 'ชลบุรี'];

/**
 * การ์ดแสดงสภาพอากาศและค่าฝุ่น PM2.5 แบบตัวใหญ่ สีชัดเจน เข้าใจง่ายสำหรับผู้สูงอายุ
 */
export function WeatherCard({ weather, compact = false }) {
  if (!weather) return null;
  const style = PM25_STYLES[weather.pm25Level] || PM25_STYLES.unknown;

  return (
    <div className={`rounded-2xl border-2 p-3.5 ${style.bg} ${style.text} text-left space-y-2 shadow-2xs`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold opacity-75">📍 พื้นที่ตอนนี้</div>
          <div className="text-base font-extrabold truncate">{weather.locationName}</div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-black leading-none">
            {weather.weatherEmoji}{' '}
            {weather.temperature !== null && weather.temperature !== undefined
              ? `${weather.temperature}°C`
              : ''}
          </div>
          <div className="text-xs font-bold mt-1">{weather.weatherText}</div>
        </div>
      </div>

      {/* แถบค่าฝุ่น PM2.5 สีชัดตามระดับความอันตราย */}
      <div className="bg-white/85 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xl">😷</span>
          <div>
            <div className="text-xs font-bold text-gray-500">ค่าฝุ่น PM2.5</div>
            <div className="text-base font-black text-gray-800">
              {weather.pm25 !== null && weather.pm25 !== undefined
                ? `${weather.pm25} µg/m³`
                : 'ไม่มีข้อมูล'}
            </div>
          </div>
        </div>

        <span className={`px-3 py-1 rounded-full text-xs sm:text-sm font-extrabold ${style.badge}`}>
          {weather.pm25Label || 'ทั่วไป'}
        </span>
      </div>

      {!compact && weather.pm25Advice && (
        <div className="text-xs sm:text-sm font-bold leading-snug pt-0.5">
          💚 {weather.pm25Advice}
        </div>
      )}
    </div>
  );
}

/**
 * หน้าต่างดึงและส่งค่าฝุ่น PM2.5 & สภาพอากาศตรงที่อยู่ปัจจุบัน (รองรับทั้ง GPS 1 แตะ และพิมพ์ชื่อจังหวัด/เขต)
 */
export function WeatherShareModal({
  isOpen,
  onClose,
  mode = 'chat', // 'chat' | 'pick'
  onConfirmWeather,
}) {
  const [weather, setWeather] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [placeQuery, setPlaceQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchByGps = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const { lat, lon } = await getCurrentCoords();
      const data = await fetchWeatherByCoordsSmart(lat, lon);
      setWeather(data);
    } catch (err) {
      setError(err.message || 'ดึงตำแหน่ง GPS ไม่สำเร็จ ลองกดเลือกชื่อจังหวัดด้านล่างแทนได้จ้า');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setNoteText('');
      fetchByGps();
    }
  }, [isOpen, fetchByGps]);

  const handleSearchPlace = async (queryOverride = null) => {
    const q = (queryOverride ?? placeQuery).trim();
    if (!q) return;
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchWeatherByPlaceSmart(q);
      setWeather(data);
    } catch (err) {
      setError(err.message || 'ไม่พบสถานที่นี้');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 font-Kanit">
      <div className="bg-white rounded-t-[2.2rem] sm:rounded-[2.2rem] max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-extrabold text-gray-800 flex items-center gap-2">
              <span>🌤️</span> ค่าฝุ่น PM2.5 & สภาพอากาศตรงนี้
            </h3>
            <p className="text-xs text-emerald-700 font-bold">
              ส่งให้คนในบ้านรู้ว่าตรงที่คุณอยู่อากาศและฝุ่นเป็นยังไง
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-rose-100 text-gray-600 font-bold"
          >
            ✕
          </button>
        </div>

        {/* ปุ่มดึงจาก GPS ปัจจุบัน 1 แตะ */}
        <button
          type="button"
          disabled={isLoading}
          onClick={fetchByGps}
          className="w-full py-3.5 px-4 rounded-2xl bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm active:scale-98"
        >
          <span className="text-xl">📍</span>
          <span>{isLoading ? 'กำลังเช็กอากาศและค่าฝุ่น...' : 'ดึงอากาศตรงที่ฉันอยู่ตอนนี้ (GPS)'}</span>
        </button>

        {/* ช่องค้นหาชื่อเขต/อำเภอ/จังหวัด กรณีไม่เปิด GPS */}
        <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2.5">
          <div className="text-xs font-bold text-gray-600">
            หรือเลือก/พิมพ์ชื่อเขต อำเภอ จังหวัด:
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchPlace();
                }
              }}
              placeholder="เช่น ลาดพร้าว, เชียงใหม่, บางแสน..."
              className="flex-1 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={isLoading || !placeQuery.trim()}
              onClick={() => handleSearchPlace()}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 disabled:bg-gray-200 text-white text-sm font-extrabold"
            >
              ค้นหา
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PLACES.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => {
                  setPlaceQuery(city);
                  handleSearchPlace(city);
                }}
                className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-emerald-300 text-xs font-bold text-gray-700"
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-bold">
            ℹ️ {error}
          </div>
        )}

        {/* แสดงผลการ์ดสภาพอากาศและฝุ่นที่ดึงมาได้ */}
        {weather && (
          <div className="space-y-3">
            <WeatherCard weather={weather} />

            {mode === 'chat' && (
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">
                  💬 พิมพ์ข้อความแนบเพิ่มเติม (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="เช่น ตรงนี้ฝุ่นเยอะ ออกไปไหนใส่แมสก์ด้วยนะจ๊ะ"
                  className="w-full p-3 bg-gray-50 border-2 border-gray-200 rounded-2xl text-sm focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onConfirmWeather?.(weather, noteText.trim());
                onClose();
              }}
              className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-lg shadow-md shadow-emerald-200 active:scale-98"
            >
              {mode === 'chat'
                ? 'ส่งสภาพอากาศ & ค่าฝุ่นเข้าห้องคุย ➤'
                : '✅ แนบข้อมูลอากาศ & ฝุ่นนี้กับเช็คอิน'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
