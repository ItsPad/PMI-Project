import React, { useState, useEffect, useCallback } from 'react';
import AvatarRenderer from './AvatarRenderer';
import GiftPickerModal from './GiftPickerModal';
import { api } from '../services/api';

export default function GiftWalletTab({ currentProfile, profiles = [], onGiftCelebration }) {
  const [data, setData] = useState({ received: [], sent: [], activeCoupons: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [subTab, setSubTab] = useState('coupons'); // coupons | received | sent
  const [showPicker, setShowPicker] = useState(false);
  const [redeemingId, setRedeemingId] = useState(null);
  const [toast, setToast] = useState('');

  const loadGifts = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.getGifts(currentProfile.id);
      setData(res);
    } catch (err) {
      console.error('โหลดของขวัญไม่สำเร็จ:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentProfile.id]);

  useEffect(() => {
    loadGifts();
  }, [loadGifts]);

  const handleRedeem = async (gift) => {
    if (!window.confirm(`ยืนยันกดใช้ "${gift.giftName}" จาก ${gift.fromProfile?.displayName} ใช่ไหมคะ?`)) {
      return;
    }
    setRedeemingId(gift.id);
    try {
      const res = await api.redeemGift(gift.id, currentProfile.id);
      setToast(res.message || '🎟️ ใช้คูปองเรียบร้อยแล้ว!');
      setTimeout(() => setToast(''), 4000);
      loadGifts();
    } catch (err) {
      alert(err.message || 'กดใช้คูปองไม่สำเร็จ');
    } finally {
      setRedeemingId(null);
    }
  };

  const listToShow =
    subTab === 'coupons'
      ? data.activeCoupons || []
      : subTab === 'received'
      ? data.received || []
      : data.sent || [];

  return (
    <div className="space-y-5">
      {/* แบนเนอร์เชิญชวนส่งของขวัญฟรี */}
      <div className="bg-gradient-to-br from-pink-400 to-rose-500 text-white p-6 rounded-[2.5rem] shadow-lg shadow-pink-200/60">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-pink-100 text-xs font-bold">🎁 คลังของขวัญ & คูปองความรัก</div>
            <h2 className="text-2xl font-extrabold mt-1">ส่งความสุขให้คนในบ้านฟรี!</h2>
            <p className="text-pink-50 text-sm mt-1">
              ส่งช่อดอกไม้ กาแฟ หรือคูปองนวดไหล่ที่ใช้ได้จริงได้เลย ไม่มีแต้ม ไม่มีเงื่อนไข 💕
            </p>
          </div>
          <div className="text-5xl shrink-0">🎀</div>
        </div>

        <button
          type="button"
          onClick={() => setShowPicker(true)}
          className="mt-4 w-full py-3.5 bg-white text-pink-600 hover:bg-pink-50 rounded-2xl font-bold text-base shadow-sm active:scale-95 transition-all"
        >
          🎁 เลือกส่งของขวัญ / คูปองเลย!
        </button>
      </div>

      {toast && (
        <div className="p-3.5 rounded-2xl bg-emerald-100 text-emerald-700 text-sm font-bold text-center">
          {toast}
        </div>
      )}

      {/* แท็บย่อย */}
      <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl shadow-sm border border-pink-50">
        {[
          { id: 'coupons', label: `🎟️ คูปองรอใช้ (${(data.activeCoupons || []).length})` },
          { id: 'received', label: `📥 ได้รับ (${(data.received || []).length})` },
          { id: 'sent', label: `📤 ส่งแล้ว (${(data.sent || []).length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`py-2.5 px-1 rounded-xl text-xs font-bold transition-all ${
              subTab === t.id ? 'bg-pink-500 text-white shadow-sm' : 'text-gray-500 hover:bg-pink-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* รายการของขวัญ */}
      {isLoading ? (
        <div className="py-12 text-center bg-white rounded-[2rem] text-pink-400 animate-pulse">
          กำลังเปิดกล่องของขวัญ... 🎁
        </div>
      ) : listToShow.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-[2.2rem] border-4 border-dashed border-pink-100 text-gray-400">
          <div className="text-5xl mb-2 opacity-60">💝</div>
          <p className="font-medium">
            {subTab === 'coupons'
              ? 'ยังไม่มีคูปองรอใช้ ลองชวนคนในบ้านส่งให้กันดูสิ!'
              : 'ยังไม่มีรายการของขวัญในหมวดนี้'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {listToShow.map((gift) => (
            <div
              key={gift.id}
              className="bg-white p-4 rounded-[2rem] shadow-sm border-4 border-white flex items-start gap-3.5"
            >
              <div className="w-16 h-16 rounded-2xl bg-pink-50 flex items-center justify-center text-4xl shrink-0">
                {gift.giftEmoji}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-extrabold text-gray-800 text-base truncate">
                    {gift.giftName}
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      gift.isCoupon
                        ? gift.status === 'redeemed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                        : 'bg-pink-100 text-pink-700'
                    }`}
                  >
                    {gift.isCoupon
                      ? gift.status === 'redeemed'
                        ? '✅ ใช้แล้ว'
                        : '🎟️ ใช้ได้จริง'
                      : '💐 ของขวัญ'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-500">
                  {subTab === 'sent' ? (
                    <span>ส่งถึง: <strong>{gift.toProfile?.displayName}</strong></span>
                  ) : (
                    <>
                      <AvatarRenderer avatar={gift.fromProfile?.avatar} size={20} />
                      <span>จาก: <strong>{gift.fromProfile?.displayName}</strong></span>
                    </>
                  )}
                  <span>• {gift.createdAtFormatted}</span>
                </div>

                {gift.message && (
                  <div className="text-xs text-gray-700 bg-pink-50/60 px-3 py-1.5 rounded-xl mt-2">
                    “{gift.message}”
                  </div>
                )}

                {subTab !== 'sent' && gift.isCoupon && gift.status !== 'redeemed' && (
                  <button
                    type="button"
                    disabled={redeemingId === gift.id}
                    onClick={() => handleRedeem(gift)}
                    className="mt-2.5 px-4 py-2 bg-pink-500 hover:bg-pink-600 text-white rounded-xl text-xs font-bold active:scale-95 transition-all"
                  >
                    {redeemingId === gift.id ? 'กำลังกดใช้...' : '🎟️ กดใช้คูปองนี้เลย!'}
                  </button>
                )}

                {gift.status === 'redeemed' && gift.redeemedAt && (
                  <div className="text-[11px] text-emerald-600 font-medium mt-1.5">
                    ใช้คูปองเมื่อ: {gift.redeemedAt}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <GiftPickerModal
        isOpen={showPicker}
        onClose={() => setShowPicker(false)}
        currentProfile={currentProfile}
        profiles={profiles}
        onGiftSent={(giftInfo) => {
          onGiftCelebration?.(giftInfo);
          loadGifts();
        }}
      />
    </div>
  );
}
