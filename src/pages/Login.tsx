import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { homePathForRole, STAFF_ROLES } from '../context/AdminContext';
import { ApiError } from '../services/http';
import { requestPasswordReset } from '../services/auth.service';
import AuthLayout, { AuthField, authButton, authInput, authTitle } from '../components/AuthLayout';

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
      <AuthLayout>
        <button onClick={() => { setForgotMode(false); setForgotSent(false); setForgotError(''); }} className="mb-5 text-xs text-stone underline underline-offset-4 hover:text-navy">
          Volver a iniciar sesión
        </button>
        <h1 className={authTitle}>Recuperar contraseña</h1>
        <p className="mb-6 mt-2 text-center text-sm text-stone">Te enviaremos un enlace a tu correo para restablecerla.</p>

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
      </AuthLayout>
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
    <AuthLayout>
      <h1 className={authTitle}>Iniciar sesión</h1>
      <p className="mt-2 text-center text-sm text-stone">Clientes y equipo de Surtitiendas Galván</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <AuthField label="Correo electrónico *">
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required aria-label="Correo electrónico" className={authInput()} />
        </AuthField>
        <AuthField label="Contraseña *">
          <div className="relative">
            <input type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required aria-label="Contraseña" className={`${authInput()} pr-11`} />
            <button type="button" onClick={() => setShowPass(s => !s)} aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
              {showPass
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              }
            </button>
          </div>
        </AuthField>

        <button type="button" onClick={() => setForgotMode(true)} className="text-xs text-ink underline underline-offset-4 hover:text-navy">¿Olvidaste tu contraseña?</button>
        <p className="text-xs leading-relaxed text-stone">
          Para saber cómo tratamos tus datos, lee la <Link to="/help#privacidad" className="text-ink underline">política de privacidad</Link>.
        </p>

        {errorMsg && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-600">{errorMsg}</p>}

        <button type="submit" disabled={!email || !password || loading} className={authButton}>
          {loading ? 'Verificando...' : 'Ingresar'}
        </button>
      </form>
    </AuthLayout>
  );
}
