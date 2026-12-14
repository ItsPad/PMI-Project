import React, { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { compressImageFile } from '../utils/imageCompressor';
import { WeatherCard, WeatherShareModal } from './WeatherCard';

const MOOD_EMOJIS = [
  { emoji: '😊', label: 'อารมณ์ดี' },
  { emoji: '🥰', label: 'มีความสุข' },
  { emoji: '🍲', label: 'กำลังกินข้าว' },
  { emoji: '☕', label: 'จิบกาแฟ' },
  { emoji: '🏡', label: 'อยู่บ้าน' },
  { emoji: '🚗', label: 'ออกมาข้างนอก' },
  { emoji: '💪', label: 'ออกกำลังกาย' },
  { emoji: '😴', label: 'พักผ่อน' },
];

export default function CheckInModal({ isOpen, onClose, currentProfile, onCheckedIn }) {
  const [text, setText] = useState('');
  const [moodEmoji, setMoodEmoji] = useState('😊');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [weather, setWeather] = useState(null);
  const [showWeatherPicker, setShowWeatherPicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // โหมดกล้องสด (Live Camera สำหรับคอมหรือมือถือที่อยากถ่ายในแอป)
  const [isLiveCameraOpen, setIsLiveCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState('user'); // user (กล้องหน้า) | environment (กล้องหลัง)
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const cameraFileInputRef = useRef(null);
  const galleryFileInputRef = useRef(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsLiveCameraOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      setError('');
    }
    return () => stopCameraStream();
  }, [isOpen, stopCameraStream]);

  const startLiveCamera = async (mode = facingMode) => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      // Fallback ไปใช้ native capture input ของมือถือ
      cameraFileInputRef.current?.click();
      return;
    }

    stopCameraStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1080 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsLiveCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      // หากเปิดกล้องสดไม่ได้ (เช่น ยังไม่อนุญาตหรือไม่มีเว็บแคม) ให้เปิด camera file input แทน
      cameraFileInputRef.current?.click();
    }
  };

  const captureFromLiveCamera = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const maxDim = 900;
    const ratio = Math.min(maxDim / video.videoWidth, maxDim / video.videoHeight, 1);
    const width = Math.round(video.videoWidth * ratio);
    const height = Math.round(video.videoHeight * ratio);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/webp', 0.78);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    }
    setImageDataUrl(dataUrl);
    stopCameraStream();
  };

  const handleFlipCamera = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    startLiveCamera(next);
  };

  const handleFileChosen = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const { dataUrl } = await compressImageFile(file);
      setImageDataUrl(dataUrl);
      stopCameraStream();
    } catch (err) {
      setError(err.message || 'ไม่สามารถใช้รูปภาพนี้ได้');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmed = text.trim();
    if (!imageDataUrl) {
      setError('กรุณาถ่ายรูปจากกล้องหรือเลือกรูปจากแกลเลอรี่ก่อนเช็คอินน้า 📷');
      return;
    }
    if (!trimmed) {
      setError('กรุณาพิมพ์ข้อความเช็คอินด้วยน้า ✍️');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const res = await api.createCheckin({
        userId: currentProfile.id,
        text: trimmed,
        imageDataUrl,
        moodEmoji,
        weather,
      });
      setText('');
      setImageDataUrl('');
      setMoodEmoji('😊');
      setWeather(null);
      onCheckedIn?.(res);
      onClose();
    } catch (err) {
      setError(err.message || 'เช็คอินไม่สำเร็จ ลองใหม่อีกทีน้า');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const hasPhoto = Boolean(imageDataUrl);
  const hasText = Boolean(text.trim());
  const canSubmit = hasPhoto && hasText && !isSubmitting;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 font-Kanit">
      <div className="bg-white rounded-t-[2.2rem] sm:rounded-[2.2rem] max-w-lg w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-extrabold text-gray-800 flex items-center gap-2">
              <span>📍</span> เช็คอินบ้านเราวันนี้
            </h3>
            <p className="text-xs text-emerald-600 font-medium">
              ถ่ายรูปหรือเลือกรูป + พิมพ์เล่าให้คนในบ้านฟังกันเถอะ 📷✍️
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-rose-100 text-gray-600 font-bold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Input ซ่อนสำหรับกล้องมือถือ & แกลเลอรี่ */}
          <input
            ref={cameraFileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChosen}
            className="hidden"
          />
          <input
            ref={galleryFileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChosen}
            className="hidden"
          />

          {/* ส่วนที่ 1: รูปภาพเช็คอิน (บังคับ) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-gray-700">
                1. รูปภาพเช็คอิน <span className="text-rose-500">*</span>
              </label>
              {hasPhoto && (
                <button
                  type="button"
                  onClick={() => setImageDataUrl('')}
                  className="text-xs font-bold text-rose-500 hover:underline"
                >
                  เปลี่ยนรูป ↺
                </button>
              )}
            </div>

            {isLiveCameraOpen ? (
              <div className="relative rounded-2xl overflow-hidden bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-72 object-cover"
                />
                <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleFlipCamera}
                    className="px-3.5 py-2 rounded-full bg-white/85 text-gray-800 text-xs font-bold shadow"
                  >
                    🔄 สลับกล้อง
                  </button>
                  <button
                    type="button"
                    onClick={captureFromLiveCamera}
                    className="w-14 h-14 rounded-full bg-white border-4 border-emerald-400 shadow-lg flex items-center justify-center text-2xl active:scale-90 transition-transform"
                    title="กดถ่ายรูป"
                  >
                    📸
                  </button>
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="px-3.5 py-2 rounded-full bg-rose-500/90 text-white text-xs font-bold shadow"
                  >
                    ปิดกล้อง
                  </button>
                </div>
              </div>
            ) : hasPhoto ? (
              <div className="relative rounded-2xl overflow-hidden border-2 border-emerald-200 bg-gray-50">
                <img
                  src={imageDataUrl}
                  alt="ตัวอย่างรูปเช็คอิน"
                  className="w-full max-h-64 object-cover"
                />
                <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-xs font-bold shadow">
                  ✅ รูปพร้อมแล้ว
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => startLiveCamera('environment')}
                  className="p-5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border-2 border-dashed border-emerald-300 flex flex-col items-center justify-center gap-1.5 text-emerald-700 font-bold active:scale-95 transition-all"
                >
                  <span className="text-4xl">📸</span>
                  <span className="text-sm">ถ่ายรูปจากกล้อง</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryFileInputRef.current?.click()}
                  className="p-5 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-dashed border-sky-300 flex flex-col items-center justify-center gap-1.5 text-sky-700 font-bold active:scale-95 transition-all"
                >
                  <span className="text-4xl">🖼️</span>
                  <span className="text-sm">เลือกจากแกลเลอรี่</span>
                </button>
              </div>
            )}
          </div>

          {/* เลือกอิโมจิอารมณ์ */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">อารมณ์ตอนนี้</label>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_EMOJIS.map((m) => (
                <button
                  key={m.emoji}
                  type="button"
                  onClick={() => setMoodEmoji(m.emoji)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all ${
                    moodEmoji === m.emoji
                      ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                      : 'bg-gray-50 border-gray-100 text-gray-600'
                  }`}
                >
                  {m.emoji} {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* ส่วนที่ 2: ข้อความเช็คอิน (บังคับ) */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">
              2. พิมพ์ข้อความเช็คอิน <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              maxLength={240}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="เช่น วันนี้มาเดินตลาดซื้อผลไม้สดชื่นมากจ้า หรือ กำลังกินข้าวเช้าอยู่!"
              className="w-full p-3.5 bg-emerald-50/40 border-2 border-emerald-100 rounded-2xl text-base text-gray-700 focus:border-emerald-400 focus:bg-white focus:outline-none"
            />
            <div className="text-right text-[11px] text-gray-400 mt-0.5">
              {text.trim().length} / 240
            </div>
          </div>

          {/* ส่วนที่ 3: แนบค่าฝุ่น PM2.5 & สภาพอากาศตรงที่อยู่ (กดปุ่มเดียว ไม่บังคับ) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-gray-700">
                3. สภาพอากาศ & ค่าฝุ่นตรงนี้ (ไม่บังคับ)
              </span>
              {weather && (
                <button
                  type="button"
                  onClick={() => setWeather(null)}
                  className="text-xs font-bold text-rose-500 hover:underline"
                >
                  เอาออก ✕
                </button>
              )}
            </div>

            {weather ? (
              <WeatherCard weather={weather} compact />
            ) : (
              <button
                type="button"
                onClick={() => setShowWeatherPicker(true)}
                className="w-full py-3 px-4 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-dashed border-sky-300 text-sky-800 font-extrabold text-sm flex items-center justify-center gap-2 active:scale-98"
              >
                <span className="text-xl">🌤️</span>
                <span>กดแนบค่าฝุ่น PM2.5 & อากาศตรงที่ฉันอยู่</span>
              </button>
            )}
          </div>

          {/* เช็กลิสต์เงื่อนไขทั้ง 2 ข้อ */}
          <div className="flex items-center justify-center gap-4 text-xs font-bold bg-gray-50 py-2.5 px-3 rounded-xl">
            <span className={hasPhoto ? 'text-emerald-600' : 'text-amber-600'}>
              {hasPhoto ? '✅ ใส่รูปภาพแล้ว' : '⬜ ต้องถ่าย/เลือกรูป'}
            </span>
            <span className={hasText ? 'text-emerald-600' : 'text-amber-600'}>
              {hasText ? '✅ พิมพ์ข้อความแล้ว' : '⬜ ต้องพิมพ์ข้อความ'}
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600 text-sm font-bold text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:from-gray-200 disabled:to-gray-200 disabled:text-gray-400 text-white rounded-2xl font-bold text-lg shadow-lg shadow-emerald-200 active:scale-95 transition-all"
          >
            {isSubmitting ? 'กำลังส่งเช็คอิน... ✨' : '📍 ส่งเช็คอินวันนี้เลย!'}
          </button>
        </form>
      </div>

      <WeatherShareModal
        isOpen={showWeatherPicker}
        onClose={() => setShowWeatherPicker(false)}
        mode="pick"
        onConfirmWeather={(pickedWeather) => setWeather(pickedWeather)}
      />
    </div>
  );
}
