import React from 'react';

const TONES = {
  emerald: {
    active: 'bg-emerald-500 text-white shadow-sm',
    idle: 'text-gray-700 hover:bg-emerald-50',
    sub: 'text-emerald-50',
  },
  pink: {
    active: 'bg-pink-500 text-white shadow-sm',
    idle: 'text-gray-700 hover:bg-pink-50',
    sub: 'text-pink-50',
  },
};

/**
 * แถบสลับหมวดย่อยแบบเดียวกันทั้งแอป
 * tabs: [{ id, label, icon?, sub? }]
 */
export default function SegmentedTabs({ tabs, value, onChange, tone = 'emerald', ariaLabel, className = '' }) {
  const colors = TONES[tone] || TONES.emerald;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`grid gap-1.5 bg-white p-1.5 rounded-2xl shadow-sm border border-gray-200 no-print ${className}`}
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`min-h-[52px] py-2 px-1.5 rounded-xl flex flex-col items-center justify-center text-center font-bold transition-colors active:scale-95 ${
              active ? colors.active : colors.idle
            }`}
          >
            <span className="flex items-center gap-1.5 text-sm leading-tight">
              {tab.icon && (
                <span className="text-lg" aria-hidden="true">
                  {tab.icon}
                </span>
              )}
              <span>{tab.label}</span>
            </span>
            {tab.sub !== undefined && (
              <span className={`text-xs mt-0.5 ${active ? colors.sub : 'text-gray-500'}`}>{tab.sub}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
