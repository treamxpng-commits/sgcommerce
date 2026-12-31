import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, ArrowLeft, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import type { AppRoute, StudentSession } from '../types';
import { normalizeSriLankanPhone } from '../lib/commerce';
import { api, ApiError, setStudentToken } from '../lib/api';
import { BrandMark } from './BrandMark';

interface StudentLoginProps {
  onSuccess: (session: StudentSession) => void;
  onNavigate: (route: AppRoute) => void;
}

export function StudentLogin({ onSuccess, onNavigate }: StudentLoginProps) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedPreview = phoneNumber.trim() ? normalizeSriLankanPhone(phoneNumber) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalized = normalizeSriLankanPhone(phoneNumber);
    if (!normalized) {
      setError('Please enter a valid Sri Lankan phone number (e.g., 0771234567 or +94771234567).');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const session = await api.studentLogin(phoneNumber, password);
      setStudentToken(session.token);
      onSuccess(session);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in right now. Please check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F7FF] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-8 h-15 sm:h-18 flex items-center justify-between">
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
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#151C2C]/75 hover:text-[#1765D1] transition-colors cursor-pointer min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-6 sm:py-10">
        <div className="w-full max-w-[440px] bg-white rounded-3xl border border-[#151C2C]/10 shadow-[0_24px_60px_-30px_rgba(21,28,44,0.22)] p-6 sm:p-9 lg:p-10">
          <div className="text-center">
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#151C2C]">
              Student Login
            </h1>
            <p className="mt-2 text-sm text-[#151C2C]/65 leading-relaxed">
              Sign in to access your private Commerce class recordings.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
            <div>
              <label
                htmlFor="student-phone"
                className="block text-sm font-semibold text-[#151C2C] mb-1.5"
              >
                Registered Phone Number
              </label>
              <input
                id="student-phone"
                type="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(e) => {
                  setPhoneNumber(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="077 123 4567"
                className="w-full px-4 py-3 rounded-xl border border-[#151C2C]/15 bg-white text-[#151C2C] text-sm sg-tabular focus:border-[#1765D1] focus:ring-2 focus:ring-[#1765D1]/15 outline-none transition-all"
                required
              />
              {phoneNumber.trim() && (
                <p
                  className={`mt-1.5 text-xs sg-tabular ${
                    normalizedPreview ? 'text-[#1765D1]' : 'text-red-600'
                  }`}
                >
                  {normalizedPreview
                    ? `Format: ${normalizedPreview}`
                    : 'Enter a valid 9- or 10-digit Sri Lankan mobile number.'}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="student-password"
                className="block text-sm font-semibold text-[#151C2C] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="student-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3 pr-11 rounded-xl border border-[#151C2C]/15 bg-white text-[#151C2C] text-sm focus:border-[#1765D1] focus:ring-2 focus:ring-[#1765D1]/15 outline-none transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-[#151C2C]/45 hover:text-[#151C2C] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="sg-royal-button w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full text-sm font-bold tracking-wide text-white disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'SIGNING IN...' : 'LOGIN'}</span>
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-[#151C2C]/8 flex items-start gap-2.5 text-xs text-[#151C2C]/60 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#1765D1] shrink-0 mt-0.5" />
            <p>
              Student accounts are registered directly by the SG COMMERCE administrator. If you forgot your password, contact your teacher for a secure reset.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
