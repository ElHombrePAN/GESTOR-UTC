import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  maxWidth = 'max-w-[760px]',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const timer = window.setTimeout(() => {
      const target =
        dialogRef.current?.querySelector<HTMLElement>(
          'textarea, input:not([type="hidden"]), select',
        ) || dialogRef.current?.querySelector<HTMLElement>('button');
      target?.focus();
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]',
          ),
        ).filter((el) => el.getClientRects().length > 0);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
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
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#10243b]/55 p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="utc-modal-title"
        className={`utc-scroll w-full ${maxWidth} max-h-[90dvh] overflow-y-auto rounded-[15px] bg-white p-4 sm:p-6 shadow-[0_12px_60px_rgba(0,0,0,0.22)]`}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="utc-modal-title"
            className="m-0 text-[18px] sm:text-[19px] font-bold text-[#13283d]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-[#edf2f7] text-[#13283d] hover:bg-[#dce6f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>{children}</div>

        {footer && (
          <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#edf1f5] pt-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
