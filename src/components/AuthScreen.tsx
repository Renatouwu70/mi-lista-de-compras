import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, ShoppingBasket, User } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../firebase';
import { ensureUserProfile } from '../services/shoppingService';
import { translateFirebaseAuthError } from '../utils/firestoreErrors';
import { LogoMark } from './LogoMark';

interface AuthScreenProps {
  onEnterLocalDemo: () => void;
}

export function AuthScreen({ onEnterLocalDemo }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showEmailGuide, setShowEmailGuide] = useState(false);
  const [imageError, setImageError] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setShowEmailGuide(false);

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (!trimmedEmail || !password) {
      setErrorMessage('Ingresa tu correo electrónico y tu contraseña para continuar.');
      return;
    }

    if (mode === 'register' && trimmedName.length < 2) {
      setErrorMessage('Escribe tu nombre para personalizar tu bienvenida.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (!auth || !isFirebaseConfigured) {
      setErrorMessage(
        'Firebase aún no está configurado con credenciales válidas. Configura las variables VITE_FIREBASE_* o utiliza el modo de prueba local.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const credential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await ensureUserProfile(credential.user);
      } else {
        const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(credential.user, { displayName: trimmedName });
        await ensureUserProfile(credential.user, trimmedName);
      }
    } catch (error) {
      const translated = translateFirebaseAuthError(error);
      setErrorMessage(translated.message);
      setShowEmailGuide(Boolean(translated.needsEmailProviderGuide));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setShowEmailGuide(false);

    if (!auth || !isFirebaseConfigured) {
      setErrorMessage(
        'Firebase aún no está configurado. Puedes probar todas las funciones ahora mismo con el modo local.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(auth, provider);
      await ensureUserProfile(credential.user);
    } catch (error) {
      const translated = translateFirebaseAuthError(error);
      setErrorMessage(translated.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] flex flex-col">
      <header className="w-full max-w-[1200px] mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <LogoMark className="w-9 h-9 shrink-0" />
          <span className="text-lg font-bold tracking-tight text-[#142018]">
            Mi Lista de Compras
          </span>
        </div>
        <button
          type="button"
          onClick={onEnterLocalDemo}
          className="px-4 py-2 text-sm font-semibold text-[#1B6B42] bg-[#EBF4EE] hover:bg-[#DCECE1] rounded-xl whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
        >
          Probar sin cuenta
        </button>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 py-6 lg:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-6 bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#142018] tracking-tight mb-2">
                Organiza tus compras del supermercado sin enredos
              </h1>
              <p className="text-[15px] text-[#55665B] leading-relaxed mb-6">
                Crea listas claras para cada salida, anota cantidades y precios, marca lo que ya
                llevas en el carrito y calcula el total al instante.
              </p>

              <div
                role="tablist"
                aria-label="Modo de acceso"
                className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5EF] rounded-xl mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setErrorMessage(null);
                  }}
                  className={`py-2.5 px-4 text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#142018] shadow-xs'
                      : 'text-[#55665B] hover:text-[#142018]'
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setErrorMessage(null);
                  }}
                  className={`py-2.5 px-4 text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-[#142018] shadow-xs'
                      : 'text-[#55665B] hover:text-[#142018]'
                  }`}
                >
                  Crear cuenta
                </button>
              </div>

              {!isFirebaseConfigured && (
                <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm leading-relaxed">
                  Falta configurar las variables de entorno de Firebase (<code className="font-mono text-xs">VITE_FIREBASE_*</code>).
                  Mientras tanto, puedes probar la aplicación completa usando el botón{' '}
                  <strong>Probar sin cuenta</strong>.
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm leading-relaxed flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p>{errorMessage}</p>
                    {showEmailGuide && (
                      <p className="mt-2 text-xs text-red-800">
                        Pasos: abre Firebase Console → Authentication → Método de acceso → Agregar
                        nuevo proveedor → Correo electrónico y contraseña → Habilitar.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-sm font-medium text-[#142018] mb-1.5"
                    >
                      Tu nombre
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-[#6B7C71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ej. María Elena"
                        className="w-full pl-10 pr-4 py-3 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium text-[#142018] mb-1.5"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#6B7C71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nombre@correo.com"
                      className="w-full pl-10 pr-4 py-3 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#142018] mb-1.5"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#6B7C71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full pl-10 pr-12 py-3 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#55665B] hover:text-[#142018] rounded-lg cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#1B6B42] text-white text-[15px] font-semibold hover:bg-[#145332] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
                >
                  <span>
                    {submitting
                      ? 'Procesando...'
                      : mode === 'login'
                        ? 'Entrar a mis listas'
                        : 'Crear mi cuenta'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-[#6B7C71]">
                <div className="h-px flex-1 bg-[#E2E8E1]" />
                <span>o continúa con</span>
                <div className="h-px flex-1 bg-[#E2E8E1]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="py-3 px-4 rounded-xl border border-[#CED9CC] bg-white text-[#142018] text-sm font-semibold hover:bg-[#F6F8F5] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
                >
                  <span>Continuar con Google</span>
                </button>
                <button
                  type="button"
                  onClick={onEnterLocalDemo}
                  className="py-3 px-4 rounded-xl border border-[#D4E3D7] bg-[#F1F7F2] text-[#145332] text-sm font-semibold hover:bg-[#E4EFE7] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
                >
                  <span>Explorar modo local</span>
                </button>
              </div>
            </div>

            <p className="mt-6 text-xs text-[#6B7C71] leading-relaxed">
              Tus listas son privadas: cada usuario accede únicamente a sus propios productos y
              presupuestos guardados en Firebase Firestore.
            </p>
          </section>

          <aside className="lg:col-span-6 bg-white border border-[#DCE4DA] rounded-2xl overflow-hidden flex flex-col">
            <div className="relative flex-1 min-h-[260px] lg:min-h-[400px] bg-[#EBF4EE]">
              {!imageError ? (
                <img
                  src="/src/assets/images/fresh_market_basket_1795226032917.jpg"
                  alt="Canasta con verduras frescas, manzanas verdes y limones sobre una mesa luminosa"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#EBF4EE] to-[#DCECE1]">
                  <ShoppingBasket className="w-12 h-12 text-[#1B6B42] mb-3" aria-hidden="true" />
                  <p className="text-base font-semibold text-[#142018]">
                    Compras claras y organizadas
                  </p>
                </div>
              )}
            </div>
            <div className="p-6 sm:p-8 border-t border-[#E2E8E1] bg-white">
              <p className="text-sm font-semibold text-[#1B6B42] mb-1">
                Pensada para el día a día en familia
              </p>
              <h2 className="text-xl font-bold text-[#142018] mb-2">
                Acompaña cada ida al supermercado con tranquilidad
              </h2>
              <p className="text-[15px] text-[#55665B] leading-relaxed">
                Inspirada en la rutina de hacer las compras junto a la abuela: letra clara,
                botones grandes y cuentas exactas para no olvidar nada en casa.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
