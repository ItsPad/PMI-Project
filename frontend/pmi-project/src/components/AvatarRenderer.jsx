import React from 'react';
import { DEFAULT_AVATAR } from '../utils/avatarCatalog';

/**
 * คอมโพเนนต์วาดตัวละครอวตารครอบครัวแบบ Layered SVG
 * ปรับแต่งได้ครบ: สีผิว, ทรงผม, สีผม, ชุด, สีชุด, แว่นตา, หมวก, พื้นหลัง และกรอบ
 */
export default function AvatarRenderer({ avatar, size = 80, className = '' }) {
  const cfg = { ...DEFAULT_AVATAR, ...(avatar || {}) };
  const clipId = React.useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 select-none ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Avatar"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="60" cy="60" r="54" />
        </clipPath>
        <linearGradient id={`${clipId}-rainbow`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="25%" stopColor="#F59E0B" />
          <stop offset="50%" stopColor="#10B981" />
          <stop offset="75%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>

      {/* พื้นหลังวงกลม */}
      <circle cx="60" cy="60" r="54" fill={cfg.bgColor} />

      {/* ลวดลายพื้นหลังบางเบา */}
      {cfg.frame === 'dots' && (
        <g clipPath={`url(#${clipId})`} opacity="0.35" fill="#ffffff">
          <circle cx="24" cy="28" r="5" />
          <circle cx="96" cy="30" r="6" />
          <circle cx="22" cy="78" r="4" />
          <circle cx="100" cy="76" r="5" />
          <circle cx="44" cy="18" r="3" />
          <circle cx="80" cy="20" r="3.5" />
        </g>
      )}

      <g clipPath={`url(#${clipId})`}>
        {/* --- Layer 1: ผมด้านหลัง (สำหรับผมยาว / บ๊อบ / มวย / หยิก) --- */}
        {cfg.hairStyle === 'long' && (
          <path
            d="M27 56 C25 78, 26 102, 34 116 L86 116 C94 102, 95 78, 93 56 C91 34, 78 24, 60 24 C42 24, 29 34, 27 56 Z"
            fill={cfg.hairColor}
          />
        )}
        {cfg.hairStyle === 'bob' && (
          <path
            d="M28 56 C27 72, 31 86, 39 88 L81 88 C89 86, 93 72, 92 56 C90 36, 78 25, 60 25 C42 25, 30 36, 28 56 Z"
            fill={cfg.hairColor}
          />
        )}
        {cfg.hairStyle === 'bun' && (
          <g fill={cfg.hairColor}>
            <circle cx="60" cy="22" r="14" />
            <ellipse cx="60" cy="48" rx="31" ry="24" />
          </g>
        )}
        {cfg.hairStyle === 'curly' && (
          <g fill={cfg.hairColor}>
            <circle cx="32" cy="48" r="14" />
            <circle cx="88" cy="48" r="14" />
            <circle cx="34" cy="66" r="12" />
            <circle cx="86" cy="66" r="12" />
            <circle cx="44" cy="32" r="14" />
            <circle cx="76" cy="32" r="14" />
            <circle cx="60" cy="27" r="15" />
          </g>
        )}

        {/* --- Layer 2: ลำตัวและชุดเสื้อผ้า --- */}
        <g>
          {/* คอ */}
          <rect x="52" y="74" width="16" height="16" rx="7" fill={cfg.skinColor} />
          <path d="M52 80 Q60 85 68 80 L68 84 Q60 89 52 84 Z" fill="#00000014" />

          {/* โครงเสื้อหลัก */}
          <path
            d="M22 118 C24 94, 38 86, 60 86 C82 86, 96 94, 98 118 Z"
            fill={cfg.outfitColor}
          />

          {/* ดีเทลตามชนิดชุด */}
          {cfg.outfit === 'tshirt' && (
            <path d="M48 86 Q60 97 72 86" fill="none" stroke="#ffffffaa" strokeWidth="3" strokeLinecap="round" />
          )}

          {cfg.outfit === 'sweater' && (
            <g>
              <path d="M45 87 Q60 95 75 87" fill="none" stroke="#ffffff88" strokeWidth="4" strokeLinecap="round" />
              <line x1="34" y1="103" x2="86" y2="103" stroke="#ffffff55" strokeWidth="3" strokeDasharray="5 5" />
              <line x1="30" y1="112" x2="90" y2="112" stroke="#ffffff55" strokeWidth="3" strokeDasharray="5 5" />
            </g>
          )}

          {cfg.outfit === 'collar' && (
            <g>
              <polygon points="48,86 60,98 52,102 44,91" fill="#ffffff" />
              <polygon points="72,86 60,98 68,102 76,91" fill="#ffffff" />
              <circle cx="60" cy="105" r="2.2" fill="#ffffffcc" />
              <circle cx="60" cy="113" r="2.2" fill="#ffffffcc" />
            </g>
          )}

          {cfg.outfit === 'overalls' && (
            <g>
              <path d="M22 118 C24 94, 38 86, 60 86 C82 86, 96 94, 98 118 Z" fill="#ffffff" />
              <rect x="40" y="96" width="40" height="24" rx="4" fill={cfg.outfitColor} />
              <rect x="42" y="86" width="7" height="16" rx="2" fill={cfg.outfitColor} />
              <rect x="71" y="86" width="7" height="16" rx="2" fill={cfg.outfitColor} />
              <circle cx="45.5" cy="100" r="2.3" fill="#FDE68A" />
              <circle cx="74.5" cy="100" r="2.3" fill="#FDE68A" />
            </g>
          )}

          {cfg.outfit === 'scarf' && (
            <g>
              <rect x="38" y="83" width="44" height="12" rx="6" fill="#F43F5E" />
              <path d="M64 90 L75 90 L78 114 L67 112 Z" fill="#E11D48" />
              <line x1="44" y1="89" x2="76" y2="89" stroke="#FDA4AF" strokeWidth="2" strokeDasharray="4 4" />
            </g>
          )}

          {cfg.outfit === 'royal' && (
            <g>
              <polygon points="60,86 50,118 70,118" fill="#ffffff" />
              <polygon points="56,93 64,93 60,98" fill="#F59E0B" />
              <polygon points="56,102 64,102 60,97" fill="#F59E0B" />
              <circle cx="60" cy="97.5" r="2.2" fill="#FDE68A" />
              <path d="M46 87 L56 108 L45 103 Z" fill="#00000022" />
              <path d="M74 87 L64 108 L75 103 Z" fill="#00000022" />
            </g>
          )}
        </g>

        {/* --- Layer 3: หูและใบหน้า --- */}
        <circle cx="33" cy="59" r="6" fill={cfg.skinColor} />
        <circle cx="87" cy="59" r="6" fill={cfg.skinColor} />
        <ellipse cx="60" cy="58" rx="27" ry="26" fill={cfg.skinColor} />

        {/* แก้มชมพู */}
        <ellipse cx="43" cy="64" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.65" />
        <ellipse cx="77" cy="64" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.65" />

        {/* ตา + ประกายตา */}
        <circle cx="49" cy="56" r="3.6" fill="#1E293B" />
        <circle cx="71" cy="56" r="3.6" fill="#1E293B" />
        <circle cx="50.3" cy="54.8" r="1.2" fill="#ffffff" />
        <circle cx="72.3" cy="54.8" r="1.2" fill="#ffffff" />

        {/* คิ้ว */}
        <path d="M44 49 Q49 47 54 49" fill="none" stroke={cfg.hairColor} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <path d="M66 49 Q71 47 76 49" fill="none" stroke={cfg.hairColor} strokeWidth="2" strokeLinecap="round" opacity="0.7" />

        {/* รอยยิ้มอบอุ่น */}
        <path
          d="M52 67 Q60 74 68 67"
          fill="none"
          stroke="#9A3412"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* --- Layer 4: ทรงผมด้านหน้า --- */}
        {cfg.hairStyle === 'short' && (
          <path
            d="M32 54 C32 34, 45 26, 60 26 C75 26, 88 34, 88 54 C84 44, 74 40, 60 40 C46 40, 36 44, 32 54 Z"
            fill={cfg.hairColor}
          />
        )}
        {cfg.hairStyle === 'parted' && (
          <path
            d="M32 55 C31 35, 45 25, 62 25 C77 25, 89 35, 88 55 C84 46, 77 41, 68 41 C56 41, 49 36, 46 33 C43 41, 38 47, 32 55 Z"
            fill={cfg.hairColor}
          />
        )}
        {cfg.hairStyle === 'bob' && (
          <path
            d="M32 53 C32 34, 45 26, 60 26 C75 26, 88 34, 88 53 C82 43, 71 40, 60 41 C49 40, 38 43, 32 53 Z"
            fill={cfg.hairColor}
          />
        )}
        {cfg.hairStyle === 'long' && (
          <path
            d="M32 54 C32 34, 45 26, 60 26 C75 26, 88 34, 88 54 C82 43, 72 39, 60 39 C48 39, 38 43, 32 54 Z"
            fill={cfg.hairColor}
          />
        )}
        {cfg.hairStyle === 'bun' && (
          <path
            d="M33 53 C34 36, 46 28, 60 28 C74 28, 86 36, 87 53 C81 42, 71 39, 60 39 C49 39, 39 42, 33 53 Z"
            fill={cfg.hairColor}
          />
        )}
        {cfg.hairStyle === 'curly' && (
          <g fill={cfg.hairColor}>
            <circle cx="44" cy="39" r="9" />
            <circle cx="60" cy="36" r="10" />
            <circle cx="76" cy="39" r="9" />
          </g>
        )}
        {cfg.hairStyle === 'spiky' && (
          <path
            d="M32 52 L35 35 L45 38 L51 22 L61 33 L70 21 L76 36 L86 33 L88 52 C82 43, 72 41, 60 41 C48 41, 38 43, 32 52 Z"
            fill={cfg.hairColor}
          />
        )}

        {/* --- Layer 5: แว่นตา (Eyewear) --- */}
        {cfg.eyewear === 'round' && (
          <g stroke="#334155" strokeWidth="2.4" fill="#ffffff44">
            <circle cx="48" cy="56" r="8.5" />
            <circle cx="72" cy="56" r="8.5" />
            <line x1="56.5" y1="56" x2="63.5" y2="56" />
          </g>
        )}
        {cfg.eyewear === 'square' && (
          <g stroke="#334155" strokeWidth="2.4" fill="#ffffff44">
            <rect x="39" y="49" width="18" height="13" rx="3" />
            <rect x="63" y="49" width="18" height="13" rx="3" />
            <line x1="57" y1="55" x2="63" y2="55" />
          </g>
        )}
        {cfg.eyewear === 'sunglasses' && (
          <g>
            <rect x="38" y="49" width="19" height="13" rx="4" fill="#1E293B" />
            <rect x="63" y="49" width="19" height="13" rx="4" fill="#1E293B" />
            <line x1="57" y1="54" x2="63" y2="54" stroke="#1E293B" strokeWidth="2.6" />
            <line x1="42" y1="52" x2="47" y2="57" stroke="#ffffff55" strokeWidth="2" strokeLinecap="round" />
            <line x1="67" y1="52" x2="72" y2="57" stroke="#ffffff55" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {cfg.eyewear === 'heart' && (
          <g stroke="#F43F5E" strokeWidth="2.2" fill="#FDA4AF55">
            <path d="M48 63 C41 58, 39 51, 44 49 C46.5 48, 48 51, 48 51 C48 51, 49.5 48, 52 49 C57 51, 55 58, 48 63 Z" />
            <path d="M72 63 C65 58, 63 51, 68 49 C70.5 48, 72 51, 72 51 C72 51, 73.5 48, 76 49 C81 51, 79 58, 72 63 Z" />
            <line x1="56" y1="54" x2="64" y2="54" />
          </g>
        )}

        {/* --- Layer 6: หมวกและเครื่องประดับหัว (Headwear) --- */}
        {cfg.headwear === 'bow' && (
          <g transform="translate(76, 28) rotate(18)">
            <ellipse cx="-8" cy="0" rx="8" ry="5.5" fill="#F43F5E" />
            <ellipse cx="8" cy="0" rx="8" ry="5.5" fill="#F43F5E" />
            <circle cx="0" cy="0" r="4" fill="#FDA4AF" />
          </g>
        )}

        {cfg.headwear === 'flower' && (
          <g transform="translate(83, 38)">
            <circle cx="0" cy="-6" r="4.5" fill="#F472B6" />
            <circle cx="6" cy="-1" r="4.5" fill="#F472B6" />
            <circle cx="4" cy="5" r="4.5" fill="#F472B6" />
            <circle cx="-4" cy="5" r="4.5" fill="#F472B6" />
            <circle cx="-6" cy="-1" r="4.5" fill="#F472B6" />
            <circle cx="0" cy="0" r="3.5" fill="#FDE047" />
          </g>
        )}

        {cfg.headwear === 'cap' && (
          <g>
            <path d="M32 39 C34 21, 86 21, 88 39 Z" fill="#2563EB" />
            <path d="M30 39 Q60 32 95 40 Q88 45 60 42 Q38 42 30 39 Z" fill="#1D4ED8" />
            <circle cx="60" cy="24" r="3" fill="#93C5FD" />
          </g>
        )}

        {cfg.headwear === 'beanie' && (
          <g>
            <circle cx="60" cy="18" r="6" fill="#F59E0B" />
            <path d="M33 40 C35 20, 85 20, 87 40 Z" fill="#F97316" />
            <rect x="31" y="34" width="58" height="9" rx="4.5" fill="#EA580C" />
          </g>
        )}

        {cfg.headwear === 'santa' && (
          <g>
            <path d="M34 38 C38 14, 72 10, 92 26 C84 26, 80 31, 86 38 Z" fill="#DC2626" />
            <circle cx="92" cy="26" r="5.5" fill="#ffffff" />
            <rect x="31" y="33" width="58" height="9" rx="4.5" fill="#ffffff" />
          </g>
        )}

        {cfg.headwear === 'crown' && (
          <g>
            <polygon
              points="42,35 45,17 53,26 60,14 67,26 75,17 78,35"
              fill="#FBBF24"
              stroke="#D97706"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="60" cy="28" r="2.5" fill="#EF4444" />
            <circle cx="50" cy="30" r="2" fill="#3B82F6" />
            <circle cx="70" cy="30" r="2" fill="#10B981" />
          </g>
        )}

        {cfg.headwear === 'halo' && (
          <ellipse
            cx="60"
            cy="18"
            rx="19"
            ry="5"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="3.5"
          />
        )}
      </g>

      {/* --- Layer 7: กรอบรอบวงกลม (Frame) --- */}
      {cfg.frame === 'rainbow' ? (
        <circle
          cx="60"
          cy="60"
          r="55"
          fill="none"
          stroke={`url(#${clipId}-rainbow)`}
          strokeWidth="5"
        />
      ) : (
        <circle cx="60" cy="60" r="54.5" fill="none" stroke="#ffffff" strokeWidth="4" />
      )}

      {cfg.frame === 'hearts' && (
        <g fontSize="13">
          <text x="10" y="28">❤️</text>
          <text x="95" y="28">💖</text>
          <text x="94" y="106">💕</text>
        </g>
      )}

      {cfg.frame === 'stars' && (
        <g fontSize="13">
          <text x="10" y="26">✨</text>
          <text x="95" y="28">⭐</text>
          <text x="12" y="106">🌟</text>
          <text x="95" y="105">✨</text>
        </g>
      )}
    </svg>
  );
}
