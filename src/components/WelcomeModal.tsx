import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { X } from './Icons';

const KEY = 'bienvenida-vista';

const seen = () => {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
};

/** Aviso de bienvenida: sale una vez por visita, al entrar a la portada. */
export default function WelcomeModal() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => !seen());
  const show = open && (pathname === '/' || pathname === '/home');

  const close = () => {
    try { sessionStorage.setItem(KEY, '1'); } catch { /* navegación privada */ }
    setOpen(false);
  };

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show]);

  if (!show) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Bienvenida" onClick={close}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/75 p-6">
      <div className="relative w-full max-w-[420px]" onClick={e => e.stopPropagation()}>
        <Link to="/products" onClick={close} className="block overflow-hidden rounded-3xl shadow-2xl">
          <img
            src="/bienvenida.webp"
            alt="Bienvenidos a nuestra nueva página web. Ahora también en línea. Conoce nuestros productos y novedades desde donde estés. surtitiendasgalvan.shop"
            width={1080}
            height={1060}
            className="h-auto max-h-[80vh] w-full object-contain"
          />
        </Link>
        <button type="button" onClick={close} aria-label="Cerrar"
          className="absolute -right-3 -top-3 flex h-10 w-10 items-center justify-center rounded-[50%] bg-white text-ink shadow-lg">
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
