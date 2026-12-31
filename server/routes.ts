import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import {
  MONTHS,
  normalizeSriLankanPhone,
  isValidPassword,
  isSafeUrl,
  isValidLessonDate,
  parseVideoUrl,
  sortRecordingsByLessonDate,
  filterStudents,
} from '../src/lib/commerce';
import type { Grade, Month, RecordingStatus, AccountStatus } from '../src/types';
import {
  LoginRateLimiter,
  generateSessionToken,
  getConfiguredAdminEmail,
  getEnvAdminPassword,
  hashPassword,
  hashToken,
  safeEqualString,
  signPlaybackToken,
  verifyFirebaseAdminIdToken,
  verifyPassword,
} from './auth';
import {
  generateSafeId,
  loadDatabase,
  pruneExpiredSessions,
  revokeSessionsForSubject,
  saveDatabase,
  toRecordingAdmin,
  toStudentPublic,
  type StoredSession,
  type StoredStudent,
} from './store';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const STUDENT_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const PLAYBACK_TOKEN_TTL_MS = 10 * 60 * 1000;

const studentLoginLimiter = new LoginRateLimiter(5, 15 * 60 * 1000);
const adminLoginLimiter = new LoginRateLimiter(5, 15 * 60 * 1000);

const GradeEnum = z.enum(['Grade 10', 'Grade 11']);
const AccountStatusEnum = z.enum(['Active', 'Suspended']);
const RecordingStatusEnum = z.enum(['Draft', 'Published']);
const MonthEnum = z.enum(MONTHS as [Month, ...Month[]]);
const YearSchema = z.string().regex(/^[0-9]{4}$/, 'Academic year must be a 4-digit year.');

const createStudentSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  phoneNumber: z.string().trim().min(9, 'Phone number is required.').max(20),
  grade: GradeEnum,
  academicYear: YearSchema,
  password: z.string().min(8).max(128),
  accountStatus: AccountStatusEnum.optional().default('Active'),
});

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phoneNumber: z.string().trim().min(9).max(20).optional(),
  grade: GradeEnum.optional(),
  academicYear: YearSchema.optional(),
  accountStatus: AccountStatusEnum.optional(),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128),
});

const createRecordingSchema = z.object({
  title: z.string().trim().min(2, 'Recording title is required.').max(180),
  grade: GradeEnum,
  month: MonthEnum,
  academicYear: YearSchema,
  lessonDate: z.string().trim().refine(isValidLessonDate, 'Lesson date must be YYYY-MM-DD.'),
  videoUrl: z.string().trim().min(8, 'Video URL is required.').max(1000),
  description: z.string().trim().max(1500).optional().default(''),
  thumbnailUrl: z.string().trim().max(600).optional().default(''),
  status: RecordingStatusEnum.optional().default('Draft'),
});

const updateRecordingSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  grade: GradeEnum.optional(),
  month: MonthEnum.optional(),
  academicYear: YearSchema.optional(),
  lessonDate: z.string().trim().refine(isValidLessonDate, 'Lesson date must be YYYY-MM-DD.').optional(),
  videoUrl: z.string().trim().min(8).max(1000).optional(),
  description: z.string().trim().max(1500).optional(),
  thumbnailUrl: z.string().trim().max(600).optional(),
  status: RecordingStatusEnum.optional(),
});

const websiteSettingsSchema = z.object({
  websiteName: z.string().trim().min(2).max(80),
  headlineSinhala: z.string().trim().min(2).max(160),
  teacherName: z.string().trim().min(2).max(120),
  teacherQualifications: z.string().trim().max(240),
  university: z.string().trim().max(160),
  teacherPhotoUrl: z.string().trim().max(600),
  joinClassUrl: z.string().trim().max(600),
  whatsappNumber: z.string().trim().max(32),
  contactPhone: z.string().trim().max(32),
  facebookUrl: z.string().trim().max(400),
  youtubeUrl: z.string().trim().max(400),
  classDescription: z.string().trim().max(800),
});

const academicYearSchema = z.object({
  yearId: YearSchema,
  label: z.string().trim().min(2).max(40),
  isActive: z.boolean().optional().default(true),
});

const updateAcademicYearSchema = z.object({
  label: z.string().trim().min(2).max(40).optional(),
  isActive: z.boolean().optional(),
});

const uploadSchema = z.object({
  dataUrl: z.string().min(32).max(8 * 1024 * 1024),
  filename: z.string().max(120).optional().default('image'),
});

interface AuthedStudentRequest extends Request {
  student?: StoredStudent;
  sessionTokenHash?: string;
}

interface AuthedAdminRequest extends Request {
  admin?: { email: string; authMethod: 'password' | 'firebase'; subjectId: string };
  sessionTokenHash?: string;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 16 ? token : null;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function detectImageExtension(buffer: Buffer, mime: string): string | null {
  if (mime === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    mime === 'image/png' &&
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  if (
    mime === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function requireStudent(req: AuthedStudentRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Student sign-in is required.' });
    return;
  }
  const db = loadDatabase();
  const pruned = pruneExpiredSessions(db);
  if (pruned) saveDatabase(db);

  const tokenHash = hashToken(token);
  const session = db.sessions.find((s) => s.role === 'student' && s.tokenHash === tokenHash);
  if (!session) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  const student = db.students.find((st) => st.studentId === session.subjectId);
  if (!student) {
    revokeSessionsForSubject(db, 'student', session.subjectId);
    saveDatabase(db);
    res.status(401).json({ error: 'Account not found. Please contact the class administrator.' });
    return;
  }
  if (student.accountStatus !== 'Active') {
    revokeSessionsForSubject(db, 'student', student.studentId);
    saveDatabase(db);
    res.status(403).json({ error: 'Your account has been suspended. Please contact the administrator.' });
    return;
  }

  req.student = student;
  req.sessionTokenHash = tokenHash;
  next();
}

async function requireAdmin(req: AuthedAdminRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator sign-in is required.' });
    return;
  }

  const db = loadDatabase();
  const pruned = pruneExpiredSessions(db);
  if (pruned) saveDatabase(db);

  const tokenHash = hashToken(token);
  const session = db.sessions.find((s) => s.role === 'admin' && s.tokenHash === tokenHash);
  if (session) {
    req.admin = {
      email: session.email || getConfiguredAdminEmail(),
      authMethod: session.authMethod || 'password',
      subjectId: session.subjectId,
    };
    req.sessionTokenHash = tokenHash;
    next();
    return;
  }

  // Fallback: accept a live verified Firebase Admin ID token directly
  const verified = await verifyFirebaseAdminIdToken(token);
  if (verified.valid && verified.email && verified.uid) {
    req.admin = {
      email: verified.email,
      authMethod: 'firebase',
      subjectId: verified.uid,
    };
    next();
    return;
  }

  res.status(401).json({ error: 'Administrator session expired or unauthorized.' });
}

export function createApiRouter() {
  const router = express.Router();

  // Disable caching on API responses containing auth or dynamic records
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // --- Public Website Settings ---
  router.get('/public/settings', (_req, res) => {
    const db = loadDatabase();
    res.json({ settings: db.websiteSettings });
  });

  // --- Student Authentication (Phone + Password, No Self-Registration) ---
  router.post('/student/login', (req, res) => {
    const ip = getClientIp(req);
    const rawPhone = typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const normalized = normalizeSriLankanPhone(rawPhone);

    if (!normalized) {
      res.status(400).json({ error: 'Please enter a valid Sri Lankan phone number (e.g., 0771234567 or +94771234567).' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const rateKey = `student:${ip}:${normalized}`;
    const limit = studentLoginLimiter.check(rateKey);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many failed login attempts. Please wait ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s) and try again.`,
        retryAfterSeconds: limit.retryAfterSeconds,
      });
      return;
    }

    const db = loadDatabase();
    const student = db.students.find((s) => s.normalizedPhoneNumber === normalized);
    if (!student || !verifyPassword(password, student.passwordSalt, student.passwordHash)) {
      studentLoginLimiter.recordFailure(rateKey);
      res.status(401).json({ error: 'Invalid phone number or password.' });
      return;
    }

    if (student.accountStatus !== 'Active') {
      res.status(403).json({
        error: 'Your account is currently suspended. Please contact the SG COMMERCE administrator.',
      });
      return;
    }

    studentLoginLimiter.clear(rateKey);
    pruneExpiredSessions(db);
    const token = generateSessionToken();
    const now = Date.now();
    const expiresAt = new Date(now + STUDENT_SESSION_TTL_MS).toISOString();
    const session: StoredSession = {
      tokenHash: hashToken(token),
      role: 'student',
      subjectId: student.studentId,
      expiresAt,
      createdAt: new Date(now).toISOString(),
    };
    db.sessions.push(session);
    saveDatabase(db);

    res.json({
      token,
      expiresAt,
      student: toStudentPublic(student),
    });
  });

  router.post('/student/logout', (req, res) => {
    const token = getBearerToken(req);
    if (token) {
      const db = loadDatabase();
      const tokenHash = hashToken(token);
      db.sessions = db.sessions.filter((s) => !(s.role === 'student' && s.tokenHash === tokenHash));
      saveDatabase(db);
    }
    res.json({ ok: true });
  });

  router.get('/student/me', requireStudent, (req: AuthedStudentRequest, res) => {
    res.json({ student: toStudentPublic(req.student!) });
  });

  router.get('/student/academic-years', requireStudent, (req: AuthedStudentRequest, res) => {
    const db = loadDatabase();
    const years = db.academicYears
      .filter((y) => y.isActive)
      .sort((a, b) => b.yearId.localeCompare(a.yearId));
    res.json({ academicYears: years });
  });

  router.get('/student/recordings', requireStudent, (req: AuthedStudentRequest, res) => {
    const student = req.student!;
    const db = loadDatabase();

    const academicYear = typeof req.query.academicYear === 'string' && /^[0-9]{4}$/.test(req.query.academicYear)
      ? req.query.academicYear
      : student.academicYear;

    const monthParam = typeof req.query.month === 'string' ? req.query.month : '';
    const validMonth = MONTHS.includes(monthParam as Month) ? (monthParam as Month) : null;

    // Strictly enforce grade from authenticated server session (ignore any client grade query param)
    const filtered = db.recordings.filter((rec) => {
      if (rec.grade !== student.grade) return false;
      if (rec.status !== 'Published') return false;
      if (rec.academicYear !== academicYear) return false;
      if (validMonth && rec.month !== validMonth) return false;
      return true;
    });

    const sorted = sortRecordingsByLessonDate(filtered, 'desc').map((rec) => ({
      recordingId: rec.recordingId,
      title: rec.title,
      grade: rec.grade,
      month: rec.month,
      academicYear: rec.academicYear,
      lessonDate: rec.lessonDate,
      description: rec.description,
      thumbnailUrl: rec.thumbnailUrl,
      status: rec.status,
      provider: db.videoVault[rec.videoAssetId]?.provider || rec.provider || 'direct',
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
    }));

    // Also provide per-month published counts for the selected academic year (strictly student's grade)
    const monthCounts: Record<string, number> = {};
    for (const m of MONTHS) monthCounts[m] = 0;
    for (const rec of db.recordings) {
      if (rec.grade === student.grade && rec.status === 'Published' && rec.academicYear === academicYear) {
        monthCounts[rec.month] = (monthCounts[rec.month] || 0) + 1;
      }
    }

    res.json({
      grade: student.grade,
      academicYear,
      month: validMonth,
      recordings: sorted,
      monthCounts,
    });
  });

  router.get('/student/recordings/:recordingId/playback', requireStudent, (req: AuthedStudentRequest, res) => {
    const student = req.student!;
    const recordingId = String(req.params.recordingId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(recordingId)) {
      res.status(400).json({ error: 'Invalid recording identifier.' });
      return;
    }

    const db = loadDatabase();
    const recording = db.recordings.find((r) => r.recordingId === recordingId);
    if (!recording || recording.status !== 'Published') {
      res.status(404).json({ error: 'Recording not found or unavailable.' });
      return;
    }
    if (recording.grade !== student.grade) {
      res.status(403).json({ error: 'You are only authorized to watch recordings for your assigned grade.' });
      return;
    }

    const vault = db.videoVault[recording.videoAssetId];
    if (!vault || !vault.embedUrl) {
      res.status(404).json({ error: 'Video stream is not available for this recording.' });
      return;
    }

    const expiresAt = new Date(Date.now() + PLAYBACK_TOKEN_TTL_MS).toISOString();
    const playbackToken = signPlaybackToken({
      recordingId: recording.recordingId,
      studentId: student.studentId,
      grade: student.grade,
      expiresAt,
    });

    res.json({
      recordingId: recording.recordingId,
      title: recording.title,
      grade: recording.grade,
      month: recording.month,
      academicYear: recording.academicYear,
      lessonDate: recording.lessonDate,
      description: recording.description,
      provider: vault.provider,
      embedUrl: vault.embedUrl,
      playbackToken,
      expiresAt,
      isUnlistedWarning: vault.isUnlistedWarning,
    });
  });

  // --- Admin Authentication ---
  router.get('/admin/auth/status', (_req, res) => {
    const db = loadDatabase();
    const envPasswordConfigured = getEnvAdminPassword().length > 0;
    const setupRequired = !envPasswordConfigured && db.adminCredential === null;
    res.json({
      setupRequired,
      envPasswordConfigured,
      adminEmail: getConfiguredAdminEmail(),
    });
  });

  // First-run atomic admin password claim (permanently locks once claimed or when ADMIN_PASSWORD env var is set)
  router.post('/admin/setup', (req, res) => {
    if (getEnvAdminPassword().length > 0) {
      res.status(403).json({ error: 'Admin password is managed through server environment configuration.' });
      return;
    }
    const db = loadDatabase();
    if (db.adminCredential !== null) {
      res.status(403).json({ error: 'Administrator password has already been configured.' });
      return;
    }

    const email = typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim().toLowerCase()
      : getConfiguredAdminEmail();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const passwordCheck = isValidPassword(password);
    if (!passwordCheck.valid) {
      res.status(400).json({ error: passwordCheck.reason });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid administrator email address.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    db.adminCredential = {
      email,
      passwordSalt: salt,
      passwordHash: hash,
      claimedAt: now,
    };

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS).toISOString();
    db.sessions.push({
      tokenHash: hashToken(token),
      role: 'admin',
      subjectId: 'admin-primary',
      email,
      authMethod: 'password',
      expiresAt,
      createdAt: now,
    });
    saveDatabase(db);

    res.status(201).json({ token, email, authMethod: 'password', expiresAt });
  });

  router.post('/admin/login', (req, res) => {
    const ip = getClientIp(req);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const rateKey = `admin:${ip}:${email}`;
    const limit = adminLoginLimiter.check(rateKey);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many failed attempts. Please try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`,
      });
      return;
    }

    const db = loadDatabase();
    const envPassword = getEnvAdminPassword();
    let authorized = false;

    if (envPassword.length > 0) {
      const configuredEmail = getConfiguredAdminEmail();
      authorized = safeEqualString(email, configuredEmail) && safeEqualString(password, envPassword);
    } else if (db.adminCredential) {
      authorized =
        safeEqualString(email, db.adminCredential.email) &&
        verifyPassword(password, db.adminCredential.passwordSalt, db.adminCredential.passwordHash);
    } else {
      res.status(409).json({ error: 'Administrator password setup has not been completed yet.' });
      return;
    }

    if (!authorized) {
      adminLoginLimiter.recordFailure(rateKey);
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    adminLoginLimiter.clear(rateKey);
    pruneExpiredSessions(db);
    const token = generateSessionToken();
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS).toISOString();
    db.sessions.push({
      tokenHash: hashToken(token),
      role: 'admin',
      subjectId: 'admin-primary',
      email,
      authMethod: 'password',
      expiresAt,
      createdAt: now,
    });
    saveDatabase(db);

    res.json({ token, email, authMethod: 'password', expiresAt });
  });

  router.post('/admin/login/firebase', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    if (!idToken) {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }
    const verified = await verifyFirebaseAdminIdToken(idToken);
    if (!verified.valid || !verified.email || !verified.uid) {
      res.status(403).json({ error: verified.error || 'Unauthorized administrator account.' });
      return;
    }

    const db = loadDatabase();
    pruneExpiredSessions(db);
    const token = generateSessionToken();
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS).toISOString();
    db.sessions.push({
      tokenHash: hashToken(token),
      role: 'admin',
      subjectId: verified.uid,
      email: verified.email,
      authMethod: 'firebase',
      expiresAt,
      createdAt: now,
    });
    saveDatabase(db);

    res.json({ token, email: verified.email, authMethod: 'firebase', expiresAt });
  });

  router.post('/admin/logout', (req, res) => {
    const token = getBearerToken(req);
    if (token) {
      const db = loadDatabase();
      const tokenHash = hashToken(token);
      db.sessions = db.sessions.filter((s) => !(s.role === 'admin' && s.tokenHash === tokenHash));
      saveDatabase(db);
    }
    res.json({ ok: true });
  });

  // --- Admin Dashboard Overview ---
  router.get('/admin/overview', requireAdmin, (_req, res) => {
    const db = loadDatabase();
    const activeStudents = db.students.filter((s) => s.accountStatus === 'Active').length;
    const suspendedStudents = db.students.filter((s) => s.accountStatus === 'Suspended').length;
    const grade10Recordings = db.recordings.filter((r) => r.grade === 'Grade 10').length;
    const grade11Recordings = db.recordings.filter((r) => r.grade === 'Grade 11').length;
    const publishedRecordings = db.recordings.filter((r) => r.status === 'Published').length;
    const recentRecordings = [...db.recordings]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6)
      .map((r) => toRecordingAdmin(db, r));

    res.json({
      totalStudents: db.students.length,
      activeStudents,
      suspendedStudents,
      grade10Recordings,
      grade11Recordings,
      publishedRecordings,
      recentRecordings,
    });
  });

  // --- Admin Student Management ---
  router.get('/admin/students', requireAdmin, (req, res) => {
    const db = loadDatabase();
    const query = typeof req.query.search === 'string' ? req.query.search : '';
    const gradeParam = req.query.grade === 'Grade 10' || req.query.grade === 'Grade 11' ? (req.query.grade as Grade) : 'All';
    const statusParam = req.query.status === 'Active' || req.query.status === 'Suspended' ? (req.query.status as AccountStatus) : 'All';
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const pageSize = Math.min(50, Math.max(5, Number.parseInt(String(req.query.pageSize || '10'), 10) || 10));

    const publicList = db.students
      .map(toStudentPublic)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const filtered = filterStudents(publicList, { query, grade: gradeParam, status: statusParam });
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const items = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

    res.json({ students: items, total, page: safePage, pageSize, totalPages });
  });

  router.post('/admin/students', requireAdmin, (req, res) => {
    const parsed = createStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid student details.' });
      return;
    }
    const { fullName, phoneNumber, grade, academicYear, password, accountStatus } = parsed.data;
    const normalized = normalizeSriLankanPhone(phoneNumber);
    if (!normalized) {
      res.status(400).json({ error: 'Please enter a valid Sri Lankan phone number.' });
      return;
    }
    const pwCheck = isValidPassword(password);
    if (!pwCheck.valid) {
      res.status(400).json({ error: pwCheck.reason });
      return;
    }

    const db = loadDatabase();
    if (db.students.some((s) => s.normalizedPhoneNumber === normalized)) {
      res.status(409).json({ error: `A student with phone number ${normalized} is already registered.` });
      return;
    }

    const now = new Date().toISOString();
    const studentId = generateSafeId('stu');
    const authUid = generateSafeId('uid');
    const { salt, hash } = hashPassword(password);

    const record: StoredStudent = {
      studentId,
      fullName,
      phoneNumber: normalized,
      normalizedPhoneNumber: normalized,
      grade,
      academicYear,
      accountStatus,
      authUid,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
    };

    db.students.push(record);
    saveDatabase(db);
    res.status(201).json({ student: toStudentPublic(record) });
  });

  router.patch('/admin/students/:studentId', requireAdmin, (req, res) => {
    const studentId = String(req.params.studentId || '');
    const parsed = updateStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
      return;
    }

    const db = loadDatabase();
    const student = db.students.find((s) => s.studentId === studentId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    if (parsed.data.phoneNumber !== undefined) {
      const normalized = normalizeSriLankanPhone(parsed.data.phoneNumber);
      if (!normalized) {
        res.status(400).json({ error: 'Please enter a valid Sri Lankan phone number.' });
        return;
      }
      if (db.students.some((s) => s.studentId !== studentId && s.normalizedPhoneNumber === normalized)) {
        res.status(409).json({ error: `Phone number ${normalized} is already assigned to another student.` });
        return;
      }
      student.phoneNumber = normalized;
      student.normalizedPhoneNumber = normalized;
    }

    if (parsed.data.fullName !== undefined) student.fullName = parsed.data.fullName;
    if (parsed.data.grade !== undefined) {
      if (student.grade !== parsed.data.grade) {
        revokeSessionsForSubject(db, 'student', student.studentId);
      }
      student.grade = parsed.data.grade;
    }
    if (parsed.data.academicYear !== undefined) student.academicYear = parsed.data.academicYear;
    if (parsed.data.accountStatus !== undefined) {
      student.accountStatus = parsed.data.accountStatus;
      if (parsed.data.accountStatus === 'Suspended') {
        revokeSessionsForSubject(db, 'student', student.studentId);
      }
    }
    student.updatedAt = new Date().toISOString();

    saveDatabase(db);
    res.json({ student: toStudentPublic(student) });
  });

  router.post('/admin/students/:studentId/reset-password', requireAdmin, (req, res) => {
    const studentId = String(req.params.studentId || '');
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password.' });
      return;
    }
    const pwCheck = isValidPassword(parsed.data.newPassword);
    if (!pwCheck.valid) {
      res.status(400).json({ error: pwCheck.reason });
      return;
    }

    const db = loadDatabase();
    const student = db.students.find((s) => s.studentId === studentId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const { salt, hash } = hashPassword(parsed.data.newPassword);
    student.passwordSalt = salt;
    student.passwordHash = hash;
    student.updatedAt = new Date().toISOString();
    revokeSessionsForSubject(db, 'student', student.studentId);

    saveDatabase(db);
    res.json({ ok: true });
  });

  router.delete('/admin/students/:studentId', requireAdmin, (req, res) => {
    const studentId = String(req.params.studentId || '');
    const db = loadDatabase();
    const idx = db.students.findIndex((s) => s.studentId === studentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    db.students.splice(idx, 1);
    revokeSessionsForSubject(db, 'student', studentId);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Admin Recording Management (Grade 10 & Grade 11) ---
  router.get('/admin/recordings', requireAdmin, (req, res) => {
    const db = loadDatabase();
    const gradeParam = req.query.grade === 'Grade 10' || req.query.grade === 'Grade 11' ? (req.query.grade as Grade) : null;
    const monthParam = MONTHS.includes(req.query.month as Month) ? (req.query.month as Month) : null;
    const yearParam = typeof req.query.academicYear === 'string' && /^[0-9]{4}$/.test(req.query.academicYear) ? req.query.academicYear : null;
    const statusParam = req.query.status === 'Draft' || req.query.status === 'Published' ? (req.query.status as RecordingStatus) : null;

    const filtered = db.recordings.filter((r) => {
      if (gradeParam && r.grade !== gradeParam) return false;
      if (monthParam && r.month !== monthParam) return false;
      if (yearParam && r.academicYear !== yearParam) return false;
      if (statusParam && r.status !== statusParam) return false;
      return true;
    });

    const sorted = sortRecordingsByLessonDate(filtered, 'desc').map((r) => toRecordingAdmin(db, r));
    res.json({ recordings: sorted });
  });

  router.post('/admin/recordings', requireAdmin, (req, res) => {
    const parsed = createRecordingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid recording details.' });
      return;
    }

    const video = parseVideoUrl(parsed.data.videoUrl);
    if (!video.valid || !video.provider || !video.embedUrl) {
      res.status(400).json({ error: video.error || 'Invalid video URL.' });
      return;
    }

    if (!isSafeUrl(parsed.data.thumbnailUrl, true)) {
      res.status(400).json({ error: 'Invalid thumbnail image URL.' });
      return;
    }

    const db = loadDatabase();
    const now = new Date().toISOString();
    const recordingId = generateSafeId('rec');
    const videoAssetId = generateSafeId('vid');

    db.videoVault[videoAssetId] = {
      videoAssetId,
      videoUrl: parsed.data.videoUrl,
      embedUrl: video.embedUrl,
      provider: video.provider,
      isUnlistedWarning: video.isUnlistedWarning,
      updatedAt: now,
    };

    const rec = {
      recordingId,
      title: parsed.data.title,
      grade: parsed.data.grade,
      month: parsed.data.month,
      academicYear: parsed.data.academicYear,
      lessonDate: parsed.data.lessonDate,
      videoAssetId,
      description: parsed.data.description,
      thumbnailUrl: parsed.data.thumbnailUrl,
      status: parsed.data.status,
      provider: video.provider,
      createdAt: now,
      updatedAt: now,
    };

    db.recordings.push(rec);
    saveDatabase(db);
    res.status(201).json({ recording: toRecordingAdmin(db, rec) });
  });

  router.patch('/admin/recordings/:recordingId', requireAdmin, (req, res) => {
    const recordingId = String(req.params.recordingId || '');
    const parsed = updateRecordingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid recording update.' });
      return;
    }

    const db = loadDatabase();
    const rec = db.recordings.find((r) => r.recordingId === recordingId);
    if (!rec) {
      res.status(404).json({ error: 'Recording not found.' });
      return;
    }

    const now = new Date().toISOString();
    if (parsed.data.videoUrl !== undefined) {
      const video = parseVideoUrl(parsed.data.videoUrl);
      if (!video.valid || !video.provider || !video.embedUrl) {
        res.status(400).json({ error: video.error || 'Invalid video URL.' });
        return;
      }
      db.videoVault[rec.videoAssetId] = {
        videoAssetId: rec.videoAssetId,
        videoUrl: parsed.data.videoUrl,
        embedUrl: video.embedUrl,
        provider: video.provider,
        isUnlistedWarning: video.isUnlistedWarning,
        updatedAt: now,
      };
      rec.provider = video.provider;
    }

    if (parsed.data.thumbnailUrl !== undefined) {
      if (!isSafeUrl(parsed.data.thumbnailUrl, true)) {
        res.status(400).json({ error: 'Invalid thumbnail image URL.' });
        return;
      }
      rec.thumbnailUrl = parsed.data.thumbnailUrl;
    }

    if (parsed.data.title !== undefined) rec.title = parsed.data.title;
    if (parsed.data.grade !== undefined) rec.grade = parsed.data.grade;
    if (parsed.data.month !== undefined) rec.month = parsed.data.month;
    if (parsed.data.academicYear !== undefined) rec.academicYear = parsed.data.academicYear;
    if (parsed.data.lessonDate !== undefined) rec.lessonDate = parsed.data.lessonDate;
    if (parsed.data.description !== undefined) rec.description = parsed.data.description;
    if (parsed.data.status !== undefined) rec.status = parsed.data.status;
    rec.updatedAt = now;

    saveDatabase(db);
    res.json({ recording: toRecordingAdmin(db, rec) });
  });

  router.delete('/admin/recordings/:recordingId', requireAdmin, (req, res) => {
    const recordingId = String(req.params.recordingId || '');
    const db = loadDatabase();
    const idx = db.recordings.findIndex((r) => r.recordingId === recordingId);
    if (idx === -1) {
      res.status(404).json({ error: 'Recording not found.' });
      return;
    }
    const [removed] = db.recordings.splice(idx, 1);
    delete db.videoVault[removed.videoAssetId];
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Admin Academic Year Management ---
  router.get('/admin/academic-years', requireAdmin, (_req, res) => {
    const db = loadDatabase();
    const years = [...db.academicYears].sort((a, b) => b.yearId.localeCompare(a.yearId));
    res.json({ academicYears: years });
  });

  router.post('/admin/academic-years', requireAdmin, (req, res) => {
    const parsed = academicYearSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid academic year.' });
      return;
    }
    const db = loadDatabase();
    if (db.academicYears.some((y) => y.yearId === parsed.data.yearId)) {
      res.status(409).json({ error: `Academic year ${parsed.data.yearId} already exists.` });
      return;
    }
    const now = new Date().toISOString();
    const year = {
      yearId: parsed.data.yearId,
      label: parsed.data.label,
      isActive: parsed.data.isActive,
      createdAt: now,
      updatedAt: now,
    };
    db.academicYears.push(year);
    saveDatabase(db);
    res.status(201).json({ academicYear: year });
  });

  router.patch('/admin/academic-years/:yearId', requireAdmin, (req, res) => {
    const yearId = String(req.params.yearId || '');
    const parsed = updateAcademicYearSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid academic year update.' });
      return;
    }
    const db = loadDatabase();
    const year = db.academicYears.find((y) => y.yearId === yearId);
    if (!year) {
      res.status(404).json({ error: 'Academic year not found.' });
      return;
    }
    if (parsed.data.label !== undefined) year.label = parsed.data.label;
    if (parsed.data.isActive !== undefined) year.isActive = parsed.data.isActive;
    year.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ academicYear: year });
  });

  router.delete('/admin/academic-years/:yearId', requireAdmin, (req, res) => {
    const yearId = String(req.params.yearId || '');
    const db = loadDatabase();
    const inUse =
      db.recordings.some((r) => r.academicYear === yearId) ||
      db.students.some((s) => s.academicYear === yearId);
    if (inUse) {
      res.status(409).json({ error: 'Cannot delete an academic year that still has students or recordings assigned.' });
      return;
    }
    const idx = db.academicYears.findIndex((y) => y.yearId === yearId);
    if (idx === -1) {
      res.status(404).json({ error: 'Academic year not found.' });
      return;
    }
    db.academicYears.splice(idx, 1);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Admin Website Settings ---
  router.get('/admin/settings', requireAdmin, (_req, res) => {
    const db = loadDatabase();
    res.json({ settings: db.websiteSettings });
  });

  router.put('/admin/settings', requireAdmin, (req, res) => {
    const parsed = websiteSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid website settings.' });
      return;
    }
    const d = parsed.data;
    if (
      !isSafeUrl(d.teacherPhotoUrl, true) ||
      !isSafeUrl(d.joinClassUrl, true) ||
      !isSafeUrl(d.facebookUrl, true) ||
      !isSafeUrl(d.youtubeUrl, true)
    ) {
      res.status(400).json({ error: 'One or more URLs are invalid. Use HTTPS URLs or uploaded image paths.' });
      return;
    }

    const db = loadDatabase();
    db.websiteSettings = {
      ...d,
      updatedAt: new Date().toISOString(),
    };
    saveDatabase(db);
    res.json({ settings: db.websiteSettings });
  });

  // --- Admin Image Upload (Teacher Photo & Recording Thumbnails) ---
  router.post('/admin/upload', requireAdmin, (req, res) => {
    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid image upload payload.' });
      return;
    }
    const match = parsed.data.dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
      return;
    }

    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Image file must be 5 MB or smaller.' });
      return;
    }

    const ext = detectImageExtension(buffer, mime);
    if (!ext) {
      res.status(400).json({ error: 'Uploaded file does not match a valid image signature.' });
      return;
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const safeName = `${crypto.randomUUID()}.${ext}`;
    const resolved = path.resolve(UPLOADS_DIR, safeName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file destination.' });
      return;
    }

    fs.writeFileSync(resolved, buffer);
    res.status(201).json({ url: `/uploads/${safeName}` });
  });

  return router;
}
