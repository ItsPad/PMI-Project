import React, { createContext, useCallback, useContext, useId, useRef, useState } from 'react';
import Modal from './Modal';

/**
 * UIProvider — รวมระบบที่ใช้ร่วมกันทั้งแอป:
 *   useToast()   → toast('ข้อความ', { type: 'success' | 'error' | 'info' })
 *   useConfirm() → if (await confirm({ title, message, confirmText, tone: 'danger' })) { ... }
 */

const ToastContext = createContext(() => {});
const ConfirmContext = createContext(async () => false);

const TOAST_STYLE = {
  success: 'bg-emerald-600 text-white',
  error: 'bg-rose-600 text-white',
  info: 'bg-gray-800 text-white',
};

export function UIProvider({ children }) {
  // ---------- Toast ----------
  const [toasts, setToasts] = useState([]);
  const toastSeq = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, { type = 'success', duration = 3500 } = {}) => {
      if (!message) return;
      toastSeq.current += 1;
      const id = toastSeq.current;
      setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
      setTimeout(() => dismissToast(id), duration);
    },
    [dismissToast]
  );

  // ---------- Confirm ----------
  const [confirmState, setConfirmState] = useState(null);
  const titleId = useId();

  const confirm = useCallback((options) => {
    const opts = typeof options === 'string' ? { title: options } : options || {};
    return new Promise((resolve) => {
      setConfirmState({ ...opts, resolve });
    });
  }, []);

  const closeConfirm = (result) => {
    confirmState?.resolve(result);
    setConfirmState(null);
  };

  const isDanger = confirmState?.tone === 'danger';

  return (
    <ToastContext.Provider value={showToast}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        {/* Toast ลอยด้านบน เห็นได้แม้เลื่อนหน้าลงไปแล้ว */}
        <div
          aria-live="polite"
          role="status"
          className="fixed top-3 inset-x-0 z-[70] flex flex-col items-center gap-2 px-4 pointer-events-none font-Kanit"
        >
          {toasts.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => dismissToast(t.id)}
              className={`pointer-events-auto animate-toast-in max-w-md w-full px-5 py-3.5 rounded-2xl shadow-xl text-base font-bold text-center ${
                TOAST_STYLE[t.type] || TOAST_STYLE.info
              }`}
            >
              {t.message}
            </button>
          ))}
        </div>

        {/* กล่องยืนยันแทน window.confirm */}
        <Modal
          isOpen={Boolean(confirmState)}
          onClose={() => closeConfirm(false)}
          size="sm"
          labelledBy={titleId}
          panelClassName="p-6"
        >
          {confirmState && (
            <div className="text-center space-y-5">
              <div className="text-5xl" aria-hidden="true">
                {confirmState.icon || (isDanger ? '🗑️' : '🤔')}
              </div>
              <div className="space-y-1.5">
                <h3 id={titleId} className="text-xl font-extrabold text-gray-800">
                  {confirmState.title}
                </h3>
                {confirmState.message && (
                  <p className="text-base text-gray-600">{confirmState.message}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => closeConfirm(false)}
                  className="py-3.5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-base"
                >
                  {confirmState.cancelText || 'ยกเลิก'}
                </button>
                <button
                  type="button"
                  onClick={() => closeConfirm(true)}
                  className={`py-3.5 rounded-2xl text-white font-extrabold text-base shadow-sm ${
                    isDanger ? 'bg-rose-500 hover:bg-rose-600' : 'bg-emerald-500 hover:bg-emerald-600'
                  }`}
                >
                  {confirmState.confirmText || 'ตกลง'}
                </button>
              </div>
            </div>
          )}
        </Modal>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);
// eslint-disable-next-line react-refresh/only-export-components
export const useConfirm = () => useContext(ConfirmContext);
