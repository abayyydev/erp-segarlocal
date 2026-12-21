'use client';

import { ReactNode, useEffect } from 'react';

interface GreenSheetModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: ReactNode;
}

export default function GreenSheetModal({
  open,
  title,
  subtitle,
  onClose,
  maxWidthClass = 'md:max-w-xl',
  children,
}: GreenSheetModalProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
      <div
        className="absolute inset-0 bg-[#18261B]/40 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`pb-safe relative z-10 flex max-h-[90vh] w-full flex-col rounded-t-3xl border border-[#E3ECE4] bg-white shadow-2xl md:rounded-2xl ${maxWidthClass}`}
      >
        {/* Mobile drag handle */}
        <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-[#D7E3D9] md:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-[#E3ECE4] px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-heading text-base font-bold text-[#18261B] sm:text-lg">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-[#5A6D5E]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5A6D5E] transition-colors hover:bg-[#EDF7EE] hover:text-[#2E7D32]"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
