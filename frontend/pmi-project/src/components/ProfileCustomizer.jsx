import React, { useState, useEffect } from 'react';
import AvatarRenderer from './AvatarRenderer';
import { api } from '../services/api';
import {
  FALLBACK_AVATAR_CATALOG,
  DEFAULT_AVATAR,
  isItemUnlocked,
  getRandomAvatar,
} from '../utils/avatarCatalog';

const CATEGORIES = [
  { id: 'face', label: 'หน้า & ผม', icon: '💇' },
  { id: 'outfit', label: 'ชุดเสื้อผ้า', icon: '👕' },
  { id: 'accessories', label: 'หมวก & แว่น', icon: '👑' },
  { id: 'frame', label: 'พื้นหลัง & กรอบ', icon: '✨' },
];

export default function ProfileCustomizer({ profile, streak = 0, onProfileUpdated }) {
  const [catalog, setCatalog] = useState(FALLBACK_AVATAR_CATALOG);
  const [displayName, setDisplayName] = useState(profile.displayName || profile.name || '');
  const [role, setRole] = useState(profile.role || '');
  const [avatar, setAvatar] = useState({ ...DEFAULT_AVATAR, ...(profile.avatar || {}) });
  const [activeCategory, setActiveCategory] = useState('face');
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const unlockedItems = profile.unlockedItems || [];

  useEffect(() => {
    setDisplayName(profile.displayName || profile.name || '');
    setRole(profile.role || '');
    setAvatar({ ...DEFAULT_AVATAR, ...(profile.avatar || {}) });
  }, [profile]);

  useEffect(() => {
    api
      .getAvatarCatalog()
      .then((data) => {
        if (data && data.skinColors) setCatalog(data);
      })
      .catch(() => {
        // ใช้ FALLBACK_AVATAR_CATALOG อัตโนมัติ
      });
  }, []);

  const updateField = (key, value) => {
    setAvatar((prev) => ({ ...prev, [key]: value }));
  };

  const handleRandomize = () => {
    setAvatar(getRandomAvatar(catalog, unlockedItems, streak));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setStatusMsg({ type: 'error', text: 'กรุณากรอกชื่อเล่น (Username) ด้วยน้า 😊' });
      return;
    }

    setIsSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await api.updateProfile(profile.id, {
        displayName: trimmedName,
        role: role.trim(),
        avatar,
      });
      onProfileUpdated(res.profile);
      setStatusMsg({ type: 'success', text: 'บันทึกชื่อเล่นและชุดแต่งตัวใหม่แล้ว! ✨' });
      setTimeout(() => setStatusMsg({ type: '', text: '' }), 3500);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'บันทึกไม่สำเร็จ ลองใหม่อีกทีน้า' });
    } finally {
      setIsSaving(false);
    }
  };

  const renderColorRow = (title, field, items) => (
    <div className="mb-5">
      <div className="text-sm font-bold text-gray-600 mb-2.5">{title}</div>
      <div className="flex flex-wrap gap-3">
        {items.map((item) => {
          const selected = avatar[field] === item.id;
          return (
            <button
              type="button"
              key={item.id}
              title={item.label}
              onClick={() => updateField(field, item.id)}
              className={`w-11 h-11 rounded-full border-4 transition-all active:scale-90 ${
                selected
                  ? 'border-emerald-500 scale-110 shadow-md ring-4 ring-emerald-100'
                  : 'border-white shadow-sm hover:scale-105'
              }`}
              style={{ backgroundColor: item.id }}
            />
          );
        })}
      </div>
    </div>
  );

  const renderOptionGrid = (title, field, items) => (
    <div className="mb-5">
      <div className="text-sm font-bold text-gray-600 mb-2.5">{title}</div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {items.map((item) => {
          const unlocked = isItemUnlocked(item, unlockedItems, streak);
          const selected = avatar[field] === item.id;
          return (
            <button
              type="button"
              key={item.id}
              disabled={!unlocked}
              onClick={() => unlocked && updateField(field, item.id)}
              className={`p-3 rounded-2xl text-sm font-bold border-2 text-left transition-all ${
                selected
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-700 shadow-sm'
                  : unlocked
                  ? 'bg-gray-50/70 border-gray-100 text-gray-700 hover:border-emerald-200 hover:bg-white'
                  : 'bg-gray-100/80 border-dashed border-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate">{item.label}</span>
                {!unlocked && <span className="text-xs shrink-0">🔒</span>}
              </div>
              {!unlocked && item.unlockStreak && (
                <div className="text-[11px] font-medium text-amber-600 mt-1">
                  วัดต่อเนื่อง {item.unlockStreak} วัน
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* การ์ด Live Preview */}
      <div className="bg-white p-6 rounded-[2.5rem] shadow-lg shadow-emerald-100/50 border-4 border-white text-center relative overflow-hidden">
        <div className="flex justify-between items-center mb-3">
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-700">
            🔥 Streak ปัจจุบัน: {streak} วัน
          </span>
          <button
            type="button"
            onClick={handleRandomize}
            className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-violet-100 hover:bg-violet-200 text-violet-700 transition-colors active:scale-95"
          >
            🎲 สุ่มชุดน่ารัก
          </button>
        </div>

        <div className="flex justify-center my-2">
          <div className="p-2 bg-emerald-50/70 rounded-full shadow-inner">
            <AvatarRenderer avatar={avatar} size={144} />
          </div>
        </div>

        <div className="mt-3">
          <div className="text-2xl font-extrabold text-gray-800">
            {displayName.trim() || 'ชื่อเล่นของคุณ'}
          </div>
          <div className="text-sm text-emerald-600 font-medium mt-0.5">
            {role.trim() || 'สมาชิกครอบครัว'}
          </div>
        </div>
      </div>

      {/* ฟอร์มแก้ไข Username & คำอธิบาย */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white space-y-4">
          <h3 className="text-lg font-bold text-gray-700 flex items-center gap-2">
            <span>🏷️</span> ตั้งชื่อเล่น (Username) และข้อความแนะนำตัว
          </h3>

          <div>
            <label className="block text-sm font-bold text-emerald-700 mb-1.5">
              ชื่อเล่นที่แสดงในแอปและแจ้งเตือน
            </label>
            <input
              type="text"
              maxLength={30}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="เช่น แม่นุชคนสวย, พ่อมนูญแข็งแรง"
              className="w-full p-3.5 bg-emerald-50/50 border-2 border-emerald-100 rounded-2xl text-lg font-bold text-gray-700 focus:border-emerald-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-emerald-700 mb-1.5">
              สถานะ / คำบรรยายใต้ชื่อ (ไม่บังคับ)
            </label>
            <input
              type="text"
              maxLength={50}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="เช่น นางเอกของบ้าน, วันนี้อยากกินผลไม้"
              className="w-full p-3.5 bg-emerald-50/50 border-2 border-emerald-100 rounded-2xl text-base font-medium text-gray-700 focus:border-emerald-400 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* ห้องแต่งตัวแบ่งหมวด */}
        <div className="bg-white p-5 rounded-[2.2rem] shadow-sm border-4 border-white">
          <h3 className="text-lg font-bold text-gray-700 mb-4 flex items-center gap-2">
            <span>🎨</span> ห้องแต่งตัวอวตาร
          </h3>

          {/* แท็บหมวด */}
          <div className="grid grid-cols-4 gap-1.5 bg-emerald-50/70 p-1.5 rounded-2xl mb-5">
            {CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`py-2 px-1 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                  activeCategory === cat.id
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-gray-500 hover:text-emerald-600'
                }`}
              >
                <span className="text-lg">{cat.icon}</span>
                <span className="truncate w-full text-center">{cat.label}</span>
              </button>
            ))}
          </div>

          {activeCategory === 'face' && (
            <>
              {renderColorRow('โทนสีผิว', 'skinColor', catalog.skinColors)}
              {renderOptionGrid('ทรงผม', 'hairStyle', catalog.hairStyles)}
              {renderColorRow('สีผม', 'hairColor', catalog.hairColors)}
            </>
          )}

          {activeCategory === 'outfit' && (
            <>
              {renderOptionGrid('แบบชุด', 'outfit', catalog.outfits)}
              {renderColorRow('สีชุด', 'outfitColor', catalog.outfitColors)}
            </>
          )}

          {activeCategory === 'accessories' && (
            <>
              {renderOptionGrid('หมวก & เครื่องประดับหัว', 'headwear', catalog.headwear)}
              {renderOptionGrid('แว่นตา', 'eyewear', catalog.eyewear)}
            </>
          )}

          {activeCategory === 'frame' && (
            <>
              {renderColorRow('สีพื้นหลัง', 'bgColor', catalog.bgColors)}
              {renderOptionGrid('กรอบโปรไฟล์', 'frame', catalog.frames)}
            </>
          )}
        </div>

        {statusMsg.text && (
          <div
            className={`p-4 rounded-2xl text-center font-bold text-base ${
              statusMsg.type === 'success'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-rose-100 text-rose-700'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white rounded-[2rem] font-bold text-xl shadow-lg shadow-emerald-200 active:scale-95 transition-all"
        >
          {isSaving ? 'กำลังบันทึกชุดใหม่... ✨' : 'บันทึกโปรไฟล์ & ชุดแต่งตัว 💾'}
        </button>
      </form>
    </div>
  );
}
