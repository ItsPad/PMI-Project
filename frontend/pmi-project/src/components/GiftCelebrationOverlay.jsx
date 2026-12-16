import React, { useEffect } from 'react';

export default function GiftCelebrationOverlay({ gift, onClose }) {
  useEffect(() => {
    if (!gift) return;
    const timer = setTimeout(() => {
      onClose?.();
    }, 3200);
    return () => clearTimeout(timer);
  }, [gift, onClose]);

  if (!gift) return null;

  return (
    <div
      onClick={onClose}
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
    >
      <div className="bg-white rounded-card p-8 max-w-xs w-full text-center shadow-2xl border-4 border-pink-100">
        <div className="text-7xl mb-3 animate-bounce" aria-hidden="true">{gift.giftEmoji || '🎁'}</div>
        <div className="text-xs font-bold uppercase tracking-wider text-pink-500 mb-1">
          {gift.isCoupon ? '🎟️ คูปองความรักใช้ได้จริง!' : '✨ ส่งของขวัญแห่งความรัก'}
        </div>
        <h3 className="text-2xl font-extrabold text-gray-800">{gift.giftName}</h3>
        {gift.toName && (
          <p className="text-sm text-emerald-600 font-bold mt-1">
            ส่งถึง {gift.toName} เรียบร้อยแล้ว!
          </p>
        )}
        {gift.message && (
          <p className="text-sm text-gray-600 bg-pink-50 p-3 rounded-2xl mt-3">
            “{gift.message}”
          </p>
        )}
        <p className="text-xs text-gray-500 mt-4">แตะเพื่อปิด</p>
      </div>
    </div>
  );
}
