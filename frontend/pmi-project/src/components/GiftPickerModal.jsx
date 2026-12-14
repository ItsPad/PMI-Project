import React, { useState, useEffect } from 'react';
import AvatarRenderer from './AvatarRenderer';
import { api } from '../services/api';

const FALLBACK_GIFTS = [
  { id: 'bouquet', name: 'ช่อดอกไม้แห่งรัก', emoji: '💐', category: 'warm', isCoupon: false },
  { id: 'coffee', name: 'กาแฟอุ่นๆ ยามเช้า', emoji: '☕', category: 'warm', isCoupon: false },
  { id: 'boba', name: 'ชานมไข่มุกเติมหวาน', emoji: '🧋', category: 'warm', isCoupon: false },
  { id: 'cake', name: 'เค้กชิ้นโปรด', emoji: '🍰', category: 'warm', isCoupon: false },
  { id: 'fruit_basket', name: 'ตะกร้าผลไม้สุขภาพ', emoji: '🍎', category: 'warm', isCoupon: false },
  { id: 'big_hug', name: 'กอดแน่นๆ 1 ที', emoji: '🤗', category: 'warm', isCoupon: false },
  { id: 'coupon_massage', name: 'คูปองนวดไหล่ 15 นาที', emoji: '💆', category: 'coupon', isCoupon: true },
  { id: 'coupon_meal', name: 'คูปองเลี้ยงข้าว 1 มื้อ', emoji: '🍲', category: 'coupon', isCoupon: true },
  { id: 'coupon_trip', name: 'คูปองพาไปเที่ยว/คาเฟ่', emoji: '🚗', category: 'coupon', isCoupon: true },
  { id: 'coupon_chore', name: 'คูปองช่วยทำงานบ้าน', emoji: '🧹', category: 'coupon', isCoupon: true },
  { id: 'coupon_movie', name: 'คูปองดูหนังด้วยกัน', emoji: '🎬', category: 'coupon', isCoupon: true },
];

export default function GiftPickerModal({
  isOpen,
  onClose,
  currentProfile,
  profiles = [],
  defaultRecipientId = 'all',
  roomId = null,
  onGiftSent,
}) {
  const [catalog, setCatalog] = useState(FALLBACK_GIFTS);
  const [selectedGiftId, setSelectedGiftId] = useState('bouquet');
  const [toUserId, setToUserId] = useState(defaultRecipientId || 'all');
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState('coupon'); // coupon | warm
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setToUserId(defaultRecipientId || 'all');
  }, [defaultRecipientId, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    api
      .getGiftCatalog()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setCatalog(list);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = catalog.filter((g) => (tab === 'coupon' ? g.isCoupon : !g.isCoupon));
  const selectedGift = catalog.find((g) => g.id === selectedGiftId) || filtered[0];
  const otherMembers = profiles.filter((p) => p.id !== currentProfile.id);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!selectedGift || isSending) return;
    setIsSending(true);
    setError('');
    try {
      const res = await api.sendGift({
        fromUserId: currentProfile.id,
        toUserId,
        giftItemId: selectedGift.id,
        message: message.trim(),
        roomId: roomId || undefined,
      });
      setMessage('');
      onGiftSent?.({
        giftEmoji: selectedGift.emoji,
        giftName: selectedGift.name,
        isCoupon: selectedGift.isCoupon,
        message: message.trim(),
        toName:
          toUserId === 'all'
            ? 'ทุกคนในบ้าน'
            : otherMembers.find((m) => m.id === toUserId)?.displayName || toUserId,
        gift: res.gift,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'ส่งของขวัญไม่สำเร็จ');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 font-Kanit">
      <div className="bg-white rounded-t-[2.2rem] sm:rounded-[2.2rem] max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-extrabold text-gray-800 flex items-center gap-2">
              <span>🎁</span> ส่งของขวัญ & คูปองความรัก
            </h3>
            <p className="text-xs text-emerald-600 font-bold">ส่งฟรีทุกชิ้น ไม่จำกัดจำนวนครั้ง 💚</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-rose-100 text-gray-600 font-bold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSend} className="space-y-4">
          {/* เลือกผู้รับ */}
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-2">ส่งถึงใครดี?</label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setToUserId('all')}
                className={`px-3.5 py-2 rounded-2xl text-xs font-bold border-2 ${
                  toUserId === 'all'
                    ? 'bg-pink-500 border-pink-500 text-white'
                    : 'bg-gray-50 border-gray-100 text-gray-600'
                }`}
              >
                🏡 ทุกคนในบ้าน
              </button>
              {otherMembers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setToUserId(m.id)}
                  className={`px-3 py-1.5 rounded-2xl text-xs font-bold border-2 flex items-center gap-1.5 ${
                    toUserId === m.id
                      ? 'bg-pink-100 border-pink-400 text-pink-800'
                      : 'bg-gray-50 border-gray-100 text-gray-600'
                  }`}
                >
                  <AvatarRenderer avatar={m.avatar} size={22} />
                  <span>{m.displayName || m.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* แท็บหมวดหมู่ */}
          <div className="grid grid-cols-2 gap-2 bg-pink-50 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setTab('coupon');
                const firstCoupon = catalog.find((g) => g.isCoupon);
                if (firstCoupon) setSelectedGiftId(firstCoupon.id);
              }}
              className={`py-2 rounded-xl text-sm font-bold transition-all ${
                tab === 'coupon' ? 'bg-white text-pink-600 shadow-sm' : 'text-gray-500'
              }`}
            >
              🎟️ คูปองใช้ได้จริง
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('warm');
                const firstWarm = catalog.find((g) => !g.isCoupon);
                if (firstWarm) setSelectedGiftId(firstWarm.id);
              }}
              className={`py-2 rounded-xl text-sm font-bold transition-all ${
                tab === 'warm' ? 'bg-white text-pink-600 shadow-sm' : 'text-gray-500'
              }`}
            >
              💐 ของขวัญอบอุ่น
            </button>
          </div>

          {/* รายการของขวัญ */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filtered.map((item) => {
              const active = selectedGift?.id === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelectedGiftId(item.id)}
                  className={`p-3 rounded-2xl border-2 text-center transition-all active:scale-95 ${
                    active
                      ? 'bg-pink-50 border-pink-400 shadow-sm'
                      : 'bg-gray-50/70 border-gray-100 hover:bg-white'
                  }`}
                >
                  <div className="text-4xl mb-1">{item.emoji}</div>
                  <div className="text-xs font-bold text-gray-800 leading-tight">{item.name}</div>
                </button>
              );
            })}
          </div>

          {selectedGift?.description && (
            <div className="text-xs text-pink-700 bg-pink-50/70 px-3.5 py-2 rounded-xl">
              ✨ {selectedGift.description}
            </div>
          )}

          {/* ข้อความแนบการ์ด */}
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">
              💌 การ์ดข้อความแนบของขวัญ (ไม่บังคับ)
            </label>
            <input
              type="text"
              maxLength={200}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="เช่น รักแม่นะ เย็นนี้นวดให้เลย!"
              className="w-full p-3 bg-gray-50 border-2 border-gray-100 rounded-2xl text-sm focus:border-pink-400 focus:bg-white focus:outline-none"
            />
          </div>

          {error && <div className="text-xs font-bold text-rose-600 text-center">{error}</div>}

          <button
            type="submit"
            disabled={isSending}
            className="w-full py-3.5 bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 disabled:opacity-50 text-white rounded-2xl font-bold text-lg shadow-lg shadow-pink-200 active:scale-95 transition-all"
          >
            {isSending
              ? 'กำลังห่อของขวัญ... 🎀'
              : `ส่ง ${selectedGift?.emoji || '🎁'} ${selectedGift?.name || 'ของขวัญ'} เลย!`}
          </button>
        </form>
      </div>
    </div>
  );
}
