import { useEffect, useState } from 'react';
import {
  Play,
  Menu,
  X,
  MessageCircle,
  GraduationCap,
  ArrowRight,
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
  '(max-width: 639px) 380px, (max-width: 1023px) 420px, (max-width: 1279px) 465px, 530px';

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
    <div className="min-h-svh flex flex-col bg-white text-[#151C2C]">
      {/* Mobile / Tablet Floating Pill Header (< lg) */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 pointer-events-none">
        <div className="px-4 pt-3.5 flex items-center justify-between gap-2.5">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              onNavigate('/');
            }}
            className="pointer-events-auto inline-flex items-center h-11 px-3.5 rounded-full bg-white/95 backdrop-blur-md border border-[#151C2C]/8 shadow-[0_8px_24px_-12px_rgba(21,28,44,0.22)] whitespace-nowrap shrink-0"
            aria-label="SG COMMERCE Home"
          >
            <BrandMark compact />
          </a>

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate(isStudentLoggedIn ? '/student' : '/login');
              }}
              className="h-11 px-4 rounded-full bg-white/95 backdrop-blur-md border border-[#151C2C]/8 shadow-[0_8px_24px_-12px_rgba(21,28,44,0.22)] text-[13.5px] font-semibold text-[#151C2C] hover:text-[#1765D1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isStudentLoggedIn ? 'Portal' : 'Sign in'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="w-11 h-11 rounded-full bg-white/95 backdrop-blur-md border border-[#151C2C]/8 shadow-[0_8px_24px_-12px_rgba(21,28,44,0.22)] text-[#151C2C] hover:bg-[#F2F7FF] transition-colors cursor-pointer flex items-center justify-center shrink-0"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Floating Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="pointer-events-auto mx-4 mt-2.5 rounded-3xl border border-[#151C2C]/10 bg-white/98 backdrop-blur-md p-2.5 space-y-1 shadow-[0_18px_40px_-16px_rgba(21,28,44,0.28)]"
          >
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('/');
              }}
              className="block w-full text-left px-4 py-3 rounded-2xl text-[15px] font-semibold text-[#151C2C] hover:bg-[#F2F7FF] cursor-pointer min-h-[44px]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate(isStudentLoggedIn ? '/student' : '/login');
              }}
              className="block w-full text-left px-4 py-3 rounded-2xl text-[15px] font-semibold text-[#151C2C] hover:bg-[#F2F7FF] cursor-pointer min-h-[44px]"
            >
              {isStudentLoggedIn ? 'My Recordings' : 'Student Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('/admin');
              }}
              className="block w-full text-left px-4 py-3 rounded-2xl text-[15px] font-semibold text-[#151C2C] hover:bg-[#F2F7FF] cursor-pointer min-h-[44px]"
            >
              Admin
            </button>
          </nav>
        )}
      </header>

      {/* Desktop Pure-White Header (lg+) */}
      <header className="hidden lg:block sticky top-0 z-40 bg-white border-b border-[#151C2C]/6">
        <div className="max-w-[1380px] mx-auto px-10 h-18 flex items-center justify-between gap-6">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="whitespace-nowrap shrink-0"
            aria-label="SG COMMERCE Home"
          >
            <BrandMark />
          </a>

          <nav className="flex items-center gap-8 text-sm font-medium text-[#151C2C]/75">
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
        </div>
      </header>

      {/* Single-DOM Responsive Hero:
          - Mobile (< lg): Full-screen centered poster with fading portrait, overlapping gold title, compact credentials, gold pill + circular chat button
          - Desktop (lg+): Enlarged pure-white two-column layout with zero footer */}
      <main id="home" className="flex-1 bg-white flex flex-col justify-end lg:flex-row lg:items-end">
        <section className="w-full max-w-[1380px] mx-auto flex-1 flex flex-col justify-between lg:block px-0 sm:px-6 lg:px-10 pt-0 lg:pt-2 pb-6 sm:pb-8 lg:pb-0">
          <div className="flex-1 flex flex-col justify-between lg:grid lg:grid-cols-12 lg:gap-6 xl:gap-10 lg:items-end">
            {/* TEACHER PORTRAIT — Top-center poster on mobile, right column on laptop */}
            <div className="relative lg:order-2 lg:col-span-6 flex justify-center lg:justify-end self-center lg:self-end w-full pt-16 sm:pt-18 lg:pt-2">
              {hasTeacherPhoto ? (
                <div className="relative w-full max-w-[390px] sm:max-w-[440px] lg:max-w-[520px] xl:max-w-[580px] flex items-end justify-center overflow-hidden lg:overflow-visible">
                  {isDefaultCutout ? (
                    <picture className="relative z-0 flex items-end justify-center w-full">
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
                        className="w-auto max-w-full h-[46svh] min-h-[370px] max-h-[500px] sm:h-[52svh] sm:max-h-[540px] lg:w-full lg:h-auto lg:min-h-0 lg:max-h-[calc(100svh-84px)] xl:max-h-[min(calc(100svh-84px),760px)] object-contain object-bottom"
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
                      className="relative z-0 w-auto max-w-full h-[46svh] min-h-[370px] max-h-[500px] sm:h-[52svh] sm:max-h-[540px] lg:w-full lg:h-auto lg:min-h-0 lg:max-h-[calc(100svh-84px)] xl:max-h-[min(calc(100svh-84px),760px)] object-contain object-bottom"
                    />
                  )}
                  {/* Soft pure-white fade on mobile so overlapping typography stays crisp */}
                  <div
                    aria-hidden="true"
                    className="lg:hidden pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-white via-white/92 via-32% to-transparent"
                  />
                </div>
              ) : (
                <div className="relative w-full max-w-[340px] sm:max-w-[400px] aspect-[3/4] mb-4 lg:mb-10 rounded-[28px] overflow-hidden bg-white border border-[#151C2C]/10 shadow-[0_24px_50px_-28px_rgba(21,28,44,0.2)]">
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

            {/* TYPOGRAPHY, CREDENTIALS, & TWO PRIMARY BUTTONS — Overlapping poster stack on mobile, left column on laptop */}
            <div className="relative z-10 lg:order-1 lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left px-5 sm:px-6 lg:px-0 -mt-34 sm:-mt-38 lg:mt-0 lg:justify-center lg:pb-8 xl:pb-12">
              {/* Desktop Eyebrow */}
              <p className="hidden lg:block text-[15px] font-semibold tracking-[0.08em] text-[#1765D1]">
                O/L Commerce · Online · Sinhala Medium
              </p>

              {/* Main Sinhala Headline */}
              <h1
                className="lg:mt-4 font-extrabold text-[#151C2C] leading-[1.2] tracking-tight drop-shadow-[0_2px_12px_rgba(255,255,255,0.9)] lg:drop-shadow-none"
                style={{
                  fontFamily: 'var(--font-sinhala)',
                  fontSize: 'clamp(1.6rem, 3.6vw, 3.25rem)',
                  textWrap: 'balance',
                }}
              >
                {settings.headlineSinhala}
              </h1>

              {/* Giant Gold Subject Title */}
              <div
                className="mt-0.5 sm:mt-1 lg:mt-2 font-extrabold tracking-[-0.03em] leading-[0.94] sg-gold-gradient-text select-none"
                style={{
                  fontSize: 'clamp(2.9rem, 12.8vw, 6rem)',
                }}
                aria-label="COMMERCE"
              >
                COMMERCE
              </div>

              {/* Mobile Compact Class Line (mirroring reference clean horizontal balance without stats) */}
              <div className="lg:hidden mt-3 flex items-center justify-center gap-3 text-[#151C2C]">
                <span className="text-[19px] font-extrabold tracking-tight text-[#1765D1]">
                  O/L
                </span>
                <span className="h-7 w-px bg-[#151C2C]/20" aria-hidden="true" />
                <div className="text-left leading-tight">
                  <p className="text-[12.5px] font-bold tracking-[0.08em] text-[#151C2C] uppercase">
                    Commerce Class
                  </p>
                  <p className="text-[11.5px] font-semibold text-[#151C2C]/65">
                    Online · Sinhala Medium
                  </p>
                </div>
              </div>

              {/* Desktop Subtitle & Description */}
              <p className="hidden lg:block mt-3.5 text-[18px] font-bold tracking-[0.2em] text-[#151C2C]/75 uppercase">
                O/L COMMERCE CLASS
              </p>

              <p
                className="hidden lg:block mt-4.5 max-w-xl text-[17px] text-[#151C2C]/75 leading-[1.72]"
                style={{ fontFamily: 'var(--font-sinhala)' }}
              >
                {settings.classDescription}
              </p>

              {/* Teacher Information (compact rounded square on mobile like reference; circular border row on desktop) */}
              <div className="mt-5 lg:mt-9 lg:order-last lg:pt-6 lg:border-t lg:border-[#151C2C]/10 flex items-center gap-3.5 lg:gap-4 max-w-sm lg:max-w-xl text-left">
                <div className="w-13 h-13 lg:w-16 lg:h-16 rounded-2xl lg:rounded-full overflow-hidden bg-white border border-[#151C2C]/10 lg:border-2 lg:border-[#E5B52D]/70 shadow-[0_8px_20px_-10px_rgba(21,28,44,0.22)] lg:shadow-none shrink-0 flex items-center justify-center">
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
                    <GraduationCap className="w-6 h-6 lg:w-7 lg:h-7 text-[#1765D1]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="hidden lg:block text-[17px] font-bold text-[#151C2C] truncate">
                    {settings.teacherName}
                  </p>
                  <p className="text-[12.5px] sm:text-[13px] lg:text-[14px] font-bold lg:font-normal text-[#151C2C] lg:text-[#151C2C]/70 leading-snug">
                    {settings.teacherQualifications}
                  </p>
                  <p className="mt-0.5 text-[12px] sm:text-[12.5px] lg:text-[14px] font-medium text-[#151C2C]/70 lg:text-[#1765D1] inline-flex items-center gap-1.5 leading-snug">
                    <GraduationCap className="w-3.5 h-3.5 text-[#E5B52D] lg:hidden shrink-0" aria-hidden="true" />
                    <span className="truncate">{settings.university}</span>
                  </p>
                </div>
              </div>

              {/* ONLY TWO Primary Action Buttons on Public Homepage */}
              <div className="mt-6 lg:mt-8 w-full max-w-[380px] lg:max-w-none flex items-center justify-center lg:justify-start gap-3 lg:gap-4">
                <button
                  type="button"
                  onClick={handleWatchRecording}
                  className="sg-gold-button flex-1 lg:flex-none inline-flex items-center justify-center gap-2.5 px-6 lg:px-8 py-3.5 lg:py-4 rounded-full text-[15.5px] lg:text-[16px] font-bold text-[#151C2C] whitespace-nowrap shrink-0 cursor-pointer min-h-[54px] lg:min-h-[52px]"
                >
                  <Play className="w-4.5 h-4.5 fill-[#151C2C]" aria-hidden="true" />
                  <span>Watch Recording</span>
                  <ArrowRight className="w-4 h-4 lg:hidden stroke-[2.5]" aria-hidden="true" />
                </button>

                <a
                  href={joinHref}
                  target={joinHref !== '#' ? '_blank' : undefined}
                  rel={joinHref !== '#' ? 'noopener noreferrer' : undefined}
                  aria-label="Join Classes"
                  title="Join Classes"
                  onClick={(e) => {
                    if (joinHref === '#') {
                      e.preventDefault();
                      onNavigate('/login');
                    }
                  }}
                  className="group w-[54px] h-[54px] lg:w-auto lg:h-auto lg:px-8 lg:py-4 lg:min-h-[52px] rounded-full bg-white lg:bg-[#1765D1] lg:hover:bg-[#114ea3] border border-[#151C2C]/10 lg:border-0 shadow-[0_10px_26px_-10px_rgba(21,28,44,0.28)] lg:shadow-[0_10px_24px_-10px_rgba(23,101,209,0.45)] lg:hover:shadow-[0_16px_30px_-12px_rgba(23,101,209,0.55)] lg:hover:-translate-y-0.5 text-[#151C2C] lg:text-white hover:bg-[#1765D1] hover:text-white transition-all duration-180 inline-flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 text-[16px] font-semibold"
                >
                  <MessageCircle className="w-5 h-5 lg:w-4.5 lg:h-4.5 fill-[#151C2C] group-hover:fill-none lg:fill-none" aria-hidden="true" />
                  <span className="sr-only lg:not-sr-only">Join Classes</span>
                </a>
              </div>

              {/* Subtle bottom line on mobile (matching clean reference poster sign-off) */}
              <p
                className="lg:hidden mt-4 text-[13px] font-medium text-[#151C2C]/65 tracking-wide"
                style={{ fontFamily: 'var(--font-sinhala)' }}
              >
                {settings.teacherName} · O/L Commerce
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
