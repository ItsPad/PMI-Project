import React from 'react';

/**
 * แถบเมนูหลักด้านล่าง (4 ปุ่มใหญ่ ตัวหนังสือชัด สีตัดกันชัดเจนสำหรับผู้สูงอายุ)
 * ปุ่มที่กำลังเปิดอยู่จะเป็นพื้นสีเขียวเข้มเห็นชัดทันทีว่าอยู่หน้าไหน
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
      className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-emerald-100 shadow-[0_-6px_24px_rgba(16,185,129,0.12)] no-print pb-safe"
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
                  ? 'bg-emerald-500 text-white font-extrabold shadow-md shadow-emerald-200'
                  : 'text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 font-bold'
              }`}
            >
              <span className="text-2xl sm:text-3xl leading-none mb-1" aria-hidden="true">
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
