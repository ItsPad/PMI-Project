import React from 'react';

/**
 * แถบเมนูหลักด้านล่าง (4 ปุ่มใหญ่ ตัวหนังสือชัด สีตัดกันชัดเจนสำหรับผู้สูงอายุ)
 * ปุ่มที่กำลังเปิดอยู่: พื้นเขียวอ่อน ตัวหนังสือเขียวเข้มหนา
 */
export default function BottomNav({ activeTab, onChangeTab }) {
  const tabs = [
    { id: 'home', icon: '🏡', label: 'หน้าบ้าน' },
    { id: 'chat', icon: '💬', label: 'พูดคุย' },
    { id: 'gifts', icon: '🎁', label: 'ของขวัญ' },
    { id: 'me', icon: '👤', label: 'เมนูของฉัน' },
  ];

  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 no-print pb-safe"
    >
      <div className="max-w-xl mx-auto grid grid-cols-4 gap-1.5 px-2.5 pt-2 pb-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onChangeTab(tab.id)}
              className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all active:scale-95 min-h-[64px] ${
                isActive
                  ? 'bg-emerald-50 text-emerald-800 font-extrabold'
                  : 'text-gray-600 hover:bg-gray-50 font-bold'
              }`}
            >
              <span
                className={`text-2xl sm:text-3xl leading-none mb-1 transition-transform ${isActive ? 'scale-110' : 'opacity-80'}`}
                aria-hidden="true"
              >
                {tab.icon}
              </span>
              <span className="text-xs sm:text-sm tracking-tight leading-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
