import React from 'react';
import AvatarRenderer from './AvatarRenderer';

export default function ProfileSelection({ profiles, onSelectProfile, onOpenAdmin }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-polka p-4 font-Kanit relative">
      {/* ปุ่มเข้าหลังบ้านมุมขวาบน */}
      <button
        onClick={onOpenAdmin}
        className="fixed top-4 right-4 px-4 py-2 bg-white/90 hover:bg-emerald-50 text-emerald-700 rounded-full shadow-sm border-2 border-emerald-100 text-sm font-bold flex items-center gap-1.5 transition-all active:scale-95"
      >
        <span>⚙️</span>
        <span>หลังบ้านแจ้งเตือน</span>
      </button>

      <div className="w-full max-w-md pt-10 pb-8">
        <div className="text-center mb-8">
          <div className="text-6xl mb-3">🏡💚</div>
          <h1 className="text-4xl font-extrabold mb-2 text-emerald-600 drop-shadow-sm">
            สมุดสุขภาพบ้านเรา
          </h1>
          <p className="text-base text-emerald-600/80 font-medium">
            เลือกตัวละครของคุณเพื่อเช็คอินและดูแลกันวันนี้!
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {profiles.map((profile) => (
            <button
              key={profile.id}
              onClick={() => onSelectProfile(profile)}
              className="group flex items-center p-4 bg-white rounded-[2.2rem] shadow-sm hover:shadow-xl hover:shadow-emerald-100 border-4 border-white hover:border-emerald-200 transition-all active:scale-95 text-left overflow-hidden relative"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-bl-full -z-10 group-hover:bg-emerald-100 transition-colors" />

              <div className="mr-4 shrink-0 transform group-hover:scale-105 transition-transform">
                <AvatarRenderer avatar={profile.avatar} size={76} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold text-gray-800 truncate">
                    {profile.displayName || profile.name}
                  </span>
                  {profile.isAdmin && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-600 font-bold shrink-0">
                      ผู้ดูแล
                    </span>
                  )}
                </div>
                <div className="text-sm text-emerald-600 font-medium truncate mt-0.5">
                  {profile.role || 'สมาชิกครอบครัว'}
                </div>
              </div>

              <div className="text-2xl text-emerald-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all pr-1">
                ➜
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
