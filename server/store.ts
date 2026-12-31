import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AcademicYear,
  AccountStatus,
  Grade,
  Month,
  RecordingAdmin,
  RecordingPublic,
  RecordingStatus,
  StudentPublic,
  VideoProvider,
  WebsiteSettings,
} from '../src/types';

export interface StoredStudent extends StudentPublic {
  passwordSalt: string;
  passwordHash: string;
}

export interface StoredRecording extends RecordingPublic {
  videoAssetId: string;
}

export interface VideoVaultEntry {
  videoAssetId: string;
  videoUrl: string;
  embedUrl: string;
  provider: VideoProvider;
  isUnlistedWarning: boolean;
  updatedAt: string;
}

export interface StoredSession {
  tokenHash: string;
  role: 'student' | 'admin';
  subjectId: string;
  email?: string;
  authMethod?: 'password' | 'firebase';
  expiresAt: string;
  createdAt: string;
}

export interface AdminCredentialRecord {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  claimedAt: string;
}

export interface DatabaseSchema {
  version: number;
  adminCredential: AdminCredentialRecord | null;
  websiteSettings: WebsiteSettings;
  academicYears: AcademicYear[];
  students: StoredStudent[];
  recordings: StoredRecording[];
  videoVault: Record<string, VideoVaultEntry>;
  sessions: StoredSession[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'sgcommerce.json');

function createDefaultDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  return {
    version: 1,
    adminCredential: null,
    websiteSettings: {
      websiteName: 'SG COMMERCE',
      headlineSinhala: 'ලංකාවේ විශාලතම Commerce පන්තිය',
      teacherName: 'SG Commerce Lead Tutor',
      teacherQualifications: 'B.Com (Special) · Postgraduate Dip. in Education',
      university: 'University of Sri Jayewardenepura',
      teacherPhotoUrl: '/assets/aistudio/sg-teacher-portrait.webp',
      joinClassUrl: '',
      whatsappNumber: '+94770000000',
      contactPhone: '+94 77 000 0000',
      facebookUrl: 'https://facebook.com',
      youtubeUrl: 'https://youtube.com',
      classDescription:
        'G.C.E. සාමාන්‍ය පෙළ ව්‍යාපාර හා ගිණුම්කරණ අධ්‍යයනය (O/L Commerce) සඳහා විශිෂ්ටත්වයට මඟපෙන්වන සිංහල මාධ්‍ය ඔන්ලයින් පන්තිය.',
      updatedAt: now,
    },
    academicYears: [
      { yearId: '2025', label: '2025', isActive: true, createdAt: now, updatedAt: now },
      { yearId: '2026', label: '2026', isActive: true, createdAt: now, updatedAt: now },
      { yearId: '2027', label: '2027', isActive: true, createdAt: now, updatedAt: now },
    ],
    students: [],
    recordings: [],
    videoVault: {},
    sessions: [],
  };
}

let memoryDb: DatabaseSchema | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

export function loadDatabase(): DatabaseSchema {
  if (memoryDb) return memoryDb;
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    memoryDb = createDefaultDatabase();
    saveDatabase(memoryDb);
    return memoryDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const defaults = createDefaultDatabase();
    memoryDb = {
      version: 1,
      adminCredential: parsed.adminCredential ?? null,
      websiteSettings: { ...defaults.websiteSettings, ...(parsed.websiteSettings || {}) },
      academicYears: Array.isArray(parsed.academicYears) ? parsed.academicYears : defaults.academicYears,
      students: Array.isArray(parsed.students) ? parsed.students : [],
      recordings: Array.isArray(parsed.recordings) ? parsed.recordings : [],
      videoVault: parsed.videoVault && typeof parsed.videoVault === 'object' ? parsed.videoVault : {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
    pruneExpiredSessions(memoryDb);
    return memoryDb;
  } catch {
    memoryDb = createDefaultDatabase();
    saveDatabase(memoryDb);
    return memoryDb;
  }
}

export function saveDatabase(db: DatabaseSchema): void {
  ensureDataDir();
  const tempFile = path.join(DATA_DIR, `sgcommerce.${crypto.randomBytes(6).toString('hex')}.tmp`);
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tempFile, DB_FILE);
}

export function pruneExpiredSessions(db: DatabaseSchema): boolean {
  const now = Date.now();
  const before = db.sessions.length;
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  return db.sessions.length !== before;
}

export function toStudentPublic(student: StoredStudent): StudentPublic {
  return {
    studentId: student.studentId,
    fullName: student.fullName,
    phoneNumber: student.phoneNumber,
    normalizedPhoneNumber: student.normalizedPhoneNumber,
    grade: student.grade,
    academicYear: student.academicYear,
    accountStatus: student.accountStatus,
    authUid: student.authUid,
    createdAt: student.createdAt,
    updatedAt: student.updatedAt,
  };
}

export function toRecordingAdmin(db: DatabaseSchema, recording: StoredRecording): RecordingAdmin {
  const vault = db.videoVault[recording.videoAssetId];
  return {
    recordingId: recording.recordingId,
    title: recording.title,
    grade: recording.grade,
    month: recording.month,
    academicYear: recording.academicYear,
    lessonDate: recording.lessonDate,
    description: recording.description,
    thumbnailUrl: recording.thumbnailUrl,
    status: recording.status,
    provider: vault?.provider || recording.provider || 'direct',
    videoAssetId: recording.videoAssetId,
    videoUrl: vault?.videoUrl || '',
    isUnlistedWarning: Boolean(vault?.isUnlistedWarning),
    createdAt: recording.createdAt,
    updatedAt: recording.updatedAt,
  };
}

export function generateSafeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

export function revokeSessionsForSubject(db: DatabaseSchema, role: 'student' | 'admin', subjectId: string): void {
  db.sessions = db.sessions.filter((s) => !(s.role === role && s.subjectId === subjectId));
}

export type { Grade, Month, AccountStatus, RecordingStatus };
