import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SCRYPT_KEYLEN = 64;

const DEFAULT_ADMIN_EMAIL = 'treamx.png@gmail.com';

export function getConfiguredAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
}

export function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: 16384, r: 8, p: 1 });
  return { salt, hash: derived.toString('hex') };
}

export function verifyPassword(password: string, salt: string, storedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: 16384, r: 8, p: 1 });
    const storedBuf = Buffer.from(storedHashHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function safeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signPlaybackToken(payload: { recordingId: string; studentId: string; grade: string; expiresAt: string }): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

interface RateLimitEntry {
  failures: number;
  resetAt: number;
}

export class LoginRateLimiter {
  private readonly buckets = new Map<string, RateLimitEntry>();
  private readonly maxFailures: number;
  private readonly windowMs: number;

  constructor(maxFailures = 5, windowMs = 15 * 60 * 1000) {
    this.maxFailures = maxFailures;
    this.windowMs = windowMs;
  }

  private prune(now: number) {
    if (this.buckets.size < 2000) return;
    for (const [k, v] of this.buckets.entries()) {
      if (v.resetAt <= now) this.buckets.delete(k);
    }
  }

  check(key: string): { allowed: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    this.prune(now);
    const entry = this.buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (entry.failures >= this.maxFailures) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  recordFailure(key: string) {
    const now = Date.now();
    const entry = this.buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      this.buckets.set(key, { failures: 1, resetAt: now + this.windowMs });
    } else {
      entry.failures += 1;
    }
  }

  clear(key: string) {
    this.buckets.delete(key);
  }
}

let cachedProjectId: string | null = null;

function readFirebaseProjectId(): string | null {
  if (cachedProjectId) return cachedProjectId;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (typeof parsed.projectId === 'string' && parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      cachedProjectId = parsed.projectId;
      return cachedProjectId;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Verifies a Firebase ID token using only the projectId (no IAM privileges required).
 */
export async function verifyFirebaseAdminIdToken(
  idToken: string
): Promise<{ valid: boolean; uid?: string; email?: string; error?: string }> {
  const projectId = readFirebaseProjectId();
  if (!projectId) {
    return { valid: false, error: 'Firebase project configuration is missing.' };
  }
  try {
    const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.email || decoded.email_verified !== true) {
      return { valid: false, error: 'A verified administrator email is required.' };
    }
    const allowedEmail = getConfiguredAdminEmail();
    if (decoded.email.toLowerCase() !== allowedEmail) {
      return { valid: false, error: 'This Google account is not authorized as an administrator.' };
    }
    return { valid: true, uid: decoded.uid, email: decoded.email.toLowerCase() };
  } catch {
    return { valid: false, error: 'Invalid or expired Firebase sign-in token.' };
  }
}
