import React from 'react';

/**
 * 🧱 ชิ้นส่วนย่อยของฉากบ้าน (แยก Layer ชัดเจนเพื่อให้ Dev แก้หรือเพิ่มดีเทลได้ง่าย)
 * - SkyLayer: ท้องฟ้า, ดวงอาทิตย์/พระจันทร์, เมฆ, ดาว, หิมะ
 * - HouseStructureLayer: ตัวบ้าน (รองรับทั้ง SVG บ้านน่ารัก และรูปบ้าน Custom Artwork)
 * - DecorationsLayer: ต้นไม้, ดอกไม้, ตู้ไปรษณีย์, ไฟประดับ, สัตว์เลี้ยง
 */

export function SkyLayer({ theme }) {
  return (
    <g>
      {/* ดวงอาทิตย์ หรือ พระจันทร์ */}
      {theme.isNight ? (
        <g>
          <circle cx="332" cy="40" r="18" fill="#FEF08A" />
          <circle cx="340" cy="36" r="15" fill={theme.skyFrom} />
          {/* ดาวระยิบระยับ */}
          <circle cx="48" cy="28" r="2" fill="#FEF9C3" />
          <circle cx="110" cy="42" r="1.5" fill="#FFFFFF" />
          <circle cx="195" cy="22" r="2.2" fill="#FEF08A" />
          <circle cx="265" cy="34" r="1.5" fill="#FFFFFF" />
          <circle cx="80" cy="64" r="1.6" fill="#FEF9C3" />
        </g>
      ) : (
        <g>
          <circle cx="332" cy="40" r="20" fill="#FDE047" />
          <circle cx="332" cy="40" r="27" fill="#FDE047" opacity="0.25" />
          {/* ก้อนเมฆนุ่มๆ */}
          <g fill="#FFFFFF" opacity="0.85">
            <ellipse cx="74" cy="42" rx="22" ry="11" />
            <ellipse cx="92" cy="38" rx="16" ry="10" />
            <ellipse cx="60" cy="44" rx="14" ry="8" />
          </g>
          <g fill="#FFFFFF" opacity="0.72">
            <ellipse cx="242" cy="30" rx="18" ry="8" />
            <ellipse cx="256" cy="28" rx="13" ry="7" />
          </g>
        </g>
      )}

      {/* หิมะตกสำหรับธีมคริสต์มาส */}
      {theme.showSnow && (
        <g fill="#FFFFFF" opacity="0.85">
          <circle cx="35" cy="70" r="2.5" />
          <circle cx="95" cy="95" r="2" />
          <circle cx="155" cy="50" r="2.5" />
          <circle cx="235" cy="62" r="2" />
          <circle cx="300" cy="82" r="2.5" />
          <circle cx="360" cy="68" r="2" />
        </g>
      )}
    </g>
  );
}

export function HouseStructureLayer({ theme, signText, showChimneySmoke, showFairyLights }) {
  return (
    <g>
      {/* ปล่องไฟ + ควันอุ่นๆ */}
      <rect x="242" y="64" width="22" height="38" rx="3" fill="#B91C1C" />
      <rect x="239" y="60" width="28" height="7" rx="3" fill="#991B1B" />
      {showChimneySmoke && (
        <g fill="#FFFFFF" opacity="0.65">
          <circle cx="254" cy="49" r="5" />
          <circle cx="261" cy="37" r="7" />
          <circle cx="270" cy="25" r="8.5" />
        </g>
      )}

      {/* ผนังตัวบ้าน */}
      <rect
        x="114"
        y="112"
        width="172"
        height="100"
        rx="10"
        fill={theme.wallColor}
        stroke="#00000012"
        strokeWidth="2"
      />

      {/* หลังคาทรงจั่วน่ารัก */}
      <polygon
        points="96,118 200,52 304,118"
        fill={theme.roofColor}
        stroke={theme.roofTrim}
        strokeWidth="5"
        strokeLinejoin="round"
      />

      {/* หน้าต่างกลมใต้หลังคา */}
      <circle cx="200" cy="94" r="11" fill={theme.windowGlow} stroke="#FFFFFF" strokeWidth="3" />
      <line x1="200" y1="83" x2="200" y2="105" stroke="#FFFFFF" strokeWidth="2" />
      <line x1="189" y1="94" x2="211" y2="94" stroke="#FFFFFF" strokeWidth="2" />

      {/* ไฟประดับชายคาบ้าน (Fairy Lights) */}
      {showFairyLights && (
        <g>
          <path d="M110 118 Q155 128 200 118 Q245 128 290 118" fill="none" stroke="#64748B" strokeWidth="1.2" />
          <circle cx="128" cy="122" r="3" fill="#FDE047" />
          <circle cx="154" cy="124" r="3" fill="#FB7185" />
          <circle cx="180" cy="122" r="3" fill="#34D399" />
          <circle cx="220" cy="122" r="3" fill="#60A5FA" />
          <circle cx="246" cy="124" r="3" fill="#FDE047" />
          <circle cx="272" cy="122" r="3" fill="#F472B6" />
        </g>
      )}

      {/* ประตูหน้าบ้าน */}
      <path
        d="M178 212 L178 164 C178 152, 222 152, 222 164 L222 212 Z"
        fill={theme.doorColor}
        stroke="#FFFFFF"
        strokeWidth="3"
      />
      <circle cx="212" cy="186" r="3" fill="#FDE047" />
      {/* พวงหรีด/หัวใจติดประตู */}
      <text x="193" y="177" fontSize="13">💚</text>

      {/* หน้าต่างซ้ายและขวา */}
      <g>
        <rect x="130" y="146" width="32" height="30" rx="6" fill={theme.windowGlow} stroke="#FFFFFF" strokeWidth="3" />
        <line x1="146" y1="146" x2="146" y2="176" stroke="#FFFFFF" strokeWidth="2" />
        <line x1="130" y1="161" x2="162" y2="161" stroke="#FFFFFF" strokeWidth="2" />

        <rect x="238" y="146" width="32" height="30" rx="6" fill={theme.windowGlow} stroke="#FFFFFF" strokeWidth="3" />
        <line x1="254" y1="146" x2="254" y2="176" stroke="#FFFFFF" strokeWidth="2" />
        <line x1="238" y1="161" x2="270" y2="161" stroke="#FFFFFF" strokeWidth="2" />
      </g>

      {/* ป้ายชื่อบ้าน */}
      <rect x="150" y="124" width="100" height="19" rx="9.5" fill="#FFFFFF" opacity="0.95" />
      <text
        x="200"
        y="137"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="700"
        fill="#047857"
      >
        {signText}
      </text>
    </g>
  );
}

export function DecorationsLayer({ theme, decorations }) {
  return (
    <g>
      {/* เนินหญ้าหน้าบ้าน */}
      <ellipse cx="200" cy="238" rx="235" ry="52" fill={theme.grassFrom} />
      <ellipse cx="200" cy="252" rx="215" ry="44" fill={theme.grassTo} opacity="0.45" />

      {/* ทางเดินหน้าบ้าน */}
      <path d="M182 212 L218 212 L236 260 L164 260 Z" fill="#FDE68A" opacity="0.85" />

      {/* รั้วไม้สีขาว */}
      <g fill="#FFFFFF" opacity="0.9">
        <rect x="26" y="190" width="8" height="24" rx="2" />
        <rect x="44" y="190" width="8" height="24" rx="2" />
        <rect x="62" y="190" width="8" height="24" rx="2" />
        <rect x="22" y="196" width="54" height="4" rx="2" />
        <rect x="22" y="206" width="54" height="4" rx="2" />

        <rect x="330" y="190" width="8" height="24" rx="2" />
        <rect x="348" y="190" width="8" height="24" rx="2" />
        <rect x="366" y="190" width="8" height="24" rx="2" />
        <rect x="326" y="196" width="54" height="4" rx="2" />
        <rect x="326" y="206" width="54" height="4" rx="2" />
      </g>

      {/* ต้นไม้ใหญ่ข้างบ้าน */}
      {decorations.showGardenTree && (
        <g>
          <rect x="69" y="156" width="12" height="52" rx="4" fill="#92400E" />
          <circle cx="75" cy="144" r="24" fill={theme.showSnow ? '#166534' : '#22C55E'} />
          <circle cx="58" cy="154" r="16" fill={theme.showSnow ? '#15803D' : '#4ADE80'} />
          <circle cx="92" cy="154" r="16" fill={theme.showSnow ? '#15803D' : '#16A34A'} />
          {theme.showSnow && <ellipse cx="75" cy="126" rx="16" ry="5" fill="#FFFFFF" opacity="0.9" />}
        </g>
      )}

      {/* ตู้ไปรษณีย์น่ารัก */}
      {decorations.showMailbox && (
        <g>
          <rect x="312" y="182" width="5" height="28" rx="2" fill="#78350F" />
          <rect x="303" y="170" width="22" height="14" rx="5" fill="#EF4444" />
          <rect x="320" y="165" width="3" height="10" rx="1" fill="#FDE047" />
        </g>
      )}

      {/* ดอกไม้ประดับสนาม */}
      {decorations.showFlowers && (
        <g fontSize="13">
          <text x="115" y="216">🌷</text>
          <text x="132" y="220">🌼</text>
          <text x="262" y="218">🌸</text>
          <text x="278" y="215">🌷</text>
        </g>
      )}

      {/* สัตว์เลี้ยงหน้าบ้าน */}
      {decorations.petEmoji && (
        <text x="234" y="228" fontSize="22">
          {decorations.petEmoji}
        </text>
      )}
    </g>
  );
}
