import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * หน้าต่าง Modal กลางของทั้งแอป
 * - กด Esc หรือแตะพื้นหลังเพื่อปิด (เฉพาะหน้าต่างบนสุดเมื่อซ้อนกันหลายชั้น)
 * - ล็อกไม่ให้หน้าด้านหลังเลื่อน, คุมโฟกัสคีย์บอร์ดให้อยู่ในหน้าต่าง แล้วคืนโฟกัสเมื่อปิด
 * - มี role="dialog" ให้โปรแกรมอ่านหน้าจอรู้ว่าเป็นหน้าต่าง
 *
 * variant:
 *   'center' — การ์ดกลางจอ
 *   'sheet'  — มือถือเลื่อนขึ้นจากด้านล่าง / จอใหญ่อยู่กลางจอ
 *   'media'  — พื้นหลังดำสำหรับดูรูปเต็มจอ (แตะตรงไหนก็ปิด)
 *
 * scrollable={false} — ให้เนื้อหาข้างในจัดการเลื่อนเอง (เช่น หัวค้างไว้ เนื้อหาเลื่อน)
 */

const modalStack = [];
let scrollLockCount = 0;

const SIZE_CLASS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({
  isOpen,
  onClose,
  variant = 'center',
  size = 'lg',
  labelledBy,
  ariaLabel,
  closeOnBackdrop = true,
  scrollable = true,
  className = '',
  panelClassName = 'p-5 sm:p-6',
  children,
}) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const stackId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;

    const previouslyFocused = document.activeElement;
    modalStack.push(stackId);

    scrollLockCount += 1;
    if (scrollLockCount === 1) document.body.style.overflow = 'hidden';

    const isTop = () => modalStack[modalStack.length - 1] === stackId;

    const handleKeyDown = (e) => {
      if (!isTop()) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const items = panelRef.current.querySelectorAll(FOCUSABLE);
        if (items.length === 0) {
          e.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    // โฟกัสที่ตัวหน้าต่างก่อน (ไม่เด้งคีย์บอร์ดมือถือขึ้นมาทันที)
    requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const idx = modalStack.lastIndexOf(stackId);
      if (idx !== -1) modalStack.splice(idx, 1);
      scrollLockCount = Math.max(0, scrollLockCount - 1);
      if (scrollLockCount === 0) document.body.style.overflow = '';
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen, stackId]);

  if (!isOpen) return null;

  const isMedia = variant === 'media';

  const overlayClass = isMedia
    ? 'bg-black/85 items-center justify-center p-4'
    : variant === 'sheet'
    ? 'bg-black/50 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4'
    : 'bg-black/50 backdrop-blur-xs items-center justify-center p-4';

  const panelBase = isMedia
    ? 'flex flex-col items-center outline-none'
    : `bg-white w-full ${SIZE_CLASS[size] || SIZE_CLASS.lg} shadow-2xl outline-none ${scrollable ? 'overflow-y-auto' : 'overflow-hidden flex flex-col'} ${
        variant === 'sheet'
          ? 'rounded-t-card sm:rounded-card max-h-[92dvh]'
          : 'rounded-card max-h-[88dvh]'
      }`;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex font-Kanit ${overlayClass} ${className}`}
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (closeOnBackdrop) onCloseRef.current?.();
      }}
      onClick={isMedia ? () => onCloseRef.current?.() : undefined}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : ariaLabel}
        tabIndex={-1}
        className={`${panelBase} ${isMedia ? '' : panelClassName}`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

/**
 * หัวหน้าต่างมาตรฐาน: หัวข้อ + คำอธิบาย + ปุ่มปิดขนาดใหญ่กดง่าย
 */
export function ModalHeader({ id, icon, title, subtitle, onClose, className = 'mb-4' }) {
  return (
    <div className={`flex justify-between items-start gap-3 ${className}`}>
      <div className="min-w-0">
        <h3 id={id} className="text-xl font-extrabold text-gray-800 flex items-center gap-2">
          {icon && <span aria-hidden="true">{icon}</span>}
          <span>{title}</span>
        </h3>
        {subtitle && <p className="text-sm text-gray-600 font-medium mt-0.5">{subtitle}</p>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่าง"
          className="w-11 h-11 shrink-0 rounded-full bg-gray-100 hover:bg-rose-100 text-gray-700 text-lg font-bold flex items-center justify-center"
        >
          ✕
        </button>
      )}
    </div>
  );
}
