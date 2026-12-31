import type {
  AcademicYear,
  AccountStatus,
  AdminOverview,
  AdminSession,
  Grade,
  Month,
  RecordingAdmin,
  RecordingPlaybackResponse,
  RecordingPublic,
  RecordingStatus,
  StudentPublic,
  StudentSession,
  WebsiteSettings,
} from '../types';

// Session tokens remain strictly in JS memory (never localStorage or sessionStorage).
let studentToken: string | null = null;
let adminToken: string | null = null;

export function setStudentToken(token: string | null) {
  studentToken = token;
}

export function getStudentToken(): string | null {
  return studentToken;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  authRole: 'none' | 'student' | 'admin' = 'none'
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authRole === 'student' && studentToken) {
    headers.set('Authorization', `Bearer ${studentToken}`);
  } else if (authRole === 'admin' && adminToken) {
    headers.set('Authorization', `Bearer ${adminToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export const api = {
  // Public
  getPublicSettings: () => request<{ settings: WebsiteSettings }>('/api/public/settings'),

  // Student auth & portal
  studentLogin: (phoneNumber: string, password: string) =>
    request<StudentSession>('/api/student/login', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber, password }),
    }),
  studentLogout: () => request<{ ok: boolean }>('/api/student/logout', { method: 'POST' }, 'student'),
  studentMe: () => request<{ student: StudentPublic }>('/api/student/me', {}, 'student'),
  studentAcademicYears: () => request<{ academicYears: AcademicYear[] }>('/api/student/academic-years', {}, 'student'),
  studentRecordings: (academicYear: string, month: Month) =>
    request<{
      grade: Grade;
      academicYear: string;
      month: Month;
      recordings: RecordingPublic[];
      monthCounts: Record<string, number>;
    }>(
      `/api/student/recordings?academicYear=${encodeURIComponent(academicYear)}&month=${encodeURIComponent(month)}`,
      {},
      'student'
    ),
  studentPlayback: (recordingId: string) =>
    request<RecordingPlaybackResponse>(
      `/api/student/recordings/${encodeURIComponent(recordingId)}/playback`,
      {},
      'student'
    ),

  // Admin auth
  adminAuthStatus: () =>
    request<{ setupRequired: boolean; envPasswordConfigured: boolean; adminEmail: string }>('/api/admin/auth/status'),
  adminSetup: (email: string, password: string) =>
    request<AdminSession>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  adminLogin: (email: string, password: string) =>
    request<AdminSession>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  adminLoginFirebase: (idToken: string) =>
    request<AdminSession>('/api/admin/login/firebase', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    }),
  adminLogout: () => request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }, 'admin'),

  // Admin overview
  adminOverview: () => request<AdminOverview>('/api/admin/overview', {}, 'admin'),

  // Admin students
  adminListStudents: (params: {
    search?: string;
    grade?: Grade | 'All';
    status?: AccountStatus | 'All';
    page?: number;
    pageSize?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.grade && params.grade !== 'All') qs.set('grade', params.grade);
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return request<{
      students: StudentPublic[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/api/admin/students?${qs.toString()}`, {}, 'admin');
  },
  adminCreateStudent: (payload: {
    fullName: string;
    phoneNumber: string;
    grade: Grade;
    academicYear: string;
    password: string;
    accountStatus: AccountStatus;
  }) =>
    request<{ student: StudentPublic }>(
      '/api/admin/students',
      { method: 'POST', body: JSON.stringify(payload) },
      'admin'
    ),
  adminUpdateStudent: (
    studentId: string,
    payload: Partial<{
      fullName: string;
      phoneNumber: string;
      grade: Grade;
      academicYear: string;
      accountStatus: AccountStatus;
    }>
  ) =>
    request<{ student: StudentPublic }>(
      `/api/admin/students/${encodeURIComponent(studentId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'admin'
    ),
  adminResetStudentPassword: (studentId: string, newPassword: string) =>
    request<{ ok: boolean }>(
      `/api/admin/students/${encodeURIComponent(studentId)}/reset-password`,
      { method: 'POST', body: JSON.stringify({ newPassword }) },
      'admin'
    ),
  adminDeleteStudent: (studentId: string) =>
    request<{ ok: boolean }>(`/api/admin/students/${encodeURIComponent(studentId)}`, { method: 'DELETE' }, 'admin'),

  // Admin recordings
  adminListRecordings: (params: {
    grade?: Grade;
    month?: Month | 'All';
    academicYear?: string | 'All';
    status?: RecordingStatus | 'All';
  }) => {
    const qs = new URLSearchParams();
    if (params.grade) qs.set('grade', params.grade);
    if (params.month && params.month !== 'All') qs.set('month', params.month);
    if (params.academicYear && params.academicYear !== 'All') qs.set('academicYear', params.academicYear);
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    return request<{ recordings: RecordingAdmin[] }>(`/api/admin/recordings?${qs.toString()}`, {}, 'admin');
  },
  adminCreateRecording: (payload: {
    title: string;
    grade: Grade;
    month: Month;
    academicYear: string;
    lessonDate: string;
    videoUrl: string;
    description: string;
    thumbnailUrl: string;
    status: RecordingStatus;
  }) =>
    request<{ recording: RecordingAdmin }>(
      '/api/admin/recordings',
      { method: 'POST', body: JSON.stringify(payload) },
      'admin'
    ),
  adminUpdateRecording: (
    recordingId: string,
    payload: Partial<{
      title: string;
      grade: Grade;
      month: Month;
      academicYear: string;
      lessonDate: string;
      videoUrl: string;
      description: string;
      thumbnailUrl: string;
      status: RecordingStatus;
    }>
  ) =>
    request<{ recording: RecordingAdmin }>(
      `/api/admin/recordings/${encodeURIComponent(recordingId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'admin'
    ),
  adminDeleteRecording: (recordingId: string) =>
    request<{ ok: boolean }>(`/api/admin/recordings/${encodeURIComponent(recordingId)}`, { method: 'DELETE' }, 'admin'),

  // Admin academic years
  adminListAcademicYears: () =>
    request<{ academicYears: AcademicYear[] }>('/api/admin/academic-years', {}, 'admin'),
  adminCreateAcademicYear: (payload: { yearId: string; label: string; isActive: boolean }) =>
    request<{ academicYear: AcademicYear }>(
      '/api/admin/academic-years',
      { method: 'POST', body: JSON.stringify(payload) },
      'admin'
    ),
  adminUpdateAcademicYear: (yearId: string, payload: Partial<{ label: string; isActive: boolean }>) =>
    request<{ academicYear: AcademicYear }>(
      `/api/admin/academic-years/${encodeURIComponent(yearId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'admin'
    ),
  adminDeleteAcademicYear: (yearId: string) =>
    request<{ ok: boolean }>(`/api/admin/academic-years/${encodeURIComponent(yearId)}`, { method: 'DELETE' }, 'admin'),

  // Admin settings & uploads
  adminGetSettings: () => request<{ settings: WebsiteSettings }>('/api/admin/settings', {}, 'admin'),
  adminSaveSettings: (settings: Omit<WebsiteSettings, 'updatedAt'>) =>
    request<{ settings: WebsiteSettings }>(
      '/api/admin/settings',
      { method: 'PUT', body: JSON.stringify(settings) },
      'admin'
    ),
  adminUploadImage: (file: File) =>
    new Promise<{ url: string }>((resolve, reject) => {
      if (file.size > 5 * 1024 * 1024) {
        reject(new Error('Image file must be 5 MB or smaller.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected image file.'));
      reader.onload = async () => {
        try {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const res = await request<{ url: string }>(
            '/api/admin/upload',
            { method: 'POST', body: JSON.stringify({ dataUrl, filename: file.name }) },
            'admin'
          );
          resolve(res);
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsDataURL(file);
    }),
};
