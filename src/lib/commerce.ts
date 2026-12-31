import type { AccountStatus, Grade, Month, RecordingPublic, StudentPublic, VideoProvider } from '../types';

export const MONTHS: Month[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const GRADES: Grade[] = ['Grade 10', 'Grade 11'];

export const DEFAULT_THUMBNAILS = [
  '/src/assets/images/thumb_accounting_basics_1798601220921.jpg',
  '/src/assets/images/thumb_business_strategy_1798601221376.jpg',
  '/src/assets/images/thumb_economics_market_1798601222354.jpg',
];

export const HERO_BACKDROP_IMAGE = '/src/assets/images/sg_hero_backdrop_1798601221255.jpg';

/**
 * Normalizes Sri Lankan phone numbers into E.164 format (+94XXXXXXXXX).
 * Accepts forms such as: 0771234567, 771234567, 94771234567, +94771234567,
 * including spaces, hyphens, or parentheses.
 */
export function normalizeSriLankanPhone(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  let digits = cleaned;
  if (digits.startsWith('+94')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('0094')) {
    digits = digits.slice(4);
  } else if (digits.startsWith('94') && digits.length === 11) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 10) {
    digits = digits.slice(1);
  }

  if (!/^[1-9][0-9]{8}$/.test(digits)) {
    return null;
  }

  return `+94${digits}`;
}

export function isValidPassword(password: string): { valid: boolean; reason?: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { valid: false, reason: 'Password must be 128 characters or fewer.' };
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, reason: 'Password must contain at least one letter and one number.' };
  }
  return { valid: true };
}

export function isSafeUrl(url: string, allowEmpty = true): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return allowEmpty;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/')
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidYear(year: string): boolean {
  return typeof year === 'string' && /^[0-9]{4}$/.test(year);
}

export function isValidLessonDate(date: string): boolean {
  if (typeof date !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
    return false;
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export interface ParsedVideoUrl {
  valid: boolean;
  provider: VideoProvider | null;
  embedUrl: string | null;
  isUnlistedWarning: boolean;
  error?: string;
}

export function parseVideoUrl(rawUrl: string): ParsedVideoUrl {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, provider: null, embedUrl: null, isUnlistedWarning: false, error: 'Video URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, provider: null, embedUrl: null, isUnlistedWarning: false, error: 'Please enter a valid HTTPS video URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, provider: null, embedUrl: null, isUnlistedWarning: false, error: 'Only HTTP/HTTPS video URLs are supported.' };
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube formats: watch?v=, youtu.be/, /embed/, /shorts/, /live/
  if (host === 'www.youtube.com' || host === 'youtube.com' || host === 'm.youtube.com' || host === 'www.youtube-nocookie.com' || host === 'youtube-nocookie.com') {
    let videoId = parsed.searchParams.get('v') || '';
    if (!videoId) {
      const match = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (match) videoId = match[1];
    }
    if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return {
        valid: true,
        provider: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
        isUnlistedWarning: true,
      };
    }
    return { valid: false, provider: null, embedUrl: null, isUnlistedWarning: false, error: 'Invalid YouTube video URL.' };
  }

  if (host === 'youtu.be') {
    const videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return {
        valid: true,
        provider: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
        isUnlistedWarning: true,
      };
    }
    return { valid: false, provider: null, embedUrl: null, isUnlistedWarning: false, error: 'Invalid YouTube short URL.' };
  }

  // Vimeo formats
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const match = parsed.pathname.match(/\/(?:video\/)?([0-9]{6,12})/);
    if (match) {
      return {
        valid: true,
        provider: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${match[1]}?title=0&byline=0&portrait=0`,
        isUnlistedWarning: false,
      };
    }
    return { valid: false, provider: null, embedUrl: null, isUnlistedWarning: false, error: 'Invalid Vimeo video URL.' };
  }

  // Direct HTTPS video asset (MP4, WebM, HLS) or Bunny/Cloudflare stream iframe
  if (parsed.protocol === 'https:') {
    return {
      valid: true,
      provider: 'direct',
      embedUrl: parsed.toString(),
      isUnlistedWarning: false,
    };
  }

  return {
    valid: false,
    provider: null,
    embedUrl: null,
    isUnlistedWarning: false,
    error: 'Private/direct video URLs must use HTTPS.',
  };
}

export function sortRecordingsByLessonDate<T extends Pick<RecordingPublic, 'lessonDate' | 'title'>>(
  recordings: T[],
  direction: 'asc' | 'desc' = 'desc'
): T[] {
  return [...recordings].sort((a, b) => {
    const dateCompare = direction === 'desc'
      ? b.lessonDate.localeCompare(a.lessonDate)
      : a.lessonDate.localeCompare(b.lessonDate);
    if (dateCompare !== 0) return dateCompare;
    return a.title.localeCompare(b.title);
  });
}

export function filterStudents(
  students: StudentPublic[],
  options: { query?: string; grade?: Grade | 'All'; status?: AccountStatus | 'All' }
): StudentPublic[] {
  const q = (options.query || '').trim().toLowerCase();
  const normalizedQuery = normalizeSriLankanPhone(q);

  return students.filter((student) => {
    if (options.grade && options.grade !== 'All' && student.grade !== options.grade) {
      return false;
    }
    if (options.status && options.status !== 'All' && student.accountStatus !== options.status) {
      return false;
    }
    if (!q) return true;
    return (
      student.fullName.toLowerCase().includes(q) ||
      student.phoneNumber.toLowerCase().includes(q) ||
      student.normalizedPhoneNumber.toLowerCase().includes(q) ||
      (normalizedQuery !== null && student.normalizedPhoneNumber === normalizedQuery)
    );
  });
}

export function formatWhatsAppHref(whatsappNumber: string, fallbackUrl?: string): string {
  if (fallbackUrl && isSafeUrl(fallbackUrl, false)) {
    return fallbackUrl.trim();
  }
  const normalized = normalizeSriLankanPhone(whatsappNumber);
  if (normalized) {
    return `https://wa.me/${normalized.slice(1)}`;
  }
  const digits = (whatsappNumber || '').replace(/[^0-9]/g, '');
  if (digits.length >= 9) {
    return `https://wa.me/${digits}`;
  }
  return '#';
}
