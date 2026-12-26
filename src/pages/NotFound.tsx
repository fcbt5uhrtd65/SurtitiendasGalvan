import { isRouteErrorResponse, useRouteError, Link } from 'react-router';

/** Dirección que no existe, o un fallo inesperado en una pantalla. */
export default function NotFound() {
  const error = useRouteError();
  const missing = !error || (isRouteErrorResponse(error) && error.status === 404);
  return (
    <div className="max-w-lg mx-auto px-6 py-24 text-center">
      <h1 className="text-3xl font-bold text-[#16203A] mb-3">{missing ? 'No encontramos esta página' : 'Algo salió mal'}</h1>
      <p className="text-sm text-gray-500 mb-8">
        {missing ? 'Puede que el enlace esté mal escrito o que ya no exista.' : 'Recarga la página. Si sigue pasando, escríbenos.'}
      </p>
      <Link to="/home" className="inline-block bg-[#0F2A5F] text-white text-sm font-semibold px-6 py-3">Volver a la tienda</Link>
    </div>
  );
}
