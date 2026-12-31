import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Video,
  CalendarRange,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type {
  AcademicYear,
  AdminOverview,
  AdminSession,
  AppRoute,
  WebsiteSettings,
} from '../../types';
import { api, ApiError } from '../../lib/api';
import { auth, testConnection } from '../../firebase';
import { BrandMark } from '../BrandMark';
import { AdminStudents } from './AdminStudents';
import { AdminRecordings } from './AdminRecordings';
import { AdminAcademicYears } from './AdminAcademicYears';
import { AdminSettings } from './AdminSettings';

type AdminSection =
  | 'overview'
  | 'students'
  | 'grade10'
  | 'grade11'
  | 'years'
  | 'settings';

interface AdminDashboardProps {
  session: AdminSession;
  settings: WebsiteSettings;
  onSettingsUpdated: (settings: WebsiteSettings) => void;
  onLogout: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function AdminDashboard({
  session,
  settings,
  onSettingsUpdated,
  onLogout,
  onNavigate,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const loadMeta = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const [ov, yrs] = await Promise.all([api.adminOverview(), api.adminListAcademicYears()]);
      setOverview(ov);
      setAcademicYears(yrs.academicYears);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      notify('error', err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoadingOverview(false);
    }
  }, [notify, onLogout]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta, section]);

  useEffect(() => {
    if (auth.currentUser?.emailVerified) {
      void testConnection();
    }
  }, []);

  const navItems: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Student Management', icon: Users },
    { id: 'grade10', label: 'Grade 10 Recordings', icon: Video },
    { id: 'grade11', label: 'Grade 11 Recordings', icon: Video },
    { id: 'years', label: 'Academic Year Management', icon: CalendarRange },
    { id: 'settings', label: 'Website Settings', icon: Settings },
  ];

  const handleSelectSection = (id: AdminSection) => {
    setSection(id);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 xl:w-68 shrink-0 flex-col bg-white border-r border-[#151C2C]/8 sticky top-0 h-screen">
        <div className="px-5 xl:px-6 h-17 xl:h-18 flex items-center border-b border-[#151C2C]/8">
          <BrandMark compact />
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Admin navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-[#1765D1] text-white'
                    : 'text-[#151C2C]/75 hover:bg-[#F2F7FF] hover:text-[#1765D1]'
                }`}
              >
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#151C2C]/8 space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold text-[#151C2C]/70 hover:bg-[#F2F7FF] hover:text-[#1765D1] cursor-pointer"
          >
            <span>View Public Website</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4.5 h-4.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#151C2C]/45"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl">
            <div className="px-5 h-16 flex items-center justify-between border-b border-[#151C2C]/8">
              <BrandMark compact />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg hover:bg-[#F5F6F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-left cursor-pointer ${
                      active
                        ? 'bg-[#1765D1] text-white'
                        : 'text-[#151C2C]/75 hover:bg-[#F2F7FF] hover:text-[#1765D1]'
                    }`}
                  >
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#151C2C]/8">
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="w-4.5 h-4.5" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 lg:h-18 bg-white border-b border-[#151C2C]/8 px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 rounded-lg hover:bg-[#F2F7FF] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-semibold text-[#151C2C]/60 truncate">
              Admin Console <span aria-hidden="true">/</span>{' '}
              <span className="text-[#151C2C]">
                {navItems.find((i) => i.id === section)?.label}
              </span>
            </p>
          </div>
          <p className="hidden sm:block text-xs font-medium text-[#151C2C]/60 truncate">
            {session.email}
          </p>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto">
          {toast && (
            <div
              role="status"
              className={`mb-6 flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium border ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4.5 h-4.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4.5 h-4.5 shrink-0 text-red-600" />
              )}
              <span>{toast.message}</span>
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#151C2C]">
                  Dashboard Overview
                </h1>
                <p className="text-sm text-[#151C2C]/65 mt-1">
                  Private administration summary for SG COMMERCE.
                </p>
              </div>

              {loadingOverview || !overview ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1765D1]" />
                </div>
              ) : (
                <>
                  {/* KPI Grid (Private Admin Only) */}
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    <div className="bg-[#F2F7FF] rounded-2xl border border-[#1765D1]/12 p-5 sm:p-6">
                      <p className="text-xs font-semibold text-[#151C2C]/65">
                        Total Registered Students
                      </p>
                      <p className="mt-2 text-3xl font-extrabold text-[#151C2C] sg-tabular">
                        {overview.totalStudents}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-5 sm:p-6">
                      <p className="text-xs font-semibold text-[#151C2C]/65">Active Students</p>
                      <p className="mt-2 text-3xl font-extrabold text-emerald-700 sg-tabular">
                        {overview.activeStudents}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-5 sm:p-6">
                      <p className="text-xs font-semibold text-[#151C2C]/65">Suspended Students</p>
                      <p className="mt-2 text-3xl font-extrabold text-red-700 sg-tabular">
                        {overview.suspendedStudents}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-5 sm:p-6">
                      <p className="text-xs font-semibold text-[#151C2C]/65">
                        Grade 10 Recordings
                      </p>
                      <p className="mt-2 text-3xl font-extrabold text-[#1765D1] sg-tabular">
                        {overview.grade10Recordings}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-5 sm:p-6">
                      <p className="text-xs font-semibold text-[#151C2C]/65">
                        Grade 11 Recordings
                      </p>
                      <p className="mt-2 text-3xl font-extrabold text-[#1765D1] sg-tabular">
                        {overview.grade11Recordings}
                      </p>
                    </div>
                    <div className="bg-[#F2F7FF] rounded-2xl border border-[#1765D1]/12 p-5 sm:p-6">
                      <p className="text-xs font-semibold text-[#151C2C]/65">
                        Published Recordings
                      </p>
                      <p className="mt-2 text-3xl font-extrabold text-[#151C2C] sg-tabular">
                        {overview.publishedRecordings}
                      </p>
                    </div>
                  </div>

                  {/* Recently Added Recordings */}
                  <div className="bg-white rounded-2xl border border-[#151C2C]/8 overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#151C2C]/8 flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#151C2C]">
                        Recently Added Recordings
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleSelectSection('grade10')}
                        className="text-xs font-semibold text-[#1765D1] hover:underline cursor-pointer"
                      >
                        Manage Recordings
                      </button>
                    </div>

                    {overview.recentRecordings.length === 0 ? (
                      <div className="px-6 py-12 text-center text-sm text-[#151C2C]/60">
                        No recordings uploaded yet. Add lessons inside Grade 10 Recordings or Grade 11 Recordings.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-[#F5F6F8] text-xs font-semibold text-[#151C2C]/60">
                            <tr>
                              <th className="px-6 py-3">Title</th>
                              <th className="px-6 py-3">Grade</th>
                              <th className="px-6 py-3">Month</th>
                              <th className="px-6 py-3">Lesson Date</th>
                              <th className="px-6 py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#151C2C]/6">
                            {overview.recentRecordings.map((rec) => (
                              <tr key={rec.recordingId} className="hover:bg-[#F2F7FF]/35">
                                <td className="px-6 py-3.5 font-semibold text-[#151C2C]">
                                  {rec.title}
                                </td>
                                <td className="px-6 py-3.5 text-[#151C2C]/75">{rec.grade}</td>
                                <td className="px-6 py-3.5 text-[#151C2C]/75 sg-tabular">
                                  {rec.month} {rec.academicYear}
                                </td>
                                <td className="px-6 py-3.5 text-[#151C2C]/65 sg-tabular text-xs">
                                  {rec.lessonDate}
                                </td>
                                <td className="px-6 py-3.5">
                                  <span
                                    className={`text-xs font-semibold ${
                                      rec.status === 'Published'
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    {rec.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {section === 'students' && (
            <AdminStudents
              academicYears={academicYears}
              onNotify={notify}
              onUnauthorized={onLogout}
            />
          )}

          {section === 'grade10' && (
            <AdminRecordings
              grade="Grade 10"
              academicYears={academicYears}
              onNotify={notify}
              onUnauthorized={onLogout}
            />
          )}

          {section === 'grade11' && (
            <AdminRecordings
              grade="Grade 11"
              academicYears={academicYears}
              onNotify={notify}
              onUnauthorized={onLogout}
            />
          )}

          {section === 'years' && (
            <AdminAcademicYears
              academicYears={academicYears}
              onRefresh={() => void loadMeta()}
              onNotify={notify}
            />
          )}

          {section === 'settings' && (
            <AdminSettings
              settings={settings}
              onSettingsUpdated={onSettingsUpdated}
              onNotify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
