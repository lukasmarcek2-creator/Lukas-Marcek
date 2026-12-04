import type { ReactNode } from 'react';
import { useDialog } from '../useDialog';

/** Spodný panel (bottom sheet) – prístupný dialóg so stmaveným pozadím */
export function Sheet({ onClose, labelledBy, closeLabel, children, z = 'z-50' }: {
  onClose: () => void;
  labelledBy: string;
  closeLabel: string;
  children: ReactNode;
  z?: string;
}) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div ref={ref} className={`fixed inset-0 ${z} flex items-end justify-center`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <button tabIndex={-1} aria-label={closeLabel} onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div className="anim-sheet relative w-full max-w-md bg-card rounded-t-[28px] border-t border-line safe-bottom max-h-[88vh] overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
