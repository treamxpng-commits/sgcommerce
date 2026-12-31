import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  KeyRound,
  UserCheck,
  UserX,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import type { AcademicYear, AccountStatus, Grade, StudentPublic } from '../../types';
import { GRADES, isValidPassword, normalizeSriLankanPhone } from '../../lib/commerce';
import { api, ApiError } from '../../lib/api';
import { deleteStudentFromFirestore, syncStudentToFirestore } from '../../lib/firestoreSync';
import { ConfirmModal } from '../ConfirmModal';

interface AdminStudentsProps {
  academicYears: AcademicYear[];
  onNotify: (type: 'success' | 'error', message: string) => void;
  onUnauthorized: () => void;
}

export function AdminStudents({
  academicYears,
  onNotify,
  onUnauthorized,
}: AdminStudentsProps) {
  const [students, setStudents] = useState<StudentPublic[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState<Grade | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | 'All'>('All');

  // Form modal (add / edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentPublic | null>(null);
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [grade, setGrade] = useState<Grade>('Grade 10');
  const [academicYear, setAcademicYear] = useState(
    academicYears[0]?.yearId || String(new Date().getFullYear())
  );
  const [password, setPassword] = useState('');
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('Active');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // View details modal
  const [viewingStudent, setViewingStudent] = useState<StudentPublic | null>(null);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<StudentPublic | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetSaving, setResetSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<StudentPublic | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.adminListStudents({
        search,
        grade: gradeFilter,
        status: statusFilter,
        page,
        pageSize: 10,
      });
      setStudents(res.students);
      setTotal(res.total);
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [search, gradeFilter, statusFilter, page, onNotify, onUnauthorized]);

  useEffect(() => {
    void fetchStudents();
  }, [fetchStudents]);

  const openAddForm = () => {
    setEditingStudent(null);
    setFullName('');
    setPhoneNumber('');
    setGrade('Grade 10');
    setAcademicYear(academicYears.find((y) => y.isActive)?.yearId || '2026');
    setPassword('');
    setAccountStatus('Active');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (s: StudentPublic) => {
    setEditingStudent(s);
    setFullName(s.fullName);
    setPhoneNumber(s.phoneNumber);
    setGrade(s.grade);
    setAcademicYear(s.academicYear);
    setPassword('');
    setAccountStatus(s.accountStatus);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveStudent = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError('Please enter the student full name.');
      return;
    }
    const normalized = normalizeSriLankanPhone(phoneNumber);
    if (!normalized) {
      setFormError('Enter a valid Sri Lankan phone number (e.g., 0771234567).');
      return;
    }
    if (!editingStudent) {
      const check = isValidPassword(password);
      if (!check.valid) {
        setFormError(check.reason || 'Invalid initial password.');
        return;
      }
    }

    setSaving(true);
    try {
      if (editingStudent) {
        const res = await api.adminUpdateStudent(editingStudent.studentId, {
          fullName: fullName.trim(),
          phoneNumber: normalized,
          grade,
          academicYear,
          accountStatus,
        });
        void syncStudentToFirestore(res.student).catch(() => {});
        onNotify('success', `Updated ${res.student.fullName}.`);
      } else {
        const res = await api.adminCreateStudent({
          fullName: fullName.trim(),
          phoneNumber: normalized,
          grade,
          academicYear,
          password,
          accountStatus,
        });
        void syncStudentToFirestore(res.student).catch(() => {});
        onNotify('success', `Registered ${res.student.fullName} (${res.student.normalizedPhoneNumber}).`);
      }
      setFormOpen(false);
      void fetchStudents();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save student.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (s: StudentPublic) => {
    const nextStatus: AccountStatus = s.accountStatus === 'Active' ? 'Suspended' : 'Active';
    try {
      const res = await api.adminUpdateStudent(s.studentId, { accountStatus: nextStatus });
      void syncStudentToFirestore(res.student).catch(() => {});
      onNotify(
        'success',
        nextStatus === 'Suspended'
          ? `${s.fullName} suspended and signed out.`
          : `${s.fullName} reactivated.`
      );
      void fetchStudents();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const check = isValidPassword(newPassword);
    if (!check.valid) {
      onNotify('error', check.reason || 'Password does not meet security rules.');
      return;
    }
    setResetSaving(true);
    try {
      await api.adminResetStudentPassword(resetTarget.studentId, newPassword);
      onNotify('success', `Password reset for ${resetTarget.fullName}. Existing sessions were revoked.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setResetSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.adminDeleteStudent(deleteTarget.studentId);
      void deleteStudentFromFirestore(deleteTarget.studentId).catch(() => {});
      onNotify('success', `Removed ${deleteTarget.fullName}.`);
      setDeleteTarget(null);
      void fetchStudents();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to delete student.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#151C2C]">
            Student Management
          </h1>
          <p className="text-sm text-[#151C2C]/65 mt-1">
            Register students manually, assign grades, and manage active access.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="sg-royal-button inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Student</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#151C2C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by student name or phone number..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#151C2C]/12 text-sm text-[#151C2C] focus:border-[#1765D1] outline-none"
          />
        </div>
        <select
          aria-label="Filter by grade"
          value={gradeFilter}
          onChange={(e) => {
            setGradeFilter(e.target.value as Grade | 'All');
            setPage(1);
          }}
          className="px-4 py-2.5 rounded-xl border border-[#151C2C]/12 text-sm font-medium text-[#151C2C] bg-white outline-none cursor-pointer"
        >
          <option value="All">All Grades</option>
          <option value="Grade 10">Grade 10</option>
          <option value="Grade 11">Grade 11</option>
        </select>
        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as AccountStatus | 'All');
            setPage(1);
          }}
          className="px-4 py-2.5 rounded-xl border border-[#151C2C]/12 text-sm font-medium text-[#151C2C] bg-white outline-none cursor-pointer"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Suspended">Suspended</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#151C2C]/8 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F2F7FF]/70 text-xs font-semibold text-[#151C2C]/65 border-b border-[#151C2C]/8">
              <tr>
                <th className="px-5 py-3.5">Student Name</th>
                <th className="px-5 py-3.5">Phone Number</th>
                <th className="px-5 py-3.5">Grade</th>
                <th className="px-5 py-3.5">Academic Year</th>
                <th className="px-5 py-3.5">Registered</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#151C2C]/6">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-[#151C2C]/55">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#1765D1]" />
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center">
                    <p className="font-semibold text-[#151C2C]">No students found</p>
                    <p className="text-xs text-[#151C2C]/55 mt-1">
                      {search || gradeFilter !== 'All' || statusFilter !== 'All'
                        ? 'Try adjusting your search or filter criteria.'
                        : 'Click "Add Student" to register your first SG COMMERCE student.'}
                    </p>
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.studentId} className="hover:bg-[#F2F7FF]/35 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-[#151C2C] whitespace-nowrap">
                      {s.fullName}
                    </td>
                    <td className="px-5 py-3.5 text-[#151C2C]/75 sg-tabular font-mono text-xs whitespace-nowrap">
                      {s.normalizedPhoneNumber}
                    </td>
                    <td className="px-5 py-3.5 text-[#151C2C]/80 whitespace-nowrap">{s.grade}</td>
                    <td className="px-5 py-3.5 text-[#151C2C]/80 sg-tabular whitespace-nowrap">
                      {s.academicYear}
                    </td>
                    <td className="px-5 py-3.5 text-[#151C2C]/60 sg-tabular text-xs whitespace-nowrap">
                      {s.createdAt.slice(0, 10)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          s.accountStatus === 'Active' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {s.accountStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingStudent(s)}
                          title="View details"
                          aria-label={`View ${s.fullName}`}
                          className="p-1.5 rounded-lg text-[#151C2C]/55 hover:text-[#1765D1] hover:bg-[#F2F7FF] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(s)}
                          title="Edit student"
                          aria-label={`Edit ${s.fullName}`}
                          className="p-1.5 rounded-lg text-[#151C2C]/55 hover:text-[#1765D1] hover:bg-[#F2F7FF] cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(s);
                            setNewPassword('');
                          }}
                          title="Reset password"
                          aria-label={`Reset password for ${s.fullName}`}
                          className="p-1.5 rounded-lg text-[#151C2C]/55 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(s)}
                          title={s.accountStatus === 'Active' ? 'Suspend account' : 'Reactivate account'}
                          aria-label={
                            s.accountStatus === 'Active'
                              ? `Suspend ${s.fullName}`
                              : `Reactivate ${s.fullName}`
                          }
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            s.accountStatus === 'Active'
                              ? 'text-[#151C2C]/55 hover:text-amber-700 hover:bg-amber-50'
                              : 'text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {s.accountStatus === 'Active' ? (
                            <UserX className="w-4 h-4" />
                          ) : (
                            <UserCheck className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          title="Delete student"
                          aria-label={`Delete ${s.fullName}`}
                          className="p-1.5 rounded-lg text-[#151C2C]/55 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 border-t border-[#151C2C]/8 flex items-center justify-between text-xs text-[#151C2C]/65">
          <span className="sg-tabular">
            Showing {students.length} of {total} student{total === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="p-1.5 rounded-lg border border-[#151C2C]/12 disabled:opacity-35 hover:bg-[#F2F7FF] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="sg-tabular font-semibold">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="p-1.5 rounded-lg border border-[#151C2C]/12 disabled:opacity-35 hover:bg-[#F2F7FF] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#151C2C]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#151C2C]/10 p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-extrabold text-[#151C2C]">
                {editingStudent ? 'Edit Student' : 'Register New Student'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close form"
                className="p-1.5 rounded-lg hover:bg-[#F5F6F8] cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div>
                <label htmlFor="stu-name" className="block text-sm font-semibold text-[#151C2C] mb-1">
                  Full Name
                </label>
                <input
                  id="stu-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Student full name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
                  required
                />
              </div>

              <div>
                <label htmlFor="stu-phone" className="block text-sm font-semibold text-[#151C2C] mb-1">
                  Sri Lankan Phone Number
                </label>
                <input
                  id="stu-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0771234567"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm sg-tabular outline-none focus:border-[#1765D1]"
                  required
                />
                {phoneNumber.trim() && (
                  <p className="mt-1 text-xs text-[#1765D1] sg-tabular">
                    Normalized: {normalizeSriLankanPhone(phoneNumber) || 'Invalid format'}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="stu-grade" className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Grade
                  </label>
                  <select
                    id="stu-grade"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value as Grade)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm bg-white outline-none focus:border-[#1765D1]"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="stu-year" className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Academic Year
                  </label>
                  <select
                    id="stu-year"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm bg-white sg-tabular outline-none focus:border-[#1765D1]"
                  >
                    {academicYears.map((y) => (
                      <option key={y.yearId} value={y.yearId}>
                        {y.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!editingStudent && (
                <div>
                  <label htmlFor="stu-password" className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Initial Password
                  </label>
                  <input
                    id="stu-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters (letters + numbers)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
                    required
                  />
                  <p className="mt-1 text-xs text-[#151C2C]/55">
                    Hashed securely on the server with scrypt. Never stored in plain text.
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="stu-status" className="block text-sm font-semibold text-[#151C2C] mb-1">
                  Account Status
                </label>
                <select
                  id="stu-status"
                  value={accountStatus}
                  onChange={(e) => setAccountStatus(e.target.value as AccountStatus)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm bg-white outline-none focus:border-[#1765D1]"
                >
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#151C2C]/15 text-sm font-medium text-[#151C2C] hover:bg-[#F5F6F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#1765D1] hover:bg-[#114ea3] text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingStudent ? 'Update Student' : 'Register Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Student Details Modal */}
      {viewingStudent && (
        <div
          className="fixed inset-0 z-50 bg-[#151C2C]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-extrabold text-[#151C2C]">Student Profile</h2>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                aria-label="Close profile"
                className="p-1.5 rounded-lg hover:bg-[#F5F6F8] cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-[#151C2C]/6">
                <dt className="text-[#151C2C]/60">Full Name</dt>
                <dd className="font-semibold text-[#151C2C]">{viewingStudent.fullName}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#151C2C]/6">
                <dt className="text-[#151C2C]/60">Phone (+94)</dt>
                <dd className="font-mono text-xs text-[#151C2C] sg-tabular">
                  {viewingStudent.normalizedPhoneNumber}
                </dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#151C2C]/6">
                <dt className="text-[#151C2C]/60">Assigned Grade</dt>
                <dd className="font-semibold text-[#1765D1]">{viewingStudent.grade}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#151C2C]/6">
                <dt className="text-[#151C2C]/60">Academic Year</dt>
                <dd className="sg-tabular text-[#151C2C]">{viewingStudent.academicYear}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#151C2C]/6">
                <dt className="text-[#151C2C]/60">Status</dt>
                <dd
                  className={`font-semibold ${
                    viewingStudent.accountStatus === 'Active' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {viewingStudent.accountStatus}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#151C2C]/60">Registered Date</dt>
                <dd className="sg-tabular text-[#151C2C]">
                  {viewingStudent.createdAt.slice(0, 10)}
                </dd>
              </div>
            </dl>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="px-4 py-2 rounded-lg bg-[#151C2C] text-white text-sm font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#151C2C]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-[#151C2C]">Reset Password</h2>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                aria-label="Close reset dialog"
                className="p-1.5 rounded-lg hover:bg-[#F5F6F8] cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <p className="text-sm text-[#151C2C]/70 mb-5">
              Set a new password for <strong>{resetTarget.fullName}</strong>. All active sessions for this student will be signed out immediately.
            </p>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label htmlFor="reset-pw" className="block text-sm font-semibold text-[#151C2C] mb-1">
                  New Password
                </label>
                <input
                  id="reset-pw"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars (letters + numbers)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
                  required
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#151C2C]/15 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetSaving}
                  className="px-5 py-2 rounded-lg bg-[#1765D1] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {resetSaving ? 'Updating...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Student Account"
        description={
          deleteTarget
            ? `Permanently delete ${deleteTarget.fullName} (${deleteTarget.normalizedPhoneNumber})? They will immediately lose portal access.`
            : ''
        }
        confirmLabel="Delete Student"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
