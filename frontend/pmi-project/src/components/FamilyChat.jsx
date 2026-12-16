import React, { useState, useEffect, useRef, useCallback } from 'react';
import AvatarRenderer from './AvatarRenderer';
import GiftPickerModal from './GiftPickerModal';
import { WeatherCard, WeatherShareModal } from './WeatherCard';
import { api, resolveMediaUrl } from '../services/api';
import { compressImageFile } from '../utils/imageCompressor';
import Modal from './ui/Modal';
import { useToast } from './ui/UIProvider';

const QUICK_PHRASES = [
  '❤️ คิดถึงนะ',
  '🍚 กินข้าวหรือยังจ๊ะ',
  '🏠 ถึงบ้านแล้วนะ',
  '☀️ สวัสดีตอนเช้าจ้า',
  '🌙 ฝันดีนะจ๊ะ',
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
  const toast = useToast();
  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState(initialRoomId || 'family');
  const [messages, setMessages] = useState([]);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(true);

  const [text, setText] = useState('');
  const [pendingImage, setPendingImage] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [showQuickPhrases, setShowQuickPhrases] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [showWeatherModal, setShowWeatherModal] = useState(false);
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

  // เชื่อมต่อ SSE Real-Time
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
        // ignore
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
      toast(err.message || 'ไม่สามารถเลือกรูปนี้ได้', { type: 'error' });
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
      setShowQuickPhrases(false);
      if (res.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
        );
      }
      loadRooms();
    } catch (err) {
      toast(err.message || 'ส่งข้อความไม่สำเร็จ ลองใหม่อีกทีน้า', { type: 'error' });
    } finally {
      setIsSending(false);
    }
  };

  const handleSendWeather = async (weatherData, noteText = '') => {
    if (!weatherData || isSending) return;
    setIsSending(true);
    try {
      const res = await api.sendChatMessage({
        roomId: activeRoomId,
        senderId: currentProfile.id,
        type: 'weather',
        text: noteText,
        weatherPayload: weatherData,
      });
      if (res.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
        );
      }
      loadRooms();
    } catch (err) {
      toast(err.message || 'ส่งข้อมูลอากาศไม่สำเร็จ', { type: 'error' });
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
      toast(err.message || 'ไม่สามารถกดใช้คูปองได้', { type: 'error' });
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-176px)] min-h-[480px] bg-white rounded-card shadow-lg shadow-emerald-100/50 border-4 border-white overflow-hidden">
      {/* 1. แถบแท็บเลือกห้องแชท (ปุ่มใหญ่ แยกสีห้องรวม vs ห้องส่วนตัวชัดเจน) */}
      <div className="p-3 bg-white border-b-2 border-emerald-100 space-y-2">
        <div className="text-xs font-bold text-gray-500 px-1">
          👇 แตะเลือกห้องที่จะพูดคุย:
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {rooms.map((room) => {
            const active = room.roomId === activeRoomId;
            return (
              <button
                key={room.roomId}
                type="button"
                onClick={() => setActiveRoomId(room.roomId)}
                className={`shrink-0 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-extrabold border-2 transition-all active:scale-95 ${
                  active
                    ? room.isDm
                      ? 'bg-sky-500 border-sky-500 text-white shadow-sm'
                      : 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-emerald-300'
                }`}
              >
                {room.isDm && room.peerProfile ? (
                  <div className="relative">
                    <AvatarRenderer avatar={room.peerProfile.avatar} size={28} />
                    {room.isOnline && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 border-2 border-white rounded-full" />
                    )}
                  </div>
                ) : (
                  <span className="text-lg">🏡</span>
                )}
                <span>{room.isDm ? room.title : 'ห้องรวมทุกคน'}</span>
              </button>
            );
          })}
        </div>

        {/* แถบป้ายบอกชัดเจนว่ากำลังคุยอยู่ห้องไหน */}
        <div
          className={`flex items-center justify-between px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold ${
            activeRoom?.isDm
              ? 'bg-sky-50 text-sky-800 border border-sky-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          <span className="truncate">
            {activeRoom?.isDm
              ? `🔒 คุยส่วนตัวกับ ${activeRoom.title} (เห็นแค่ 2 คน)`
              : '🏡 ห้องรวมบ้านเรา (ทุกคนในบ้านเห็นข้อความนี้)'}
          </span>
          {!activeRoom?.isDm && onOpenAlbum && (
            <button
              type="button"
              onClick={onOpenAlbum}
              className="ml-2 px-3 py-1 rounded-lg bg-white text-emerald-700 text-xs font-extrabold shadow-2xs shrink-0 border border-emerald-200"
            >
              📸 ดูรูปทั้งหมด
            </button>
          )}
        </div>
      </div>

      {/* 2. รายการข้อความแชท (ตัวหนังสือใหญ่ อ่านง่ายสำหรับผู้สูงอายุ) */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-polka">
        {isLoadingMsgs ? (
          <div className="py-12 text-center text-emerald-600 animate-pulse font-bold text-base">
            กำลังเปิดห้องพูดคุย... 💬
          </div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center text-gray-500 space-y-2">
            <div className="text-5xl">💌</div>
            <p className="font-bold text-base">ยังไม่มีข้อความในห้องนี้จ้า</p>
            <p className="text-sm">กดปุ่ม “⚡ ข้อความด่วน” หรือพิมพ์ทักทายด้านล่างได้เลย!</p>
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
                className={`flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                {!isMe && (
                  <AvatarRenderer avatar={msg.sender?.avatar} size={42} className="mb-1" />
                )}

                <div className={`max-w-[82%] space-y-1 ${isMe ? 'items-end flex flex-col' : ''}`}>
                  {!isMe && (
                    <div className="text-xs sm:text-sm font-extrabold text-gray-600 pl-2">
                      {msg.sender?.displayName || msg.senderId}
                    </div>
                  )}

                  {msg.replyTo && (
                    <div className="text-xs bg-white border-l-4 border-emerald-400 px-3 py-1.5 rounded-xl text-gray-600 max-w-full truncate">
                      ตอบ {msg.replyTo.senderName}: {msg.replyTo.text}
                    </div>
                  )}

                  {isGift ? (
                    <div className="p-4 rounded-card bg-gradient-to-br from-pink-50 to-rose-50 border-2 border-pink-300 shadow-sm text-center min-w-[230px]">
                      <div className="text-5xl mb-1">{msg.giftPayload.giftEmoji}</div>
                      <div className="text-xs font-bold text-pink-600">
                        {msg.giftPayload.isCoupon ? '🎟️ คูปองความรักใช้ได้จริง' : '🎁 ของขวัญจากใจ'}
                      </div>
                      <div className="font-extrabold text-gray-800 text-lg">
                        {msg.giftPayload.giftName}
                      </div>
                      <div className="text-xs font-bold text-gray-600 mt-0.5">
                        ส่งถึง: {msg.giftPayload.toName}
                      </div>
                      {msg.text && (
                        <div className="text-sm text-gray-800 bg-white px-3 py-2 rounded-xl mt-2">
                          “{msg.text}”
                        </div>
                      )}
                      {canRedeemCoupon && (
                        <button
                          type="button"
                          disabled={redeemingId === msg.giftId}
                          onClick={() => handleRedeemCouponFromChat(msg.giftId)}
                          className="mt-3 w-full py-2.5 bg-pink-500 hover:bg-pink-600 text-white rounded-xl text-sm font-extrabold shadow-sm active:scale-95"
                        >
                          {redeemingId === msg.giftId ? 'กำลังใช้คูปอง...' : '🎟️ กดใช้คูปองนี้เลย!'}
                        </button>
                      )}
                      {msg.giftPayload.isCoupon && msg.giftPayload.status === 'redeemed' && (
                        <div className="mt-2.5 text-xs font-extrabold text-emerald-700 bg-emerald-100 py-1.5 rounded-xl">
                          ✅ ใช้คูปองนี้เรียบร้อยแล้ว
                        </div>
                      )}
                    </div>
                  ) : msg.type === 'weather' && msg.weatherPayload ? (
                    <div className="space-y-1.5 min-w-[245px] max-w-full">
                      <WeatherCard weather={msg.weatherPayload} />
                      {msg.text && (
                        <div className="px-3.5 py-2 rounded-2xl bg-white border border-emerald-100 text-sm sm:text-base text-gray-800 font-medium">
                          💬 “{msg.text}”
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <div
                        onClick={() =>
                          setActiveReactMenuId(activeReactMenuId === msg.id ? null : msg.id)
                        }
                        className={`px-4 py-3 rounded-card shadow-xs cursor-pointer transition-all ${
                          isHealthAlert
                            ? 'bg-rose-50 border-2 border-rose-300 text-rose-900'
                            : isMe
                            ? 'bg-emerald-500 text-white rounded-br-md'
                            : 'bg-white text-gray-800 border-2 border-emerald-100 rounded-bl-md'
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
                            className="rounded-2xl max-h-64 w-auto object-cover mb-2 cursor-zoom-in"
                          />
                        )}
                        {msg.text && (
                          <div className="text-base sm:text-lg whitespace-pre-wrap break-words leading-relaxed font-medium">
                            {msg.text}
                          </div>
                        )}
                        {msg.weatherPayload && (
                          <div className="mt-2">
                            <WeatherCard weather={msg.weatherPayload} compact />
                          </div>
                        )}
                      </div>

                      {/* ปุ่มกดหัวใจด่วนข้างข้อความคนอื่น — เห็นชัดไม่ต้องเดา */}
                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => handleToggleReaction(msg.id, '❤️')}
                          className="w-9 h-9 rounded-full bg-white border border-pink-200 hover:bg-pink-50 flex items-center justify-center text-base shadow-2xs shrink-0 active:scale-90"
                          title="กดส่งหัวใจ"
                        >
                          ❤️
                        </button>
                      )}
                    </div>
                  )}

                  {/* รีแอคชันที่กดแล้ว */}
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
                          className="text-sm bg-white border border-pink-200 px-2.5 py-0.5 rounded-full shadow-2xs font-bold"
                        >
                          {emoji} {count > 1 ? count : ''}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeReactMenuId === msg.id && (
                    <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full shadow-md border-2 border-emerald-200">
                      {MSG_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleToggleReaction(msg.id, emoji)}
                          className="text-xl hover:scale-125 transition-transform px-1"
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
                        className="text-xs font-extrabold text-emerald-700 pl-2 border-l border-gray-200"
                      >
                        ↩️ ตอบกลับ
                      </button>
                    </div>
                  )}

                  <div className="text-xs text-gray-500 px-1">{msg.createdAtFormatted}</div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* แผงข้อความทักด่วน (เปิด/ปิดได้ ไม่เกะกะหน้าจอ) */}
      {showQuickPhrases && (
        <div className="p-3 bg-amber-50 border-t border-amber-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-amber-800">
              ⚡ แตะข้อความเพื่อส่งทันที (ไม่ต้องพิมพ์เอง):
            </span>
            <button
              type="button"
              onClick={() => setShowQuickPhrases(false)}
              className="text-xs font-bold text-gray-500"
            >
              ปิด ✕
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                disabled={isSending}
                onClick={() => handleSendMessage(null, phrase, 'quick')}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-amber-200 text-gray-800 text-sm font-bold shadow-2xs active:scale-95"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ตัวอย่างรูปที่จะส่ง หรือข้อความที่กำลังตอบกลับ */}
      {(pendingImage || replyTo) && (
        <div className="px-3.5 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {pendingImage && (
              <img
                src={pendingImage.dataUrl}
                alt="preview"
                className="w-14 h-14 rounded-xl object-cover border-2 border-white shadow-sm"
              />
            )}
            <div className="text-sm text-emerald-900 font-bold truncate">
              {pendingImage
                ? '📷 เลือกรูปแล้ว กดปุ่ม “ส่ง” ด้านล่างได้เลย!'
                : `↩️ ตอบ ${replyTo?.sender?.displayName}: ${replyTo?.text}`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPendingImage(null);
              setReplyTo(null);
            }}
            className="px-2.5 py-1 rounded-xl bg-white text-rose-600 font-bold text-xs shrink-0 border border-rose-200"
          >
            ยกเลิก
          </button>
        </div>
      )}

      {/* 3. แถบปุ่มเครื่องมือมีคำอธิบายชัดเจนทุกปุ่ม + ช่องพิมพ์ข้อความ */}
      <div className="p-2.5 bg-white border-t-2 border-emerald-100 space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleSelectImage}
          className="hidden"
        />

        {/* ปุ่มคำสั่งพร้อมตัวหนังสือกำกับ ไม่ต้องเดาไอคอน (4 ปุ่มใหญ่จัดเป็น 2x2 บนมือถือ / 4 ช่องบนจอใหญ่) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-2 px-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 active:scale-95"
          >
            <span className="text-lg">📷</span>
            <span>ส่งรูปภาพ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGiftModal(true)}
            className="py-2 px-2 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 text-pink-800 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 active:scale-95"
          >
            <span className="text-lg">🎁</span>
            <span>ส่งของขวัญ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowWeatherModal(true)}
            className="py-2 px-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 active:scale-95"
          >
            <span className="text-lg">🌤️</span>
            <span>ส่งฝุ่น/อากาศ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowQuickPhrases((prev) => !prev)}
            className={`py-2 px-2 rounded-xl border font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 active:scale-95 ${
              showQuickPhrases
                ? 'bg-amber-400 border-amber-400 text-white'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900'
            }`}
          >
            <span className="text-lg">⚡</span>
            <span>ข้อความด่วน</span>
          </button>
        </div>

        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="พิมพ์ข้อความตรงนี้..."
            className="flex-1 px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-2xl text-base focus:outline-none focus:border-emerald-500 focus:bg-white"
          />

          <button
            type="submit"
            disabled={isSending || (!text.trim() && !pendingImage)}
            className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-200 disabled:text-gray-400 text-white font-extrabold text-base shrink-0 active:scale-95 transition-all shadow-sm"
          >
            {isSending ? 'รอ...' : 'ส่ง ➤'}
          </button>
        </form>
      </div>

      {/* Lightbox ดูรูปเต็มจอ */}
      <Modal
        isOpen={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl('')}
        variant="media"
        ariaLabel="ดูรูปขนาดเต็ม"
      >
        <img
          src={lightboxUrl}
          alt="รูปขนาดเต็ม"
          className="max-w-full max-h-[85dvh] rounded-2xl object-contain"
        />
      </Modal>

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

      {/* Modal ส่งค่าฝุ่น PM2.5 & สภาพอากาศตรงที่อยู่ */}
      <WeatherShareModal
        isOpen={showWeatherModal}
        onClose={() => setShowWeatherModal(false)}
        mode="chat"
        onConfirmWeather={(w, note) => handleSendWeather(w, note)}
      />
    </div>
  );
}
