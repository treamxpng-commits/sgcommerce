import { useState, type FormEvent } from 'react';
import { Plus, Trash2, CheckCircle2, Archive } from 'lucide-react';
import type { AcademicYear } from '../../types';
import { isValidYear } from '../../lib/commerce';
import { api } from '../../lib/api';
import {
  deleteAcademicYearFromFirestore,
  syncAcademicYearToFirestore,
} from '../../lib/firestoreSync';
import { ConfirmModal } from '../ConfirmModal';

interface AdminAcademicYearsProps {
  academicYears: AcademicYear[];
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function AdminAcademicYears({
  academicYears,
  onRefresh,
  onNotify,
}: AdminAcademicYearsProps) {
  const [yearId, setYearId] = useState('');
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AcademicYear | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleAddYear = async (e: FormEvent) => {
    e.preventDefault();
    const cleanYear = yearId.trim();
    if (!isValidYear(cleanYear)) {
      onNotify('error', 'Academic year must be a valid 4-digit year (e.g., 2028).');
      return;
    }
    const cleanLabel = label.trim() || cleanYear;

    setSaving(true);
    try {
      const res = await api.adminCreateAcademicYear({
        yearId: cleanYear,
        label: cleanLabel,
        isActive: true,
      });
      void syncAcademicYearToFirestore(res.academicYear).catch(() => {});
      onNotify('success', `Added academic year ${cleanLabel}.`);
      setYearId('');
      setLabel('');
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add academic year.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (year: AcademicYear) => {
    try {
      const res = await api.adminUpdateAcademicYear(year.yearId, { isActive: !year.isActive });
      void syncAcademicYearToFirestore(res.academicYear).catch(() => {});
      onNotify(
        'success',
        res.academicYear.isActive
          ? `${year.label} is now visible to students.`
          : `${year.label} has been archived.`
      );
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update academic year.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.adminDeleteAcademicYear(deleteTarget.yearId);
      void deleteAcademicYearFromFirestore(deleteTarget.yearId).catch(() => {});
      onNotify('success', `Deleted academic year ${deleteTarget.label}.`);
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not delete academic year.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#151C2C]">
          Academic Year Management
        </h1>
        <p className="text-sm text-[#151C2C]/65 mt-1">
          Configure available academic years for student registration and recording libraries.
        </p>
      </div>

      {/* Add Form */}
      <form
        onSubmit={handleAddYear}
        className="bg-white rounded-2xl border border-[#151C2C]/8 p-6 flex flex-col sm:flex-row gap-4 items-stretch sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="new-year-id" className="block text-sm font-semibold text-[#151C2C] mb-1">
            Year (4 digits)
          </label>
          <input
            id="new-year-id"
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={yearId}
            onChange={(e) => {
              const v = e.target.value.replace(/[^0-9]/g, '');
              setYearId(v);
              if (!label || label === yearId) setLabel(v);
            }}
            placeholder="2028"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm sg-tabular outline-none focus:border-[#1765D1]"
            required
          />
        </div>

        <div className="flex-1">
          <label htmlFor="new-year-label" className="block text-sm font-semibold text-[#151C2C] mb-1">
            Display Label
          </label>
          <input
            id="new-year-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="2028 O/L"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="sg-royal-button inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          <span>{saving ? 'Adding...' : 'Add Year'}</span>
        </button>
      </form>

      {/* Years Table */}
      <div className="bg-white rounded-2xl border border-[#151C2C]/8 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F2F7FF]/70 text-xs font-semibold text-[#151C2C]/65 border-b border-[#151C2C]/8">
            <tr>
              <th className="px-5 py-3.5">Year</th>
              <th className="px-5 py-3.5">Display Label</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#151C2C]/6">
            {academicYears.map((y) => (
              <tr key={y.yearId} className="hover:bg-[#F2F7FF]/35 transition-colors">
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#151C2C] sg-tabular">
                  {y.yearId}
                </td>
                <td className="px-5 py-3.5 font-semibold text-[#151C2C]">{y.label}</td>
                <td className="px-5 py-3.5">
                  <span
                    className={`text-xs font-semibold ${
                      y.isActive ? 'text-emerald-700' : 'text-[#151C2C]/50'
                    }`}
                  >
                    {y.isActive ? 'Active' : 'Archived'}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(y)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#151C2C]/12 text-xs font-semibold text-[#151C2C] hover:bg-[#F2F7FF] cursor-pointer"
                    >
                      {y.isActive ? (
                        <>
                          <Archive className="w-3.5 h-3.5" />
                          <span>Archive</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Activate</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(y)}
                      aria-label={`Delete ${y.label}`}
                      className="p-1.5 rounded-lg text-[#151C2C]/50 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Academic Year"
        description={
          deleteTarget
            ? `Delete academic year ${deleteTarget.label}? Years that still have students or recordings assigned cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Year"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
