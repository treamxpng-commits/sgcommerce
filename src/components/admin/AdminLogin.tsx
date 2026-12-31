import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, AlertCircle, Shield } from 'lucide-react';
import type { AdminSession, AppRoute } from '../../types';
import { isValidPassword } from '../../lib/commerce';
import { api, ApiError, setAdminToken } from '../../lib/api';
import { signInAdminWithGoogle } from '../../firebase';
import { BrandMark } from '../BrandMark';

interface AdminLoginProps {
  onSuccess: (session: AdminSession) => void;
  onNavigate: (route: AppRoute) => void;
}

export function AdminLogin({ onSuccess, onNavigate }: AdminLoginProps) {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .adminAuthStatus()
      .then((res) => {
        if (!active) return;
        setSetupRequired(res.setupRequired);
        if (res.adminEmail) setEmail(res.adminEmail);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to reach the server. Please refresh and try again.');
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Administrator email is required.');
      return;
    }

    if (setupRequired) {
      const check = isValidPassword(password);
      if (!check.valid) {
        setError(check.reason || 'Choose a stronger password.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      try {
        const session = await api.adminSetup(email.trim(), password);
        setAdminToken(session.token);
        onSuccess(session);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not complete setup.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setError('Password is required.');
      return;
    }

    setLoading(true);
    try {
      const session = await api.adminLogin(email.trim(), password);
      setAdminToken(session.token);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid administrator credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const { idToken } = await signInAdminWithGoogle();
      const session = await api.adminLoginFirebase(idToken);
      setAdminToken(session.token);
      onSuccess(session);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Google sign-in was cancelled or failed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F7FF] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer"
          aria-label="SG COMMERCE Home"
        >
          <BrandMark />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#151C2C]/75 hover:text-[#1765D1] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[460px] bg-white rounded-3xl border border-[#151C2C]/10 shadow-[0_24px_60px_-30px_rgba(21,28,44,0.22)] p-8 sm:p-10">
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#151C2C] text-[#E5B52D] flex items-center justify-center mx-auto">
              <Shield className="w-6 h-6" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#151C2C]">
              {setupRequired ? 'Admin First-Run Setup' : 'Admin Sign In'}
            </h1>
            <p className="mt-2 text-sm text-[#151C2C]/65 leading-relaxed">
              {setupRequired
                ? 'Set your secure administrator password to lock and initialize the SG COMMERCE dashboard.'
                : 'Sign in with your authorized administrator account to manage students and recordings.'}
            </p>
          </div>

          {checkingStatus ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1765D1]" />
            </div>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="mt-6 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
                >
                  <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                disabled={googleLoading || loading}
                onClick={() => void handleGoogleSignIn()}
                className="mt-6 w-full inline-flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border border-[#151C2C]/15 bg-white text-sm font-semibold text-[#151C2C] hover:bg-[#F5F6F8] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#1765D1]" />
                ) : (
                  <svg className="w-4.5 h-4.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>Continue with Google (Admin)</span>
              </button>

              <div className="my-6 flex items-center gap-3">
                <div className="flex-1 h-px bg-[#151C2C]/10" />
                <span className="text-xs font-medium text-[#151C2C]/45">
                  or {setupRequired ? 'claim password' : 'sign in with password'}
                </span>
                <div className="flex-1 h-px bg-[#151C2C]/10" />
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="admin-email" className="block text-sm font-semibold text-[#151C2C] mb-1.5">
                    Administrator Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@sgcommerce.lk"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm text-[#151C2C] focus:border-[#1765D1] focus:ring-2 focus:ring-[#1765D1]/15 outline-none"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-sm font-semibold text-[#151C2C] mb-1.5">
                    {setupRequired ? 'Create Admin Password' : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={setupRequired ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={setupRequired ? 'Minimum 8 chars (letters + numbers)' : 'Enter admin password'}
                      className="w-full px-4 py-2.5 pr-11 rounded-xl border border-[#151C2C]/15 text-sm text-[#151C2C] focus:border-[#1765D1] focus:ring-2 focus:ring-[#1765D1]/15 outline-none"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 px-3 flex items-center text-[#151C2C]/45 hover:text-[#151C2C] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {setupRequired && (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-sm font-semibold text-[#151C2C] mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-password-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm text-[#151C2C] focus:border-[#1765D1] focus:ring-2 focus:ring-[#1765D1]/15 outline-none"
                      required
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="sg-royal-button w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{setupRequired ? 'Set Password & Enter Dashboard' : 'Sign In to Dashboard'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
