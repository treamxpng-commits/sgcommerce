import { doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { AcademicYear, RecordingAdmin, StudentPublic, WebsiteSettings } from '../types';

/**
 * Mirrors admin changes into Firestore when the administrator is signed in
 * via verified Firebase Google Authentication. Keeps private password hashes
 * and raw private video URLs strictly out of Firestore.
 */
function hasVerifiedFirebaseAdmin(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

export async function syncWebsiteSettingsToFirestore(settings: WebsiteSettings): Promise<void> {
  if (!hasVerifiedFirebaseAdmin()) return;
  try {
    await setDoc(doc(db, 'websiteSettings', 'public'), {
      websiteName: settings.websiteName,
      headlineSinhala: settings.headlineSinhala,
      teacherName: settings.teacherName,
      teacherQualifications: settings.teacherQualifications,
      university: settings.university,
      teacherPhotoUrl: settings.teacherPhotoUrl,
      joinClassUrl: settings.joinClassUrl,
      whatsappNumber: settings.whatsappNumber,
      contactPhone: settings.contactPhone,
      facebookUrl: settings.facebookUrl,
      youtubeUrl: settings.youtubeUrl,
      classDescription: settings.classDescription,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'websiteSettings/public');
  }
}

export async function syncStudentToFirestore(student: StudentPublic): Promise<void> {
  if (!hasVerifiedFirebaseAdmin()) return;
  try {
    await setDoc(doc(db, 'students', student.studentId), {
      studentId: student.studentId,
      fullName: student.fullName,
      phoneNumber: student.phoneNumber,
      normalizedPhoneNumber: student.normalizedPhoneNumber,
      grade: student.grade,
      academicYear: student.academicYear,
      accountStatus: student.accountStatus,
      authUid: student.authUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${student.studentId}`);
  }
}

export async function deleteStudentFromFirestore(studentId: string): Promise<void> {
  if (!hasVerifiedFirebaseAdmin()) return;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
  }
}

export async function syncRecordingToFirestore(recording: RecordingAdmin): Promise<void> {
  if (!hasVerifiedFirebaseAdmin()) return;
  try {
    await setDoc(doc(db, 'recordings', recording.recordingId), {
      recordingId: recording.recordingId,
      title: recording.title,
      grade: recording.grade,
      month: recording.month,
      academicYear: recording.academicYear,
      lessonDate: recording.lessonDate,
      videoAssetId: recording.videoAssetId,
      description: recording.description,
      thumbnailUrl: recording.thumbnailUrl,
      status: recording.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `recordings/${recording.recordingId}`);
  }
}

export async function deleteRecordingFromFirestore(recordingId: string): Promise<void> {
  if (!hasVerifiedFirebaseAdmin()) return;
  try {
    await deleteDoc(doc(db, 'recordings', recordingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `recordings/${recordingId}`);
  }
}

export async function syncAcademicYearToFirestore(year: AcademicYear): Promise<void> {
  if (!hasVerifiedFirebaseAdmin()) return;
  try {
    await setDoc(doc(db, 'academicYears', year.yearId), {
      yearId: year.yearId,
      label: year.label,
      isActive: year.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `academicYears/${year.yearId}`);
  }
}

export async function deleteAcademicYearFromFirestore(yearId: string): Promise<void> {
  if (!hasVerifiedFirebaseAdmin()) return;
  try {
    await deleteDoc(doc(db, 'academicYears', yearId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `academicYears/${yearId}`);
  }
}
