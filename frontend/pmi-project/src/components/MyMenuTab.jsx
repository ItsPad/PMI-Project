import React, { useState } from 'react';
import ProfileCustomizer from './ProfileCustomizer';
import DashboardTab from './DashboardTab';
import FamilyBoard from './FamilyBoard';
import AvatarRenderer from './AvatarRenderer';

/**
 * แท็บ "👤 เมนูของฉัน" — รวมเมนูรองไว้เป็นระเบียบด้วย 3 แท็บย่อยขนาดใหญ่:
 * 1. 🎨 แต่งตัว & ชื่อเล่น
 * 2. 🩺 สุขภาพ / ความดัน (ฟีเจอร์รอง)
 * 3. ⚙️ ตั้งค่า & สลับคน (แจ้งเตือน / เปลี่ยนโปรไฟล์ / หลังบ้านแอดมิน)
 */
export default function MyMenuTab({
  profile,
  stats,
  history,
  isHealthLoading,
  unreadCount = 0,
  initialSubTab = 'customize',
  onProfileUpdated,
  onHealthDataChanged,
  onUnlockedItems,
  onOpenNotifications,
  onSwitchProfile,
  onOpenAdmin,
}) {
  const [subTab, setSubTab] = useState(initialSubTab); // customize | health | settings
  const [healthView, setHealthView] = useState('my'); // my | family_bp

  return (
    <div className="space-y-4">
      {/* แถบแท็บเมนูย่อย 3 ปุ่มใหญ่ชัดเจน */}
      <div className="bg-white p-2 rounded-[1.8rem] shadow-sm border-2 border-emerald-100 no-print">
        <div className="text-center text-xs font-bold text-gray-500 mb-1.5">
          👇 เลือกเมนูของฉัน
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'customize', icon: '🎨', label: 'แต่งตัว/ชื่อ' },
            { id: 'health', icon: '🩺', label: 'จดความดัน' },
            { id: 'settings', icon: '⚙️', label: 'สลับคน/ตั้งค่า' },
          ].map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`py-3 px-2 rounded-2xl flex flex-col items-center justify-center transition-all active:scale-95 ${
                  active
                    ? 'bg-emerald-500 text-white font-extrabold shadow-sm'
                    : 'bg-gray-50 text-gray-700 hover:bg-emerald-50 font-bold'
                }`}
              >
                <span className="text-2xl mb-1">{tab.icon}</span>
                <span className="text-xs sm:text-sm leading-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. แต่งตัวและตั้งชื่อเล่น */}
      {subTab === 'customize' && (
        <ProfileCustomizer
          profile={profile}
          streak={stats.streak || 0}
          onProfileUpdated={onProfileUpdated}
        />
      )}

      {/* 2. มุมสุขภาพ & จดความดัน (ฟีเจอร์รอง) */}
      {subTab === 'health' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 bg-white p-2 rounded-2xl shadow-xs border border-emerald-100 no-print">
            <button
              type="button"
              onClick={() => setHealthView('my')}
              className={`py-3 rounded-xl text-sm font-extrabold transition-all ${
                healthView === 'my'
                  ? 'bg-emerald-100 text-emerald-800 border-2 border-emerald-400'
                  : 'bg-gray-50 text-gray-600'
              }`}
            >
              📝 จดความดันของฉัน
            </button>
            <button
              type="button"
              onClick={() => setHealthView('family_bp')}
              className={`py-3 rounded-xl text-sm font-extrabold transition-all ${
                healthView === 'family_bp'
                  ? 'bg-emerald-100 text-emerald-800 border-2 border-emerald-400'
                  : 'bg-gray-50 text-gray-600'
              }`}
            >
              👨‍👩‍👧‍👦 ดูความดันทั้งบ้าน
            </button>
          </div>

          {healthView === 'my' ? (
            <DashboardTab
              profile={profile}
              stats={stats}
              history={history}
              isLoading={isHealthLoading}
              onDataChanged={onHealthDataChanged}
              onUnlockedItems={onUnlockedItems}
            />
          ) : (
            <FamilyBoard
              currentProfile={profile}
              onGoToLog={() => setHealthView('my')}
            />
          )}
        </div>
      )}

      {/* 3. ตั้งค่า & สลับโปรไฟล์ (ปุ่มใหญ่ ชัดเจน ไม่รก Header) */}
      {subTab === 'settings' && (
        <div className="bg-white p-6 rounded-[2.2rem] shadow-sm border-4 border-white space-y-4">
          <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
            <AvatarRenderer avatar={profile.avatar} size={72} />
            <div>
              <div className="text-xs font-bold text-emerald-600">กำลังใช้งานในชื่อ</div>
              <div className="text-2xl font-extrabold text-gray-800">
                {profile.displayName || profile.name}
              </div>
              <div className="text-sm text-gray-500">{profile.role || 'สมาชิกครอบครัว'}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenNotifications}
            className="w-full p-4 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 text-amber-900 font-extrabold text-lg flex items-center justify-between active:scale-98"
          >
            <span className="flex items-center gap-3">
              <span className="text-2xl">🔔</span>
              <span>เปิดกล่องแจ้งเตือน</span>
            </span>
            {unreadCount > 0 ? (
              <span className="px-3 py-1 rounded-full bg-rose-500 text-white text-sm">
                ใหม่ {unreadCount}
              </span>
            ) : (
              <span>➜</span>
            )}
          </button>

          <button
            type="button"
            onClick={onSwitchProfile}
            className="w-full p-4 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 text-sky-900 font-extrabold text-lg flex items-center justify-between active:scale-98"
          >
            <span className="flex items-center gap-3">
              <span className="text-2xl">🔄</span>
              <span>สลับเป็นคนอื่นในบ้าน</span>
            </span>
            <span>➜</span>
          </button>

          <div className="pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full p-4 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-base flex items-center justify-between active:scale-98"
            >
              <span className="flex items-center gap-3">
                <span className="text-xl">🔐</span>
                <span>ระบบหลังบ้านส่งแจ้งเตือน (แอดมิน)</span>
              </span>
              <span>➜</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
