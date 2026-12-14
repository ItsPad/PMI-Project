import React, { useState, useEffect, useCallback } from 'react';
import { api } from './services/api';
import AvatarRenderer from './components/AvatarRenderer';
import ProfileSelection from './components/ProfileSelection';
import BottomNav from './components/BottomNav';
import FamilyHomeTab from './components/FamilyHomeTab';
import FamilyChat from './components/FamilyChat';
import GiftWalletTab from './components/GiftWalletTab';
import DashboardTab from './components/DashboardTab';
import FamilyBoard from './components/FamilyBoard';
import ProfileCustomizer from './components/ProfileCustomizer';
import NotificationCenter from './components/NotificationCenter';
import AdminPanel from './components/AdminPanel';
import PhotoAlbumModal from './components/PhotoAlbumModal';
import GiftCelebrationOverlay from './components/GiftCelebrationOverlay';

const FALLBACK_PROFILES = [
  { id: 'Nuch', displayName: 'คุณนุช', role: 'นางเอกของบ้าน', isAdmin: false },
  { id: 'Manun', displayName: 'คุณมนูญ', role: 'พระเอกของบ้าน', isAdmin: false },
  { id: 'Pong', displayName: 'คุณป้อง', role: 'สมาชิกครอบครัว', isAdmin: false },
  { id: 'Pad', displayName: 'คุณปัด', role: 'คนทำแอปสุดเก่ง', isAdmin: true },
];

const BackendLoadingScreen = () => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-emerald-50 text-emerald-900 p-4 font-Kanit bg-polka">
    <div className="bg-white/90 backdrop-blur-sm p-12 rounded-[3rem] shadow-xl shadow-emerald-200/50 border-4 border-white text-center max-w-sm w-full">
      <div className="text-7xl mb-6 animate-bounce">🏡</div>
      <div className="w-16 h-16 border-4 border-emerald-100 border-t-emerald-400 rounded-full animate-spin mx-auto mb-6" />
      <h1 className="text-2xl font-bold mb-2 text-emerald-700">กำลังเปิดประตูบ้าน...</h1>
      <p className="text-emerald-500 font-medium mb-2">รอแป๊บนึงนะจ๊ะ 💚</p>
      <p className="text-emerald-400 text-sm">
        (ถ้าไม่ได้เข้าใช้นาน อาจรอปลุกเซิร์ฟเวอร์ประมาณ 1 นาที)
      </p>
    </div>
  </div>
);

const BackendErrorScreen = ({ onRetry }) => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-rose-50 p-4 font-Kanit">
    <div className="bg-white p-12 rounded-[3rem] shadow-xl border-4 border-white text-center max-w-sm w-full">
      <div className="text-7xl mb-4">🥺</div>
      <h1 className="text-3xl font-bold mb-2 text-rose-500">สะดุดนิดหน่อย</h1>
      <p className="text-gray-500 mb-8 font-medium">
        ดูเหมือนเน็ตหรือเซิร์ฟเวอร์จะหลุด
        <br />
        ลองเชื่อมต่อใหม่อีกทีน้า
      </p>
      <button
        onClick={onRetry}
        className="w-full py-4 bg-emerald-400 hover:bg-emerald-500 text-white rounded-[2rem] font-bold text-xl shadow-lg shadow-emerald-200 active:scale-95 transition-all"
      >
        ลองใหม่อีกครั้ง 🔄
      </button>
    </div>
  </div>
);

function App() {
  const [backendStatus, setBackendStatus] = useState('checking');
  const [profiles, setProfiles] = useState(FALLBACK_PROFILES);
  const [loggedInProfile, setLoggedInProfile] = useState(null);

  // เปิดแอปมาทุกครั้งต้องกลับไปที่หน้าแรกที่มีบ้านตั้งอยู่ ('home') เสมอ!
  const [activeTab, setActiveTab] = useState('home'); // home | chat | gifts | health | customize | notifications
  const [activeChatRoomId, setActiveChatRoomId] = useState('family');
  const [healthSubTab, setHealthSubTab] = useState('my'); // my | family_bp

  const [showAdmin, setShowAdmin] = useState(() => window.location.pathname === '/admin');
  const [showAlbum, setShowAlbum] = useState(false);
  const [celebrationGift, setCelebrationGift] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  // ข้อมูลสุขภาพ (แท็บรอง) + แจ้งเตือน
  const [stats, setStats] = useState({
    avgSys: 0,
    avgDia: 0,
    avgPulse: 0,
    count: 0,
    streak: 0,
    assessment: '',
  });
  const [history, setHistory] = useState([]);
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadProfiles = useCallback(async () => {
    try {
      const list = await api.getProfiles();
      if (Array.isArray(list) && list.length > 0) {
        setProfiles(list);
        setLoggedInProfile((current) => {
          if (!current) return null;
          const fresh = list.find((p) => p.id === current.id);
          if (fresh) {
            localStorage.setItem('pmiProfile', JSON.stringify(fresh));
            return fresh;
          }
          return current;
        });
      }
    } catch (err) {
      console.warn('ดึงโปรไฟล์จาก API ไม่ได้ ใช้ค่าเริ่มต้นชั่วคราว:', err.message);
    }
  }, []);

  const checkBackendStatus = useCallback(async () => {
    setBackendStatus('checking');
    try {
      const res = await api.checkHealth();
      if (!res.ok) throw new Error('Backend not healthy');
      setBackendStatus('ready');
      loadProfiles();
    } catch {
      setBackendStatus('error');
    }
  }, [loadProfiles]);

  useEffect(() => {
    checkBackendStatus();
  }, [checkBackendStatus]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('pmiProfile');
      if (stored) {
        setLoggedInProfile(JSON.parse(stored));
        setActiveTab('home'); // กลับหน้าบ้านเสมอเมื่อเปิดแอป
      }
    } catch {
      localStorage.removeItem('pmiProfile');
    }
  }, []);

  const fetchPersonalHealth = useCallback(async (userId) => {
    if (!userId) return;
    setIsDashboardLoading(true);
    try {
      const [statsData, historyData] = await Promise.all([
        api.getStats(userId),
        api.getPressures(userId, 15),
      ]);
      setStats(statsData);
      setHistory(historyData);
    } catch (err) {
      console.error('โหลดข้อมูลสุขภาพไม่สำเร็จ:', err);
    } finally {
      setIsDashboardLoading(false);
    }
  }, []);

  const fetchUserNotifications = useCallback(async (userId) => {
    if (!userId) return;
    try {
      const data = await api.getUserNotifications(userId);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      console.warn('ดึงการแจ้งเตือนไม่สำเร็จ:', err.message);
    }
  }, []);

  // เชื่อม Presence + โหลดข้อมูลแจ้งเตือนและสุขภาพเบื้องหลัง
  useEffect(() => {
    if (backendStatus === 'ready' && loggedInProfile?.id) {
      fetchPersonalHealth(loggedInProfile.id);
      fetchUserNotifications(loggedInProfile.id);

      const es = new EventSource(api.getChatStreamUrl(loggedInProfile.id));
      es.addEventListener('connected', (ev) => {
        try {
          const d = JSON.parse(ev.data);
          if (Array.isArray(d.onlineUserIds)) setOnlineUserIds(d.onlineUserIds);
        } catch {
          // ignore
        }
      });
      es.addEventListener('presence', (ev) => {
        try {
          const d = JSON.parse(ev.data);
          if (Array.isArray(d.onlineUserIds)) setOnlineUserIds(d.onlineUserIds);
        } catch {
          // ignore
        }
      });
      es.addEventListener('new_message', () => {
        fetchUserNotifications(loggedInProfile.id);
      });

      const timer = setInterval(() => {
        fetchUserNotifications(loggedInProfile.id);
      }, 60 * 1000);

      return () => {
        es.close();
        clearInterval(timer);
      };
    }
  }, [backendStatus, loggedInProfile?.id, fetchPersonalHealth, fetchUserNotifications]);

  const handleSelectProfile = (profile) => {
    setLoggedInProfile(profile);
    localStorage.setItem('pmiProfile', JSON.stringify(profile));
    setActiveTab('home'); // เปิดเข้าหน้าบ้านเสมอ
  };

  const handleLogout = () => {
    setLoggedInProfile(null);
    localStorage.removeItem('pmiProfile');
    setActiveTab('home');
    loadProfiles();
  };

  const handleProfileUpdated = (updatedProfile) => {
    setLoggedInProfile(updatedProfile);
    localStorage.setItem('pmiProfile', JSON.stringify(updatedProfile));
    setProfiles((prev) =>
      prev.map((p) => (p.id === updatedProfile.id ? updatedProfile : p))
    );
  };

  const handleUnlockedItems = (newItems) => {
    if (!loggedInProfile) return;
    const merged = Array.from(
      new Set([...(loggedInProfile.unlockedItems || []), ...newItems])
    );
    handleProfileUpdated({ ...loggedInProfile, unlockedItems: merged });
  };

  const handleOpenChatRoom = (roomId) => {
    setActiveChatRoomId(roomId || 'family');
    setActiveTab('chat');
  };

  if (backendStatus === 'checking') return <BackendLoadingScreen />;
  if (backendStatus === 'error') return <BackendErrorScreen onRetry={checkBackendStatus} />;

  if (showAdmin) {
    return (
      <AdminPanel
        onClose={() => {
          setShowAdmin(false);
          if (window.location.pathname === '/admin') {
            window.history.replaceState({}, '', '/');
          }
          loadProfiles();
        }}
      />
    );
  }

  if (!loggedInProfile) {
    return (
      <ProfileSelection
        profiles={profiles}
        onSelectProfile={handleSelectProfile}
        onOpenAdmin={() => setShowAdmin(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-polka font-Kanit pb-28">
      {/* Header ด้านบน: อวตาร + กระดิ่งแจ้งเตือน + หลังบ้าน + สลับโปรไฟล์ */}
      <header className="bg-white/90 backdrop-blur-md px-4 py-3 shadow-sm sticky top-0 z-20 rounded-b-[2rem] border-b border-emerald-50 no-print">
        <div className="max-w-xl mx-auto flex justify-between items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 text-left group min-w-0"
            title="กลับหน้าบ้าน"
          >
            <AvatarRenderer
              avatar={loggedInProfile.avatar}
              size={48}
              className="group-hover:scale-105 transition-transform"
            />
            <div className="min-w-0">
              <div className="text-xs text-emerald-500 font-bold">🏡 บ้านของเรา</div>
              <div className="text-lg font-extrabold text-gray-800 truncate">
                {loggedInProfile.displayName || loggedInProfile.name}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* กระดิ่งแจ้งเตือน */}
            <button
              type="button"
              onClick={() => {
                setActiveTab(activeTab === 'notifications' ? 'home' : 'notifications');
                fetchUserNotifications(loggedInProfile.id);
              }}
              className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors text-lg ${
                activeTab === 'notifications'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-600'
              }`}
              title="กล่องแจ้งเตือน"
            >
              🔔
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* ปุ่มเข้าหลังบ้านส่งแจ้งเตือน */}
            <button
              type="button"
              onClick={() => setShowAdmin(true)}
              className="w-10 h-10 bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-emerald-700 rounded-full flex items-center justify-center transition-colors text-lg"
              title="ระบบหลังบ้านส่งแจ้งเตือน"
            >
              ⚙️
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 h-10 bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-500 rounded-full flex items-center justify-center transition-colors text-xs font-bold"
              title="เปลี่ยนโปรไฟล์"
            >
              สลับคน
            </button>
          </div>
        </div>
      </header>

      {/* เนื้อหาหลักตามแท็บ */}
      <main className="max-w-xl mx-auto p-4 mt-1">
        {activeTab === 'home' && (
          <FamilyHomeTab
            currentProfile={loggedInProfile}
            profiles={profiles}
            onlineUserIds={onlineUserIds}
            onOpenChatRoom={handleOpenChatRoom}
            onOpenAlbum={() => setShowAlbum(true)}
            onGoToHealth={() => setActiveTab('health')}
            onProfileUpdated={handleProfileUpdated}
            onGiftCelebration={(g) => setCelebrationGift(g)}
          />
        )}

        {activeTab === 'chat' && (
          <FamilyChat
            currentProfile={loggedInProfile}
            profiles={profiles}
            initialRoomId={activeChatRoomId}
            onRoomChange={setActiveChatRoomId}
            onGiftCelebration={(g) => setCelebrationGift(g)}
            onOpenAlbum={() => setShowAlbum(true)}
          />
        )}

        {activeTab === 'gifts' && (
          <GiftWalletTab
            currentProfile={loggedInProfile}
            profiles={profiles}
            onGiftCelebration={(g) => setCelebrationGift(g)}
          />
        )}

        {/* แท็บสุขภาพ (ฟีเจอร์รอง — ยังครบทั้งบันทึกส่วนตัวและดูภาพรวมความดันบ้าน) */}
        {activeTab === 'health' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl shadow-sm border border-emerald-50 no-print">
              <button
                type="button"
                onClick={() => setHealthSubTab('my')}
                className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
                  healthSubTab === 'my'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-gray-500 hover:bg-emerald-50'
                }`}
              >
                📝 บันทึกความดันของฉัน
              </button>
              <button
                type="button"
                onClick={() => setHealthSubTab('family_bp')}
                className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
                  healthSubTab === 'family_bp'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-gray-500 hover:bg-emerald-50'
                }`}
              >
                🩺 สุขภาพทุกคนในบ้าน
              </button>
            </div>

            {healthSubTab === 'my' ? (
              <DashboardTab
                profile={loggedInProfile}
                stats={stats}
                history={history}
                isLoading={isDashboardLoading}
                onDataChanged={() => {
                  fetchPersonalHealth(loggedInProfile.id);
                  fetchUserNotifications(loggedInProfile.id);
                }}
                onUnlockedItems={handleUnlockedItems}
              />
            ) : (
              <FamilyBoard
                currentProfile={loggedInProfile}
                onGoToLog={() => setHealthSubTab('my')}
              />
            )}
          </div>
        )}

        {activeTab === 'customize' && (
          <ProfileCustomizer
            profile={loggedInProfile}
            streak={stats.streak || 0}
            onProfileUpdated={handleProfileUpdated}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationCenter
            profile={loggedInProfile}
            notifications={notifications}
            unreadCount={unreadCount}
            onRefresh={() => fetchUserNotifications(loggedInProfile.id)}
          />
        )}
      </main>

      {/* Modal อัลบั้มความทรงจำ */}
      <PhotoAlbumModal
        isOpen={showAlbum}
        onClose={() => setShowAlbum(false)}
        currentProfile={loggedInProfile}
      />

      {/* เอฟเฟกต์ฉลองส่งของขวัญ */}
      <GiftCelebrationOverlay
        gift={celebrationGift}
        onClose={() => setCelebrationGift(null)}
      />

      {/* แถบเมนูด้านล่าง (5 แท็บ Communication-First) */}
      <BottomNav
        activeTab={activeTab === 'notifications' ? 'home' : activeTab}
        onChangeTab={(nextTab) => setActiveTab(nextTab)}
      />
    </div>
  );
}

export default App;
