import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '../../../services/http';

export const input = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#0F2A5F]';
export const label = 'mb-1 block text-xs font-medium text-gray-500';

export const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'No se pudo completar la acción.');
export const shortDate = (value: string | null | undefined) =>
  value ? new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Carga datos, permite recargar y expone el error. */
export function useLoad<T>(load: () => Promise<T>, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(() => load().then(v => { setValue(v); setError(''); }).catch(e => setError(errorText(e))).finally(() => setLoading(false)), []);
  useEffect(() => { reload(); }, [reload]);
  return { value, loading, error, setError, reload };
}

export function Alert({ text, ok, onClose }: { text: string; ok?: boolean; onClose?: () => void }) {
  if (!text) return null;
  return (
    <div role="alert" className={`mb-4 flex justify-between gap-3 rounded-lg px-4 py-3 text-sm ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
      {text}
      {onClose && <button onClick={onClose} aria-label="Cerrar aviso">×</button>}
    </div>
  );
}

export function Modal({ title, subtitle, actions, onClose, wide, children }: {
  title: string; subtitle?: string; actions?: ReactNode; onClose: () => void; wide?: boolean; children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-gray-900/50 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${wide ? 'max-w-5xl' : 'max-w-lg'}`}>
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-gray-900">{title}</h2>
            {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {actions}
            <button onClick={onClose} aria-label="Cerrar" className="rounded-lg px-2 py-1 text-xl leading-none text-gray-500 hover:bg-gray-100">×</button>
          </div>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

const TONES = {
  green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-700',
  blue: 'bg-blue-50 text-blue-700', gray: 'bg-gray-100 text-gray-600',
};
export const Chip = ({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) => (
  <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>
);

export const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-12 text-center text-sm text-gray-500">{children}</p>;
