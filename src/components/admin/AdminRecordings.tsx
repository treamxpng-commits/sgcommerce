import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Upload,
  Globe,
  EyeOff,
  X,
  Loader2,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import type {
  AcademicYear,
  Grade,
  Month,
  RecordingAdmin,
  RecordingStatus,
} from '../../types';
import {
  DEFAULT_THUMBNAILS,
  isSafeUrl,
  MONTHS,
  parseVideoUrl,
} from '../../lib/commerce';
import { api, ApiError } from '../../lib/api';
import { deleteRecordingFromFirestore, syncRecordingToFirestore } from '../../lib/firestoreSync';
import { ConfirmModal } from '../ConfirmModal';

interface AdminRecordingsProps {
  grade: Grade;
  academicYears: AcademicYear[];
  onNotify: (type: 'success' | 'error', message: string) => void;
  onUnauthorized: () => void;
}

export function AdminRecordings({
  grade,
  academicYears,
  onNotify,
  onUnauthorized,
}: AdminRecordingsProps) {
  const [recordings, setRecordings] = useState<RecordingAdmin[]>([]);
  const [loading, setLoading] = useState(true);

  const [monthFilter, setMonthFilter] = useState<Month | 'All'>('All');
  const [yearFilter, setYearFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<RecordingStatus | 'All'>('All');

  // Form modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecordingAdmin | null>(null);
  const [title, setTitle] = useState('');
  const [month, setMonth] = useState<Month>(MONTHS[new Date().getMonth()] || 'January');
  const [academicYear, setAcademicYear] = useState(
    academicYears.find((y) => y.isActive)?.yearId || '2026'
  );
  const [lessonDate, setLessonDate] = useState(new Date().toISOString().slice(0, 10));
  const [videoUrl, setVideoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [status, setStatus] = useState<RecordingStatus>('Draft');
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<RecordingAdmin | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchRecordings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.adminListRecordings({
        grade,
        month: monthFilter,
        academicYear: yearFilter,
        status: statusFilter,
      });
      setRecordings(res.recordings);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Failed to load recordings.');
    } finally {
      setLoading(false);
    }
  }, [grade, monthFilter, yearFilter, statusFilter, onNotify, onUnauthorized]);

  useEffect(() => {
    void fetchRecordings();
  }, [fetchRecordings]);

  const parsedVideo = videoUrl.trim() ? parseVideoUrl(videoUrl) : null;

  const openAddForm = () => {
    setEditing(null);
    setTitle('');
    setMonth(monthFilter === 'All' ? MONTHS[new Date().getMonth()] || 'January' : monthFilter);
    setAcademicYear(
      yearFilter !== 'All'
        ? yearFilter
        : academicYears.find((y) => y.isActive)?.yearId || '2026'
    );
    setLessonDate(new Date().toISOString().slice(0, 10));
    setVideoUrl('');
    setDescription('');
    setThumbnailUrl('');
    setStatus('Draft');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (rec: RecordingAdmin) => {
    setEditing(rec);
    setTitle(rec.title);
    setMonth(rec.month);
    setAcademicYear(rec.academicYear);
    setLessonDate(rec.lessonDate);
    setVideoUrl(rec.videoUrl);
    setDescription(rec.description);
    setThumbnailUrl(rec.thumbnailUrl);
    setStatus(rec.status);
    setFormError(null);
    setFormOpen(true);
  };

  const handleThumbUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingThumb(true);
    setFormError(null);
    try {
      const res = await api.adminUploadImage(file);
      setThumbnailUrl(res.url);
      onNotify('success', 'Thumbnail image uploaded.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Thumbnail upload failed.');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 2) {
      setFormError('Recording title is required.');
      return;
    }
    const videoCheck = parseVideoUrl(videoUrl);
    if (!videoCheck.valid) {
      setFormError(videoCheck.error || 'Enter a valid video URL.');
      return;
    }
    if (!isSafeUrl(thumbnailUrl, true)) {
      setFormError('Thumbnail URL must be a valid HTTPS link or uploaded image.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const res = await api.adminUpdateRecording(editing.recordingId, {
          title: title.trim(),
          grade,
          month,
          academicYear,
          lessonDate,
          videoUrl: videoUrl.trim(),
          description: description.trim(),
          thumbnailUrl: thumbnailUrl.trim(),
          status,
        });
        void syncRecordingToFirestore(res.recording).catch(() => {});
        onNotify('success', `Updated "${res.recording.title}".`);
      } else {
        const res = await api.adminCreateRecording({
          title: title.trim(),
          grade,
          month,
          academicYear,
          lessonDate,
          videoUrl: videoUrl.trim(),
          description: description.trim(),
          thumbnailUrl: thumbnailUrl.trim(),
          status,
        });
        void syncRecordingToFirestore(res.recording).catch(() => {});
        onNotify('success', `Added "${res.recording.title}" to ${grade} · ${month}.`);
      }
      setFormOpen(false);
      void fetchRecordings();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save recording.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (rec: RecordingAdmin) => {
    const nextStatus: RecordingStatus = rec.status === 'Published' ? 'Draft' : 'Published';
    try {
      const res = await api.adminUpdateRecording(rec.recordingId, { status: nextStatus });
      void syncRecordingToFirestore(res.recording).catch(() => {});
      onNotify(
        'success',
        nextStatus === 'Published'
          ? `Published "${rec.title}" for ${grade} students.`
          : `Unpublished "${rec.title}" (moved to Draft).`
      );
      void fetchRecordings();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.adminDeleteRecording(deleteTarget.recordingId);
      void deleteRecordingFromFirestore(deleteTarget.recordingId).catch(() => {});
      onNotify('success', `Deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
      void fetchRecordings();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to delete recording.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#151C2C]">
            {grade} Recordings
          </h1>
          <p className="text-sm text-[#151C2C]/65 mt-1">
            Strictly separated monthly recordings library for {grade} Commerce students.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="sg-royal-button inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add {grade} Recording</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-4 flex flex-wrap gap-3">
        <select
          aria-label="Filter by month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value as Month | 'All')}
          className="px-4 py-2.5 rounded-xl border border-[#151C2C]/12 text-sm font-medium bg-white cursor-pointer outline-none"
        >
          <option value="All">All Months</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by academic year"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-[#151C2C]/12 text-sm font-medium bg-white sg-tabular cursor-pointer outline-none"
        >
          <option value="All">All Years</option>
          {academicYears.map((y) => (
            <option key={y.yearId} value={y.yearId}>
              {y.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by publication status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as RecordingStatus | 'All')}
          className="px-4 py-2.5 rounded-xl border border-[#151C2C]/12 text-sm font-medium bg-white cursor-pointer outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="Published">Published</option>
          <option value="Draft">Draft</option>
        </select>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="py-16 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#1765D1]" />
        </div>
      ) : recordings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#151C2C]/8 px-6 py-16 text-center">
          <p className="text-base font-bold text-[#151C2C]">
            No {grade} recordings found
          </p>
          <p className="mt-1.5 text-sm text-[#151C2C]/60">
            Click &ldquo;Add {grade} Recording&rdquo; to upload your first lesson for this grade.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {recordings.map((rec, idx) => {
            const thumbSrc =
              rec.thumbnailUrl && isSafeUrl(rec.thumbnailUrl, false)
                ? rec.thumbnailUrl
                : DEFAULT_THUMBNAILS[idx % DEFAULT_THUMBNAILS.length];
            return (
              <article
                key={rec.recordingId}
                className="bg-white rounded-2xl border border-[#151C2C]/8 overflow-hidden flex flex-col"
              >
                <div className="aspect-video w-full bg-[#F2F7FF] overflow-hidden">
                  <img
                    src={thumbSrc}
                    alt={rec.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#151C2C]/55 inline-flex items-center gap-1.5 sg-tabular">
                      <Calendar className="w-3.5 h-3.5 text-[#1765D1]" />
                      <span>
                        {rec.lessonDate} · {rec.month} {rec.academicYear}
                      </span>
                    </span>
                    <span
                      className={`font-bold ${
                        rec.status === 'Published' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-[#151C2C] leading-snug line-clamp-2">
                    {rec.title}
                  </h3>
                  {rec.description && (
                    <p className="mt-1.5 text-xs text-[#151C2C]/65 line-clamp-2 leading-relaxed">
                      {rec.description}
                    </p>
                  )}

                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#151C2C]/6">
                    <button
                      type="button"
                      onClick={() => void handleTogglePublish(rec)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1765D1] hover:text-[#114ea3] cursor-pointer"
                    >
                      {rec.status === 'Published' ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Unpublish</span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          <span>Publish</span>
                        </>
                      )}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(rec)}
                        aria-label={`Edit ${rec.title}`}
                        className="p-1.5 rounded-lg text-[#151C2C]/55 hover:text-[#1765D1] hover:bg-[#F2F7FF] cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(rec)}
                        aria-label={`Delete ${rec.title}`}
                        className="p-1.5 rounded-lg text-[#151C2C]/55 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Recording Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#151C2C]/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-[#151C2C]/10 p-6 sm:p-8 my-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-extrabold text-[#151C2C]">
                {editing ? `Edit ${grade} Recording` : `Add ${grade} Recording`}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close recording form"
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

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="rec-title" className="block text-sm font-semibold text-[#151C2C] mb-1">
                  Recording Title
                </label>
                <input
                  id="rec-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Lesson 01 — Accounting Equation Basics"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="rec-month" className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Month
                  </label>
                  <select
                    id="rec-month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value as Month)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm bg-white outline-none focus:border-[#1765D1]"
                  >
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rec-year" className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Academic Year
                  </label>
                  <select
                    id="rec-year"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm bg-white sg-tabular outline-none focus:border-[#1765D1]"
                  >
                    {academicYears.map((y) => (
                      <option key={y.yearId} value={y.yearId}>
                        {y.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rec-date" className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Lesson Date
                  </label>
                  <input
                    id="rec-date"
                    type="date"
                    value={lessonDate}
                    onChange={(e) => setLessonDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm sg-tabular outline-none focus:border-[#1765D1]"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="rec-video" className="block text-sm font-semibold text-[#151C2C] mb-1">
                  Video URL (YouTube, Vimeo, or HTTPS MP4/Stream)
                </label>
                <input
                  id="rec-video"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://vimeo.com/... or https://www.youtube.com/watch?v=..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
                  required
                />
                {parsedVideo?.isUnlistedWarning && (
                  <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Note: Unlisted YouTube links can still be shared if discovered. For strict access control, prefer a private Vimeo/Bunny/Cloudflare Stream video host.
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="rec-desc" className="block text-sm font-semibold text-[#151C2C] mb-1">
                  Description
                </label>
                <textarea
                  id="rec-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short summary of the lesson topics covered..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Thumbnail Image
                  </label>
                  <label className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border border-dashed border-[#1765D1]/45 bg-[#F2F7FF]/60 text-sm font-semibold text-[#1765D1] hover:bg-[#F2F7FF] transition-colors cursor-pointer">
                    {uploadingThumb ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{uploadingThumb ? 'Uploading...' : thumbnailUrl ? 'Replace Thumbnail' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => void handleThumbUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>

                <div>
                  <label htmlFor="rec-status" className="block text-sm font-semibold text-[#151C2C] mb-1">
                    Publication Status
                  </label>
                  <select
                    id="rec-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as RecordingStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm bg-white outline-none focus:border-[#1765D1]"
                  >
                    <option value="Draft">Draft (Admin only)</option>
                    <option value="Published">Published (Visible to {grade})</option>
                  </select>
                </div>
              </div>

              {thumbnailUrl && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F5F6F8]">
                  <img
                    src={thumbnailUrl}
                    alt="Uploaded thumbnail preview"
                    className="w-20 h-12 object-cover rounded-lg"
                  />
                  <span className="text-xs text-[#151C2C]/70 truncate flex-1">{thumbnailUrl}</span>
                  <button
                    type="button"
                    onClick={() => setThumbnailUrl('')}
                    className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}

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
                  disabled={saving || uploadingThumb}
                  className="px-5 py-2 rounded-lg bg-[#1765D1] hover:bg-[#114ea3] text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Update Recording' : 'Save Recording'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Recording"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" from ${grade} · ${deleteTarget.month} ${deleteTarget.academicYear}?`
            : ''
        }
        confirmLabel="Delete Recording"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
