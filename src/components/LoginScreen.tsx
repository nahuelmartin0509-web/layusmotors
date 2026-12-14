import React, { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Lock, Mail, ArrowRight, ShieldCheck, Database } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../config/firebase';

interface LoginScreenProps {
  onDemoLogin: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onDemoLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isFirebaseConfigured || !auth) {
      onDemoLogin();
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';
      const combined = `${code} ${msg}`;

      if (
        combined.includes('auth/invalid-credential') ||
        combined.includes('auth/wrong-password')
      ) {
        setError('Correo o contraseña incorrectos (verificá que el usuario exista en Firebase Authentication).');
      } else if (combined.includes('auth/user-not-found')) {
        setError('Usuario administrador no encontrado en Firebase Authentication.');
      } else if (combined.includes('auth/operation-not-allowed')) {
        setError('El acceso con Correo/Contraseña no está habilitado en Firebase Console (Authentication → Sign-in method).');
      } else if (combined.includes('auth/unauthorized-domain')) {
        setError('Este dominio no está autorizado en Firebase Console (Authentication → Settings → Authorized domains).');
      } else if (combined.includes('auth/too-many-requests')) {
        setError('Demasiados intentos fallidos. Esperá unos minutos e intentá nuevamente.');
      } else if (combined.includes('auth/network-request-failed')) {
        setError('Error de red al conectar con Firebase. Verificá tu conexión.');
      } else if (combined.includes('auth/invalid-api-key')) {
        setError('La API Key de Firebase en .env no es válida.');
      } else {
        setError(`No se pudo iniciar sesión (${code || 'error desconocido'}).`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full bg-[#DC2626]/5 blur-[120px]" />

      <div className="w-full max-w-md bg-[#0A0A0B] border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-zinc-900/25 relative z-10">
        <div className="flex flex-col items-center text-center mb-7">
          <img
            src="/assets/logo.png"
            alt="Layus Motors"
            className="h-24 sm:h-28 w-auto object-contain mb-3 drop-shadow-[0_0_8px_rgba(255,255,255,0.35)]"
          />
          <h1 className="text-xl font-bold tracking-tight text-white">
            Panel de Gestión Integral
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Termas de Río Hondo • Santiago del Estero
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div className="mb-6 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
            <Database className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-300">Modo Local Activo</p>
              <p className="text-amber-200/80 mt-0.5 leading-relaxed">
                Firebase no está configurado aún en <code className="font-semibold text-amber-100">.env</code>.
                Podés ingresar directo para operar con datos locales y de prueba.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isFirebaseConfigured ? (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Correo Administrador
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@layusmotors.com"
                    className="w-full bg-[#18181B] border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#DC2626] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#18181B] border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#DC2626] transition-colors"
                  />
                </div>
              </div>
            </>
          ) : null}

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.99] disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-[#DC2626]/20"
          >
            {loading ? (
              'Verificando acceso...'
            ) : isFirebaseConfigured ? (
              <>
                Ingresar al Sistema <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                Ingresar como Administrador <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-zinc-800 flex items-center justify-center gap-2 text-[11px] text-zinc-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Acceso privado • CRM Financiero & Stock</span>
        </div>
      </div>
    </div>
  );
};
