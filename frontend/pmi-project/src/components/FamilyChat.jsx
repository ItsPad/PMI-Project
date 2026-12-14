import React, { useState, useEffect, useRef, useCallback } from 'react';
import AvatarRenderer from './AvatarRenderer';
import GiftPickerModal from './GiftPickerModal';
import { api, resolveMediaUrl } from '../services/api';
import { compressImageFile } from '../utils/imageCompressor';

const QUICK_PHRASES = [
  '❤️ คิดถึงนะ',
  '🍚 กินข้าวหรือยัง',
  '🏠 ถึงบ้านแล้ว',
  '☀️ อรุณสวัสดิ์จ้า',
  '🌙 ฝันดีนะ',
];

const MSG_REACTIONS = ['❤️', '😂', '👍', '🫂'];

export default function FamilyChat({
  currentProfile,
  profiles = [],
  initialRoomId = 'family',
  onRoomChange,
  onGiftCelebration,
  onOpenAlbum,
}) {
  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState(initialRoomId || 'family');
  const [messages, setMessages] = useState([]);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(true);

  const [text, setText] = useState('');
  const [pendingImage, setPendingImage] = useState(null); // { dataUrl }
  const [replyTo, setReplyTo] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [activeReactMenuId, setActiveReactMenuId] = useState(null);
  const [redeemingId, setRedeemingId] = useState(null);

  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (initialRoomId) {
      setActiveRoomId(initialRoomId);
    }
  }, [initialRoomId]);

  const loadRooms = useCallback(async () => {
    try {
      const data = await api.getChatRooms(currentProfile.id);
      setRooms(data.rooms || []);
    } catch (err) {
      console.warn('โหลดรายการห้องแชทไม่สำเร็จ:', err.message);
    }
  }, [currentProfile.id]);

  const loadMessages = useCallback(
    async (roomIdToLoad) => {
      setIsLoadingMsgs(true);
      try {
        const data = await api.getChatMessages(roomIdToLoad, currentProfile.id, 50);
        setMessages(data.messages || []);
      } catch (err) {
        console.error('โหลดข้อความไม่สำเร็จ:', err);
      } finally {
        setIsLoadingMsgs(false);
      }
    },
    [currentProfile.id]
  );

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    loadMessages(activeRoomId);
    onRoomChange?.(activeRoomId);
  }, [activeRoomId, loadMessages, onRoomChange]);

  // เชื่อมต่อ SSE Real-Time สำหรับห้องแชท
  useEffect(() => {
    const es = new EventSource(api.getChatStreamUrl(currentProfile.id));

    es.addEventListener('new_message', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        loadRooms();
        if (msg.roomId === activeRoomId) {
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
        }
      } catch {
        // ignore parse error
      }
    });

    es.addEventListener('message_reaction', (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (payload.roomId === activeRoomId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === payload.messageId ? { ...m, reactions: payload.reactions } : m
            )
          );
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('message_deleted', (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (payload.roomId === activeRoomId) {
          setMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('gift_redeemed', (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        setMessages((prev) =>
          prev.map((m) =>
            m.giftId === payload.giftId && m.giftPayload
              ? { ...m, giftPayload: { ...m.giftPayload, status: 'redeemed' } }
              : m
          )
        );
      } catch {
        // ignore
      }
    });

    return () => es.close();
  }, [currentProfile.id, activeRoomId, loadRooms]);

  // เลื่อนลงล่างสุดเมื่อมีข้อความใหม่
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeRoomId]);

  const activeRoom = rooms.find((r) => r.roomId === activeRoomId);
  const dmPeerId = activeRoom?.isDm ? activeRoom.peerProfile?.id : 'all';

  const handleSelectImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPendingImage(compressed);
    } catch (err) {
      alert(err.message || 'ไม่สามารถเลือกรูปนี้ได้');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async (e, overrideText = null, overrideType = 'text') => {
    if (e) e.preventDefault();
    const content = overrideText !== null ? overrideText : text.trim();
    if (!content && !pendingImage) return;
    if (isSending) return;

    setIsSending(true);
    try {
      const res = await api.sendChatMessage({
        roomId: activeRoomId,
        senderId: currentProfile.id,
        type: pendingImage ? 'image' : overrideType,
        text: content,
        imageDataUrl: pendingImage?.dataUrl || undefined,
        replyTo: replyTo
          ? {
              id: replyTo.id,
              senderName: replyTo.sender?.displayName || replyTo.senderId,
              text: replyTo.text || (replyTo.type === 'image' ? '📷 รูปภาพ' : '🎁 ของขวัญ'),
            }
          : null,
      });

      setText('');
      setPendingImage(null);
      setReplyTo(null);
      if (res.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
        );
      }
      loadRooms();
    } catch (err) {
      alert(err.message || 'ส่งข้อความไม่สำเร็จ ลองใหม่อีกทีน้า');
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleReaction = async (messageId, emoji) => {
    setActiveReactMenuId(null);
    try {
      const res = await api.reactToChatMessage(messageId, {
        roomId: activeRoomId,
        userId: currentProfile.id,
        emoji,
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions: res.reactions } : m))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleRedeemCouponFromChat = async (giftId) => {
    if (!giftId || redeemingId) return;
    setRedeemingId(giftId);
    try {
      await api.redeemGift(giftId, currentProfile.id);
      setMessages((prev) =>
        prev.map((m) =>
          m.giftId === giftId && m.giftPayload
            ? { ...m, giftPayload: { ...m.giftPayload, status: 'redeemed' } }
            : m
        )
      );
    } catch (err) {
      alert(err.message || 'ไม่สามารถกดใช้คูปองได้');
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-175px)] min-h-[460px] bg-white rounded-[2.2rem] shadow-lg shadow-emerald-100/50 border-4 border-white overflow-hidden">
      {/* แถบสลับห้องแชท: กลุ่มบ้านเรา + แชทส่วนตัว 1-1 */}
      <div className="p-3 bg-emerald-50/70 border-b border-emerald-100">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {rooms.map((room) => {
            const active = room.roomId === activeRoomId;
            return (
              <button
                key={room.roomId}
                type="button"
                onClick={() => setActiveRoomId(room.roomId)}
                className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-2xl text-xs font-bold border-2 transition-all active:scale-95 ${
                  active
                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                    : 'bg-white border-white text-gray-700 hover:border-emerald-200'
                }`}
              >
                {room.isDm && room.peerProfile ? (
                  <div className="relative">
                    <AvatarRenderer avatar={room.peerProfile.avatar} size={26} />
                    {room.isOnline && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 border border-white rounded-full" />
                    )}
                  </div>
                ) : (
                  <span className="text-base">🏡</span>
                )}
                <span>{room.isDm ? room.title : 'กลุ่มบ้านเรา'}</span>
              </button>
            );
          })}
        </div>

        {/* หัวห้องแชทปัจจุบัน */}
        <div className="flex items-center justify-between mt-2 px-1">
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-gray-800 truncate">
              {activeRoom?.isDm ? `💬 แชทส่วนตัวกับ ${activeRoom.title}` : '🏡 กลุ่มแชทบ้านเรา'}
            </div>
            <div className="text-[11px] text-emerald-600 truncate">
              {activeRoom?.isDm
                ? 'เห็นข้อความและรูปภาพเฉพาะ 2 คนนี้เท่านั้น 🔒'
                : 'พื้นที่คุยเล่น ส่งรูป และส่งของขวัญของทุกคนในบ้าน 💚'}
            </div>
          </div>
          {!activeRoom?.isDm && onOpenAlbum && (
            <button
              type="button"
              onClick={onOpenAlbum}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 text-emerald-700 text-xs font-bold shadow-xs shrink-0"
            >
              📸 อัลบั้มรูป
            </button>
          )}
        </div>
      </div>

      {/* รายการข้อความแชท */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-polka">
        {isLoadingMsgs ? (
          <div className="py-12 text-center text-emerald-500 animate-pulse font-medium">
            กำลังเปิดห้องแชท... 💬
          </div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center text-gray-400">
            <div className="text-5xl mb-2">💌</div>
            <p className="font-medium">
              ยังไม่มีข้อความในห้องนี้ เริ่มทักทายหรือส่งของขวัญได้เลย!
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === currentProfile.id;
            const isGift = msg.type === 'gift' && msg.giftPayload;
            const isHealthAlert = msg.type === 'health_alert';
            const canRedeemCoupon =
              isGift &&
              msg.giftPayload.isCoupon &&
              msg.giftPayload.status !== 'redeemed' &&
              !isMe &&
              (msg.giftPayload.toUserId === 'all' ||
                msg.giftPayload.toUserId === currentProfile.id);

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                {!isMe && (
                  <AvatarRenderer avatar={msg.sender?.avatar} size={36} className="mb-1" />
                )}

                <div className={`max-w-[80%] space-y-1 ${isMe ? 'items-end flex flex-col' : ''}`}>
                  {!isMe && (
                    <div className="text-[11px] font-bold text-gray-500 pl-2">
                      {msg.sender?.displayName || msg.senderId}
                    </div>
                  )}

                  {/* อ้างอิงข้อความตอบกลับ */}
                  {msg.replyTo && (
                    <div className="text-[11px] bg-white/80 border-l-4 border-emerald-400 px-2.5 py-1 rounded-xl text-gray-500 max-w-full truncate">
                      ตอบ {msg.replyTo.senderName}: {msg.replyTo.text}
                    </div>
                  )}

                  {/* กล่องข้อความตามชนิด */}
                  {isGift ? (
                    <div className="p-4 rounded-[1.8rem] bg-gradient-to-br from-pink-50 to-rose-50 border-2 border-pink-200 shadow-sm text-center min-w-[210px]">
                      <div className="text-5xl mb-1">{msg.giftPayload.giftEmoji}</div>
                      <div className="text-[11px] font-bold text-pink-500">
                        {msg.giftPayload.isCoupon ? '🎟️ คูปองความรักใช้ได้จริง' : '🎁 ของขวัญจากใจ'}
                      </div>
                      <div className="font-extrabold text-gray-800 text-base">
                        {msg.giftPayload.giftName}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        ถึง: {msg.giftPayload.toName}
                      </div>
                      {msg.text && (
                        <div className="text-xs text-gray-700 bg-white/80 px-3 py-1.5 rounded-xl mt-2">
                          “{msg.text}”
                        </div>
                      )}
                      {canRedeemCoupon && (
                        <button
                          type="button"
                          disabled={redeemingId === msg.giftId}
                          onClick={() => handleRedeemCouponFromChat(msg.giftId)}
                          className="mt-2.5 w-full py-2 bg-pink-500 hover:bg-pink-600 text-white rounded-xl text-xs font-bold shadow-sm active:scale-95"
                        >
                          {redeemingId === msg.giftId ? 'กำลังใช้คูปอง...' : '🎟️ กดใช้คูปองนี้เลย!'}
                        </button>
                      )}
                      {msg.giftPayload.isCoupon && msg.giftPayload.status === 'redeemed' && (
                        <div className="mt-2 text-xs font-bold text-emerald-600 bg-emerald-50 py-1 rounded-xl">
                          ✅ ใช้คูปองนี้เรียบร้อยแล้ว
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      onClick={() =>
                        setActiveReactMenuId(activeReactMenuId === msg.id ? null : msg.id)
                      }
                      className={`px-4 py-2.5 rounded-[1.6rem] shadow-xs cursor-pointer transition-all ${
                        isHealthAlert
                          ? 'bg-rose-50 border-2 border-rose-200 text-rose-800'
                          : isMe
                          ? 'bg-emerald-500 text-white rounded-br-md'
                          : 'bg-white text-gray-800 border border-emerald-50 rounded-bl-md'
                      }`}
                    >
                      {msg.imageUrl && (
                        <img
                          src={resolveMediaUrl(msg.imageUrl)}
                          alt={msg.text || 'รูปภาพในแชท'}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setLightboxUrl(resolveMediaUrl(msg.imageUrl));
                          }}
                          className="rounded-2xl max-h-60 w-auto object-cover mb-1.5 cursor-zoom-in"
                        />
                      )}
                      {msg.text && (
                        <div className="text-sm sm:text-base whitespace-pre-wrap break-words leading-relaxed">
                          {msg.text}
                        </div>
                      )}
                    </div>
                  )}

                  {/* รีแอคชันบนข้อความ */}
                  {msg.reactions && msg.reactions.length > 0 && (
                    <div className="flex flex-wrap gap-1 px-1">
                      {Object.entries(
                        msg.reactions.reduce((acc, r) => {
                          acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                          return acc;
                        }, {})
                      ).map(([emoji, count]) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleToggleReaction(msg.id, emoji)}
                          className="text-xs bg-white border border-pink-100 px-2 py-0.5 rounded-full shadow-xs"
                        >
                          {emoji} {count > 1 ? count : ''}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* เมนูกดรีแอคชัน & ตอบกลับ */}
                  {activeReactMenuId === msg.id && (
                    <div className="flex items-center gap-1 bg-white px-2.5 py-1.5 rounded-full shadow-md border border-emerald-100">
                      {MSG_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleToggleReaction(msg.id, emoji)}
                          className="text-lg hover:scale-125 transition-transform px-1"
                        >
                          {emoji}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo(msg);
                          setActiveReactMenuId(null);
                        }}
                        className="text-xs font-bold text-emerald-600 pl-2 border-l border-gray-200"
                      >
                        ↩️ ตอบ
                      </button>
                    </div>
                  )}

                  <div className="text-[10px] text-gray-400 px-1">{msg.createdAtFormatted}</div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* ปุ่มทักด่วน 1 แตะ (เหมาะมากสำหรับคุณพ่อคุณแม่) */}
      <div className="px-3 py-2 bg-white border-t border-emerald-50 flex gap-1.5 overflow-x-auto">
        {QUICK_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            disabled={isSending}
            onClick={() => handleSendMessage(null, phrase, 'quick')}
            className="shrink-0 px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors active:scale-95"
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* แสดงตัวอย่างรูปหรือข้อความตอบกลับที่กำลังจะส่ง */}
      {(pendingImage || replyTo) && (
        <div className="px-3 py-2 bg-emerald-50/70 border-t border-emerald-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {pendingImage && (
              <img
                src={pendingImage.dataUrl}
                alt="preview"
                className="w-12 h-12 rounded-xl object-cover border-2 border-white shadow-sm"
              />
            )}
            <div className="text-xs text-emerald-800 font-medium truncate">
              {pendingImage
                ? 'พร้อมส่งรูปภาพแล้ว (พิมพ์แคปชันเพิ่มได้)'
                : `กำลังตอบกลับ ${replyTo?.sender?.displayName}: ${replyTo?.text}`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPendingImage(null);
              setReplyTo(null);
            }}
            className="w-7 h-7 rounded-full bg-white text-gray-500 font-bold text-xs shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* แถบพิมพ์ข้อความ + ปุ่มส่งรูป + ปุ่มส่งของขวัญ */}
      <form
        onSubmit={handleSendMessage}
        className="p-2.5 bg-white border-t border-emerald-100 flex items-center gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleSelectImage}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-10 h-10 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-600 flex items-center justify-center text-xl shrink-0 active:scale-90 transition-all"
          title="ส่งรูปภาพ"
        >
          📷
        </button>
        <button
          type="button"
          onClick={() => setShowGiftModal(true)}
          className="w-10 h-10 rounded-full bg-pink-50 hover:bg-pink-100 text-pink-600 flex items-center justify-center text-xl shrink-0 active:scale-90 transition-all"
          title="ส่งของขวัญหรือคูปองฟรี"
        >
          🎁
        </button>

        <input
          type="text"
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="พิมพ์ข้อความคุยกับคนในบ้าน..."
          className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-full text-sm sm:text-base focus:outline-none focus:border-emerald-400 focus:bg-white"
        />

        <button
          type="submit"
          disabled={isSending || (!text.trim() && !pendingImage)}
          className="px-4 h-10 rounded-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-200 text-white font-bold text-sm shrink-0 active:scale-95 transition-all"
        >
          {isSending ? '...' : 'ส่ง ➤'}
        </button>
      </form>

      {/* Lightbox ดูรูปเต็มจอ */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl('')}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="Full view"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Modal ส่งของขวัญในห้องแชท */}
      <GiftPickerModal
        isOpen={showGiftModal}
        onClose={() => setShowGiftModal(false)}
        currentProfile={currentProfile}
        profiles={profiles}
        defaultRecipientId={dmPeerId}
        roomId={activeRoomId}
        onGiftSent={(giftInfo) => {
          onGiftCelebration?.(giftInfo);
          loadMessages(activeRoomId);
          loadRooms();
        }}
      />
    </div>
  );
}
