import React, { useEffect, useRef } from 'react';
import LowPolyHouseWorld from './lowPolyWorld';

/**
 * ตัวห่อ React ของฉากบ้าน 3D — โหลดแบบ lazy (Three.js แยก chunk ไม่ถ่วงการเปิดแอป)
 * ถ้าสร้าง WebGL ไม่สำเร็จจะเรียก onError ให้หน้าบ้านสลับไปใช้ภาพ SVG แบบเดิม
 */
export default function LowPolyHouse3D({ timeOfDay, weatherKind, festival, className = '', ariaLabel, onError }) {
  const containerRef = useRef(null);
  const worldRef = useRef(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    try {
      worldRef.current = new LowPolyHouseWorld(containerRef.current);
    } catch (err) {
      console.warn('สร้างฉากบ้าน 3D ไม่สำเร็จ ใช้ภาพแบบเดิมแทน:', err);
      onErrorRef.current?.(err);
    }
    return () => {
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);

  useEffect(() => {
    try {
      worldRef.current?.setState({ timeOfDay, weatherKind, festival });
    } catch (err) {
      console.warn('วาดฉากบ้าน 3D ไม่สำเร็จ:', err);
      onErrorRef.current?.(err);
    }
  }, [timeOfDay, weatherKind, festival]);

  return <div ref={containerRef} role="img" aria-label={ariaLabel} className={className} />;
}
