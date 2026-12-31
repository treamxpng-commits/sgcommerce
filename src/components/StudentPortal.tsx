import { useCallback, useEffect, useState } from 'react';
import {
  Play,
  LogOut,
  Calendar,
  BookOpen,
  X,
  Loader2,
  Lock,
  AlertCircle,
  Home,
} from 'lucide-react';
import type {
  AcademicYear,
  AppRoute,
  Month,
  RecordingPlaybackResponse,
  RecordingPublic,
  StudentPublic,
} from '../types';
import { DEFAULT_THUMBNAILS, isSafeUrl, MONTHS } from '../lib/commerce';
import { api, ApiError } from '../lib/api';
import { BrandMark } from './BrandMark';

interface StudentPortalProps {
  student: StudentPublic;
  onLogout: () => void;
  onSessionExpired: (message?: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export function StudentPortal({
  student,
  onLogout,
  onSessionExpired,
  onNavigate,
}: StudentPortalProps) {
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>(student.academicYear);
  const [selectedMonth, setSelectedMonth] = useState<Month>(
    MONTHS[new Date().getMonth()] || 'January'
  );
  const [recordings, setRecordings] = useState<RecordingPublic[]>([]);
  const [monthCounts, setMonthCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  // Video player state
  const [activePlayback, setActivePlayback] = useState<RecordingPlaybackResponse | null>(null);
  const [loadingPlayback, setLoadingPlayback] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .studentAcademicYears()
      .then((res) => {
        if (!active) return;
        setAcademicYears(res.academicYears);
        if (
          res.academicYears.length > 0 &&
          !res.academicYears.some((y) => y.yearId === student.academicYear)
        ) {
          setSelectedYear(res.academicYears[0].yearId);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          onSessionExpired(err.message);
        }
      });
    return () => {
      active = false;
    };
  }, [student.academicYear, onSessionExpired]);

  const loadRecordings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.studentRecordings(selectedYear, selectedMonth);
      setRecordings(res.recordings);
      setMonthCounts(res.monthCounts || {});
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onSessionExpired(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : 'Could not load recordings.');
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedMonth, onSessionExpired]);

  useEffect(() => {
    void loadRecordings();
  }, [loadRecordings]);

  const openRecording = async (recordingId: string) => {
    setPlaybackError(null);
    setLoadingPlayback(true);
    setActivePlayback(null);
    try {
      const playback = await api.studentPlayback(recordingId);
      setActivePlayback(playback);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onSessionExpired(err.message);
        return;
      }
      setPlaybackError(err instanceof Error ? err.message : 'Unable to open this recording.');
    } finally {
      setLoadingPlayback(false);
    }
  };

  const closePlayer = () => {
    setActivePlayback(null);
    setPlaybackError(null);
  };

  const isDirectVideoFile = (url: string) => {
    return /\.(mp4|webm|ogg|m3u8)(\?.*)?$/i.test(url);
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#151C2C]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-15 sm:h-17 lg:h-18 flex items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="cursor-pointer whitespace-nowrap shrink-0"
            aria-label="SG COMMERCE Home"
          >
            <BrandMark />
          </button>

          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-[#151C2C]/70 hover:text-[#1765D1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Public Site</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full border border-[#151C2C]/15 text-xs sm:text-sm font-semibold text-[#151C2C] hover:bg-[#F2F7FF] hover:border-[#1765D1]/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-9">
        {/* Welcome Banner */}
        <section className="bg-white rounded-3xl border border-[#151C2C]/8 p-5 sm:p-7 lg:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-[#1765D1] uppercase">
              Private Student Recording Portal
            </p>
            <h1 className="mt-1.5 text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-[#151C2C]">
              Welcome, {student.fullName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs sm:text-sm text-[#151C2C]/70">
              <span className="font-semibold text-[#151C2C]">
                Your Class: {student.grade} Commerce
              </span>
              <span aria-hidden="true">·</span>
              <span className="sg-tabular">Registered Year: {student.academicYear}</span>
              <span aria-hidden="true">·</span>
              <span>Sinhala Medium</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 shrink-0">
            <label htmlFor="student-year-select" className="text-xs font-semibold text-[#151C2C]/65 sm:mr-1">
              Academic Year
            </label>
            <select
              id="student-year-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-[#151C2C]/15 bg-[#F2F7FF]/60 text-sm font-semibold text-[#151C2C] sg-tabular focus:border-[#1765D1] outline-none cursor-pointer min-h-[44px]"
            >
              {academicYears.length > 0 ? (
                academicYears.map((yr) => (
                  <option key={yr.yearId} value={yr.yearId}>
                    {yr.label}
                  </option>
                ))
              ) : (
                <option value={student.academicYear}>{student.academicYear}</option>
              )}
            </select>
          </div>
        </section>

        {/* Month Navigation (January–December) */}
        <section className="mt-6 sm:mt-8" aria-label="Select recording month">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm sm:text-base font-bold text-[#151C2C]">Select Month</h2>
            <p className="text-xs text-[#151C2C]/55 sg-tabular">
              Showing {student.grade} · {selectedYear}
            </p>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2">
            {MONTHS.map((month) => {
              const active = selectedMonth === month;
              const count = monthCounts[month] || 0;
              return (
                <button
                  key={month}
                  type="button"
                  onClick={() => setSelectedMonth(month)}
                  className={`px-2 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 whitespace-nowrap min-h-[48px] ${
                    active
                      ? 'bg-[#1765D1] text-white shadow-sm'
                      : 'bg-white text-[#151C2C]/80 border border-[#151C2C]/8 hover:bg-[#F2F7FF] hover:text-[#1765D1]'
                  }`}
                >
                  <span>{month.slice(0, 3)}</span>
                  <span
                    className={`text-[10px] sg-tabular ${
                      active ? 'text-white/80' : count > 0 ? 'text-[#1765D1] font-bold' : 'text-[#151C2C]/35'
                    }`}
                  >
                    {count} {count === 1 ? 'lesson' : 'lessons'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Playback error banner */}
        {playbackError && (
          <div
            role="alert"
            className="mt-6 flex items-center justify-between gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4.5 h-4.5 shrink-0 text-red-600" />
              <span>{playbackError}</span>
            </div>
            <button
              type="button"
              onClick={() => setPlaybackError(null)}
              aria-label="Dismiss playback error"
              className="p-1 rounded-lg hover:bg-red-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Recordings List */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-[#151C2C]">
              {selectedMonth} {selectedYear} Recordings
            </h2>
            <span className="text-xs text-[#151C2C]/55 sg-tabular">
              {recordings.length} {recordings.length === 1 ? 'recording' : 'recordings'}
            </span>
          </div>

          {error ? (
            <div className="bg-white rounded-2xl border border-red-200 p-8 text-center">
              <p className="text-sm text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => void loadRecordings()}
                className="mt-4 px-5 py-2 rounded-full bg-[#1765D1] text-white text-sm font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-[#151C2C]/8 overflow-hidden animate-pulse"
                >
                  <div className="aspect-video bg-[#F2F7FF]" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 bg-[#F5F6F8] rounded w-3/4" />
                    <div className="h-3 bg-[#F5F6F8] rounded w-1/3" />
                    <div className="h-3 bg-[#F5F6F8] rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : recordings.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#151C2C]/8 px-6 py-16 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F2F7FF] text-[#1765D1] flex items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </div>
              <p className="mt-4 text-base font-semibold text-[#151C2C]">
                No recordings available for this month.
              </p>
              <p className="mt-1.5 text-sm text-[#151C2C]/60">
                Choose another month or academic year above to browse published {student.grade} lessons.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recordings.map((rec, index) => {
                const thumbSrc =
                  rec.thumbnailUrl && isSafeUrl(rec.thumbnailUrl, false) && !failedThumbIds[rec.recordingId]
                    ? rec.thumbnailUrl
                    : DEFAULT_THUMBNAILS[index % DEFAULT_THUMBNAILS.length];

                return (
                  <article
                    key={rec.recordingId}
                    className="group bg-white rounded-2xl border border-[#151C2C]/8 overflow-hidden flex flex-col hover:border-[#1765D1]/35 hover:shadow-[0_18px_36px_-22px_rgba(21,28,44,0.22)] transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => void openRecording(rec.recordingId)}
                      className="relative aspect-video w-full overflow-hidden bg-[#F2F7FF] text-left cursor-pointer"
                      aria-label={`Play ${rec.title}`}
                    >
                      <img
                        src={thumbSrc}
                        alt={rec.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setFailedThumbIds((prev) => ({ ...prev, [rec.recordingId]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-[#151C2C]/25 group-hover:bg-[#151C2C]/35 transition-colors flex items-center justify-center">
                        <span className="w-13 h-13 rounded-full bg-[#E5B52D] text-[#151C2C] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                          <Play className="w-5.5 h-5.5 fill-[#151C2C] ml-0.5" />
                        </span>
                      </div>
                    </button>

                    <div className="p-5 flex-1 flex flex-col">
                      <p className="text-xs text-[#151C2C]/55 inline-flex items-center gap-1.5 sg-tabular">
                        <Calendar className="w-3.5 h-3.5 text-[#1765D1]" />
                        <span>{rec.lessonDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{rec.month}</span>
                      </p>
                      <h3 className="mt-2 text-base font-bold text-[#151C2C] leading-snug line-clamp-2">
                        {rec.title}
                      </h3>
                      {rec.description && (
                        <p className="mt-2 text-sm text-[#151C2C]/65 leading-relaxed line-clamp-2">
                          {rec.description}
                        </p>
                      )}
                      <div className="mt-auto pt-4">
                        <button
                          type="button"
                          onClick={() => void openRecording(rec.recordingId)}
                          className="inline-flex items-center gap-2 text-sm font-bold text-[#1765D1] hover:text-[#114ea3] transition-colors cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Watch Lesson</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Protected Playback Loading Overlay */}
      {loadingPlayback && (
        <div className="fixed inset-0 z-50 bg-[#151C2C]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl px-8 py-6 flex items-center gap-3 shadow-xl">
            <Loader2 className="w-5 h-5 animate-spin text-[#1765D1]" />
            <span className="text-sm font-semibold text-[#151C2C]">
              Verifying access and loading recording...
            </span>
          </div>
        </div>
      )}

      {/* Protected Video Player Modal */}
      {activePlayback && (
        <div
          className="fixed inset-0 z-50 bg-[#151C2C]/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-player-title"
        >
          <div className="w-full max-w-4xl bg-white rounded-3xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-[#151C2C]/10 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[#1765D1] font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {activePlayback.grade} · {activePlayback.month} {activePlayback.academicYear}
                  </span>
                </p>
                <h2
                  id="video-player-title"
                  className="mt-1 text-lg font-bold text-[#151C2C] truncate"
                >
                  {activePlayback.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closePlayer}
                aria-label="Close video player"
                className="p-2 rounded-xl text-[#151C2C]/55 hover:text-[#151C2C] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#151C2C] aspect-video w-full">
              {activePlayback.provider === 'direct' && isDirectVideoFile(activePlayback.embedUrl) ? (
                <video
                  src={activePlayback.embedUrl}
                  controls
                  controlsList="nodownload"
                  autoPlay
                  className="w-full h-full"
                >
                  Your browser does not support video playback.
                </video>
              ) : (
                <iframe
                  src={activePlayback.embedUrl}
                  title={activePlayback.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
            </div>

            <div className="p-6 space-y-2">
              <p className="text-xs text-[#151C2C]/55 sg-tabular">
                Lesson Date: {activePlayback.lessonDate} · Authorized for {student.fullName}
              </p>
              {activePlayback.description && (
                <p className="text-sm text-[#151C2C]/75 leading-relaxed">
                  {activePlayback.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
