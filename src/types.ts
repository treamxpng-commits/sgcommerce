export type Grade = 'Grade 10' | 'Grade 11';

export type Month =
  | 'January'
  | 'February'
  | 'March'
  | 'April'
  | 'May'
  | 'June'
  | 'July'
  | 'August'
  | 'September'
  | 'October'
  | 'November'
  | 'December';

export type AccountStatus = 'Active' | 'Suspended';
export type RecordingStatus = 'Draft' | 'Published';
export type VideoProvider = 'youtube' | 'vimeo' | 'direct';

export interface StudentPublic {
  studentId: string;
  fullName: string;
  phoneNumber: string;
  normalizedPhoneNumber: string;
  grade: Grade;
  academicYear: string;
  accountStatus: AccountStatus;
  authUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecordingPublic {
  recordingId: string;
  title: string;
  grade: Grade;
  month: Month;
  academicYear: string;
  lessonDate: string;
  description: string;
  thumbnailUrl: string;
  status: RecordingStatus;
  provider: VideoProvider;
  createdAt: string;
  updatedAt: string;
}

export interface RecordingAdmin extends RecordingPublic {
  videoAssetId: string;
  videoUrl: string;
  isUnlistedWarning: boolean;
}

export interface RecordingPlaybackResponse {
  recordingId: string;
  title: string;
  grade: Grade;
  month: Month;
  academicYear: string;
  lessonDate: string;
  description: string;
  provider: VideoProvider;
  embedUrl: string;
  playbackToken: string;
  expiresAt: string;
  isUnlistedWarning: boolean;
}

export interface AcademicYear {
  yearId: string;
  label: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteSettings {
  websiteName: string;
  headlineSinhala: string;
  teacherName: string;
  teacherQualifications: string;
  university: string;
  teacherPhotoUrl: string;
  joinClassUrl: string;
  whatsappNumber: string;
  contactPhone: string;
  facebookUrl: string;
  youtubeUrl: string;
  classDescription: string;
  updatedAt: string;
}

export interface AdminOverview {
  totalStudents: number;
  activeStudents: number;
  suspendedStudents: number;
  grade10Recordings: number;
  grade11Recordings: number;
  publishedRecordings: number;
  recentRecordings: RecordingAdmin[];
}

export interface StudentSession {
  token: string;
  expiresAt: string;
  student: StudentPublic;
}

export interface AdminSession {
  token: string;
  email: string;
  authMethod: 'password' | 'firebase';
  expiresAt: string;
}

export type AppRoute = '/' | '/login' | '/student' | '/admin';
