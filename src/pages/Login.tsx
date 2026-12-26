import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { homePathForRole, STAFF_ROLES } from '../context/AdminContext';
import { ApiError } from '../services/http';
import { requestPasswordReset } from '../services/auth.service';

export default function Login() {
  const navigate = useNavigate();
  const { login, authError, clearAuthError, currentUser } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [networkError, setNetworkError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotError, setForgotError] = useState('');

  // El personal va a su panel (con recarga, para que el panel lea la sesión); el cliente, a su cuenta.
  useEffect(() => {
    if (!currentUser) return;
    if (STAFF_ROLES.has(currentUser.role)) window.location.replace(homePathForRole(currentUser.role));
    else navigate('/account', { replace: true });
  }, [currentUser, navigate]);
  useEffect(() => { clearAuthError(); }, []);

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    setForgotError('');
    try {
      await requestPasswordReset(forgotEmail.trim());
      setForgotSent(true);
    } catch (error) {
      setForgotError(error instanceof ApiError ? error.message : 'No se pudo enviar el enlace. Inténtalo de nuevo.');
    } finally {
      setForgotLoading(false);
    }
  };

  if (forgotMode) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <button
            onClick={() => { setForgotMode(false); setForgotSent(false); setForgotError(''); }}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors mb-6"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
            Volver a iniciar sesión
          </button>
          <h1 className="text-2xl font-bold text-[#16203A]">Recuperar contraseña</h1>
          <p className="text-sm text-gray-500 mt-1">Te enviaremos un enlace a tu correo para restablecerla.</p>
        </div>

        {forgotSent ? (
          <div className="flex items-start gap-2.5 text-sm text-green-700 bg-green-50 border border-green-100 rounded-lg px-4 py-3">
            <svg className="flex-shrink-0 mt-0.5" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
            <span>Si el correo <strong>{forgotEmail}</strong> tiene una cuenta, te enviamos un enlace para restablecer tu contraseña.</span>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-widest block mb-1.5">Correo electrónico</label>
              <input
                type="email" value={forgotEmail} onChange={e => setForgotEmail(e.target.value)}
                placeholder="tu@correo.com" autoComplete="email" required
                className="w-full border border-gray-200 rounded-lg px-4 py-3 text-sm outline-none focus:border-[#0F2A5F] transition-colors placeholder-gray-300"
              />
            </div>

            {forgotError && (
              <div className="flex items-start gap-2.5 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2.5">
                <svg className="flex-shrink-0 mt-0.5" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span>{forgotError}</span>
              </div>
            )}

            <button
              type="submit" disabled={!forgotEmail || forgotLoading}
              className="w-full bg-[#0F2A5F] text-white font-bold rounded-full py-3 text-sm hover:bg-[#0A1D45] transition-colors disabled:opacity-50 mt-2"
            >
              {forgotLoading ? 'Enviando...' : 'Enviar enlace'}
            </button>
          </form>
        )}
      </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setNetworkError('');
    try {
      const ok = await login(email, password);
      if (!ok) setLoading(false);
    } catch (error) {
      setNetworkError(error instanceof ApiError ? error.message : 'No se pudo iniciar sesión. Inténtalo de nuevo.');
      setLoading(false);
    }
  };

  const errorMsg = networkError || (authError === 'invalid_credentials'
    ? 'Correo o contraseña incorrectos. Inténtalo de nuevo.'
    : null);

  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-cream px-4 py-10">
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-line bg-white">
    <div className="w-full px-6 py-10 sm:px-10">
      {/* Header */}
      <div className="mb-8">
        <button onClick={() => navigate('/home')} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors mb-6">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Volver a la tienda
        </button>
        <h1 className="text-2xl font-bold text-[#16203A]">Iniciar sesión</h1>
        <p className="text-sm text-gray-500 mt-1">Clientes y equipo de Surtitiendas Galván</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email */}
        <div>
          <label className="text-xs font-semibold text-gray-600 uppercase tracking-widest block mb-1.5">Correo electrónico</label>
          <input
            type="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            autoComplete="email" required
            className="w-full border border-gray-200 rounded-lg px-4 py-3 text-sm outline-none focus:border-[#0F2A5F] transition-colors placeholder-gray-300"
          />
        </div>

        {/* Password */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-widest">Contraseña</label>
            <button type="button" onClick={() => setForgotMode(true)} className="text-[11px] text-[#0F2A5F] hover:underline">¿Olvidaste tu contraseña?</button>
          </div>
          <div className="relative">
            <input
              type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password" required
              className="w-full border border-gray-200 rounded-lg px-4 py-3 text-sm outline-none focus:border-[#0F2A5F] transition-colors placeholder-gray-300 pr-10"
            />
            <button
              type="button" onClick={() => setShowPass(s => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors"
            >
              {showPass
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              }
            </button>
          </div>
        </div>

        {/* Error */}
        {errorMsg && (
          <div className="flex items-start gap-2.5 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2.5">
            <svg className="flex-shrink-0 mt-0.5" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit" disabled={!email || !password || loading}
          className="w-full bg-[#0F2A5F] text-white font-bold rounded-full py-3 text-sm hover:bg-[#0A1D45] transition-colors disabled:opacity-50 mt-2"
        >
          {loading ? 'Verificando...' : 'Ingresar'}
        </button>
      </form>

      {/* Register link */}
      <p className="text-center text-sm text-gray-500 mt-6">
        ¿No tienes cuenta?{' '}
        <Link to="/register" className="text-[#0F2A5F] font-semibold hover:underline">
          Regístrate gratis
        </Link>
      </p>
    </div>
    </div>
    </div>
  );
}
