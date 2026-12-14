import React from 'react';

export default function BottomNav({ activeTab, onChangeTab }) {
  const tabs = [
    { id: 'home', icon: '🏡', label: 'หน้าบ้าน' },
    { id: 'chat', icon: '💬', label: 'แชท' },
    { id: 'gifts', icon: '🎁', label: 'ของขวัญ' },
    { id: 'health', icon: '🩺', label: 'สุขภาพ' },
    { id: 'customize', icon: '🎨', label: 'แต่งตัว' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t-2 border-emerald-50 shadow-[0_-4px_20px_rgba(16,185,129,0.08)] no-print pb-safe">
      <div className="max-w-xl mx-auto grid grid-cols-5 px-1.5 pt-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all active:scale-95 ${
                isActive
                  ? 'bg-emerald-50 text-emerald-600 font-bold'
                  : 'text-gray-400 hover:text-emerald-500 font-medium'
              }`}
            >
              <span
                className={`text-2xl leading-none mb-1 ${
                  isActive ? 'scale-110' : ''
                } transition-transform`}
              >
                {tab.icon}
              </span>
              <span className="text-[11px]">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
