import React, { useState } from 'react';
import ProfileCustomizer from './ProfileCustomizer';
import DashboardTab from './DashboardTab';
import FamilyBoard from './FamilyBoard';
import AvatarRenderer from './AvatarRenderer';
import SegmentedTabs from './ui/SegmentedTabs';
import { useConfirm } from './ui/UIProvider';

/**
 * แท็บ "👤 เมนูของฉัน" — รวมเมนูรองไว้ในแถบเดียว (ไม่ซ้อนแท็บหลายชั้น):
 * 1. 🎨 แต่งตัว & ชื่อเล่น
 * 2. 🩺 จดความดันของฉัน
 * 3. 📊 ความดันทั้งบ้าน
 * 4. ⚙️ ตั้งค่า & สลับคน
 */
const MENU_TABS = [
  { id: 'customize', icon: '🎨', label: 'แต่งตัว' },
  { id: 'health', icon: '🩺', label: 'ความดัน' },
  { id: 'family_bp', icon: '📊', label: 'ทั้งบ้าน' },
  { id: 'settings', icon: '⚙️', label: 'ตั้งค่า' },
];

export default function MyMenuTab({
  profile,
  stats,
  history,
  isHealthLoading,
  initialSubTab = 'customize',
  onProfileUpdated,
  onHealthDataChanged,
  onUnlockedItems,
  onSwitchProfile,
  onOpenAdmin,
}) {
  const [subTab, setSubTab] = useState(initialSubTab); // customize | health | family_bp | settings
  const confirm = useConfirm();

  const handleSwitchProfile = async () => {
    const ok = await confirm({
      icon: '🔄',
      title: 'สลับเป็นคนอื่นในบ้าน?',
      message: 'จะกลับไปหน้าเลือกชื่อ แล้วแตะชื่อคนที่จะใช้ต่อ',
      confirmText: 'สลับคน',
    });
    if (ok) onSwitchProfile?.();
  };

  return (
    <div className="space-y-4">
      <SegmentedTabs ariaLabel="เมนูของฉัน" tabs={MENU_TABS} value={subTab} onChange={setSubTab} />

      {/* 1. แต่งตัวและตั้งชื่อเล่น */}
      {subTab === 'customize' && (
        <ProfileCustomizer
          profile={profile}
          streak={stats.streak || 0}
          onProfileUpdated={onProfileUpdated}
        />
      )}

      {/* 2. จดความดันของฉัน */}
      {subTab === 'health' && (
        <DashboardTab
          profile={profile}
          stats={stats}
          history={history}
          isLoading={isHealthLoading}
          onDataChanged={onHealthDataChanged}
          onUnlockedItems={onUnlockedItems}
        />
      )}

      {/* 3. ความดันทั้งบ้าน */}
      {subTab === 'family_bp' && (
        <FamilyBoard currentProfile={profile} onGoToLog={() => setSubTab('health')} />
      )}

      {/* 4. ตั้งค่า & สลับโปรไฟล์ (ปุ่มใหญ่ ชัดเจน ไม่รก Header) */}
      {subTab === 'settings' && (
        <div className="bg-white p-6 rounded-card shadow-sm border-4 border-white space-y-4">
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
            onClick={handleSwitchProfile}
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
