import React from 'react';
import AvatarRenderer from './AvatarRenderer';

export default function ProfileSelection({ profiles, onSelectProfile, onOpenAdmin }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-polka p-4 font-Kanit relative">
      {/* ปุ่มเข้าหลังบ้านมุมขวาบน (แยกไว้มุมบนไม่กวนสายตา) */}
      <button
        type="button"
        onClick={onOpenAdmin}
        className="fixed top-4 right-4 px-4 py-2 bg-white/95 hover:bg-emerald-50 text-gray-600 rounded-full shadow-sm border-2 border-gray-200 text-sm font-bold flex items-center gap-1.5 transition-all active:scale-95"
      >
        <span>⚙️</span>
        <span>ตั้งค่าหลังบ้าน</span>
      </button>

      <div className="w-full max-w-md pt-12 pb-8">
        <div className="text-center mb-7">
          <div className="text-6xl mb-3">🏡💚</div>
          <h1 className="text-3xl sm:text-4xl font-extrabold mb-2 text-emerald-700">
            บ้านของเรา
          </h1>
          <div className="inline-block bg-amber-100 text-amber-900 px-4 py-2 rounded-2xl text-base font-bold shadow-xs">
            👇 แตะที่ชื่อของคุณเพื่อเข้าบ้านเลยจ้า
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {profiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              onClick={() => onSelectProfile(profile)}
              className="group flex items-center p-4 bg-white rounded-[2rem] shadow-md hover:shadow-xl border-4 border-emerald-100 hover:border-emerald-400 transition-all active:scale-98 text-left relative"
            >
              <div className="mr-4 shrink-0">
                <AvatarRenderer avatar={profile.avatar} size={80} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-2xl font-extrabold text-gray-800 truncate">
                  {profile.displayName || profile.name}
                </div>
                <div className="text-base text-gray-500 font-medium truncate mt-0.5">
                  {profile.role || 'สมาชิกครอบครัว'}
                </div>
              </div>

              <div className="shrink-0 bg-emerald-500 group-hover:bg-emerald-600 text-white px-4 py-2.5 rounded-2xl font-bold text-base shadow-sm">
                เข้าบ้าน ➜
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
