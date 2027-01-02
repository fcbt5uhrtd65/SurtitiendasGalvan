import { useState } from 'react';
import { Link } from 'react-router';

const KEY = 'cookies-aceptadas';

const accepted = () => {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

/** Aviso de cookies: se muestra hasta que el cliente toca "Aceptar". */
export default function CookieBanner() {
  const [open, setOpen] = useState(() => !accepted());
  if (!open) return null;

  const accept = () => {
    try { localStorage.setItem(KEY, '1'); } catch { /* navegación privada */ }
    setOpen(false);
  };

  return (
    // En el celular va encima de la barra de abajo.
    <div role="region" aria-label="Aviso de cookies"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+7.5rem)] z-[60] rounded-2xl bg-white p-4 shadow-[0_8px_36px_rgb(0_0_0/0.22)] md:inset-x-0 md:bottom-0 md:rounded-none md:p-5">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-8">
        <p className="text-sm leading-relaxed text-ink">
          Usamos cookies y el almacenamiento de tu navegador para recordar tu carrito, tu sesión y mejorar tu experiencia.{' '}
          <Link to="/help#privacidad" className="font-semibold text-navy underline underline-offset-2">Política de privacidad</Link>
        </p>
        <button type="button" onClick={accept} className="btn-dark flex-none px-10 py-3 text-xs tracking-[0.18em]">Aceptar</button>
      </div>
    </div>
  );
}
