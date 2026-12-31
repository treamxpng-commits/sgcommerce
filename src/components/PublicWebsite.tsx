import { useEffect, useState } from 'react';
import {
  Play,
  Menu,
  X,
  MessageCircle,
  GraduationCap,
} from 'lucide-react';
import type { AppRoute, WebsiteSettings } from '../types';
import { formatWhatsAppHref, HERO_BACKDROP_IMAGE, isSafeUrl } from '../lib/commerce';
import { BrandMark } from './BrandMark';

const DEFAULT_HERO_WEBP = '/assets/aistudio/sg-teacher-portrait.webp';
const DEFAULT_HERO_WEBP_LG = '/assets/aistudio/sg-teacher-portrait-lg.webp';
const DEFAULT_HERO_WEBP_SM = '/assets/aistudio/sg-teacher-portrait-sm.webp';
const DEFAULT_HERO_WEBP_XS = '/assets/aistudio/sg-teacher-portrait-320.webp';
const DEFAULT_AVATAR_WEBP = '/assets/aistudio/sg-teacher-avatar.webp';
const DEFAULT_HERO_SRCSET = `${DEFAULT_HERO_WEBP_XS} 320w, ${DEFAULT_HERO_WEBP_SM} 520w, ${DEFAULT_HERO_WEBP} 680w, ${DEFAULT_HERO_WEBP_LG} 800w`;
const DEFAULT_HERO_SIZES =
  '(max-width: 639px) 340px, (max-width: 1023px) 405px, (max-width: 1279px) 465px, 530px';

interface PublicWebsiteProps {
  settings: WebsiteSettings;
  isStudentLoggedIn: boolean;
  onNavigate: (route: AppRoute) => void;
}

export function PublicWebsite({
  settings,
  isStudentLoggedIn,
  onNavigate,
}: PublicWebsiteProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [teacherPhotoFailed, setTeacherPhotoFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const hasTeacherPhoto =
    Boolean(settings.teacherPhotoUrl) &&
    isSafeUrl(settings.teacherPhotoUrl, false) &&
    !teacherPhotoFailed;

  const isDefaultCutout =
    settings.teacherPhotoUrl === DEFAULT_HERO_WEBP ||
    settings.teacherPhotoUrl === DEFAULT_HERO_WEBP_LG ||
    settings.teacherPhotoUrl === '/assets/aistudio/sg-teacher-portrait.png';

  const avatarSrc = isDefaultCutout && !avatarFailed ? DEFAULT_AVATAR_WEBP : settings.teacherPhotoUrl;

  const joinHref = formatWhatsAppHref(settings.whatsappNumber, settings.joinClassUrl);

  const handleWatchRecording = () => {
    onNavigate(isStudentLoggedIn ? '/student' : '/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#151C2C]">
      {/* Minimalist Pure-White Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#151C2C]/6">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-10 h-15 sm:h-17 lg:h-18 flex items-center justify-between gap-6">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              onNavigate('/');
            }}
            className="whitespace-nowrap shrink-0"
            aria-label="SG COMMERCE Home"
          >
            <BrandMark />
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#151C2C]/75">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="hover:text-[#1765D1] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Home
            </a>
            <button
              type="button"
              onClick={() => onNavigate(isStudentLoggedIn ? '/student' : '/login')}
              className="hover:text-[#1765D1] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
            >
              {isStudentLoggedIn ? 'My Recordings' : 'Student Login'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="hover:text-[#1765D1] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
            >
              Admin
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2.5 -mr-1.5 rounded-xl text-[#151C2C] hover:bg-[#F2F7FF] transition-colors cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="md:hidden border-t border-[#151C2C]/8 bg-white px-4 py-3 space-y-1 shadow-lg"
          >
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('/');
              }}
              className="block w-full text-left px-4 py-3 rounded-xl text-[15px] font-semibold text-[#151C2C] hover:bg-[#F2F7FF] cursor-pointer min-h-[44px]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate(isStudentLoggedIn ? '/student' : '/login');
              }}
              className="block w-full text-left px-4 py-3 rounded-xl text-[15px] font-semibold text-[#151C2C] hover:bg-[#F2F7FF] cursor-pointer min-h-[44px]"
            >
              {isStudentLoggedIn ? 'My Recordings' : 'Student Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('/admin');
              }}
              className="block w-full text-left px-4 py-3 rounded-xl text-[15px] font-semibold text-[#151C2C] hover:bg-[#F2F7FF] cursor-pointer min-h-[44px]"
            >
              Admin
            </button>
          </nav>
        )}
      </header>

      {/* Main Pure-White Full-Viewport Two-Column Hero — Enlarged Text & Teacher Portrait */}
      <main id="home" className="flex-1 bg-white flex items-end">
        <section className="w-full max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-10 pt-5 sm:pt-7 lg:pt-2 pb-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-6 xl:gap-10 items-end">
            {/* LEFT COLUMN: Enlarged Typography, Intro, ONLY TWO Primary Buttons, Teacher Info */}
            <div className="lg:col-span-6 flex flex-col justify-center pb-2 sm:pb-6 lg:pb-8 xl:pb-12">
              <p className="text-[13px] sm:text-sm lg:text-[15px] font-semibold tracking-[0.08em] text-[#1765D1]">
                O/L Commerce · Online · Sinhala Medium
              </p>

              <h1
                className="mt-2.5 sm:mt-4 font-extrabold text-[#151C2C] leading-[1.22] tracking-tight"
                style={{
                  fontFamily: 'var(--font-sinhala)',
                  fontSize: 'clamp(1.95rem, 3.6vw, 3.25rem)',
                  textWrap: 'balance',
                }}
              >
                {settings.headlineSinhala}
              </h1>

              <div
                className="mt-1 sm:mt-2 font-extrabold tracking-[-0.03em] leading-[0.94] sg-gold-gradient-text select-none"
                style={{
                  fontSize: 'clamp(3.25rem, 7vw, 6rem)',
                }}
                aria-label="COMMERCE"
              >
                COMMERCE
              </div>

              <p className="mt-2.5 sm:mt-3.5 text-sm sm:text-base lg:text-[18px] font-bold tracking-[0.2em] text-[#151C2C]/75 uppercase">
                O/L COMMERCE CLASS
              </p>

              <p
                className="mt-3.5 sm:mt-4.5 max-w-xl text-[15px] sm:text-base lg:text-[17px] text-[#151C2C]/75 leading-[1.72]"
                style={{ fontFamily: 'var(--font-sinhala)' }}
              >
                {settings.classDescription}
              </p>

              {/* ONLY TWO Primary Action Buttons on Public Homepage */}
              <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={handleWatchRecording}
                  className="sg-gold-button inline-flex items-center justify-center gap-2.5 px-8 py-3.5 sm:py-4 rounded-full text-[16px] font-bold text-[#151C2C] whitespace-nowrap shrink-0 cursor-pointer min-h-[52px] w-full sm:w-auto"
                >
                  <Play className="w-4.5 h-4.5 fill-[#151C2C]" aria-hidden="true" />
                  <span>Watch Recording</span>
                </button>

                <a
                  href={joinHref}
                  target={joinHref !== '#' ? '_blank' : undefined}
                  rel={joinHref !== '#' ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (joinHref === '#') {
                      e.preventDefault();
                      onNavigate('/login');
                    }
                  }}
                  className="sg-royal-button inline-flex items-center justify-center gap-2.5 px-8 py-3.5 sm:py-4 rounded-full text-[16px] font-semibold text-white whitespace-nowrap shrink-0 min-h-[52px] w-full sm:w-auto"
                >
                  <MessageCircle className="w-4.5 h-4.5" aria-hidden="true" />
                  <span>Join Classes</span>
                </a>
              </div>

              {/* Teacher Information (enlarged & integrated cleanly on white) */}
              <div className="mt-7 sm:mt-8 xl:mt-9 pt-5 sm:pt-6 border-t border-[#151C2C]/10 flex items-center gap-4 max-w-xl">
                <div className="w-15 h-15 sm:w-16 sm:h-16 rounded-full overflow-hidden bg-white border-2 border-[#E5B52D]/70 shrink-0 flex items-center justify-center">
                  {hasTeacherPhoto ? (
                    <img
                      src={avatarSrc}
                      alt={settings.teacherName}
                      width={64}
                      height={64}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => {
                        if (isDefaultCutout && !avatarFailed) {
                          setAvatarFailed(true);
                        } else {
                          setTeacherPhotoFailed(true);
                        }
                      }}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <GraduationCap className="w-7 h-7 text-[#1765D1]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] sm:text-[17px] font-bold text-[#151C2C] truncate">
                    {settings.teacherName}
                  </p>
                  <p className="text-[13px] sm:text-[14px] text-[#151C2C]/70 mt-0.5 leading-snug">
                    {settings.teacherQualifications}
                  </p>
                  <p className="text-[13px] sm:text-[14px] font-medium text-[#1765D1] mt-0.5 truncate">
                    {settings.university}
                  </p>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Enlarged Seamless Teacher Portrait Cutout on Pure White */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end self-end">
              {hasTeacherPhoto ? (
                <div className="relative w-full max-w-[340px] sm:max-w-[430px] lg:max-w-[520px] xl:max-w-[580px] flex items-end justify-center pt-1 lg:pt-2">
                  {isDefaultCutout ? (
                    <picture className="relative z-10 flex items-end justify-center w-full">
                      <source
                        type="image/webp"
                        srcSet={DEFAULT_HERO_SRCSET}
                        sizes={DEFAULT_HERO_SIZES}
                      />
                      <img
                        src="/assets/aistudio/sg-teacher-portrait.png"
                        alt={`${settings.teacherName} – O/L Commerce Lecturer`}
                        width={800}
                        height={1111}
                        fetchPriority="high"
                        decoding="sync"
                        referrerPolicy="no-referrer"
                        onError={() => setTeacherPhotoFailed(true)}
                        className="w-full max-h-[450px] sm:max-h-[540px] lg:max-h-[calc(100svh-84px)] xl:max-h-[min(calc(100svh-84px),760px)] h-auto object-contain object-bottom"
                      />
                    </picture>
                  ) : (
                    <img
                      src={settings.teacherPhotoUrl}
                      alt={`${settings.teacherName} – O/L Commerce Lecturer`}
                      fetchPriority="high"
                      decoding="sync"
                      referrerPolicy="no-referrer"
                      onError={() => setTeacherPhotoFailed(true)}
                      className="relative z-10 w-full max-h-[450px] sm:max-h-[540px] lg:max-h-[calc(100svh-84px)] xl:max-h-[min(calc(100svh-84px),760px)] h-auto object-contain object-bottom"
                    />
                  )}
                </div>
              ) : (
                <div className="relative w-full max-w-[340px] sm:max-w-[400px] aspect-[3/4] mb-6 lg:mb-10 rounded-[28px] overflow-hidden bg-white border border-[#151C2C]/10 shadow-[0_24px_50px_-28px_rgba(21,28,44,0.2)]">
                  {!backdropFailed && (
                    <img
                      src={HERO_BACKDROP_IMAGE}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={() => setBackdropFailed(true)}
                      className="absolute inset-0 w-full h-full object-cover opacity-55"
                    />
                  )}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-white/75 via-white/30 to-white/50"
                    aria-hidden="true"
                  />
                  <div className="relative z-10 w-full h-full flex items-center justify-center p-7">
                    <div className="w-full max-w-[290px] rounded-2xl bg-white/92 backdrop-blur-md border border-[#E5B52D]/40 shadow-[0_18px_40px_-24px_rgba(21,28,44,0.22)] px-6 py-8 text-center">
                      <div className="w-20 h-20 mx-auto rounded-full bg-[#151C2C] border-2 border-[#E5B52D] flex items-center justify-center">
                        <span className="text-2xl font-extrabold tracking-tight text-[#E5B52D]">
                          SG
                        </span>
                      </div>
                      <p className="mt-4 text-xs font-semibold tracking-[0.16em] uppercase text-[#1765D1]">
                        O/L Commerce
                      </p>
                      <p className="mt-1.5 text-lg font-extrabold text-[#151C2C] leading-snug">
                        {settings.teacherName}
                      </p>
                      <div className="mt-4 h-px w-12 mx-auto bg-[#E5B52D]" aria-hidden="true" />
                      <p className="mt-4 text-xs text-[#151C2C]/70 leading-relaxed">
                        Official Teacher Portrait
                      </p>
                      <p className="mt-1 text-[11px] text-[#151C2C]/55">
                        Upload via Admin Website Settings
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
